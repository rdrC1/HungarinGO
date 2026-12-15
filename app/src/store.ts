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

export interface State {
  v: 1
  xp: number
  days: Record<string, number> // yyyy-mm-dd -> xp earned
  streak: number
  streakDay: string // last day the streak counted
  freezes: number
  goal: number
  subject: SubjectId
  level: Level
  theme: 'system' | 'light' | 'dark'
  tasks: Record<string, TaskProgress>
  notes: Record<string, string>
  onboarded: boolean
}

const KEY = 'hungaringo:v1'

const initial: State = {
  v: 1,
  xp: 0,
  days: {},
  streak: 0,
  streakDay: '',
  freezes: 1,
  goal: 50,
  subject: 'mat',
  level: 'kozep',
  theme: 'system',
  tasks: {},
  notes: {},
  onboarded: false,
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...initial, ...JSON.parse(raw) }
  } catch {
    /* ignore */
  }
  return initial
}

let state: State = load()
const listeners = new Set<() => void>()

export function getState() {
  return state
}

export function setState(patch: Partial<State> | ((s: State) => Partial<State>)) {
  const p = typeof patch === 'function' ? patch(state) : patch
  state = { ...state, ...p }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* quota */
  }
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

/** Record a self-graded answer (score 0..1) and update the SM-2 style schedule. */
export function gradeTask(id: string, score: number) {
  const now = Date.now()
  setState((s) => {
    const prev = s.tasks[id]
    const q = Math.round(score * 5) // 0..5
    let ef = prev?.ef ?? 2.5
    let iv = prev?.iv ?? 0
    ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
    if (q < 3) iv = 1
    else if (!iv) iv = q === 5 ? 4 : 2
    else iv = Math.round(iv * ef)
    const tp: TaskProgress = {
      s: score,
      b: Math.max(prev?.b ?? 0, score),
      c: (prev?.c ?? 0) + 1,
      t: now,
      iv,
      ef,
      due: now + iv * 86400000,
    }
    return { tasks: { ...s.tasks, [id]: tp } }
  })
}

export function saveNote(id: string, text: string) {
  setState((s) => ({ notes: { ...s.notes, [id]: text } }))
}

export function resetAll() {
  localStorage.removeItem(KEY)
  state = { ...initial }
  listeners.forEach((l) => l())
}

export function exportProgress() {
  return JSON.stringify(state)
}

export function importProgress(json: string) {
  const parsed = JSON.parse(json)
  if (parsed?.v !== 1) throw new Error('Ismeretlen formátum')
  setState({ ...initial, ...parsed })
}
