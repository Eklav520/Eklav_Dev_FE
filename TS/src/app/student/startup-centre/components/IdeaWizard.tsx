/* Student → Submit Startup Idea: 4 steps (Idea Details · Problem & Solution · Business Model · Team & Submit).
   Each "Next" saves the draft, so a student can leave and continue later. ?id=<idea> edits a draft or an
   idea the reviewers sent back with "Needs Changes". */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Info, Loader2, Plus, Rocket, Save, ShieldCheck, Trash2, TriangleAlert, Users, X } from 'lucide-react'
import {
  type Idea, type Member, DOMAINS, GTM_STRATEGIES, IMPACT_SUGGESTIONS, MAX_TEAM, REVENUE_MODELS, TEAM_ROLES, TECHNOLOGIES, useStartupApi,
} from '@/app/startup/startupShared'
import { BASE, BinArt, ChartArt, IdeaArt, Page, PageHead, TeamArt } from './common'
import DocUploader from './DocUploader'

type Form = {
  title: string; domain: string; shortDescription: string
  problem: string; solution: string; techStack: string[]
  targetUsers: string; valueProposition: string; revenueModel: string; goToMarket: string; impacts: string[]
  teamName: string; team: Member[]; declaration: boolean
}
const EMPTY: Form = {
  title: '', domain: '', shortDescription: '', problem: '', solution: '', techStack: [],
  targetUsers: '', valueProposition: '', revenueModel: '', goToMarket: '', impacts: [],
  teamName: '', team: [], declaration: false,
}
const LIMIT = { title: 120, shortDescription: 250, problem: 500, solution: 500, targetUsers: 200, valueProposition: 300 }

const STEPS = [
  { label: 'Idea Details', art: IdeaArt, h: 'Share Your Startup Idea', p: 'Convert your innovative problem-solving idea into a real startup with Eklav support.',
    points: ['AI-based idea evaluation', 'Mentor guidance', 'MVP development support', 'Incubation & funding access'] },
  { label: 'Problem & Solution', art: BinArt, h: 'Define the Problem & Your Solution', p: 'Clearly explain the real-world problem and how your idea solves it.',
    points: ['Who faces the problem?', 'Why existing options fall short', 'How your solution works', 'Technologies you will use'] },
  { label: 'Business Model', art: ChartArt, h: 'Plan Your Business Model', p: 'Define how your startup will create value, reach users and generate revenue.',
    points: ['Target customers', 'Value proposition', 'Revenue model', 'Go-to-market plan'] },
  { label: 'Team & Submit', art: TeamArt, h: 'Build Your Team & Submit', p: 'Add your team members, assign roles and submit your startup idea for evaluation.',
    points: ['Up to 5 members', 'Clear roles', 'Eklav AI evaluates instantly', 'Your college reviews the report'] },
]

const toForm = (i: Idea): Form => ({
  title: i.title || '', domain: i.domain || '', shortDescription: i.shortDescription || '',
  problem: i.problem || '', solution: i.solution || '', techStack: i.techStack || [],
  targetUsers: i.targetUsers || '', valueProposition: i.valueProposition || '', revenueModel: i.revenueModel || '',
  goToMarket: i.goToMarket || '', impacts: i.impacts || [],
  teamName: i.teamName || '', team: i.team || [], declaration: !!i.declaration,
})

const Count = ({ v, max }: { v: string; max: number }) => <div className={`ssc-count${v.length > max ? ' is-over' : ''}`}>{v.length} / {max}</div>
const Req = () => <em>*</em>

const IdeaWizard = () => {
  const { api, user } = useStartupApi()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const id = params.get('id') || ''
  const [step, setStep] = useState(0)
  const [maxStep, setMaxStep] = useState(0)
  const [f, setF] = useState<Form>(EMPTY)
  const [idea, setIdea] = useState<Idea | null>(null)
  const [loading, setLoading] = useState(!!id)
  const [busy, setBusy] = useState<'' | 'save' | 'next' | 'submit'>('')
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const [techNew, setTechNew] = useState('')
  const [impactNew, setImpactNew] = useState('')
  const me = (user?.email || '').toLowerCase()

  useEffect(() => {
    if (!id) { setLoading(false); return }
    api<{ data: Idea }>(`/ideas/${id}`)
      .then(({ data }) => {
        if (!data.canEdit) { navigate(`${BASE}/idea/${id}`, { replace: true }); return }
        setIdea(data); setF(toForm(data)); setMaxStep(3)
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setErr(''); setF((p) => ({ ...p, [k]: v })) }
  const toggle = (k: 'techStack' | 'impacts', v: string) =>
    set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v])

  const problems = (s: number): string[] => {
    const m: string[] = []
    if (s === 0) {
      if (!f.title.trim()) m.push('Startup / idea title')
      if (!f.domain) m.push('Domain / category')
      if (!f.shortDescription.trim()) m.push('Short description')
    }
    if (s === 1) {
      if (f.problem.trim().length < 20) m.push('Problem statement (at least 20 characters)')
      if (f.solution.trim().length < 20) m.push('Proposed solution (at least 20 characters)')
      if (!f.techStack.length) m.push('At least one key technology')
    }
    if (s === 2) {
      if (!f.targetUsers.trim()) m.push('Target users / customers')
      if (!f.valueProposition.trim()) m.push('Value proposition')
      if (!f.revenueModel) m.push('Revenue model')
      if (!f.goToMarket) m.push('Go-to-market strategy')
      if (!f.impacts.length) m.push('At least one expected impact')
    }
    if (s === 3) {
      if (!f.teamName.trim()) m.push('Team name')
      if (f.team.some((t) => !t.name.trim())) m.push('A name for every team member')
      if (f.team.some((t) => !t.role)) m.push('A role for every team member')
      if (!f.declaration) m.push('The declaration')
    }
    for (const [k, max] of Object.entries(LIMIT)) if (s === stepOf(k) && (f as any)[k].length > max) m.push(`${labelOf(k)} is too long`)
    return m
  }

  const payload = () => ({ ...f, team: f.team.map((t) => ({ ...t, name: t.name.trim() })).filter((t) => t.name) })

  // create on the first save, update afterwards; returns the idea id
  const save = async (): Promise<string> => {
    if (!idea) {
      const { data } = await api<{ data: Idea }>('/ideas', { method: 'POST', json: payload() })
      setIdea(data); setF((p) => ({ ...p, team: p.team.length ? p.team : data.team }))
      setParams({ id: data._id }, { replace: true })
      return data._id
    }
    const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}`, { method: 'PUT', json: payload() })
    setIdea(data)
    return data._id
  }

  const next = async () => {
    const miss = problems(step)
    if (miss.length) return setErr(`Please complete: ${miss.join(', ')}`)
    setBusy('next'); setErr('')
    try {
      await save()
      const n = Math.min(step + 1, 3)
      setStep(n); setMaxStep((m) => Math.max(m, n))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }

  const saveDraft = async () => {
    if (!f.title.trim()) return setErr('Add a title to save your draft')
    setBusy('save'); setErr('')
    try { await save(); setNotice('Draft saved'); setTimeout(() => setNotice(''), 2500) } catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }

  const submit = async () => {
    for (let s = 0; s < 4; s++) {
      const miss = problems(s)
      if (miss.length) { setStep(s); return setErr(`Please complete: ${miss.join(', ')}`) }
    }
    setBusy('submit'); setErr('')
    try {
      const ideaId = await save()
      await api(`/ideas/${ideaId}/submit`, { method: 'POST' })
      navigate(`${BASE}/idea/${ideaId}?submitted=1`)
    } catch (e: any) {
      setErr(e.missing?.length ? `Please complete: ${e.missing.join(', ')}` : e.message)
    } finally { setBusy('') }
  }

  // team helpers
  const team = f.team
  const setMember = (i: number, patch: Partial<Member>) => set('team', team.map((m, k) => (k === i ? { ...m, ...patch } : m)))
  const addMember = () => team.length < MAX_TEAM && set('team', [...team, { name: '', email: '', role: '' }])
  const removeMember = (i: number) => set('team', team.filter((_, k) => k !== i))
  useEffect(() => {
    // a brand-new idea starts with the student as Team Lead (the server fills the real name on first save)
    if (!id && !team.length && step === 3) set('team', [{ name: user?.fullName || user?.username || '', email: me, role: 'Team Lead', isLead: true }])
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  const impactOptions = useMemo(() => [...new Set([...IMPACT_SUGGESTIONS, ...f.impacts])], [f.impacts])
  const techOptions = useMemo(() => [...new Set([...TECHNOLOGIES, ...f.techStack])], [f.techStack])
  const S = STEPS[step]
  const Art = S.art

  if (loading) return <Page><div className="ssc-loading"><Loader2 size={30} className="sc-spin" /></div></Page>

  return (
    <Page>
      <PageHead back={BASE} title={idea?.stage === 'changes_requested' ? 'Update & Resubmit Idea' : 'Submit Startup Idea'}
        subtitle={idea?.startupCode ? `Startup ID ${idea.startupCode}` : idea ? 'Draft saved — you can continue any time' : undefined} />

      <ol className="ssc-steps" aria-label="Steps">
        {STEPS.map((s, i) => {
          // completed = every required field of that step is filled (not just visited)
          const done = i !== step && i <= maxStep && problems(i).length === 0
          const state = i === step ? 'is-on' : done ? 'is-done' : i <= maxStep ? 'is-open' : ''
          return (
            <li key={s.label} className={`ssc-wstep ${state}`} aria-current={i === step ? 'step' : undefined}>
              <button type="button" disabled={i > maxStep || !!busy} onClick={() => { setErr(''); setStep(i) }}>
                <span className="ssc-wstep-dot">{done ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
                <span className="ssc-wstep-t">
                  <small>Step {i + 1}</small>
                  <b>{s.label}</b>
                  <em>{i === step ? 'In progress' : done ? 'Completed' : i <= maxStep ? 'Not finished' : 'Pending'}</em>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {idea?.stage === 'changes_requested' && idea.changesRequested && (
        <div className="ssc-note is-warn"><TriangleAlert size={18} /><div><b>Your reviewer asked for changes</b>{idea.changesRequested}</div></div>
      )}

      <div className="ssc-wiz">
        <aside className="ssc-wiz-side">
          <div style={{ display: 'grid', placeItems: 'center' }}><Art /></div>
          <h3>{S.h}</h3>
          <p>{S.p}</p>
          <ul className="sc-list is-good">{S.points.map((x) => <li key={x}><CheckCircle2 size={16} />{x}</li>)}</ul>
        </aside>

        <div className="ssc-wiz-main">
          <h2>{S.label}</h2>
          {err && <div className="ssc-err"><TriangleAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} /><span>{err}</span></div>}

          {step === 0 && (
            <>
              <div className="ssc-f">
                <label>Startup / Idea Title <Req /></label>
                <input className="ssc-in" value={f.title} maxLength={LIMIT.title} placeholder="e.g. EcoBin – Smart Waste Management" onChange={(e) => set('title', e.target.value)} />
              </div>
              <div className="ssc-f">
                <label>Domain / Category <Req /></label>
                <select className="ssc-in" value={f.domain} onChange={(e) => set('domain', e.target.value)}>
                  <option value="">Select a domain</option>
                  {DOMAINS.map((d) => <option key={d}>{d}</option>)}
                </select>
              </div>
              <div className="ssc-f">
                <label>Short Description <Req /></label>
                <textarea className="ssc-in" rows={4} value={f.shortDescription} placeholder="One or two lines: what is it and who is it for?" onChange={(e) => set('shortDescription', e.target.value)} />
                <Count v={f.shortDescription} max={LIMIT.shortDescription} />
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="ssc-f">
                <label>Problem Statement <Req /></label>
                <textarea className="ssc-in" rows={4} value={f.problem} placeholder="What problem exists today, who faces it and what does it cost them?" onChange={(e) => set('problem', e.target.value)} />
                <Count v={f.problem} max={LIMIT.problem} />
              </div>
              <div className="ssc-f">
                <label>Proposed Solution <Req /></label>
                <textarea className="ssc-in" rows={4} value={f.solution} placeholder="How does your idea solve it? What makes it work?" onChange={(e) => set('solution', e.target.value)} />
                <Count v={f.solution} max={LIMIT.solution} />
              </div>
              <div className="ssc-f">
                <label>Key Technologies <Req /> <small>(select multiple)</small></label>
                <div className="ssc-pills">
                  {techOptions.map((t) => (
                    <button type="button" key={t} className={`ssc-pill${f.techStack.includes(t) ? ' is-on' : ''}`} onClick={() => toggle('techStack', t)}>
                      {t}{f.techStack.includes(t) && <X size={12} />}
                    </button>
                  ))}
                </div>
                <div className="ssc-add-row">
                  <input className="ssc-in" value={techNew} placeholder="Add another technology (e.g. Flutter)" maxLength={40}
                    onChange={(e) => setTechNew(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && techNew.trim()) { e.preventDefault(); if (!f.techStack.includes(techNew.trim())) set('techStack', [...f.techStack, techNew.trim()]); setTechNew('') } }} />
                  <button type="button" className="sc-btn" disabled={!techNew.trim()}
                    onClick={() => { if (!f.techStack.includes(techNew.trim())) set('techStack', [...f.techStack, techNew.trim()]); setTechNew('') }}><Plus size={14} /> Add</button>
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="ssc-f">
                <label>Target Users / Customers <Req /></label>
                <input className="ssc-in" value={f.targetUsers} maxLength={LIMIT.targetUsers} placeholder="e.g. Colleges, universities and facilities management teams" onChange={(e) => set('targetUsers', e.target.value)} />
              </div>
              <div className="ssc-f">
                <label>Value Proposition <Req /></label>
                <textarea className="ssc-in" rows={2} value={f.valueProposition} placeholder="Why will customers choose you? e.g. Automated, cost-effective and eco-friendly…" onChange={(e) => set('valueProposition', e.target.value)} />
                <Count v={f.valueProposition} max={LIMIT.valueProposition} />
              </div>
              <div className="ssc-2col">
                <div className="ssc-f">
                  <label>Revenue Model <Req /></label>
                  <select className="ssc-in" value={f.revenueModel} onChange={(e) => set('revenueModel', e.target.value)}>
                    <option value="">Select</option>
                    {[...new Set([...REVENUE_MODELS, ...(f.revenueModel ? [f.revenueModel] : [])])].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </div>
                <div className="ssc-f">
                  <label>Go-to-Market Strategy <Req /></label>
                  <select className="ssc-in" value={f.goToMarket} onChange={(e) => set('goToMarket', e.target.value)}>
                    <option value="">Select</option>
                    {[...new Set([...GTM_STRATEGIES, ...(f.goToMarket ? [f.goToMarket] : [])])].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </div>
              </div>
              <div className="ssc-f">
                <label>Expected Impact & Benefits <Req /></label>
                <div className="ssc-opts">
                  {impactOptions.map((x) => {
                    const on = f.impacts.includes(x)
                    return (
                      <label key={x} className={`ssc-opt${on ? ' is-on' : ''}`}>
                        <input type="checkbox" checked={on} onChange={() => toggle('impacts', x)} />
                        <span className="ssc-box" aria-hidden="true"><Check size={12} strokeWidth={3.5} /></span>
                        <span>{x}</span>
                      </label>
                    )
                  })}
                </div>
                {f.impacts.length > 0 && <div className="ssc-opts-count">{f.impacts.length} selected</div>}
                <div className="ssc-add-row">
                  <input className="ssc-in" value={impactNew} maxLength={120} placeholder="Add your own (e.g. Improved waste segregation accuracy)"
                    onChange={(e) => setImpactNew(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && impactNew.trim()) { e.preventDefault(); set('impacts', [...new Set([...f.impacts, impactNew.trim()])]); setImpactNew('') } }} />
                  <button type="button" className="sc-btn" disabled={!impactNew.trim()}
                    onClick={() => { set('impacts', [...new Set([...f.impacts, impactNew.trim()])]); setImpactNew('') }}><Plus size={14} /> Add</button>
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <div className="ssc-team">
              <div className="ssc-team-top">
                <div className="ssc-f" style={{ margin: 0, flex: 1, maxWidth: 420 }}>
                  <label>Team Name <Req /></label>
                  <input className="ssc-in" value={f.teamName} maxLength={80} placeholder="e.g. EcoBin Team" onChange={(e) => set('teamName', e.target.value)} />
                </div>
                <span className="ssc-team-size"><Users size={14} /> Team size <b>{team.length} / {MAX_TEAM}</b></span>
              </div>
              <table className="ssc-tt">
                <thead><tr><th style={{ width: 28 }}>#</th><th>Member</th><th>Email <span style={{ fontWeight: 500 }}>(optional)</span></th><th style={{ width: 170 }}>Role</th><th style={{ width: 44 }} /></tr></thead>
                <tbody>
                  {team.map((m, i) => {
                    const isMe = m.isLead || (!!me && m.email?.toLowerCase() === me)
                    return (
                      <tr key={i}>
                        <td>{i + 1}</td>
                        <td>
                          <input className="ssc-in" value={m.name} placeholder="Full name" onChange={(e) => setMember(i, { name: e.target.value })} />
                          {isMe && <span className="ssc-you">You</span>}
                        </td>
                        <td><input className="ssc-in" value={m.email || ''} placeholder="name@college.edu" disabled={m.isLead} onChange={(e) => setMember(i, { email: e.target.value })} /></td>
                        <td>
                          <select className="ssc-in" value={m.role} onChange={(e) => setMember(i, { role: e.target.value })}>
                            <option value="">Role</option>
                            {[...new Set([...TEAM_ROLES, ...(m.role ? [m.role] : [])])].map((r) => <option key={r}>{r}</option>)}
                          </select>
                        </td>
                        <td>{!m.isLead && <button type="button" className="sc-icon-btn is-danger" title="Remove" onClick={() => removeMember(i)}><Trash2 size={14} /></button>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <div style={{ textAlign: 'center', marginTop: 12 }}>
                <button type="button" className="sc-btn is-sm" disabled={team.length >= MAX_TEAM} onClick={addMember}><Plus size={14} /> Add Team Member</button>
              </div>
              <p className="sc-muted" style={{ fontSize: '.76rem', marginTop: 10 }}>Team members who sign in to Eklav with the email you add here can follow this idea too.</p>

              <div className="ssc-wdocs">
                <div className="ssc-wdocs-h">
                  <div>
                    <h4>Supporting Documents <span>(optional)</span></h4>
                    <p>Pitch deck, business plan, prototype screens or a demo video help Eklav AI and reviewers understand your idea.</p>
                  </div>
                </div>
                {idea
                  ? <DocUploader idea={idea} onChange={setIdea} canUpload compact />
                  : <div className="sc-empty">Save the draft first to attach documents.</div>}
              </div>

              <div role="region" className={`ssc-decl${f.declaration ? ' is-on' : ''}`} aria-labelledby="ssc-decl-h">
                <div className="ssc-decl-h">
                  <span className="ssc-decl-i"><ShieldCheck size={20} /></span>
                  <div>
                    <h4 id="ssc-decl-h">Declaration &amp; Consent <Req /></h4>
                    <p>Please read and confirm before submitting your idea for evaluation.</p>
                  </div>
                </div>
                <ul className="ssc-decl-list">
                  <li><CheckCircle2 size={15} /> This idea is the original work of our team.</li>
                  <li><CheckCircle2 size={15} /> The information provided is true and accurate.</li>
                  <li><CheckCircle2 size={15} /> We agree to the Eklav Startup Centre terms and review process.</li>
                </ul>
                <label className={`ssc-check ssc-decl-confirm${f.declaration ? ' is-on' : ''}`}>
                  <input type="checkbox" checked={f.declaration} onChange={(e) => set('declaration', e.target.checked)} />
                  <span className="ssc-box" aria-hidden="true"><Check size={12} strokeWidth={3.5} /></span>
                  <span>I, on behalf of <b>{f.teamName.trim() || 'my team'}</b>, confirm the above declaration.</span>
                </label>
                <div className="ssc-decl-next"><Info size={14} /> After you submit, Eklav AI evaluates the idea within a few seconds and your college reviews it. You can’t edit it unless changes are requested.</div>
              </div>
            </div>
          )}

          <div className="ssc-wiz-foot">
            {notice && <span className="sc-badge t-green" style={{ marginRight: 'auto', alignSelf: 'center' }}><Check size={12} /> {notice}</span>}
            {step === 0
              ? <button type="button" className="sc-btn" disabled={!!busy} onClick={() => navigate(BASE)}>Cancel</button>
              : <button type="button" className="sc-btn" disabled={!!busy} onClick={() => { setErr(''); setStep(step - 1) }}><ArrowLeft size={15} /> Back</button>}
            <button type="button" className="sc-btn" disabled={!!busy} onClick={saveDraft}>
              {busy === 'save' ? <Loader2 size={15} className="sc-spin" /> : <Save size={15} />} Save Draft</button>
            {step < 3
              ? <button type="button" className="sc-btn is-primary" disabled={!!busy} onClick={next}>
                  {busy === 'next' ? <Loader2 size={15} className="sc-spin" /> : null} Next: {STEPS[step + 1].label} <ArrowRight size={15} /></button>
              : <button type="button" className="sc-btn is-primary" disabled={!!busy} onClick={submit}>
                  {busy === 'submit' ? <Loader2 size={15} className="sc-spin" /> : <Rocket size={15} />} {idea?.stage === 'changes_requested' ? 'Resubmit Idea' : 'Submit Startup Idea'}</button>}
          </div>
        </div>
      </div>
    </Page>
  )
}

function stepOf(k: string) { return ['title', 'shortDescription'].includes(k) ? 0 : ['problem', 'solution'].includes(k) ? 1 : ['targetUsers', 'valueProposition'].includes(k) ? 2 : 3 }
function labelOf(k: string) {
  return ({ title: 'Title', shortDescription: 'Short description', problem: 'Problem statement', solution: 'Proposed solution', targetUsers: 'Target users', valueProposition: 'Value proposition' } as Record<string, string>)[k] || k
}

export default IdeaWizard
