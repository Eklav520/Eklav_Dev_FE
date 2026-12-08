import { useEffect, useRef, useState } from 'react'
import { useAuthContext } from '@/context/useAuthContext'

/**
 * Company logo by name, e.g. <CompanyLogo name="Goldman Sachs" className="cw-av" />.
 * Logos live in our DB + S3 (backend /api/company-logos). All stored logos are fetched once per visit;
 * a company the DB doesn't know yet is looked up by the backend the first time it scrolls into view
 * (AI finds the domain, the icon is saved to S3), so every later visit gets it straight from the DB.
 * Until then — or if the company has no usable logo — the initials are shown.
 */

/** Same rule as the backend (utils/companyLogos.js normaliseCompanyKey): "Oyo Rooms" = "OYO", "Facebook" = "Meta". */
export const companyKey = (name: string) =>
  String(name || '')
    .toLowerCase()
    .replace(/\b(labs?|rooms|cabs|technologies|technology|software|solutions|india|corporation|corp|inc|ltd|limited|services|systems)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/^facebook$/, 'meta')
    .slice(0, 60)

const initialsOf = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()

// ── shared store (one per page load) ────────────────────────────────────────────
const logos = new Map<string, string | null>()      // key → url, or null = no logo
const listeners = new Set<() => void>()
const queue = new Map<string, string>()              // key → name, waiting to be looked up
const asked = new Set<string>()                      // keys already sent to /resolve
let listPromise: Promise<void> | null = null
let flushTimer: ReturnType<typeof setTimeout> | null = null
let flushing = false

const notify = () => listeners.forEach(fn => fn())
const api = () => import.meta.env.VITE_API_BASE_URL

function loadList(token: string) {
  if (!listPromise) {
    listPromise = fetch(`${api()}/api/company-logos`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : { logos: {} }))
      .then(j => { Object.entries(j.logos || {}).forEach(([k, u]) => logos.set(k, u as string)); notify() })
      .catch(() => { listPromise = null })
  }
  return listPromise
}

async function flush(token: string) {
  if (flushing) return
  flushing = true
  try {
    while (queue.size) {
      const batch = [...queue].slice(0, 25)
      batch.forEach(([k]) => { queue.delete(k); asked.add(k) })
      const res = await fetch(`${api()}/api/company-logos/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ names: batch.map(([, n]) => n) }),
      }).catch(() => null)
      if (res?.status === 429) {                       // busy: put them back and try again in a minute
        batch.forEach(([k, n]) => { asked.delete(k); queue.set(k, n) })
        flushTimer = setTimeout(() => { flushTimer = null; flush(token) }, 60_000)
        return
      }
      const j = res?.ok ? await res.json() : { logos: {} }
      batch.forEach(([k]) => logos.set(k, (j.logos || {})[k] ?? null))
      notify()
    }
  } finally {
    flushing = false
  }
}

function request(key: string, name: string, token: string) {
  if (logos.has(key) || asked.has(key) || queue.has(key)) return
  queue.set(key, name)
  if (!flushTimer) flushTimer = setTimeout(() => { flushTimer = null; flush(token) }, 250)
}

/** Styles for the logo box, added to the page once. */
function ensureCss() {
  if (typeof document === 'undefined' || document.getElementById('co-logo-css')) return
  const el = document.createElement('style')
  el.id = 'co-logo-css'
  el.textContent = `
    .co-logo.has-logo { background: #fff !important; box-shadow: inset 0 0 0 1px #e2e8f0 !important; padding: 3px; overflow: hidden; }
    .co-logo img { width: 100%; height: 100%; object-fit: contain; display: block; border-radius: inherit; }`
  document.head.appendChild(el)
}

// ── component ──────────────────────────────────────────────────────────────────
type Props = { name: string; className?: string; title?: string }

const CompanyLogo = ({ name, className = '', title }: Props) => {
  const { user } = useAuthContext()
  const token = user?.token
  const key = companyKey(name)
  const ref = useRef<HTMLSpanElement>(null)
  const [, rerender] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    ensureCss()
    const fn = () => rerender(x => x + 1)
    listeners.add(fn)
    return () => { listeners.delete(fn) }
  }, [])

  useEffect(() => { setFailed(false) }, [key])

  // Only companies that are on screen are looked up
  useEffect(() => {
    if (!token || !key || !ref.current) return
    const el = ref.current
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return
      io.disconnect()
      loadList(token).then(() => request(key, name, token))
    }, { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [token, key, name])

  const url = logos.get(key)
  const show = !!url && !failed
  return (
    <span ref={ref} className={`co-logo ${className}${show ? ' has-logo' : ''}`} title={title ?? name}>
      {show ? <img src={url!} alt={`${name} logo`} loading="lazy" onError={() => setFailed(true)} /> : initialsOf(name)}
    </span>
  )
}

export default CompanyLogo
