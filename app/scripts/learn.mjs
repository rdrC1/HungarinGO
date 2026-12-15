// Builds public/data/learn/<subject>.json from the outline notes in learn/<subject>/*.md
// and links every topic to the real exam tasks it helps with.
// Runs after catalog.mjs (it only links tasks the catalog offers).
//
// Note format (one topic = one "##" heading):
//   # Group title                      a témakör (e.g. "Algebra")
//   ## id | Title | E                  a topic; "E" = emelt szint only
//   = One-line summary
//   ~ regex                            exam tasks whose text matches belong here (repeatable)
//   ~track nyh                         every task of a skill track belongs here
//   ### Section | E                    a section; "E" = emelt only
//   - bullet  (indent 2 spaces to nest)   1. numbered
//   | table | row |                    first row is the header
//   > key idea                         ! common mistake / watch out
//   ? question :: answer               self-check card
//   plain line                         paragraph
// Inline: **bold**, *italic*, `formula` (inside: x^2, x^{n+1}, a_1, a_{n})
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const app = join(import.meta.dirname, '..')
const srcDir = join(app, 'learn')
const dataDir = join(app, 'public', 'data')
const outDir = join(dataDir, 'learn')

// run flags, as in src/types.ts, plus 16 = formula
const B = 1, I = 2, SUP = 4, SUB = 8, FX = 16

function formulaRuns(s, base) {
  const out = []
  let buf = ''
  const flush = () => buf && (out.push([buf, base | FX]), (buf = ''))
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if ((c === '^' || c === '_') && i + 1 < s.length) {
      const flag = c === '^' ? SUP : SUB
      let arg
      if (s[i + 1] === '{') {
        const end = s.indexOf('}', i + 2)
        if (end < 0) throw new Error(`unclosed { in formula: ${s}`)
        arg = s.slice(i + 2, end)
        i = end
      } else {
        const m = s.slice(i + 1).match(/^(-?[0-9]+|[A-Za-zα-ωπ*′'])/)
        if (!m) {
          buf += c
          continue
        }
        arg = m[1]
        i += m[1].length
      }
      flush()
      out.push(...formulaRuns(arg, base | flag))
    } else buf += c
  }
  flush()
  return out
}

/** Inline markup -> runs (string | [text, flags]). Markers: *italic*, **bold**, ***both***, `formula`; they nest. */
function runs(s, where) {
  const out = []
  let bold = false
  let ital = false
  let buf = ''
  const flags = () => (bold ? B : 0) | (ital ? I : 0)
  const flush = () => {
    if (!buf) return
    const f = flags()
    const prev = out[out.length - 1]
    if (prev !== undefined && (typeof prev === 'string' ? 0 : prev[1]) === f && !(f & FX)) {
      if (typeof prev === 'string') out[out.length - 1] = prev + buf
      else prev[0] += buf
    } else out.push(f ? [buf, f] : buf)
    buf = ''
  }
  for (let i = 0; i < s.length; ) {
    const c = s[i]
    if (c === '`') {
      const end = s.indexOf('`', i + 1)
      if (end < 0) throw new Error(`${where}: unclosed \` in "${s}"`)
      flush()
      for (const r of formulaRuns(s.slice(i + 1, end), 0)) out.push([r[0], r[1] | flags()])
      i = end + 1
    } else if (c === '*') {
      let n = 1
      while (s[i + n] === '*') n++
      // a marker opens before a non-space and closes after one
      const opening = s[i + n] !== undefined && s[i + n] !== ' '
      const closing = i > 0 && s[i - 1] !== ' '
      if (!opening && !closing) {
        buf += s.slice(i, i + n)
        i += n
        continue
      }
      flush()
      if (n === 3) {
        bold = !bold
        ital = !ital
      } else if (n === 2) bold = !bold
      else if (n === 1) ital = !ital
      else throw new Error(`${where}: ${n} asterisks in "${s}"`)
      i += n
    } else {
      buf += c
      i++
    }
  }
  flush()
  if (bold || ital) throw new Error(`${where}: unbalanced markup in "${s}"`)
  return out
}

function parseFile(file, subject, state) {
  const lines = readFileSync(file, 'utf8').split('\n')
  const where = (i) => `${subject}/${file.split('/').pop()}:${i + 1}`
  let topic = null
  let section = null
  let list = null // { stack: [{indent, node}] }
  let table = null
  const block = (b) => {
    list = null
    table = null
    if (!topic) throw new Error(`content before the first topic`)
    if (!section) {
      section = { h: '', b: [] }
      topic.s.push(section)
    }
    section.b.push(b)
  }
  lines.forEach((raw, i) => {
    const line = raw.replace(/\s+$/, '')
    try {
      if (!line.trim()) {
        list = null
        table = null
        return
      }
      let m
      if ((m = line.match(/^# (.+)$/))) {
        state.group = { title: m[1].trim(), topics: [] }
        state.groups.push(state.group)
        topic = null
      } else if ((m = line.match(/^## ([a-z0-9-]+) \| ([^|]+?)(?: \| (E))?$/))) {
        if (!state.group) throw new Error('topic before the first group')
        if (state.ids.has(m[1])) throw new Error(`duplicate topic id ${m[1]}`)
        state.ids.add(m[1])
        topic = { id: m[1], title: m[2].trim(), sum: '', s: [], re: [], tracks: [] }
        if (m[3]) topic.e = 1
        state.group.topics.push(topic)
        section = null
        list = table = null
      } else if (!topic) {
        throw new Error(`unexpected line outside a topic: ${line}`)
      } else if ((m = line.match(/^= (.+)$/))) {
        topic.sum = m[1].trim()
      } else if ((m = line.match(/^~track ([a-z]+)$/))) {
        topic.tracks.push(m[1])
      } else if ((m = line.match(/^~ (.+)$/))) {
        topic.re.push(new RegExp(m[1], 'i'))
      } else if ((m = line.match(/^### ([^|]+?)(?: \| (E))?$/))) {
        section = { h: m[1].trim(), b: [] }
        if (m[2]) section.e = 1
        topic.s.push(section)
        list = table = null
      } else if ((m = line.match(/^( *)(- |\d+\. )(.+)$/))) {
        const indent = m[1].length
        const kind = m[2] === '- ' ? 'ul' : 'ol'
        const item = { r: runs(m[3], where(i)) }
        if (!list || (indent === 0 && list.stack[0].node.t !== kind)) {
          const node = { t: kind, i: [] }
          block(node)
          list = { stack: [{ indent: 0, node }] }
        }
        while (list.stack.length > 1 && list.stack[list.stack.length - 1].indent > indent) list.stack.pop()
        let top = list.stack[list.stack.length - 1]
        if (indent > top.indent) {
          const parent = top.node.i[top.node.i.length - 1]
          if (!parent) throw new Error('nested item without a parent')
          const node = { t: kind, i: [] }
          parent.c = node
          list.stack.push({ indent, node })
          top = list.stack[list.stack.length - 1]
        }
        top.node.i.push(item)
      } else if (line.startsWith('|')) {
        const cells = line
          .replace(/^\|/, '')
          .replace(/(?<!\\)\|$/, '')
          .split(/(?<!\\)\|/)
          .map((c) => runs(c.trim().replace(/\\\|/g, '|'), where(i)))
        if (cells.every((c) => c.length === 1 && typeof c[0] === 'string' && /^:?-+:?$/.test(c[0]))) return
        if (!table) {
          const node = { t: 'tb', rows: [] }
          block(node)
          table = node
        }
        if (table.rows.length && table.rows[0].length !== cells.length)
          throw new Error(`table row has ${cells.length} cells, header has ${table.rows[0].length}`)
        table.rows.push(cells)
      } else if ((m = line.match(/^> (.+)$/))) {
        block({ t: 'note', r: runs(m[1], where(i)) })
      } else if ((m = line.match(/^! (.+)$/))) {
        block({ t: 'warn', r: runs(m[1], where(i)) })
      } else if ((m = line.match(/^\? (.+?) :: (.+)$/))) {
        block({ t: 'qa', q: runs(m[1], where(i)), a: runs(m[2], where(i)) })
      } else if (/^[#?=~>!]/.test(line)) {
        throw new Error(`malformed line: ${line}`)
      } else {
        block({ t: 'p', r: runs(line.trim(), where(i)) })
      }
    } catch (e) {
      throw new Error(`${where(i)}: ${e.message}`)
    }
  })
}

const plainBlocks = (blocks) =>
  blocks
    .flatMap((b) => b.r.map((r) => (typeof r === 'string' ? r : r[0])))
    .join(' ')
    .replace(/\s+/g, ' ')

/** catalog rows of one subject, both levels: id -> { level, track, ctx } */
function catalogRows(subject) {
  const rows = new Map()
  for (const level of ['kozep', 'emelt']) {
    const f = join(dataDir, 'catalog', `${subject}-${level}.json`)
    if (!existsSync(f)) continue
    for (const r of JSON.parse(readFileSync(f, 'utf8')).tasks) {
      if (r[5] & 2) continue // reading card
      rows.set(r[0], { level, track: r[1], ctx: r[6] || null, topic: r[7] || '' })
    }
  }
  return rows
}

function examTexts(subject) {
  const texts = new Map()
  for (const f of readdirSync(join(dataDir, 'exams'))) {
    if (!f.startsWith(subject + '-')) continue
    const exam = JSON.parse(readFileSync(join(dataDir, 'exams', f), 'utf8'))
    for (const t of exam.items) texts.set(t.id, plainBlocks(t.blocks))
  }
  return texts
}

mkdirSync(outDir, { recursive: true })
const index = []
for (const subject of readdirSync(srcDir).sort()) {
  const dir = join(srcDir, subject)
  const state = { groups: [], group: null, ids: new Set() }
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) parseFile(join(dir, f), subject, state)

  const rows = catalogRows(subject)
  const texts = examTexts(subject)
  let linked = 0
  const used = new Set()
  for (const g of state.groups)
    for (const t of g.topics) {
      if (!t.sum) throw new Error(`${subject}/${t.id}: missing summary (= line)`)
      if (!t.s.length) throw new Error(`${subject}/${t.id}: no content`)
      const k = []
      const e = []
      for (const [id, row] of rows) {
        // history papers quote long sources: only the task's own topic line and opening count
        const full = texts.get(id) ?? ''
        // English: only the task's opening sentence names the theme ("Read this article about …")
        const text =
          subject === 'tort'
            ? (full.match(/A feladat (.{4,140}?) (kapcsolatos|kapcsolódik|vonatkozik|foglalkozik)/)?.[1] ?? row.topic)
            : subject === 'angol'
              ? full.slice(0, 200).split(/(?<=[.!?])\s/)[0]
              : subject === 'magyar'
                ? full.slice(0, 300) // the question, not the quoted passage or poem
                : full
        const hit = t.tracks.includes(row.track) || (t.re.length && t.re.some((re) => re.test(text)))
        if (!hit) continue
        // newest first
        ;(row.level === 'kozep' ? k : e).push(row.ctx ? `${id}@${row.ctx}` : id)
        used.add(id)
      }
      const order = (a, b) => (a < b ? 1 : -1)
      t.k = k.sort(order)
      t.x = e.sort(order)
      linked += k.length + e.length
      delete t.re
      delete t.tracks
    }
  const json = JSON.stringify({ subject, groups: state.groups })
  writeFileSync(join(outDir, `${subject}.json`), json)
  const n = state.groups.reduce((a, g) => a + g.topics.length, 0)
  index.push({ subject, topics: n })
  console.log(
    `learn ${subject}: ${state.groups.length} groups, ${n} topics, ${linked} task links, ` +
      `${used.size}/${rows.size} tasks covered, ${(json.length / 1024).toFixed(1)} KB`,
  )
}
