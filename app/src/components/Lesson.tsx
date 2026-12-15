import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LEVELS, SUBJECTS, examTitle, pdfUrl } from '../data'
import { addXp, gradeTask, liveStreak, saveNote, getState, useStore } from '../store'
import type { Exam, Region, Task } from '../types'
import { PdfCrops, PdfViewer } from './Pdf'
import { Icon, RichText, Sheet } from './ui'
import { KeyCheck } from './KeyCheck'
import { playAudio, useNowPlaying } from './AudioPlayer'
import './lesson.css'

export interface LessonItem {
  exam: Exam
  task: Task
}

type Phase = 'ask' | 'reveal' | 'graded'

const PRAISE = ['Szuper!', 'Kiváló!', 'Így kell ezt!', 'Remek munka!', 'Hibátlan!']
const PARTIAL = ['Majdnem!', 'Jó úton jársz!', 'Szép próbálkozás!']
const MISS = ['Semmi gond, legközelebb!', 'Ezt még átnézzük.', 'Gyakorlás teszi a mestert!']
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)]

function haptic(ms: number | number[]) {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* unsupported */
  }
}

export function Lesson({ items, title, onExit }: { items: LessonItem[]; title: string; onExit: () => void }) {
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<Phase>('ask')
  const [scores, setScores] = useState<number[]>([])
  const [earned, setEarned] = useState(0)
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState(false)
  const [viewer, setViewer] = useState<null | { doc: string; page: number; hl: Region[] }>(null)
  const [showOrig, setShowOrig] = useState(false)
  const [showText, setShowText] = useState(false)
  const [ctxOpen, setCtxOpen] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const solRef = useRef<HTMLElement>(null)
  const startStreak = useMemo(() => liveStreak(getState()), [])

  const cur = items[i]
  const { exam, task } = cur ?? {}
  const subj = exam ? SUBJECTS[exam.subject] : SUBJECTS.mat
  const urlFor = useCallback((d: string) => (exam ? pdfUrl(exam, d) : null), [exam])

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
    setShowOrig(!!task?.fig)
    setShowText(false)
  }, [i, task])

  useEffect(() => {
    if (phase === 'reveal') setTimeout(() => solRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }, [phase])

  const grade = (score: number) => {
    if (!task) return
    gradeTask(task.id, score)
    const xp = 5 + Math.round(score * 10)
    addXp(xp)
    setEarned((e) => e + xp)
    setScores((s) => [...s, score])
    setMsg(score >= 0.99 ? pick(PRAISE) : score >= 0.5 ? pick(PARTIAL) : pick(MISS))
    setPhase('graded')
    haptic(score >= 0.5 ? 30 : [40, 60, 40])
  }

  const readDone = () => {
    addXp(2)
    setEarned((e) => e + 2)
    next()
  }

  const next = () => {
    if (i + 1 >= items.length) {
      const bonus = 10
      addXp(bonus)
      setEarned((e) => e + bonus)
      setDone(true)
      haptic([20, 40, 20, 40, 60])
      return
    }
    setI(i + 1)
    setPhase('ask')
  }

  if (done) {
    const acc = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) : 0
    return (
      <LessonDone
        earned={earned}
        acc={acc}
        streakBefore={startStreak}
        onExit={onExit}
        color={subj.color}
      />
    )
  }
  if (!cur) return null

  const sol = task.sol
  const ctxTask = task.ctx ? exam.items.find((t) => t.id === task.ctx) : undefined
  const progress = (i + (phase === 'graded' ? 1 : 0)) / items.length
  const docTitle = (k: string) => exam.docs.find((d) => d.key === k)?.title ?? k
  const ut = exam.docs.find((d) => d.key.startsWith('ut'))
  const flDoc = task.q[0]?.d ?? 'fl'
  const listening = !!exam.audio?.length && (task.aud !== undefined || /hallott/i.test(task.part ?? ''))

  return (
    <div className={`lesson${phase === 'graded' ? ' graded' : ''}`} style={{ ['--accent' as string]: subj.color }}>
      <header className="lesson-top">
        <button className="iconbtn" onClick={onExit} aria-label="Kilépés">
          <Icon.close />
        </button>
        <div className="progress" style={{ flex: 1 }}>
          <i style={{ width: `${Math.max(4, progress * 100)}%` }} />
        </div>
        <span className="chip gold">
          <Icon.bolt /> <b>{earned}</b>
        </span>
      </header>

      <div className="lesson-scroll" ref={scroller}>
        <div className="lesson-body">
          <div className="task-meta">
            {subj.icon} {subj.short} · {examTitle(exam)} · {LEVELS[exam.level]}
            {task.part ? ` · ${task.part}` : ''}
          </div>
          <h2 className="task-title">
            {task.title || `${task.n} feladat`}
            {task.pts ? <span className="pts">{task.pts} pont</span> : null}
          </h2>

          {showOrig ? (
            <>
              <PdfCrops
                regions={task.q}
                urlFor={urlFor}
                onOpen={(r) => setViewer({ doc: r.d, page: r.p, hl: task.q })}
              />
              {task.blocks.length > 0 && (
                <button className="linkbtn" onClick={() => setShowOrig(false)}>
                  Szöveges nézet
                </button>
              )}
            </>
          ) : (
            <>
              <RichText blocks={task.blocks} className="task-text" />
              <button className="linkbtn" onClick={() => setShowOrig(true)}>
                <Icon.crop /> Eredeti PDF-részlet
              </button>
            </>
          )}

          {listening && <ListenButton exam={exam} track={task.aud ?? 0} label={`${subj.short} ${examTitle(exam)} – hallott szövegértés`} />}

          <div className="tools">
            {ctxTask && (
              <button className="btn ghost small" onClick={() => setCtxOpen(true)}>
                <Icon.book /> Forrásszöveg
              </button>
            )}
            <button className="btn ghost small" onClick={() => setViewer({ doc: flDoc, page: task.q[0]?.p ?? 0, hl: task.q })}>
              <Icon.doc /> Teljes feladatlap
            </button>
            {exam.extra?.map((x) => (
              <a key={x.url} className="btn ghost small" href={x.url} target="_blank" rel="noreferrer">
                <Icon.external /> {x.title}
              </a>
            ))}
          </div>

          {task.key && task.key.length > 0 && (
            <KeyCheck
              key={task.id}
              items={task.key}
              locked={phase !== 'ask'}
              onCheck={(score) => grade(score)}
            />
          )}

          {!task.read && !task.key?.length && (
          <label className="answer">
            <span>Saját megoldás / jegyzet</span>
            <textarea
              key={task.id}
              defaultValue={getState().notes[task.id] ?? ''}
              placeholder="Írd le a válaszod, mielőtt megnézed a megoldást…"
              rows={4}
              onBlur={(e) => saveNote(task.id, e.target.value)}
            />
          </label>
          )}

          {phase !== 'ask' && (
            <section className="solution" ref={solRef}>
              <h3>
                <Icon.key /> Megoldás
              </h3>
              {sol && sol.r.length > 0 ? (
                <>
                  {showText && sol.blocks.length ? (
                    <RichText blocks={sol.blocks} />
                  ) : (
                    <PdfCrops regions={sol.r} urlFor={urlFor} onOpen={(r) => setViewer({ doc: r.d, page: r.p, hl: sol.r })} />
                  )}
                  {sol.blocks.length > 0 && (
                    <button className="linkbtn" onClick={() => setShowText((v) => !v)}>
                      {showText ? 'Eredeti útmutató-részlet' : 'Szöveges nézet'}
                    </button>
                  )}
                </>
              ) : (
                <p className="muted">
                  Ehhez a feladathoz nem találtunk külön útmutató-részletet. Nézd meg a teljes javítási-értékelési
                  útmutatót.
                </p>
              )}
              {ut && (
                <button
                  className="btn ghost small block"
                  onClick={() => setViewer({ doc: sol?.r[0]?.d ?? ut.key, page: sol?.r[0]?.p ?? 0, hl: sol?.r ?? [] })}
                >
                  <Icon.book /> Teljes javítási-értékelési útmutató
                </button>
              )}
            </section>
          )}
        </div>
      </div>

      <footer className={`lesson-foot ${phase === 'graded' ? (scores[scores.length - 1] >= 0.5 ? 'ok' : 'miss') : ''}`}>
        <div className="lesson-foot-inner">
          {phase === 'ask' && task.read && (
            <button className="btn block" onClick={readDone}>
              Elolvastam, mehetünk
            </button>
          )}
          {phase === 'ask' && !task.read && !task.key?.length && (
            <button className="btn block" onClick={() => setPhase('reveal')}>
              Megoldás megtekintése
            </button>
          )}
          {phase === 'ask' && !!task.key?.length && (
            <button className="btn ghost block" onClick={() => setPhase('reveal')}>
              Inkább magam értékelem
            </button>
          )}
          {phase === 'reveal' && <Grader pts={task.pts} onGrade={grade} />}
          {phase === 'graded' && (
            <>
              <div className="feedback">
                <span className="fb-icon">{scores[scores.length - 1] >= 0.5 ? <Icon.check /> : '↻'}</span>
                <div>
                  <b>{msg}</b>
                  <small>+{5 + Math.round(scores[scores.length - 1] * 10)} XP</small>
                </div>
              </div>
              <button className={`btn block ${scores[scores.length - 1] >= 0.5 ? 'good' : 'bad'}`} onClick={next}>
                Tovább
              </button>
            </>
          )}
        </div>
      </footer>

      {ctxOpen && ctxTask && (
        <Sheet title="Forrásszöveg" onClose={() => setCtxOpen(false)}>
          {ctxTask.fig || !ctxTask.blocks.length ? (
            <PdfCrops regions={ctxTask.q} urlFor={urlFor} onOpen={(r) => setViewer({ doc: r.d, page: r.p, hl: ctxTask.q })} />
          ) : (
            <RichText blocks={ctxTask.blocks} className="task-text" />
          )}
        </Sheet>
      )}
      {viewer && urlFor(viewer.doc) && (
        <PdfViewer
          url={urlFor(viewer.doc)!}
          title={`${title} – ${docTitle(viewer.doc)}`}
          startPage={viewer.page}
          highlights={viewer.hl.filter((h) => h.d === viewer.doc)}
          officialUrl={exam.docs.find((d) => d.key === viewer.doc)?.url}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  )
}

function Grader({ pts, onGrade }: { pts?: number; onGrade: (s: number) => void }) {
  const [val, setVal] = useState<number | null>(null)
  if (pts && pts > 1 && pts <= 20) {
    return (
      <div className="grader">
        <p>Hány pontot értél volna el? (max. {pts})</p>
        <div className="pts-grid">
          {Array.from({ length: pts + 1 }, (_, k) => (
            <button key={k} aria-pressed={val === k} onClick={() => setVal(k)}>
              {k}
            </button>
          ))}
        </div>
        <button className="btn block" disabled={val === null} onClick={() => val !== null && onGrade(val / pts)}>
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
          Becsült pontszám: <b>{v}</b> / {pts}
        </p>
        <input type="range" min={0} max={pts} value={v} onChange={(e) => setVal(+e.target.value)} />
        <button className="btn block" onClick={() => onGrade(v / pts)}>
          Értékelés
        </button>
      </div>
    )
  }
  return (
    <div className="grader">
      <p>Hogy ment?</p>
      <div className="grade3">
        <button className="btn bad" onClick={() => onGrade(0)}>
          Nem ment
        </button>
        <button className="btn ghost" onClick={() => onGrade(0.5)}>
          Részben
        </button>
        <button className="btn good" onClick={() => onGrade(1)}>
          Tudtam
        </button>
      </div>
    </div>
  )
}

function LessonDone({
  earned,
  acc,
  streakBefore,
  onExit,
  color,
}: {
  earned: number
  acc: number
  streakBefore: number
  onExit: () => void
  color: string
}) {
  const streak = useStore((s) => liveStreak(s))
  const grew = streak > streakBefore
  return (
    <div className="lesson done" style={{ ['--accent' as string]: color }}>
      <div className="done-body">
        <div className="burst" aria-hidden>
          {Array.from({ length: 18 }, (_, k) => (
            <i key={k} style={{ ['--k' as string]: k }} />
          ))}
        </div>
        <div className="done-badge">
          <Icon.star />
        </div>
        <h2>Lecke teljesítve!</h2>
        <div className="done-stats">
          <div className="stat gold">
            <small>XP</small>
            <b>+{earned}</b>
          </div>
          <div className="stat good">
            <small>Pontosság</small>
            <b>{acc}%</b>
          </div>
          <div className="stat flame">
            <small>Sorozat</small>
            <b>
              {streak} nap{grew ? ' 🔥' : ''}
            </b>
          </div>
        </div>
        {grew && <p className="muted">A sorozatod nőtt! Gyere vissza holnap is.</p>}
      </div>
      <footer className="lesson-foot">
        <div className="lesson-foot-inner">
          <button className="btn block" onClick={onExit}>
            Folytatás
          </button>
        </div>
      </footer>
    </div>
  )
}

function ListenButton({ exam, track, label }: { exam: Exam; track: number; label: string }) {
  const now = useNowPlaying()
  const tracks = exam.audio!
  const active = now?.tracks === tracks
  return (
    <div className="listen card">
      <span className="listen-ico">🎧</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>Hanganyag</b>
        <small className="muted" style={{ display: 'block' }}>
          {active ? `Most szól: ${tracks[now!.i].title}` : tracks[track]?.title ?? 'Hallott szövegértés'}
        </small>
      </div>
      <button className="btn small" onClick={() => playAudio(tracks, track, label)}>
        ▶ {active && now!.i === track ? 'Folytatás' : 'Lejátszás'}
      </button>
    </div>
  )
}
