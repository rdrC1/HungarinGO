// Builds public/data/catalog/<subject>-<level>.json from the extracted exams.
// The tutor plans lessons from these small files instead of downloading every exam.
// Runs before `vite` / `vite build` (see package.json).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..', 'public', 'data')
const examsDir = join(root, 'exams')
const outDir = join(root, 'catalog')

/** Which skill track a task belongs to. Track ids are interpreted in src/course.ts. */
function trackOf(subject, level, t) {
  const part = t.part ?? ''
  const n = parseInt(t.n, 10)
  if (subject === 'angol') {
    if (/olvasott/i.test(part)) return 'olv'
    if (/nyelvhelyess/i.test(part)) return 'nyh'
    if (/hallott/i.test(part)) return 'hall'
    return null
  }
  if (subject === 'mat') {
    if (level === 'emelt') return /^II/.test(part) ? 'hosszu' : 'rovid'
    if (/^I\. rész/.test(part)) return 'rovid'
    if (/II\. ?A/.test(part)) return 'osszetett'
    if (/II\. ?B/.test(part)) return 'valaszt'
    if (/^II/.test(part)) return n >= 16 ? 'valaszt' : 'osszetett'
    return null
  }
  if (subject === 'tort') {
    // Part I tasks run in chronological order, 1–12.
    if (!(n >= 1)) return null
    if (n <= 3) return 'okor'
    if (n <= 5) return 'ujkor'
    if (n <= 7) return 'xix'
    if (n <= 9) return 'xx'
    return 'jelen'
  }
  if (subject === 'magyar') {
    if (level === 'kozep' && /irodalmi/i.test(part)) return 'irod'
    return 'szoveg'
  }
  return null
}

const plain = (blocks, max = 3) =>
  blocks
    .slice(0, max)
    .flatMap((b) => b.r.map((r) => (typeof r === 'string' ? r : r[0])))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

const VOWEL = /[aáeéiíoóöőuúüű]$/i
const unlengthen = (s) => s.replace(/á$/, 'a').replace(/é$/, 'e')

/** "ókori Róma történetével" -> "Ókori Róma története": drop the case ending of the last word. */
function baseForm(phrase) {
  let s = phrase
  if (/(hoz|hez|höz)$/.test(s)) s = unlengthen(s.slice(0, -3))
  else if (/(val|vel)$/.test(s) && VOWEL.test(s.slice(0, -3))) s = unlengthen(s.slice(0, -3))
  else if (/([b-df-hj-np-tv-z])\1(al|el)$/i.test(s)) s = s.slice(0, -3)
  else if (/(ra|re)$/.test(s)) s = unlengthen(s.slice(0, -2))
  else return null
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const lineOf = (b) => b.r.map((r) => (typeof r === 'string' ? r : r[0])).join('').replace(/\s+/g, ' ').trim()

const SMALL = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'for', 'and', 'or', 'to', 'at', 'with', 'by', 'from', 'vs', 'as', 'but'])
const ACRONYM = new Set(['UK', 'USA', 'US', 'TV', 'BBC', 'NASA', 'DNA', 'UN', 'EU', 'NHS', 'DIY', 'OK', 'AI'])
const isCaps = (s) => {
  const l = s.replace(/[^A-Za-z]/g, '')
  return l.length >= 3 && l === l.toUpperCase()
}
const titleCase = (s) =>
  s
    .split(' ')
    .map((w, i) => {
      const core = w.replace(/[^A-Za-z]/g, '')
      if (ACRONYM.has(core) || ACRONYM.has(core.replace(/S$/, ''))) return w
      const lw = w.toLowerCase()
      if (i > 0 && SMALL.has(lw)) return lw
      return lw.replace(/[a-z]/, (c) => c.toUpperCase())
    })
    .join(' ')

/** English tasks: the article headline (printed in capitals) or what the recording is about. */
function englishTopic(t) {
  const lines = t.blocks.map(lineOf)
  for (let i = 0; i < Math.min(lines.length, 14); i++) {
    let s = lines[i]
    if (!isCaps(s) || s.replace(/[^A-Za-z]/g, '').length < 6 || /=|^(TASK|EXAMPLE|PART|NAME)/.test(s)) continue
    // a headline broken over two lines
    const nx = lines[i + 1]
    if (nx && isCaps(nx) && !/=/.test(nx) && s.length + nx.length < 80) s += ' ' + nx
    if (s.length > 80) continue
    return titleCase(s.replace(/^[^A-Za-z0-9‘'"]+/, '').replace(/\s*[:.]$/, ''))
  }
  const m = lines.slice(0, 8).join(' ').match(/you (?:will |are going to )?hear (.{6,80}?)[.,;]/i)
  if (m && !/recording|the text|it again|twice/i.test(m[1])) {
    const s = m[1]
      .replace(/^(someone|somebody|a man|a woman|people) talk(ing)? /i, '')
      .replace(/^(about|part of|parts of) /i, '')
      .replace(/^(a|an|the|some) /i, '')
      .replace(/ talk(?:ing)? about /, ' on ')
    return s.charAt(0).toUpperCase() + s.slice(1)
  }
  return undefined
}

/** Hungarian source texts: the first bold line after the instructions ("Szerző: Cím"). */
function sourceTitle(t) {
  for (const b of t.blocks.slice(0, 6)) {
    if (!b.r.some((r) => typeof r !== 'string' && r[1] & 1)) continue
    const s = lineOf(b)
      .replace(/([a-záéíóöőúüű])\d+\b/gi, '$1') // footnote markers
      .replace(/\s*(\(részlet(?:ek)?\)|\/részlet(?:ek)?\/)/gi, '')
      .replace(/\s*[:.]$/, '')
    if (s.length >= 4 && s.length <= 90 && !/^Olvassa|^Az? egyes feladat|zárójelben|^\d+\./i.test(s)) return s
  }
  return undefined
}

/** History tasks open with "A feladat a … kapcsolatos/kapcsolódik." – keep that phrase as the topic. */
function topicOf(subject, t) {
  if (subject === 'angol') return englishTopic(t)
  if (subject !== 'tort') return undefined
  const m = plain(t.blocks).match(/A feladat (.{6,90}?) (?:kapcsolatos|kapcsolódik|vonatkozik|foglalkozik)/)
  if (!m) return undefined
  const topic = baseForm(m[1].replace(/^(az?|a) /, '').trim())
  return topic && topic.length <= 70 ? topic : undefined
}

const groups = new Map()
for (const f of readdirSync(examsDir).filter((f) => f.endsWith('.json')).sort()) {
  const exam = JSON.parse(readFileSync(join(examsDir, f), 'utf8'))
  const key = `${exam.subject}-${exam.level}`
  if (!groups.has(key)) groups.set(key, { exams: [], tasks: [] })
  const g = groups.get(key)
  // eslint-disable-next-line no-unused-vars
  const { items, lessons, ...meta } = exam
  g.exams.push(meta)
  const readTrack = new Map()
  for (const t of items) {
    const track = t.read ? null : trackOf(exam.subject, exam.level, t)
    if (!t.read && !track) continue
    if (!t.read && t.ctx && !readTrack.has(t.ctx)) readTrack.set(t.ctx, track)
    // flags: 1 auto-checked answer key · 2 reading card · 4 figure (show the original crop) · 8 listening
    const flags = (t.key?.length ? 1 : 0) | (t.read ? 2 : 0) | (t.fig ? 4 : 0) | (t.aud !== undefined ? 8 : 0)
    const row = { id: t.id, tr: track, n: t.n, p: t.pts ?? 0, w: t.w ?? 1, f: flags }
    if (t.ctx) row.c = t.ctx
    const topic = topicOf(exam.subject, t)
    if (topic) row.t = topic
    g.tasks.push(row)
  }
  // reading cards inherit the track of the first task that uses them
  for (const row of g.tasks) if (row.f & 2 && !row.tr) row.tr = readTrack.get(row.id) ?? null
  // Hungarian tasks are labelled with the title of the text they are about
  if (exam.subject === 'magyar') {
    const titles = new Map(items.filter((t) => t.read).map((t) => [t.id, sourceTitle(t)]))
    for (const row of g.tasks) if (row.c && !row.t && titles.get(row.c)) row.t = titles.get(row.c)
  }
}

mkdirSync(outDir, { recursive: true })
let total = 0
for (const [key, g] of groups) {
  g.tasks = g.tasks.filter((t) => t.tr)
  // compact rows: [id, track, n, pts, w, flags, ctx, topic]
  const rows = g.tasks.map((t) => [t.id, t.tr, t.n, t.p, t.w, t.f, t.c ?? 0, t.t ?? 0])
  const json = JSON.stringify({ exams: g.exams, tasks: rows })
  writeFileSync(join(outDir, `${key}.json`), json)
  total += json.length
  console.log(`catalog ${key}: ${g.exams.length} exams, ${rows.length} rows, ${(json.length / 1024).toFixed(1)} KB`)
}
console.log(`catalog total ${(total / 1024).toFixed(1)} KB`)
