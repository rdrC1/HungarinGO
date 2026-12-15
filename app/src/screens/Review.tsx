import { useState } from 'react'
import { LEVELS, SUBJECTS, examIdOf, filterExams, loadExam } from '../data'
import { useStore } from '../store'
import type { LessonItem } from '../components/Lesson'
import { StatChips } from './Learn'
import { useIndex } from './hooks'

async function buildItems(ids: string[]): Promise<LessonItem[]> {
  const out: LessonItem[] = []
  for (const id of ids) {
    try {
      const exam = await loadExam(examIdOf(id))
      const task = exam.items.find((t) => t.id === id)
      if (task) out.push({ exam, task })
    } catch {
      /* skip missing */
    }
  }
  return out
}

function shuffle<T>(a: T[]) {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

export function Review({ onStart }: { onStart: (items: LessonItem[], title: string) => void }) {
  const tasks = useStore((s) => s.tasks)
  const subject = useStore((s) => s.subject)
  const level = useStore((s) => s.level)
  const { index } = useIndex()
  const [busy, setBusy] = useState<string | null>(null)
  const now = Date.now()
  const due = Object.entries(tasks)
    .filter(([, p]) => p.due <= now)
    .sort((a, b) => a[1].s - b[1].s)
  const weak = Object.entries(tasks).filter(([, p]) => p.b < 0.5)
  const subj = SUBJECTS[subject]

  const run = async (key: string, ids: string[], title: string) => {
    setBusy(key)
    const items = await buildItems(ids)
    setBusy(null)
    if (items.length) onStart(items, title)
  }

  const randomIds = () => {
    if (!index) return []
    const pool = filterExams(index.exams, subject, level).flatMap((e) => e.lessons.flatMap((l) => l.ids))
    const fresh = pool.filter((id) => !tasks[id])
    return shuffle(fresh.length >= 5 ? fresh : pool).slice(0, 5)
  }

  const cards = [
    {
      key: 'due',
      emoji: '🔁',
      title: 'Esedékes ismétlés',
      desc: due.length ? `${due.length} feladat vár ismétlésre` : 'Most nincs esedékes feladat',
      disabled: !due.length,
      go: () => run('due', due.slice(0, 8).map(([id]) => id), 'Ismétlés'),
    },
    {
      key: 'weak',
      emoji: '🎯',
      title: 'Gyenge pontok',
      desc: weak.length ? `${weak.length} feladat, ahol 50% alatt teljesítettél` : 'Még nincs ilyen feladat',
      disabled: !weak.length,
      go: () => run('weak', shuffle(weak.map(([id]) => id)).slice(0, 6), 'Gyenge pontok'),
    },
    {
      key: 'mix',
      emoji: '🎲',
      title: `Vegyes gyakorlás – ${subj.short}`,
      desc: `5 véletlen feladat különböző évekből (${LEVELS[level].toLowerCase()})`,
      disabled: !index,
      go: () => run('mix', randomIds(), 'Vegyes gyakorlás'),
    },
  ]

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <h1>Gyakorlás</h1>
          <StatChips />
        </div>
      </header>
      <div className="page">
        <div className="list" style={{ marginTop: 8 }}>
          {cards.map((c) => (
            <button key={c.key} className="row" disabled={c.disabled || !!busy} onClick={c.go} style={{ opacity: c.disabled ? 0.5 : 1 }}>
              <span style={{ fontSize: 30 }}>{c.emoji}</span>
              <span className="grow">
                <b>{c.title}</b>
                <small>{c.desc}</small>
              </span>
              {busy === c.key ? <span className="spinner" style={{ margin: 0, width: 20, height: 20 }} /> : '›'}
            </button>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 14, margin: '16px 4px' }}>
          Az ismétlés térközös módszerrel ütemez: amit jól tudtál, ritkábban, amit nem, hamarabb kerül elő újra.
        </p>
      </div>
    </>
  )
}
