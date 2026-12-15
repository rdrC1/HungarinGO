export type SubjectId = 'magyar' | 'mat' | 'tort' | 'angol'
export type Level = 'kozep' | 'emelt'

/** Text run: plain string, or [text, flags] with flags = 1 bold | 2 italic | 4 sup | 8 sub */
export type Run = string | [string, number]

export interface Block {
  /** p = paragraph, h = heading line, q = indented / quoted source text */
  t: 'p' | 'h' | 'q'
  r: Run[]
}

/** A rectangle on one page of one of the exam's PDFs (PDF points, top-left origin). */
export interface Region {
  d: string // doc key, e.g. "fl", "ut", "fl2"
  p: number // 0-based page index
  r: [number, number, number, number]
}

export interface Task {
  id: string
  n: string // number as printed, e.g. "7." or "Task 2"
  part?: string // e.g. "I. rész"
  title?: string
  pts?: number // max points if known
  blocks: Block[]
  q: Region[]
  sol?: { blocks: Block[]; r: Region[] }
  /** Extraction contains figures/formulas: show the original crop by default */
  fig?: boolean
  /** Rough length, used for grouping into lessons */
  w?: number
  /** A reading/source card: no grading, just "read it" */
  read?: boolean
  /** id of the source text this task refers to */
  ctx?: string
}

export interface DocInfo {
  key: string
  title: string
  file: string // path relative to data/pdf/
  url: string // official source URL
  pages?: number
}

export interface ExamMeta {
  id: string
  subject: SubjectId
  level: Level
  year: number
  session: 'maj' | 'okt' | 'feb'
  docs: DocInfo[]
  extra?: { title: string; url: string }[]
  tasks: number
  pts?: number
  /** Tasks grouped into bite-sized lessons (task ids) */
  lessons: { label: string; ids: string[] }[]
}

export interface Exam extends ExamMeta {
  items: Task[]
}

export interface DataIndex {
  generated: string
  exams: ExamMeta[]
}
