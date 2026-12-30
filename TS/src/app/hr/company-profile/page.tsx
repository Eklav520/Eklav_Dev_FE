import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  FiAward, FiBriefcase, FiCalendar, FiCheckCircle, FiEdit2, FiExternalLink, FiEye, FiGlobe, FiMail, FiMapPin, FiPhone,
  FiPlus, FiStar, FiTarget, FiUserCheck, FiUsers,
} from 'react-icons/fi'
import { useAuthContext } from '@/context/useAuthContext'
import { initials } from '../candidates/types'
import { Empty, fileUrl } from '../components/profileParts'
import EditProfile from './EditProfile'
import {
  EMPTY_PROFILE, PERK_ICONS, PROFILE_PARTS, SOCIALS, missingParts, splitValues, webLink, withDefaults,
  type CompanyProfile, type Section,
} from './types'
import PageLoader, { useFirstLoad } from '../components/PageLoader'
import '../candidates/candidates.css'
import './company.css'

const EDITORS = ['admin', 'instituteAdmin', 'collegeAdmin', 'hrAdmin']

const CompanyProfilePage = () => {
  const baseURL = import.meta.env.VITE_API_BASE_URL as string
  const { user } = useAuthContext()
  const token = (user as any)?.token as string
  const canEdit = EDITORS.includes(String(user?.role || ''))

  const [p, setProfile] = useState<CompanyProfile>(EMPTY_PROFILE)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState<Section | null>(null)

  const load = useCallback(() => {
    if (!token) return
    fetch(`${baseURL}/hr/company-profile`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(data => { setProfile(withDefaults(data)); setFailed(false) })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false))
  }, [baseURL, token])
  useEffect(load, [load])
  const closeEdit = useCallback(() => setEditing(null), [])

  const h = p.highlights
  const stats = [
    { label: 'Employees', value: h.employees, note: h.employeesTrend, Icon: FiUsers },
    { label: 'Open jobs', value: h.activeJobs, note: h.activeJobsTrend, Icon: FiBriefcase },
    { label: 'People hired', value: h.hiresMade, note: h.hiresMadeSub, Icon: FiUserCheck },
    { label: 'Countries', value: h.countries, note: '', Icon: FiGlobe },
    { label: 'Awards won', value: h.awardsWon, note: h.awardsWonSub, Icon: FiAward },
  ].filter(s => s.value > 0)
  const values = splitValues(p.values)
  const missing = missingParts(p)
  const done = Math.round(((PROFILE_PARTS - missing.length) / PROFILE_PARTS) * 100)
  const largest = Math.max(1, ...p.departments.map(d => d.count))
  const socials = SOCIALS.filter(s => p.socialLinks[s.key])
  const facts = [
    ['Industry', p.industry], ['Company type', p.companyType], ['Headquarters', p.headquarters],
    ['Founded in', p.foundedYear], ['Company size', p.employeeCountRange && `${p.employeeCountRange} people`],
  ].filter(([, value]) => value)

  // People who cannot edit do not see parts that are still empty.
  const card = (title: string, size: 'wide' | 'side' | 'half' | 'full', section: Section, filled: boolean, empty: string, children: ReactNode) => (filled || canEdit) && (
    <div className={`hrc-card hrf-card hrf-${size}`}>
      <div className="hrf-card-head">
        <h3>{title}</h3>
        {canEdit && <button type="button" className="hrc-link" aria-label={`Edit ${title}`} onClick={() => setEditing(section)}>{filled ? <><FiEdit2 size={12} /> Edit</> : <><FiPlus size={13} /> Add</>}</button>}
      </div>
      {filled ? children : <Empty>{empty}</Empty>}
    </div>
  )

  const firstLoad = useFirstLoad(loading)
  if (firstLoad) return <PageLoader label="Loading the company profile…" />

  return (
    <div className="hrc">
      <div className="hrc-top">
        <div>
          <h1>Company profile</h1>
          <p>What your hiring team sees about your company.</p>
        </div>
        {canEdit && !loading && !failed && <button type="button" className="hrc-btn hrc-btn-primary" onClick={() => setEditing('basics')}><FiEdit2 size={14} /> Edit profile</button>}
      </div>

      {failed && <div className="hrc-error" role="alert">Could not load the company profile. <button type="button" onClick={load}>Try again</button></div>}

      {!loading && !failed && (
        <>
          <div className="hrc-card hrf-hero">
            <div className="hrf-cover">{p.heroImageUrl && <img src={fileUrl(baseURL, p.heroImageUrl)} alt="" />}</div>
            <div className="hrf-id">
              <div className="hrf-logo">{p.logoUrl ? <img src={fileUrl(baseURL, p.logoUrl)} alt={`${p.name} logo`} /> : <span>{initials(p.name || 'C')}</span>}</div>
              <div className="hrf-name">
                <h2>{p.name || 'Your company'} {p.verified && <span className="hrf-verified"><FiCheckCircle size={12} /> Verified</span>}</h2>
                {p.tagline && <p>{p.tagline}</p>}
                <div className="hrf-meta">
                  {p.location && <span><FiMapPin size={14} /> {p.location}</span>}
                  {p.foundedYear && <span><FiCalendar size={14} /> Founded in {p.foundedYear}</span>}
                  {p.employeeCountRange && <span><FiUsers size={14} /> {p.employeeCountRange} employees</span>}
                </div>
              </div>
              <div className="hrf-links">
                {socials.map(({ key, label, Icon }) => <a key={key} href={webLink(p.socialLinks[key])} target="_blank" rel="noreferrer" aria-label={label} title={label}><Icon size={16} /></a>)}
                {p.website && <a className="hrc-btn" href={webLink(p.website)} target="_blank" rel="noreferrer"><FiGlobe size={14} /> {p.website.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')} <FiExternalLink size={12} /></a>}
              </div>
            </div>
          </div>

          {canEdit && missing.length > 0 && (
            <div className="hrc-card hrf-todo">
              <div><strong>Profile {done}% complete</strong><div className="hrf-bar"><span style={{ width: `${done}%` }} /></div></div>
              <div>{missing.map(m => <button key={m.label} type="button" onClick={() => setEditing(m.section)}><FiPlus size={12} /> {m.label}</button>)}</div>
            </div>
          )}

          {stats.length > 0 && (
            <div className="hrf-stats">
              {stats.map(({ label, value, note, Icon }) => (
                <div key={label} className="hrc-card"><i><Icon size={18} /></i><div><strong>{value.toLocaleString('en-IN')}</strong><span>{label}</span>{note && <small>{note}</small>}</div></div>
              ))}
            </div>
          )}

          <div className="hrf-grid">
            {card(`About ${p.name || 'the company'}`, 'wide', 'about', !!(p.aboutText || p.mission || p.vision || values.length), 'No description yet.', (
              <>
                {p.aboutText && <div className="hrf-text">{p.aboutText}</div>}
                {(p.mission || p.vision || values.length > 0) && (
                  <div className="hrf-beliefs">
                    {p.mission && <div><h4><FiTarget size={16} /> Mission</h4>{p.mission}</div>}
                    {p.vision && <div style={{ '--tone': '#2563eb' } as CSSProperties}><h4><FiEye size={16} /> Vision</h4>{p.vision}</div>}
                    {values.length > 0 && <div style={{ '--tone': '#7c3aed' } as CSSProperties}><h4><FiStar size={16} /> Values</h4><ul>{values.map(v => <li key={v}>{v}</li>)}</ul></div>}
                  </div>
                )}
              </>
            ))}
            {card('Company details', 'side', 'basics', facts.length > 0, 'No details yet.', (
              <dl className="hrf-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            ))}
            {card('Life at the company', 'wide', 'culture', !!(p.cultureText || p.cultureVideoUrl || p.cultureImages.length), 'No description, video or photos yet.', (
              <>
                {p.cultureText && <div className="hrf-text">{p.cultureText}</div>}
                {(p.cultureVideoUrl || p.cultureImages.length > 0) && (
                  <div className="hrf-media">
                    {p.cultureVideoUrl && <video src={fileUrl(baseURL, p.cultureVideoUrl)} controls preload="metadata" />}
                    {p.cultureImages.length > 0 && (
                      <div className="hrf-photos">
                        {p.cultureImages.map((img, i) => <a key={img} href={fileUrl(baseURL, img)} target="_blank" rel="noreferrer" aria-label={`Open photo ${i + 1}`}><img src={fileUrl(baseURL, img)} alt="" loading="lazy" /></a>)}
                      </div>
                    )}
                  </div>
                )}
              </>
            ))}
            {card('Contact people', 'side', 'contacts', p.keyContacts.length > 0, 'Nobody added yet.', (
              <ul className="hrf-contacts">
                {p.keyContacts.map((c, i) => (
                  <li key={i}>
                    {c.avatarUrl ? <img className="hrc-avatar" src={fileUrl(baseURL, c.avatarUrl)} alt="" /> : <div className="hrc-avatar">{initials(c.name)}</div>}
                    <div>
                      <strong>{c.name}</strong><small>{c.role}</small>
                      <div className="hrc-contact">
                        {c.email && <a href={`mailto:${c.email}`}><FiMail size={13} /> {c.email}</a>}
                        {c.phone && <a href={`tel:${c.phone.replace(/\s/g, '')}`}><FiPhone size={13} /> {c.phone}</a>}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ))}
            {card('Benefits', 'full', 'culture', p.whyJoinPerks.length > 0, 'No benefits yet.', (
              <div className="hrf-perks">
                {p.whyJoinPerks.map((perk, i) => {
                  const { Icon } = PERK_ICONS[perk.icon] || PERK_ICONS.briefcase
                  return <div key={i}><i><Icon size={18} /></i><div><strong>{perk.title}</strong><small>{perk.description}</small></div></div>
                })}
              </div>
            ))}
            {card('Departments', 'half', 'places', p.departments.length > 0, 'No departments yet.', (
              <ul className="hrf-depts">
                {[...p.departments].sort((a, b) => b.count - a.count).map((d, i) => (
                  <li key={i}><div><span>{d.name}</span><b>{d.count.toLocaleString('en-IN')}</b></div><div className="hrf-bar"><span style={{ width: `${(d.count / largest) * 100}%` }} /></div></li>
                ))}
              </ul>
            ))}
            {card('Offices', 'half', 'places', p.locations.length > 0, 'No offices yet.', (
              <ul className="hrf-places">
                {p.locations.map((l, i) => <li key={i}><i><FiMapPin size={16} /></i><div><strong>{l.name}</strong><small>{l.isHQ ? 'Headquarters' : l.type}</small></div></li>)}
              </ul>
            ))}
          </div>
        </>
      )}

      {editing && <EditProfile profile={p} start={editing} baseURL={baseURL} token={token} onClose={closeEdit} onSaved={saved => { setProfile(saved); setEditing(null) }} />}
    </div>
  )
}

export default CompanyProfilePage
