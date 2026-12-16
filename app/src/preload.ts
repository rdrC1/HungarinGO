import { loadCatalog, loadExam, examIdOf, pdfUrl } from './data'
import { loadNotes } from './learn'
import type { LessonItem } from './course'
import type { Level, SubjectId } from './types'

/*
 * Smart preloading: whatever the learner is likely to open next is fetched (and, for PDF crops, drawn)
 * while the app is idle, so screens and lessons open without a spinner.
 *
 * - one job at a time, only in idle time, and never while the app is in the background;
 * - each thing is loaded once (failures may retry later);
 * - heavy work (PDFs, rendering) is skipped on data saver or a 2G connection;
 * - the queue is short: newer guesses push out stale ones.
 */

type Conn = { saveData?: boolean; effectiveType?: string }
const conn = () => (navigator as Navigator & { connection?: Conn }).connection

/** Data saver or a very slow link: preload only small, certain things. */
export const frugal = () => !!conn()?.saveData || /(^|-)2g$/.test(conn()?.effectiveType ?? '')

const idle = (fn: () => void) =>
  typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 100)

interface Job {
  key: string
  run: () => Promise<unknown>
}
const MAX = 40
const queue: Job[] = []
const done = new Set<string>()
let busy = false
let waiting = false

function pump() {
  if (busy || !queue.length) return
  if (document.hidden) {
    if (!waiting) {
      waiting = true
      document.addEventListener(
        'visibilitychange',
        () => {
          waiting = false
          pump()
        },
        { once: true },
      )
    }
    return
  }
  busy = true
  idle(() => {
    const job = queue.shift()
    if (!job) {
      busy = false
      return
    }
    done.add(job.key)
    job
      .run()
      .catch(() => done.delete(job.key))
      .finally(() => {
        busy = false
        pump()
      })
  })
}

/** Queue a preload. urgent: it is what the learner will most likely open next. */
export function preload(key: string, run: () => Promise<unknown>, opts: { heavy?: boolean; urgent?: boolean } = {}) {
  if (done.has(key) || (opts.heavy && frugal())) return
  const at = queue.findIndex((j) => j.key === key)
  if (at >= 0) {
    if (!opts.urgent) return
    queue.splice(at, 1)
  }
  const job = { key, run }
  if (opts.urgent) queue.unshift(job)
  else queue.push(job)
  if (queue.length > MAX) queue.length = MAX
  pump()
}

/* ------------------------------ what to preload ------------------------------ */

/** The study notes and task catalog of a subject. */
export function warmSubject(subject: SubjectId, level?: Level, urgent = false) {
  preload(`notes:${subject}`, () => loadNotes(subject), { urgent })
  if (level) preload(`cat:${subject}-${level}`, () => loadCatalog(subject, level), { urgent })
}

/** The exam texts a lesson made of these task ids needs. */
export function warmTasks(ids: string[], urgent = false) {
  for (const e of new Set(ids.map(examIdOf))) preload(`exam:${e}`, () => loadExam(e), { urgent })
}

const pdfMod = () => import('./pdf')

/** The PDF pages and crops a lesson item will show: its task crops (when shown by default) and its solution. */
export function warmItem(item: LessonItem | undefined, width: number, solutionOnly = false) {
  if (!item) return
  const { exam, task } = item
  const regions = [...(!solutionOnly && (task.fig || !task.blocks.length) ? task.q : []), ...(task.sol?.r ?? [])]
  for (const r of regions) {
    const url = pdfUrl(exam, r.d)
    if (!url) continue
    preload(`pdf:${url}`, () => pdfMod().then((m) => m.getPdf(url)), { heavy: true })
    if (width > 0)
      preload(
        `crop:${url}:${r.p}:${r.r.join(',')}:${width}`,
        () => pdfMod().then((m) => m.prerender(url, r.p, r.r, width)),
        {
          heavy: true,
        },
      )
  }
}

/** Code for the screens that are not part of the first load. */
export function warmScreens(loaders: (() => Promise<unknown>)[]) {
  loaders.forEach((l, i) => preload(`screen:${i}`, l))
}
