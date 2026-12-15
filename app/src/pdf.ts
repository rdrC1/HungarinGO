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

/**
 * Render a rectangle of a PDF page into a canvas at a crisp device resolution.
 * rect is in PDF points with a top-left origin (as produced by the data pipeline).
 */
export function renderRegion(
  canvas: HTMLCanvasElement,
  url: string,
  pageIndex: number,
  rect: [number, number, number, number] | null,
  cssWidth: number,
  isAlive: () => boolean = () => true,
) {
  return slot(async () => {
    if (!isAlive()) return
    const doc = await getPdf(url)
    const page = await doc.getPage(pageIndex + 1)
    if (!isAlive()) return
    const base = page.getViewport({ scale: 1 })
    const [x0, y0, x1, y1] = rect ?? [0, 0, base.width, base.height]
    const w = x1 - x0
    const h = y1 - y0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const scale = (cssWidth / w) * dpr
    const vp = page.getViewport({ scale, offsetX: -x0 * scale, offsetY: -y0 * scale })
    // draw off-screen, then swap in: no blank flash when re-rendering after a resize
    const off = document.createElement('canvas')
    off.width = Math.ceil(w * scale)
    off.height = Math.ceil(h * scale)
    const ctx = off.getContext('2d', { alpha: false })!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, off.width, off.height)
    await page.render({ canvas: off, canvasContext: ctx, viewport: vp }).promise
    if (!isAlive()) return
    canvas.width = off.width
    canvas.height = off.height
    canvas.style.width = `${cssWidth}px`
    canvas.style.height = `${(cssWidth * h) / w}px`
    canvas.getContext('2d')!.drawImage(off, 0, 0)
  })
}
