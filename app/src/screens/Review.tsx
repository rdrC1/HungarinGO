import { useState } from 'react'
import { F_READ, LEVEL_SHORT, SUBJECTS, examIdOf, loadCatalog } from '../data'
import { useStore } from '../store'
import { Icon } from '../icons'
import { Stats } from '../components/ui'
import { useStartLesson } from '../App'
import { usePlan } from './hooks'
import type { Level, SubjectId } from '../types'

function shuffle<T>(a: T[]) {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

/** Add the source text in front of tasks that need one. */
async function withContext(ids: string[]) {
  const out: string[] = []
  for (const id of ids) {
    const [subject, level] = examIdOf(id).split('-') as [SubjectId, Level]
    try {
      const row = (await loadCatalog(subject, level)).tasks.find((r) => r[0] === id)
      if (row?.[6] && !out.includes(row[6])) out.push(row[6])
    } catch {
      /* ignore */
    }
    out.push(id)
  }
  return out
}

export function Review() {
  const tasks = useStore((s) => s.tasks)
  const plan = usePlan()
  const start = useStartLesson()
  const [busy, setBusy] = useState<string | null>(null)
  const now = Date.now()
  const due = Object.entries(tasks)
    .filter(([, p]) => p.due <= now)
    .sort((a, b) => a[1].s - b[1].s)
  const weak = Object.entries(tasks).filter(([, p]) => p.b < 0.5)
  const soon = Object.values(tasks).filter((p) => p.due > now && p.due - now < 86400000 * 2).length

  const run = async (key: string, ids: string[], title: string) => {
    setBusy(key)
    try {
      await start(await withContext(ids), title)
    } finally {
      setBusy(null)
    }
  }

  const mixed = async (subject: SubjectId, level: Level) => {
    const cat = await loadCatalog(subject, level)
    const pool = cat.tasks.filter((r) => !(r[5] & F_READ) && !r[6]).map((r) => r[0])
    const fresh = pool.filter((id) => !tasks[id])
    return shuffle(fresh.length >= 4 ? fresh : pool).slice(0, subject === 'mat' ? 3 : 2)
  }

  return (
    <div className="page">
      <header className="head">
        <h1>Ismétlés</h1>
        <Stats />
      </header>

      <div className="review-hero">
        {due.length > 0 ? (
          <>
            <b className="num">{due.length}</b>
            <span>feladat esedékes ma</span>
            <button
              className="btn block"
              disabled={!!busy}
              onClick={() =>
                run(
                  'due',
                  due.slice(0, 6).map(([id]) => id),
                  'Ismétlés',
                )
              }
            >
              {busy === 'due' ? 'Betöltés…' : due.length > 6 ? 'Az első 6 indítása' : 'Ismétlés indítása'}
            </button>
          </>
        ) : (
          <>
            <span className="review-none">Ma nincs esedékes ismétlés</span>
            <small>
              {soon > 0
                ? `A következő 2 napban ${soon} feladat jön vissza.`
                : 'Ami nem ment, másnap visszajön, ami jól ment, egyre ritkábban.'}
            </small>
          </>
        )}
      </div>

      <h2 className="section">Gyakorlás</h2>
      <div className="list">
        {weak.length > 0 && (
          <button
            className="row"
            disabled={!!busy}
            onClick={() => run('weak', shuffle(weak.map(([id]) => id)).slice(0, 5), 'Gyenge pontok')}
          >
            <span className="grow">
              <b>Gyenge pontok</b>
              <small>{weak.length} feladat 50% alatti legjobb eredménnyel</small>
            </span>
            {busy === 'weak' ? (
              <span className="spinner small" />
            ) : (
              <Icon name="caretRight" size={16} className="faint" />
            )}
          </button>
        )}
        {plan.map((p) => (
          <button
            key={p.subject}
            className="row"
            disabled={!!busy}
            onClick={async () => {
              setBusy(p.subject)
              try {
                await start(await mixed(p.subject, p.level), `Vegyes · ${SUBJECTS[p.subject].short}`)
              } finally {
                setBusy(null)
              }
            }}
            style={{ '--c': SUBJECTS[p.subject].color } as React.CSSProperties}
          >
            <span className="subject-mark" />
            <span className="grow">
              <b>
                Vegyes · {SUBJECTS[p.subject].short} {LEVEL_SHORT[p.level]}
              </b>
              <small>Új feladatok, vegyesen</small>
            </span>
            {busy === p.subject ? (
              <span className="spinner small" />
            ) : (
              <Icon name="caretRight" size={16} className="faint" />
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
