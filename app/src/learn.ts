import { useEffect, useState } from 'react'
import { DATA } from './data'
import { useStore } from './store'
import type { Level, Run, SubjectId } from './types'

/* Study notes (Tananyag): loading, and the progress that unlocks a subject's practice. */

export type LRun = Run // flags: 1 bold, 2 italic, 4 sup, 8 sub, 16 formula
export interface Item {
  r: LRun[]
  c?: ListNode
}
export interface ListNode {
  t: 'ul' | 'ol'
  i: Item[]
}
export type Node =
  | { t: 'p' | 'note' | 'warn'; r: LRun[] }
  | ListNode
  | { t: 'tb'; rows: LRun[][][] }
  | { t: 'qa'; q: LRun[]; a: LRun[] }
export interface Section {
  h: string
  e?: 1
  b: Node[]
}
export interface Topic {
  id: string
  title: string
  sum: string
  e?: 1
  s: Section[]
  /** linked tasks ("taskId" or "taskId@readingCardId"), közép / emelt, newest first */
  k: string[]
  x: string[]
}
export interface Group {
  title: string
  topics: Topic[]
}
export interface Notes {
  subject: SubjectId
  groups: Group[]
}

const cache = new Map<SubjectId, Promise<Notes>>()
const ready = new Map<SubjectId, Notes>()
/** Notes that have already arrived, so screens can render them in the first frame. */
export const peekNotes = (subject: SubjectId | undefined) => (subject ? ready.get(subject) : undefined)
export function loadNotes(subject: SubjectId) {
  let p = cache.get(subject)
  if (!p) {
    p = fetch(`${DATA}learn/${subject}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`${subject}: ${r.status}`)
      const n: Notes = await r.json()
      ready.set(subject, n)
      return n
    })
    p.catch(() => cache.delete(subject))
    cache.set(subject, p)
  }
  return p
}

export function useNotes(subject: SubjectId | undefined) {
  const [state, setS] = useState<{ subject?: SubjectId; notes: Notes | null; error: boolean }>({
    notes: null,
    error: false,
  })
  const cached = peekNotes(subject)
  useEffect(() => {
    if (!subject || peekNotes(subject)) return
    let alive = true
    loadNotes(subject).then(
      (notes) => alive && setS({ subject, notes, error: false }),
      () => alive && setS({ subject, notes: null, error: true }),
    )
    return () => {
      alive = false
    }
  }, [subject])
  if (cached) return { subject, notes: cached, error: false }
  return state.subject === subject ? state : { subject, notes: null, error: false }
}

export const visible = (t: Topic, level: Level) => level === 'emelt' || !t.e
export const topicKey = (subject: SubjectId, id: string) => `${subject}:${id}`
export const topicsFor = (notes: Notes, level: Level) =>
  notes.groups.flatMap((g) => g.topics.filter((t) => visible(t, level)))

/** The exam tasks a topic is practised on at this level. */
export const topicPool = (t: Topic, level: Level) =>
  level === 'emelt' ? (t.x.length ? t.x : t.k) : t.k.length ? t.k : t.x

export interface Gate {
  ready: boolean
  done: number
  total: number
  /** practice for this subject is open: every topic at the level is learned, or the learner skipped ahead */
  open: boolean
  /** open only because the learner chose to skip the notes */
  skipped: boolean
  next?: Topic
}

/** How far the learner is with a subject's study notes; practice opens once all are learned. */
export function useGate(subject: SubjectId | undefined, level: Level | undefined): Gate {
  const { notes } = useNotes(subject)
  const learned = useStore((s) => s.learned)
  const skip = useStore((s) => (subject ? !!s.skipStudy[subject] : false))
  if (!notes || !subject || !level) return { ready: false, done: 0, total: 0, open: false, skipped: false }
  const all = topicsFor(notes, level)
  const done = all.filter((t) => learned[topicKey(subject, t.id)]).length
  const complete = all.length > 0 && done === all.length
  return {
    ready: true,
    done,
    total: all.length,
    open: complete || skip,
    skipped: skip && !complete,
    next: all.find((t) => !learned[topicKey(subject, t.id)]),
  }
}

/** "a matek", "az angol": the Hungarian definite article for a word. */
export const withArticle = (w: string) => `${/^[aáeéiíoóöőuúüű]/i.test(w) ? 'az' : 'a'} ${w}`

/**
 * Pick up to n tasks from topic pools, preferring ones not practised yet. entries: [pool entry, topic key].
 * Returns the lesson ids (source texts in front of the tasks that need them) and each task's topic.
 */
export function pickTasks(entries: [string, string][], seen: (id: string) => boolean, n = 4) {
  const fresh = entries.filter(([e]) => !seen(e.split('@')[0]))
  const src = [...(fresh.length >= n ? fresh : entries)]
  for (let i = src.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[src[i], src[j]] = [src[j], src[i]]
  }
  const ids: string[] = []
  const topics: Record<string, string> = {}
  for (const [e, k] of src.slice(0, n)) {
    const [id, ctx] = e.split('@')
    if (ids.includes(id)) continue
    if (ctx && !ids.includes(ctx)) ids.push(ctx)
    ids.push(id)
    topics[id] = k
  }
  return { ids, topics }
}
