import { useEffect, useState } from 'react'
import { DATA, LEVELS, LEVEL_SHORT, SUBJECTS, SUBJECT_ORDER, pdfUrl } from '../data'
import {
  dayKey,
  exportProgress,
  importProgress,
  levelOf,
  liveStreak,
  resetAll,
  setState,
  useStore,
  type Skill,
} from '../store'
import { F_READ } from '../data'
import type { Level, SubjectId } from '../types'
import { Icon } from '../icons'
import { Bar } from '../components/ui'
import { useInstall } from '../install'
import { InstallSheet } from '../components/Install'
import { useGate } from '../learn'
import { useCatalog, usePlan } from './hooks'
import './profile.css'

const DAYS = ['V', 'H', 'K', 'Sze', 'Cs', 'P', 'Szo']
export const PDF_CACHE = 'hg-pdf'

export default function Profile() {
  const s = useStore((x) => x)
  const plan = usePlan()
  const install = useInstall()
  const [installOpen, setInstallOpen] = useState(false)
  const streak = liveStreak(s)
  const lvl = levelOf(s.xp)
  const done = Object.values({ ...s.tasks, ...s.drill })
  const acc = done.length ? Math.round((done.reduce((a, p) => a + p.s, 0) / done.length) * 100) : 0

  const week = Array.from({ length: 7 }, (_, k) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - k))
    return {
      label: DAYS[d.getDay()],
      xp: s.days[dayKey(d)] ?? 0,
      today: k === 6,
    }
  })
  const max = Math.max(s.goal, ...week.map((w) => w.xp))
  const thisYear = new Date().getMonth() >= 5 ? new Date().getFullYear() + 1 : new Date().getFullYear()

  return (
    <div className="page profile">
      <header className="head">
        <h1>Profil</h1>
      </header>

      <section className="me">
        <span className="avatar" aria-hidden="true">
          {(s.name || 'H').charAt(0).toUpperCase()}
        </span>
        <div className="grow">
          <b>{s.name || 'Névtelen'}</b>
          <div className="me-level">
            <span>{lvl.level}. szint</span>
            <span className="faint num">
              {lvl.into} / {lvl.need} XP
            </span>
          </div>
          <Bar value={lvl.frac} color="var(--gold)" label="Szint haladás" />
        </div>
      </section>

      <div className="numbers">
        <div>
          <b className="num">{streak}</b>
          <small>napos sorozat</small>
        </div>
        <div>
          <b className="num">{s.xp}</b>
          <small>XP összesen</small>
        </div>
        <div>
          <b className="num">{done.length}</b>
          <small>megoldott feladat</small>
        </div>
        <div>
          <b className="num">{done.length ? `${acc}%` : '–'}</b>
          <small>átlagos eredmény</small>
        </div>
      </div>

      <h2 className="section">
        Ez a hét <small className="faint">· napi cél: {s.goal} XP</small>
      </h2>
      <div className="week" aria-label="XP az elmúlt 7 napban">
        {week.map((w, k) => (
          <div key={k} className={`wk${w.today ? ' today' : ''}${w.xp >= s.goal ? ' hit' : ''}`}>
            <small className="num">{w.xp || ''}</small>
            <div className="wk-track">
              <i style={{ height: `${(w.xp / max) * 100}%` }} />
            </div>
            <span>{w.label}</span>
          </div>
        ))}
        <div className="wk-goal" style={{ bottom: `calc(34px + ${(s.goal / max) * 120}px)` }} />
      </div>

      {plan.length > 0 && (
        <>
          <h2 className="section">Tantárgyak</h2>
          <div className="list">
            {plan.map((p) => (
              <SubjectProgress key={p.subject} subject={p.subject} level={p.level} />
            ))}
            <a className="row" href="#/archive">
              <span className="grow">
                <b>Eredeti feladatlapok és útmutatók</b>
                <small>Mind a 160 feladatsor PDF-ben, hanganyagokkal</small>
              </span>
              <Icon name="caretRight" size={16} className="faint" />
            </a>
          </div>
        </>
      )}

      <details className="fold">
        <summary>
          <span className="grow">
            <b>Tanulási terv</b>
            <small>Tárgyak, szintek, vizsgaév, napi cél, megjelenés</small>
          </span>
          <Icon name="caretDown" size={16} className="faint" />
        </summary>
        <div className="list">
          <label className="row">
            <span className="grow">
              <b>Név</b>
            </span>
            <input
              className="inline-input"
              value={s.name}
              maxLength={30}
              placeholder="Keresztnév"
              onChange={(e) => setState({ name: e.target.value })}
            />
          </label>
          {SUBJECT_ORDER.map((id) => (
            <div key={id} className="row stack">
              <b>{SUBJECTS[id].name}</b>
              <div className="seg">
                {(['kozep', 'emelt'] as Level[]).map((l) => (
                  <button
                    key={l}
                    aria-pressed={s.plan[id] === l}
                    onClick={() =>
                      setState({
                        plan: { ...s.plan, [id]: l },
                        current: s.plan[s.current] ? s.current : id,
                      })
                    }
                  >
                    {LEVELS[l]}
                  </button>
                ))}
                <button
                  aria-pressed={!s.plan[id]}
                  disabled={plan.length === 1 && !!s.plan[id]}
                  onClick={() => {
                    const next = { ...s.plan }
                    delete next[id]
                    setState({ plan: next })
                  }}
                >
                  Kihagyom
                </button>
              </div>
            </div>
          ))}
          <label className="row">
            <span className="grow">
              <b>Érettségi</b>
            </span>
            <select
              className="inline-select"
              value={s.examYear}
              onChange={(e) => setState({ examYear: +e.target.value })}
            >
              {[thisYear, thisYear + 1, thisYear + 2].map((y) => (
                <option key={y} value={y}>
                  {y}. május
                </option>
              ))}
              <option value={0}>Nincs konkrét időpont</option>
            </select>
          </label>
          <div className="row stack">
            <b>Feladatok sorrendje</b>
            <div className="seg">
              {(
                [
                  ['kezdo', 'Könnyű előbb'],
                  ['atlag', 'Vegyes'],
                  ['eros', 'Nehéz előbb'],
                ] as [Skill, string][]
              ).map(([v, l]) => (
                <button key={v} aria-pressed={s.skill === v} onClick={() => setState({ skill: v })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="row stack">
            <b>Napi cél</b>
            <div className="seg">
              {[20, 50, 100, 150].map((g) => (
                <button key={g} aria-pressed={s.goal === g} onClick={() => setState({ goal: g })}>
                  {g} XP
                </button>
              ))}
            </div>
          </div>
          <div className="row stack">
            <b>Megjelenés</b>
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
      </details>

      <details className="fold">
        <summary>
          <span className="grow">
            <b>Offline használat</b>
            <small>Telepítés és letöltés internet nélküli használatra</small>
          </span>
          <Icon name="caretDown" size={16} className="faint" />
        </summary>
        <div className="list">
          {!install.standalone && (
            <button className="row" onClick={() => setInstallOpen(true)}>
              <span className="grow">
                <b>Telepítés alkalmazásként</b>
                <small>Saját ikon, teljes képernyő, internet nélkül is indul</small>
              </span>
              <Icon name="download" size={20} className="faint" />
            </button>
          )}
          {plan.map((p) => (
            <OfflineRow key={p.subject} subject={p.subject} level={p.level} />
          ))}
        </div>
      </details>

      <details className="fold">
        <summary>
          <span className="grow">
            <b>Mentés</b>
            <small>Mentés fájlba, betöltés, törlés</small>
          </span>
          <Icon name="caretDown" size={16} className="faint" />
        </summary>
        <div className="list">
          <button
            className="row"
            onClick={() => {
              const blob = new Blob([exportProgress()], {
                type: 'application/json',
              })
              const a = document.createElement('a')
              a.href = URL.createObjectURL(blob)
              a.download = `hungaringo-${dayKey()}.json`
              a.click()
              setTimeout(() => URL.revokeObjectURL(a.href), 1000)
            }}
          >
            <span className="grow">
              <b>Mentés fájlba</b>
              <small>Másik eszközön a „Van mentésem” gombbal töltheted be</small>
            </span>
          </button>
          <label className="row">
            <span className="grow">
              <b>Mentés betöltése</b>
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
                  alert('Mentés betöltve.')
                } catch (err) {
                  alert(`Hiba: ${(err as Error).message}`)
                }
              }}
            />
          </label>
          <button
            className="row danger"
            onClick={() => confirm('Biztosan törlöd az összes haladást és a beállításokat?') && resetAll()}
          >
            <span className="grow">
              <b>Minden adat törlése</b>
            </span>
          </button>
        </div>
      </details>

      <p className="about">
        A HungarinGO nem hivatalos, nem kereskedelmi tanulóalkalmazás. A feladatsorok és a javítási-értékelési útmutatók
        az Oktatási Hivatal nyilvános dokumentumai (
        <a href="https://www.oktatas.hu/kozneveles/erettsegi/feladatsorok" target="_blank" rel="noreferrer">
          oktatas.hu
        </a>
        ). A szöveges változat automatikusan készült a PDF-ekből; eltérés esetén az eredeti részlet a mérvadó.
      </p>
      {installOpen && <InstallSheet onClose={() => setInstallOpen(false)} />}
    </div>
  )
}

function SubjectProgress({ subject, level }: { subject: SubjectId; level: Level }) {
  const gate = useGate(subject, level)
  const { cat } = useCatalog(gate.open ? subject : undefined, level)
  const tasks = useStore((s) => s.tasks)
  const ids = cat?.tasks.filter((r) => !(r[5] & F_READ)).map((r) => r[0]) ?? []
  const n = ids.filter((id) => tasks[id]).length
  return (
    <a
      className="row stack"
      href={gate.open ? '#/learn' : `#/study/${subject}`}
      onClick={() => setState({ current: subject })}
      style={{ '--c': SUBJECTS[subject].color } as React.CSSProperties}
    >
      <div className="sp-top">
        <span className="subject-mark" />
        <b>
          {SUBJECTS[subject].short} {LEVEL_SHORT[level]}
        </b>
        <span className="end num">{gate.ready ? `${gate.done} / ${gate.total} téma` : ''}</span>
      </div>
      <Bar
        value={gate.total ? gate.done / gate.total : 0}
        color="var(--c)"
        label={`${SUBJECTS[subject].short} tananyag`}
      />
      <small>
        {!gate.ready
          ? '\u00a0'
          : gate.open
            ? `Gyakorlás: ${cat ? `${n} / ${ids.length} feladat` : '…'}`
            : 'Gyakorlás: a tananyag után nyílik meg'}
      </small>
    </a>
  )
}

function OfflineRow({ subject, level }: { subject: SubjectId; level: Level }) {
  const { cat } = useCatalog(subject, level)
  const [state, setLocal] = useState<'idle' | 'busy' | 'done'>('idle')
  const [progress, setProgress] = useState(0)
  const exams = cat?.exams ?? []
  const urls = [
    ...exams.map((e) => `${DATA}exams/${e.id}.json`),
    ...exams.flatMap((e) => e.docs.map((d) => pdfUrl(e, d.key)!)),
    ...exams.flatMap((e) => (e.audio ?? []).filter((a) => a.file).map((a) => `${DATA}${a.file}`)),
  ]
  const ready = !!cat
  useEffect(() => {
    if (!('caches' in window) || !ready || !urls.length) return
    caches
      .open(PDF_CACHE)
      .then((c) => Promise.all(urls.map((u) => c.match(u))))
      .then((m) => m.every(Boolean) && setLocal('done'))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])
  if (!('caches' in window)) return null
  const download = async () => {
    setLocal('busy')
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
    setLocal('done')
  }
  return (
    <button className="row" onClick={download} disabled={state !== 'idle' || !ready}>
      <span className="grow">
        <b>
          {SUBJECTS[subject].short} {LEVEL_SHORT[level]} letöltése
        </b>
        <small>
          {state === 'done'
            ? 'Letöltve, internet nélkül is működik'
            : state === 'busy'
              ? `Letöltés… ${Math.round(progress * 100)}%`
              : `${exams.length} feladatsor PDF-jei és adatai`}
        </small>
      </span>
      {state === 'done' ? (
        <Icon name="check" size={18} className="ok-mark" />
      ) : state === 'idle' ? (
        <Icon name="download" size={20} className="faint" />
      ) : null}
    </button>
  )
}
