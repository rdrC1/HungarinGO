import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { LEVELS, SUBJECTS, SUBJECT_ORDER, daysToExam } from '../data'
import { setLearned, setSkipStudy, setState, useStore } from '../store'
import { Icon } from '../icons'
import { Bar, Stats } from '../components/ui'
import { useStartLesson } from '../App'
import {
  topicKey,
  topicPool,
  topicsFor,
  useGate,
  useNotes,
  visible,
  withArticle,
  type Group,
  type LRun,
  type ListNode,
  type Node,
  type Notes,
  type Topic,
} from '../learn'
import type { Level, SubjectId } from '../types'
import './study.css'

/* ------------------------------ rendering ------------------------------ */

function R({ runs }: { runs: LRun[] }) {
  return (
    <>
      {runs.map((run, i) => {
        if (typeof run === 'string') return <Fragment key={i}>{run}</Fragment>
        const [text, f] = run
        let el: ReactNode = text
        if (f & 4) el = <sup>{el}</sup>
        if (f & 8) el = <sub>{el}</sub>
        if (f & 16) el = <span className="fx">{el}</span>
        if (f & 2) el = <em>{el}</em>
        if (f & 1) el = <strong>{el}</strong>
        return <Fragment key={i}>{el}</Fragment>
      })}
    </>
  )
}

function List({ node }: { node: ListNode }) {
  const items = node.i.map((it, i) => (
    <li key={i}>
      <R runs={it.r} />
      {it.c && <List node={it.c} />}
    </li>
  ))
  return node.t === 'ol' ? <ol>{items}</ol> : <ul>{items}</ul>
}

function Card({ q, a }: { q: LRun[]; a: LRun[] }) {
  const [open, setOpen] = useState(false)
  return (
    <button className={`qa${open ? ' open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}>
      <span className="qa-q">
        <R runs={q} />
      </span>
      <span className="qa-a" key={open ? 'a' : 'hint'}>
        {open ? <R runs={a} /> : 'Koppints a válaszért'}
      </span>
    </button>
  )
}

function Block({ node }: { node: Node }) {
  switch (node.t) {
    case 'p':
      return (
        <p>
          <R runs={node.r} />
        </p>
      )
    case 'ul':
    case 'ol':
      return <List node={node} />
    case 'note':
      return (
        <div className="callout note">
          <Icon name="bulb" size={18} />
          <p>
            <R runs={node.r} />
          </p>
        </div>
      )
    case 'warn':
      return (
        <div className="callout warn">
          <Icon name="warn" size={18} />
          <p>
            <R runs={node.r} />
          </p>
        </div>
      )
    case 'tb':
      return (
        <div className="tb-wrap">
          <table>
            <thead>
              <tr>
                {node.rows[0].map((c, i) => (
                  <th key={i}>
                    <R runs={c} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {node.rows.slice(1).map((row, i) => (
                <tr key={i}>
                  {row.map((c, j) => (
                    <td key={j}>
                      <R runs={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'qa':
      return <Card q={node.q} a={node.a} />
  }
}

/* ------------------------------ routing ------------------------------ */

function parseHash(): { subject?: SubjectId; topic?: string } {
  const [, subject, topic] = location.hash.replace(/^#\/?/, '').split('/')
  return {
    subject: SUBJECT_ORDER.includes(subject as SubjectId) ? (subject as SubjectId) : undefined,
    topic: topic ? decodeURIComponent(topic) : undefined,
  }
}

function useHash() {
  const [h, setH] = useState(parseHash)
  useEffect(() => {
    const on = () => setH(parseHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return h
}

/* ------------------------------ screen ------------------------------ */

function Greeting() {
  const name = useStore((s) => s.name)
  const examYear = useStore((s) => s.examYear)
  const days = daysToExam(examYear)
  return (
    <header className="head home-head">
      <div className="grow">
        <h1>{name ? `Szia, ${name}!` : 'Tananyag'}</h1>
        {days !== null && (
          <p className="muted">{days === 0 ? 'Ma kezdődnek az írásbelik' : `${days} nap az írásbeliig`}</p>
        )}
      </div>
      <Stats />
    </header>
  )
}

export default function Study() {
  const current = useStore((s) => s.current)
  const plan = useStore((s) => s.plan)
  const hash = useHash()
  const subject = hash.subject ?? current
  const [levels, setLevels] = useState<Partial<Record<SubjectId, Level>>>({})
  const level = levels[subject] ?? plan[subject] ?? 'kozep'
  const { notes, error } = useNotes(subject)

  let topic: { t: Topic; g: Group } | null = null
  if (notes && hash.topic)
    for (const g of notes.groups) for (const t of g.topics) if (t.id === hash.topic) topic = { t, g }

  if (hash.topic && topic) return <TopicPage key={topic.t.id} subject={subject} level={level} notes={notes!} topic={topic.t} group={topic.g} />

  return (
    <div className="page study" style={{ '--c': SUBJECTS[subject].color } as React.CSSProperties}>
      <Greeting />
      <div className="seg seg-tight">
        {SUBJECT_ORDER.map((id) => (
          <button
            key={id}
            aria-pressed={id === subject}
            onClick={() => {
              location.hash = `#/study/${id}`
              if (plan[id]) setState({ current: id })
            }}
          >
            {SUBJECTS[id].short}
          </button>
        ))}
      </div>
      <div className="seg" style={{ marginTop: 8 }}>
        {(['kozep', 'emelt'] as const).map((l) => (
          <button key={l} aria-pressed={level === l} onClick={() => setLevels({ ...levels, [subject]: l })}>
            {LEVELS[l]}
          </button>
        ))}
      </div>
      {error && <div className="empty">Nem sikerült betölteni a tananyagot. Ellenőrizd az internetkapcsolatot.</div>}
      {!notes && !error && <div className="spinner" />}
      {notes && <TopicList subject={subject} level={level} notes={notes} />}
    </div>
  )
}

function TopicList({ subject, level, notes }: { subject: SubjectId; level: Level; notes: Notes }) {
  const learned = useStore((s) => s.learned)
  const practice = useStore((s) => s.practice)
  const planLevel = useStore((s) => s.plan[subject])
  const gate = useGate(subject, planLevel)
  const [q, setQ] = useState('')
  const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const needle = fold(q.trim())
  const all = topicsFor(notes, level)
  const done = all.filter((t) => learned[topicKey(subject, t.id)]).length
  const next = all.find((t) => !learned[topicKey(subject, t.id)])
  // practice for the subject opens once the notes at the planned level are done
  const samePlan = planLevel === level
  const openPractice = () => {
    setState({ current: subject })
    location.hash = '#/learn'
  }

  return (
    <>
      <div className="study-progress">
        <div className="goal-top">
          <b>{SUBJECTS[subject].name}</b>
          <span className="num">
            {done}/{all.length} téma
          </span>
        </div>
        <Bar value={all.length ? done / all.length : 0} color={SUBJECTS[subject].color} label="Megtanult témák" />
        {next && (
          <a className="btn block study-next" href={`#/study/${subject}/${next.id}`}>
            {done ? 'Folytatás: ' : 'Kezdés: '}
            {next.title}
          </a>
        )}
        {planLevel && gate.skipped ? (
          <p className="study-unlock faint">
            A gyakorlást a tananyag előtt megnyitottad.{' '}
            <button className="linkbtn" onClick={() => setSkipStudy(subject, false)}>
              Visszazárás
            </button>
          </p>
        ) : planLevel && gate.open ? (
          <>
            <p className="study-unlock">
              {samePlan || !next
                ? 'Minden témát megtanultál. Megnyílt a gyakorlás: leckék valódi érettségi feladatokból, ismétléssel.'
                : `A ${LEVELS[planLevel].toLowerCase()} tananyag kész, a gyakorlás nyitva.`}
            </p>
            <button className={`btn block${next ? ' secondary' : ''} study-next`} onClick={openPractice}>
              Tovább a gyakorláshoz
            </button>
          </>
        ) : (
          planLevel &&
          samePlan && (
            <p className="study-unlock faint">
              <Icon name="lock" size={14} /> Ha mind a {all.length} témát megtanultad, megnyílik{' '}
              {withArticle(SUBJECTS[subject].short.toLowerCase())} gyakorlás.
            </p>
          )
        )}
      </div>
      <input
        className="study-search"
        type="search"
        placeholder="Keresés a témák között…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Keresés a témák között"
      />
      {notes.groups.map((g) => {
        const topics = g.topics.filter((t) => visible(t, level) && (!needle || fold(t.title + ' ' + t.sum).includes(needle)))
        if (!topics.length) return null
        const n = topics.filter((t) => learned[topicKey(subject, t.id)]).length
        return (
          <section key={g.title} className="study-group">
            <h2 className="section">
              <span className="grow">{g.title}</span>
              <span className="num faint">
                {n}/{topics.length}
              </span>
            </h2>
            <div className="list">
              {topics.map((t) => {
                const key = topicKey(subject, t.id)
                const on = !!learned[key]
                const pool = topicPool(t, level)
                const tried = pool.filter((e) => practice[key]?.[e.split('@')[0]] !== undefined).length
                return (
                  <a key={t.id} className="row" href={`#/study/${subject}/${t.id}`}>
                    <Icon name={on ? 'checkCircle' : 'circle'} size={22} className={on ? 'learned' : 'faint'} />
                    <span className="grow">
                      <b>
                        {t.title}
                        {t.e && <span className="badge-e">emelt</span>}
                      </b>
                      <small>{t.sum}</small>
                      {tried > 0 && (
                        <small className="row-meta num">
                          {tried}/{pool.length} feladat gyakorolva
                        </small>
                      )}
                    </span>
                    <Icon name="caretRight" size={16} className="faint" />
                  </a>
                )
              })}
            </div>
          </section>
        )
      })}
    </>
  )
}

const NONE: Record<string, number> = {}

function pickPractice(t: Topic, level: Level, tried: Record<string, number>, n = 4) {
  const pool = topicPool(t, level)
  const fresh = pool.filter((e) => tried[e.split('@')[0]] === undefined)
  const src = [...(fresh.length >= n ? fresh : pool)]
  for (let i = src.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[src[i], src[j]] = [src[j], src[i]]
  }
  const ids: string[] = []
  for (const e of src.slice(0, n)) {
    const [id, ctx] = e.split('@')
    if (ctx && !ids.includes(ctx)) ids.push(ctx)
    ids.push(id)
  }
  return ids
}

function TopicPage({
  subject,
  level,
  notes,
  topic,
  group,
}: {
  subject: SubjectId
  level: Level
  notes: Notes
  topic: Topic
  group: Group
}) {
  const key = topicKey(subject, topic.id)
  const on = useStore((s) => !!s.learned[key])
  const tried = useStore((s) => s.practice[key]) ?? NONE
  const start = useStartLesson()
  const flat = topicsFor(notes, level)
  const at = flat.findIndex((t) => t.id === topic.id)
  const prev = at > 0 ? flat[at - 1] : null
  const next = at >= 0 && at < flat.length - 1 ? flat[at + 1] : null
  const sections = topic.s.filter((s) => level === 'emelt' || !s.e)
  const pool = topicPool(topic, level)
  const scores = pool.map((e) => tried[e.split('@')[0]]).filter((v) => v !== undefined)
  const avg = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) : 0

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [topic.id])

  return (
    <div className="page study topic screen-in" style={{ '--c': SUBJECTS[subject].color } as React.CSSProperties}>
      <header className="head">
        <a className="iconbtn back" href={`#/study/${subject}`} aria-label="Vissza a témákhoz">
          <Icon name="caretLeft" size={22} />
        </a>
        <span className="grow topic-kicker">
          {SUBJECTS[subject].short} · {group.title}
        </span>
      </header>
      <article className="notes">
        <h1>
          {topic.title}
          {topic.e && <span className="badge-e">emelt</span>}
        </h1>
        <p className="topic-sum">{topic.sum}</p>
        {sections.map((s, i) => (
          <section key={i} className={s.e ? 'sec-e' : undefined}>
            {s.h && (
              <h2>
                {s.h}
                {s.e && <span className="badge-e">emelt</span>}
              </h2>
            )}
            {s.b.map((b, j) => (
              <Block key={j} node={b} />
            ))}
          </section>
        ))}
      </article>

      <div className="topic-actions">
        <button className={`btn block${on ? ' done' : ''}`} onClick={() => setLearned(key, !on)}>
          {on ? (
            <>
              <Icon name="check" size={18} /> Megtanultam
            </>
          ) : (
            'Megtanultam'
          )}
        </button>
        {pool.length > 0 && (
          <button
            className="btn block secondary"
            onClick={() => start(pickPractice(topic, level, tried), `Gyakorlás: ${topic.title}`, key)}
          >
            Gyakorold érettségi feladatokon
            <small>
              {scores.length
                ? `${scores.length}/${pool.length} feladat gyakorolva · ${avg}% átlag`
                : `${pool.length} feladat ehhez a témához`}
            </small>
          </button>
        )}
      </div>
      <nav className="topic-nav">
        {prev ? (
          <a href={`#/study/${subject}/${prev.id}`}>
            <Icon name="caretLeft" size={16} />
            <span>{prev.title}</span>
          </a>
        ) : (
          <span />
        )}
        {next && (
          <a href={`#/study/${subject}/${next.id}`} className="nx">
            <span>{next.title}</span>
            <Icon name="caretRight" size={16} />
          </a>
        )}
      </nav>
    </div>
  )
}
