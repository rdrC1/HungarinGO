import type { DataIndex, Exam, ExamMeta, Level, SubjectId } from './types'

export const BASE = import.meta.env.BASE_URL
export const DATA = `${BASE}data/`

export const SUBJECTS: Record<
  SubjectId,
  { name: string; short: string; color: string; soft: string; icon: string }
> = {
  magyar: { name: 'Magyar nyelv és irodalom', short: 'Magyar', color: '#e5484d', soft: '#ffe5e5', icon: '📖' },
  mat: { name: 'Matematika', short: 'Matek', color: '#3e63dd', soft: '#e6edfe', icon: '📐' },
  tort: { name: 'Történelem', short: 'Töri', color: '#d97a00', soft: '#fff1d6', icon: '🏛️' },
  angol: { name: 'Angol nyelv', short: 'Angol', color: '#12a594', soft: '#dcf7f2', icon: '🇬🇧' },
}
export const SUBJECT_ORDER: SubjectId[] = ['magyar', 'mat', 'tort', 'angol']

export const LEVELS: Record<Level, string> = { kozep: 'Középszint', emelt: 'Emelt szint' }

const SESSION_NAME = { maj: 'május', okt: 'október', feb: 'február' } as const

export function examTitle(e: ExamMeta) {
  return `${e.year}. ${SESSION_NAME[e.session]}`
}

let indexPromise: Promise<DataIndex> | null = null
export function loadIndex(): Promise<DataIndex> {
  if (!indexPromise)
    indexPromise = fetch(`${DATA}index.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`index.json: ${r.status}`)
        return r.json()
      })
      .catch((e) => {
        indexPromise = null
        throw e
      })
  return indexPromise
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

export function filterExams(all: ExamMeta[], subject: SubjectId, level: Level) {
  return all
    .filter((e) => e.subject === subject && e.level === level && e.tasks > 0)
    .sort((a, b) => b.year - a.year || sessionRank(b.session) - sessionRank(a.session))
}

function sessionRank(s: ExamMeta['session']) {
  return s === 'okt' ? 3 : s === 'maj' ? 2 : 1
}

/** Exam id from a task id ("<examId>:<n>") */
export const examIdOf = (taskId: string) => taskId.slice(0, taskId.lastIndexOf(':'))
