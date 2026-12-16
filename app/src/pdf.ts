import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { PDFDocumentProxy } from 'pdfjs-dist'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

const docs = new Map<string, Promise<PDFDocumentProxy>>()

export function getPdf(url: string): Promise<PDFDocumentProxy> {
  let p = docs.get(url)
  if (!p) {
    // Whole-file fetches (no range requests) so the service worker can cache PDFs for offline use.
    p = pdfjs.getDocument({ url, disableRange: true, disableStream: true }).promise
    p.catch(() => docs.delete(url))
    docs.set(url, p)
  }
  return p
}

/* Render jobs run two at a time: phones choke when a long page asks for ten canvases at once. */
let running = 0
const queue: (() => void)[] = []
function slot<T>(job: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      running++
      job()
        .then(resolve, reject)
        .finally(() => {
          running--
          queue.shift()?.()
        })
    }
    if (running < 2) run()
    else queue.push(run)
  })
}

type Rect = [number, number, number, number]

/* Recently drawn crops, so a crop that was preloaded (or seen before) appears in the first frame. */
const LIMIT = 10
const drawn = new Map<string, HTMLCanvasElement>()
const dpr = () => Math.min(window.devicePixelRatio || 1, 2)
const keyOf = (url: string, page: number, rect: Rect | null, cssWidth: number) =>
  `${url}|${page}|${rect?.join(',') ?? 'all'}|${Math.round(cssWidth)}|${dpr()}`
function remember(key: string, c: HTMLCanvasElement) {
  drawn.delete(key)
  drawn.set(key, c)
  while (drawn.size > LIMIT) drawn.delete(drawn.keys().next().value!)
}

function show(canvas: HTMLCanvasElement, off: HTMLCanvasElement, cssWidth: number) {
  canvas.width = off.width
  canvas.height = off.height
  canvas.style.width = `${cssWidth}px`
  canvas.style.height = `${(cssWidth * off.height) / off.width}px`
  canvas.getContext('2d')!.drawImage(off, 0, 0)
}

/** Draw a crop at once if it is already rendered at this size. */
export function drawCached(canvas: HTMLCanvasElement, url: string, page: number, rect: Rect | null, cssWidth: number) {
  const key = keyOf(url, page, rect, cssWidth)
  const off = drawn.get(key)
  if (!off) return false
  remember(key, off)
  show(canvas, off, cssWidth)
  return true
}

/** Render a rectangle of a PDF page off-screen (rect in PDF points, top-left origin) at a crisp device resolution. */
async function paint(
  url: string,
  pageIndex: number,
  rect: Rect | null,
  cssWidth: number,
  isAlive: () => boolean,
  keep = true,
) {
  const key = keyOf(url, pageIndex, rect, cssWidth)
  const hit = drawn.get(key)
  if (hit) return hit
  const doc = await getPdf(url)
  const page = await doc.getPage(pageIndex + 1)
  if (!isAlive()) return null
  const base = page.getViewport({ scale: 1 })
  const [x0, y0, x1, y1] = rect ?? [0, 0, base.width, base.height]
  const w = x1 - x0
  const h = y1 - y0
  const scale = (cssWidth / w) * dpr()
  const vp = page.getViewport({ scale, offsetX: -x0 * scale, offsetY: -y0 * scale })
  const off = document.createElement('canvas')
  off.width = Math.ceil(w * scale)
  off.height = Math.ceil(h * scale)
  const ctx = off.getContext('2d', { alpha: false })!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, off.width, off.height)
  await page.render({ canvas: off, canvasContext: ctx, viewport: vp }).promise
  // whole pages are not kept: the document viewer has many, and they are large
  if (rect && keep) remember(key, off)
  return off
}

/** Render a crop large (for the zoom view): not kept in the cache. Resolves null if it was cancelled. */
export function renderSharp(url: string, pageIndex: number, rect: Rect, cssWidth: number, isAlive: () => boolean) {
  return slot(() => (isAlive() ? paint(url, pageIndex, rect, cssWidth, isAlive, false) : Promise.resolve(null)))
}

/** Render a crop ahead of time so it shows instantly later. */
export function prerender(url: string, pageIndex: number, rect: Rect, cssWidth: number) {
  return slot(() => paint(url, pageIndex, rect, cssWidth, () => true))
}

/** Render a rectangle of a PDF page into a canvas (drawn off-screen first: no blank flash on re-render). */
export function renderRegion(
  canvas: HTMLCanvasElement,
  url: string,
  pageIndex: number,
  rect: Rect | null,
  cssWidth: number,
  isAlive: () => boolean = () => true,
) {
  if (drawCached(canvas, url, pageIndex, rect, cssWidth)) return Promise.resolve()
  return slot(async () => {
    if (!isAlive()) return
    const off = await paint(url, pageIndex, rect, cssWidth, isAlive)
    if (off && isAlive()) show(canvas, off, cssWidth)
  })
}
