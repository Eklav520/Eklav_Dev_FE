/* Innovation Hub is a paid module (same as ATS Checker, Aptitude, …): full plan, or a "startupCentre"
   module purchase — 6 ideas or 12 ideas, both for 1 year (plan keys "6months"/"12months" are kept
   on the backend and mean 6 / 12 ideas here). The backend enforces it on every student /api/startup route;
   this gate shows the unlock screen instead of a page full of errors. */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, BadgeCheck, Check, Crown, Hammer, Lightbulb, Loader2, Lock, Play, Presentation, Rocket } from 'lucide-react'
import { useAuthContext } from '@/context/useAuthContext'
import { Page, PageHead } from './common'
import HowItWorks from './HowItWorks'
import heroImg from '@/assets/images/startup/startup-hero.webp'

export const STARTUP_MODULE_KEY = 'startupCentre'
export const MAX_STARTUP_IDEAS = 12

type Plan = '6months' | '12months'
type ModuleInfo = { fullAccess: boolean; active: boolean; plans: Record<Plan, number>; label: string }

export const PLAN_IDEAS: Record<Plan, number> = { '6months': 6, '12months': 12 }
const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`

const FEATURES = [
  { icon: Lightbulb, title: `Place 6 or ${MAX_STARTUP_IDEAS} startup ideas`, text: 'Guided 4-step wizard for problem, solution, market and team.' },
  { icon: Hammer, title: 'Build MVP & mentor review', text: 'Step-by-step MVP checklist, then a review with an industry mentor.' },
  { icon: Rocket, title: 'Incubation to launch', text: '12-week incubation with goals, check-ins and proof of progress.' },
  { icon: Presentation, title: 'Pitch & Events', text: 'Register for pitch days, hackathons and startup programs.' },
]

// Razorpay checkout for Innovation Hub — used by the paywall and by "Upgrade to 12 ideas" on the home page
export const useStartupCheckout = (onDone: () => void) => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const buy = async (plan: Plan) => {
    if (!user?.token || busy) return
    setBusy(true)
    setErr('')
    try {
      const r = await fetch(`${baseURL}/api/student/module-access/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ moduleKey: STARTUP_MODULE_KEY, plan }),
      })
      const order = await r.json()
      if (!order.success) throw new Error(order.message || 'Could not start the payment')
      const Razorpay = (window as any).Razorpay
      if (!Razorpay) throw new Error('The payment window could not load. Check your connection and try again.')
      const rzp = new Razorpay({
        key: order.key,
        amount: order.amount,
        currency: order.currency,
        name: 'Eklav',
        description: order.moduleLabel,
        order_id: order.orderId,
        prefill: { name: (user as any)?.fullName || '', email: user?.email || '' },
        theme: { color: '#ff7a00' },
        handler: async (response: any) => {
          try {
            const v = await fetch(`${baseURL}/api/student/module-access/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
              body: JSON.stringify({ ...response, moduleKey: STARTUP_MODULE_KEY, plan }),
            }).then((x) => x.json())
            if (!v.success) throw new Error(v.message || 'Payment verification failed')
            onDone()
          } catch (e: any) {
            setErr(e.message || 'Payment verification failed. Contact support.')
          } finally {
            setBusy(false)
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      })
      rzp.on('payment.failed', (response: any) => {
        setErr(`Payment failed: ${response.error?.description || 'Unknown error'}`)
        setBusy(false)
      })
      rzp.open()
    } catch (e: any) {
      setErr(e.message || 'Could not start the payment')
      setBusy(false)
    }
  }
  return { buy, busy, err }
}

const Paywall = ({ info, onUnlocked }: { info: ModuleInfo | null; onUnlocked: () => void }) => {
  const navigate = useNavigate()
  const [plan, setPlan] = useState<Plan>('12months')
  const [howOpen, setHowOpen] = useState(false)
  const { buy: checkout, busy, err } = useStartupCheckout(onUnlocked)
  const buy = () => checkout(plan)

  const price6 = info?.plans['6months'] ?? 19900
  const price12 = info?.plans['12months'] ?? 34900
  const bestValue = price12 / PLAN_IDEAS['12months'] < price6 / PLAN_IDEAS['6months']

  return (
    <Page>
      <div className="ssc-pw-page">
      <PageHead
        title={<>Innovation Hub <span className="ssc-pw-tag"><Lock size={12} /> Premium Module</span></>}
        subtitle="Turn your idea into a launched startup — from AI evaluation to incubation."
      />
      <div className="ssc-pw">
        <div className="ssc-pw-main">
          <div className="ssc-pw-top">
            <div>
              <span className="ssc-pw-eyebrow"><Crown size={14} /> Unlock the Startup Centre</span>
              <h2>Everything you need to build and launch your startup</h2>
            </div>
            {/* the walkthrough video, shown as a thumbnail so it stands out on the orange panel */}
            <button type="button" className="ssc-pw-video" onClick={() => setHowOpen(true)} aria-label="Watch how the Startup Centre works">
              <span className="ssc-pw-video-img" style={{ backgroundImage: `url(${heroImg})` }}>
                <span className="ssc-pw-video-play"><Play size={20} fill="currentColor" /></span>
                <em>Video</em>
              </span>
              <span className="ssc-pw-video-cap"><b>Watch how it works</b><small>Video + 8 illustrated steps</small></span>
            </button>
          </div>
          <div className="ssc-pw-feats">
            {FEATURES.map((f) => (
              <div key={f.title} className="ssc-pw-feat">
                <span><f.icon size={18} /></span>
                <div><b>{f.title}</b><small>{f.text}</small></div>
              </div>
            ))}
          </div>
        </div>

        <div className="ssc-pw-buy">
          <h3>Choose your plan</h3>
          <div className="ssc-pw-plans" role="radiogroup" aria-label="Plan">
            {(['6months', '12months'] as const).map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={plan === p}
                className={`ssc-pw-plan${plan === p ? ' is-on' : ''}`}
                onClick={() => setPlan(p)}
              >
                {p === '12months' && bestValue && <em>Best value</em>}
                <small>{PLAN_IDEAS[p]} Ideas</small>
                <b>{rupees(p === '6months' ? price6 : price12)}</b>
                <i>1 year access</i>
              </button>
            ))}
          </div>
          <ul className="ssc-pw-list">
            <li><Check size={14} /> Place up to {PLAN_IDEAS[plan]} startup ideas</li>
            <li><Check size={14} /> Startup Centre, Pitch & Events and Showcase</li>
            <li><Check size={14} /> Access for 1 year</li>
            {plan === '6months' && <li className="is-soft"><Check size={14} /> Upgrade to 12 ideas any time — pay only the difference</li>}
          </ul>
          <button type="button" className="sc-btn is-primary ssc-pw-cta" onClick={buy} disabled={busy || !info}>
            {busy ? <><Loader2 size={16} className="sc-spin" /> Processing…</> : <>Unlock for {rupees(plan === '6months' ? price6 : price12)}</>}
          </button>
          {err && <div className="ssc-pw-err">{err}</div>}
          <div className="ssc-pw-or"><span>or</span></div>
          {/* the full plan, worded against the plan picked above */}
          <button type="button" className="ssc-pw-full2" onClick={() => navigate('/student/subscription')}>
            <span className="ssc-pw-full2-i"><BadgeCheck size={18} /></span>
            <span className="ssc-pw-full2-t">
              <b>Get the full Eklav plan</b>
              <small>{plan === '6months'
                ? `12 ideas instead of ${PLAN_IDEAS['6months']}, plus every premium module`
                : `The same ${PLAN_IDEAS['12months']} ideas, plus every premium module`}</small>
            </span>
            <ArrowRight size={16} className="ssc-pw-full2-go" />
          </button>
        </div>
      </div>
      </div>
      {/* no "Submit Your Idea" at the end — they have not unlocked yet */}
      <HowItWorks show={howOpen} onClose={() => setHowOpen(false)} canStart={false} />
    </Page>
  )
}

const StartupGate = ({ children }: { children: ReactNode }) => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const [info, setInfo] = useState<ModuleInfo | null>(null)
  const [state, setState] = useState<'loading' | 'open' | 'locked'>('loading')

  const check = useCallback(() => {
    if (!user?.token) return
    fetch(`${baseURL}/api/student/module-access`, { headers: { Authorization: `Bearer ${user.token}` } })
      .then((r) => r.json())
      .then((data) => {
        if (!data.success) throw new Error(data.message)
        const mod = data.modules?.[STARTUP_MODULE_KEY]
        const next: ModuleInfo = {
          fullAccess: !!data.fullAccess,
          active: !!mod?.active,
          plans: { '6months': mod?.plans?.['6months'] ?? 19900, '12months': mod?.plans?.['12months'] ?? 34900 },
          label: mod?.label ?? 'Innovation Hub',
        }
        setInfo(next)
        setState(next.fullAccess || next.active ? 'open' : 'locked')
      })
      // if the access check itself fails, let the page load — the backend still enforces the module
      .catch(() => setState('open'))
  }, [baseURL, user?.token])

  useEffect(check, [check])

  if (state === 'loading') {
    return <Page><div className="ssc-pw-wait"><Loader2 size={22} className="sc-spin" /> Loading Innovation Hub…</div></Page>
  }
  if (state === 'locked') return <Paywall info={info} onUnlocked={check} />
  return <>{children}</>
}

export default StartupGate
