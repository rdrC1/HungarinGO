import { useMemo, useState } from 'react'
import type { KeyItem } from '../types'
import { Icon } from '../icons'

/** Lenient comparison: case, quote styles, punctuation, articles and optional "(…)" parts don't matter. */
export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[.,;:!?"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function variants(answer: string): string[] {
  const out = new Set<string>()
  const base = normalize(answer)
  out.add(base)
  // "(the) station" -> "station" and "the station"
  if (/\(.*?\)/.test(base)) {
    out.add(normalize(base.replace(/\(.*?\)/g, ' ')))
    out.add(normalize(base.replace(/[()]/g, ' ')))
  }
  for (const v of [...out]) out.add(v.replace(/^(a|an|the) /, ''))
  return [...out]
}

export function isCorrect(given: string, item: KeyItem) {
  const g = normalize(given)
  if (!g) return false
  const gs = [g, g.replace(/^(a|an|the) /, '')]
  const compact = (x: string) => x.replace(/[\s'-]/g, '')
  return item.a.some((a) => variants(a).some((v) => gs.includes(v) || gs.some((x) => compact(x) === compact(v))))
}

/** All answers are single capital letters (multiple choice / matching) */
function letterKey(key: KeyItem[]) {
  return key.every((k) => k.a.every((a) => /^[A-Z]$/.test(a.trim())))
}

export function KeyCheck({
  items,
  locked,
  onCheck,
}: {
  items: KeyItem[]
  locked: boolean
  onCheck: (score: number, ok: number, total: number) => void
}) {
  const [vals, setVals] = useState<Record<string, string>>({})
  const [checked, setChecked] = useState(false)
  const [accepted, setAccepted] = useState<Record<string, boolean>>({})
  const letters = useMemo(() => {
    if (!letterKey(items)) return null
    const max = Math.max(...items.flatMap((k) => k.a.map((a) => a.trim().charCodeAt(0))))
    return Array.from({ length: Math.max(max - 64, 3) }, (_, i) => String.fromCharCode(65 + i))
  }, [items])

  const ok = (k: KeyItem) => accepted[k.n] || isCorrect(vals[k.n] ?? '', k)
  const nOk = items.filter(ok).length
  const filled = items.filter((k) => (vals[k.n] ?? '').trim()).length

  return (
    <section className="keycheck">
      <div className="kc-head">
        <h3>Válaszok</h3>
        <span className="faint num">{checked ? `${nOk} / ${items.length} helyes` : `${filled} / ${items.length}`}</span>
      </div>
      <div className={letters ? 'kc-grid letters' : 'kc-grid'}>
        {items.map((k) => {
          const state = checked ? (ok(k) ? 'good' : 'bad') : ''
          return (
            <div key={k.n} className={`kc-item ${state}`}>
              <span className="kc-n num">{k.n}.</span>
              {letters ? (
                <div className="kc-letters">
                  {letters.map((L) => (
                    <button
                      key={L}
                      disabled={checked}
                      aria-pressed={vals[k.n] === L}
                      aria-label={`${k.n}. ${L}`}
                      onClick={() => setVals((v) => ({ ...v, [k.n]: L }))}
                    >
                      {L}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  className="kc-input"
                  value={vals[k.n] ?? ''}
                  disabled={checked}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  aria-label={`${k.n}. válasz`}
                  onChange={(e) => setVals((v) => ({ ...v, [k.n]: e.target.value }))}
                />
              )}
              {checked && (
                <span className="kc-mark">
                  <Icon name={ok(k) ? 'check' : 'x'} size={16} />
                </span>
              )}
              {checked && !ok(k) && (
                <div className="kc-sol">
                  <span>{k.a.join(' / ')}</span>
                  {!letters && vals[k.n] && !locked && (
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
        <button className="btn block primary-action kc-btn" disabled={!filled} onClick={() => setChecked(true)}>
          Ellenőrzés
        </button>
      ) : (
        !locked && (
          <button className="btn block primary-action kc-btn" onClick={() => onCheck(nOk / items.length, nOk, items.length)}>
            Tovább · {nOk}/{items.length}
          </button>
        )
      )}
    </section>
  )
}
