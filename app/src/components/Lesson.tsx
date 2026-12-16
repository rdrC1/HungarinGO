import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LEVEL_SHORT, SUBJECTS, examTitle, pdfUrl } from '../data'
import type { LessonItem } from '../course'
import { addXp, getState, gradePractice, gradeTask, levelOf, liveStreak, saveNote, taskXp, useStore } from '../store'
import type { Exam, Region } from '../types'
import { Icon } from '../icons'
import { PdfCrops, PdfViewer, cropWidth } from './Pdf'
import { preload, warmItem } from '../preload'
import { Bar, RichText, Sheet } from './ui'
import { KeyCheck } from './KeyCheck'
import { playAudio, useNowPlaying } from './AudioPlayer'
import './lesson.css'

type Phase = 'ask' | 'reveal' | 'graded'
interface Result {
  score: number
  detail: string
  xp: number
  /** next review in days; null in the Gyakorlás course (no review schedule) */
  days: number | null
}

function haptic(ms: number | number[]) {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* unsupported */
  }
}

const verdict = (s: number) => (s >= 0.99 ? 'Helyes' : s > 0 ? 'Részben helyes' : 'Nem sikerült')
const tone = (s: number) => (s >= 0.99 ? 'ok' : s > 0 ? 'part' : 'miss')
const inDays = (d: number) => (d <= 1 ? 'holnap' : `${d} nap múlva`)

export default function Lesson({
  items,
  title,
  practice,
  onExit,
}: {
  items: LessonItem[]
  title: string
  /** practice from the study notes: task id -> topic key. Results count for those topics and their review, not for the course */
  practice?: Record<string, string>
  onExit: () => void
}) {
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<Phase>('ask')
  const [results, setResults] = useState<Result[]>([])
  const [earned, setEarned] = useState(0)
  const [done, setDone] = useState(false)
  const [viewer, setViewer] = useState<null | { doc: string; page: number; hl: Region[] }>(null)
  // per-task view choices (text vs. original crop)
  const [origFor, setOrigFor] = useState<Record<string, boolean>>({})
  const [solTextFor, setSolTextFor] = useState<Record<string, boolean>>({})
  const [ctxOpen, setCtxOpen] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const solRef = useRef<HTMLElement>(null)
  const before = useMemo(() => ({ streak: liveStreak(getState()), xp: getState().xp }), [])

  const { exam, task } = items[i] ?? {}
  const urlFor = useCallback((d: string) => (exam ? pdfUrl(exam, d) : null), [exam])
  const graded = items.filter((it) => !it.task.read).length

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [i])

  // while this task is being solved, get the next ones ready: this solution, the next task, then the one after
  useEffect(() => {
    preload('pdfjs', () => import('../pdf'), { urgent: true })
    // crops fill the lesson body's content box (minus their 1px border)
    const body = scroller.current?.querySelector<HTMLElement>('.lesson-body')
    const cs = body && getComputedStyle(body)
    const inner = body && cs ? body.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2 : 0
    const width = cropWidth() || Math.round(inner)
    warmItem(items[i], width, true)
    warmItem(items[i + 1], width)
    warmItem(items[i + 2], 0)
  }, [i, items])

  useEffect(() => {
    if (phase === 'reveal')
      requestAnimationFrame(() => solRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }, [phase])

  // keyboard: Enter continues
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return
      const btn = document.querySelector<HTMLButtonElement>('.lesson-foot .btn.primary-action')
      if (btn && !btn.disabled) {
        e.preventDefault()
        btn.click()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const grade = (score: number, detail: string) => {
    if (!task) return
    let days: number | null = null
    const topic = practice?.[task.id]
    if (topic) days = gradePractice(topic, task.id, score)
    else if (!practice) gradeTask(task.id, score)
    const xp = taskXp(score, task.pts)
    addXp(xp)
    setEarned((e) => e + xp)
    setResults((r) => [...r, { score, detail, xp, days }])
    setPhase('graded')
    haptic(score >= 0.5 ? 25 : [40, 60, 40])
  }

  const next = () => {
    if (i + 1 >= items.length) {
      const bonus = 10
      addXp(bonus)
      setEarned((e) => e + bonus)
      setDone(true)
      haptic([20, 40, 20])
      return
    }
    setI(i + 1)
    setPhase('ask')
  }

  const readDone = () => {
    addXp(2)
    setEarned((e) => e + 2)
    next()
  }

  if (done) return <LessonDone title={title} practice={!!practice} earned={earned} results={results} before={before} onExit={onExit} />
  if (!exam || !task) return null

  const subj = SUBJECTS[exam.subject]
  const orig = origFor[task.id] ?? (!!task.fig || !task.blocks.length)
  const setOrig = (v: boolean) => setOrigFor((m) => ({ ...m, [task.id]: v }))
  const solText = solTextFor[task.id] ?? false
  const toggleSolText = () => setSolTextFor((m) => ({ ...m, [task.id]: !solText }))
  const sol = task.sol
  const ctxTask = task.ctx ? exam.items.find((t) => t.id === task.ctx) : undefined
  const progress = results.length / Math.max(1, graded)
  const docTitle = (k: string) => exam.docs.find((d) => d.key === k)?.title ?? k
  const hasUt = exam.docs.some((d) => d.key.startsWith('ut'))
  const flDoc = task.q[0]?.d ?? 'fl'
  const listening = !!exam.audio?.length && (task.aud !== undefined || /hallott/i.test(task.part ?? ''))
  const last = results[results.length - 1]
  const autoKey = !!task.key?.length

  return (
    <div className="lesson" style={{ '--c': subj.color } as React.CSSProperties}>
      <header className="lesson-top">
        <button className="iconbtn" onClick={onExit} aria-label="Kilépés a leckéből">
          <Icon name="x" size={22} />
        </button>
        <div className="lesson-bar">
          <Bar value={Math.max(0.03, progress)} label="Haladás a leckében" />
        </div>
        <span className="lesson-xp num">{earned} XP</span>
      </header>

      <div className="lesson-scroll" ref={scroller}>
        <div className="lesson-body">
          <div className="task-meta">
            <span className="subject-mark" />
            {subj.short} {LEVEL_SHORT[exam.level]} · {examTitle(exam)}
            {task.part && !task.read ? ` · ${task.part}` : ''}
          </div>
          <div className="task-head">
            <h2>{task.read ? 'Forrásszöveg' : task.title || `${task.n} feladat`}</h2>
            {task.pts ? <span className="pts num">{task.pts} pont</span> : null}
          </div>

          {task.blocks.length > 0 && (
            <div className="seg view-switch" role="group" aria-label="Nézet">
              <button aria-pressed={!orig} onClick={() => setOrig(false)}>
                Szöveg
              </button>
              <button aria-pressed={orig} onClick={() => setOrig(true)}>
                Eredeti feladatlap
              </button>
            </div>
          )}

          {orig ? (
            <PdfCrops
              regions={task.q}
              urlFor={urlFor}
              title={`${examTitle(exam)} · ${task.title || `${task.n} feladat`}`}
              onFull={(r) => setViewer({ doc: r.d, page: r.p, hl: task.q })}
            />
          ) : (
            <RichText blocks={task.blocks} className="task-text" />
          )}

          {listening && <Listen exam={exam} track={task.aud ?? 0} />}

          <div className="tools">
            {ctxTask && (
              <button className="textbtn" onClick={() => setCtxOpen(true)}>
                Forrásszöveg
              </button>
            )}
            <button className="textbtn" onClick={() => setViewer({ doc: flDoc, page: task.q[0]?.p ?? 0, hl: task.q })}>
              Teljes feladatlap
            </button>
            {exam.extra?.map((x) => (
              <a key={x.url} className="textbtn" href={x.url} target="_blank" rel="noreferrer">
                {x.title} <Icon name="external" size={16} />
              </a>
            ))}
          </div>

          {autoKey && (
            <KeyCheck
              key={task.id}
              items={task.key!}
              locked={phase !== 'ask'}
              onCheck={grade}
            />
          )}

          {!task.read && !autoKey && (
            <label className="answer">
              <span>Saját megoldás</span>
              <textarea
                key={task.id}
                className="input"
                defaultValue={getState().notes[task.id] ?? ''}
                placeholder="Írd le a választ, aztán nézd meg a hivatalos megoldást."
                rows={4}
                onBlur={(e) => saveNote(task.id, e.target.value)}
              />
            </label>
          )}

          {phase !== 'ask' && (
            <section className="solution" ref={solRef}>
              <div className="solution-head">
                <h3>Megoldás</h3>
                {sol && sol.blocks.length > 0 && sol.r.length > 0 && (
                  <button className="textbtn" onClick={toggleSolText}>
                    {solText ? 'Eredeti útmutató' : 'Szövegként'}
                  </button>
                )}
              </div>
              {sol && sol.r.length > 0 ? (
                solText ? (
                  <RichText blocks={sol.blocks} />
                ) : (
                  <PdfCrops
                    regions={sol.r}
                    urlFor={urlFor}
                    title={`Megoldás · ${task.title || `${task.n} feladat`}`}
                    onFull={(r) => setViewer({ doc: r.d, page: r.p, hl: sol.r })}
                  />
                )
              ) : sol?.blocks.length ? (
                <RichText blocks={sol.blocks} />
              ) : (
                <p className="muted">Ehhez a feladathoz nincs külön útmutató-részlet; nézd meg a teljes útmutatót.</p>
              )}
              {hasUt && (
                <button
                  className="btn secondary small block"
                  onClick={() =>
                    setViewer({
                      doc: sol?.r[0]?.d ?? exam.docs.find((d) => d.key.startsWith('ut'))!.key,
                      page: sol?.r[0]?.p ?? 0,
                      hl: sol?.r ?? [],
                    })
                  }
                >
                  Teljes javítási útmutató
                </button>
              )}
            </section>
          )}
        </div>
      </div>

      <footer className={`lesson-foot${phase === 'graded' ? ` ${tone(last.score)}` : ''}`}>
        <div className="lesson-foot-inner">
          {phase === 'ask' && task.read && (
            <button className="btn block primary-action" onClick={readDone}>
              Elolvastam
            </button>
          )}
          {phase === 'ask' && !task.read && !autoKey && (
            <button className="btn block primary-action" onClick={() => setPhase('reveal')}>
              Megoldás megtekintése
            </button>
          )}
          {phase === 'ask' && autoKey && (
            <button className="textbtn center" onClick={() => setPhase('reveal')}>
              Inkább magam értékelem
            </button>
          )}
          {phase === 'reveal' && <Grader pts={task.pts} onGrade={grade} />}
          {phase === 'graded' && (
            <>
              <div className="feedback" role="status">
                <span className="fb-icon">
                  <Icon name={last.score >= 0.99 ? 'check' : last.score > 0 ? 'minus' : 'x'} size={22} />
                </span>
                <div>
                  <b>
                    {verdict(last.score)}
                    {last.detail && last.score < 0.99 ? ` · ${last.detail}` : ''}
                  </b>
                  <small>
                    +{last.xp} XP{last.days !== null && ` · újra ${inDays(last.days)}`}
                  </small>
                </div>
              </div>
              <button className={`btn block primary-action${last.score > 0 ? '' : ' bad'}`} onClick={next}>
                Tovább
              </button>
            </>
          )}
        </div>
      </footer>

      {ctxOpen && ctxTask && (
        <Sheet title="Forrásszöveg" onClose={() => setCtxOpen(false)}>
          {ctxTask.fig || !ctxTask.blocks.length ? (
            <PdfCrops
              regions={ctxTask.q}
              urlFor={urlFor}
              title="Forrásszöveg"
              onFull={(r) => setViewer({ doc: r.d, page: r.p, hl: ctxTask.q })}
            />
          ) : (
            <RichText blocks={ctxTask.blocks} className="task-text" />
          )}
        </Sheet>
      )}
      {viewer && urlFor(viewer.doc) && (
        <PdfViewer
          url={urlFor(viewer.doc)!}
          title={`${examTitle(exam)} · ${docTitle(viewer.doc)}`}
          startPage={viewer.page}
          highlights={viewer.hl.filter((h) => h.d === viewer.doc)}
          officialUrl={exam.docs.find((d) => d.key === viewer.doc)?.url}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  )
}

function Grader({ pts, onGrade }: { pts?: number; onGrade: (s: number, detail: string) => void }) {
  const [val, setVal] = useState<number | null>(null)
  if (pts && pts > 1 && pts <= 20) {
    return (
      <div className="grader">
        <p>Hány pontot kapnál az útmutató alapján?</p>
        <div className="pts-grid" style={{ '--n': Math.min(pts + 1, 9) } as React.CSSProperties}>
          {Array.from({ length: pts + 1 }, (_, k) => (
            <button key={k} aria-pressed={val === k} onClick={() => setVal(k)} className="num">
              {k}
            </button>
          ))}
        </div>
        <button
          className="btn block primary-action"
          disabled={val === null}
          onClick={() => val !== null && onGrade(val / pts, `${val}/${pts} pont`)}
        >
          Értékelés
        </button>
      </div>
    )
  }
  if (pts && pts > 20) {
    const v = val ?? Math.round(pts / 2)
    return (
      <div className="grader">
        <p>
          Becsült pontszám: <b className="num">{v}</b> / {pts}
        </p>
        <input type="range" min={0} max={pts} value={v} onChange={(e) => setVal(+e.target.value)} />
        <button className="btn block primary-action" onClick={() => onGrade(v / pts, `${v}/${pts} pont`)}>
          Értékelés
        </button>
      </div>
    )
  }
  return (
    <div className="grader">
      <p>Hogy sikerült?</p>
      <div className="grade3">
        <button className="btn secondary" onClick={() => onGrade(0, '')}>
          Nem ment
        </button>
        <button className="btn secondary" onClick={() => onGrade(0.5, '')}>
          Részben
        </button>
        <button className="btn" onClick={() => onGrade(1, '')}>
          Tudtam
        </button>
      </div>
    </div>
  )
}

function LessonDone({
  title,
  practice,
  earned,
  results,
  before,
  onExit,
}: {
  title: string
  practice: boolean
  earned: number
  results: Result[]
  before: { streak: number; xp: number }
  onExit: () => void
}) {
  const streak = useStore((s) => liveStreak(s))
  const xp = useStore((s) => s.xp)
  const lvl = levelOf(xp)
  const lvlBefore = levelOf(before.xp)
  const up = lvl.level > lvlBefore.level
  const acc = results.length ? Math.round((results.reduce((a, r) => a + r.score, 0) / results.length) * 100) : 100
  const [fill, setFill] = useState(up ? 0 : lvlBefore.frac)
  useEffect(() => {
    const t = setTimeout(() => setFill(lvl.frac), 250)
    return () => clearTimeout(t)
  }, [lvl.frac])

  return (
    <div className="lesson lesson-done">
      <div className="lesson-scroll">
        <div className="done-body">
          <p className="faint">{title}</p>
          <h2>{practice ? 'Gyakorlás kész' : 'Lecke kész'}</h2>
          <div className="done-stats">
            <div>
              <b className="num">+{earned}</b>
              <small>XP</small>
            </div>
            <div>
              <b className="num">{acc}%</b>
              <small>pontosság</small>
            </div>
            <div>
              <b className="num">
                {streak}
                {streak > before.streak && <span className="up">+1</span>}
              </b>
              <small>napos sorozat</small>
            </div>
          </div>
          <div className={`done-level${up ? ' up' : ''}`}>
            <div className="done-level-top">
              <span className="level-chip">{lvl.level}</span>
              <b>{up ? `Elérted a ${lvl.level}. szintet` : `${lvl.level}. szint`}</b>
              <span className="faint num">
                {lvl.into} / {lvl.need} XP
              </span>
            </div>
            <Bar value={fill} color="var(--gold)" label="Szint haladás" />
          </div>
        </div>
      </div>
      <footer className="lesson-foot">
        <div className="lesson-foot-inner">
          <button className="btn block primary-action" onClick={onExit} autoFocus>
            Tovább
          </button>
        </div>
      </footer>
    </div>
  )
}

function Listen({ exam, track }: { exam: Exam; track: number }) {
  const now = useNowPlaying()
  const tracks = exam.audio!
  const active = now?.tracks === tracks
  const label = `Angol ${examTitle(exam)} · hallott szöveg értése`
  return (
    <div className="listen">
      <button
        className="listen-play"
        onClick={() => playAudio(tracks, track, label)}
        aria-label={active && now!.i === track ? 'Folytatás' : 'Hanganyag lejátszása'}
      >
        <Icon name="play" size={22} />
      </button>
      <div>
        <b>Hanganyag</b>
        <small>{active ? `Most szól: ${tracks[now!.i].title}` : (tracks[track]?.title ?? 'Hallott szöveg értése')}</small>
      </div>
    </div>
  )
}
