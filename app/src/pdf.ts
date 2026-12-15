import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { PDFDocumentProxy } from 'pdfjs-dist'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

const docs = new Map<string, Promise<PDFDocumentProxy>>()

export function getPdf(url: string): Promise<PDFDocumentProxy> {
  let p = docs.get(url)
  if (!p) {
    // Whole-file fetches (no range requests) so the service worker can cache PDFs for offline use.
    p = pdfjs.getDocument({ url, disableRange: true, disableStream: true}).promise
    p.catch(() => docs.delete(url))
    docs.set(url, p)
  }
  return p
}

/**
 * Render a rectangle of a PDF page into a canvas at a crisp device resolution.
 * rect is in PDF points with a top-left origin (as produced by the data pipeline).
 */
export async function renderRegion(
  canvas: HTMLCanvasElement,
  url: string,
  pageIndex: number,
  rect: [number, number, number, number] | null,
  cssWidth: number,
) {
  const doc = await getPdf(url)
  const page = await doc.getPage(pageIndex + 1)
  const base = page.getViewport({ scale: 1 })
  const [x0, y0, x1, y1] = rect ?? [0, 0, base.width, base.height]
  const w = x1 - x0
  const h = y1 - y0
  const dpr = Math.min(window.devicePixelRatio || 1, 3)
  const scale = (cssWidth / w) * dpr
  const vp = page.getViewport({ scale, offsetX: -x0 * scale, offsetY: -y0 * scale })
  canvas.width = Math.ceil(w * scale)
  canvas.height = Math.ceil(h * scale)
  canvas.style.width = `${cssWidth}px`
  canvas.style.height = `${(cssWidth * h) / w}px`
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise
}
