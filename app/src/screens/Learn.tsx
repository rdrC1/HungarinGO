import { useEffect, useState } from 'react'
import { LEVELS, SUBJECTS, SUBJECT_ORDER, examTitle, filterExams } from '../data'
import { dayKey, liveStreak, setState, useStore } from '../store'
import type { ExamMeta } from '../types'
import { Icon, Sheet } from '../components/ui'
import { useIndex } from './hooks'
import './learn.css'

export function StatChips() {
  const streak = useStore((s) => liveStreak(s))
  const xp = useStore((s) => s.xp)
  return (
    <>
      <span className="chip flame" title="Napi sorozat">
        <Icon.flame /> <b>{streak}</b>
      </span>
      <span className="chip gold" title="Összes XP">
        <Icon.bolt /> <b>{xp}</b>
      </span>
    </>
  )
}

export function Learn({ onStart }: { onStart: (exam: ExamMeta, lessonIdx: number) => void }) {
  const subject = useStore((s) => s.subject)
  const level = useStore((s) => s.level)
  const tasks = useStore((s) => s.tasks)
  const todayXp = useStore((s) => s.days[dayKey()] ?? 0)
  const goal = useStore((s) => s.goal)
  const [picker, setPicker] = useState(false)
  const { index, error } = useIndex()
  const subj = SUBJECTS[subject]
  const exams = index ? filterExams(index.exams, subject, level) : []

  // first not-yet-finished lesson = "current"
  let current: string | null = null
  for (const e of [...exams].reverse()) {
    e.lessons.forEach((l, k) => {
      if (!current && !l.ids.every((id) => tasks[id])) current = `${e.id}#${k}`
    })
  }

  return (
    <div style={{ ['--accent' as string]: subj.color }}>
      <header className="topbar">
        <div className="topbar-inner">
          <button className="subject-btn" onClick={() => setPicker(true)}>
            <span className="subject-ico" style={{ background: subj.soft }}>
              {subj.icon}
            </span>
            <span>{subj.short}</span>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <span style={{ flex: 1 }} />
          <StatChips />
        </div>
      </header>

      <div className="page">
        <div className="seg" style={{ marginTop: 4 }}>
          {(['kozep', 'emelt'] as const).map((l) => (
            <button key={l} aria-pressed={level === l} onClick={() => setState({ level: l })}>
              {LEVELS[l]}
            </button>
          ))}
        </div>

        <div className="card goal-card">
          <div className="goal-ring" style={{ ['--p' as string]: Math.min(1, todayXp / goal) }}>
            <Icon.bolt />
          </div>
          <div style={{ flex: 1 }}>
            <b>{todayXp >= goal ? 'Napi cél teljesítve! 🎉' : 'Napi cél'}</b>
            <div className="progress" style={{ margin: '6px 0 2px' }}>
              <i style={{ width: `${Math.min(100, (todayXp / goal) * 100)}%`, background: 'var(--gold)' }} />
            </div>
            <small className="muted">
              {todayXp} / {goal} XP ma
            </small>
          </div>
        </div>

        {error && (
          <div className="empty">
            <div className="big">📡</div>
            Nem sikerült betölteni a feladatokat. Ellenőrizd a kapcsolatot.
          </div>
        )}
        {!index && !error && <div className="spinner" />}
        {index && exams.length === 0 && (
          <div className="empty">
            <div className="big">🗂️</div>
            Ehhez a tárgyhoz és szinthez még nincs feldolgozott feladatsor.
          </div>
        )}

        {exams.map((e) => (
          <Unit key={e.id} exam={e} current={current} tasks={tasks} onStart={onStart} />
        ))}
      </div>

      {picker && (
        <Sheet title="Tantárgy" onClose={() => setPicker(false)}>
          <div className="subject-grid">
            {SUBJECT_ORDER.map((id) => {
              const s = SUBJECTS[id]
              const n = index?.exams.filter((e) => e.subject === id).reduce((a, e) => a + e.tasks, 0) ?? 0
              return (
                <button
                  key={id}
                  className="subject-card"
                  aria-pressed={id === subject}
                  style={{ ['--c' as string]: s.color, ['--soft' as string]: s.soft }}
                  onClick={() => {
                    setState({ subject: id })
                    setPicker(false)
                  }}
                >
                  <span className="big">{s.icon}</span>
                  <b>{s.name}</b>
                  <small>{n} feladat</small>
                </button>
              )
            })}
          </div>
        </Sheet>
      )}
    </div>
  )
}

function Unit({
  exam,
  current,
  tasks,
  onStart,
}: {
  exam: ExamMeta
  current: string | null
  tasks: Record<string, unknown>
  onStart: (exam: ExamMeta, lessonIdx: number) => void
}) {
  const done = exam.lessons.filter((l) => l.ids.every((id) => tasks[id])).length
  const [open, setOpen] = useState(() => current?.startsWith(exam.id + '#') ?? false)
  useEffect(() => {
    if (current?.startsWith(exam.id + '#')) setOpen(true)
  }, [current, exam.id])
  return (
    <section className="unit">
      <button className="unit-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <div className="grow">
          <small>
            {LEVELS[exam.level]} · {exam.tasks} feladat{exam.pts ? ` · ${exam.pts} pont` : ''}
          </small>
          <h2>{examTitle(exam)}</h2>
        </div>
        <div className="unit-progress">
          {done}/{exam.lessons.length}
        </div>
      </button>
      {open && (
        <div className="path">
          {exam.lessons.map((l, k) => {
            const isDone = l.ids.every((id) => tasks[id])
            const started = l.ids.some((id) => tasks[id])
            const isCur = current === `${exam.id}#${k}`
            const x = Math.round(Math.sin(k * 0.9) * 80)
            return (
              <div key={k} className="node-wrap" style={{ transform: `translateX(${x}px)` }}>
                {isCur && <div className="node-tip">KEZDÉS</div>}
                <button
                  className={`node${isDone ? ' done' : ''}${isCur ? ' cur' : ''}`}
                  onClick={() => onStart(exam, k)}
                  aria-label={`Lecke: ${l.label}`}
                >
                  {isDone ? <Icon.check /> : started ? <Icon.star /> : <span>{k + 1}</span>}
                </button>
                <small className="node-label">{l.label}</small>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
