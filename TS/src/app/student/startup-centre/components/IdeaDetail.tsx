/* Student → one startup idea: status, journey, AI evaluation report, documents, team, feedback and build progress */
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Bot, CalendarDays, CheckCircle2, Code2, FilePen, Gauge, Link2, Loader2, Presentation, Rocket, Send, Target, TriangleAlert,
  Users, XCircle, PartyPopper, Award, LayoutGrid, FileText, MessagesSquare, TrendingUp, UserCheck, type LucideIcon,
} from 'lucide-react'
import { type Idea, STAGE_LABEL, fmtDate, fmtDateTime, useStartupApi } from '@/app/startup/startupShared'
import { AiReportView, FeedbackList, IdeaOverview, Journey, StageBadge, TeamList, Timeline } from '@/app/startup/StartupParts'
import { BASE, DomainTile, Page, PageHead } from './common'
import DocUploader from './DocUploader'
import MvpTab from './MvpTab'
import MentorReviewTab from './MentorReviewTab'
import IncubationTab from './IncubationTab'

type Tab = 'overview' | 'ai' | 'documents' | 'team' | 'feedback' | 'mvp' | 'mentor' | 'incubation' | 'progress'

const IdeaDetail = () => {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const { api } = useStartupApi()
  const navigate = useNavigate()
  const [idea, setIdea] = useState<Idea | null>(null)
  const [err, setErr] = useState('')
  const asked = params.get('tab') as Tab | null
  const [tab, setTab] = useState<Tab>(params.get('submitted') ? 'ai' : asked && ['overview', 'ai', 'documents', 'team', 'feedback', 'mvp', 'mentor', 'incubation', 'progress'].includes(asked) ? asked : 'overview')
  const [retrying, setRetrying] = useState(false)
  const [justSubmitted] = useState(!!params.get('submitted'))

  const load = () => api<{ data: Idea }>(`/ideas/${id}`).then(({ data }) => setIdea(data)).catch((e) => setErr(e.message))
  useEffect(() => { load() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // while the team is building, land on Build MVP (unless a tab was asked for)
  const landed = useRef(false)
  useEffect(() => {
    if (!idea || landed.current) return
    landed.current = true
    if (!asked && !params.get('submitted') && idea.mvp && idea.stage === 'build_mvp') setTab('mvp')
    if (!asked && !params.get('submitted') && idea.mentorReview && idea.stage === 'mentor_review') setTab('mentor')
    if (!asked && !params.get('submitted') && idea.incubation && ['incubation', 'launched'].includes(idea.stage)) setTab('incubation')
  }, [idea]) // eslint-disable-line react-hooks/exhaustive-deps

  // poll while Eklav AI works
  const running = !!idea?.aiRunning
  useEffect(() => {
    if (!running) return
    const t = setInterval(load, 3000)
    return () => clearInterval(t)
  }, [running]) // eslint-disable-line react-hooks/exhaustive-deps

  const retry = async () => {
    setRetrying(true)
    try { const { data } = await api<{ data: Idea }>(`/ideas/${id}/evaluate`, { method: 'POST' }); setIdea(data) } catch (e: any) { setErr(e.message) } finally { setRetrying(false) }
  }

  if (err && !idea) return <Page><PageHead back={BASE} title="Startup Idea" /><div className="ssc-err">{err}</div></Page>
  if (!idea) return <Page><div className="ssc-loading"><Loader2 size={30} className="sc-spin" /></div></Page>

  const owner = idea.access === 'owner'
  const tabs: { k: Tab; label: string; icon: LucideIcon; n?: number }[] = [
    { k: 'overview', label: 'Overview', icon: LayoutGrid },
    { k: 'ai', label: 'AI Evaluation', icon: Bot },
    { k: 'documents', label: 'Documents', icon: FileText, n: idea.documents.length },
    { k: 'team', label: 'Team', icon: Users, n: idea.team.length },
    { k: 'feedback', label: 'Feedback & Discussion', icon: MessagesSquare, n: idea.feedback.length },
    ...(idea.mvp ? [{ k: 'mvp' as Tab, label: 'Build MVP', icon: Code2 }] : []),
    ...(idea.mentorReview ? [{ k: 'mentor' as Tab, label: 'Mentor Review', icon: UserCheck }] : []),
    ...(idea.incubation ? [{ k: 'incubation' as Tab, label: 'Incubation', icon: Rocket }] : []),
    { k: 'progress', label: 'Progress', icon: TrendingUp },
  ]

  return (
    <Page>
      <PageHead back={BASE} title={<span className="ssc-crumb">Startup Centre <span>›</span> {idea.title}</span>}
        subtitle={idea.access === 'member' ? `You are a team member · led by ${idea.studentName}` : undefined} />

      {justSubmitted && idea.stage !== 'draft' && (
        <div className="ssc-note is-info"><PartyPopper size={18} /><div><b>Idea submitted!</b>Eklav AI is evaluating it now. After that, your college reviews the report and decides the next step.</div></div>
      )}
      {idea.stage === 'changes_requested' && (
        <div className="ssc-note is-warn">
          <TriangleAlert size={18} />
          <div><b>Changes requested by your reviewer</b>{idea.changesRequested}</div>
          {owner && <button type="button" className="sc-btn is-orange is-sm" onClick={() => navigate(`${BASE}/submit?id=${idea._id}`)}><FilePen size={14} /> Edit & Resubmit</button>}
        </div>
      )}
      {idea.stage === 'rejected' && (
        <div className="ssc-note is-red"><XCircle size={18} /><div><b>This idea was not selected</b>{idea.rejectReason}</div></div>
      )}
      {idea.stage === 'incubation' && !idea.incubation && (
        <div className="ssc-note is-info"><Rocket size={18} /><div><b>Congratulations — your startup is in Eklav incubation!</b>Keep posting progress updates; the Eklav team will reach out with next steps.</div></div>
      )}
      {idea.recommended && !['incubation', 'launched'].includes(idea.stage) && (
        <div className="ssc-note is-info"><Award size={18} /><div><b>Recommended for incubation</b>{idea.recommendedByName ? `${idea.recommendedByName} recommended` : 'Your college recommended'} this idea to the Eklav incubation team.</div></div>
      )}

      <div className="ssc-top">
        <div className="ssc-card">
          <div className="ssc-top-main">
            <DomainTile domain={idea.domain} large />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <h2>{idea.title}</h2>
                <StageBadge stage={idea.stage} running={idea.aiRunning} />
              </div>
              <div className="ssc-top-meta">
                {idea.submittedAt && <span>Submitted on: <b>{fmtDate(idea.submittedAt)}</b></span>}
                {idea.startupCode && <span>Startup ID: <b>{idea.startupCode}</b></span>}
                {idea.teamName && <span>Team: <b>{idea.teamName}</b></span>}
              </div>
              <div className="sc-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {idea.domain && <span className="sc-badge t-green">{idea.domain}</span>}
                {idea.techStack.slice(0, 5).map((t) => <span key={t} className="sc-chip">{t}</span>)}
              </div>
              {idea.shortDescription && <p className="sc-muted" style={{ margin: '10px 0 0', fontSize: '.86rem', lineHeight: 1.55 }}>{idea.shortDescription}</p>}
            </div>
          </div>
          <div style={{ marginTop: 20 }}><Journey stage={idea.stage} aiRunning={idea.aiRunning} history={idea.history} /></div>
        </div>
        <div className="ssc-card ssc-facts">
          <div className="ssc-fact"><Users size={18} /><div>Team Size<b>{idea.team.length} Member{idea.team.length === 1 ? '' : 's'}</b></div></div>
          <div className="ssc-fact"><CalendarDays size={18} /><div>Submitted On<b>{fmtDate(idea.submittedAt)}</b></div></div>
          <div className="ssc-fact"><Gauge size={18} /><div>Current Stage<b>{STAGE_LABEL[idea.stage]}</b></div></div>
          <div className="ssc-fact"><Bot size={18} /><div>AI Score<b>{idea.ai?.score != null && !idea.aiRunning ? `${idea.ai.score} / 100 · ${idea.ai.verdict}` : idea.aiRunning ? 'Evaluating…' : '—'}</b></div></div>
          <div className="ssc-fact"><Target size={18} /><div>Innovation Score<b>{idea.xp} XP</b></div></div>
        </div>
      </div>

      <div className="ssc-card">
        <div className="ssc-dtabs" role="tablist" aria-label="Idea sections" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(max-content, 1fr))` }}>
          {tabs.map((t) => (
            <button type="button" role="tab" aria-selected={tab === t.k} key={t.k} className={tab === t.k ? 'is-on' : ''} onClick={() => setTab(t.k)}>
              <t.icon size={16} /><span className="ssc-dtab-l">{t.label}</span>{t.n ? <span className="ssc-dtab-n">{t.n}</span> : null}
            </button>
          ))}
        </div>
        {err && <div className="ssc-err">{err}</div>}
        {tab === 'overview' && <IdeaOverview idea={idea} />}
        {tab === 'ai' && <AiReportView idea={idea} onRetry={idea.canRetryAi ? retry : undefined} retrying={retrying} />}
        {tab === 'documents' && <DocumentsTab idea={idea} onChange={setIdea} />}
        {tab === 'team' && (
          <TeamList team={idea.team} teamName={idea.teamName}
            onAdd={idea.canManageTeam ? async (m) => { const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/team`, { method: 'POST', json: m }); setIdea(data) } : undefined}
            onRemove={idea.canManageTeam ? async (i) => { const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/team/${i}`, { method: 'DELETE' }); setIdea(data) } : undefined} />
        )}
        {tab === 'feedback' && <FeedbackTab idea={idea} onChange={setIdea} />}
        {tab === 'mvp' && idea.mvp && <MvpTab idea={idea} onChange={setIdea} onOpenFeedback={() => setTab('feedback')} />}
        {tab === 'mentor' && idea.mentorReview && <MentorReviewTab idea={idea} onChange={setIdea} onGoto={setTab} />}
        {tab === 'incubation' && idea.incubation && <IncubationTab idea={idea} onChange={setIdea} />}
        {tab === 'progress' && <ProgressTab idea={idea} onChange={setIdea} />}
      </div>
    </Page>
  )
}

const DocumentsTab = ({ idea, onChange }: { idea: Idea; onChange: (i: Idea) => void }) => (
  <DocUploader idea={idea} onChange={onChange}
    canUpload={idea.canUploadDocs ?? (['owner', 'member'].includes(idea.access) && !['rejected', 'launched'].includes(idea.stage))} />
)

const FeedbackTab = ({ idea, onChange }: { idea: Idea; onChange: (i: Idea) => void }) => {
  const { api } = useStartupApi()
  const team = idea.access === 'owner' || idea.access === 'member'
  const send = async (text: string) => {
    const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/feedback`, { method: 'POST', json: { text } })
    onChange(data)
  }
  const reply = async (fid: string, text: string) => {
    const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/feedback/${fid}/replies`, { method: 'POST', json: { text } })
    onChange(data)
  }
  return (
  <div style={{ display: 'grid', gap: 16 }}>
    <FeedbackList items={idea.feedback} viewer="team"
      onSend={team && idea.stage !== 'draft' ? send : undefined}
      onReply={team && idea.stage !== 'draft' ? reply : undefined}
      hint="your team and the reviewers see this"
      emptyText={team ? 'Start the discussion — ask your college reviewers, the Eklav team or mentors a question. Their feedback and replies appear here.' : undefined} />
    {!!idea.sessions?.length && (
      <div>
        <h5 style={{ fontSize: '.92rem', fontWeight: 800, margin: '4px 0 10px' }}>Mentor Sessions</h5>
        <div className="ssc-sessions">
          {idea.sessions.map((s) => (
            <div key={s._id} className="ssc-session">
              <div>
                <b>{s.mentorName} · {s.topic}</b>
                <small>{s.status === 'scheduled' ? `Scheduled for ${fmtDateTime(s.scheduledAt)}` : s.status === 'completed' ? `Completed ${fmtDate(s.completedAt)}` : s.status === 'requested' ? 'Waiting for the Eklav team to schedule' : 'Cancelled'}</small>
              </div>
              <div className="ssc-session-a">
                <span className={`sc-badge t-${s.status === 'completed' ? 'green' : s.status === 'scheduled' ? 'blue' : s.status === 'requested' ? 'amber' : 'muted'}`}>{s.status}</span>
                {s.meetingLink && <a className="sc-btn is-primary is-sm" href={s.meetingLink} target="_blank" rel="noreferrer">Join</a>}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
  )
}

const ProgressTab = ({ idea, onChange }: { idea: Idea; onChange: (i: Idea) => void }) => {
  const { api } = useStartupApi()
  const [links, setLinks] = useState({ mvpUrl: idea.mvpUrl, repoUrl: idea.repoUrl, demoUrl: idea.demoUrl })
  const [update, setUpdate] = useState('')
  const [busy, setBusy] = useState<'' | 'links' | 'update'>('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const saveLinks = async () => {
    setBusy('links'); setErr('')
    try { const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}`, { method: 'PUT', json: links }); onChange(data); setLinks({ mvpUrl: data.mvpUrl, repoUrl: data.repoUrl, demoUrl: data.demoUrl }); setMsg('Links saved'); setTimeout(() => setMsg(''), 2500) }
    catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }
  const post = async () => {
    if (!update.trim()) return
    setBusy('update'); setErr('')
    try { const { data } = await api<{ data: Idea }>(`/ideas/${idea._id}/updates`, { method: 'POST', json: { text: update } }); onChange(data); setUpdate('') }
    catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div>
        <div style={{ fontWeight: 800, fontSize: '.92rem', marginBottom: 14 }}>Project Progress</div>
        <div><Journey stage={idea.stage} aiRunning={idea.aiRunning} history={idea.history} compact /></div>
      </div>

      {err && <div className="ssc-err">{err}</div>}

      {idea.canBuild && (
        <div className="ssc-card" style={{ boxShadow: 'none' }}>
          <div className="ssc-card-h"><h3 style={{ fontSize: '.95rem' }}><Link2 size={16} style={{ verticalAlign: -3 }} /> MVP & Links</h3>
            {msg && <span className="sc-badge t-green" style={{ marginLeft: 'auto' }}><CheckCircle2 size={11} /> {msg}</span>}</div>
          <div className="ssc-2col" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            <div className="ssc-f"><label><Rocket size={13} /> Live MVP URL</label><input className="ssc-in" value={links.mvpUrl} placeholder="https://…" onChange={(e) => setLinks({ ...links, mvpUrl: e.target.value })} /></div>
            <div className="ssc-f"><label><Code2 size={13} /> Source code (GitHub)</label><input className="ssc-in" value={links.repoUrl} placeholder="https://github.com/…" onChange={(e) => setLinks({ ...links, repoUrl: e.target.value })} /></div>
            <div className="ssc-f"><label><Presentation size={13} /> Demo video</label><input className="ssc-in" value={links.demoUrl} placeholder="https://youtu.be/…" onChange={(e) => setLinks({ ...links, demoUrl: e.target.value })} /></div>
          </div>
          <button type="button" className="sc-btn is-sm" disabled={busy === 'links'} onClick={saveLinks}>{busy === 'links' && <Loader2 size={13} className="sc-spin" />} Save links</button>
        </div>
      )}

      <div className="ssc-row" style={{ marginBottom: 0 }}>
        <div>
          <h5 style={{ fontSize: '.92rem', fontWeight: 800, margin: '0 0 10px' }}>Build Updates</h5>
          {idea.canBuild && (
            <div className="ssc-add-row" style={{ marginBottom: 12, marginTop: 0 }}>
              <input className="ssc-in" value={update} maxLength={2000} placeholder="What did the team achieve this week?" onChange={(e) => setUpdate(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && post()} />
              <button type="button" className="sc-btn is-primary" disabled={!update.trim() || busy === 'update'} onClick={post}>
                {busy === 'update' ? <Loader2 size={14} className="sc-spin" /> : <Send size={14} />} Post</button>
            </div>
          )}
          {idea.updates.length ? (
            <div className="sc-timeline">
              {idea.updates.map((u) => (
                <div key={u._id} className="sc-tl"><span className="sc-tl-dot"><CheckCircle2 size={11} /></span><div><b>{u.text}</b><small>{fmtDateTime(u.at)}</small></div></div>
              ))}
            </div>
          ) : <div className="sc-empty">{idea.canBuild ? 'Share your first progress update — reviewers and mentors follow these.' : 'No updates yet.'}</div>}
        </div>
        <div>
          <h5 style={{ fontSize: '.92rem', fontWeight: 800, margin: '0 0 10px' }}>Activity</h5>
          <Timeline history={idea.history} />
        </div>
      </div>
    </div>
  )
}

export default IdeaDetail
