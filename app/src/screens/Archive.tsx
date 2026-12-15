import { useEffect, useState } from 'react'
import { LEVELS, SUBJECTS, SUBJECT_ORDER, examTitle, filterExams, loadExam, pdfUrl } from '../data'
import { setState, useStore } from '../store'
import type { DocInfo, Exam, ExamMeta } from '../types'
import type { LessonItem } from '../components/Lesson'
import { PdfViewer } from '../components/Pdf'
import { Icon, Sheet } from '../components/ui'
import { playAudio } from '../components/AudioPlayer'
import { useIndex } from './hooks'

export function Archive({ onStart }: { onStart: (items: LessonItem[], title: string) => void }) {
  const subject = useStore((s) => s.subject)
  const level = useStore((s) => s.level)
  const tasks = useStore((s) => s.tasks)
  const { index, error } = useIndex()
  const [open, setOpen] = useState<ExamMeta | null>(null)
  const [viewer, setViewer] = useState<{ exam: ExamMeta; doc: DocInfo } | null>(null)
  const exams = index ? filterExams(index.exams, subject, level) : []
  const subj = SUBJECTS[subject]

  return (
    <div style={{ ['--accent' as string]: subj.color }}>
      <header className="topbar">
        <div className="topbar-inner">
          <h1>Archívum</h1>
        </div>
      </header>
      <div className="page">
        <div className="seg">
          {SUBJECT_ORDER.map((id) => (
            <button key={id} aria-pressed={id === subject} onClick={() => setState({ subject: id })}>
              {SUBJECTS[id].icon} {SUBJECTS[id].short}
            </button>
          ))}
        </div>
        <div className="seg" style={{ marginTop: 8 }}>
          {(['kozep', 'emelt'] as const).map((l) => (
            <button key={l} aria-pressed={level === l} onClick={() => setState({ level: l })}>
              {LEVELS[l]}
            </button>
          ))}
        </div>

        {error && <div className="empty">Nem sikerült betölteni az archívumot.</div>}
        {!index && !error && <div className="spinner" />}

        <h3 className="section-title">
          {subj.name} · {LEVELS[level]}
        </h3>
        <div className="list">
          {exams.map((e) => {
            const ids = e.lessons.flatMap((l) => l.ids)
            const done = ids.filter((id) => tasks[id]).length
            return (
              <button key={e.id} className="row" onClick={() => setOpen(e)}>
                <span className="grow">
                  <b>{examTitle(e)}</b>
                  <small>
                    {e.tasks} feladat · {done ? `${Math.round((done / ids.length) * 100)}% kész` : 'még nem kezdted'}
                  </small>
                </span>
                <Icon.chevron />
              </button>
            )
          })}
          {index && !exams.length && <div className="empty">Nincs feladatsor.</div>}
        </div>
      </div>

      {open && (
        <ExamSheet
          meta={open}
          onClose={() => setOpen(null)}
          onDoc={(doc) => setViewer({ exam: open, doc })}
          onStart={(items, title) => {
            setOpen(null)
            onStart(items, title)
          }}
        />
      )}
      {viewer && (
        <PdfViewer
          url={pdfUrl(viewer.exam, viewer.doc.key)!}
          title={`${examTitle(viewer.exam)} – ${viewer.doc.title}`}
          officialUrl={viewer.doc.url}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  )
}

function ExamSheet({
  meta,
  onClose,
  onDoc,
  onStart,
}: {
  meta: ExamMeta
  onClose: () => void
  onDoc: (d: DocInfo) => void
  onStart: (items: LessonItem[], title: string) => void
}) {
  const [exam, setExam] = useState<Exam | null>(null)
  const tasks = useStore((s) => s.tasks)
  useEffect(() => {
    loadExam(meta.id).then(setExam, console.error)
  }, [meta.id])
  const title = `${SUBJECTS[meta.subject].short} ${examTitle(meta)} (${LEVELS[meta.level].toLowerCase()})`
  return (
    <Sheet title={title} onClose={onClose}>
      <h3 className="section-title" style={{ marginTop: 0 }}>
        Eredeti dokumentumok
      </h3>
      <div className="list">
        {meta.docs.map((d) => (
          <button key={d.key} className="row" onClick={() => onDoc(d)}>
            <Icon.doc />
            <span className="grow">
              <b>{d.title}</b>
              {d.pages ? <small>{d.pages} oldal · PDF</small> : null}
            </span>
            <Icon.chevron />
          </button>
        ))}
        {meta.audio?.map((a, k) => (
          <button key={a.url + k} className="row" onClick={() => playAudio(meta.audio!, k, title)}>
            <span style={{ fontSize: 20 }}>🎧</span>
            <span className="grow">
              <b>{a.title}</b>
              <small>{a.file ? 'Hanganyag · offline is elérhető' : 'Hanganyag · élő lejátszás a hivatalos szerverről'}</small>
            </span>
            <span style={{ color: 'var(--accent)', fontWeight: 800 }}>▶</span>
          </button>
        ))}
        {meta.extra?.map((x) => (
          <a key={x.url} className="row" href={x.url} target="_blank" rel="noreferrer">
            <Icon.external />
            <span className="grow">
              <b>{x.title}</b>
              <small>oktatas.hu</small>
            </span>
          </a>
        ))}
      </div>

      <h3 className="section-title">Feladatok</h3>
      {!exam && <div className="spinner" />}
      {exam && (
        <>
          <button className="btn block" style={{ marginBottom: 12 }} onClick={() => onStart(exam.items.map((task) => ({ exam, task })), title)}>
            Teljes feladatsor gyakorlása
          </button>
          <div className="list">
            {exam.items.map((t) => {
              const p = tasks[t.id]
              return (
                <button key={t.id} className="row" onClick={() => onStart([{ exam, task: t }], title)}>
                  <span className="grow">
                    <b>{t.title || `${t.n} feladat`}</b>
                    <small>
                      {[t.part, t.pts ? `${t.pts} pont` : null, p ? `legjobb: ${Math.round(p.b * 100)}%` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </span>
                  {p && p.b >= 0.99 ? <span style={{ color: 'var(--good)' }}>✓</span> : <Icon.chevron />}
                </button>
              )
            })}
          </div>
        </>
      )}
    </Sheet>
  )
}
