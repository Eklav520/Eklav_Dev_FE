import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  FiAward, FiBookOpen, FiBriefcase, FiCalendar, FiCheck, FiCheckCircle, FiCode, FiDownload, FiExternalLink, FiMail, FiPhone, FiTool, FiUser, FiX, FiXCircle,
} from 'react-icons/fi'
import StudentProgressView from '@/components/dashboard/StudentProgressView'
import type { Report } from '@/components/dashboard/studentReportData'
import { Empty, Fact, InfoRow, fileUrl } from '../components/profileParts'
import {
  collegeFullName, formatDate, initials, plural, statusClass,
  type Candidate, type CandidateStatus, type JobOption,
} from './types'

interface StudentProfile {
  fullName?: string
  email?: string
  phoneNo?: string
  profileImage?: string
  resume?: string
  department?: string
  joiningYear?: string
  batch?: string
  education?: string[]
  aboutMe?: string | null
  certifications?: string[]
  certificationNames?: string[]
  skills?: string[]
  completion?: number
  rank?: number | null
  rankTotal?: number | null
  overallRank?: number | null
  overallRankTotal?: number | null
}

/** A card beside the overall ring, laid out like the ones on the student dashboard. */
const StatCard = ({ tone, icon, label, value, note }: { tone: string; icon: ReactNode; label: string; value: ReactNode; note: ReactNode }) => (
  <div className={`hrc-stat hrc-stat-${tone}`}>
    <div>{icon}</div>
    <div><div>{label}</div><div>{value}</div><div>{note}</div></div>
  </div>
)

const rankText = (rank?: number | null, total?: number | null) =>
  rank ? <><b>#{rank.toLocaleString('en-IN')}</b>{total ? ` / ${total.toLocaleString('en-IN')}` : ''}</> : <b>—</b>

interface Props {
  candidate: Candidate
  job?: JobOption
  busy: boolean
  error: string
  baseURL: string
  token: string
  onClose: () => void
  onStatus: (c: Candidate, s: CandidateStatus) => void
  onShortlistFromPool: (c: Candidate) => void
  onSchedule: (c: Candidate) => void
}

const CandidateProfile = ({ candidate: c, job, busy, error, baseURL, token, onClose, onStatus, onShortlistFromPool, onSchedule }: Props) => {
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [report, setReport] = useState<Report | null>(null)
  const [photoFailed, setPhotoFailed] = useState(false)
  const [profileReady, setProfileReady] = useState(!c.studentId)
  const [reportReady, setReportReady] = useState(!c.studentId)
  const loading = !profileReady || !reportReady // shown all at once, not piece by piece

  useEffect(() => {
    setProfile(null)
    setReport(null)
    setPhotoFailed(false)
    setProfileReady(!c.studentId)
    setReportReady(!c.studentId)
    if (!c.studentId) return
    const controller = new AbortController()
    fetch(`${baseURL}/students/${c.studentId}/profile`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(setProfile)
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setProfileReady(true) })
    return () => controller.abort()
  }, [c.studentId, baseURL, token])

  // The same report the student sees on their own dashboard
  const fetchReport = useCallback(async (userId: string, from?: string, to?: string): Promise<Report | null> => {
    const params = new URLSearchParams({ userId, ...(from && { from }), ...(to && { to }) })
    const res = await fetch(`${baseURL}/api/institute/student-report?${params}`, { headers: { Authorization: `Bearer ${token}` } })
    const d = await res.json()
    if (!d.success) throw new Error(d.message || 'Could not load the progress')
    return d.report
  }, [baseURL, token])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const name = profile?.fullName || c.name
  const email = profile?.email || c.email
  const phone = c.phone || profile?.phoneNo
  const resume = fileUrl(baseURL, c.resumeUrl || profile?.resume)
  const skills = Array.from(new Map([...(c.skills || []), ...(profile?.skills || [])].map(s => [s.trim().toLowerCase(), s.trim()])).values()).filter(Boolean)
  const has = new Set(skills.map(s => s.toLowerCase()))
  const required = (job?.requiredSkills?.length ? job.requiredSkills : job?.skills || []).map(s => s.trim()).filter(Boolean)
  const matched = required.filter(s => has.has(s.toLowerCase()))
  const extra = skills.filter(s => !required.some(r => r.toLowerCase() === s.toLowerCase()))
  const batch = profile?.joiningYear || profile?.batch
  // Saved as "B Tech - CSE | JNTU | 2010-2014"
  const education = (profile?.education || []).map(e => e.split('|').map(p => p.trim()).filter(Boolean)).filter(e => e.length > 0)
  const certificates = (profile?.certifications || [])
    .map((path, i) => ({ url: fileUrl(baseURL, path), name: profile?.certificationNames?.[i]?.trim() || `Certificate ${i + 1}` }))
    .filter(k => k.url)
  const closed = c.status === 'Hired' || c.status === 'Rejected'

  const statCards = (
    <>
      <StatCard tone="amber" icon={<FiAward />} label="Rank"
        value={<dl><dt>College</dt><dd>{rankText(profile?.rank, profile?.rankTotal)}</dd><dt>Overall</dt><dd>{rankText(profile?.overallRank, profile?.overallRankTotal)}</dd></dl>}
        note="Updated every night" />
      <StatCard tone="green" icon={<FiCheckCircle />} label="Total score" value={c.score == null ? '—' : Math.round(c.score)} note="Out of 100, last 30 days" />
      <StatCard tone="orange" icon={<FiBookOpen />} label="Courses" value={report ? report.courses.length : '—'}
        note={report ? `${report.courses.filter(k => k.progress >= 100).length} completed` : 'Enrolled'} />
      <StatCard tone="blue" icon={<FiCode />} label="Code challenges" value={report ? report.codeStats.solved : '—'}
        note={report ? `Solved, of ${Object.values(report.codeStats.available).reduce((a, b) => a + b, 0).toLocaleString('en-IN')}` : 'Solved'} />
    </>
  )

  return createPortal(
    <div className="hrc hrc-panel-wrap">
      <div className="hrc-backdrop" onClick={onClose} />
      <div className="hrc-panel" role="dialog" aria-modal="true" aria-label={`Profile of ${name}`}>
        <div className="hrc-panel-head">
          {profile?.profileImage && !photoFailed
            ? <img className="hrc-avatar hrc-avatar-lg" src={fileUrl(baseURL, profile.profileImage)} alt="" onError={() => setPhotoFailed(true)} />
            : <div className="hrc-avatar hrc-avatar-lg">{initials(name)}</div>}
          <div className="hrc-grow">
            <h2>{name} <span className={statusClass(c.status)}>{c.status || 'Not applied'}</span>{c.selected && <span className="hrc-status hrc-status-hired">Already selected{c.selected.company && ` by ${c.selected.company}`}</span>}</h2>
            {c.college && (
              <p>{c.college.short && <span className="hrc-college">{c.college.short}</span>} {collegeFullName(c.college)}</p>
            )}
            <p className="hrc-contact">
              {email && <a href={`mailto:${email}`}><FiMail size={13} /> {email}</a>}
              {phone && <a href={`tel:${phone}`}><FiPhone size={13} /> {phone}</a>}
              {resume && <a href={resume} target="_blank" rel="noopener noreferrer"><FiDownload size={13} /> Resume</a>}
            </p>
          </div>
          <button type="button" className="hrc-icon" onClick={onClose} aria-label="Close"><FiX size={19} /></button>
        </div>

        <div className="hrc-panel-body">
          {error && <div className="hrc-error" role="alert">{error}</div>}

          {loading && <div className="hrc-loading" role="status"><span /> Loading {name.split(' ')[0]}'s profile and progress…</div>}
          <div className={`hrc-panel-content${loading ? ' is-loading' : ''}`}>
            {c.studentId ? (
              <StudentProgressView
                key={c.studentId}
                studentId={c.studentId}
                name={name}
                fetchReport={fetchReport}
                theme="light"
                title="Progress"
                subtitle="Every section since joining, month by month"
                heroAside={statCards}
                onLoaded={setReport}
                onReady={() => setReportReady(true)}
              />
            ) : (
              <div className="hrc-note">Added by HR without an Eklav account, so there is no progress to show.</div>
            )}

            {profile && (
              <InfoRow tone="#0ea5e9" icon={<FiUser />} title="About" note="In the student's own words">
                {profile.aboutMe?.trim() ? <div className="hrc-about">{profile.aboutMe.trim()}</div> : <Empty>No introduction written yet</Empty>}
              </InfoRow>
            )}

            {(profile || skills.length > 0 || required.length > 0) && (
              <InfoRow tone="#8b5cf6" icon={<FiTool />} title="Skills"
                note={required.length ? `Has ${matched.length} of ${required.length} skills needed for ${job?.title}` : plural(skills.length, 'skill')}>
                {required.length + skills.length ? (
                  <div className="hrc-chips">
                    {required.map(k => has.has(k.toLowerCase())
                      ? <span key={k} className="yes"><FiCheck size={12} /> {k}</span>
                      : <span key={k} className="no">{k} missing</span>)}
                    {extra.map(k => <span key={k}>{k}</span>)}
                  </div>
                ) : <Empty>No skills added yet</Empty>}
              </InfoRow>
            )}

            {profile && (
              <InfoRow tone="#f59e0b" icon={<FiAward />} title="Certifications" note={plural(certificates.length, 'certificate')}>
                {certificates.length ? (
                  <div className="hrc-certs">
                    {certificates.map((k, i) => (
                      <a key={i} href={k.url} target="_blank" rel="noopener noreferrer"><FiAward size={17} /><span title={k.name}>{k.name}</span><FiExternalLink size={13} /></a>
                    ))}
                  </div>
                ) : <Empty>No certificates uploaded yet</Empty>}
              </InfoRow>
            )}

            {profile && (
              <InfoRow tone="#10b981" icon={<FiBookOpen />} title="Education" note={[profile.department, batch && `Batch ${batch}`].filter(Boolean).join(', ')}>
                {education.length ? (
                  <ol className="hrc-education">
                    {education.map(([course, ...rest], i) => <li key={i}><strong>{course}</strong>{rest.length > 0 && <span>{rest.join(', ')}</span>}</li>)}
                  </ol>
                ) : <Empty>No education details added yet</Empty>}
              </InfoRow>
            )}

            {(c.hasApplied || c.experience) && (
              <InfoRow tone="#f2622f" icon={<FiBriefcase />} title={c.hasApplied ? 'Application' : 'Experience'} note={c.hasApplied ? (c.source === 'Referral' ? 'Added by HR' : 'Applied by the student') : ''}>
                <dl className="hrc-facts">
                  {c.hasApplied && <Fact label="Job">{c.jobTitle}</Fact>}
                  {c.hasApplied && <Fact label="Pipeline stage">{c.pipelineStage}</Fact>}
                  {c.hasApplied && <Fact label={c.source === 'Referral' ? 'Added on' : 'Applied on'}>{formatDate(c.appliedOn)}</Fact>}
                  {c.experience && <Fact label="Experience">{c.experience}</Fact>}
                  {c.hasApplied && c.location && <Fact label="Location">{c.location}</Fact>}
                </dl>
              </InfoRow>
            )}
          </div>
        </div>

        <div className="hrc-panel-foot">
          {!c.hasApplied ? (
            <>
              <span>This student has not applied to a job yet.</span>
              <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => onShortlistFromPool(c)}><FiCheckCircle size={15} /> Shortlist for a job</button>
            </>
          ) : (
            <>
              {c.status !== 'Rejected' && c.status !== 'Hired' && (
                <button type="button" className="hrc-btn hrc-btn-danger" disabled={busy} onClick={() => onStatus(c, 'Rejected')}><FiXCircle size={15} /> Reject</button>
              )}
              {(c.status === 'Applied' || c.status === 'Under Review' || c.status === 'Rejected') && (
                <button type="button" className="hrc-btn" disabled={busy} onClick={() => onStatus(c, 'Shortlisted')}><FiCheckCircle size={15} /> Shortlist</button>
              )}
              {!closed && (
                <button type="button" className="hrc-btn hrc-btn-primary" disabled={busy} onClick={() => onSchedule(c)}><FiCalendar size={15} /> Schedule interview</button>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

export default CandidateProfile
