import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CropZoom } from './CropZoom'
import type { Region } from '../types'
import { Icon } from '../icons'
import { Sheet } from './ui'
import './pdf.css'

// pdf.js is large: load it only when a PDF is first shown (or preloaded for an open lesson)
type PdfModule = typeof import('../pdf')
let loaded: PdfModule | null = null
const pdfMod = () => import('../pdf').then((m) => (loaded = m))

/** Width crops were last drawn at: preloading renders upcoming crops at the same size. */
let lastCropWidth = 0
export const cropWidth = () => lastCropWidth
const getPdf = (url: string) => pdfMod().then((m) => m.getPdf(url))
const renderRegion = (...a: Parameters<typeof import('../pdf').renderRegion>) =>
  pdfMod().then((m) => m.renderRegion(...a))

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let t = 0
    let first = true
    const ro = new ResizeObserver(([e]) => {
      const next = Math.round(e.contentRect.width)
      const apply = () => setW((old) => (!old || Math.abs(old - next) > 8 ? next : old))
      // first size immediately; later ones debounced (rotation, window drag) and sub-pixel jitter ignored
      if (first) {
        first = false
        apply()
      } else {
        clearTimeout(t)
        t = window.setTimeout(apply, 150)
      }
    })
    ro.observe(el)
    return () => {
      clearTimeout(t)
      ro.disconnect()
    }
  }, [])
  return [ref, w] as const
}

/** Renders one cropped rectangle of a PDF page; tapping it opens a zoomable view of just that crop. */
export function PdfCrop({
  url,
  region,
  title = 'Eredeti feladatlap',
  onFull,
}: {
  url: string
  region: Region
  title?: string
  /** open the whole document at this place (offered inside the zoom view) */
  onFull?: () => void
}) {
  const [zoom, setZoom] = useState(false)
  const [wrap, w] = useWidth<HTMLDivElement>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [x0, y0, x1, y1] = region.r
  // already rendered (preloaded or seen before)? draw it before the first paint
  useLayoutEffect(() => {
    const el = wrap.current
    const c = canvas.current
    if (!el || !c || !loaded) return
    const width = el.clientWidth // same box the ResizeObserver reports (inside the border)
    if (width && loaded.drawCached(c, url, region.p, region.r, width)) setState('ok')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, region.p, x0, y0, x1, y1])
  useEffect(() => {
    if (w) lastCropWidth = w
  }, [w])
  useEffect(() => {
    if (!w || !canvas.current) return
    let alive = true
    renderRegion(canvas.current, url, region.p, region.r, w, () => alive)
      .then(() => alive && setState('ok'))
      .catch((e) => {
        console.error(e)
        if (alive) setState('error')
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, region.p, x0, y0, x1, y1, w])
  return (
    <div
      className={`pdf-crop tappable${state === 'loading' ? ' loading' : ''}`}
      ref={wrap}
      onClick={() => state !== 'error' && setZoom(true)}
      role="button"
      aria-label="Nagyítás"
      style={{ aspectRatio: state === 'ok' ? undefined : `${x1 - x0} / ${y1 - y0}` }}
    >
      {state === 'error' && <div className="empty">A PDF nem tölthető be.</div>}
      <canvas ref={canvas} style={{ display: state === 'error' ? 'none' : 'block' }} />
      {zoom &&
        createPortal(
          <CropZoom
            url={url}
            page={region.p}
            rect={region.r}
            source={() => (state === 'ok' ? canvas.current : null)}
            title={title}
            onClose={() => setZoom(false)}
            onFull={onFull}
          />,
          document.body,
        )}
    </div>
  )
}

export function PdfCrops({
  regions,
  urlFor,
  title,
  onFull,
}: {
  regions: Region[]
  urlFor: (doc: string) => string | null
  title?: string
  onFull?: (r: Region) => void
}) {
  return (
    <>
      {regions.map((r, i) => {
        const url = urlFor(r.d)
        return url ? <PdfCrop key={i} url={url} region={r} title={title} onFull={onFull && (() => onFull(r))} /> : null
      })}
    </>
  )
}

function PdfPage({
  url,
  index,
  width,
  highlight,
  scrollTo,
}: {
  url: string
  index: number
  width: number
  highlight?: Region['r'][]
  scrollTo?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(false)
  const [size, setSize] = useState<[number, number]>([595, 842])
  useEffect(() => {
    getPdf(url)
      .then((d) => d.getPage(index + 1))
      .then((p) => {
        const v = p.getViewport({ scale: 1 })
        setSize([v.width, v.height])
      })
      .catch(() => {})
  }, [url, index])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: '800px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (scrollTo) ref.current?.scrollIntoView({ block: 'start' })
  }, [scrollTo])
  useEffect(() => {
    if (!visible || !canvas.current || !width) return
    let alive = true
    renderRegion(canvas.current, url, index, null, width, () => alive).catch(console.error)
    return () => {
      alive = false
    }
  }, [visible, url, index, width])
  const k = width / size[0]
  return (
    <div className="pdf-page" ref={ref} style={{ width, height: size[1] * k }}>
      <canvas ref={canvas} />
      {highlight?.map(([x0, y0, x1, y1], i) => (
        <div
          key={i}
          className="pdf-highlight"
          style={{ left: x0 * k - 4, top: y0 * k - 4, width: (x1 - x0) * k + 8, height: (y1 - y0) * k + 8 }}
        />
      ))}
      <span className="pageno num">{index + 1}</span>
    </div>
  )
}

/** Full-document viewer with zoom, optional page jump and highlighted regions. */
export function PdfViewer({
  url,
  title,
  onClose,
  startPage = 0,
  highlights = [],
  officialUrl,
}: {
  url: string
  title: string
  onClose: () => void
  startPage?: number
  highlights?: Region[]
  officialUrl?: string
}) {
  const [wrap, w] = useWidth<HTMLDivElement>()
  const [pages, setPages] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [err, setErr] = useState(false)
  useEffect(() => {
    getPdf(url)
      .then((d) => setPages(d.numPages))
      .catch(() => setErr(true))
  }, [url])
  const width = Math.round(Math.min(w, 860) * zoom)
  return (
    <Sheet
      title={title}
      onClose={onClose}
      full
      actions={
        <>
          <button
            className="iconbtn"
            aria-label="Kicsinyítés"
            disabled={zoom <= 0.6}
            onClick={() => setZoom((z) => Math.max(0.6, z - 0.25))}
          >
            <Icon name="zoomOut" size={22} />
          </button>
          <button
            className="iconbtn"
            aria-label="Nagyítás"
            disabled={zoom >= 3}
            onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
          >
            <Icon name="zoomIn" size={22} />
          </button>
          <a className="iconbtn" href={url} download aria-label="Letöltés">
            <Icon name="download" size={22} />
          </a>
        </>
      }
    >
      <div ref={wrap} className="pdf-doc" style={{ overflowX: zoom > 1 ? 'auto' : 'visible' }}>
        {err && (
          <div className="empty">
            A PDF nem tölthető be.
            {officialUrl && (
              <p>
                <a href={officialUrl} target="_blank" rel="noreferrer">
                  Megnyitás az oktatas.hu-n
                </a>
              </p>
            )}
          </div>
        )}
        {!pages && !err && <div className="spinner" />}
        {w > 0 &&
          Array.from({ length: pages }, (_, i) => (
            <PdfPage
              key={i}
              url={url}
              index={i}
              width={width}
              scrollTo={i === startPage && startPage > 0}
              highlight={highlights.filter((h) => h.p === i).map((h) => h.r)}
            />
          ))}
      </div>
      {officialUrl && pages > 0 && (
        <p className="pdf-source">
          Forrás: Oktatási Hivatal ·{' '}
          <a href={officialUrl} target="_blank" rel="noreferrer">
            eredeti PDF
          </a>
        </p>
      )}
    </Sheet>
  )
}
