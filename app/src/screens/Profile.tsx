import { useEffect, useState } from 'react'
import { DATA, SUBJECTS, SUBJECT_ORDER, pdfUrl } from '../data'
import { dayKey, exportProgress, importProgress, liveStreak, resetAll, setState, useStore } from '../store'
import type { SubjectId } from '../types'
import { Icon } from '../components/ui'
import { useIndex } from './hooks'
import { useInstall } from '../install'

const DAYS = ['V', 'H', 'K', 'Sze', 'Cs', 'P', 'Szo']
export const PDF_CACHE = 'hg-pdf'

export function Profile() {
  const s = useStore((x) => x)
  const streak = liveStreak(s)
  const { index } = useIndex()
  const install = useInstall()
  const done = Object.values(s.tasks)
  const acc = done.length ? Math.round((done.reduce((a, p) => a + p.s, 0) / done.length) * 100) : 0

  const week = Array.from({ length: 7 }, (_, k) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - k))
    return { label: DAYS[d.getDay()], xp: s.days[dayKey(d)] ?? 0, today: k === 6 }
  })
  const max = Math.max(s.goal, ...week.map((w) => w.xp))

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <h1>Profil</h1>
        </div>
      </header>
      <div className="page">
        <div className="stats-grid">
          <Stat icon="🔥" value={streak} label="napos sorozat" />
          <Stat icon="⚡" value={s.xp} label="összes XP" />
          <Stat icon="✅" value={done.length} label="megoldott feladat" />
          <Stat icon="🎯" value={`${acc}%`} label="átlagos pontosság" />
        </div>

        <h3 className="section-title">Ezen a héten</h3>
        <div className="card week">
          {week.map((w, k) => (
            <div key={k} className={`bar${w.today ? ' today' : ''}`}>
              <small>{w.xp || ''}</small>
              <i style={{ height: `${(w.xp / max) * 100}%` }} />
              <span>{w.label}</span>
            </div>
          ))}
          <div className="goal-line" style={{ bottom: `calc(26px + ${(s.goal / max) * 110}px)` }} />
        </div>

        <h3 className="section-title">Haladás tantárgyanként</h3>
        <div className="list">
          {SUBJECT_ORDER.map((id) => {
            const ids = index?.exams.filter((e) => e.subject === id).flatMap((e) => e.lessons.flatMap((l) => l.ids)) ?? []
            const n = ids.filter((t) => s.tasks[t]).length
            const pct = ids.length ? (n / ids.length) * 100 : 0
            return (
              <div key={id} className="row">
                <span style={{ fontSize: 24 }}>{SUBJECTS[id].icon}</span>
                <span className="grow">
                  <b>{SUBJECTS[id].name}</b>
                  <div className="progress" style={{ height: 8, margin: '6px 0 2px' }}>
                    <i style={{ width: `${pct}%`, background: SUBJECTS[id].color }} />
                  </div>
                  <small>
                    {n} / {ids.length} feladat
                  </small>
                </span>
              </div>
            )
          })}
        </div>

        <h3 className="section-title">Beállítások</h3>
        <div className="list">
          <div className="row">
            <span className="grow">
              <b>Napi cél</b>
            </span>
          </div>
          <div style={{ padding: '0 16px 14px' }}>
            <div className="seg">
              {[20, 50, 100, 200].map((g) => (
                <button key={g} aria-pressed={s.goal === g} onClick={() => setState({ goal: g })}>
                  {g} XP
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <span className="grow">
              <b>Megjelenés</b>
            </span>
          </div>
          <div style={{ padding: '0 16px 14px' }}>
            <div className="seg">
              {(
                [
                  ['system', 'Rendszer'],
                  ['light', 'Világos'],
                  ['dark', 'Sötét'],
                ] as const
              ).map(([v, l]) => (
                <button key={v} aria-pressed={s.theme === v} onClick={() => setState({ theme: v })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>

        <h3 className="section-title">Alkalmazás</h3>
        <div className="list">
          {install.canPrompt && (
            <button className="row" onClick={install.prompt}>
              <span style={{ fontSize: 22 }}>📲</span>
              <span className="grow">
                <b>Telepítés</b>
                <small>Saját ikon, teljes képernyő, offline működés</small>
              </span>
            </button>
          )}
          {install.ios && !install.standalone && (
            <div className="row">
              <span style={{ fontSize: 22 }}>📲</span>
              <span className="grow">
                <b>Telepítés iPhone-ra / iPadre</b>
                <small>Safari → Megosztás gomb → „Főképernyőhöz adás”</small>
              </span>
            </div>
          )}
          {index && SUBJECT_ORDER.map((id) => <OfflineRow key={id} subject={id} />)}
          <button
            className="row"
            onClick={() => {
              const blob = new Blob([exportProgress()], { type: 'application/json' })
              const a = document.createElement('a')
              a.href = URL.createObjectURL(blob)
              a.download = `hungaringo-${dayKey()}.json`
              a.click()
            }}
          >
            <span style={{ fontSize: 22 }}>💾</span>
            <span className="grow">
              <b>Haladás exportálása</b>
              <small>Mentés fájlba, hogy másik eszközön folytathasd</small>
            </span>
          </button>
          <label className="row" style={{ cursor: 'pointer' }}>
            <span style={{ fontSize: 22 }}>📂</span>
            <span className="grow">
              <b>Haladás importálása</b>
            </span>
            <input
              type="file"
              accept="application/json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                try {
                  importProgress(await f.text())
                  alert('Haladás betöltve.')
                } catch (err) {
                  alert(`Hiba: ${(err as Error).message}`)
                }
              }}
            />
          </label>
          <button
            className="row"
            onClick={() => confirm('Biztosan törlöd az összes haladást?') && resetAll()}
            style={{ color: 'var(--bad)' }}
          >
            <span style={{ fontSize: 22 }}>🗑️</span>
            <span className="grow">
              <b>Haladás törlése</b>
            </span>
          </button>
        </div>

        <p className="muted about">
          A HungarinGO nem hivatalos, nem kereskedelmi tanulóalkalmazás. A feladatsorok és a javítási-értékelési
          útmutatók az Oktatási Hivatal által nyilvánosan közzétett eredeti dokumentumok (
          <a href="https://www.oktatas.hu/kozneveles/erettsegi/feladatsorok" target="_blank" rel="noreferrer">
            oktatas.hu
          </a>
          ). A szöveges változatot automatikusan nyertük ki a PDF-ekből – kétség esetén mindig az eredeti részlet a
          mérvadó.
          {index && <> Adatok frissítve: {new Date(index.generated).toLocaleDateString('hu-HU')}.</>}
        </p>
      </div>
    </>
  )
}

function Stat({ icon, value, label }: { icon: string; value: number | string; label: string }) {
  return (
    <div className="card stat-card">
      <span>{icon}</span>
      <b>{value}</b>
      <small>{label}</small>
    </div>
  )
}

function OfflineRow({ subject }: { subject: SubjectId }) {
  const { index } = useIndex()
  const [state, setStateLocal] = useState<'idle' | 'busy' | 'done'>('idle')
  const [progress, setProgress] = useState(0)
  const exams = index?.exams.filter((e) => e.subject === subject) ?? []
  const urls = [
    ...exams.map((e) => `${DATA}exams/${e.id}.json`),
    ...exams.flatMap((e) => e.docs.map((d) => pdfUrl(e, d.key)!)),
    ...exams.flatMap((e) => (e.audio ?? []).filter((a) => a.file).map((a) => `${DATA}${a.file}`)),
  ]
  useEffect(() => {
    if (!('caches' in window) || !urls.length) return
    caches
      .open(PDF_CACHE)
      .then((c) => Promise.all(urls.map((u) => c.match(u))))
      .then((m) => m.every(Boolean) && setStateLocal('done'))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])
  if (!('caches' in window)) return null
  const download = async () => {
    setStateLocal('busy')
    const c = await caches.open(PDF_CACHE)
    let k = 0
    for (const u of urls) {
      try {
        if (!(await c.match(u))) {
          const r = await fetch(u)
          if (r.ok) await c.put(u, r)
        }
      } catch {
        /* keep going */
      }
      setProgress(++k / urls.length)
    }
    setStateLocal('done')
  }
  const s = SUBJECTS[subject]
  return (
    <button className="row" onClick={download} disabled={state !== 'idle'}>
      <span style={{ fontSize: 22 }}>{state === 'done' ? '✅' : '⬇️'}</span>
      <span className="grow">
        <b>Offline letöltés – {s.short}</b>
        <small>
          {state === 'done'
            ? 'Letöltve, internet nélkül is elérhető'
            : state === 'busy'
              ? `Letöltés… ${Math.round(progress * 100)}%`
              : `${exams.length} feladatsor PDF-jei és adatai`}
        </small>
      </span>
      {state === 'idle' && <Icon.download />}
    </button>
  )
}
