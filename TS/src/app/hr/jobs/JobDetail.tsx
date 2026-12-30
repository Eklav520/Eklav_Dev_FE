import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { FiBriefcase, FiCheckCircle, FiCreditCard, FiEdit2, FiFileText, FiInfo, FiRotateCcw, FiTool, FiUsers, FiX } from 'react-icons/fi'
import { Empty, Fact, InfoRow } from '../components/profileParts'
import { formatDate, plural } from '../candidates/types'
import { STATE, closingNote, experienceText, jobCode, salaryText, stateOf, type Applicants, type Job } from './types'

const Rich = ({ title, html }: { title: string; html?: string }) => html ? (
  <div className="hrj-rich">
    <h4>{title}</h4>
    <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />
  </div>
) : null

const Chips = ({ title, items }: { title: string; items?: string[] }) => items?.length ? (
  <div className="hrj-group">
    <h4>{title}</h4>
    <div className="hrc-chips">{items.map(s => <span key={s}>{s}</span>)}</div>
  </div>
) : null

interface Props {
  job: Job
  applicants: Applicants | null // null while they load
  onClose: () => void
  onReopen: (job: Job) => void
}

const JobDetail = ({ job, applicants, onClose, onReopen }: Props) => {
  const navigate = useNavigate()
  const state = stateOf(job)
  const openings = job.numberOfOpenings || 1
  const salary = salaryText(job)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const counts: [string, string | number][] = [
    ['Applicants', applicants?.total ?? '…'],
    ['In process', applicants?.inProcess ?? '…'],
    ['Hired', applicants ? `${applicants.hired} of ${openings}` : '…'],
    [job.isExpired ? 'Closed on' : 'Closes on', formatDate(job.expiryDate)],
  ]

  return createPortal(
    <div className="hrc hrc-panel-wrap">
      <div className="hrc-backdrop" onClick={onClose} />
      <div className="hrc-panel hrj-panel" role="dialog" aria-modal="true" aria-label={job.title}>
        <div className="hrc-panel-head">
          <div className="hrc-avatar hrc-avatar-lg"><FiBriefcase size={26} /></div>
          <div className="hrc-grow">
            <h2>{job.title} <span className={`hrc-status hrc-status-${STATE[state].pill}`}>{STATE[state].label}</span></h2>
            <p>{[job.company, job.location, job.workMode].filter(Boolean).join(' · ') || 'No company or location added'}</p>
            <p>{jobCode(job._id)} · Created {formatDate(job.createdAt)}</p>
          </div>
          <button type="button" className="hrc-icon" onClick={onClose} aria-label="Close"><FiX size={19} /></button>
        </div>

        <div className="hrc-panel-body">
          <dl className="hrj-counts">
            {counts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>

          <InfoRow tone="#f2622f" icon={<FiInfo />} title="Overview" note={closingNote(job)}>
            <dl className="hrc-facts">
              <Fact label="Department">{job.department}</Fact>
              <Fact label="Job type">{job.employmentType?.join(', ')}</Fact>
              <Fact label="Work mode">{job.workMode}</Fact>
              <Fact label="Experience level">{job.experienceLevel?.join(', ')}</Fact>
              <Fact label="Experience">{experienceText(job)}</Fact>
              <Fact label="Openings">{openings}</Fact>
              <Fact label="Qualification">{job.minQualification}</Fact>
              <Fact label="Reports to">{job.reportsTo}</Fact>
              <Fact label="Work shift">{job.workShift}</Fact>
              <Fact label="Notice period">{job.noticePeriod}</Fact>
            </dl>
          </InfoRow>

          <InfoRow tone="#2563eb" icon={<FiFileText />} title="About the job" note="">
            {job.jobSummary || job.jobDescription
              ? <><Rich title="Summary" html={job.jobSummary} /><Rich title="Description" html={job.jobDescription} /></>
              : <Empty>No description added.</Empty>}
          </InfoRow>

          <InfoRow tone="#0891b2" icon={<FiTool />} title="Skills" note={job.requiredSkills?.length ? `${plural(job.requiredSkills.length, 'skill')} required` : ''}>
            {job.requiredSkills?.length || job.preferredSkills?.length
              ? <><Chips title="Required" items={job.requiredSkills} /><Chips title="Good to have" items={job.preferredSkills} /></>
              : <Empty>No skills added.</Empty>}
          </InfoRow>

          <InfoRow tone="#059669" icon={<FiCreditCard />} title="Pay and benefits" note="">
            {salary || job.benefits?.length
              ? <>{salary && <div className="hrj-group"><strong>{salary}</strong></div>}<Chips title="Benefits" items={job.benefits} /></>
              : <Empty>No pay details added.</Empty>}
          </InfoRow>

          <InfoRow tone="#7c3aed" icon={<FiCheckCircle />} title="Applying" note="">
            <dl className="hrc-facts">
              <Fact label="How to apply">{job.applyMethod}</Fact>
              <Fact label="Documents asked for">{job.requiredDocuments?.join(', ')}</Fact>
            </dl>
          </InfoRow>
        </div>

        <div className="hrc-panel-foot">
          {job.isExpired
            ? <button type="button" className="hrc-btn" onClick={() => onReopen(job)}><FiRotateCcw size={14} /> Reopen</button>
            : <button type="button" className="hrc-btn" onClick={() => navigate(`/hr/jobs/create?id=${job._id}`)}><FiEdit2 size={14} /> Edit job</button>}
          <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => navigate(`/hr/candidates?job=${job._id}`)}><FiUsers size={15} /> View applicants</button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default JobDetail
