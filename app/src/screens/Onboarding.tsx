import { useEffect, useMemo, useState } from 'react'
import { LEVELS, SUBJECTS, SUBJECT_ORDER, daysToExam, loadCatalog } from '../data'
import { buildCourse, nextLesson } from '../course'
import { getState, importProgress, setState, type Skill, type State } from '../store'
import type { Level, SubjectId } from '../types'
import { Icon } from '../icons'
import { Bar, LogoMark } from '../components/ui'
import { useStartLesson } from '../App'
import './onboarding.css'

type Draft = Pick<State, 'name' | 'examYear' | 'plan' | 'skill' | 'goal'>
const STEPS = ['name', 'year', 'subjects', 'skill', 'time', 'plan'] as const
type Step = (typeof STEPS)[number]

/** First May exam session that is still ahead. */
function nextExamYear(now = new Date()) {
  return now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear()
}

const GOALS = [
  { xp: 20, label: '5 perc', sub: 'Egy rövid feladat naponta' },
  { xp: 50, label: '10 perc', sub: 'Nagyjából egy lecke' },
  { xp: 100, label: '20 perc', sub: 'Két lecke' },
  { xp: 150, label: '30 perc vagy több', sub: 'Három lecke vagy egy teljes témakör' },
]

const SKILLS: { id: Skill; label: string; sub: string }[] = [
  { id: 'kezdo', label: 'Most kezdem', sub: 'Rövidebb, kevesebb pontos feladatokkal indulunk.' },
  { id: 'atlag', label: 'Az alapok megvannak', sub: 'Vegyes nehézség, minden évből.' },
  { id: 'eros', label: 'Jól állok', sub: 'A nehezebb, többpontos feladatok kerülnek előre.' },
]

export default function Onboarding() {
  const existing = getState()
  const [step, setStep] = useState<Step | 'welcome'>('welcome')
  const [d, setD] = useState<Draft>(() => ({
    name: existing.name,
    examYear: existing.examYear || nextExamYear(),
    plan: Object.keys(existing.plan).length
      ? existing.plan
      : { magyar: 'kozep', mat: 'kozep', tort: 'kozep', angol: 'kozep' },
    skill: existing.skill,
    goal: existing.goal,
  }))
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))
  const idx = step === 'welcome' ? -1 : STEPS.indexOf(step)
  const go = (k: number) => setStep(k < 0 ? 'welcome' : STEPS[Math.min(k, STEPS.length - 1)])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step])

  if (step === 'welcome') return <Welcome onStart={() => go(0)} />

  const canNext = step !== 'subjects' || Object.values(d.plan).some(Boolean)

  return (
    <div className="ob">
      <header className="ob-top">
        <button className="iconbtn" onClick={() => go(idx - 1)} aria-label="Vissza">
          <Icon name="caretLeft" size={22} />
        </button>
        <div className="ob-progress">
          <Bar value={(idx + 1) / STEPS.length} label="Beállítás" />
        </div>
        <span className="ob-count num">
          {idx + 1}/{STEPS.length}
        </span>
      </header>

      <main className="ob-body">
        {step === 'name' && (
          <>
            <h1>Hogy szólíthatunk?</h1>
            <p className="ob-sub">Csak ezen az eszközön tároljuk, sehova nem küldjük el.</p>
            <input
              className="input"
              value={d.name}
              autoFocus
              maxLength={30}
              autoComplete="given-name"
              placeholder="Keresztnév"
              onChange={(e) => set({ name: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && go(idx + 1)}
            />
          </>
        )}

        {step === 'year' && <YearStep value={d.examYear} onChange={(examYear) => set({ examYear })} />}

        {step === 'subjects' && (
          <>
            <h1>Melyik szinten írod?</h1>
            <p className="ob-sub">Ha még nem döntöttél, válaszd a középszintet. Később a Profilban átállíthatod.</p>
            <div className="list">
              {SUBJECT_ORDER.map((s) => (
                <div key={s} className="row stack">
                  <div className="ob-subject" style={{ '--c': SUBJECTS[s].color } as React.CSSProperties}>
                    <span className="subject-mark" />
                    <b>{SUBJECTS[s].name}</b>
                  </div>
                  <LevelPicker value={d.plan[s]} onChange={(l) => set({ plan: { ...d.plan, [s]: l } })} />
                </div>
              ))}
            </div>
          </>
        )}

        {step === 'skill' && (
          <>
            <h1>Hol tartasz most?</h1>
            <p className="ob-sub">Ettől függ, milyen feladatokkal kezdünk.</p>
            <Choices
              options={SKILLS.map((s) => ({ id: s.id, label: s.label, sub: s.sub }))}
              value={d.skill}
              onChange={(skill) => set({ skill: skill as Skill })}
            />
          </>
        )}

        {step === 'time' && (
          <>
            <h1>Mennyi időd van naponta?</h1>
            <p className="ob-sub">Ebből lesz a napi XP-cél. A sorozatod akkor nő, ha aznap gyakoroltál.</p>
            <Choices
              options={GOALS.map((g) => ({ id: String(g.xp), label: g.label, sub: g.sub, end: `${g.xp} XP` }))}
              value={String(d.goal)}
              onChange={(v) => set({ goal: +v })}
            />
          </>
        )}

        {step === 'plan' && <PlanStep d={d} />}
      </main>

      <footer className="ob-foot">
        {step === 'plan' ? (
          <Finish d={d} />
        ) : (
          <button className="btn block" disabled={!canNext} onClick={() => go(idx + 1)}>
            {step === 'name' && !d.name.trim() ? 'Kihagyom' : 'Tovább'}
          </button>
        )}
      </footer>
    </div>
  )
}

function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <div className="ob ob-welcome">
      <main className="ob-body">
        <LogoMark size={56} />
        <h1>HungarinGO</h1>
        <p className="ob-lead">
          Érettségi felkészítő a 2017 és 2026 közötti hivatalos feladatsorokból: magyar, matek, történelem és angol,
          közép- és emelt szinten.
        </p>
        <ul className="ob-facts">
          <li>
            <b>1 924</b> feladat hivatalos javítási útmutatóval
          </li>
          <li>
            <b>160</b> eredeti feladatlap PDF-ben
          </li>
          <li>
            <b>Angol hanganyagok</b> a hallott szöveg értéséhez
          </li>
        </ul>
      </main>
      <footer className="ob-foot">
        <button className="btn block" onClick={onStart}>
          Kezdjük
        </button>
        <label className="textbtn center ob-import">
          Van mentésem
          <input
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try {
                importProgress(await f.text())
              } catch (err) {
                alert(`Nem sikerült betölteni: ${(err as Error).message}`)
              }
            }}
          />
        </label>
      </footer>
    </div>
  )
}

function YearStep({ value, onChange }: { value: number; onChange: (y: number) => void }) {
  const y = nextExamYear()
  const options = [
    { id: String(y), label: `${y} tavaszán`, sub: 'Végzős vagyok' },
    { id: String(y + 1), label: `${y + 1} tavaszán`, sub: 'Jövőre érettségizem' },
    { id: String(y + 2), label: `${y + 2} vagy később`, sub: 'Még van időm' },
    { id: '0', label: 'Csak gyakorolni szeretnék', sub: 'Nincs konkrét vizsgaidőpont' },
  ]
  return (
    <>
      <h1>Mikor érettségizel?</h1>
      <p className="ob-sub">A kezdőlapon látni fogod, hány nap van hátra a májusi írásbelikig.</p>
      <Choices options={options} value={String(value)} onChange={(v) => onChange(+v)} />
    </>
  )
}

function LevelPicker({ value, onChange }: { value?: Level; onChange: (l: Level | undefined) => void }) {
  return (
    <div className="seg">
      {(['kozep', 'emelt'] as const).map((l) => (
        <button key={l} aria-pressed={value === l} onClick={() => onChange(l)}>
          {LEVELS[l]}
        </button>
      ))}
      <button aria-pressed={!value} onClick={() => onChange(undefined)}>
        Kihagyom
      </button>
    </div>
  )
}

function Choices({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string; sub?: string; end?: string }[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="choices" role="radiogroup">
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={value === o.id} className="choice" onClick={() => onChange(o.id)}>
          <span className="radio" />
          <span className="grow">
            <b>{o.label}</b>
            {o.sub && <small>{o.sub}</small>}
          </span>
          {o.end && <span className="choice-end num">{o.end}</span>}
        </button>
      ))}
    </div>
  )
}

/* -------------------------- summary -------------------------- */

interface Summary {
  subject: SubjectId
  level: Level
  lessons: number
  tasks: number
  tracks: string[]
}

function usePlanSummary(d: Draft) {
  const [rows, setRows] = useState<Summary[] | null>(null)
  const seed = getState().seed
  const key = JSON.stringify([d.plan, d.skill])
  useEffect(() => {
    let alive = true
    const chosen = SUBJECT_ORDER.filter((s) => d.plan[s])
    Promise.all(
      chosen.map(async (s) => {
        const level = d.plan[s]!
        const course = buildCourse(await loadCatalog(s, level), s, level, seed, d.skill)
        return {
          subject: s,
          level,
          lessons: course.tracks.reduce((a, t) => a + t.lessons.length, 0),
          tasks: course.tracks.reduce((a, t) => a + t.tasks, 0),
          tracks: course.tracks.map((t) => t.title),
        }
      }),
    ).then((r) => alive && setRows(r), () => alive && setRows([]))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, seed])
  return rows
}

function PlanStep({ d }: { d: Draft }) {
  const rows = usePlanSummary(d)
  const days = daysToExam(d.examYear)
  const perDay = Math.max(0.5, d.goal / 50)
  const total = rows?.reduce((a, r) => a + r.lessons, 0) ?? 0
  const reach = days !== null ? Math.min(total, Math.round(days * perDay)) : null
  return (
    <>
      <h1>{d.name.trim() ? `${d.name.trim()}, ez a terved` : 'Ez a terved'}</h1>
      <p className="ob-sub">
        Minden lecke 1–4 valódi érettségi feladat, különböző évekből. Amit elrontasz, az később visszajön ismétlésre.
      </p>
      {!rows && <div className="spinner" />}
      {rows && (
        <div className="list">
          {rows.map((r) => (
            <div key={r.subject} className="row" style={{ '--c': SUBJECTS[r.subject].color } as React.CSSProperties}>
              <span className="subject-mark" />
              <span className="grow">
                <b>
                  {SUBJECTS[r.subject].name}, {LEVELS[r.level].toLowerCase()}
                </b>
                <small>{r.tracks.join(' · ')}</small>
              </span>
              <span className="end">{r.lessons} lecke</span>
            </div>
          ))}
        </div>
      )}
      {rows && (
        <div className="ob-numbers">
          <div>
            <b className="num">{d.goal} XP</b>
            <small>napi cél</small>
          </div>
          {days !== null ? (
            <div>
              <b className="num">{days}</b>
              <small>nap a vizsgáig</small>
            </div>
          ) : (
            <div>
              <b className="num">{total}</b>
              <small>lecke összesen</small>
            </div>
          )}
          {reach !== null && (
            <div>
              <b className="num">{reach}</b>
              <small>lecke addig napi céllal</small>
            </div>
          )}
        </div>
      )}
    </>
  )
}

function Finish({ d }: { d: Draft }) {
  const start = useStartLesson()
  const [busy, setBusy] = useState(false)
  const first = useMemo(() => SUBJECT_ORDER.find((s) => d.plan[s]), [d.plan])
  const commit = () =>
    setState({
      ...d,
      name: d.name.trim(),
      plan: Object.fromEntries(Object.entries(d.plan).filter(([, l]) => l)),
      current: first ?? 'magyar',
      onboarded: true,
    })

  const startFirst = async () => {
    if (!first) return
    setBusy(true)
    try {
      const level = d.plan[first]!
      const course = buildCourse(await loadCatalog(first, level), first, level, getState().seed, d.skill)
      commit()
      const n = nextLesson(course, getState().tasks)
      if (n) await start(n.lesson.ids, `${n.track.title} · ${n.index + 1}. lecke`)
    } catch {
      commit()
    }
  }

  return (
    <>
      <button className="btn block" onClick={startFirst} disabled={busy}>
        {busy ? 'Betöltés…' : 'Első lecke indítása'}
      </button>
      <button className="textbtn center" onClick={commit}>
        Inkább körülnézek
      </button>
    </>
  )
}
