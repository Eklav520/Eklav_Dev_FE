/* Student → Startup Centre → "How it works": an illustrated 8-step walkthrough of the whole journey,
   opened from the home banner. The numbers in the pictures are examples, not the student's data. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Modal } from 'react-bootstrap'
import heroImg from '@/assets/images/startup/startup-hero.webp'
import { useStartupApi } from '@/app/startup/startupShared'
import {
  ArrowRight, Bot, CalendarDays, Check, ChevronLeft, ChevronRight, FileText, Flag, Hammer, Lightbulb,
  ListOrdered, MessageSquare, MousePointer2, PlayCircle, Play, Rocket, Sparkles, Star, Trophy, Upload, UserCheck, Users, X,
} from 'lucide-react'

/* The explainer video for the "Watch video" tab is uploaded by Eklav admin (Startup Centre → Resources →
   "How it works" video): an MP4 / WebM / MOV file or a YouTube link. With none set, only the steps show. */
const youtubeId = (url: string) => {
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^www\.|^m\./, '')
    if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0]
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') return u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] || ''
  } catch { /* not a URL */ }
  return ''
}

type Step = {
  key: string
  label: string
  title: string
  who: string
  icon: typeof Lightbulb
  text: string
  points: string[]
  art: () => ReactNode
}

/* ── animated illustrations: CSS mock-ups of each screen that play in sequence when a step opens.
   `d(n)` sets the stagger slot (--d) used by the .hw-a / .hw-* keyframes in studentStartup.css ── */
const d = (n: number) => ({ ['--d' as string]: n })
const Bar = ({ w, tone = 'p', at = 0 }: { w: number; tone?: 'p' | 'o' | 'g'; at?: number }) => (
  <i className={`hw-bar t-${tone}`}><b style={{ width: `${w}%`, ...d(at) }} /></i>
)
const Cursor = ({ at = 'cta' }: { at?: 'cta' | 'reg' }) => <span className={`hw-cursor at-${at}`} aria-hidden><MousePointer2 size={18} fill="#111827" color="#fff" /></span>

/** Counts from 0 to `to` once, after `delay` ms (reduced-motion users see the final number) */
const CountUp = ({ to, delay = 0 }: { to: number; delay?: number }) => {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(reduce ? to : 0)
  useEffect(() => {
    if (reduce) return
    let raf = 0
    const t = setTimeout(() => {
      const start = performance.now()
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / 1100)
        setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, delay)
    return () => { clearTimeout(t); cancelAnimationFrame(raf) }
  }, [to, delay, reduce])
  return <>{n}</>
}

const ArtIdea = () => (
  <div className="hw-win">
    <div className="hw-pills">
      {['Idea Details', 'Problem & Solution', 'Business Model', 'Team & Submit'].map((t, i) => (
        <span key={t} className={`hw-a ${i < 3 ? 'is-done' : 'is-on'}`} style={d(i)}>{i < 3 ? <Check size={10} /> : 4} {t}</span>
      ))}
    </div>
    <div className="hw-form">
      <small className="hw-a" style={d(4)}>Team members</small>
      <div className="hw-team">
        {['AK', 'PN', 'RS'].map((x, i) => <span key={x} className="hw-a hw-pop" style={{ background: ['#8b5cf6', '#f59e0b', '#10b981'][i], ...d(5 + i) }}>{x}</span>)}
        <span className="is-add hw-a" style={d(8)}>+</span>
      </div>
      <small className="hw-a" style={d(9)}>Short description</small>
      <i className="hw-line hw-type" style={d(10)} /><i className="hw-line w70 hw-type" style={d(13)} />
    </div>
    <div className="hw-cta hw-press">Submit idea <ArrowRight size={12} /></div>
    <Cursor />
  </div>
)

const ArtAI = () => (
  <div className="hw-win hw-ai">
    <div className="hw-ring hw-ring-anim" style={{ ['--to' as string]: 84 }}>
      <b><CountUp to={84} delay={350} /></b><small>/100</small>
      <span className="hw-scan" aria-hidden />
    </div>
    <div className="hw-ai-r">
      <span className="hw-chip t-g hw-a hw-pop" style={d(12)}><Star size={10} /> High Potential</span>
      {[['Innovation', 90], ['Technical Feasibility', 85], ['Real-world Impact', 80], ['Business Potential', 75], ['Presentation', 90]].map(([t, v], i) => (
        <div key={t as string} className="hw-crit hw-a" style={d(i * 2)}><small>{t}</small><Bar w={v as number} at={i * 2 + 1} /></div>
      ))}
    </div>
    <span className="hw-spark s1" aria-hidden><Sparkles size={14} /></span>
    <span className="hw-spark s2" aria-hidden><Sparkles size={11} /></span>
  </div>
)

const ArtCollege = () => (
  <div className="hw-win">
    <div className="hw-board">
      {[['AI Evaluation', 1], ['Build MVP', 1], ['Mentor Review', 1]].map(([t, n], c) => (
        <div key={t as string} className="hw-col">
          <small>{t}</small>
          {c === 1 && <div className="hw-kcard is-new hw-move"><i className="hw-line" /><i className="hw-line w60" /></div>}
          {Array.from({ length: n as number }).map((_, k) => (
            <div key={k} className="hw-kcard"><i className="hw-line" /><i className="hw-line w60" /></div>
          ))}
        </div>
      ))}
    </div>
    <div className="hw-review hw-a" style={d(9)}>
      <MessageSquare size={13} /> <span>“Strong problem fit — validate pricing with 3 colleges.”</span>
      <em className="is-ok hw-a hw-pop" style={d(12)}><Check size={11} /> Approved</em>
    </div>
  </div>
)

const ArtMVP = () => (
  <div className="hw-win">
    {['Project Setup & Planning', 'UI / Prototype Design', 'Core Development (MVP)', 'Testing & Results', 'Final MVP & Demo'].map((t, i) => (
      <div key={t} className={`hw-check hw-a${i < 4 ? ' is-done' : ' is-on'}`} style={d(i * 2)}>
        <span className={i < 4 ? 'hw-tick' : 'hw-pulse'} style={d(i * 2 + 1)}>{i < 4 ? <Check size={11} /> : i + 1}</span><b>{t}</b>
        {i === 4 ? <em><Upload size={11} className="hw-bob" /> Demo video</em> : <em><FileText size={11} /> Uploaded</em>}
      </div>
    ))}
    <div className="hw-prog hw-a" style={d(9)}><Bar w={80} tone="g" at={10} /><small>80% complete</small></div>
  </div>
)

const ArtMentor = () => (
  <div className="hw-win">
    <div className="hw-mentor hw-a" style={d(0)}>
      <span className="hw-av hw-live">MR</span>
      <div><b>Industry mentor</b><small>Session completed</small></div>
    </div>
    <div className="hw-scores">
      {[['Problem & Need', 9], ['Solution & MVP', 8], ['Market & Business', 7], ['Team & Execution', 9], ['Scalability & Impact', 8], ['Pitch', 8]].map(([t, v], i) => (
        <div key={t as string} className="hw-a hw-pop" style={d(2 + i)}><small>{t}</small><b>{v}<span>/10</span></b></div>
      ))}
    </div>
    <div className="hw-verdict hw-a hw-pop hw-shine" style={d(10)}><Rocket size={13} /> Ready for incubation</div>
  </div>
)

const ArtIncubation = () => (
  <div className="hw-win">
    <div className="hw-weeks">
      {Array.from({ length: 12 }).map((_, i) => <i key={i} className={`hw-fill ${i < 7 ? 'is-done' : i === 7 ? 'is-on' : ''}`} style={d(i)} />)}
    </div>
    <small className="hw-muted hw-a" style={d(8)}>Week 8 of 12</small>
    {[['Talk to 30 target customers', true], ['Run a pilot with the first customer', true], ['Reach 50 active users', false]].map(([t, done], i) => (
      <div key={t as string} className={`hw-goal hw-a${done ? ' is-done' : ''}`} style={d(9 + i * 2)}>
        <span>{done ? <Check size={11} /> : <Flag size={11} />}</span><b>{t}</b>
        <em className={done ? 'hw-a hw-pop' : 'is-need hw-blink'} style={d(10 + i * 2)}>{done ? <><FileText size={10} /> Proof attached</> : 'Attach proof'}</em>
      </div>
    ))}
  </div>
)

const ArtLaunch = () => (
  <div className="hw-win hw-launch">
    <span className="hw-rocket" aria-hidden><Rocket size={26} /></span>
    <div className="hw-thumb hw-a" style={d(2)}><span className="hw-ping"><Play size={16} fill="currentColor" /></span><em>Demo</em></div>
    <div className="hw-launch-r">
      <span className="hw-chip t-g hw-a hw-pop" style={d(4)}><Rocket size={10} /> Launched</span>
      <b className="hw-title hw-a" style={d(5)}>EcoBin — Smart Waste</b>
      <i className="hw-line hw-type" style={d(6)} /><i className="hw-line w70 hw-type" style={d(8)} />
      <div className="hw-btns hw-a" style={d(10)}><span className="is-o">Watch Demo</span><span>View Details</span></div>
    </div>
    {Array.from({ length: 10 }).map((_, i) => <i key={i} className="hw-confetti" style={{ ...d(i), left: `${8 + i * 9}%`, background: ['#ff7a00', '#8b5cf6', '#22c55e', '#f59e0b', '#ec4899'][i % 5] }} />)}
  </div>
)

const ArtEvents = () => (
  <div className="hw-win">
    {[['Campus Startup Pitch Day', 'Pitch Day', '20 Feb'], ['Innovation Hackathon', 'Hackathon', '08 Mar']].map(([t, k, dt], i) => (
      <div key={t} className="hw-event hw-a hw-slide" style={d(i * 3)}>
        <span className="hw-date"><CalendarDays size={13} /><b>{dt}</b></span>
        <div><b>{t}</b><small>{k} · Open for registration</small></div>
        <em className={i === 0 ? 'hw-press2' : ''}>{i === 0 ? <><span className="hw-reg-a">Register</span><span className="hw-reg-b"><Check size={11} /> Registered</span></> : 'Register'}</em>
      </div>
    ))}
    <Cursor at="reg" />
  </div>
)

const STEPS: Step[] = [
  {
    key: 'idea', label: 'Submit Idea', title: 'Submit your startup idea', who: 'You and your team', icon: Lightbulb, art: ArtIdea,
    text: 'Share your idea in a guided 4-step form. Save it as a draft whenever you like and submit when it is ready.',
    points: ['Idea Details → Problem & Solution → Business Model → Team & Submit', 'Add up to 5 team members with their roles', 'Place 6 or 12 startup ideas, depending on your plan'],
  },
  {
    key: 'ai', label: 'AI Evaluation', title: 'Eklav AI evaluates it in seconds', who: 'Eklav AI', icon: Bot, art: ArtAI,
    text: 'As soon as you submit, Eklav AI scores your idea out of 100 and explains how to make it stronger.',
    points: ['5 parameters × 20 marks: Innovation, Feasibility, Impact, Business Potential, Clarity', 'A verdict: High Potential, Good Potential, Feasible or Needs Improvement', 'Strengths, gaps and practical suggestions for each parameter'],
  },
  {
    key: 'industry', label: 'Industry Review', title: 'An industry expert reviews it', who: 'Industry experts', icon: UserCheck, art: ArtCollege,
    text: 'An industry expert reads your idea and the AI report, gives feedback and decides the next step.',
    points: ['Approved ideas move to Build MVP', '“Needs changes” sends it back to you — edit and resubmit', 'Practical feedback from someone who works in the industry'],
  },
  {
    key: 'mvp', label: 'Build MVP', title: 'Build your MVP step by step', who: 'You and your team', icon: Hammer, art: ArtMVP,
    text: 'Turn the idea into a working product by completing five build steps, each with its own files or links.',
    points: ['Project Setup & Planning, UI / Prototype Design, Core Development', 'Testing & Results, then the Final MVP with a demo video', 'Upload documents, code and videos, or share links (GitHub, Figma, YouTube)'],
  },
  {
    key: 'mentor', label: 'Mentor Review', title: 'An industry mentor reviews it', who: 'Eklav mentors', icon: Users, art: ArtMentor,
    text: 'A mentor meets your team, scores your MVP and pitch, and recommends what happens next.',
    points: ['Scored on 6 areas: Problem, Solution, Market, Team, Scalability, Pitch', 'Recommendation: Ready for incubation, Iterate and present again, or Not ready yet', 'Detailed written feedback for the team'],
  },
  {
    key: 'incubation', label: 'Incubation', title: '12 weeks of incubation', who: 'Eklav incubation team', icon: Rocket, art: ArtIncubation,
    text: 'Selected startups join a 12-week incubation with clear weekly goals and regular check-ins.',
    points: ['Goals such as customer interviews, a pilot, first users and company registration', 'Attach proof (a file or a link) before a goal can be marked done', 'Support like mentorship, cloud credits, legal help and investor connects'],
  },
  {
    key: 'launch', label: 'Launch', title: 'Launch and the Startup Showcase', who: 'Every Eklav student', icon: Trophy, art: ArtLaunch,
    text: 'When your startup graduates, it is marked Launched and featured in the Startup Showcase.',
    points: ['All Eklav students can watch your demo video', 'Your live app link, tech stack and team are shown', 'A public summary only — scores and feedback stay private'],
  },
  {
    key: 'events', label: 'Pitch & Events', title: 'Pitch days and programs, any time', who: 'Open to everyone', icon: CalendarDays, art: ArtEvents,
    text: 'Alongside your journey, register for pitch days, hackathons and startup programs from Pitch & Events.',
    points: ['Pitch to investors and judges', 'Join hackathons and bootcamps', 'The bell on the Startup Centre keeps you updated at every step'],
  },
]

const VIDEO_POINTS = [
  'Place 6 or 12 startup ideas, by your plan',
  'Eklav AI scores each idea in seconds',
  'Industry experts and mentors review your work',
  'Build an MVP, then join 12 weeks of incubation',
  'Launch in the Startup Showcase',
]

const HowItWorks = ({ show, onClose, onStart, canStart = true }: { show: boolean; onClose: () => void; onStart?: () => void; canStart?: boolean }) => {
  const [i, setI] = useState(0)
  const { api } = useStartupApi()
  const [video, setVideo] = useState<{ url: string; isLink: boolean } | null>(null)
  const [mode, setMode] = useState<'video' | 'steps'>('steps')
  const s = STEPS[i]
  const last = i === STEPS.length - 1
  const videoUrl = video?.url || ''
  const ytId = video?.isLink ? youtubeId(videoUrl) : ''
  const hasVideo = !!(video && (ytId || !video.isLink))
  const openStep = (k: number) => { setI(k); setMode('steps') }
  // which step the video is on: -1 before it starts, else the 8 steps spread evenly over its length
  const [vStep, setVStep] = useState(-1)
  const [vPos, setVPos] = useState(0) // position through the video in steps, e.g. 2.4 = 40% into step 3
  const ytRef = useRef<HTMLIFrameElement>(null)
  const track = (t: number, dur: number) => {
    if (!dur || !(t > 0)) return
    const pos = Math.min(STEPS.length - 0.001, (t / dur) * STEPS.length)
    setVPos(pos)
    setVStep(Math.floor(pos))
  }
  // YouTube reports its time over postMessage once we say we are listening
  useEffect(() => {
    if (!show || mode !== 'video' || !ytId) return
    let dur = 0
    const onMsg = (e: MessageEvent) => {
      if (!/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname)) return
      let d: { event?: string; info?: { currentTime?: number; duration?: number } } | null = null
      try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data } catch { return }
      if (d?.event !== 'infoDelivery' || !d.info) return
      if (d.info.duration) dur = d.info.duration
      if (typeof d.info.currentTime === 'number') track(d.info.currentTime, dur)
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [show, mode, ytId])
  const ytListen = () => ytRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'hw', channel: 'widget' }), '*')

  // each time it opens: start at step 1, and lead with the video when Eklav has uploaded one
  useEffect(() => {
    if (!show) return
    setI(0)
    setMode('steps')
    setVStep(-1)
    setVPos(0)
    let live = true
    api<{ data: { url: string; isLink: boolean } | null }>('/how-it-works-video')
      .then((j) => { if (!live) return; setVideo(j.data); if (j.data) setMode('video') })
      .catch(() => { if (live) setVideo(null) })
    return () => { live = false }
  }, [show, api])
  useEffect(() => {
    if (!show || mode !== 'steps') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((x) => Math.min(STEPS.length - 1, x + 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [show, mode])

  return (
    <Modal show={show} onHide={onClose} centered size="xl" dialogClassName="hw-dialog" backdropClassName="hw-backdrop" contentClassName="hw-content" aria-labelledby="hw-title">
      <div className="hw-head">
        <span className="hw-head-i"><Rocket size={20} /></span>
        <div>
          <h2 id="hw-title">How the Startup Centre works</h2>
          <p>From your first idea to a launched startup, in 8 steps.</p>
        </div>
        {hasVideo && (
          <div className="hw-mode" role="tablist" aria-label="How to learn">
            <button type="button" role="tab" aria-selected={mode === 'video'} className={mode === 'video' ? 'is-on' : ''} onClick={() => setMode('video')}><PlayCircle size={15} /> Watch video</button>
            <button type="button" role="tab" aria-selected={mode === 'steps'} className={mode === 'steps' ? 'is-on' : ''} onClick={() => setMode('steps')}><ListOrdered size={15} /> Step by step</button>
          </div>
        )}
        <button type="button" className="hw-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>

      {mode === 'video' && hasVideo ? (
        <>
          <ol className="hw-rail is-video" aria-label="Steps covered in this video">
            {STEPS.map((x, k) => (
              <li key={x.key} className={vStep < 0 ? '' : k < vStep ? 'is-done' : k === vStep ? 'is-on' : ''}
                // the line into step k fills while the video plays step k-1
                style={{ ...d(k), ['--fill' as string]: vStep < 0 ? 0 : Math.max(0, Math.min(1, vPos - (k - 1))) }}>
                <button type="button" onClick={() => openStep(k)} aria-label={`Read step ${k + 1}: ${x.label}`} title={`Read step ${k + 1}: ${x.label}`}>
                  <span><x.icon size={15} /></span>
                  <small>{x.label}</small>
                </button>
              </li>
            ))}
          </ol>
          <div className="hw-vbody">
            <div className="hw-player">
              {ytId
                ? <iframe ref={ytRef} onLoad={ytListen} src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`} title="How the Startup Centre works — video"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                : <video src={videoUrl} poster={heroImg} controls controlsList="nodownload" playsInline preload="metadata"
                    onContextMenu={(e) => e.preventDefault()}
                    onTimeUpdate={(e) => track(e.currentTarget.currentTime, e.currentTarget.duration)}>Your browser cannot play this video.</video>}
            </div>
            {vStep < 0 ? (
              <div className="hw-vinfo" key="intro">
                <small>About this video</small>
                <h3>Your idea, from first draft to launch</h3>
                <p>A short walkthrough of how the Startup Centre turns a student idea into a real startup.</p>
                <ul>
                  {VIDEO_POINTS.map((t, k) => <li key={t} style={d(k + 2)}><Check size={13} /><span>{t}</span></li>)}
                </ul>
                <span className="hw-vinfo-tip">Press play — this panel follows the video step by step.</span>
              </div>
            ) : (() => {
              const v = STEPS[vStep]
              return (
                <div className="hw-vinfo is-step" key={v.key}>
                  <small>Now playing · Step {vStep + 1} of {STEPS.length}</small>
                  <h3><span className="hw-vinfo-i"><v.icon size={16} /></span>{v.title}</h3>
                  <p>{v.text}</p>
                  <ul>
                    {v.points.map((t, k) => <li key={t} style={d(k + 2)}><Check size={13} /><span>{t}</span></li>)}
                  </ul>
                  <span className="hw-vinfo-who" style={d(6)}><Users size={13} /> {v.who}</span>
                </div>
              )
            })()}
          </div>
        </>
      ) : (<>
      <ol className="hw-rail">
        {STEPS.map((x, k) => (
          <li key={x.key} className={k < i ? 'is-done' : k === i ? 'is-on' : ''}>
            <button type="button" onClick={() => setI(k)} aria-current={k === i ? 'step' : undefined} aria-label={`Step ${k + 1}: ${x.label}`}>
              <span>{k < i ? <Check size={14} /> : <x.icon size={15} />}</span>
              <small>{x.label}</small>
            </button>
          </li>
        ))}
      </ol>

      <div className="hw-body" key={s.key}>
        <div className="hw-art">
          <i className="hw-orb o1" aria-hidden /><i className="hw-orb o2" aria-hidden />
          {s.art()}<span className="hw-eg">Illustration</span></div>
        <div className="hw-copy">
          <span className="hw-step">Step {String(i + 1).padStart(2, '0')} · {s.label}</span>
          <h3>{s.title}</h3>
          <p>{s.text}</p>
          <ul>{s.points.map((p) => <li key={p}><Check size={14} /> {p}</li>)}</ul>
          <div className="hw-who"><small>Who's involved</small><b><Users size={14} /> {s.who}</b></div>
        </div>
      </div>

      <div className="hw-foot">
        <div className="hw-progress">
          <span>{i + 1} of {STEPS.length}</span>
          <i aria-hidden><b style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} /></i>
        </div>
        <div className="hw-nav">
          <button type="button" className="sc-btn hw-back" onClick={() => setI(i - 1)} disabled={i === 0}><ChevronLeft size={16} /> Back</button>
          {!last && <button type="button" className="sc-btn hw-next" onClick={() => setI(i + 1)}>Next <ChevronRight size={16} /></button>}
          {last && (onStart && canStart
            ? <button type="button" className="sc-btn hw-next" onClick={() => { onClose(); onStart() }}>Submit Your Idea <ArrowRight size={16} /></button>
            : <button type="button" className="sc-btn hw-next" onClick={onClose}>Got it</button>)}
        </div>
      </div>
      </>)}
    </Modal>
  )
}

export default HowItWorks
