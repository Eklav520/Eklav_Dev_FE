/* Eklav admin → idea → Incubation: set up the program (cohort, dates, manager, benefits, seed grant),
   manage the goals the team works towards, and reply to their monthly check-ins. Colleges see it read-only. */
import { useState } from 'react'
import {
  FaCalendarAlt, FaCheck, FaCheckCircle, FaClock, FaEdit, FaFlag, FaGift, FaPlus, FaReply, FaRocket, FaRupeeSign, FaSpinner,
  FaTimes, FaTrash, FaUserTie, FaUsers, FaBullseye, FaComments, FaPaperclip, FaExclamationTriangle,
} from 'react-icons/fa'
import {
  GOAL_STATUS, INC_BENEFITS, type Idea, type IncCheckin, type IncGoal, type StartupApi, fmtDate, fmtINR, programWeek,
} from '../startupShared'
import { ProofList } from '../StartupParts'

const toDay = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60e3).toISOString().slice(0, 10) : '')
const fromDay = (d: string) => (d ? new Date(`${d}T09:00:00`).toISOString() : null)

const IncubationAdmin = ({ idea, api, onApply }: { idea: Idea; api: StartupApi; onApply: (i: Idea, msg: string) => void }) => {
  const n = idea.incubation
  if (!n) return null
  const pw = programWeek(n.startDate, n.endDate)
  const done = n.goals.filter((g) => g.status === 'done').length
  const waiting = n.checkins.filter((c) => !c.reply).length
  return (
    <div className="scr-inc">
      <div className="scr-mvp-sum">
        <div className="scr-mvp-pct"><b>{n.progress}%</b><small>Program progress</small></div>
        <div className="scr-inc-facts">
          {pw && <span><FaCalendarAlt /> {idea.stage === 'launched' ? 'Program complete' : pw.started ? `Week ${pw.week} of ${pw.total}` : `Starts ${fmtDate(n.startDate)}`}</span>}
          <span><FaBullseye /> {done}/{n.goals.length} goals done</span>
          <span className={waiting ? 'is-warn' : ''}><FaComments /> {n.checkins.length} check-in{n.checkins.length === 1 ? '' : 's'}{waiting ? ` · ${waiting} waiting for a reply` : ''}</span>
        </div>
        {idea.stage === 'launched'
          ? <span className="sc-badge t-purple"><FaRocket size={10} /> Launched {fmtDate(n.launchedAt)}</span>
          : <span className="sc-badge t-green">In incubation</span>}
      </div>
      {!n.canManage && <p className="scr-note">Eklav runs the incubation program. You can follow the startup’s goals and check-ins here.</p>}
      <ProgramBox idea={idea} api={api} onApply={onApply} />
      <GoalsBox idea={idea} api={api} onApply={onApply} />
      <CheckinsBox idea={idea} api={api} onApply={onApply} />
    </div>
  )
}
export default IncubationAdmin

/* ── the program ── */
const ProgramBox = ({ idea, api, onApply }: { idea: Idea; api: StartupApi; onApply: (i: Idea, msg: string) => void }) => {
  const n = idea.incubation!
  const [editing, setEditing] = useState(false)
  const init = () => ({
    cohort: n.cohort, startDate: toDay(n.startDate), endDate: toDay(n.endDate), demoDayAt: toDay(n.demoDayAt),
    managerName: n.managerName, managerContact: n.managerContact, benefits: n.benefits, seedFund: n.seedFund ? String(n.seedFund) : '',
    workspace: n.workspace, welcomeNote: n.welcomeNote,
  })
  const [f, setF] = useState(init)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const save = async () => {
    setBusy(true); setErr('')
    try {
      const j = await api<{ data: Idea }>(`/ideas/${idea._id}/incubation/setup`, {
        method: 'POST',
        json: { ...f, startDate: fromDay(f.startDate), endDate: fromDay(f.endDate), demoDayAt: fromDay(f.demoDayAt), seedFund: Number(f.seedFund) || 0 },
      })
      onApply(j.data, 'Incubation program saved'); setEditing(false)
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  const toggle = (k: string) => setF((p) => ({ ...p, benefits: p.benefits.includes(k) ? p.benefits.filter((x) => x !== k) : [...p.benefits, k] }))

  if (editing) {
    return (
      <div className="scr-box scr-mr-box scr-inc-form">
        <h6><FaGift /> Incubation program</h6>
        <div className="scr-inc-grid">
          <div className="is-wide"><label className="scr-mr-l" htmlFor="inc-c">Cohort</label>
            <input id="inc-c" className="scr-mr-in" maxLength={120} value={f.cohort} onChange={(e) => setF({ ...f, cohort: e.target.value })} placeholder="e.g. Eklav Incubation · Cohort 3 (Jan 2027)" /></div>
          <div><label className="scr-mr-l" htmlFor="inc-s">Starts</label><input id="inc-s" className="scr-mr-in" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></div>
          <div><label className="scr-mr-l" htmlFor="inc-d">Demo Day</label><input id="inc-d" className="scr-mr-in" type="date" value={f.demoDayAt} onChange={(e) => setF({ ...f, demoDayAt: e.target.value })} /></div>
          <div><label className="scr-mr-l" htmlFor="inc-e">Ends</label><input id="inc-e" className="scr-mr-in" type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></div>
          <div><label className="scr-mr-l" htmlFor="inc-m">Incubation manager</label><input id="inc-m" className="scr-mr-in" maxLength={120} value={f.managerName} onChange={(e) => setF({ ...f, managerName: e.target.value })} placeholder="Name" /></div>
          <div><label className="scr-mr-l" htmlFor="inc-mc">Manager contact</label><input id="inc-mc" className="scr-mr-in" maxLength={160} value={f.managerContact} onChange={(e) => setF({ ...f, managerContact: e.target.value })} placeholder="Email or phone" /></div>
          <div><label className="scr-mr-l" htmlFor="inc-f">Seed grant (₹)</label><input id="inc-f" className="scr-mr-in" type="number" min={0} value={f.seedFund} onChange={(e) => setF({ ...f, seedFund: e.target.value })} placeholder="0" /></div>
        </div>
        <label className="scr-mr-l">Benefits the startup gets</label>
        <div className="scr-inc-bens">
          {INC_BENEFITS.map((b) => (
            <button key={b.key} type="button" role="checkbox" aria-checked={f.benefits.includes(b.key)} className={f.benefits.includes(b.key) ? 'is-on' : ''} onClick={() => toggle(b.key)}>
              {f.benefits.includes(b.key) ? <FaCheckCircle /> : <span className="scr-inc-box" />}<b>{b.label}</b><small>{b.text}</small>
            </button>
          ))}
        </div>
        {f.benefits.includes('workspace') && <input className="scr-mr-in" maxLength={200} value={f.workspace} onChange={(e) => setF({ ...f, workspace: e.target.value })} placeholder="Workspace — e.g. Eklav Hub, Hitech City, desk 14" />}
        <label className="scr-mr-l" htmlFor="inc-w">Welcome note for the team</label>
        <textarea id="inc-w" className="scr-mr-in" rows={2} maxLength={1500} value={f.welcomeNote} onChange={(e) => setF({ ...f, welcomeNote: e.target.value })}
          placeholder="Shown at the top of the team’s Incubation tab." />
        {err && <span className="scr-ms-err">{err}</span>}
        <div className="scr-ms-review-f">
          <small>The team sees this in their Incubation tab.</small>
          <button type="button" className="aui-btn aui-btn-sm" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
          <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" disabled={busy} onClick={save}>{busy ? <FaSpinner className="aui-spin" /> : <FaCheck />} Save program</button>
        </div>
      </div>
    )
  }

  const bens = INC_BENEFITS.filter((b) => n.benefits.includes(b.key))
  return (
    <div className="scr-box scr-mr-box">
      <h6><FaGift /> Incubation program
        {n.canManage && <button type="button" className="scr-mr-link" onClick={() => { setF(init()); setErr(''); setEditing(true) }}><FaEdit size={10} /> Edit</button>}</h6>
      <div className="scr-inc-prog">
        <div>
          <b className="scr-inc-cohort">{n.cohort || 'Cohort not named'}</b>
          <dl className="scr-mr-kv">
            <dt><FaCalendarAlt /> Program</dt><dd>{n.startDate ? `${fmtDate(n.startDate)} – ${fmtDate(n.endDate)}` : <em>Not set</em>}</dd>
            <dt><FaFlag /> Demo Day</dt><dd>{n.demoDayAt ? fmtDate(n.demoDayAt) : <em>Not set</em>}</dd>
            <dt><FaUserTie /> Manager</dt><dd>{n.managerName ? `${n.managerName}${n.managerContact ? ` · ${n.managerContact}` : ''}` : <em>Not assigned</em>}</dd>
            <dt><FaRupeeSign /> Seed grant</dt><dd>{n.seedFund ? fmtINR(n.seedFund) : <em>None</em>}</dd>
          </dl>
        </div>
        <div>
          <small className="scr-inc-sub">Benefits</small>
          {bens.length ? <div className="scr-mr-tags">{bens.map((b) => <span key={b.key}>{b.label}{b.key === 'workspace' && n.workspace ? ` · ${n.workspace}` : ''}</span>)}</div>
            : <p className="scr-note">No benefits selected.</p>}
          {n.welcomeNote && <><small className="scr-inc-sub" style={{ marginTop: 12 }}>Welcome note</small><p className="scr-inc-welcome">{n.welcomeNote}</p></>}
        </div>
      </div>
    </div>
  )
}

/* ── goals ── */
const GoalsBox = ({ idea, api, onApply }: { idea: Idea; api: StartupApi; onApply: (i: Idea, msg: string) => void }) => {
  const n = idea.incubation!
  const [adding, setAdding] = useState(false)
  const [editId, setEditId] = useState('')
  return (
    <div className="scr-box scr-mr-box">
      <h6><FaBullseye /> Goals <span className="scr-mr-h-n">The team updates status and progress; you set the goals</span></h6>
      {n.goals.length ? (
        <ul className="scr-inc-goals">
          {n.goals.map((g, i) => editId === g._id
            ? <li key={g._id} className="is-edit"><GoalForm idea={idea} api={api} goal={g} onDone={(j, msg) => { onApply(j, msg); setEditId('') }} onCancel={() => setEditId('')} /></li>
            : <GoalItem key={g._id} idea={idea} api={api} g={g} n={i + 1} onApply={onApply} onEdit={() => setEditId(g._id)} />)}
        </ul>
      ) : <p className="scr-note">No goals yet.</p>}
      {n.canManage && (adding
        ? <div className="scr-inc-add"><GoalForm idea={idea} api={api} onDone={(j, msg) => { onApply(j, msg); setAdding(false) }} onCancel={() => setAdding(false)} /></div>
        : <button type="button" className="aui-btn aui-btn-sm scr-inc-addbtn" onClick={() => setAdding(true)}><FaPlus size={10} /> Add goal</button>)}
    </div>
  )
}

const GoalItem = ({ idea, api, g, n, onApply, onEdit }: { idea: Idea; api: StartupApi; g: IncGoal; n: number; onApply: (i: Idea, msg: string) => void; onEdit: () => void }) => {
  const [busy, setBusy] = useState(false)
  const late = g.status !== 'done' && g.dueDate && new Date(g.dueDate).getTime() < Date.now()
  const pct = g.status === 'done' ? 100 : g.progress
  const remove = async () => {
    if (!window.confirm(`Remove the goal “${g.title}”?`)) return
    setBusy(true)
    try { const j = await api<{ data: Idea }>(`/ideas/${idea._id}/incubation/goals/${g._id}`, { method: 'DELETE' }); onApply(j.data, 'Goal removed') }
    catch (e: any) { window.alert(e.message) } finally { setBusy(false) }
  }
  return (
    <li className={`is-${g.status}`}>
      <span className="scr-inc-gring" style={{ ['--p' as string]: `${pct}%` }}>{g.status === 'done' ? <FaCheck size={11} /> : <b>{pct}%</b>}</span>
      <div className="scr-inc-gt">
        <b><em>{n}.</em> {g.title}</b>
        {g.target && <small>{g.target}</small>}
        <div className="scr-inc-gm">
          <span className={`sc-badge t-${GOAL_STATUS[g.status].tone}`}>{GOAL_STATUS[g.status].label}</span>
          {g.dueDate && <span className={late ? 'is-late' : ''}><FaClock size={10} /> Due {fmtDate(g.dueDate)}{late ? ' · overdue' : ''}</span>}
          {g.updatedByName && <span>Updated by {g.updatedByName} · {fmtDate(g.updatedAt)}</span>}
        </div>
        {g.note && <p className="scr-inc-gnote">“{g.note}”</p>}
        {g.proofs?.length > 0 ? (
          <div className="scr-inc-proof">
            <span className="scr-inc-proof-l"><FaPaperclip size={10} /> Proof · {g.proofs.length}</span>
            <ProofList docs={g.proofs} />
          </div>
        ) : g.status !== 'todo' && (
          <span className="scr-inc-noproof"><FaExclamationTriangle size={10} /> No proof attached yet</span>
        )}
      </div>
      {idea.incubation!.canManage && (
        <span className="scr-inc-gacts">
          <button type="button" className="aui-icon-btn" title="Edit goal" onClick={onEdit}><FaEdit size={11} /></button>
          <button type="button" className="aui-icon-btn" title="Remove goal" disabled={busy} onClick={remove}>{busy ? <FaSpinner className="aui-spin" size={11} /> : <FaTrash size={11} />}</button>
        </span>
      )}
    </li>
  )
}

const GoalForm = ({ idea, api, goal, onDone, onCancel }: { idea: Idea; api: StartupApi; goal?: IncGoal; onDone: (i: Idea, msg: string) => void; onCancel: () => void }) => {
  const [f, setF] = useState({ title: goal?.title || '', target: goal?.target || '', dueDate: toDay(goal?.dueDate || null) })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const save = async () => {
    if (!f.title.trim()) { setErr('Name the goal'); return }
    setBusy(true); setErr('')
    try {
      const path = goal ? `/ideas/${idea._id}/incubation/goals/${goal._id}` : `/ideas/${idea._id}/incubation/goals`
      const j = await api<{ data: Idea }>(path, { method: goal ? 'PUT' : 'POST', json: { ...f, dueDate: fromDay(f.dueDate) } })
      onDone(j.data, goal ? 'Goal updated' : 'Goal added')
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="scr-inc-gform">
      <input className="scr-mr-in" autoFocus maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Goal — e.g. Sign 3 paying customers" />
      <div className="scr-mr-row">
        <input className="scr-mr-in" maxLength={300} value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} placeholder="How we know it is done (optional)" />
        <input className="scr-mr-in" type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} aria-label="Due date" />
      </div>
      {err && <span className="scr-ms-err">{err}</span>}
      <div className="scr-ms-review-f">
        <small />
        <button type="button" className="aui-btn aui-btn-sm" disabled={busy} onClick={onCancel}><FaTimes size={10} /> Cancel</button>
        <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" disabled={busy || !f.title.trim()} onClick={save}>{busy ? <FaSpinner className="aui-spin" /> : <FaCheck />} {goal ? 'Save goal' : 'Add goal'}</button>
      </div>
    </div>
  )
}

/* ── check-ins ── */
const CheckinsBox = ({ idea, api, onApply }: { idea: Idea; api: StartupApi; onApply: (i: Idea, msg: string) => void }) => {
  const n = idea.incubation!
  return (
    <div className="scr-box scr-mr-box">
      <h6><FaComments /> Monthly check-ins <span className="scr-mr-h-n">Shared by the team · newest first</span></h6>
      {n.checkins.length
        ? <div className="scr-inc-cis">{n.checkins.map((c) => <CheckinItem key={c._id} idea={idea} api={api} c={c} onApply={onApply} />)}</div>
        : <p className="scr-note">The team has not shared a check-in yet. They post one each month from their Incubation tab.</p>}
    </div>
  )
}

const CheckinItem = ({ idea, api, c, onApply }: { idea: Idea; api: StartupApi; c: IncCheckin; onApply: (i: Idea, msg: string) => void }) => {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const reply = async () => {
    setBusy(true); setErr('')
    try { const j = await api<{ data: Idea }>(`/ideas/${idea._id}/incubation/checkins/${c._id}/reply`, { method: 'POST', json: { text } }); onApply(j.data, 'Reply sent to the team'); setText('') }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className={`scr-inc-ci${c.reply ? '' : ' is-open'}`}>
      <div className="scr-inc-ci-h">
        <b>{new Date(c.at).toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</b>
        <small>{c.byName || 'Team'} · {fmtDate(c.at)}</small>
        <span className="scr-inc-ci-m">
          {c.users != null && <span><FaUsers size={10} /> {c.users.toLocaleString('en-IN')} users</span>}
          {c.revenue != null && <span><FaRupeeSign size={10} /> {c.revenue.toLocaleString('en-IN')}</span>}
        </span>
      </div>
      <p>{c.summary}</p>
      {(c.blockers || c.help) && (
        <div className="scr-inc-ci-bh">
          {c.blockers && <div><small>Blockers</small>{c.blockers}</div>}
          {c.help && <div><small>Help needed</small>{c.help}</div>}
        </div>
      )}
      {c.reply ? (
        <div className="scr-inc-ci-r"><FaReply /><div><b>{c.replyByName || 'Eklav'} · {fmtDate(c.replyAt)}</b>{c.reply}</div></div>
      ) : idea.incubation!.canManage ? (
        <div className="scr-inc-ci-form">
          <textarea className="scr-mr-in" rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) reply() }}
            placeholder="Reply to the team — answers, intros, next steps…" />
          {err && <span className="scr-ms-err">{err}</span>}
          <div className="scr-ms-review-f">
            <small>{c.help ? 'They asked for help — answer it here.' : 'Ctrl + Enter to send'}</small>
            <button type="button" className="aui-btn aui-btn-sm aui-btn-primary" disabled={busy || !text.trim()} onClick={reply}>{busy ? <FaSpinner className="aui-spin" /> : <FaReply />} Reply</button>
          </div>
        </div>
      ) : <small className="scr-inc-wait"><FaClock size={10} /> Waiting for Eklav’s reply</small>}
    </div>
  )
}
