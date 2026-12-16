/* Student → Startup Showcase: startups launched by Eklav students, open to every student.
   Gallery (search + domain filter) and a detail page with the demo video.
   Only the public summary is shown — no AI scores, reviewer feedback, check-ins, contacts or private documents. */
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight, Building2, CalendarDays, Check, Crown, ExternalLink, Lightbulb, Loader2, Megaphone, PlayCircle, Rocket, Search, Share2, Sparkles, Trophy, Users, X,
} from 'lucide-react'
import {
  type IdeaDoc, type ShowcaseCard, type ShowcaseDetail, fmtDate, initials, previewOf, useStartupApi, youtubeThumb,
} from '@/app/startup/startupShared'
import { BASE, DomainTile, Page, PageHead } from './common'

export const SHOWCASE = `${BASE}/showcase`

/* ── one startup row (list like the Courses page): thumbnail · story · stats · actions ── */
const ShowcaseRow = ({ s, onOpen, onDemo }: { s: ShowcaseCard; onOpen: () => void; onDemo: () => void }) => {
  const thumb = youtubeThumb(s.demoLink)
  return (
    <article className="ssc-sc-row">
      <button type="button" className={`ssc-sc-thumb${thumb ? ' has-img' : ''}`} onClick={s.hasDemo ? onDemo : onOpen} aria-label={s.hasDemo ? `Watch the ${s.title} demo` : `Open ${s.title}`}>
        {thumb ? <img src={thumb} alt="" loading="lazy" referrerPolicy="no-referrer" /> : (
          <span className="ssc-sc-art"><DomainTile domain={s.domain} small /><b>{s.title.split(/\s[–—-]\s/)[0]}</b></span>
        )}
        {s.hasDemo && <span className="ssc-sc-playbtn"><PlayCircle size={30} /></span>}
      </button>
      <div className="ssc-sc-info">
        <h4><button type="button" onClick={onOpen}>{s.title}</button></h4>
        {s.tagline && <p>{s.tagline}</p>}
        <div className="ssc-sc-tags">
          <span className="ssc-sc-tag is-green"><Rocket size={11} /> Launched</span>
          {s.domain && <span className="ssc-sc-tag is-orange">{s.domain}</span>}
          {s.instituteName && <span className="ssc-sc-tag" title={s.instituteName}><Building2 size={11} /> {s.instituteName}</span>}
          {s.mine && <span className="ssc-sc-tag is-purple">Your team</span>}
        </div>
      </div>
      <div className="ssc-sc-stats">
        <div><b><Users size={15} /> {s.teamSize}</b><small>{s.teamName || 'Team members'}</small></div>
        <div><b><CalendarDays size={15} /> {fmtDate(s.launchedAt)}</b><small>Launched</small></div>
      </div>
      <div className="ssc-sc-acts">
        {s.hasDemo
          ? <button type="button" className="sc-btn ssc-sc-outline" onClick={onDemo}><PlayCircle size={15} /> Watch Demo</button>
          : s.liveUrl ? <a className="sc-btn ssc-sc-outline" href={s.liveUrl} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} /> Live App</a> : null}
        <button type="button" className="sc-btn is-orange" onClick={onOpen}>View Details <ArrowRight size={15} /></button>
      </div>
    </article>
  )
}

/* ── gallery page ── */
export const ShowcaseGallery = () => {
  const { api } = useStartupApi()
  const navigate = useNavigate()
  const [rows, setRows] = useState<ShowcaseCard[] | null>(null)
  const [domains, setDomains] = useState<string[]>([])
  const [domain, setDomain] = useState('')
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => { const t = setTimeout(() => setTerm(q.trim()), 300); return () => clearTimeout(t) }, [q])
  useEffect(() => {
    setRows(null)
    const p = new URLSearchParams({ limit: '100' })
    if (term) p.set('q', term)
    if (domain) p.set('domain', domain)
    api<{ data: ShowcaseCard[]; domains: string[] }>(`/showcase?${p}`)
      .then((j) => { setRows(j.data); setDomains(j.domains || []) })
      .catch((e) => { setErr(e.message); setRows([]) })
  }, [api, term, domain])

  return (
    <Page>
      <PageHead icon={<Trophy size={22} />} title="Startup Showcase" subtitle="Startups launched by Eklav students — watch the demos and get inspired"
        right={(
          <div className="ssc-in-icon ssc-sc-search">
            <Search size={15} />
            <input className="ssc-in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search startups, teams, colleges…" aria-label="Search startups" />
          </div>
        )} />
      {domains.length > 1 && (
        <div className="ssc-sc-chips" role="tablist" aria-label="Filter by domain">
          {['', ...domains].map((d) => (
            <button key={d || 'all'} type="button" role="tab" aria-selected={domain === d} className={domain === d ? 'is-on' : ''} onClick={() => setDomain(d)}>{d || 'All'}</button>
          ))}
        </div>
      )}
      {err && <div className="ssc-err">{err}</div>}
      {!rows ? <div className="ssc-loading"><Loader2 size={30} className="sc-spin" /></div>
        : rows.length ? (
          <div className="ssc-sc-list">
            {rows.map((s) => <ShowcaseRow key={s._id} s={s} onOpen={() => navigate(`${SHOWCASE}/${s._id}`)} onDemo={() => navigate(`${SHOWCASE}/${s._id}#demo`)} />)}
          </div>
        ) : (
          <div className="ssc-card ssc-empty-big">
            <Sparkles size={30} color="#7c3aed" />
            <h4>{term || domain ? 'No startups match' : 'No launched startups yet'}</h4>
            <p>{term || domain ? 'Try another search or domain.' : 'When a team finishes incubation and launches, their startup appears here for every student to see.'}</p>
            {!term && !domain && <button type="button" className="sc-btn is-primary" onClick={() => navigate(`${BASE}/submit`)}><Lightbulb size={15} /> Submit your idea</button>}
          </div>
        )}
    </Page>
  )
}

/* ── detail page: three columns like the course page — summary · tabs · at a glance ── */
const Section = ({ title, text }: { title: string; text: string }) =>
  text ? <div className="ssc-sd-sec"><h5>{title}</h5><p>{text}</p></div> : null
type Tab = 'overview' | 'demo' | 'team'

export const ShowcaseDetailView = () => {
  const { id = '' } = useParams()
  const { api } = useStartupApi()
  const navigate = useNavigate()
  const [s, setS] = useState<ShowcaseDetail | null>(null)
  const [err, setErr] = useState('')
  const [tab, setTab] = useState<Tab>(window.location.hash === '#demo' ? 'demo' : 'overview')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    setS(null); setErr('')
    api<{ data: ShowcaseDetail }>(`/showcase/${id}`).then((j) => setS(j.data)).catch((e) => setErr(e.message))
  }, [api, id])
  useEffect(() => {   // Esc closes the page, like the course page's ×
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.fullscreenElement) navigate(SHOWCASE) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [navigate])

  if (err) return <Page><PageHead back={SHOWCASE} title="Startup Showcase" /><div className="ssc-err">{err}</div></Page>
  if (!s) return <Page><div className="ssc-loading"><Loader2 size={30} className="sc-spin" /></div></Page>

  const doc = s.demo ? ({ _id: 'demo', kind: 'demo_video', name: s.demo.name, size: 0, type: s.demo.type, uploadedAt: s.launchedAt, url: s.demo.url, isLink: s.demo.isLink } as IdeaDoc) : null
  const pv = doc ? previewOf(doc) : null
  const thumb = youtubeThumb(s.demoLink)
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href.split('#')[0]); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* clipboard blocked */ }
  }
  const go = (path: string) => (e: MouseEvent) => { e.preventDefault(); navigate(path) }
  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'demo', label: 'Demo Video' },
    { key: 'team', label: `Team (${s.team.length})` },
  ]
  const facts: [string, ReactNode][] = [
    ['Domain', s.domain || '—'],
    ['Team', s.teamName || `${s.teamSize} members`],
    ['Team size', `${s.teamSize} member${s.teamSize === 1 ? '' : 's'}`],
    ['College', s.instituteName || '—'],
    ['Launched', fmtDate(s.launchedAt)],
    ['Live app', s.liveUrl ? 'Yes' : 'Not shared'],
  ]

  return (
    <Page>
      <div className="ssc-sd">
        {/* left: the startup at a glance */}
        <aside className="ssc-sd-left">
          <nav className="ssc-sd-crumb" aria-label="Breadcrumb">
            <a href={SHOWCASE} onClick={go(SHOWCASE)}>Startup Showcase</a><span>›</span>
            {s.domain && <><span>{s.domain}</span><span>›</span></>}
            <b>{s.title}</b>
          </nav>
          <button type="button" className={`ssc-sd-media${thumb ? ' has-img' : ''}`} onClick={() => setTab('demo')} aria-label="Watch the demo">
            {thumb ? <img src={thumb} alt="" referrerPolicy="no-referrer" /> : <span className="ssc-sc-art"><DomainTile domain={s.domain} /><b>{s.title.split(/\s[–—-]\s/)[0]}</b></span>}
            <span className="ssc-sd-badge"><Rocket size={11} /> Launched</span>
            {s.demo && <span className="ssc-sd-play"><PlayCircle size={34} /></span>}
          </button>
          <h2>{s.title}</h2>
          {s.tagline && <p className="ssc-sd-tag">{s.tagline}</p>}
          <div className="ssc-sd-meta">
            <span><Users size={14} /> {s.teamName || 'Team'} · {s.teamSize} member{s.teamSize === 1 ? '' : 's'}</span>
            {s.instituteName && <span><Building2 size={14} /> {s.instituteName}</span>}
            <span><CalendarDays size={14} /> Launched {fmtDate(s.launchedAt)}</span>
          </div>
          <div className="ssc-sc-tags">
            {s.domain && <span className="ssc-sc-tag is-orange">{s.domain}</span>}
            <span className="ssc-sc-tag is-green"><Rocket size={11} /> Launched</span>
            {s.mine && <span className="ssc-sc-tag is-purple">Your team</span>}
          </div>
          {s.liveUrl
            ? <a className="sc-btn is-orange ssc-sd-cta" href={s.liveUrl} target="_blank" rel="noreferrer noopener">Visit Live App <ExternalLink size={16} /></a>
            : s.demo && <button type="button" className="sc-btn is-orange ssc-sd-cta" onClick={() => setTab('demo')}><PlayCircle size={17} /> Watch Demo</button>}
          <div className="ssc-sd-row">
            {s.liveUrl && s.demo && <button type="button" className="sc-btn ssc-sd-ghost" onClick={() => setTab('demo')}><PlayCircle size={15} /> Watch Demo</button>}
            <button type="button" className="sc-btn ssc-sd-ghost" onClick={share}><Share2 size={14} /> {copied ? 'Link copied' : 'Share'}</button>
          </div>
          {s.launchNote && (
            <div className="ssc-sd-note">
              <div><Megaphone size={15} /> From the Eklav team</div>
              <p>{s.launchNote}</p>
            </div>
          )}
        </aside>

        {/* middle: tabs */}
        <main className="ssc-sd-main">
          <div className="ssc-sd-tabs" role="tablist">
            {tabs.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'is-on' : ''} onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </div>
          <div className="ssc-sd-body">
            {tab === 'overview' && (
              <>
                <h3>About this startup</h3>
                <div className="ssc-sd-card">
                  {s.tagline && <p className="ssc-sd-lead"><b>{s.title}:</b> {s.tagline}</p>}
                  <Section title="The problem" text={s.problem} />
                  <Section title="The solution" text={s.solution} />
                  <Section title="Who it’s for" text={s.targetUsers} />
                  <Section title="What makes it different" text={s.uniqueness} />
                  {s.impacts.length > 0 && (
                    <div className="ssc-sd-sec"><h5>Impact</h5><ul>{s.impacts.map((x) => <li key={x}>{x}</li>)}</ul></div>
                  )}
                </div>
              </>
            )}
            {tab === 'demo' && (
              <>
                <h3>Demo video</h3>
                <div className="ssc-sd-card ssc-sd-video">
                  {pv?.kind === 'video' ? <video src={pv.src} controls autoPlay playsInline preload="metadata" />
                    : pv?.kind === 'embed' ? <iframe src={pv.src} title={`${s.title} demo`} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
                      : s.demo ? <a className="ssc-sc-novid" href={s.demo.url} target="_blank" rel="noreferrer noopener"><PlayCircle size={34} /> Watch the demo</a>
                        : <div className="ssc-sc-novid is-none"><PlayCircle size={30} /> The team hasn’t shared a demo video yet.</div>}
                  {s.demo && <a className="ssc-sd-open" href={s.demo.url} target="_blank" rel="noreferrer noopener">Open in new tab <ExternalLink size={12} /></a>}
                </div>
              </>
            )}
            {tab === 'team' && (
              <>
                <h3>Meet the team</h3>
                <div className="ssc-sd-team">
                  {s.team.map((m) => (
                    <div key={m.name} className={`ssc-sd-member${m.isLead ? ' is-lead' : ''}`}>
                      <span className="ssc-sd-av">{initials(m.name)}{m.isLead && <i title="Team lead"><Crown size={11} /></i>}</span>
                      <b>{m.name}</b>
                      <small>{m.role || (m.isLead ? 'Team lead' : 'Member')}{s.teamName ? `, ${s.teamName}` : ''}</small>
                      <div className="ssc-sd-chips">
                        {m.isLead && !/lead/i.test(m.role) && <span className="is-amber">Team lead</span>}
                        {s.domain && <span className="is-green">{s.domain}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="ssc-sd-trust">
            <div><span className="t-green"><Rocket size={18} /></span><b>Launched startup</b><small>Graduated from Eklav incubation</small></div>
            <div><span className="t-purple"><Trophy size={18} /></span><b>Built by students</b><small>{s.instituteName || 'Eklav colleges'}</small></div>
            <div><span className="t-orange"><Lightbulb size={18} /></span><b>Have an idea too?</b><a href={`${BASE}/submit`} onClick={go(`${BASE}/submit`)}>Submit your idea <ArrowRight size={12} /></a></div>
          </div>
        </main>

        {/* right: at a glance */}
        <aside className="ssc-sd-right">
          <div className="ssc-sd-rtop">
            <button type="button" className="ssc-sd-x" onClick={() => navigate(SHOWCASE)} aria-label="Close" title="Close"><X size={18} /></button>
          </div>
          <div className="ssc-sd-grp">
            <h4>At a glance</h4>
            <dl className="ssc-sd-facts">
              {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </div>
          {s.techStack.length > 0 && (
            <div className="ssc-sd-grp">
              <h4>Built with</h4>
              <ul className="ssc-sd-checks">{s.techStack.map((t) => <li key={t}><Check size={15} /> {t}</li>)}</ul>
            </div>
          )}
        </aside>
      </div>
    </Page>
  )
}
