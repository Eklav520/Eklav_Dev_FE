/* Innovation Hub → Startup Centre, reviewer side.
   mode "college": institute admin / faculty admin review their own students' ideas (faculty: assigned students).
   mode "eklav": Eklav admin sees every college, decides incubation and launch, and runs mentors and events. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { FaRocket, FaLightbulb, FaRobot, FaClipboardCheck, FaStar, FaSpinner, FaTimes, FaColumns, FaChartBar, FaUserTie, FaCalendarAlt, FaListUl, FaCalendarCheck, FaBook, FaPlayCircle } from 'react-icons/fa'
import { AdminPage, AdminSelect, PageHeader, StatCards } from '@/components/admin-ui'
import { type Idea, type IdeaLight, useStartupApi } from '../startupShared'
import { EvaluationsTable, PipelineBoard } from './IdeasBoard'
import ReviewDialog from './ReviewDialog'
import ReviewAnalytics from './ReviewAnalytics'
import { MentorsPanel, SessionsPanel, type Institute } from './MentorsAdmin'
import { EventsPanel } from './EventsAdmin'
import { HowVideoDialog, ResourcesPanel } from './ResourcesAdmin'
import '../startup.css'
import './review.css'

type Section = 'evaluations' | 'pipeline' | 'analytics' | 'mentors' | 'sessions' | 'events' | 'resources'

const toLight = (i: Idea): Partial<IdeaLight> => ({
  stage: i.stage, stageLabel: i.stageLabel, aiRunning: i.aiRunning, aiScore: i.ai?.score ?? null, aiVerdict: i.ai?.verdict || '',
  recommended: i.recommended, feedbackCount: i.feedback.length, title: i.title, updatedAt: new Date().toISOString(),
})

const StartupReviewCentre = ({ mode }: { mode: 'college' | 'eklav' }) => {
  const { api, user } = useStartupApi()
  const [rows, setRows] = useState<IdeaLight[] | null>(null)
  const [stagesAllowed, setStagesAllowed] = useState<string[]>([])
  const [institutes, setInstitutes] = useState<Institute[]>([])
  const [instituteId, setInstituteId] = useState('')
  const [error, setError] = useState('')
  const [section, setSection] = useState<Section>('pipeline')
  const [howOpen, setHowOpen] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)

  const load = useCallback(() =>
    api<{ data: IdeaLight[]; stagesAllowed: string[]; institutes: Institute[] }>(`/review/ideas${instituteId ? `?instituteId=${instituteId}` : ''}`)
      .then(j => { setRows(j.data); setStagesAllowed(j.stagesAllowed || []); if (j.institutes?.length) setInstitutes(j.institutes) })
      .catch(e => { setError(e.message); setRows([]) }),
  [api, instituteId])

  useEffect(() => { if (user?.token) load() }, [load, user?.token])

  // keep AI scores fresh while any idea is still being evaluated
  const evaluating = !!rows?.some(r => r.aiRunning)
  useEffect(() => {
    if (!evaluating) return
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [evaluating, load])

  const stats = useMemo(() => {
    const r = rows || []
    const scored = r.filter(x => x.aiScore != null)
    return {
      total: r.length,
      waiting: r.filter(x => ['ai_evaluated', 'under_review'].includes(x.stage)).length,
      avg: scored.length ? Math.round(scored.reduce((a, x) => a + (x.aiScore || 0), 0) / scored.length) : null,
      approved: r.filter(x => ['build_mvp', 'mentor_review', 'incubation', 'launched'].includes(x.stage)).length,
      recommended: r.filter(x => x.recommended).length,
    }
  }, [rows])

  const onChanged = (i: Idea) => setRows(list => (list || []).map(r => r._id === i._id ? { ...r, ...toLight(i) } : r))

  const sections: { value: Section; label: string; icon: typeof FaListUl }[] = [
    { value: 'pipeline', label: 'Pipeline', icon: FaColumns },
    { value: 'evaluations', label: 'AI Evaluations', icon: FaListUl },
    { value: 'analytics', label: 'Analytics', icon: FaChartBar },
    ...(mode === 'eklav' ? [{ value: 'mentors' as Section, label: 'Mentors', icon: FaUserTie }] : []),
    { value: 'sessions', label: 'Mentor Sessions', icon: FaCalendarCheck },
    { value: 'events', label: 'Pitch & Events', icon: FaCalendarAlt },
    ...(mode === 'eklav' ? [{ value: 'resources' as Section, label: 'Resources', icon: FaBook }] : []),
  ]
  const ideaSection = ['evaluations', 'pipeline', 'analytics'].includes(section)

  return (
    <AdminPage className="sc-dark">
      <PageHeader
        icon={FaRocket}
        title={mode === 'eklav' ? 'Startup Centre' : 'Startup Ideas'}
        subtitle={mode === 'eklav'
          ? 'Every college’s startup ideas: AI evaluation, review, incubation and launch. Mentors and pitch events live here too.'
          : 'Your students’ startup ideas, scored by Eklav AI. Review them, ask for changes, approve the best and recommend them to Eklav for incubation.'}
        actions={mode === 'eklav' ? (
          <>
            {institutes.length > 0 && ideaSection && (
              <AdminSelect label="College" prefix="College:" value={instituteId} onChange={v => { setInstituteId(v); setRows(null) }}
                options={[{ value: '', label: 'All colleges' }, ...institutes.map(i => ({ value: i._id, label: i.name }))]} />
            )}
            <button type="button" className="aui-btn" onClick={() => setHowOpen(true)} title="The explainer video students see in How it works">
              <FaPlayCircle size={12} /> How it works
            </button>
          </>
        ) : undefined}
      />
      {howOpen && <HowVideoDialog api={api} onClose={() => setHowOpen(false)} />}

      <nav className="scr-nav" role="tablist" aria-label="Startup Centre sections">
        {sections.map(({ value, label, icon: Icon }) => (
          <button key={value} type="button" role="tab" aria-selected={section === value} className={section === value ? 'is-active' : ''} onClick={() => setSection(value)}>
            <Icon size={13} /> {label}
            {value === 'evaluations' && stats.waiting > 0 && <span title="Awaiting decision">{stats.waiting}</span>}
          </button>
        ))}
      </nav>

      {error && <div className="aui-alert"><span>{error}</span><button type="button" className="aui-alert-close" onClick={() => setError('')}><FaTimes size={11} /></button></div>}

      {ideaSection && section !== 'analytics' && (
              <StatCards loading={!rows} items={[
                { label: 'Ideas submitted', value: stats.total, icon: FaLightbulb, tone: 'orange' },
                { label: 'Awaiting decision', value: stats.waiting, icon: FaClipboardCheck, tone: 'amber', hint: evaluating ? <><FaSpinner className="aui-spin" size={9} /> AI evaluating…</> : undefined },
                { label: 'Average AI score', value: stats.avg != null ? `${stats.avg}/100` : '—', icon: FaRobot, tone: 'purple' },
                { label: 'Approved', value: stats.approved, icon: FaRocket, tone: 'green' },
                { label: mode === 'eklav' ? 'Recommended by colleges' : 'Recommended to Eklav', value: stats.recommended, icon: FaStar, tone: 'blue' },
              ]} />
      )}

      {ideaSection && !rows && <div className="aui-card"><div className="aui-empty"><FaSpinner className="aui-spin" /> Loading ideas…</div></div>}
      {section === 'evaluations' && rows && <EvaluationsTable rows={rows} role={mode} onOpen={setOpenId} />}
      {section === 'pipeline' && rows && <PipelineBoard rows={rows} role={mode} onOpen={setOpenId} />}
      {section === 'analytics' && <ReviewAnalytics api={api} role={mode} instituteId={instituteId} onOpen={setOpenId} />}
      {section === 'mentors' && mode === 'eklav' && <MentorsPanel api={api} institutes={institutes} />}
      {section === 'sessions' && <SessionsPanel api={api} role={mode} />}
      {section === 'resources' && mode === 'eklav' && <ResourcesPanel api={api} />}
      {section === 'events' && <EventsPanel api={api} role={mode} institutes={institutes} onOpenIdea={setOpenId} />}

      {openId && <ReviewDialog id={openId} api={api} role={mode} stagesAllowed={stagesAllowed} onClose={() => setOpenId(null)} onChanged={onChanged}
        onAddMentors={mode === 'eklav' ? () => { setOpenId(null); setSection('mentors') } : undefined} />}
    </AdminPage>
  )
}

export default StartupReviewCentre
