/* Student → idea → Build MVP: upload each milestone's deliverables (plan, design, code, tests, final + demo),
   see what the reviewers said, follow overall MVP progress and open the Eklav team's guides. */
import { useEffect, useRef, useState } from 'react'
import {
  BookOpen, Check, CheckCircle2, Circle, CircleDot, Clock3, Download, Eye, FileArchive, FileText, Film, Laptop,
  Link2, Loader2, Lock, MessageSquareText, PlayCircle, Trash2, TriangleAlert, Upload, UploadCloud, X,
} from 'lucide-react'
import { DocPreview } from '@/app/startup/StartupParts'
import { MVP_TEMPLATES, templateFile } from '@/app/startup/mvpTemplates'
import { createPortal } from 'react-dom'
import {
  type Idea, type IdeaDoc, type MvpDeliverable, type MvpFile, type MvpResource, type MvpStep, MVP_STATUS,
  fmtDate, fmtSize, initials, previewOf, putFile, useStartupApi,
} from '@/app/startup/startupShared'

const ROLE: Record<string, string> = { instituteAdmin: 'College Reviewer', facultyAdmin: 'Faculty Reviewer', admin: 'Eklav Team', mentor: 'Mentor' }

/** MvpFile / resource → the shape the shared viewer understands */
const asDoc = (f: { _id: string; name: string; size: number; type?: string; url: string; isLink: boolean }): IdeaDoc =>
  ({ _id: f._id, kind: 'other', name: f.name, size: f.size, type: f.type || '', uploadedAt: '', url: f.url, isLink: f.isLink }) as IdeaDoc
const viewable = (f: { name: string; url: string; isLink: boolean }) =>
  !!previewOf({ _id: '', kind: 'other', name: f.name, size: 0, type: '', uploadedAt: '', url: f.url, isLink: f.isLink } as IdeaDoc)
const fileIcon = (name: string, isLink: boolean) =>
  isLink ? Link2 : /\.(zip|rar|7z|tar|gz|tgz)$/i.test(name) ? FileArchive : /\.(mp4|mov|webm)$/i.test(name) ? Film : FileText

const MvpTab = ({ idea, onChange, onOpenFeedback }: { idea: Idea; onChange: (i: Idea) => void; onOpenFeedback: () => void }) => {
  const mvp = idea.mvp
  const { api } = useStartupApi()
  const [view, setView] = useState<IdeaDoc | null>(null)
  const [tpl, setTpl] = useState<string>('')
  const [resources, setResources] = useState<MvpResource[] | null>(null)
  useEffect(() => { api<{ data: MvpResource[] }>('/mvp-resources').then((j) => setResources(j.data)).catch(() => setResources([])) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!mvp) return null
  const official = (key: string) => resources?.find((r) => r.templateFor === key)
  const current = mvp.steps.findIndex((s) => s.status === 'open' || s.status === 'changes')
  return (
    <div className="ssc-mvp">
      <div className="ssc-mvp-main">
        <MvpBanner />
        <div className="ssc-mvp-card">
          <div className="ssc-mvp-card-h">
            <span className="ssc-mvp-ic"><Laptop size={22} /></span>
            <div>
              <h4>MVP Development – Step by Step Upload</h4>
              <p>Develop your MVP on your own laptop and upload the required deliverables for each stage. The next stage opens once you submit this one.</p>
            </div>
          </div>
          <ol className="ssc-ms">
            {mvp.steps.map((s, i) => (
              <MilestoneRow key={s.key} idea={idea} step={s} n={i + 1} current={i === current} last={i === mvp.steps.length - 1}
                prevTitle={i > 0 ? mvp.steps[i - 1].title : ''} onChange={onChange} onView={setView} onTemplate={setTpl} official={official} />
            ))}
          </ol>
          {!mvp.canUpload && <p className="ssc-mvp-foot">Uploads are closed at this stage — the files above stay available to your reviewers.</p>}
        </div>
      </div>
      <aside className="ssc-mvp-side">
        <ProgressCard steps={mvp.steps} pct={mvp.pct} />
        <ResourcesCard rows={resources && resources.filter((r) => !r.templateFor)} onView={setView} />
        <LatestFeedback idea={idea} onOpen={onOpenFeedback} />
      </aside>
      {view && <DocPreview doc={view} onClose={() => setView(null)} />}
      {tpl && MVP_TEMPLATES[tpl] && <TemplateView tkey={tpl} idea={idea} official={official(tpl)} onClose={() => setTpl('')} />}
    </div>
  )
}
export default MvpTab

/* ── banner ── */
const MvpBanner = () => (
  <div className="ssc-mvp-hero">
    <div className="ssc-mvp-hero-t">
      <h3>Build Your MVP</h3>
      <p>Develop the Minimum Viable Product (MVP) on your own laptop and upload each stage here for review and guidance.</p>
    </div>
    <MvpArt />
    <ul>
      {['Develop on your laptop', 'Upload step-by-step deliverables', 'Get reviewer feedback', 'Prepare for incubation & pitch'].map((t) => (
        <li key={t}><span><Check size={12} strokeWidth={3} /></span>{t}</li>
      ))}
    </ul>
  </div>
)

const MvpArt = () => (
  <svg className="ssc-mvp-art" width="230" height="120" viewBox="0 0 230 120" aria-hidden="true">
    {/* laptop */}
    <rect x="40" y="40" width="96" height="62" rx="7" fill="#ede9fe" />
    <rect x="46" y="46" width="84" height="50" rx="4" fill="#4c1d95" />
    <path d="M30 104h116a4 4 0 0 1-4 6H34a4 4 0 0 1-4-6z" fill="#c4b5fd" />
    <g stroke="#a78bfa" strokeWidth="3" strokeLinecap="round"><path d="M54 58h22" /><path d="M60 67h34" stroke="#f0abfc" /><path d="M60 76h18" /><path d="M54 85h30" stroke="#86efac" /></g>
    {/* code bubble */}
    <rect x="8" y="6" width="54" height="38" rx="10" fill="#8b5cf6" />
    <path d="M22 44l6-8h8z" fill="#8b5cf6" />
    <text x="35" y="32" textAnchor="middle" fontSize="17" fontWeight="800" fill="#fff" fontFamily="monospace">&lt;/&gt;</text>
    {/* checklist board */}
    <rect x="156" y="14" width="60" height="78" rx="8" fill="#fff" />
    <rect x="156" y="14" width="60" height="78" rx="8" fill="none" stroke="#ddd6fe" strokeWidth="2" />
    {[32, 50, 68].map((y) => (
      <g key={y}>
        <circle cx="170" cy={y} r="6" fill="#22c55e" />
        <path d={`M167 ${y}l2 2 4-4`} stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="181" y={y - 3} width="26" height="6" rx="3" fill="#c4b5fd" />
      </g>
    ))}
    {/* plant */}
    <path d="M14 104h20l-3 12H17z" fill="#fb923c" />
    <path d="M24 104c0-10-8-14-12-22 8 2 12 8 12 14 0-8 4-14 12-16-4 8-12 12-12 24z" fill="#22c55e" />
  </svg>
)

/* ── one milestone ── */
const MilestoneRow = ({ idea, step, n, current, last, prevTitle, onChange, onView, onTemplate, official }: {
  idea: Idea; step: MvpStep; n: number; current: boolean; last: boolean; prevTitle: string
  onChange: (i: Idea) => void; onView: (d: IdeaDoc) => void; onTemplate: (key: string) => void; official: (key: string) => MvpResource | undefined
}) => {
  const st = MVP_STATUS[step.status]
  const done = step.status === 'reviewed'
  return (
    <li className={`ssc-ms-row is-${step.status}${current ? ' is-current' : ''}`}>
      <div className="ssc-ms-rail">
        <span className="ssc-ms-dot">
          {done ? <Check size={18} strokeWidth={3} /> : step.status === 'submitted' ? <Clock3 size={16} /> : n}
        </span>
        {!last && <i />}
      </div>
      <div className="ssc-ms-body">
        <div className="ssc-ms-info">
          <b>{step.title}</b>
          <p>{step.description}</p>
          {step.status !== 'reviewed' && step.deliverables.map((d) => MVP_TEMPLATES[d.key] && (
            <div key={d.key} className="ssc-tpl">
              <FileText size={14} />
              <span>{MVP_TEMPLATES[d.key].title} template</span>
              <button type="button" onClick={() => onTemplate(d.key)}>View format</button>
              <i />
              <button type="button" onClick={() => downloadTemplate(d.key, idea.title, official(d.key))}><Download size={12} /> Download</button>
            </div>
          ))}
          {!done && (
            <span className={`sc-badge t-${st.tone}`}>
              {step.status === 'locked' && <Lock size={11} />}{st.label}
            </span>
          )}
          {step.status === 'locked' && <small className="ssc-ms-hint">Opens after you submit “{prevTitle}”.</small>}
          {step.status === 'submitted' && step.submittedAt && <small className="ssc-ms-hint">Submitted {fmtDate(step.submittedAt)} · your reviewer will check it</small>}
          {done && <small className="ssc-ms-hint">Reviewed{step.reviewedByName ? ` by ${step.reviewedByName}` : ''}{step.reviewedAt ? ` · ${fmtDate(step.reviewedAt)}` : ''}</small>}
        </div>
        <div className="ssc-ms-files">
          {step.deliverables.map((d) => (
            <Deliverable key={d.key} idea={idea} step={step} d={d} onChange={onChange} onView={onView} />
          ))}
        </div>
        {step.status === 'changes' && step.reviewNote && (
          <div className="ssc-ms-note">
            <TriangleAlert size={16} />
            <div><b>{step.reviewedByName || 'Your reviewer'} asked for changes</b>{step.reviewNote}<small>Upload the updated file to resubmit.</small></div>
          </div>
        )}
        {done && step.reviewNote && (
          <div className="ssc-ms-note is-ok"><CheckCircle2 size={16} /><div><b>{step.reviewedByName || 'Reviewer'}</b>{step.reviewNote}</div></div>
        )}
      </div>
    </li>
  )
}

/* ── one upload slot: the file, or an upload box (+ optional link) ── */
const Deliverable = ({ idea, step, d, onChange, onView }: {
  idea: Idea; step: MvpStep; d: MvpDeliverable; onChange: (i: Idea) => void; onView: (doc: IdeaDoc) => void
}) => {
  const { api } = useStartupApi()
  const input = useRef<HTMLInputElement>(null)
  const [pct, setPct] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [linkMode, setLinkMode] = useState(false)
  const [link, setLink] = useState('')
  const base = `/ideas/${idea._id}/mvp/${step.key}`
  const f = d.file
  const exts = d.accept.split(',')

  const upload = async (file: File) => {
    setErr('')
    if (!exts.some((x) => file.name.toLowerCase().endsWith(x))) { setErr(`Use ${d.formats}`); return }
    if (file.size > d.maxMB * 1024 * 1024) { setErr(`Larger than ${d.maxMB} MB${d.linkHint ? ' — add a link instead' : ''}`); return }
    setPct(0)
    try {
      const { uploadUrl, key } = await api<{ uploadUrl: string; key: string }>(`${base}/upload-url`, {
        method: 'POST', json: { deliverable: d.key, fileName: file.name, fileType: file.type || 'application/octet-stream', size: file.size },
      })
      await putFile(uploadUrl, file, setPct)
      const { data } = await api<{ data: Idea }>(`${base}/files`, { method: 'POST', json: { deliverable: d.key, key, name: file.name, size: file.size, type: file.type } })
      onChange(data)
    } catch (e: any) { setErr(e.message) } finally { setPct(null); if (input.current) input.current.value = '' }
  }
  const addLink = async () => {
    if (!link.trim()) return
    setBusy(true); setErr('')
    try {
      const { data } = await api<{ data: Idea }>(`${base}/files`, { method: 'POST', json: { deliverable: d.key, link: link.trim(), name: `${d.label} (link)` } })
      onChange(data); setLink(''); setLinkMode(false)
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!f || !window.confirm(`Remove ${f.name}?`)) return
    setBusy(true); setErr('')
    try { const { data } = await api<{ data: Idea }>(`${base}/files/${d.key}`, { method: 'DELETE' }); onChange(data) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  const locked = step.status === 'locked'
  const can = step.canUpload && !locked
  const uploading = pct !== null
  const fileInput = <input ref={input} type="file" hidden accept={d.accept} onChange={(e) => { const x = e.target.files?.[0]; if (x) upload(x) }} />

  if (f && !uploading) {
    const Ic = fileIcon(f.name, f.isLink)
    return (
      <div className="ssc-dl">
        <div className="ssc-dl-box is-file">
          <span className="ssc-dl-fi"><Ic size={18} /></span>
          <div className="ssc-dl-t">
            <b title={f.name}>{f.name}</b>
            <small>{f.isLink ? d.label : `${fmtSize(f.size)} · ${d.label}`}{f.uploadedByName ? ` · ${f.uploadedByName}` : ''}</small>
          </div>
          <FileActions f={f} onView={onView} />
        </div>
        <div className="ssc-dl-a">
          {can ? (
            <>
              <button type="button" className="sc-btn is-sm" title="Replace with a new version" onClick={() => input.current?.click()}><Upload size={13} /> Replace</button>
              {f.canRemove && <button type="button" className="sc-icon-btn is-danger" title="Remove" disabled={busy} onClick={remove}>{busy ? <Loader2 size={14} className="sc-spin" /> : <Trash2 size={14} />}</button>}
            </>
          ) : step.status === 'reviewed'
            ? <span className="ssc-dl-ok"><Check size={14} strokeWidth={3} /> Reviewed</span>
            : <span className={`sc-badge t-${MVP_STATUS[step.status].tone}`}>{MVP_STATUS[step.status].label}</span>}
        </div>
        {fileInput}
        {err && <div className="ssc-dl-err">{err}</div>}
      </div>
    )
  }

  return (
    <div className="ssc-dl">
      {linkMode ? (
        <div className="ssc-dl-box is-link">
          <Link2 size={16} />
          <input className="sc-input" autoFocus type="url" value={link} placeholder={d.linkHint} onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addLink(); if (e.key === 'Escape') setLinkMode(false) }} />
          <button type="button" className="sc-icon-btn" title="Cancel" onClick={() => setLinkMode(false)}><X size={14} /></button>
        </div>
      ) : (
        <button type="button" className={`ssc-dl-box is-drop${can ? '' : ' is-off'}`} disabled={!can || uploading} onClick={() => input.current?.click()}>
          <span className="ssc-dl-up">{uploading ? <Loader2 size={22} className="sc-spin" /> : <UploadCloud size={24} />}</span>
          <span className="ssc-dl-t">
            <b>{uploading ? `Uploading… ${pct}%` : `Upload ${d.label} (${d.formats.split(' / ')[0]})`}</b>
            {uploading
              ? <span className="ssc-dl-bar"><i style={{ width: `${pct}%` }} /></span>
              : <small>Max {d.maxMB} MB <em>|</em> {d.formats}</small>}
          </span>
        </button>
      )}
      <div className="ssc-dl-a">
        {linkMode
          ? <button type="button" className="sc-btn is-primary is-sm" disabled={!link.trim() || busy} onClick={addLink}>{busy ? <Loader2 size={13} className="sc-spin" /> : <Link2 size={13} />} Add link</button>
          : <button type="button" className="sc-btn is-primary is-sm ssc-dl-btn" disabled={!can || uploading} onClick={() => input.current?.click()}><Upload size={13} /> Upload</button>}
      </div>
      {can && d.linkHint && !linkMode && !uploading && (
        <button type="button" className="ssc-dl-or" onClick={() => setLinkMode(true)}>or add a {d.linkHint.split(' ')[0].replace(/\/$/, '')} link</button>
      )}
      {fileInput}
      {err && <div className="ssc-dl-err">{err}</div>}
    </div>
  )
}

const FileActions = ({ f, onView }: { f: MvpFile; onView: (d: IdeaDoc) => void }) => (
  <span className="ssc-dl-acts">
    {viewable(f) && <button type="button" className="sc-icon-btn" title="View" onClick={() => onView(asDoc(f))}><Eye size={15} /></button>}
    {f.isLink
      ? <a className="sc-icon-btn" href={f.url} target="_blank" rel="noreferrer" title="Open link"><Link2 size={15} /></a>
      : <a className="sc-icon-btn" href={f.url || undefined} download={f.name} title="Download"><Download size={15} /></a>}
  </span>
)

/* ── side: progress ── */
const ProgressCard = ({ steps, pct }: { steps: MvpStep[]; pct: number }) => (
  <div className="ssc-mvp-card ssc-mvp-prog">
    <div className="ssc-mvp-side-h"><h4>MVP Progress</h4><b>{pct}%</b></div>
    <div className="ssc-mvp-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
    <ul>
      {steps.map((s) => (
        <li key={s.key} className={`is-${s.status}`}>
          {s.status === 'reviewed' ? <CheckCircle2 size={20} className="is-ok" />
            : s.status === 'submitted' ? <Clock3 size={20} className="is-wait" />
            : s.status === 'changes' ? <TriangleAlert size={20} className="is-warn" />
            : s.status === 'open' ? <CircleDot size={20} className="is-now" />
            : <Circle size={20} className="is-off" />}
          <span>{s.title}</span>
          <b>{s.pct}%</b>
        </li>
      ))}
    </ul>
    <small className="ssc-mvp-prog-k">Reviewed 100% · Under review 80% · Needs changes 60% · Uploading up to 50%</small>
  </div>
)

/* ── side: guides & templates from the Eklav team ── */
const RES_ICON = { video: PlayCircle, pdf: FileText, zip: FileArchive, doc: FileText, link: Link2 }
const ResourcesCard = ({ rows, onView }: { rows: MvpResource[] | null; onView: (d: IdeaDoc) => void }) => {
  const [all, setAll] = useState(false)
  const shown = rows ? (all ? rows : rows.slice(0, 4)) : []
  return (
    <div className="ssc-mvp-card">
      <div className="ssc-mvp-side-h">
        <h4><BookOpen size={18} /> MVP Guidelines & Resources</h4>
        {rows && rows.length > 4 && <button type="button" onClick={() => setAll(!all)}>{all ? 'Show less' : 'View All'}</button>}
      </div>
      {rows === null ? <div className="ssc-mvp-empty"><Loader2 size={18} className="sc-spin" /></div>
        : !rows.length ? <div className="ssc-mvp-empty">Guides and templates from the Eklav team will appear here.</div>
        : (
          <ul className="ssc-res">
            {shown.map((r) => {
              const Ic = RES_ICON[r.kind] || FileText
              // PDFs and videos open in the viewer; everything else (ZIP templates, pages) in a new tab
              const asFile = { ...r, name: r.title + (r.isLink ? '' : r.kind === 'pdf' ? '.pdf' : r.kind === 'video' ? '.mp4' : '') }
              const open = () => (viewable(asFile) ? onView(asDoc(asFile)) : window.open(r.url, '_blank', 'noopener'))
              return (
                <li key={r._id}>
                  <button type="button" onClick={open} disabled={!r.url}>
                    <span className={`ssc-res-i is-${r.kind}`}><Ic size={16} /></span>
                    <span className="ssc-res-t">{r.title}</span>
                    <small>{r.note || (r.size ? `${r.kind.toUpperCase()} – ${fmtSize(r.size)}` : r.kind === 'video' ? 'Video' : 'Link')}</small>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
    </div>
  )
}

/* ── side: the latest reviewer feedback ── */
const LatestFeedback = ({ idea, onOpen }: { idea: Idea; onOpen: () => void }) => {
  const f = [...idea.feedback].filter((x) => x.fromRole !== 'student').sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())[0]
  return (
    <div className="ssc-mvp-card">
      <div className="ssc-mvp-side-h">
        <h4><MessageSquareText size={18} /> Reviewer Feedback</h4>
        <button type="button" onClick={onOpen}>View All</button>
      </div>
      {f ? (
        <div className="ssc-lfb">
          <div className="ssc-lfb-h">
            <span className="ssc-lfb-av">{initials(f.authorName || 'R')}</span>
            <div><b>{f.authorName || ROLE[f.fromRole] || 'Reviewer'}</b><small>{ROLE[f.fromRole] || f.fromRole}</small></div>
            <time>{fmtDate(f.at)}</time>
          </div>
          <p>{f.text}</p>
        </div>
      ) : <div className="ssc-mvp-empty">Reviewer comments on your MVP will show here.</div>}
    </div>
  )
}

/* ── templates: the format each deliverable should follow ── */
const saveBlob = (blob: Blob, name: string) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
/** the Eklav team's own template if it uploaded one, else the built-in one */
const downloadTemplate = (key: string, projectTitle: string, official?: MvpResource) => {
  if (official?.url) { window.open(official.url, '_blank', 'noopener'); return }
  const t = MVP_TEMPLATES[key]
  saveBlob(templateFile(t, projectTitle), t.file)
}

const TemplateView = ({ tkey, idea, official, onClose }: { tkey: string; idea: Idea; official?: MvpResource; onClose: () => void }) => {
  const t = MVP_TEMPLATES[tkey]
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  return createPortal(
    <div className="ssc-tplv-back" onClick={onClose}>
      <div className="ssc-tplv" role="dialog" aria-modal="true" aria-label={`${t.title} template`} onClick={(e) => e.stopPropagation()}>
        <div className="ssc-tplv-h">
          <span className="ssc-mvp-ic"><FileText size={20} /></span>
          <div><h4>{t.title} — format to follow</h4><p>{t.intro}</p></div>
          <button type="button" className="sc-icon-btn" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="ssc-tplv-b">
          {t.blocks.map((b) => (
            <section key={b.h} className="ssc-tplv-s">
              <h5>{b.h}</h5>
              <p>{b.tip}</p>
              {b.list && <ul>{b.list.map((x) => <li key={x}>{x}</li>)}</ul>}
              {b.table && (
                <div className="ssc-tplv-tw">
                  <table>
                    <thead><tr>{b.table.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                    <tbody>{b.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
                  </table>
                  <small>Example rows — replace with your own.</small>
                </div>
              )}
              {b.code && <pre>{b.code}</pre>}
            </section>
          ))}
          <section className="ssc-tplv-s ssc-tplv-check">
            <h5>Checklist before you upload</h5>
            <ul>{t.checklist.map((c) => <li key={c}><CheckCircle2 size={15} /> {c}</li>)}</ul>
          </section>
        </div>
        <div className="ssc-tplv-f">
          <small>{official ? `Official template from the Eklav team: ${official.title}` : t.file.endsWith('.md') ? 'Downloads a README you can drop into your project.' : 'Downloads a Word document — fill it in and save as PDF.'}</small>
          <button type="button" className="sc-btn" onClick={onClose}>Close</button>
          <button type="button" className="sc-btn is-primary" onClick={() => downloadTemplate(tkey, idea.title, official)}><Download size={14} /> Download template</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
