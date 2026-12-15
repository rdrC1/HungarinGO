import { useEffect, useState } from 'react'
import { LEVELS, SUBJECTS, SUBJECT_ORDER, examTitle, loadExam, pdfUrl, sortExams } from '../data'
import { useStore } from '../store'
import type { DocInfo, Exam, ExamMeta, Level, SubjectId } from '../types'
import { PdfViewer } from '../components/Pdf'
import { Sheet } from '../components/ui'
import { playAudio } from '../components/AudioPlayer'
import { Icon } from '../icons'
import { useStartLesson } from '../App'
import { useCatalog } from './hooks'

export default function Archive() {
  const plan = useStore((s) => s.plan)
  const current = useStore((s) => s.current)
  const [subject, setSubject] = useState<SubjectId>(current)
  const [level, setLevel] = useState<Level>(plan[current] ?? 'kozep')
  const tasks = useStore((s) => s.tasks)
  const { cat, error } = useCatalog(subject, level)
  const [open, setOpen] = useState<ExamMeta | null>(null)
  const [viewer, setViewer] = useState<{ exam: ExamMeta; doc: DocInfo } | null>(null)
  const exams = cat ? sortExams(cat.exams) : []
  const done = (e: ExamMeta) => cat?.tasks.filter((r) => r[0].startsWith(e.id + ':') && tasks[r[0]]).length ?? 0

  return (
    <div className="page">
      <header className="head">
        <a className="iconbtn back" href="#/profile" aria-label="Vissza a profilhoz">
          <Icon name="caretLeft" size={22} />
        </a>
        <h1>Feladatsorok</h1>
      </header>

      <div className="seg">
        {SUBJECT_ORDER.map((id) => (
          <button key={id} aria-pressed={id === subject} onClick={() => setSubject(id)}>
            {SUBJECTS[id].short}
          </button>
        ))}
      </div>
      <div className="seg" style={{ marginTop: 8 }}>
        {(['kozep', 'emelt'] as const).map((l) => (
          <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)}>
            {LEVELS[l]}
          </button>
        ))}
      </div>

      {error && <div className="empty">Nem sikerült betölteni a listát.</div>}
      {!cat && !error && <div className="spinner" />}

      {cat && (
        <>
          <h2 className="section">
            {SUBJECTS[subject].name}, {LEVELS[level].toLowerCase()}
          </h2>
          <div className="list">
            {exams.map((e) => {
              const n = done(e)
              return (
                <button key={e.id} className="row" onClick={() => setOpen(e)}>
                  <span className="grow">
                    <b>{examTitle(e)}</b>
                    <small>
                      {e.tasks} feladat{e.pts ? ` · ${e.pts} pont` : ''}
                      {e.audio?.length ? ' · hanganyag' : ''}
                    </small>
                  </span>
                  {n > 0 && <span className="end num">{n} kész</span>}
                  <Icon name="caretRight" size={16} className="faint" />
                </button>
              )
            })}
          </div>
        </>
      )}

      {open && (
        <ExamSheet
          meta={open}
          onClose={() => setOpen(null)}
          onDoc={(doc) => setViewer({ exam: open, doc })}
        />
      )}
      {viewer && (
        <PdfViewer
          url={pdfUrl(viewer.exam, viewer.doc.key)!}
          title={`${examTitle(viewer.exam)} · ${viewer.doc.title}`}
          officialUrl={viewer.doc.url}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  )
}

function ExamSheet({ meta, onClose, onDoc }: { meta: ExamMeta; onClose: () => void; onDoc: (d: DocInfo) => void }) {
  const [exam, setExam] = useState<Exam | null>(null)
  const tasks = useStore((s) => s.tasks)
  const start = useStartLesson()
  useEffect(() => {
    loadExam(meta.id).then(setExam, console.error)
  }, [meta.id])
  const title = `${SUBJECTS[meta.subject].short} ${examTitle(meta)}, ${LEVELS[meta.level].toLowerCase()}`
  const go = (ids: string[]) => {
    onClose()
    start(ids, title)
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="list">
        {meta.docs.map((d) => (
          <button key={d.key} className="row" onClick={() => onDoc(d)}>
            <span className="grow">
              <b>{d.title}</b>
              {d.pages ? <small>{d.pages} oldal, PDF</small> : null}
            </span>
            <Icon name="caretRight" size={16} className="faint" />
          </button>
        ))}
        {meta.audio?.map((a, k) => (
          <button key={a.url + k} className="row" onClick={() => playAudio(meta.audio!, k, title)}>
            <span className="grow">
              <b>{a.title}</b>
              <small>Hanganyag</small>
            </span>
            <Icon name="play" size={18} className="faint" />
          </button>
        ))}
        {meta.extra?.map((x) => (
          <a key={x.url} className="row" href={x.url} target="_blank" rel="noreferrer">
            <span className="grow">
              <b>{x.title}</b>
              <small>oktatas.hu</small>
            </span>
            <Icon name="external" size={18} className="faint" />
          </a>
        ))}
      </div>

      <h2 className="section">Feladatok</h2>
      {!exam && <div className="spinner" />}
      {exam && (
        <>
          <button className="btn block" style={{ marginBottom: 14 }} onClick={() => go(exam.items.map((t) => t.id))}>
            Teljes feladatsor gyakorlása
          </button>
          <div className="list">
            {exam.items
              .filter((t) => !t.read)
              .map((t) => {
                const p = tasks[t.id]
                const ids = t.ctx ? [t.ctx, t.id] : [t.id]
                return (
                  <button key={t.id} className="row" onClick={() => go(ids)}>
                    <span className="grow">
                      <b>{t.title || `${t.n} feladat`}</b>
                      <small>
                        {[t.part, t.pts ? `${t.pts} pont` : null, p ? `legjobb: ${Math.round(p.b * 100)}%` : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </span>
                    {p && p.b >= 0.99 ? (
                      <Icon name="check" size={18} className="ok-mark" />
                    ) : (
                      <Icon name="caretRight" size={16} className="faint" />
                    )}
                  </button>
                )
              })}
          </div>
        </>
      )}
    </Sheet>
  )
}
