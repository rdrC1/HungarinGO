import { useEffect, useRef, useState } from 'react'
import { LEVEL_SHORT, SUBJECTS, daysToExam } from '../data'
import {
  lessonDone,
  lessonStarted,
  nextLesson,
  trackState,
  yearsLabel,
  type CourseTrack,
  type PlannedLesson,
} from '../course'
import { dayKey, levelOf, setState, useStore } from '../store'
import { Icon } from '../icons'
import { Bar, Stats } from '../components/ui'
import { useStartLesson } from '../App'
import { useCourse, usePlan } from './hooks'
import './home.css'

const lessonFacts = (l: PlannedLesson) => `${l.graded.length} feladat · ${yearsLabel(l.years)}`

/** What a lesson is about: the article / source / historical topic when known. */
function lessonMeta(l: PlannedLesson) {
  if (!l.topics.length) return lessonFacts(l)
  const t = l.topics.slice(0, 2).join(' · ')
  return l.part ? `${t} (${l.part[0]}/${l.part[1]})` : t
}

function Greeting() {
  const name = useStore((s) => s.name)
  const examYear = useStore((s) => s.examYear)
  const days = daysToExam(examYear)
  return (
    <header className="head home-head">
      <div className="grow">
        <h1>{name ? `Szia, ${name}!` : 'Tanulás'}</h1>
        {days !== null && (
          <p className="muted">
            {days === 0 ? 'Ma kezdődnek az írásbelik' : `${days} nap a májusi írásbelikig`}
          </p>
        )}
      </div>
      <Stats />
    </header>
  )
}

function DailyGoal() {
  const today = useStore((s) => s.days[dayKey()] ?? 0)
  const goal = useStore((s) => s.goal)
  const reached = today >= goal
  return (
    <div className="goal">
      <div className="goal-top">
        <b>{reached ? 'Mai cél teljesítve' : 'Mai cél'}</b>
        <span className="num">
          {today} / {goal} XP
        </span>
      </div>
      <Bar value={today / goal} color="var(--gold)" label="Mai cél" />
    </div>
  )
}

/** Extra cards beside the path on wide screens. */
function SideCards() {
  const xp = useStore((s) => s.xp)
  const due = useStore((s) => {
    const now = Date.now()
    let n = 0
    for (const k in s.tasks) if (s.tasks[k].due <= now) n++
    return n
  })
  const lv = levelOf(xp)
  return (
    <div className="side-extra">
      <div className="side-card">
        <div className="goal-top">
          <b>{lv.level}. szint</b>
          <span className="num">
            {lv.into} / {lv.need} XP
          </span>
        </div>
        <Bar value={lv.frac} color="var(--gold)" label="Szint" />
      </div>
      <a className="side-card side-link" href="#/review">
        <span className="grow">
          <b>Ismétlés</b>
          <small>{due ? `${due} feladat esedékes ma` : 'Ma nincs esedékes feladat'}</small>
        </span>
        <Icon name="caretRight" size={16} className="faint" />
      </a>
    </div>
  )
}

export function Home() {
  const plan = usePlan()
  const currentPref = useStore((s) => s.current)
  const tasks = useStore((s) => s.tasks)
  const start = useStartLesson()
  const current = plan.find((p) => p.subject === currentPref) ?? plan[0]
  const { course, error } = useCourse(current?.subject, current?.level)
  const subj = current ? SUBJECTS[current.subject] : null
  const next = course && nextLesson(course, tasks)
  const tabsRef = useRef<HTMLDivElement>(null)
  // keep the selected subject visible when the pills overflow on narrow phones
  useEffect(() => {
    const el = tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    const box = tabsRef.current
    if (!el || !box) return
    const left = el.offsetLeft // .subject-tabs is position: relative
    if (left < box.scrollLeft || left + el.offsetWidth > box.scrollLeft + box.clientWidth)
      box.scrollTo({ left: Math.max(0, left - 16), behavior: 'smooth' })
  }, [current?.subject])

  const open = (track: CourseTrack, i: number) =>
    start(track.lessons[i].ids, `${track.title} · ${i + 1}. lecke`)

  return (
    <div className="page home" style={{ '--c': subj?.color } as React.CSSProperties}>
      <Greeting />
      <aside className="home-side">
        <DailyGoal />
        <SideCards />
      </aside>

      <div className="home-main">
      {plan.length > 1 && (
        <div className="subject-tabs" role="tablist" aria-label="Tantárgy" ref={tabsRef}>
          {plan.map((p) => (
            <button
              key={p.subject}
              role="tab"
              aria-selected={p.subject === current?.subject}
              style={{ '--c': SUBJECTS[p.subject].color } as React.CSSProperties}
              onClick={() => setState({ current: p.subject })}
            >
              <span className="subject-mark" />
              {SUBJECTS[p.subject].short}
            </button>
          ))}
        </div>
      )}

      {!current && (
        <div className="empty">
          Nincs kiválasztott tantárgy. <a href="#/profile">Beállítás a Profilban</a>
        </div>
      )}
      {error && <div className="empty">Nem sikerült betölteni a feladatokat. Ellenőrizd az internetkapcsolatot.</div>}
      {current && !course && !error && <div className="spinner" />}

      {course && current && (
        <>
          {next ? (
            <section className="next">
              <div className="next-label">
                <span className="subject-mark" />
                {subj!.short} {LEVEL_SHORT[current.level]} · {next.track.title}
              </div>
              <h2>{next.index + 1}. lecke</h2>
              {next.lesson.topics.length > 0 && <p className="next-topic">{lessonMeta(next.lesson)}</p>}
              <p className="muted">{lessonFacts(next.lesson)}</p>
              <button className="btn block" onClick={() => open(next.track, next.index)}>
                {lessonStarted(next.lesson, tasks) ? 'Folytatás' : 'Indítás'}
              </button>
            </section>
          ) : (
            <section className="next">
              <h2>Minden lecke kész</h2>
              <p className="muted">
                Ebből a tárgyból az összes feladatot megoldottad. Az Ismétlés fülön a gyengébb feladatokat
                gyakorolhatod újra.
              </p>
            </section>
          )}

          {course.tracks.map((t, k) => (
            <Track key={`${course.subject}-${course.level}-${t.id}`} track={t} index={k} onOpen={open} />
          ))}
        </>
      )}
      </div>
    </div>
  )
}

function Track({
  track,
  index,
  onOpen,
}: {
  track: CourseTrack
  index: number
  onOpen: (t: CourseTrack, i: number) => void
}) {
  const tasks = useStore((s) => s.tasks)
  const { done, cur, total } = trackState(track, tasks)
  const [showDone, setShowDone] = useState(false)
  const [ahead, setAhead] = useState(3)
  const from = cur < 0 ? total : cur
  // finished lessons (collapsed) · current · a few upcoming
  const visible = track.lessons
    .map((l, i) => ({ l, i }))
    .filter(({ l, i }) => (lessonDone(l, tasks) ? showDone : i < from + ahead + 1))
  const rest = total - from - ahead - 1

  return (
    <section className="unit">
      <header className="unit-head">
        <div className="grow">
          <small>
            {index + 1}. egység · {track.sub}
          </small>
          <h2>{track.title}</h2>
        </div>
        <span className="unit-count num">
          {done}/{total}
        </span>
      </header>
      <Bar value={total ? done / total : 0} color="var(--c)" label={`${track.title} haladás`} />

      <ol className="path">
        {done > 0 && (
          <li className="path-fold">
            <button onClick={() => setShowDone((v) => !v)}>
              {showDone ? 'Kész leckék elrejtése' : `${done} kész lecke`}
              <Icon name="caretDown" size={14} className={showDone ? 'flip' : ''} />
            </button>
          </li>
        )}
        {visible.map(({ l, i }) => {
          const isDone = lessonDone(l, tasks)
          const isCur = i === cur
          return (
            <li key={l.key} className={isDone ? 'done' : isCur ? 'cur' : 'todo'}>
              <button className="node" onClick={() => onOpen(track, i)}>
                <span className="node-dot">{isDone ? <Icon name="check" size={16} /> : i + 1}</span>
                <span className="grow">
                  <b>{i + 1}. lecke</b>
                  <small>{lessonMeta(l)}</small>
                </span>
                {isCur ? <span className="node-go">Indítás</span> : <Icon name="caretRight" size={16} className="faint" />}
              </button>
            </li>
          )
        })}
        {rest > 0 && (
          <li className="path-fold">
            <button onClick={() => setAhead((a) => a + 10)}>
              Még {rest} lecke
              <Icon name="caretDown" size={14} />
            </button>
          </li>
        )}
      </ol>
    </section>
  )
}
