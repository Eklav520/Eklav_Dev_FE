/**
 * Builds the "Interview Experiences" data for the student Code Challenge page from
 * github.com/realabbas/big-companies-interview-questions (cloned next to Eklav_Dev_FE).
 * The repo only holds article titles + links (mostly GeeksforGeeks interview-experience posts).
 *
 *   node scripts/build-interview-experiences.cjs [path-to-cloned-repo]
 *
 * Output: public/interview-experiences.json
 *   [{ s: slug, n: name, tag?: url of the company's GeeksforGeeks tag page,
 *      a: [[title, url, kinds: string, year: number|0], ...] }]   in the README order (most-covered companies first)
 *   kinds is a comma list of: on-campus, off-campus, internship, experienced, fresher
 */
const fs = require('fs')
const path = require('path')

const SRC = path.resolve(process.argv[2] || path.join(__dirname, '../../../big-companies-interview-questions'))
const OUT = path.join(__dirname, '../public/interview-experiences.json')
if (!fs.existsSync(SRC)) { console.error('Repo not found:', SRC); process.exit(1) }

const LINK = /\[((?:[^\[\]]|\[[^\]]*\])+)\]\((https?:\/\/[^)\s]+)\)/g
const clean = t => t.replace(/\s+/g, ' ').replace(/\s+([,)])/g, '$1').trim()

// Display names (and GfG tag pages for companies without a file) from the README list
const names = {}; const tags = {}; const rank = {}
for (const m of fs.readFileSync(path.join(SRC, 'README.md'), 'utf8').matchAll(LINK)) {
  const name = clean(m[1].replace(/\[\d+\]\s*$/, ''))
  const file = m[2].match(/companies\/([^/]+)\//)
  const tag = m[2].match(/geeksforgeeks\.org\/tag\/([^/]+)/)
  if (file) { names[file[1]] = name; rank[file[1]] = Object.keys(rank).length }
  else if (tag) { tags[tag[1].toLowerCase()] = { name, url: m[2] }; rank[tag[1].toLowerCase()] = Object.keys(rank).length }
}
const titleCase = s => s.split(/[-_]/).map(w => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(' ')

const kindsOf = t => {
  const k = []
  if (/on[\s-]?campus/i.test(t)) k.push('on-campus')
  if (/off[\s-]?campus/i.test(t)) k.push('off-campus')
  if (/intern/i.test(t)) k.push('internship')
  if (/experienced|\d+(\.\d+)?\+?\s*(years?|yrs)|sde[\s-]?(2|ii|3|iii)\b|senior/i.test(t)) k.push('experienced')
  if (/fresher|freshers|new grad|graduate/i.test(t)) k.push('fresher')
  return k.join(',')
}

const out = []
const dir = path.join(SRC, 'companies')
for (const slug of fs.readdirSync(dir).sort()) {
  const file = path.join(dir, slug, `${slug}.md`)
  if (!fs.existsSync(file)) continue
  const seen = new Set()
  const a = []
  for (const m of fs.readFileSync(file, 'utf8').matchAll(LINK)) {
    const url = m[2].replace(/\/+$/, '/')
    if (seen.has(url)) continue
    seen.add(url)
    const title = clean(m[1])
    const year = Number((title.match(/\b(20[12]\d)\b/) || [])[1] || 0)
    a.push([title, url, kindsOf(title), year])
  }
  if (!a.length) continue
  const entry = { s: slug, n: names[slug] || titleCase(slug), a }
  if (tags[slug]) entry.tag = tags[slug].url
  out.push(entry)
}
// Companies the README only links to a GfG tag page (no file of their own)
for (const [slug, t] of Object.entries(tags)) {
  if (!out.some(c => c.s === slug)) out.push({ s: slug, n: t.name, tag: t.url, a: [] })
}
// README order = how many GfG posts each company has (Amazon 833, Microsoft 381, …)
const rk = c => rank[c.s] ?? (c.a.length ? 9000 : 9999)
out.sort((x, y) => rk(x) - rk(y) || x.n.localeCompare(y.n))
fs.writeFileSync(OUT, JSON.stringify(out))
console.log(`${out.length} companies, ${out.reduce((s, c) => s + c.a.length, 0)} articles → ${OUT}`)
