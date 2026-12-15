import type { KeyItem } from './types'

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

/** Accents off: "Jeruzsalem" typed on a phone still matches "Jeruzsálem". */
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** dashes and spaces don't count, but a minus sign does: "[–5; 3]" ≠ "[5; 3]", while "A-4" = "A4" */
const compact = (s: string) => fold(s).replace(/(^|[\s[\](){}=])[–−-](?=\d)/g, '$1~').replace(/[\s'"–-]/g, '')

/** Formulas ("2a² + 8a + 15", "r + q – p", "y = 2x + 1"): every sign counts and nothing is optional. */
const isFormula = (a: string) => /[=+^²³]/.test(a)
const formula = (s: string) =>
  fold(normalize(s)).replace(/²/g, '^2').replace(/³/g, '^3').replace(/[–−-]/g, '~').replace(/[\s*·⋅]/g, '')

function variants(answer: string): string[] {
  const out = new Set<string>()
  const base = normalize(answer)
  out.add(base)
  // "(the) station" -> "station" and "the station"
  if (/\(.*?\)/.test(base)) {
    out.add(normalize(base.replace(/\(.*?\)/g, ' ')))
    out.add(normalize(base.replace(/[()]/g, ' ')))
  }
  for (const v of [...out]) out.add(v.replace(/^(a|an|the|az) /, ''))
  return [...out]
}

export function matches(given: string, answers: string[]) {
  const g = normalize(given)
  if (!g) return false
  const gs = [g, g.replace(/^(a|an|the|az) /, '')].map(compact)
  return answers.some((a) =>
    isFormula(a) ? formula(given) === formula(a) : variants(a).some((v) => gs.includes(compact(v))),
  )
}

export const isCorrect = (given: string, item: KeyItem) => matches(given, item.a ?? [])

export const TOKEN = /^(\d{1,2}|[A-Ha-h])$/

/** Score of a multi-answer field: right answers minus extra wrong ones, out of the needed count. */
export function groupScore(given: string, item: KeyItem) {
  const groups = item.g ?? []
  const need = item.k ?? groups.length
  const tokenish = groups.every((g) => g.every((x) => TOKEN.test(x)))
  const parts = tokenish
    ? (given.match(/\d{1,2}|[a-hA-H]/g) ?? []).map((t) => t.toUpperCase())
    : given.split(/[,;\n]|\s+és\s+/).map((s) => s.trim()).filter(Boolean)
  const hit = new Set<number>()
  let wrong = 0
  for (const p of new Set(parts)) {
    const i = groups.findIndex((g, gi) => !hit.has(gi) && (tokenish ? g.includes(p) : matches(p, g)))
    if (i >= 0) hit.add(i)
    else wrong++
  }
  return Math.max(0, Math.min(need, hit.size) - wrong) / need
}


/* ------------------------------ numbers ------------------------------ */

/** Numbers in an answer with the text each came from: "x₁ = −2; x₂ = 4", "0,556", "5/9", "{3; 4; 5}". A comma right before a digit is a decimal comma. */
function readNumbers(s: string): { x: number; t: string; pct?: boolean }[] {
  const clean = s
    .replace(/[−–—]/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/[a-zA-Z]+[_₀-₉\d]*\s*=/g, ' ') // "x1 =", "x_2="
    .replace(/([a-zA-Z])[²³\d]\b/g, '$1') // units: cm2, m3
    .replace(/(\d)\s+(?=\d{3}\b)/g, '$1') // 12 000
  const out: { x: number; t: string; pct?: boolean }[] = []
  // multiples of π: "75π", "2π/3", "-π/2"
  const noPi = clean.replace(/(-?\d+(?:[.,](?=\d)\d+)?|-)?\s*[·*]?\s*(?:π|(?<!\p{L})pi(?!\p{L}))(?:\s*\/\s*(\d+))?/giu, (_, a?: string, b?: string) => {
    const k = a === undefined ? 1 : a === '-' ? -1 : Number(a.replace(',', '.'))
    out.push({ x: (k * Math.PI) / (b ? Number(b) : 1), t: '' })
    return ' '
  })
  const rx = /(-?\d+(?:[.,](?=\d)\d+)?)(?:\s*\/\s*(-?\d+(?:[.,](?=\d)\d+)?))?(\s*%)?/g
  for (const m of noPi.matchAll(rx)) {
    const a = Number(m[1].replace(',', '.'))
    const b = m[2] !== undefined ? Number(m[2].replace(',', '.')) : 1
    if (b !== 0 && Number.isFinite(a / b)) out.push({ x: a / b, t: m[2] !== undefined ? '' : m[1], pct: !!m[3] })
  }
  return out
}

export const parseNumbers = (s: string) => readNumbers(s).map((n) => n.x)

const decimals = (s: string) => (s.match(/[.,](\d+)/)?.[1].length ?? 0)

/** A typed number matches the official value exactly, within the key's tolerance, or rounded to the typed decimals. */
export function numEqual(typed: number, typedDecimals: number, official: number, tol = 0) {
  if (Math.abs(typed - official) <= tol + 1e-9 * Math.max(1, Math.abs(official))) return true
  if (!typedDecimals) return false
  const f = 10 ** typedDecimals
  return Math.abs(Math.round(official * f) / f - typed) < 1e-9
}

/** Numeric answers: all official values needed (any order), extra wrong values cost a value.
 *  "1458,1848" is read both ways (decimal comma and list), whichever fits the key better. */
export function numberScore(given: string, item: KeyItem) {
  const asList = given.replace(/(\d),(?=\d)/g, '$1; ')
  return Math.max(scoreNumbers(given, item), asList === given ? 0 : scoreNumbers(asList, item))
}

function scoreNumbers(given: string, item: KeyItem) {
  const want = item.v ?? []
  const need = item.k ?? want.length
  const hit = new Set<number>()
  let wrong = 0
  for (const { x, t, pct } of readNumbers(given)) {
    const d = t ? decimals(t) : 0
    // "16,7%" also stands for 0,167 (probabilities may be given in percent)
    const same = (w: number) => numEqual(x, d, w, item.e) || (!!pct && numEqual(x / 100, d + 2, w, item.e))
    const j = want.findIndex((w, wi) => !hit.has(wi) && same(w))
    if (j >= 0) hit.add(j)
    else wrong++
  }
  return Math.max(0, Math.min(need, hit.size) - wrong) / need
}
