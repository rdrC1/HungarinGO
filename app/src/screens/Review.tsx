import { useEffect, useMemo, useState } from 'react'
import { warmTasks } from '../preload'
import { LEVEL_SHORT, SUBJECTS, examIdOf, loadCatalog } from '../data'
import { useStore, type Drill } from '../store'
import { Icon } from '../icons'
import { Stats } from '../components/ui'
import { useStartLesson } from '../App'
import { pickTasks, topicKey, topicPool, topicsFor, useNotes } from '../learn'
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

/** Ismétlés works from the study notes: tasks practised in topics come back here, and answers count for their topic. */
export function Review() {
  const drill = useStore((s) => s.drill)
  const plan = usePlan()
  const start = useStartLesson()
  const [busy, setBusy] = useState<string | null>(null)
  const now = Date.now()
  const all = Object.entries(drill)
  const due = all.filter(([, p]) => p.due <= now).sort((a, b) => a[1].s - b[1].s)
  const weak = all.filter(([, p]) => p.b < 0.5)
  const soon = all.filter(([, p]) => p.due > now && p.due - now < 86400000 * 2).length
  const dueIds = due
    .slice(0, 6)
    .map(([id]) => id)
    .join(',')
  useEffect(() => {
    if (dueIds) warmTasks(dueIds.split(','), true)
  }, [dueIds])

  const run = async (key: string, items: [string, Drill][], title: string) => {
    setBusy(key)
    try {
      const topics = Object.fromEntries(items.map(([id, p]) => [id, p.k]))
      await start(await withContext(items.map(([id]) => id)), title, topics)
    } finally {
      setBusy(null)
    }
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
            <button className="btn block" disabled={!!busy} onClick={() => run('due', due.slice(0, 6), 'Ismétlés')}>
              {busy === 'due' ? 'Betöltés…' : due.length > 6 ? 'Az első 6 indítása' : 'Ismétlés indítása'}
            </button>
          </>
        ) : (
          <>
            <span className="review-none">Ma nincs esedékes ismétlés</span>
            <small>
              {soon > 0
                ? `A következő 2 napban ${soon} feladat jön vissza.`
                : all.length
                  ? 'Ami nem ment, másnap visszajön, ami jól ment, egyre ritkábban.'
                  : 'Amit a tananyag témáinál gyakorolsz, itt jön vissza: ami nem ment, másnap, ami jól ment, egyre ritkábban.'}
            </small>
          </>
        )}
      </div>

      <h2 className="section">A tananyagból</h2>
      <div className="list">
        {weak.length > 0 && (
          <button
            className="row"
            disabled={!!busy}
            onClick={() => run('weak', shuffle(weak).slice(0, 5), 'Gyenge pontok')}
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
          <MixedRow key={p.subject} subject={p.subject} level={p.level} busy={busy} setBusy={setBusy} />
        ))}
      </div>
    </div>
  )
}

/** New tasks from the topics already learned in a subject (from all of its topics while none is). */
function MixedRow({
  subject,
  level,
  busy,
  setBusy,
}: {
  subject: SubjectId
  level: Level
  busy: string | null
  setBusy: (b: string | null) => void
}) {
  const { notes } = useNotes(subject)
  const learned = useStore((s) => s.learned)
  const drill = useStore((s) => s.drill)
  const start = useStartLesson()
  const topics = notes ? topicsFor(notes, level) : []
  const got = topics.filter((t) => learned[topicKey(subject, t.id)])
  const from = got.length ? got : topics
  const entries = from.flatMap((t) => topicPool(t, level).map((e): [string, string] => [e, topicKey(subject, t.id)]))

  // picked ahead so the exam texts are loaded before the row is tapped
  const drillCount = Object.keys(drill).length
  const pick = useMemo(
    () => pickTasks(entries, (id) => !!drill[id], 4),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries.length, got.length, drillCount],
  )
  useEffect(() => {
    if (pick.ids.length) warmTasks(pick.ids)
  }, [pick])

  const go = async () => {
    const { ids, topics: map } = pick
    setBusy(subject)
    try {
      await start(ids, `Vegyes · ${SUBJECTS[subject].short}`, map)
    } finally {
      setBusy(null)
    }
  }

  return (
    <button
      className="row"
      disabled={!!busy || !entries.length}
      onClick={go}
      style={{ '--c': SUBJECTS[subject].color } as React.CSSProperties}
    >
      <span className="subject-mark" />
      <span className="grow">
        <b>
          Vegyes · {SUBJECTS[subject].short} {LEVEL_SHORT[level]}
        </b>
        <small>
          {!notes
            ? 'Betöltés…'
            : got.length
              ? `Feladatok ${got.length} megtanult témából`
              : 'Még nincs megtanult téma: feladatok az egész tananyagból'}
        </small>
      </span>
      {busy === subject ? <span className="spinner small" /> : <Icon name="caretRight" size={16} className="faint" />}
    </button>
  )
}
