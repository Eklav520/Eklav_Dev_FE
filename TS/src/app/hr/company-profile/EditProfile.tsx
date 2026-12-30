import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FiBarChart2, FiFileText, FiHeart, FiImage, FiInfo, FiMapPin, FiPhone, FiPlus, FiTrash2, FiUpload, FiX } from 'react-icons/fi'
import { fileUrl } from '../components/profileParts'
import { PERK_ICONS, SOCIALS, withDefaults, type CompanyProfile, type Highlights, type Section } from './types'

const SECTIONS: { key: Section; label: string; Icon: typeof FiInfo }[] = [
  { key: 'basics', label: 'Company details', Icon: FiInfo },
  { key: 'media', label: 'Logo and media', Icon: FiImage },
  { key: 'about', label: 'About', Icon: FiFileText },
  { key: 'culture', label: 'Culture and benefits', Icon: FiHeart },
  { key: 'numbers', label: 'Key numbers', Icon: FiBarChart2 },
  { key: 'places', label: 'Teams and offices', Icon: FiMapPin },
  { key: 'contacts', label: 'Contacts and links', Icon: FiPhone },
]
const MAX_MB = { image: 5, video: 200 }

type ListKey = 'whyJoinPerks' | 'departments' | 'locations' | 'keyContacts'

const Upload = ({ label, hint, src, kind = 'image', contain, busy, disabled, onPick, onRemove }: {
  label: string; hint?: string; src?: string; kind?: 'image' | 'video'; contain?: boolean; busy: boolean; disabled: boolean
  onPick: (f: File) => void; onRemove?: () => void
}) => src ? (
  <div className={`hrf-upload${contain ? ' contain' : ''}`}>
    {kind === 'video' ? <video src={src} muted preload="metadata" /> : <img src={src} alt={label} />}
    <button type="button" className="hrc-icon" aria-label={`Remove ${label.toLowerCase()}`} onClick={onRemove}><FiX size={13} /></button>
  </div>
) : (
  <div className="hrf-upload add">
    <label>
      <FiUpload size={17} />{busy ? 'Uploading…' : label}{hint && !busy && <small>{hint}</small>}
      <input type="file" className="hrc-sr" accept={`${kind}/*`} disabled={disabled}
        onChange={e => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = '' }} />
    </label>
  </div>
)

const List = ({ title, add, children, onAdd }: { title: string; add: string; children: ReactNode; onAdd: () => void }) => (
  <div className="hrf-list">
    <div className="hrf-list-head"><h3>{title}</h3><button type="button" className="hrc-btn" onClick={onAdd}><FiPlus size={14} /> {add}</button></div>
    {children}
  </div>
)

interface Props {
  profile: CompanyProfile
  start: Section
  baseURL: string
  token: string
  onClose: () => void
  onSaved: (p: CompanyProfile) => void
}

const EditProfile = ({ profile, start, baseURL, token, onClose, onSaved }: Props) => {
  const [form, setForm] = useState(profile)
  const [section, setSection] = useState(start)
  const [uploading, setUploading] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (change: Partial<CompanyProfile>) => setForm(f => ({ ...f, ...change }))

  const close = useCallback(() => {
    if (form === profile || window.confirm('Close without saving your changes?')) onClose()
  }, [form, profile, onClose])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  const upload = async (file: File, slot: string, kind: 'image' | 'video', done: (url: string) => void) => {
    setError('')
    if (!file.type.startsWith(`${kind}/`)) return setError(kind === 'image' ? 'Choose an image file, such as PNG or JPG.' : 'Choose a video file, such as MP4.')
    if (file.size > MAX_MB[kind] * 1024 * 1024) return setError(`This file is too large. Choose one under ${MAX_MB[kind]} MB.`)
    setUploading(slot)
    try {
      const body = new FormData()
      body.append('image', file)
      const res = await fetch(`${baseURL}/hr/company-profile/upload-image`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body })
      if (!res.ok) throw new Error()
      done((await res.json()).url)
    } catch {
      setError('Could not upload the file. Try again.')
    } finally {
      setUploading('')
    }
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) { setSection('basics'); return setError('Enter the company name.') }
    setSaving(true)
    setError('')
    const largest = Math.max(1, ...form.departments.map(d => d.count))
    try {
      const res = await fetch(`${baseURL}/hr/company-profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...form,
          // Rows that were added but left empty are not saved.
          whyJoinPerks: form.whyJoinPerks.filter(p => p.title.trim()),
          departments: form.departments.filter(d => d.name.trim()).map(d => ({ ...d, percent: Math.round((d.count / largest) * 100) })),
          locations: form.locations.filter(l => l.name.trim()),
          keyContacts: form.keyContacts.filter(c => c.name.trim()),
        }),
      })
      if (!res.ok) throw new Error()
      onSaved(withDefaults(await res.json()))
    } catch {
      setError('Could not save the profile. Try again.')
      setSaving(false)
    }
  }

  type TextKey = { [K in keyof CompanyProfile]: CompanyProfile[K] extends string ? K : never }[keyof CompanyProfile]
  const text = (key: TextKey, label: string, placeholder = '') => (
    <label>{label}<input value={form[key]} placeholder={placeholder} onChange={e => set({ [key]: e.target.value })} /></label>
  )
  const area = (key: TextKey, label: string, hint = '') => (
    <label>{label}<textarea value={form[key]} onChange={e => set({ [key]: e.target.value })} />{hint && <small>{hint}</small>}</label>
  )
  const setHighlight = (change: Partial<Highlights>) => setForm(f => ({ ...f, highlights: { ...f.highlights, ...change } }))
  const number = (key: 'employees' | 'activeJobs' | 'hiresMade' | 'countries' | 'awardsWon', label: string) => (
    <label>{label}<input type="number" min={0} value={form.highlights[key] || ''} placeholder="0" onChange={e => setHighlight({ [key]: Math.max(0, Number(e.target.value)) })} /></label>
  )
  const note = (key: 'employeesTrend' | 'activeJobsTrend' | 'hiresMadeSub' | 'awardsWonSub', placeholder: string) => (
    <label>Note under it<input value={form.highlights[key]} placeholder={placeholder} onChange={e => setHighlight({ [key]: e.target.value })} /></label>
  )

  const change = <K extends ListKey>(key: K, i: number, value: Partial<CompanyProfile[K][number]>) =>
    setForm(f => ({ ...f, [key]: (f[key] as object[]).map((row, n) => (n === i ? { ...row, ...value } : row)) }))
  const add = <K extends ListKey>(key: K, row: CompanyProfile[K][number]) => setForm(f => ({ ...f, [key]: [...f[key], row] }))
  const drop = (key: ListKey, i: number) => (
    <button type="button" className="hrc-icon" aria-label="Remove this row" title="Remove" onClick={() => setForm(f => ({ ...f, [key]: (f[key] as object[]).filter((_, n) => n !== i) }))}><FiTrash2 size={15} /></button>
  )

  return createPortal(
    <div className="hrc hrc-modal">
      <form className="hrf-form" role="dialog" aria-modal="true" aria-label="Edit company profile" noValidate onSubmit={save}>
        <div className="hrc-modal-head">
          <div><h2>Edit company profile</h2><p>Changes appear after you save.</p></div>
          <button type="button" className="hrc-icon" onClick={close} aria-label="Close"><FiX size={18} /></button>
        </div>
        <div className="hrf-body">
          <div className="hrf-nav" role="navigation" aria-label="Parts of the profile">
            {SECTIONS.map(({ key, label, Icon }) => (
              <button key={key} type="button" aria-current={section === key} onClick={() => setSection(key)}><Icon size={15} /> {label}</button>
            ))}
          </div>
          <div className="hrc-form hrf-fields" key={section}>
            {section === 'basics' && (
              <>
                <div className="hrc-form-2">
                  {text('name', 'Company name')}
                  {text('tagline', 'Tagline', 'One short line about the company')}
                  {text('industry', 'Industry', 'e.g. Information Technology')}
                  {text('companyType', 'Company type', 'e.g. Private Limited')}
                  {text('foundedYear', 'Founded in', 'e.g. 2018')}
                  {text('employeeCountRange', 'Company size', 'e.g. 201-500')}
                  {text('location', 'Location shown under the name', 'City, state, country')}
                  {text('headquarters', 'Headquarters', 'City, country')}
                  {text('website', 'Website', 'https://')}
                </div>
                <label className="hrf-tick"><input type="checkbox" checked={form.verified} onChange={e => set({ verified: e.target.checked })} /> Show the verified badge</label>
              </>
            )}

            {section === 'media' && (
              <>
                <h3>Logo, cover and video</h3>
                <div className="hrf-uploads">
                  <Upload label="Logo" hint="Square, under 5 MB" contain src={fileUrl(baseURL, form.logoUrl)} busy={uploading === 'logo'} disabled={!!uploading}
                    onPick={f => upload(f, 'logo', 'image', logoUrl => set({ logoUrl }))} onRemove={() => set({ logoUrl: '' })} />
                  <Upload label="Cover image" hint="Wide, under 5 MB" src={fileUrl(baseURL, form.heroImageUrl)} busy={uploading === 'cover'} disabled={!!uploading}
                    onPick={f => upload(f, 'cover', 'image', heroImageUrl => set({ heroImageUrl }))} onRemove={() => set({ heroImageUrl: '' })} />
                  <Upload label="Company video" hint="Under 200 MB" kind="video" src={fileUrl(baseURL, form.cultureVideoUrl)} busy={uploading === 'video'} disabled={!!uploading}
                    onPick={f => upload(f, 'video', 'video', cultureVideoUrl => set({ cultureVideoUrl }))} onRemove={() => set({ cultureVideoUrl: '' })} />
                </div>
                <h3>Photos of life at the company</h3>
                <div className="hrf-uploads">
                  {form.cultureImages.map((img, i) => (
                    <Upload key={img} label={`Photo ${i + 1}`} src={fileUrl(baseURL, img)} busy={false} disabled onPick={() => {}}
                      onRemove={() => set({ cultureImages: form.cultureImages.filter((_, n) => n !== i) })} />
                  ))}
                  <Upload label="Add photo" hint="Under 5 MB" busy={uploading === 'photo'} disabled={!!uploading}
                    onPick={f => upload(f, 'photo', 'image', url => setForm(old => ({ ...old, cultureImages: [...old.cultureImages, url] })))} />
                </div>
              </>
            )}

            {section === 'about' && (
              <>
                {area('aboutText', 'About the company')}
                <div className="hrc-form-2">{area('mission', 'Mission')}{area('vision', 'Vision')}</div>
                {area('values', 'Values', 'Separate each value with a comma.')}
              </>
            )}

            {section === 'culture' && (
              <>
                {area('cultureText', 'What working here is like')}
                <List title="Benefits" add="Add benefit" onAdd={() => add('whyJoinPerks', { icon: 'briefcase', title: '', description: '' })}>
                  {form.whyJoinPerks.map((p, i) => (
                    <div key={i} className="hrf-item">
                      <div style={{ gridTemplateColumns: '110px 1fr 1.4fr' }}>
                        <select aria-label="Icon" value={p.icon} onChange={e => change('whyJoinPerks', i, { icon: e.target.value })}>
                          {Object.entries(PERK_ICONS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
                        </select>
                        <input aria-label="Benefit" placeholder="Benefit" value={p.title} onChange={e => change('whyJoinPerks', i, { title: e.target.value })} />
                        <input aria-label="Description" placeholder="Short description" value={p.description} onChange={e => change('whyJoinPerks', i, { description: e.target.value })} />
                      </div>
                      {drop('whyJoinPerks', i)}
                    </div>
                  ))}
                </List>
              </>
            )}

            {section === 'numbers' && (
              <>
                <small>A number left at 0 is not shown on the profile.</small>
                <div className="hrc-form-2">
                  {number('employees', 'Employees')}{note('employeesTrend', 'e.g. Up 15% this year')}
                  {number('activeJobs', 'Open jobs')}{note('activeJobsTrend', 'e.g. Up 12% this month')}
                  {number('hiresMade', 'People hired')}{note('hiresMadeSub', 'e.g. Since we started')}
                  {number('awardsWon', 'Awards won')}{note('awardsWonSub', 'e.g. Industry recognised')}
                  {number('countries', 'Countries')}
                </div>
              </>
            )}

            {section === 'places' && (
              <>
                <List title="Departments" add="Add department" onAdd={() => add('departments', { name: '', count: 0, percent: 0 })}>
                  {form.departments.map((d, i) => (
                    <div key={i} className="hrf-item">
                      <div style={{ gridTemplateColumns: '1fr 140px' }}>
                        <input aria-label="Department" placeholder="Department" value={d.name} onChange={e => change('departments', i, { name: e.target.value })} />
                        <input aria-label="People" type="number" min={0} placeholder="People" value={d.count || ''} onChange={e => change('departments', i, { count: Math.max(0, Number(e.target.value)) })} />
                      </div>
                      {drop('departments', i)}
                    </div>
                  ))}
                </List>
                <List title="Offices" add="Add office" onAdd={() => add('locations', { name: '', type: 'Office', isHQ: false })}>
                  {form.locations.map((l, i) => (
                    <div key={i} className="hrf-item">
                      <div style={{ gridTemplateColumns: '1fr 160px auto' }}>
                        <input aria-label="Place" placeholder="City, country" value={l.name} onChange={e => change('locations', i, { name: e.target.value })} />
                        <input aria-label="Kind of office" placeholder="e.g. Office" value={l.type} onChange={e => change('locations', i, { type: e.target.value })} />
                        <label className="hrf-tick"><input type="checkbox" checked={l.isHQ} onChange={e => change('locations', i, { isHQ: e.target.checked })} /> Headquarters</label>
                      </div>
                      {drop('locations', i)}
                    </div>
                  ))}
                </List>
              </>
            )}

            {section === 'contacts' && (
              <>
                <List title="Contact people" add="Add person" onAdd={() => add('keyContacts', { name: '', role: '', email: '', phone: '', avatarUrl: '' })}>
                  {form.keyContacts.map((c, i) => (
                    <div key={i} className="hrf-item hrf-block">
                      <div style={{ gridTemplateColumns: '1fr 1fr' }}>
                        <input aria-label="Name" placeholder="Name" value={c.name} onChange={e => change('keyContacts', i, { name: e.target.value })} />
                        <input aria-label="Job title" placeholder="Job title" value={c.role} onChange={e => change('keyContacts', i, { role: e.target.value })} />
                        <input aria-label="Email" placeholder="Email" value={c.email} onChange={e => change('keyContacts', i, { email: e.target.value })} />
                        <input aria-label="Phone" placeholder="Phone" value={c.phone} onChange={e => change('keyContacts', i, { phone: e.target.value })} />
                      </div>
                      {drop('keyContacts', i)}
                    </div>
                  ))}
                </List>
                <h3>Social pages</h3>
                <div className="hrc-form-2">
                  {SOCIALS.map(({ key, label }) => (
                    <label key={key}>{label}<input value={form.socialLinks[key]} placeholder="https://" onChange={e => { const value = e.target.value; setForm(f => ({ ...f, socialLinks: { ...f.socialLinks, [key]: value } })) }} /></label>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
        {error && <div className="hrc-error" role="alert" style={{ margin: '0 24px 12px' }}>{error}</div>}
        <div className="hrc-panel-foot">
          <button type="button" className="hrc-btn" onClick={close}>Cancel</button>
          <button type="submit" className="hrc-btn hrc-btn-primary" disabled={saving || !!uploading}>{saving ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </div>,
    document.body
  )
}

export default EditProfile
