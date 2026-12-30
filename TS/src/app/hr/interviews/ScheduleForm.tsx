import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { FiSearch, FiX } from 'react-icons/fi'
import CandidatePicker from './CandidatePicker'
import { TYPES, dateInput, startFor, type OverviewRow, type ScheduleStart, type TeamMember } from './types'

interface Props {
  start: ScheduleStart
  baseURL: string
  token: string
  onClose: () => void
  onSaved: () => void
}

const ScheduleForm = ({ start, baseURL, token, onClose, onSaved }: Props) => {
  const [form, setForm] = useState(start)
  const [candidates, setCandidates] = useState<OverviewRow[]>([])
  const [team, setTeam] = useState<TeamMember[] | null>(null)
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const moving = !!start.interviewId
  const set = (changes: Partial<ScheduleStart>) => setForm(f => ({ ...f, ...changes }))

  useEffect(() => {
    const controller = new AbortController()
    const get = (path: string) => fetch(`${baseURL}${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
    const failed = () => { if (!controller.signal.aborted) setError('Could not load the candidates or team members. Close the form and try again.') }
    get('/team-members').then(d => setTeam((Array.isArray(d) ? d : []).filter((m: TeamMember) => m.status === 'Active'))).catch(failed)
    if (!start.interviewId) {
      get('/hr/candidates-overview?pageSize=5000')
        .then(d => setCandidates((d.rows || []).filter((r: OverviewRow) => r.statusCategory !== 'Rejected' && r.statusCategory !== 'Joined')))
        .catch(failed)
    }
    return () => controller.abort()
  }, [baseURL, token, start.interviewId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const pick = (id: string) => {
    const c = candidates.find(r => r._id === id)
    const { interviewers, date, time, durationMinutes, meetingLink } = form
    setForm({ ...startFor(c, c?.currentStage), interviewers, date, time, durationMinutes, meetingLink })
  }
  const toggle = (m: { _id: string; name: string }) => set({
    interviewers: form.interviewers.some(p => p._id === m._id)
      ? form.interviewers.filter(p => p._id !== m._id)
      : [...form.interviewers, { _id: m._id, name: m.name }],
  })

  const save = async () => {
    if (!form.candidateName.trim() || !form.date || !form.time) return setError('Choose a candidate, a date and a time.')
    setSaving(true)
    setError('')
    try {
      const { interviewId, interviewers, date, time, ...rest } = form
      const res = await fetch(`${baseURL}/interviews${interviewId ? `/${interviewId}` : ''}`, {
        method: interviewId ? 'PUT' : 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...rest,
          candidateId: rest.candidateId || null,
          jobId: rest.jobId || null,
          interviewerIds: interviewers.map(p => p._id),
          scheduledAt: new Date(`${date}T${time}`).toISOString(),
        }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Could not save the interview. Try again.')
      onSaved()
    } catch (e: any) {
      setError(e.message)
      setSaving(false)
    }
  }

  const shown = (team || []).filter(m => m.name.toLowerCase().includes(search.trim().toLowerCase()))

  return createPortal(
    <div className="hrc hrc-modal" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="hri-form" role="dialog" aria-modal="true" aria-label={moving ? 'Reschedule interview' : 'Schedule interview'}>
        <div className="hrc-modal-head">
          <div>
            <h2>{moving ? 'Reschedule interview' : 'Schedule interview'}</h2>
            <p>{moving ? [form.candidateName, form.jobTitle].filter(Boolean).join(', ') : 'Choose the candidate, the round and the time.'}</p>
          </div>
          <button type="button" className="hrc-icon" onClick={onClose} aria-label="Close"><FiX size={18} /></button>
        </div>

        <div className="hrc-form">
          {error && <div className="hrc-error" role="alert">{error}</div>}
          {!moving && (
            <div className="hri-team">
              <h4 id="hri-pick-label">Candidate</h4>
              <CandidatePicker candidates={candidates} value={{ id: form.candidateId, name: form.candidateName, email: form.candidateEmail, jobTitle: form.jobTitle }} onPick={pick} />
              {!form.candidateId && <input value={form.candidateName} onChange={e => set({ candidateName: e.target.value })} placeholder="Candidate name" aria-label="Candidate name" />}
            </div>
          )}
          <div className="hrc-form-2 hri-slot">
            <label>Round
              <select value={form.interviewType} onChange={e => set({ interviewType: e.target.value })}>
                {TYPES.map(t => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label>Duration
              <select value={form.durationMinutes} onChange={e => set({ durationMinutes: e.target.value })}>
                {[...new Set(['15', '30', '45', '60', '90', '120', form.durationMinutes])].sort((a, b) => +a - +b).map(m => <option key={m} value={m}>{m} minutes</option>)}
              </select>
            </label>
            <label>Date
              <input type="date" min={dateInput(new Date())} value={form.date} onChange={e => set({ date: e.target.value })} />
            </label>
            <label>Time
              <input type="time" value={form.time} onChange={e => set({ time: e.target.value })} />
            </label>
          </div>
          <label>Meeting link
            <input value={form.meetingLink} onChange={e => set({ meetingLink: e.target.value })} placeholder="https://meet.google.com/…  Leave empty for in person" />
          </label>

          <div className="hri-team">
            <h4>Interviewers</h4>
            {form.interviewers.length > 0 && (
              <div className="hri-picked">
                {form.interviewers.map(p => <button key={p._id} type="button" onClick={() => toggle(p)} aria-label={`Remove ${p.name}`}>{p.name} <FiX size={12} /></button>)}
              </div>
            )}
            {team?.length === 0 ? <p>No active team members yet. Add them on the Team page first.</p> : (
              <>
                <div className="hrc-search">
                  <FiSearch size={14} />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search team members" aria-label="Search team members" />
                </div>
                <div className="hri-team-list">
                  {shown.map(m => (
                    <label key={m._id}>
                      <input type="checkbox" checked={form.interviewers.some(p => p._id === m._id)} onChange={() => toggle(m)} />
                      <span>{m.name}<small>{[m.role, m.department].filter(Boolean).join(', ')}</small></span>
                    </label>
                  ))}
                  {team && !shown.length && <p>No team member matches.</p>}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="hrc-panel-foot">
          <button type="button" className="hrc-btn" onClick={onClose}>Cancel</button>
          <button type="button" className="hrc-btn hrc-btn-primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : moving ? 'Save new time' : 'Schedule interview'}</button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default ScheduleForm
