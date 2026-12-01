import React, { useEffect, useInsertionEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  FaCalculator, FaCode, FaRobot, FaBookOpen, FaComments, FaUniversity, FaBriefcase, FaCheckCircle,
  FaArrowRight, FaBars, FaTimes, FaChartLine, FaMicrophone, FaLaptopCode, FaBrain, FaClipboardCheck,
} from 'react-icons/fa'
import SEO from '@/components/SEO'
import logo from '@/assets/images/logo_black.png'

// Eklav's public pages (no sign-in needed): About, Courses, Aptitude, Coding practice, AI mock
// interview, and a "page not found" for unknown URLs. Each has its own SEO title/description.
// The actual practice tools are inside the app — every call to action leads to sign up / sign in.

const NAV = [
  { to: '/about', label: 'About' },
  { to: '/courses', label: 'Courses' },
  { to: '/aptitude-preparation', label: 'Aptitude' },
  { to: '/coding-practice', label: 'Coding' },
  { to: '/ai-mock-interview', label: 'AI Interview' },
]

// ── Layout ─────────────────────────────────────────────────────────────────────
export function PublicSiteLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  useInsertionEffect(() => {
    let el = document.getElementById('ps-styles') as HTMLStyleElement | null
    if (!el) { el = document.createElement('style'); el.id = 'ps-styles'; document.head.appendChild(el) }
    if (el.textContent !== PS_CSS) el.textContent = PS_CSS
  }, [])
  // New page: start at the top, close the mobile menu
  useEffect(() => { window.scrollTo(0, 0); setMenuOpen(false) }, [pathname])

  return (
    <div className="ps">
      <header className="ps-header">
        <div className="ps-wrap ps-header-in">
          <Link to="/" className="ps-logo" aria-label="Eklav home"><img src={logo} alt="Eklav" /></Link>
          <nav className={'ps-nav' + (menuOpen ? ' open' : '')}>
            {NAV.map(n => <NavLink key={n.to} to={n.to} className={({ isActive }) => (isActive ? 'on' : '')}>{n.label}</NavLink>)}
            <span className="ps-nav-cta">
              <Link to="/auth/sign-in" className="ps-btn ghost">Sign in</Link>
              <Link to="/auth/sign-up" className="ps-btn primary">Get started</Link>
            </span>
          </nav>
          <button type="button" className="ps-burger" onClick={() => setMenuOpen(o => !o)} aria-label="Menu">{menuOpen ? <FaTimes /> : <FaBars />}</button>
        </div>
      </header>

      <main>{children}</main>

      <footer className="ps-footer">
        <div className="ps-wrap ps-footer-in">
          <div className="ps-footer-brand">
            <img src={logo} alt="Eklav" />
            <p>AI-powered learning and placement preparation for students, institutes and recruiters.</p>
          </div>
          <div className="ps-footer-cols">
            <div>
              <b>Prepare</b>
              <Link to="/aptitude-preparation">Aptitude</Link>
              <Link to="/coding-practice">Coding practice</Link>
              <Link to="/ai-mock-interview">AI mock interviews</Link>
              <Link to="/courses">Courses</Link>
            </div>
            <div>
              <b>Eklav</b>
              <Link to="/about">About</Link>
              <Link to="/post-job">Post a job</Link>
              <Link to="/privacy-policy">Privacy policy</Link>
            </div>
            <div>
              <b>Account</b>
              <Link to="/auth/sign-up">Create account</Link>
              <Link to="/auth/sign-in">Sign in</Link>
            </div>
          </div>
        </div>
        <div className="ps-wrap ps-copy">© {new Date().getFullYear()} Eklav. All rights reserved.</div>
      </footer>
    </div>
  )
}

// ── Building blocks ──────────────────────────────────────────────────────────
type Feature = { icon: React.ReactNode; title: string; text: string }

function Hero({ kicker, title, text, primary = 'Start preparing', icon }: { kicker: string; title: string; text: string; primary?: string; icon: React.ReactNode }) {
  return (
    <section className="ps-hero">
      <div className="ps-wrap ps-hero-in">
        <div>
          <span className="ps-kicker">{kicker}</span>
          <h1>{title}</h1>
          <p>{text}</p>
          <div className="ps-hero-cta">
            <Link to="/auth/sign-up" className="ps-btn primary lg">{primary} <FaArrowRight /></Link>
            <Link to="/auth/sign-in" className="ps-btn ghost lg">I have an account</Link>
          </div>
        </div>
        <div className="ps-hero-art" aria-hidden="true"><span>{icon}</span></div>
      </div>
    </section>
  )
}

function Features({ title, items }: { title: string; items: Feature[] }) {
  return (
    <section className="ps-section">
      <div className="ps-wrap">
        <h2>{title}</h2>
        <div className="ps-grid">
          {items.map(f => (
            <div key={f.title} className="ps-card">
              <span className="ps-card-ic">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Steps({ title, steps }: { title: string; steps: string[] }) {
  return (
    <section className="ps-section alt">
      <div className="ps-wrap">
        <h2>{title}</h2>
        <ol className="ps-steps">
          {steps.map((s, i) => <li key={i}><span>{i + 1}</span><p>{s}</p></li>)}
        </ol>
      </div>
    </section>
  )
}

function Cta({ title, text }: { title: string; text: string }) {
  return (
    <section className="ps-section">
      <div className="ps-wrap">
        <div className="ps-cta">
          <div><h2>{title}</h2><p>{text}</p></div>
          <Link to="/auth/sign-up" className="ps-btn white lg">Create your account <FaArrowRight /></Link>
        </div>
      </div>
    </section>
  )
}

// ── Pages ────────────────────────────────────────────────────────────────────
// The homepage ("/") for visitors who aren't signed in
export function HomePage() {
  const paths = [
    { to: '/aptitude-preparation', icon: <FaCalculator />, title: 'Aptitude preparation', text: 'Quantitative aptitude, logical reasoning and verbal ability in the timed format placement tests use.' },
    { to: '/coding-practice', icon: <FaLaptopCode />, title: 'Coding practice', text: 'Solve problems in C, Python, JavaScript or Java in the browser and run them against test cases.' },
    { to: '/ai-mock-interview', icon: <FaRobot />, title: 'AI mock interviews', text: 'Answer technical and HR questions aloud on camera and get feedback on every answer.' },
    { to: '/courses', icon: <FaBookOpen />, title: 'Courses', text: 'Structured courses to build the skills behind each part of your preparation.' },
  ]
  return (
    <>
      <SEO
        title="Eklav – AI-Powered Learning & Placement Preparation"
        description="Prepare for campus placements with Eklav. Practise aptitude, coding and English communication, and take AI-powered mock interviews with feedback."
        path="/"
      />
      <Hero
        kicker="AI-powered placement preparation"
        title="Get placement-ready with Eklav"
        text="Practise everything campus placements test — aptitude, coding, English communication and interviews — on one platform, with AI feedback that shows you exactly what to improve."
        primary="Get started"
        icon={<FaChartLine />}
      />
      <section className="ps-section">
        <div className="ps-wrap">
          <h2>Everything you need to prepare</h2>
          <div className="ps-grid">
            {paths.map(p => (
              <Link key={p.to} to={p.to} className="ps-card ps-card-link">
                <span className="ps-card-ic">{p.icon}</span>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
                <span className="ps-card-more">Learn more <FaArrowRight /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <Features
        title="For students, institutes and recruiters"
        items={[
          { icon: <FaBrain />, title: 'Students', text: 'Practise every placement round in one place and see your progress with AI feedback on each attempt.' },
          { icon: <FaUniversity />, title: 'Institutes', text: 'Run proctored assessments with aptitude, coding, English and interview rounds, and review every result.' },
          { icon: <FaBriefcase />, title: 'Recruiters', text: 'Post jobs and internships and reach students assessed on the skills you hire for.' },
        ]}
      />
      <Steps title="How it works" steps={['Create your Eklav account.', 'Pick what to practise — aptitude, coding, English or an interview.', 'Get instant feedback on what to improve.', 'Practise again and track your placement readiness.']} />
      <Cta title="Start preparing today" text="Create your account and take your first practice test or mock interview." />
    </>
  )
}

export function AboutPage() {
  return (
    <>
      <SEO
        title="About Eklav – Our Learning & Career Mission"
        description="Discover Eklav, an AI-powered learning and placement readiness platform helping students build skills, practise for assessments and prepare for careers."
        path="/about"
      />
      <Hero
        kicker="About Eklav"
        title="Helping every student become placement-ready"
        text="Eklav is an AI-powered learning and placement preparation platform. Students practise the skills placements test — aptitude, coding, communication and interviews — and get clear feedback on what to improve. Institutes run assessments and track readiness; recruiters find prepared talent."
        icon={<FaChartLine />}
      />
      <Features
        title="Built for students, institutes and recruiters"
        items={[
          { icon: <FaBrain />, title: 'For students', text: 'Practise aptitude, coding, English communication and interviews in one place, with AI feedback on every attempt.' },
          { icon: <FaUniversity />, title: 'For institutes', text: 'Run proctored final assessments with aptitude, coding, English and interview rounds, and review every student’s results.' },
          { icon: <FaBriefcase />, title: 'For recruiters', text: 'Post jobs and internships and reach students who have been assessed on the skills you hire for.' },
        ]}
      />
      <Features
        title="What you can do on Eklav"
        items={[
          { icon: <FaCalculator />, title: 'Aptitude practice', text: 'Quantitative aptitude, logical reasoning and verbal ability questions in the format placement tests use.' },
          { icon: <FaLaptopCode />, title: 'Coding practice', text: 'Write and run code in the browser in C, Python, JavaScript and Java, checked against test cases.' },
          { icon: <FaComments />, title: 'English communication', text: 'Listening, speaking, reading and writing practice, including read-aloud pronunciation feedback.' },
          { icon: <FaRobot />, title: 'AI mock interviews', text: 'Technical and HR interviews on camera, with questions from your resume and feedback on each answer.' },
          { icon: <FaBookOpen />, title: 'Courses', text: 'Structured video courses to build the skills behind each part of your preparation.' },
          { icon: <FaClipboardCheck />, title: 'Assessments', text: 'Timed, proctored assessments that mirror real placement drives, with detailed reports.' },
        ]}
      />
      <Cta title="Start preparing with Eklav" text="Create your account and begin with aptitude, coding, communication or a mock interview." />
    </>
  )
}

export function CoursesPage() {
  return (
    <>
      <SEO
        title="Online Courses for Students – Eklav"
        description="Explore technology courses, programming tutorials and practical learning resources on Eklav to build career-ready skills for placements."
        path="/courses"
      />
      <Hero
        kicker="Courses"
        title="Courses that build career-ready skills"
        text="Learn at your own pace with structured courses on programming and the skills placements look for — then put them to work in aptitude, coding and interview practice on the same platform."
        primary="Browse courses"
        icon={<FaBookOpen />}
      />
      <Features
        title="How Eklav courses help"
        items={[
          { icon: <FaBookOpen />, title: 'Structured modules', text: 'Courses are organised into modules and lessons, so you always know what to learn next.' },
          { icon: <FaLaptopCode />, title: 'Learn, then practise', text: 'Move straight from a lesson to coding challenges and aptitude questions on the same topic.' },
          { icon: <FaChartLine />, title: 'Track your progress', text: 'See what you have completed and pick up exactly where you left off.' },
        ]}
      />
      <Cta title="Find your next course" text="Sign up to explore the course catalogue and start learning." />
    </>
  )
}

export function AptitudePage() {
  return (
    <>
      <SEO
        title="Aptitude Preparation for Placements – Eklav"
        description="Practise quantitative aptitude, logical reasoning and placement exam questions with Eklav, with timed tests and answers you can learn from."
        path="/aptitude-preparation"
      />
      <Hero
        kicker="Aptitude preparation"
        title="Aptitude practice for campus placements"
        text="Most placement drives start with an aptitude round. Practise quantitative aptitude, logical reasoning and verbal ability in the same timed, multiple-choice format, and see where you need more work."
        icon={<FaCalculator />}
      />
      <Features
        title="What you practise"
        items={[
          { icon: <FaCalculator />, title: 'Quantitative aptitude', text: 'Numbers, percentages, ratios, time and work, profit and loss and other common topics.' },
          { icon: <FaBrain />, title: 'Logical reasoning', text: 'Series, puzzles, arrangements and the reasoning patterns placement tests use.' },
          { icon: <FaComments />, title: 'Verbal ability', text: 'Grammar, sentence correction, vocabulary and reading comprehension.' },
          { icon: <FaClipboardCheck />, title: 'Timed tests', text: 'Practise under a clock, the way the real aptitude round runs.' },
        ]}
      />
      <Steps title="How it works" steps={['Create your Eklav account.', 'Pick a topic or take a timed practice test.', 'Review your score and the questions you got wrong.', 'Practise again and watch your accuracy improve.']} />
      <Cta title="Sharpen your aptitude" text="Sign up and start with a practice test today." />
    </>
  )
}

export function CodingPage() {
  return (
    <>
      <SEO
        title="Online Coding Practice for Placements – Eklav"
        description="Improve your programming skills with coding challenges and practice problems for campus placements — write and run code in C, Python, JavaScript and Java."
        path="/coding-practice"
      />
      <Hero
        kicker="Coding practice"
        title="Coding practice for placement tests"
        text="Solve coding problems in a full code editor right in your browser. Run your program on your own input, then test it against the problem’s test cases — just like a placement coding round."
        icon={<FaCode />}
      />
      <Features
        title="Practise like the real coding round"
        items={[
          { icon: <FaLaptopCode />, title: 'In-browser code editor', text: 'Syntax highlighting, light and dark themes and starter code — nothing to install.' },
          { icon: <FaCode />, title: 'Four languages', text: 'Write your solutions in C, Python, JavaScript or Java.' },
          { icon: <FaCheckCircle />, title: 'Run against test cases', text: 'See which test cases pass and compare your output with the expected output.' },
          { icon: <FaClipboardCheck />, title: 'Problem statements with examples', text: 'Clear problems with worked examples of input and output.' },
        ]}
      />
      <Steps title="How it works" steps={['Create your Eklav account.', 'Open a coding problem and read the examples.', 'Write your solution and run it on your own input.', 'Run the tests, fix what fails, and submit.']} />
      <Cta title="Start coding" text="Sign up and solve your first problem in minutes." />
    </>
  )
}

export function AiInterviewPage() {
  return (
    <>
      <SEO
        title="AI Mock Interview Practice for Students – Eklav"
        description="Prepare for job interviews with AI-powered mock interviews — technical and HR questions, including questions from your resume, with personalised feedback."
        path="/ai-mock-interview"
      />
      <Hero
        kicker="AI mock interviews"
        title="Practise interviews with AI — and get honest feedback"
        text="Answer real technical and HR interview questions out loud, on camera, just like a real interview. Eklav turns your speech into text and scores every answer with feedback on what was good and what was missing."
        icon={<FaRobot />}
      />
      <Features
        title="What you get"
        items={[
          { icon: <FaLaptopCode />, title: 'Technical interviews', text: 'Questions on the skills you know — including questions generated from your resume.' },
          { icon: <FaComments />, title: 'HR interviews', text: 'Practise introductions, strengths, career goals and situation-based questions.' },
          { icon: <FaMicrophone />, title: 'Speak your answers', text: 'Answer aloud; your words are transcribed so you can review and refine them.' },
          { icon: <FaRobot />, title: 'Feedback on every answer', text: 'A score and specific feedback for each question, plus what a strong answer covers.' },
        ]}
      />
      <Steps title="How it works" steps={['Create your Eklav account.', 'Choose a technical or HR interview, or upload your resume.', 'Answer each question aloud on camera.', 'Read your feedback and practise again.']} />
      <Cta title="Walk into your next interview prepared" text="Sign up and take your first AI mock interview." />
    </>
  )
}

export function NotFoundPage() {
  return (
    <>
      <SEO title="Page not found – Eklav" description="The page you were looking for doesn’t exist." path="/404" noindex />
      <section className="ps-404">
        <div className="ps-wrap">
          <b>404</b>
          <h1>We couldn’t find that page</h1>
          <p>The link may be old or mistyped. Here are some places to start:</p>
          <div className="ps-404-links">
            <Link to="/about" className="ps-btn ghost">About Eklav</Link>
            <Link to="/" className="ps-btn ghost">Home</Link>
            <Link to="/aptitude-preparation" className="ps-btn ghost">Aptitude</Link>
            <Link to="/coding-practice" className="ps-btn ghost">Coding</Link>
            <Link to="/ai-mock-interview" className="ps-btn ghost">AI interview</Link>
            <Link to="/auth/sign-in" className="ps-btn primary">Sign in</Link>
          </div>
        </div>
      </section>
    </>
  )
}

const PS_CSS = `
  .ps { --ink: #0f172a; --muted: #475569; --line: #e2e8f0; --soft: #f8fafc; --accent: #f97316; --accent2: #ea580c;
    min-height: 100vh; display: flex; flex-direction: column; background: #fff; color: var(--ink); font-family: inherit; }
  .ps, .ps * { box-sizing: border-box; }
  .ps main { flex: 1; }
  .ps-wrap { width: 100%; max-width: 1180px; margin: 0 auto; padding: 0 20px; }
  .ps h1, .ps h2, .ps h3 { color: var(--ink); }

  .ps-header { position: sticky; top: 0; z-index: 20; background: rgba(255,255,255,.92); backdrop-filter: blur(8px); border-bottom: 1px solid var(--line); }
  .ps-header-in { display: flex; align-items: center; gap: 20px; height: 68px; }
  .ps-logo img { height: 34px; display: block; }
  .ps-nav { display: flex; align-items: center; gap: 4px; margin-left: auto; }
  .ps-nav > a { padding: 8px 12px; border-radius: 8px; color: var(--muted); font-size: 14.5px; font-weight: 600; text-decoration: none; }
  .ps-nav > a:hover { color: var(--ink); background: var(--soft); }
  .ps-nav > a.on { color: var(--accent2); }
  .ps-nav-cta { display: flex; gap: 8px; margin-left: 10px; }
  .ps-burger { display: none; margin-left: auto; width: 40px; height: 40px; border: 1px solid var(--line); border-radius: 9px; background: #fff; color: var(--ink); font-size: 16px; }

  .ps-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 10px; border: 1px solid transparent; font-size: 14.5px; font-weight: 700; text-decoration: none; white-space: nowrap; transition: background .15s, border-color .15s; }
  .ps-btn.lg { height: 48px; padding: 0 22px; font-size: 15.5px; }
  .ps-btn.primary { background: var(--accent); color: #fff; }
  .ps-btn.primary:hover { background: var(--accent2); color: #fff; }
  .ps-btn.ghost { background: #fff; border-color: var(--line); color: var(--ink); }
  .ps-btn.ghost:hover { border-color: #cbd5e1; color: var(--ink); }
  .ps-btn.white { background: #fff; color: var(--accent2); }

  .ps-hero { padding: 72px 0 56px; background: radial-gradient(1000px 400px at 85% -10%, rgba(249,115,22,.12), transparent 60%), linear-gradient(180deg, #fff7ed 0%, #fff 70%); }
  .ps-hero-in { display: grid; grid-template-columns: 1.4fr 1fr; align-items: center; gap: 40px; }
  .ps-kicker { display: inline-block; margin-bottom: 14px; padding: 5px 12px; border-radius: 999px; background: rgba(249,115,22,.12); color: var(--accent2); font-size: 13px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
  .ps-hero h1 { margin: 0 0 16px; font-size: clamp(30px, 4.4vw, 48px); font-weight: 800; line-height: 1.15; }
  .ps-hero p { margin: 0 0 26px; max-width: 620px; color: var(--muted); font-size: 17.5px; line-height: 1.7; }
  .ps-hero-cta { display: flex; flex-wrap: wrap; gap: 12px; }
  .ps-hero-art { display: grid; place-items: center; }
  .ps-hero-art span { display: grid; place-items: center; width: min(280px, 70vw); aspect-ratio: 1; border-radius: 40px; background: linear-gradient(135deg, #fb923c, #ea580c 55%, #7c3aed); color: #fff; font-size: 96px; box-shadow: 0 30px 60px rgba(234,88,12,.25); transform: rotate(-4deg); }

  .ps-section { padding: 64px 0; }
  .ps-section.alt { background: var(--soft); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  .ps-section h2 { margin: 0 0 28px; font-size: clamp(24px, 3vw, 32px); font-weight: 800; }
  .ps-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px; }
  .ps-card { padding: 24px; border: 1px solid var(--line); border-radius: 16px; background: #fff; transition: box-shadow .2s, transform .2s; }
  .ps-card:hover { box-shadow: 0 14px 30px rgba(15,23,42,.08); transform: translateY(-2px); }
  .ps-card-link { display: block; color: inherit; text-decoration: none; }
  .ps-card-link:hover { border-color: #fdba74; }
  .ps-card-more { display: inline-flex; align-items: center; gap: 6px; margin-top: 14px; color: var(--accent2); font-size: 14px; font-weight: 700; }
  .ps-card-ic { display: grid; place-items: center; width: 46px; height: 46px; margin-bottom: 14px; border-radius: 12px; background: rgba(249,115,22,.12); color: var(--accent2); font-size: 20px; }
  .ps-card h3 { margin: 0 0 8px; font-size: 18px; font-weight: 750; }
  .ps-card p { margin: 0; color: var(--muted); font-size: 15px; line-height: 1.65; }
  .ps-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin: 0; padding: 0; list-style: none; }
  .ps-steps li { display: flex; gap: 14px; align-items: flex-start; padding: 20px; border-radius: 14px; background: #fff; border: 1px solid var(--line); }
  .ps-steps span { display: grid; place-items: center; width: 34px; height: 34px; flex-shrink: 0; border-radius: 50%; background: var(--accent); color: #fff; font-weight: 800; }
  .ps-steps p { margin: 5px 0 0; color: var(--ink); font-size: 15px; line-height: 1.55; }
  .ps-cta { display: flex; align-items: center; justify-content: space-between; gap: 24px; flex-wrap: wrap; padding: 38px 40px; border-radius: 22px; background: linear-gradient(120deg, #f97316, #ea580c 55%, #7c3aed); color: #fff; }
  .ps-cta h2 { margin: 0 0 6px; color: #fff; }
  .ps-cta p { margin: 0; color: rgba(255,255,255,.9); font-size: 16px; }

  .ps-404 { padding: 110px 0; text-align: center; }
  .ps-404 b { display: block; color: var(--accent); font-size: 72px; font-weight: 900; line-height: 1; }
  .ps-404 h1 { margin: 14px 0 8px; font-size: 30px; font-weight: 800; }
  .ps-404 p { margin: 0 0 24px; color: var(--muted); font-size: 16.5px; }
  .ps-404-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }

  .ps-footer { padding: 48px 0 24px; background: #0f172a; color: #cbd5e1; }
  .ps-footer-in { display: flex; justify-content: space-between; gap: 40px; flex-wrap: wrap; }
  .ps-footer-brand img { height: 30px; filter: brightness(0) invert(1); }
  .ps-footer-brand p { max-width: 320px; margin: 12px 0 0; color: #94a3b8; font-size: 14px; line-height: 1.6; }
  .ps-footer-cols { display: flex; gap: 56px; flex-wrap: wrap; }
  .ps-footer-cols div { display: flex; flex-direction: column; gap: 9px; }
  .ps-footer-cols b { color: #fff; font-size: 14px; margin-bottom: 4px; }
  .ps-footer-cols a { color: #cbd5e1; font-size: 14px; text-decoration: none; }
  .ps-footer-cols a:hover { color: #fff; }
  .ps-copy { margin-top: 32px; padding-top: 18px; border-top: 1px solid #1e293b; color: #64748b; font-size: 13px; }

  @media (max-width: 900px) {
    .ps-hero-in { grid-template-columns: 1fr; }
    .ps-hero-art { display: none; }
    .ps-burger { display: grid; place-items: center; }
    .ps-nav { display: none; position: absolute; top: 68px; left: 0; right: 0; flex-direction: column; align-items: stretch; gap: 2px; padding: 12px 16px 16px; background: #fff; border-bottom: 1px solid var(--line); box-shadow: 0 16px 30px rgba(15,23,42,.08); }
    .ps-nav.open { display: flex; }
    .ps-nav-cta { margin: 8px 0 0; }
    .ps-nav-cta .ps-btn { flex: 1; }
    .ps-cta { padding: 28px 22px; }
  }
`
