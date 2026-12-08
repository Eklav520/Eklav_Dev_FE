/**
 * Builds the "Company Wise" data for the student Code Challenge page from
 * github.com/snehasishroy/leetcode-companywise-interview-questions (cloned next to Eklav_Dev_FE).
 *
 *   node scripts/build-company-questions.cjs [path-to-cloned-repo]
 *
 * Output (public/company-questions/):
 *   index.json   [{ s: slug, n: name, t: total, e, m, h }]   companies, most questions first
 *   <slug>.json  { n: name, q: { [id]: [title, leetcodeSlug, "E"|"M"|"H", acceptance] },
 *                  p: { d30, m3, m6, old, all: [[id, frequency], ...] } }   frequency-sorted per period
 */
const fs = require('fs')
const path = require('path')

const SRC = path.resolve(process.argv[2] || path.join(__dirname, '../../../leetcode-companywise-interview-questions'))
const OUT = path.join(__dirname, '../public/company-questions')
const PERIODS = { d30: 'thirty-days.csv', m3: 'three-months.csv', m6: 'six-months.csv', old: 'more-than-six-months.csv', all: 'all.csv' }

// Display names that plain title-casing gets wrong
const NAMES = {
  'jpmorgan': 'JPMorgan', 'ibm': 'IBM', 'tcs': 'TCS', 'sap': 'SAP', 'amd': 'AMD', 'hcl': 'HCL', 'ebay': 'eBay', 'paypal': 'PayPal',
  'linkedin': 'LinkedIn', 'tiktok': 'TikTok', 'bytedance': 'ByteDance', 'doordash': 'DoorDash', 'deshaw': 'D. E. Shaw', 'de-shaw': 'D. E. Shaw',
  'phonepe': 'PhonePe', 'makemytrip': 'MakeMyTrip', 'servicenow': 'ServiceNow', 'mongodb': 'MongoDB', 'github': 'GitHub', 'gitlab': 'GitLab',
  'nvidia': 'NVIDIA', 'oyo': 'OYO', 'zs-associates': 'ZS Associates', 'ey': 'EY', 'pwc': 'PwC', 'kpmg': 'KPMG', 'jpmorgan-chase': 'JPMorgan Chase',
}
const nameOf = slug => NAMES[slug] || slug.split('-').map(w => (w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(' ')

/** One CSV line → fields (titles like "Pow(x, n)" are quoted). */
const splitCsv = line => {
  const out = []; let cur = ''; let q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++ } else if (c === '"') q = false; else cur += c }
    else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur)
  return out
}
const pct = s => Math.round(parseFloat(String(s).replace('%', '')) * 10) / 10 || 0

if (!fs.existsSync(SRC)) { console.error('Repo not found:', SRC); process.exit(1) }
fs.rmSync(OUT, { recursive: true, force: true })
fs.mkdirSync(OUT, { recursive: true })

const index = []
for (const slug of fs.readdirSync(SRC).sort()) {
  const dir = path.join(SRC, slug)
  if (!fs.statSync(dir).isDirectory() || slug.startsWith('.') || slug === 'src') continue
  const q = {}; const p = {}
  for (const [key, file] of Object.entries(PERIODS)) {
    const f = path.join(dir, file)
    if (!fs.existsSync(f)) { p[key] = []; continue }
    const rows = fs.readFileSync(f, 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map(splitCsv)
    const seen = new Set()
    p[key] = rows
      .filter(r => r.length >= 6 && /^\d+$/.test(r[0]) && !seen.has(r[0]) && seen.add(r[0]))
      .map(([id, url, title, diff, acc, freq]) => {
        q[id] = q[id] || [title, url.replace(/^https?:\/\/leetcode\.com\/problems\//, '').replace(/\/$/, ''), (diff || 'M')[0].toUpperCase(), pct(acc)]
        return [Number(id), pct(freq)]
      })
      .sort((a, b) => b[1] - a[1])
  }
  const ids = Object.keys(q)
  if (!ids.length) continue
  const cnt = d => ids.filter(id => q[id][2] === d).length
  fs.writeFileSync(path.join(OUT, `${slug}.json`), JSON.stringify({ n: nameOf(slug), q, p }))
  index.push({ s: slug, n: nameOf(slug), t: ids.length, e: cnt('E'), m: cnt('M'), h: cnt('H') })
}
index.sort((a, b) => b.t - a.t || a.n.localeCompare(b.n))
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index))
console.log(`${index.length} companies, ${index.reduce((s, c) => s + c.t, 0)} company-question pairs → ${OUT}`)
