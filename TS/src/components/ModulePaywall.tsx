// Shared "Premium Module" unlock page (Innovation Hub look): an orange
// feature panel on the left, plan picker + Razorpay checkout on the right.
// Used by Group Discussion and Intern Projects.
import { useState, type ReactNode } from 'react'
import type { IconType } from 'react-icons'
import { useNavigate } from 'react-router-dom'
import { FaLock, FaCrown, FaCheck, FaSpinner, FaArrowRight, FaRegCheckCircle } from 'react-icons/fa'

export type ModulePlan = '6months' | '12months'

/** Centred loading card (orange spinner, dark text) for a premium page while its access check runs. */
export const PageLoading = ({ text }: { text: string }) => (
  <div style={{ minHeight: 360, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div role="status" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '28px 40px', borderRadius: 18, background: '#fff', border: '1px solid #fed7aa', boxShadow: '0 10px 30px rgba(255,122,0,.12)' }}>
      <span className="gp-loader" />
      <span style={{ fontSize: 15, fontWeight: 700, color: '#1f2937' }}>{text}</span>
    </div>
    <style>{'.gp-loader{width:38px;height:38px;border-radius:50%;border:4px solid #ffedd5;border-top-color:#ff7a00;animation:gploader .8s linear infinite}@keyframes gploader{to{transform:rotate(360deg)}}'}</style>
  </div>
)
const rupees = (paise: number) => `₹${Math.round(paise / 100)}`

/** Opens Razorpay for a 6/12-month plan (or a single attempt); resolves true once the server has verified the payment. */
export function buyModule(opts: { baseURL: string; token: string; user: any; moduleKey: string; kind: 'plan' | 'single'; plan?: ModulePlan }): Promise<boolean> {
  const { baseURL, token, user, moduleKey, kind, plan } = opts
  const W = window as any
  if (!W.Razorpay) return Promise.reject(new Error('Payment could not load. Please refresh the page.'))
  const base = kind === 'single' ? `${baseURL}/api/student/module-access/single-attempt` : `${baseURL}/api/student/module-access`
  const hj = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
  const what = kind === 'single' ? { moduleKey } : { moduleKey, plan }
  return fetch(`${base}/create-order`, { method: 'POST', headers: hj, body: JSON.stringify(what) })
    .then((r) => r.json())
    .then((order) => new Promise<boolean>((resolve, reject) => {
      if (!order.success) return reject(new Error(order.message || 'Could not start payment'))
      const rz = new W.Razorpay({
        key: order.key, amount: order.amount, currency: order.currency, name: 'Eklav', description: order.moduleLabel, order_id: order.orderId,
        prefill: { name: user?.fullName || user?.name || '', email: user?.email || '' },
        theme: { color: '#ff7a00' },
        handler: async (resp: any) => {
          try {
            const v = await fetch(`${base}/verify`, { method: 'POST', headers: hj, body: JSON.stringify({ ...resp, ...what }) }).then((r) => r.json())
            if (!v.success) throw new Error(v.message || 'Payment check failed')
            resolve(true)
          } catch (e: any) { reject(new Error(e.message || 'Payment check failed. Please contact support.')) }
        },
        modal: { ondismiss: () => resolve(false) },
      })
      rz.on('payment.failed', (r: any) => reject(new Error(`Payment failed: ${r.error?.description || 'please try again'}`)))
      rz.open()
    }))
}

export type PaywallProps = {
  baseURL: string
  token: string
  user: any
  moduleKey: string
  icon: IconType
  title: string
  subtitle: string
  heading: string
  lead: string
  features: { icon: IconType; title: string; text: string }[]
  prices: Record<ModulePlan, number>
  /** small grey line under each plan's price */
  planNote: string
  /** ticks shown under the plans for the picked plan */
  perks: (plan: ModulePlan) => ReactNode[]
  /** optional third card: one attempt for a small fee */
  single?: { price: number; label: string; note: string; perks: ReactNode[]; cta: string }
  fullPlanNote: string
  onUnlocked: () => void
}

export default function ModulePaywall(p: PaywallProps) {
  const navigate = useNavigate()
  const [plan, setPlan] = useState<ModulePlan | 'single'>('12months')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const isSingle = plan === 'single' && !!p.single
  const price = isSingle ? p.single!.price : p.prices[plan as ModulePlan]
  const cards: (ModulePlan | 'single')[] = p.single ? ['6months', '12months', 'single'] : ['6months', '12months']

  const pay = () => {
    if (busy) return
    setBusy(true); setErr(null)
    buyModule({ baseURL: p.baseURL, token: p.token, user: p.user, moduleKey: p.moduleKey, kind: isSingle ? 'single' : 'plan', plan: isSingle ? undefined : (plan as ModulePlan) })
      .then((ok) => { if (ok) p.onUnlocked() })
      .catch((e) => setErr(e.message))
      .finally(() => setBusy(false))
  }

  return (
    <div className="gp">
      <div className="gp-head">
        <span className="gp-head-i"><p.icon /></span>
        <div>
          <h1>{p.title} <span className="gp-tag"><FaLock /> Premium Module</span></h1>
          <p>{p.subtitle}</p>
        </div>
      </div>

      <div className="gp-grid">
        <div className="gp-main">
          <span className="gp-eyebrow"><FaCrown /> Unlock {p.title}</span>
          <h2>{p.heading}</h2>
          <p className="gp-lead">{p.lead}</p>
          <div className="gp-feats">
            {p.features.map((f) => (
              <div key={f.title} className="gp-feat">
                <span><f.icon /></span>
                <div><b>{f.title}</b><small>{f.text}</small></div>
              </div>
            ))}
          </div>
        </div>

        <div className="gp-buy">
          <h3>Choose your plan</h3>
          <div className={`gp-plans n${cards.length}`} role="radiogroup" aria-label="Plan">
            {cards.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={plan === c} className={`gp-plan${plan === c ? ' is-on' : ''}`} onClick={() => setPlan(c)}>
                {c === '12months' && <em>Best value</em>}
                <small>{c === '6months' ? '6 Months' : c === '12months' ? '12 Months' : p.single!.label}</small>
                <b>{rupees(c === 'single' ? p.single!.price : p.prices[c])}</b>
                <i>{c === 'single' ? p.single!.note : p.planNote}</i>
              </button>
            ))}
          </div>
          <ul className="gp-list">
            {(isSingle ? p.single!.perks : p.perks(plan as ModulePlan)).map((t, i) => <li key={i}><FaCheck /> {t}</li>)}
          </ul>
          <button type="button" className="gp-cta" onClick={pay} disabled={busy}>
            {busy ? <><FaSpinner className="gp-spin" /> Processing…</> : isSingle ? <>{p.single!.cta} for {rupees(price)}</> : <>Unlock for {rupees(price)}</>}
          </button>
          {err && <div className="gp-err">{err}</div>}
          <div className="gp-or"><span>or</span></div>
          <button type="button" className="gp-alt" onClick={() => navigate('/student/subscription')}>
            <span className="gp-alt-i"><FaRegCheckCircle /></span>
            <span className="gp-alt-t"><b>Get the full Eklav plan</b><small>{p.fullPlanNote}</small></span>
            <FaArrowRight className="gp-alt-go" />
          </button>
        </div>
      </div>
      <style>{css}</style>
    </div>
  )
}

const css = `
.gp{padding:4px 2px 24px}
.gp-head{display:flex;align-items:center;gap:16px;margin:6px 0 18px}
.gp-head-i{width:52px;height:52px;border-radius:15px;display:grid;place-items:center;color:#fff;font-size:22px;background:linear-gradient(135deg,#ff9a3c,#ff7a00);box-shadow:0 8px 20px rgba(255,122,0,.28);flex:0 0 auto}
.gp-head h1{margin:0;font-size:1.6rem;font-weight:800;color:#1f2937;letter-spacing:-.01em}
.gp-head p{margin:3px 0 0;color:#64748b;font-size:.95rem}
.gp-tag{display:inline-flex;align-items:center;gap:5px;margin-left:10px;padding:3px 10px;border-radius:99px;vertical-align:middle;font-size:.72rem;font-weight:700;color:#c2410c;background:#fff7ed;border:1px solid #fed7aa}
.gp-tag svg{font-size:.65rem}
.gp-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(320px,1fr);gap:20px;align-items:stretch}
.gp-main{position:relative;overflow:hidden;border-radius:20px;padding:30px 32px;color:#fff;display:flex;flex-direction:column;
  background:radial-gradient(circle at 12% 15%,rgba(255,255,255,.22),transparent 42%),radial-gradient(circle at 92% 88%,rgba(255,255,255,.12),transparent 40%),linear-gradient(135deg,#ff9a3c,#ff7a00 55%,#ea580c)}
.gp-eyebrow{align-self:flex-start;display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:99px;font-size:.78rem;font-weight:700;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.4)}
.gp-main h2{margin:14px 0 8px;font-size:1.75rem;font-weight:800;color:#fff;letter-spacing:-.015em;line-height:1.2;max-width:760px}
.gp-lead{margin:0 0 22px;max-width:600px;font-size:.98rem;line-height:1.55;color:#fff3e8}
.gp-feats{flex:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:1fr;gap:12px}
.gp-feat{display:flex;align-items:center;gap:14px;padding:16px 18px;border-radius:14px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25)}
.gp-feat>span{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;flex-shrink:0;background:#fff;color:#ea580c;font-size:18px}
.gp-feat b{display:block;font-size:1rem;color:#fff}
.gp-feat small{display:block;margin-top:4px;font-size:.86rem;color:#fff1e6;line-height:1.45}
.gp-buy{border-radius:20px;padding:26px;background:#fff;border:1px solid #eef0f4;box-shadow:0 10px 30px rgba(15,23,42,.06);display:flex;flex-direction:column}
.gp-buy h3{margin:0 0 16px;font-size:1.1rem;font-weight:800;color:#1f2937}
.gp-plans{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.gp-plans.n3{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.gp-plan{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:16px 14px;border-radius:14px;cursor:pointer;text-align:left;background:#fff;border:1.5px solid #e5e7eb;transition:border-color .15s,box-shadow .15s,background .15s}
.gp-plan:hover{border-color:#fdba74}
.gp-plan.is-on{border-color:#ff7a00;background:#fff7ed;box-shadow:0 0 0 3px rgba(255,122,0,.16)}
.gp-plan small{font-size:.82rem;font-weight:700;color:#6b7280}
.gp-plan.is-on small{color:#ea580c}
.gp-plan b{font-size:1.6rem;font-weight:800;color:#111827;line-height:1.25}
.gp-plan i{font-style:normal;font-size:.74rem;font-weight:600;color:#9ca3af}
.gp-plan.is-on i{color:#c2410c}
.gp-plan em{position:absolute;top:-10px;right:10px;padding:2px 9px;border-radius:99px;font-style:normal;font-size:.68rem;font-weight:800;color:#fff;background:#16a34a}
.gp-list{list-style:none;margin:18px 0;padding:0;display:grid;gap:10px}
.gp-list li{display:flex;align-items:center;gap:9px;font-size:.9rem;color:#1f2937}
.gp-list svg{color:#16a34a;flex-shrink:0;font-size:.8rem}
.gp-cta{width:100%;height:48px;border:0;border-radius:12px;color:#fff;font-weight:800;font-size:1rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(135deg,#ff9a3c,#ff7a00);box-shadow:0 6px 16px rgba(255,122,0,.3);transition:filter .15s}
.gp-cta:hover{filter:brightness(.96)}
.gp-cta:disabled{opacity:.65;cursor:not-allowed}
.gp-spin{animation:gpspin 1s linear infinite}
@keyframes gpspin{to{transform:rotate(360deg)}}
.gp-err{margin-top:10px;padding:9px 12px;border-radius:10px;font-size:.84rem;color:#b91c1c;background:#fef2f2;border:1px solid #fecaca}
.gp-or{display:flex;align-items:center;gap:10px;margin:16px 0 12px;color:#9ca3af;font-size:.8rem}
.gp-or::before,.gp-or::after{content:'';flex:1;height:1px;background:#e5e7eb}
.gp-alt{width:100%;display:flex;align-items:center;gap:12px;padding:12px 14px;margin-bottom:10px;border:1.5px solid #fed7aa;border-radius:14px;cursor:pointer;text-align:left;background:linear-gradient(135deg,#fffaf3,#fff3e6);transition:border-color .15s,box-shadow .15s,transform .15s}
.gp-alt:last-child{margin-bottom:0}
.gp-alt:hover{border-color:#ff7a00;box-shadow:0 8px 20px rgba(255,122,0,.16);transform:translateY(-1px)}
.gp-alt:disabled{opacity:.65;cursor:not-allowed;transform:none}
.gp-alt-i{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;flex-shrink:0;color:#fff;background:linear-gradient(135deg,#ff9a3c,#ff7a00)}
.gp-alt-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.gp-alt-t b{font-size:.94rem;font-weight:800;color:#9a3412}
.gp-alt-t small{font-size:.78rem;color:#7c2d12;opacity:.85}
.gp-alt-go{flex-shrink:0;color:#ea580c;transition:transform .2s}
.gp-alt:hover .gp-alt-go{transform:translateX(3px)}
@media (max-width:1100px){.gp-grid{grid-template-columns:1fr}}
@media (max-width:640px){.gp-feats{grid-template-columns:1fr}`
