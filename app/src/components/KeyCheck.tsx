import { useMemo, useState } from 'react'
import type { KeyItem } from '../types'
import { Icon } from '../icons'
import { groupScore, isCorrect, numberScore, TOKEN } from '../grading'

/** All answers are single capital letters (multiple choice / matching) */
function letterKey(key: KeyItem[]) {
  return key.every((k) => !k.g && !k.f && !k.o && k.a?.every((a) => /^[A-Z]$/.test(a.trim())))
}

const label = (n: string) => (/^[a-h]$/.test(n) ? `${n})` : /^\d+$/.test(n) ? `${n}.` : n)
const fmtNum = (x: number) => (Number.isInteger(x) ? String(x) : String(Math.round(x * 1000) / 1000).replace('.', ','))
const shown = (k: KeyItem) =>
  k.d ?? k.a?.join(' / ') ?? k.g?.map((g) => g[0]).join(', ') ?? k.v?.map(fmtNum).join('; ') ?? ''
const pointsOf = (k: KeyItem) => k.p ?? 1
/** multi-pick buttons keep their value as "A, C" in the options' order */
function toggle(cur: string | undefined, L: string, order: string[]) {
  const set = new Set((cur ?? '').split(', ').filter(Boolean))
  if (set.has(L)) set.delete(L)
  else set.add(L)
  return order.filter((o) => set.has(o)).join(', ')
}
/** half points, rounded down like the marking guides do */
const fmtPts = (x: number) => (Math.floor(x * 2 + 1e-6) / 2).toString().replace('.', ',')

function placeholder(k: KeyItem) {
  if (k.f) return 'Írd le röviden'
  if (k.v) return k.v.length > 1 ? `${k.k ?? k.v.length} szám, pontosvesszővel elválasztva` : 'Az eredmény'
  if (!k.g) return ''
  const tok = k.g.every((g) => g.every((x) => TOKEN.test(x)))
  const need = k.k && k.k < k.g.length ? `${k.k} válasz` : `${k.g.length} válasz`
  if (!tok) return `${need}, vesszővel elválasztva`
  return /\d/.test(k.g[0][0]) ? `${need}, pl. 2, 5` : `${need}, pl. A, C`
}

export function KeyCheck({
  items,
  locked,
  onCheck,
}: {
  items: KeyItem[]
  locked: boolean
  /** score 0–1 weighted by points; ok / total in points when the items carry points, else in items */
  onCheck: (score: number, detail: string) => void
}) {
  const [vals, setVals] = useState<Record<string, string>>({})
  const [checked, setChecked] = useState(false)
  const [accepted, setAccepted] = useState<Record<string, boolean>>({})
  /** self-judged items: true = right, false = wrong */
  const [judged, setJudged] = useState<Record<string, boolean>>({})
  const letters = useMemo(() => {
    if (!letterKey(items)) return null
    const max = Math.max(...items.flatMap((k) => (k.a ?? []).map((a) => a.trim().charCodeAt(0))))
    return Array.from({ length: Math.max(max - 64, 3) }, (_, i) => String.fromCharCode(65 + i))
  }, [items])

  const scoreOf = (k: KeyItem): number => {
    if (accepted[k.n]) return 1
    if (k.f) return judged[k.n] ? 1 : 0
    const v = vals[k.n] ?? ''
    return k.v ? numberScore(v, k) : k.g ? groupScore(v, k) : isCorrect(v, k) ? 1 : 0
  }
  const noLabels = items.every((k) => !k.n)
  const weighted = items.some((k) => k.p !== undefined && k.p !== 1)
  const total = items.reduce((a, k) => a + pointsOf(k), 0)
  const got = items.reduce((a, k) => a + pointsOf(k) * scoreOf(k), 0)
  const nOk = items.filter((k) => scoreOf(k) === 1).length
  const filled = items.filter((k) => (vals[k.n] ?? '').trim()).length
  const pending = items.filter((k) => k.f && judged[k.n] === undefined).length
  const detail = weighted ? `${fmtPts(got)}/${fmtPts(total)} pont` : `${nOk}/${items.length}`

  return (
    <section className="keycheck">
      <div className="kc-head">
        <h3>Válaszok</h3>
        <span className="faint num">
          {checked ? (pending ? `${pending} értékelendő` : `${nOk} / ${items.length} helyes`) : `${filled} / ${items.length}`}
        </span>
      </div>
      <div
        className={[
          'kc-grid',
          letters ? 'letters' : items.some((k) => k.f || k.g || k.o || k.n.length > 3) ? 'wide' : '',
          noLabels ? 'nolabel' : '',
        ].join(' ')}
      >
        {items.map((k) => {
          const s = scoreOf(k)
          const state = !checked ? '' : k.f && judged[k.n] === undefined ? 'judge' : s === 1 ? 'good' : s > 0 ? 'part' : 'bad'
          return (
            <div key={k.n} className={`kc-item ${state}${k.f ? ' open' : ''}`}>
              {!noLabels && <span className="kc-n num">{label(k.n)}</span>}
              {k.o ? (
                <div className="kc-letters" role="group" aria-label={k.n ? `${label(k.n)} válasz` : 'Válasz'}>
                  {k.o.map((L) => {
                    const picked = (vals[k.n] ?? '').split(', ').includes(L)
                    return (
                      <button
                        key={L}
                        className={L.length > 1 ? 'word' : undefined}
                        disabled={checked}
                        aria-pressed={picked}
                        onClick={() => setVals((v) => ({ ...v, [k.n]: k.g ? toggle(v[k.n], L, k.o!) : L }))}
                      >
                        {L}
                      </button>
                    )
                  })}
                </div>
              ) : letters ? (
                <div className="kc-letters">
                  {letters.map((L) => (
                    <button
                      key={L}
                      disabled={checked}
                      aria-pressed={vals[k.n] === L}
                      aria-label={`${label(k.n)} ${L}`}
                      onClick={() => setVals((v) => ({ ...v, [k.n]: L }))}
                    >
                      {L}
                    </button>
                  ))}
                </div>
              ) : k.f ? (
                <textarea
                  className="kc-input kc-text"
                  rows={2}
                  value={vals[k.n] ?? ''}
                  disabled={checked}
                  placeholder={placeholder(k)}
                  aria-label={k.n ? `${label(k.n)} válasz` : 'Válasz'}
                  onChange={(e) => setVals((v) => ({ ...v, [k.n]: e.target.value }))}
                />
              ) : (
                <input
                  className="kc-input"
                  value={vals[k.n] ?? ''}
                  disabled={checked}
                  placeholder={placeholder(k)}
                  inputMode={k.g?.every((g) => g.every((x) => /^\d+$/.test(x))) || k.a?.every((x) => /^\d+$/.test(x)) ? 'numeric' : undefined}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  aria-label={k.n ? `${label(k.n)} válasz` : 'Válasz'}
                  onChange={(e) => setVals((v) => ({ ...v, [k.n]: e.target.value }))}
                />
              )}
              {checked && !k.f && (
                <span className="kc-mark">
                  <Icon name={s === 1 ? 'check' : s > 0 ? 'minus' : 'x'} size={16} />
                </span>
              )}
              {checked && k.f && (
                <div className="kc-judge">
                  <span className="kc-official">
                    <small>Hivatalos megoldás</small>
                    {shown(k)}
                  </span>
                  {!locked && (
                    <div className="seg kc-judge-seg" role="group" aria-label={`${label(k.n)} értékelése`}>
                      <button aria-pressed={judged[k.n] === true} onClick={() => setJudged((j) => ({ ...j, [k.n]: true }))}>
                        Jó volt
                      </button>
                      <button aria-pressed={judged[k.n] === false} onClick={() => setJudged((j) => ({ ...j, [k.n]: false }))}>
                        Nem volt jó
                      </button>
                    </div>
                  )}
                </div>
              )}
              {checked && !k.f && s < 1 && (
                <div className="kc-sol">
                  <span>{shown(k)}</span>
                  {!letters && !k.o && vals[k.n] && !locked && (
                    <button className="kc-accept" onClick={() => setAccepted((a) => ({ ...a, [k.n]: true }))}>
                      Az enyém is jó
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {!checked ? (
        <button
          className="btn block primary-action kc-btn"
          disabled={!filled && !items.some((k) => k.f)}
          onClick={() => setChecked(true)}
        >
          Ellenőrzés
        </button>
      ) : (
        !locked && (
          <button className="btn block primary-action kc-btn" disabled={pending > 0} onClick={() => onCheck(got / total, detail)}>
            {pending ? 'Értékeld a saját válaszaidat' : `Tovább · ${detail}`}
          </button>
        )
      )}
    </section>
  )
}
