import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../icons'

type Rect = [number, number, number, number]
const MAX_Z = 8
/** Canvas size cap: phones refuse (or crash on) canvases much above ~16 million pixels. */
const MAX_PIXELS = 12e6
const PAD = 12

/**
 * Full-screen view of one cropped exercise: pinch, double-tap, wheel or the buttons zoom into it, and the
 * crop is re-rendered from the PDF at the new size so it stays sharp.
 */
export function CropZoom({
  url,
  page,
  rect,
  source,
  title,
  onClose,
  onFull,
}: {
  url: string
  page: number
  rect: Rect
  /** the crop as already drawn on the page: shown at once while the sharp version renders */
  source: () => HTMLCanvasElement | null
  title: string
  onClose: () => void
  onFull?: () => void
}) {
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const t = useRef({ z: 1, x: 0, y: 0 })
  const box = useRef({ w: 0, h: 0, vw: 0, vh: 0 })
  const settle = useRef(0)
  const [renderZ, setRenderZ] = useState(1)
  const [z, setZ] = useState(1)
  const aspect = (rect[3] - rect[1]) / (rect[2] - rect[0])

  /* ---------------- transform ---------------- */
  const apply = (animate = false) => {
    const c = canvas.current
    if (!c) return
    const { z, x, y } = t.current
    c.style.transition = animate ? 'transform 0.22s var(--ease-out)' : 'none'
    c.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${z})`
  }
  const clamp = () => {
    const { w, h, vw, vh } = box.current
    const c = t.current
    const sw = w * c.z
    const sh = h * c.z
    c.x = sw <= vw - PAD * 2 ? (vw - sw) / 2 : Math.min(PAD, Math.max(vw - sw - PAD, c.x))
    c.y = sh <= vh - PAD * 2 ? (vh - sh) / 2 : Math.min(PAD, Math.max(vh - sh - PAD, c.y))
  }
  const commit = () => {
    clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      setZ(t.current.z)
      setRenderZ(t.current.z)
    }, 160)
  }
  const zoomAt = (nz: number, px: number, py: number, animate = false) => {
    const c = t.current
    nz = Math.min(MAX_Z, Math.max(1, nz))
    c.x = px - (px - c.x) * (nz / c.z)
    c.y = py - (py - c.y) * (nz / c.z)
    c.z = nz
    clamp()
    apply(animate)
    commit()
  }
  const center = () => [box.current.vw / 2, box.current.vh / 2] as const

  /* ---------------- layout: fit the crop, show the page's copy at once ---------------- */
  const layout = () => {
    const el = stage.current
    const c = canvas.current
    if (!el || !c) return
    const vw = el.clientWidth
    const vh = el.clientHeight
    let w = Math.min(vw - PAD * 2, 1100)
    let h = w * aspect
    if (h > vh - PAD * 2) {
      h = vh - PAD * 2
      w = h / aspect
    }
    box.current = { w, h, vw, vh }
    c.style.width = `${w}px`
    c.style.height = `${h}px`
    t.current = { z: 1, x: 0, y: 0 }
    clamp()
    apply()
    setZ(1)
  }
  useLayoutEffect(() => {
    const c = canvas.current
    const src = source()
    if (c && src && src.width) {
      c.width = src.width
      c.height = src.height
      c.getContext('2d')!.drawImage(src, 0, 0)
    }
    layout()
    const onResize = () => {
      layout()
      setRenderZ((r) => r + 1e-6) // re-render for the new size
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- sharp re-render after zooming settles ---------------- */
  useEffect(() => {
    const c = canvas.current
    const { w, h } = box.current
    if (!c || !w) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const fit = Math.sqrt(MAX_PIXELS / (w * h * dpr * dpr))
    const target = Math.min(renderZ, fit)
    if (c.width >= Math.floor(w * target * dpr) - 2 && c.dataset.sharp) return
    let alive = true
    import('../pdf')
      .then((m) => m.renderSharp(url, page, rect, w * target, () => alive))
      .then((off) => {
        if (!off || !alive) return
        c.width = off.width
        c.height = off.height
        c.getContext('2d')!.drawImage(off, 0, 0)
        c.dataset.sharp = '1'
      })
      .catch(console.error)
    return () => {
      alive = false
    }
  }, [renderZ, url, page, rect])

  /* ---------------- back button / Escape / keys ---------------- */
  useEffect(() => {
    history.pushState({ ...(history.state ?? {}), zoom: true }, '')
    const onPop = () => !history.state?.zoom && onClose()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') history.back()
      else if (e.key === '+' || e.key === '=') zoomAt(t.current.z * 1.5, ...center(), true)
      else if (e.key === '-') zoomAt(t.current.z / 1.5, ...center(), true)
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      clearTimeout(settle.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- gestures ---------------- */
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const pts = new Map<number, { x: number; y: number }>()
    let pinch: { d: number; z: number; cx: number; cy: number } | null = null
    let lastTap = { t: 0, x: 0, y: 0 }
    let moved = false
    const pos = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const two = () => {
      const [a, b] = [...pts.values()]
      return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }
    }
    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
      pts.set(e.pointerId, pos(e))
      moved = false
      if (pts.size === 2) {
        const { d, mx, my } = two()
        const c = t.current
        pinch = { d, z: c.z, cx: (mx - c.x) / c.z, cy: (my - c.y) / c.z }
      }
    }
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId)
      if (!prev) return
      const p = pos(e)
      pts.set(e.pointerId, p)
      const c = t.current
      if (pts.size >= 2 && pinch) {
        const { d, mx, my } = two()
        c.z = Math.min(MAX_Z, Math.max(1, (pinch.z * d) / pinch.d))
        c.x = mx - pinch.cx * c.z
        c.y = my - pinch.cy * c.z
        moved = true
      } else if (pts.size === 1) {
        const dx = p.x - prev.x
        const dy = p.y - prev.y
        if (Math.abs(dx) + Math.abs(dy) > 1) moved = true
        c.x += dx
        c.y += dy
      }
      clamp()
      apply()
    }
    const up = (e: PointerEvent) => {
      const p = pts.get(e.pointerId)
      pts.delete(e.pointerId)
      if (pts.size < 2 && pinch) {
        pinch = null
        commit()
        return
      }
      if (!p || pts.size || moved) return
      // double tap: zoom in where tapped, or back out
      const now = performance.now()
      if (now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 40) {
        lastTap.t = 0
        if (t.current.z > 1.2) zoomAt(1, p.x, p.y, true)
        else zoomAt(2.5, p.x, p.y, true)
      } else lastTap = { t: now, x: p.x, y: p.y }
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018))
      zoomAt(t.current.z * k, e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    // portal: stop clicks from bubbling to the crop (or sheet) that opened it
    <div className="zoom-view" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
      <div className="zoom-bar">
        <button className="iconbtn" onClick={() => history.back()} aria-label="Bezárás" autoFocus>
          <Icon name="x" size={22} />
        </button>
        <span className="zoom-title">{title}</span>
        <button
          className="iconbtn"
          aria-label="Kicsinyítés"
          disabled={z <= 1}
          onClick={() => zoomAt(t.current.z / 1.6, ...center(), true)}
        >
          <Icon name="zoomOut" size={22} />
        </button>
        <button
          className="iconbtn"
          aria-label="Nagyítás"
          disabled={z >= MAX_Z}
          onClick={() => zoomAt(t.current.z * 1.6, ...center(), true)}
        >
          <Icon name="zoomIn" size={22} />
        </button>
        {onFull && (
          <button
            className="zoom-full"
            onClick={() => {
              history.back()
              onFull()
            }}
          >
            Teljes oldal
          </button>
        )}
      </div>
      <div className={`zoom-stage${z > 1 ? ' zoomed' : ''}`} ref={stage}>
        <canvas ref={canvas} />
      </div>
    </div>
  )
}
