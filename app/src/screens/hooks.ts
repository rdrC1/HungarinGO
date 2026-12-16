import { useEffect, useMemo, useState } from 'react'
import { loadCatalog, peekCatalog, type Catalog } from '../data'
import { buildCourse, type Course } from '../course'
import { useStore } from '../store'
import type { Level, SubjectId } from '../types'

export function useCatalog(subject: SubjectId | undefined, level: Level | undefined) {
  const [state, setState] = useState<{ key: string; cat: Catalog | null; error: Error | null }>({
    key: '',
    cat: null,
    error: null,
  })
  const key = subject && level ? `${subject}-${level}` : ''
  const cached = subject && level ? peekCatalog(subject, level) : undefined
  useEffect(() => {
    if (!subject || !level || peekCatalog(subject, level)) return
    let alive = true
    loadCatalog(subject, level).then(
      (cat) => alive && setState({ key: `${subject}-${level}`, cat, error: null }),
      (error) => alive && setState({ key: `${subject}-${level}`, cat: null, error }),
    )
    return () => {
      alive = false
    }
  }, [subject, level])
  if (cached) return { key, cat: cached, error: null }
  return state.key === key ? state : { key, cat: null, error: null }
}

export function useCourse(subject: SubjectId | undefined, level: Level | undefined) {
  const seed = useStore((s) => s.seed)
  const skill = useStore((s) => s.skill)
  const { cat, error } = useCatalog(subject, level)
  const course = useMemo<Course | null>(
    () => (cat && subject && level ? buildCourse(cat, subject, level, seed, skill) : null),
    [cat, subject, level, seed, skill],
  )
  return { course, cat, error }
}

/** Subjects in the learner's plan, in the usual order. */
export function usePlan() {
  const plan = useStore((s) => s.plan)
  const order: SubjectId[] = ['magyar', 'mat', 'tort', 'angol']
  return order.filter((s) => plan[s]).map((s) => ({ subject: s, level: plan[s]! }))
}
