import { useEffect, useRef, useState } from 'react'
import PageMetaData from '@/components/PageMetaData'
import { useAuthContext } from '@/context/useAuthContext'
import {
  FaPlus, FaPen, FaTrash, FaArrowUp, FaArrowDown, FaEye, FaEyeSlash, FaTimes, FaCamera,
  FaGraduationCap, FaUsers, FaLayerGroup, FaUniversity, FaBriefcase, FaQuoteLeft,
} from 'react-icons/fa'

/* Eklav Admin → Expert Advisors: the professors, HR leaders and education experts shown in the
   homepage "Expert Perspectives" section. Order here = order on the homepage. */

const TEXT = '#f1f5f9'
const GRAY = '#94a3b8'
const BORDER = '#232f42'
const CARD_BG = '#12161c'
const INPUT_BG = '#0b0f17'
const ACCENT = '#f2622f'
const RED = '#f87171'
const GREEN = '#34d399'

type Group = 'professor' | 'hr' | 'education'
type OrgType = 'institution' | 'company' | 'guidance'
interface Advisor {
  _id: string
  name: string
  designation: string
  organisation?: string
  orgType?: OrgType
  group: Group
  quote: string
  photoUrl?: string
  profileUrl?: string
  order: number
  active: boolean
}
type Draft = Omit<Advisor, '_id' | 'order'>

const GROUPS: Record<Group, { label: string; color: string; icon: JSX.Element }> = {
  professor: { label: 'Professor', color: '#b26bff', icon: <FaGraduationCap /> },
  hr: { label: 'HR & Recruitment', color: '#22b8ff', icon: <FaUsers /> },
  education: { label: 'Education Expert', color: '#34d058', icon: <FaLayerGroup /> },
}
const ORG_TYPES: Record<OrgType, { label: string; icon: JSX.Element }> = {
  institution: { label: 'College / Institute', icon: <FaUniversity /> },
  company: { label: 'Company', icon: <FaBriefcase /> },
  guidance: { label: 'Guidance / Career centre', icon: <FaGraduationCap /> },
}
const QUOTE_MAX = 400
const EMPTY: Draft = { name: '', designation: '', organisation: '', orgType: 'institution', group: 'professor', quote: '', photoUrl: '', profileUrl: '', active: true }

const initials = (name: string) =>
  name.replace(/^(Dr|Prof|Mr|Ms|Mrs)\.?\s+/i, '').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'

const inputStyle: React.CSSProperties = {
  width: '100%', background: INPUT_BG, border: `1px solid ${BORDER}`, borderRadius: 8, color: TEXT,
  padding: '9px 12px', fontSize: '0.85rem', outline: 'none',
}

// Module level (not inside the page) so inputs keep focus while typing
const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <label style={{ display: 'block', marginBottom: 14 }}>
    <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, color: GRAY, marginBottom: 6 }}>
      <span>{label}</span>{hint && <span style={{ fontWeight: 500 }}>{hint}</span>}
    </span>
    {children}
  </label>
)

const Avatar = ({ name, url, color, size = 48 }: { name: string; url?: string; color: string; size?: number }) =>
  url
    ? <img src={url} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', border: `2px solid ${color}`, flexShrink: 0 }} />
    : <span style={{ width: size, height: size, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0, fontWeight: 800, fontSize: size * 0.34, color: '#fff', background: color, border: `2px solid ${color}` }}>{initials(name)}</span>

const AdvisorsAdminPage = () => {
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const { user } = useAuthContext()
  const token = (user as any)?.token as string | undefined
  const auth = { Authorization: `Bearer ${token}` }

  const [advisors, setAdvisors] = useState<Advisor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const [editing, setEditing] = useState<Advisor | 'new' | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [formError, setFormError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const load = () => {
    if (!baseURL || !token) return
    setLoading(true)
    fetch(`${baseURL}/admin/advisors`, { headers: auth })
      .then(r => r.json())
      .then(d => setAdvisors(Array.isArray(d?.advisors) ? d.advisors : []))
      .catch(() => setError('Could not load advisors'))
      .finally(() => setLoading(false))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [baseURL, token])

  const openForm = (a: Advisor | 'new') => {
    setEditing(a)
    setFormError('')
    setDraft(a === 'new' ? EMPTY : {
      name: a.name, designation: a.designation, organisation: a.organisation || '', orgType: a.orgType || 'institution',
      group: a.group, quote: a.quote, photoUrl: a.photoUrl || '', profileUrl: a.profileUrl || '', active: a.active,
    })
  }
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft(d => ({ ...d, [k]: v }))

  const uploadPhoto = async (file?: File) => {
    if (!file) return
    setUploading(true); setFormError('')
    try {
      const fd = new FormData()
      fd.append('photo', file)
      const res = await fetch(`${baseURL}/admin/advisors/photo`, { method: 'POST', headers: auth, body: fd })
      const d = await res.json()
      if (!res.ok) throw new Error(d?.error || 'Upload failed')
      set('photoUrl', d.url)
    } catch (e: any) {
      setFormError(e.message || 'Upload failed')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const save = async () => {
    if (!draft.name.trim() || !draft.designation.trim() || !draft.quote.trim()) {
      setFormError('Name, designation and statement are required'); return
    }
    setSaving(true); setFormError('')
    try {
      const isNew = editing === 'new'
      const res = await fetch(`${baseURL}/admin/advisors${isNew ? '' : `/${(editing as Advisor)._id}`}`, {
        method: isNew ? 'POST' : 'PUT',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d?.error || 'Save failed')
      setAdvisors(prev => isNew ? [...prev, d.advisor] : prev.map(x => x._id === d.advisor._id ? d.advisor : x))
      setEditing(null)
    } catch (e: any) {
      setFormError(e.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (a: Advisor) => {
    setBusyId(a._id); setError('')
    try {
      const res = await fetch(`${baseURL}/admin/advisors/${a._id}`, {
        method: 'PUT', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !a.active }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d?.error)
      setAdvisors(prev => prev.map(x => x._id === a._id ? d.advisor : x))
    } catch { setError('Could not update the advisor') } finally { setBusyId(null) }
  }

  const remove = async (a: Advisor) => {
    if (!window.confirm(`Remove ${a.name} from the homepage advisors? This can't be undone.`)) return
    setBusyId(a._id); setError('')
    try {
      const res = await fetch(`${baseURL}/admin/advisors/${a._id}`, { method: 'DELETE', headers: auth })
      if (!res.ok) throw new Error()
      setAdvisors(prev => prev.filter(x => x._id !== a._id))
    } catch { setError('Could not delete the advisor') } finally { setBusyId(null) }
  }

  const move = async (index: number, dir: -1 | 1) => {
    const j = index + dir
    if (j < 0 || j >= advisors.length) return
    const next = [...advisors]
    ;[next[index], next[j]] = [next[j], next[index]]
    setAdvisors(next) // optimistic
    try {
      const res = await fetch(`${baseURL}/admin/advisors/reorder`, {
        method: 'PUT', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: next.map(x => x._id) }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error()
      setAdvisors(d.advisors)
    } catch { setError('Could not save the new order'); load() }
  }

  const shownCount = advisors.filter(a => a.active).length
  const btn = (color: string): React.CSSProperties => ({
    background: 'transparent', border: `1px solid ${BORDER}`, borderRadius: 7, color, width: 32, height: 32,
    display: 'grid', placeItems: 'center', cursor: 'pointer', flexShrink: 0,
  })

  return (
    <div style={{ minHeight: '100%' }}>
      <PageMetaData title="Expert Advisors" />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, color: TEXT }}>Expert Advisors</h1>
          <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: GRAY }}>
            Professors, HR leaders and education experts shown in the homepage &ldquo;Expert Perspectives&rdquo; section.
            {' '}{shownCount} shown on the homepage{advisors.length > 6 ? '. More than 6: visitors page through them 6 at a time' : ''}.
          </p>
        </div>
        <button onClick={() => openForm('new')}
          style={{ background: ACCENT, border: 'none', borderRadius: 8, color: '#fff', fontWeight: 700, fontSize: '0.85rem', padding: '9px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 7 }}>
          <FaPlus size={11} /> Add Advisor
        </button>
      </div>

      {error && <div style={{ background: 'rgba(248,113,113,0.14)', color: RED, fontSize: '0.82rem', padding: '10px 14px', borderRadius: 8, marginBottom: 16 }}>{error}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {loading && <div style={{ color: GRAY, fontSize: '0.85rem', padding: 30, textAlign: 'center' }}>Loading advisors…</div>}
        {!loading && advisors.length === 0 && (
          <div style={{ background: CARD_BG, border: `1px dashed ${BORDER}`, borderRadius: 12, padding: '40px 20px', textAlign: 'center', color: GRAY, fontSize: '0.88rem' }}>
            No advisors yet. The homepage section stays hidden until you add one.
          </div>
        )}
        {!loading && advisors.map((a, i) => {
          const g = GROUPS[a.group] || GROUPS.professor
          const o = ORG_TYPES[a.orgType || 'institution']
          return (
            <div key={a._id} style={{ background: CARD_BG, border: `1px solid ${BORDER}`, borderLeft: `3px solid ${g.color}`, borderRadius: 12, padding: '14px 16px', display: 'flex', gap: 14, alignItems: 'center', opacity: a.active ? 1 : 0.55 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <button title="Move up" disabled={i === 0} onClick={() => move(i, -1)} style={{ ...btn(GRAY), width: 26, height: 22, opacity: i === 0 ? 0.3 : 1 }}><FaArrowUp size={10} /></button>
                <button title="Move down" disabled={i === advisors.length - 1} onClick={() => move(i, 1)} style={{ ...btn(GRAY), width: 26, height: 22, opacity: i === advisors.length - 1 ? 0.3 : 1 }}><FaArrowDown size={10} /></button>
              </div>
              <Avatar name={a.name} url={a.photoUrl} color={g.color} />
              <div style={{ width: 230, flexShrink: 0, minWidth: 0 }}>
                <div style={{ color: TEXT, fontWeight: 800, fontSize: '0.92rem' }}>{a.name}</div>
                <div style={{ color: GRAY, fontSize: '0.76rem' }}>{a.designation}</div>
                {a.organisation && <div style={{ color: '#ff8a1a', fontSize: '0.76rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>{o.icon} {a.organisation}</div>}
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 5, fontSize: '0.68rem', fontWeight: 700, color: g.color, background: `${g.color}22`, borderRadius: 20, padding: '2px 9px' }}>{g.icon} {g.label}</span>
              </div>
              <div style={{ flex: 1, minWidth: 0, color: '#cbd5e1', fontSize: '0.8rem', lineHeight: 1.5, fontStyle: 'italic' }}>
                <FaQuoteLeft size={10} color={g.color} style={{ marginRight: 6 }} />{a.quote}
              </div>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 9px', borderRadius: 20, whiteSpace: 'nowrap', background: a.active ? 'rgba(52,211,153,0.14)' : 'rgba(148,163,184,0.14)', color: a.active ? GREEN : GRAY }}>
                {a.active ? 'Shown' : 'Hidden'}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button title={a.active ? 'Hide from homepage' : 'Show on homepage'} disabled={busyId === a._id} onClick={() => toggleActive(a)} style={btn(GRAY)}>{a.active ? <FaEyeSlash size={12} /> : <FaEye size={12} />}</button>
                <button title="Edit" onClick={() => openForm(a)} style={btn('#60a5fa')}><FaPen size={11} /></button>
                <button title="Delete" disabled={busyId === a._id} onClick={() => remove(a)} style={btn(RED)}><FaTrash size={11} /></button>
              </div>
            </div>
          )
        })}
      </div>

      {editing && (
        <div onClick={() => !saving && setEditing(null)} style={{ position: 'fixed', inset: 0, zIndex: 1050, background: 'rgba(2,6,12,0.55)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 820, maxHeight: '94vh', overflowY: 'auto', colorScheme: 'dark', background: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 14, padding: '20px 22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: TEXT }}>{editing === 'new' ? 'Add Advisor' : 'Edit Advisor'}</h2>
              <button onClick={() => setEditing(null)} disabled={saving} style={{ ...btn(GRAY), border: 'none' }} aria-label="Close"><FaTimes /></button>
            </div>

            {/* Photo */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
              <Avatar name={draft.name || '?'} url={draft.photoUrl} color={GROUPS[draft.group].color} size={68} />
              <div>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => uploadPhoto(e.target.files?.[0])} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
                    style={{ background: 'transparent', border: `1px solid ${BORDER}`, borderRadius: 7, color: TEXT, fontSize: '0.78rem', fontWeight: 700, padding: '7px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <FaCamera size={11} /> {uploading ? 'Uploading…' : draft.photoUrl ? 'Change photo' : 'Upload photo'}
                  </button>
                  {draft.photoUrl && (
                    <button type="button" onClick={() => set('photoUrl', '')}
                      style={{ background: 'transparent', border: `1px solid ${BORDER}`, borderRadius: 7, color: RED, fontSize: '0.78rem', fontWeight: 700, padding: '7px 12px', cursor: 'pointer' }}>Remove</button>
                  )}
                </div>
                <div style={{ color: GRAY, fontSize: '0.72rem', marginTop: 6 }}>Square head-and-shoulders photo, JPG / PNG / WebP, under 5 MB. Without a photo, initials are shown.</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
              <Field label="Full name *"><input style={inputStyle} value={draft.name} maxLength={80} placeholder="e.g. Dr. Ramesh Kumar" onChange={e => set('name', e.target.value)} /></Field>
              <Field label="Group *">
                <select style={inputStyle} value={draft.group} onChange={e => set('group', e.target.value as Group)}>
                  {(Object.keys(GROUPS) as Group[]).map(k => <option key={k} value={k}>{GROUPS[k].label}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Designation *"><input style={inputStyle} value={draft.designation} maxLength={120} placeholder="e.g. Professor, Computer Science & Engineering" onChange={e => set('designation', e.target.value)} /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '0 14px' }}>
              <Field label="Organisation"><input style={inputStyle} value={draft.organisation} maxLength={120} placeholder="e.g. Institute of Technology" onChange={e => set('organisation', e.target.value)} /></Field>
              <Field label="Organisation type">
                <select style={inputStyle} value={draft.orgType} onChange={e => set('orgType', e.target.value as OrgType)}>
                  {(Object.keys(ORG_TYPES) as OrgType[]).map(k => <option key={k} value={k}>{ORG_TYPES[k].label}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Profile link" hint="optional: shows a “View Profile” link on the card">
              <input style={inputStyle} value={draft.profileUrl} maxLength={300} placeholder="e.g. https://www.linkedin.com/in/ramesh-kumar" onChange={e => set('profileUrl', e.target.value)} />
            </Field>
            <Field label="Statement about education / students *" hint={`${draft.quote.length}/${QUOTE_MAX}`}>
              <textarea style={{ ...inputStyle, minHeight: 96, resize: 'vertical', lineHeight: 1.5 }} value={draft.quote} maxLength={QUOTE_MAX}
                placeholder="What this person told you about today's students and how they learn…" onChange={e => set('quote', e.target.value)} />
            </Field>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: TEXT, fontSize: '0.82rem', marginBottom: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={draft.active} onChange={e => set('active', e.target.checked)} /> Show on the homepage
            </label>
            <div style={{ color: GRAY, fontSize: '0.72rem', marginBottom: 14 }}>Only add people who have agreed to have their name, photo and statement shown publicly.</div>

            {formError && <div style={{ background: 'rgba(248,113,113,0.14)', color: RED, fontSize: '0.8rem', padding: '9px 12px', borderRadius: 8, marginBottom: 12 }}>{formError}</div>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={() => setEditing(null)} disabled={saving} style={{ background: 'transparent', border: `1px solid ${BORDER}`, borderRadius: 8, color: TEXT, fontWeight: 700, fontSize: '0.85rem', padding: '9px 16px', cursor: 'pointer' }}>Cancel</button>
              <button onClick={save} disabled={saving || uploading} style={{ background: ACCENT, border: 'none', borderRadius: 8, color: '#fff', fontWeight: 700, fontSize: '0.85rem', padding: '9px 18px', cursor: 'pointer', opacity: saving || uploading ? 0.7 : 1 }}>
                {saving ? 'Saving…' : editing === 'new' ? 'Add Advisor' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdvisorsAdminPage
