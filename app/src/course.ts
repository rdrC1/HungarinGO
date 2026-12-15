/*
 * The tutor: turns the catalog of real exam tasks into a personal course.
 * Each subject is split into skill tracks (e.g. "Hallott szöveg értése"); each track is a
 * sequence of short lessons mixing tasks from different years. The order is seeded per save,
 * nudged by the learner's self-assessment, and stays stable between visits.
 */
import { F_READ, examDate, examIdOf, loadExam, type Catalog, type Row } from './data'
import type { Skill, TaskProgress } from './store'
import type { Exam, Level, SubjectId, Task } from './types'

export interface TrackDef {
  id: string
  title: string
  sub: string
  /** graded tasks per lesson */
  max: number
  /** close a lesson once its tasks are worth this many points */
  budget: number
  /** keep an exam's tasks together (they share a source text) */
  keepExam?: boolean
}

const T = (id: string, title: string, sub: string, max: number, budget = 99, keepExam = false): TrackDef => ({
  id,
  title,
  sub,
  max,
  budget,
  keepExam,
})

const TORT: TrackDef[] = [
  T('okor', 'Ókor és középkor', '1–3. feladatok', 2, 9),
  T('ujkor', 'Kora újkor', '4–5. feladatok', 2, 9),
  T('xix', 'A 19. század', '6–7. feladatok', 2, 9),
  T('xx', 'A 20. század első fele', '8–9. feladatok', 2, 9),
  T('jelen', '1945-től napjainkig', '10–12. feladatok', 2, 9),
]
const ANGOL: TrackDef[] = [
  T('olv', 'Olvasott szöveg értése', 'Reading comprehension', 1),
  T('nyh', 'Nyelvhelyesség', 'Use of English', 2, 12),
  T('hall', 'Hallott szöveg értése', 'Listening comprehension', 1),
]

export const TRACKS: Record<string, TrackDef[]> = {
  'magyar-kozep': [
    T('szoveg', 'Szövegértés', 'Szövegértési feladatlap', 4, 10, true),
    T('irod', 'Irodalom', 'Irodalmi feladatlap, 2024-től', 4, 10, true),
  ],
  'magyar-emelt': [T('szoveg', 'Szövegértés és műveltség', 'Szövegértési és műveltségi feladatsor', 4, 10, true)],
  'mat-kozep': [
    T('rovid', 'Rövid feladatok', 'I. rész, 2–4 pontos feladatok', 3, 8),
    T('osszetett', 'Összetett feladatok', 'II. A rész, 12 pontos feladatok', 1),
    T('valaszt', 'Választható feladatok', 'II. B rész, 17 pontos feladatok', 1),
  ],
  'mat-emelt': [
    T('rovid', 'I. rész', 'Rövidebb, 11–14 pontos feladatok', 1),
    T('hosszu', 'II. rész', '16 pontos feladatok', 1),
  ],
  'tort-kozep': TORT,
  'tort-emelt': TORT,
  'angol-kozep': ANGOL,
  'angol-emelt': ANGOL,
}

export interface PlannedLesson {
  key: string
  /** every item id, reading cards included, in lesson order */
  ids: string[]
  /** graded task ids */
  graded: string[]
  pts: number
  years: number[]
  topics: string[]
  /** lessons cut from one paper: which part of how many */
  part?: [number, number]
}

export interface CourseTrack extends TrackDef {
  lessons: PlannedLesson[]
  tasks: number
}

export interface Course {
  subject: SubjectId
  level: Level
  tracks: CourseTrack[]
}

/* ------------------------------ helpers ------------------------------ */

function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

const isRead = (r: Row) => (r[5] & F_READ) !== 0
const yearOf = (id: string) => examDate(examIdOf(id))?.year ?? 0

function makeLesson(rows: Row[]): PlannedLesson | null {
  const graded = rows.filter((r) => !isRead(r))
  if (!graded.length) return null
  return {
    key: graded[0][0],
    ids: rows.map((r) => r[0]),
    graded: graded.map((r) => r[0]),
    pts: graded.reduce((a, r) => a + r[3], 0),
    years: [...new Set(graded.map((r) => yearOf(r[0])))].sort(),
    topics: [...new Set(graded.map((r) => r[7]).filter((t): t is string => !!t))],
  }
}

/* ------------------------------- build ------------------------------- */

const SKILL_WEIGHT: Record<Skill, number> = { kezdo: 1.2, atlag: 0.5, eros: -0.4 }

export function buildCourse(cat: Catalog, subject: SubjectId, level: Level, seed: number, skill: Skill): Course {
  const defs = TRACKS[`${subject}-${level}`] ?? []
  const byTrack = new Map<string, Row[]>()
  for (const r of cat.tasks) {
    const list = byTrack.get(r[1]) ?? []
    list.push(r)
    byTrack.set(r[1], list)
  }
  const years = cat.exams.map((e) => e.year)
  const y0 = Math.min(...years)
  const y1 = Math.max(...years)

  const tracks = defs.map((def): CourseTrack => {
    const rows = byTrack.get(def.id) ?? []
    // 1. clusters: items that must stay together
    const clusters: Row[][] = []
    if (def.keepExam) {
      const byExam = new Map<string, Row[]>()
      for (const r of rows) {
        const e = examIdOf(r[0])
        if (!byExam.has(e)) clusters.push(byExam.set(e, []).get(e)!)
        byExam.get(e)!.push(r)
      }
    } else for (const r of rows) if (!isRead(r)) clusters.push([r])

    // 2. order: per-learner shuffle, easier first for beginners, newer papers a bit earlier
    const sortedPts = rows.filter((r) => !isRead(r)).map((r) => r[3]).sort((a, b) => a - b)
    const rank = (p: number) => (sortedPts.length > 1 ? sortedPts.indexOf(p) / (sortedPts.length - 1) : 0.5)
    const rnd = mulberry32(seed ^ hash(`${subject}-${level}-${def.id}`))
    const w = SKILL_WEIGHT[skill]
    const scored = clusters
      .filter((c) => c.some((r) => !isRead(r)))
      .map((c) => {
        const graded = c.filter((r) => !isRead(r))
        const diff = graded.reduce((a, r) => a + rank(r[3]), 0) / graded.length
        const rec = y1 > y0 ? (yearOf(c[0][0]) - y0) / (y1 - y0) : 0
        return { c, score: rnd() + w * diff - 0.35 * rec }
      })
      .sort((a, b) => a.score - b.score)

    // 3. lessons
    const lessons: PlannedLesson[] = []
    const push = (rs: Row[]) => {
      const l = makeLesson(rs)
      if (l) lessons.push(l)
    }
    if (def.keepExam) {
      for (const { c } of scored) {
        // split one exam into lessons; a new source text always starts a new lesson
        const nGraded = c.filter((r) => !isRead(r)).length
        const size = Math.ceil(nGraded / Math.ceil(nGraded / def.max))
        const first = lessons.length
        let cur: Row[] = []
        let n = 0
        let card: Row | null = null
        for (const r of c) {
          if ((isRead(r) && n > 0) || n >= size) {
            push(cur)
            // a later part of the same text opens with the text again
            cur = card && !isRead(r) ? [card] : []
            n = 0
          }
          if (isRead(r)) card = r
          cur.push(r)
          if (!isRead(r)) n++
        }
        // a lone leftover task (maybe behind its repeated text) joins the previous lesson of the same paper
        const lone = cur[cur.length - 1]
        if (n === 1 && lessons.length > first && (cur.length === 1 || (cur.length === 2 && cur[0] === card && !isRead(lone)))) {
          const last = lessons[lessons.length - 1]
          last.ids.push(lone[0])
          last.graded.push(lone[0])
          last.pts += lone[3]
        } else push(cur)
        const made = lessons.length - first
        if (made > 1) for (let i = first; i < lessons.length; i++) lessons[i].part = [i - first + 1, made]
      }
    } else {
      let cur: Row[] = []
      for (const { c } of scored) {
        cur.push(...c)
        const pts = cur.reduce((a, r) => a + r[3], 0)
        if (cur.length >= def.max || pts >= def.budget) {
          push(cur)
          cur = []
        }
      }
      push(cur)
    }
    return { ...def, lessons, tasks: rows.filter((r) => !isRead(r)).length }
  })
  return { subject, level, tracks: tracks.filter((t) => t.lessons.length) }
}

/* ------------------------------ progress ------------------------------ */

export const lessonDone = (l: PlannedLesson, tasks: Record<string, TaskProgress>) => l.graded.every((id) => tasks[id])
export const lessonStarted = (l: PlannedLesson, tasks: Record<string, TaskProgress>) => l.graded.some((id) => tasks[id])

export function trackState(t: CourseTrack, tasks: Record<string, TaskProgress>) {
  const done = t.lessons.filter((l) => lessonDone(l, tasks)).length
  const cur = t.lessons.findIndex((l) => !lessonDone(l, tasks))
  return { done, cur, total: t.lessons.length }
}

/** Next lesson: round-robin over the tracks, the one with the fewest finished lessons first. */
export function nextLesson(course: Course, tasks: Record<string, TaskProgress>) {
  let best: { track: CourseTrack; index: number; done: number } | null = null
  for (const track of course.tracks) {
    const st = trackState(track, tasks)
    if (st.cur < 0) continue
    if (!best || st.done < best.done) best = { track, index: st.cur, done: st.done }
  }
  return best && { track: best.track, index: best.index, lesson: best.track.lessons[best.index] }
}

/* ------------------------------ loading ------------------------------ */

export interface LessonItem {
  exam: Exam
  task: Task
}

export async function loadItems(ids: string[]): Promise<LessonItem[]> {
  const examIds = [...new Set(ids.map(examIdOf))]
  const exams = new Map((await Promise.all(examIds.map((e) => loadExam(e).catch(() => null)))).filter(Boolean).map((e) => [e!.id, e!]))
  const out: LessonItem[] = []
  for (const id of ids) {
    const exam = exams.get(examIdOf(id))
    const task = exam?.items.find((t) => t.id === id)
    if (exam && task) out.push({ exam, task })
  }
  return out
}

/** "2019, 2022, 2024" or "2017–2024" when long */
export function yearsLabel(years: number[]) {
  if (years.length <= 3) return years.join(', ')
  return `${years[0]}–${years[years.length - 1]}`
}
