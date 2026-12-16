import { useSyncExternalStore } from 'react'
import type { Level, SubjectId } from './types'

export interface TaskProgress {
  /** last score 0..1 */
  s: number
  /** best score */
  b: number
  /** times answered */
  c: number
  /** last answered (ms) */
  t: number
  /** spaced-repetition: next due (ms), interval (days), ease */
  due: number
  iv: number
  ef: number
}

/** A task practised in a study topic, with the topic it belongs to. */
export interface Drill extends TaskProgress {
  /** topic key, "subject:topicId" */
  k: string
}

/** How the learner rated themselves during onboarding; changes the lesson order. */
export type Skill = 'kezdo' | 'atlag' | 'eros'

export interface State {
  v: 2
  /** set when the onboarding questions were answered */
  onboarded: boolean
  created: number
  /** per-learner seed: every save gets its own mix of exam years */
  seed: number
  name: string
  /** year of the May exam the learner is preparing for; 0 = just practising */
  examYear: number
  /** chosen subjects and their level */
  plan: Partial<Record<SubjectId, Level>>
  skill: Skill
  /** subject shown on the home screen */
  current: SubjectId
  xp: number
  days: Record<string, number> // yyyy-mm-dd -> xp earned
  streak: number
  streakDay: string // last day the streak counted
  freezes: number
  goal: number
  theme: 'system' | 'light' | 'dark'
  tasks: Record<string, TaskProgress>
  notes: Record<string, string>
  /** study topics marked as learned: "subject:topicId" -> time (ms) */
  learned: Record<string, number>
  /** practice inside a study topic, kept apart from the course: "subject:topicId" -> taskId -> best score */
  practice: Record<string, Record<string, number>>
  /** review schedule of tasks practised in study topics; this is what Ismétlés works from */
  drill: Record<string, Drill>
  /** subjects whose practice was opened before finishing the study notes */
  skipStudy: Partial<Record<SubjectId, number>>
}

const KEY = 'hungaringo:v2'
const OLD_KEY = 'hungaringo:v1'

function fresh(): State {
  return {
    v: 2,
    onboarded: false,
    created: Date.now(),
    seed: Math.floor(Math.random() * 2 ** 31),
    name: '',
    examYear: 0,
    plan: {},
    skill: 'atlag',
    current: 'magyar',
    xp: 0,
    days: {},
    streak: 0,
    streakDay: '',
    freezes: 1,
    goal: 50,
    theme: 'system',
    tasks: {},
    notes: {},
    learned: {},
    practice: {},
    drill: {},
    skipStudy: {},
  }
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...fresh(), ...JSON.parse(raw) }
    // carry progress over from the first version (no plan yet: onboarding runs again)
    const old = localStorage.getItem(OLD_KEY)
    if (old) return migrate(JSON.parse(old))
  } catch {
    /* ignore */
  }
  return fresh()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function migrate(o: any): State {
  const s = fresh()
  for (const k of ['xp', 'days', 'streak', 'streakDay', 'freezes', 'goal', 'theme', 'tasks', 'notes'] as const)
    if (o?.[k] !== undefined) (s as unknown as Record<string, unknown>)[k] = o[k]
  if (o?.subject && o?.level) {
    s.plan = { [o.subject]: o.level }
    s.current = o.subject
  }
  return s
}

let state: State = load()
const listeners = new Set<() => void>()

export function getState() {
  return state
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* quota */
  }
}

export function setState(patch: Partial<State> | ((s: State) => Partial<State>)) {
  const p = typeof patch === 'function' ? patch(state) : patch
  state = { ...state, ...p }
  persist()
  listeners.forEach((l) => l())
}

export function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state))
}

export function dayKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

function daysBetween(a: string, b: string) {
  const da = new Date(a + 'T12:00:00')
  const db = new Date(b + 'T12:00:00')
  return Math.round((db.getTime() - da.getTime()) / 86400000)
}

/** Streak as it should be displayed today (0 if broken and not repairable). */
export function liveStreak(s: State = state) {
  if (!s.streakDay) return 0
  const gap = daysBetween(s.streakDay, dayKey())
  if (gap <= 1) return s.streak
  if (gap === 2 && s.freezes > 0) return s.streak
  return 0
}

/* ---------------------------- levels ---------------------------- */

/** Total XP needed to reach level L: 0, 50, 150, 300, 500, 750 … */
export const xpForLevel = (L: number) => 25 * (L - 1) * L

export function levelOf(xp: number) {
  let L = 1
  while (xpForLevel(L + 1) <= xp) L++
  const from = xpForLevel(L)
  const to = xpForLevel(L + 1)
  return { level: L, into: xp - from, need: to - from, frac: (xp - from) / (to - from) }
}

/* ----------------------------- actions ---------------------------- */

export function addXp(amount: number) {
  const today = dayKey()
  setState((s) => {
    let { streak, freezes } = s
    if (s.streakDay !== today) {
      const gap = s.streakDay ? daysBetween(s.streakDay, today) : 99
      if (gap === 1) streak += 1
      else if (gap === 2 && freezes > 0) {
        freezes -= 1
        streak += 1
      } else streak = 1
      // earn a streak freeze every 7 days (max 2)
      if (streak % 7 === 0) freezes = Math.min(2, freezes + 1)
    }
    return {
      xp: s.xp + amount,
      days: { ...s.days, [today]: (s.days[today] || 0) + amount },
      streak,
      freezes,
      streakDay: today,
    }
  })
}

/** XP for one graded task: bigger tasks are worth more. */
export function taskXp(score: number, pts?: number) {
  const weight = Math.min(3, Math.max(1, (pts ?? 4) / 5))
  return Math.round((5 + 10 * score) * weight)
}

/** SM-2 style update of a task's progress for a new score (0..1). */
function schedule(prev: TaskProgress | undefined, score: number): TaskProgress {
  const now = Date.now()
  const q = Math.round(score * 5) // 0..5
  let ef = prev?.ef ?? 2.5
  let iv = prev?.iv ?? 0
  ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
  if (q < 3) iv = 1
  else if (!iv) iv = q === 5 ? 4 : 2
  else iv = Math.round(iv * ef)
  return {
    s: score,
    b: Math.max(prev?.b ?? 0, score),
    c: (prev?.c ?? 0) + 1,
    t: now,
    iv,
    ef,
    due: now + iv * 86400000,
  }
}

/** Record a graded answer in the Gyakorlás course. */
export function gradeTask(id: string, score: number) {
  const tp = schedule(state.tasks[id], score)
  setState((s) => ({ tasks: { ...s.tasks, [id]: tp } }))
}

export function saveNote(id: string, text: string) {
  setState((s) => ({ notes: { ...s.notes, [id]: text } }))
}

export function resetAll() {
  localStorage.removeItem(KEY)
  localStorage.removeItem(OLD_KEY)
  state = fresh()
  listeners.forEach((l) => l())
}

export function exportProgress() {
  return JSON.stringify(state)
}

export function importProgress(json: string) {
  const parsed = JSON.parse(json)
  if (parsed?.v === 2) setState({ ...fresh(), ...parsed })
  else if (parsed?.v === 1) setState(migrate(parsed))
  else throw new Error('Ismeretlen fájlformátum')
}

/** XP for working through a study topic's notes. */
export const LEARN_XP = 10

/** Mark a study topic as learned (or not). Learning one counts towards the daily goal. */
export function setLearned(key: string, on: boolean) {
  if (on && !state.learned[key]) addXp(LEARN_XP)
  setState((s) => {
    const learned = { ...s.learned }
    if (on) learned[key] = Date.now()
    else delete learned[key]
    return { learned }
  })
}

/**
 * Record a task practised from the study notes (in a topic or in Ismétlés). It counts for its topic and is
 * scheduled for review, but does not move the Gyakorlás course. Returns the next review in days.
 */
export function gradePractice(topic: string, id: string, score: number) {
  const tp = schedule(state.drill[id], score)
  setState((s) => {
    const prev = s.practice[topic] ?? {}
    return {
      practice: { ...s.practice, [topic]: { ...prev, [id]: Math.max(prev[id] ?? 0, score) } },
      drill: { ...s.drill, [id]: { ...tp, k: topic } },
    }
  })
  return tp.iv
}

/** Open (or close again) a subject's practice without finishing its study notes. */
export function setSkipStudy(subject: SubjectId, on: boolean) {
  setState((s) => {
    const skipStudy = { ...s.skipStudy }
    if (on) skipStudy[subject] = Date.now()
    else delete skipStudy[subject]
    return { skipStudy }
  })
}
