import type { Exam, ExamMeta, Level, SubjectId } from './types'

export const BASE = import.meta.env.BASE_URL
export const DATA = `${BASE}data/`

export const SUBJECTS: Record<SubjectId, { name: string; short: string; color: string }> = {
  magyar: { name: 'Magyar nyelv és irodalom', short: 'Magyar', color: 'var(--c-magyar)' },
  mat: { name: 'Matematika', short: 'Matek', color: 'var(--c-mat)' },
  tort: { name: 'Történelem', short: 'Történelem', color: 'var(--c-tort)' },
  angol: { name: 'Angol nyelv', short: 'Angol', color: 'var(--c-angol)' },
}
export const SUBJECT_ORDER: SubjectId[] = ['magyar', 'mat', 'tort', 'angol']

export const LEVELS: Record<Level, string> = { kozep: 'Középszint', emelt: 'Emelt szint' }
export const LEVEL_SHORT: Record<Level, string> = { kozep: 'közép', emelt: 'emelt' }

const SESSION_NAME = { maj: 'május', okt: 'október', feb: 'február' } as const

export function examTitle(e: Pick<ExamMeta, 'year' | 'session'>) {
  return `${e.year}. ${SESSION_NAME[e.session]}`
}

/* ------------------------------ catalog ------------------------------ */

/** Catalog row: [id, track, n, pts, w, flags, ctx | 0, topic | 0] (see scripts/catalog.mjs) */
export type Row = [string, string, string, number, number, number, string | 0, string | 0]
export const F_KEY = 1
export const F_READ = 2
export const F_LISTEN = 8

export interface Catalog {
  exams: ExamMeta[]
  tasks: Row[]
}

const catalogs = new Map<string, Promise<Catalog>>()
const catalogsReady = new Map<string, Catalog>()
/** A catalog that has already arrived, so screens can render it in the first frame. */
export const peekCatalog = (subject: SubjectId, level: Level) => catalogsReady.get(`${subject}-${level}`)
export function loadCatalog(subject: SubjectId, level: Level): Promise<Catalog> {
  const key = `${subject}-${level}`
  let p = catalogs.get(key)
  if (!p) {
    p = fetch(`${DATA}catalog/${key}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`${key}: ${r.status}`)
      const c: Catalog = await r.json()
      catalogsReady.set(key, c)
      return c
    })
    p.catch(() => catalogs.delete(key))
    catalogs.set(key, p)
  }
  return p
}

const examCache = new Map<string, Promise<Exam>>()
export function loadExam(id: string): Promise<Exam> {
  let p = examCache.get(id)
  if (!p) {
    p = fetch(`${DATA}exams/${id}.json`).then((r) => {
      if (!r.ok) throw new Error(`${id}: ${r.status}`)
      return r.json()
    })
    p.catch(() => examCache.delete(id))
    examCache.set(id, p)
  }
  return p
}

export function pdfUrl(exam: ExamMeta, docKey: string) {
  const d = exam.docs.find((x) => x.key === docKey)
  return d ? `${DATA}pdf/${d.file}` : null
}

export function sortExams(exams: ExamMeta[]) {
  const rank = (s: ExamMeta['session']) => (s === 'okt' ? 3 : s === 'maj' ? 2 : 1)
  return [...exams].sort((a, b) => b.year - a.year || rank(b.session) - rank(a.session))
}

/** Exam id from a task id ("<examId>:<n>") */
export const examIdOf = (taskId: string) => taskId.slice(0, taskId.lastIndexOf(':'))

/** "mat-kozep-2023maj" -> { year: 2023, session: 'maj' } */
export function examDate(examId: string) {
  const m = examId.match(/(\d{4})(maj|okt|feb)$/)
  return m ? { year: +m[1], session: m[2] as ExamMeta['session'] } : null
}

/* --------------------------- exam countdown --------------------------- */

/** Written exams start in the first week of May; we count to the first Monday of May. */
export function daysToExam(year: number, now = new Date()) {
  if (!year) return null
  const d = new Date(year, 4, 1, 8)
  while (d.getDay() !== 1) d.setDate(d.getDate() + 1)
  const days = Math.ceil((d.getTime() - now.getTime()) / 86400000)
  return days >= 0 ? days : null
}
