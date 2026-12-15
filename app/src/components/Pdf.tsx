import { useEffect, useRef, useState } from 'react'
import type { Region } from '../types'
import { Icon } from '../icons'
import { Sheet } from './ui'
import './pdf.css'

// pdf.js is large: load it only when a PDF is first shown
const pdfMod = () => import('../pdf')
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

/** Renders one cropped rectangle of a PDF page. */
export function PdfCrop({ url, region, onOpen }: { url: string; region: Region; onOpen?: () => void }) {
  const [wrap, w] = useWidth<HTMLDivElement>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [x0, y0, x1, y1] = region.r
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
      className={`pdf-crop${onOpen ? ' tappable' : ''}${state === 'loading' ? ' loading' : ''}`}
      ref={wrap}
      onClick={onOpen}
      role={onOpen ? 'button' : undefined}
      aria-label={onOpen ? 'Megnyitás a teljes dokumentumban' : undefined}
      style={{ aspectRatio: state === 'ok' ? undefined : `${x1 - x0} / ${y1 - y0}` }}
    >
      {state === 'error' && <div className="empty">A PDF nem tölthető be.</div>}
      <canvas ref={canvas} style={{ display: state === 'error' ? 'none' : 'block' }} />
    </div>
  )
}

export function PdfCrops({
  regions,
  urlFor,
  onOpen,
}: {
  regions: Region[]
  urlFor: (doc: string) => string | null
  onOpen?: (r: Region) => void
}) {
  return (
    <>
      {regions.map((r, i) => {
        const url = urlFor(r.d)
        return url ? <PdfCrop key={i} url={url} region={r} onOpen={onOpen && (() => onOpen(r))} /> : null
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
