/* GD result: individual performance (screen 3). Each student sees their own
   marks in detail; other participants show only their total. */
import { useEffect, useState } from 'react'
import { FaArrowLeft, FaCheckCircle, FaRobot, FaSpinner, FaTrophy, FaThumbsUp, FaExclamationTriangle, FaQuoteRight, FaRobot as FaAi, FaCrown, FaComments, FaClock, FaUsers } from 'react-icons/fa'

type Scores = Record<string, number | undefined>
type Participant = {
  userId: string; name: string; isAi?: boolean; isHost?: boolean; left?: boolean; isMe?: boolean
  speakingSeconds?: number; words?: number; scores?: Scores; overall?: number | null
  roundScores?: { r1?: number; r2?: number }; fillers?: { word: string; count: number }[]
  strengths?: string[]; improvements?: string[]; summary?: string
}
type Turn = { round: number; order: number; userId: string; name: string; isAi?: boolean; seconds?: number; text?: string }
type Session = { _id: string; topic: { title: string; category: string }; seats: number; turnSeconds: number; rubric?: number; participants: Participant[]; turns: Turn[]; groupSummary?: string; createdAt: string }

// rubric 2 (current): marks out of
const RUBRIC: [string, string, number][] = [
  ['communication', 'Communication Skills', 20],
  ['content', 'Content Relevance', 20],
  ['confidence', 'Confidence', 15],
  ['fluency', 'Fluency', 15],
  ['vocabulary', 'Vocabulary', 10],
  ['listening', 'Listening Skills', 10],
  ['teamwork', 'Team Participation', 10],
]
// first GDs were scored out of 10 per skill
const RUBRIC_1: [string, string, number][] = [
  ['content', 'Content', 10], ['communication', 'Communication', 10], ['leadership', 'Leadership', 10], ['teamwork', 'Teamwork', 10], ['conclusion', 'Conclusion', 10],
]
const COLORS = ['#ff7a00', '#db2777', '#0891b2', '#16a34a', '#7c3aed', '#ca8a04']
const tone = (n: number) => (n >= 75 ? '#16a34a' : n >= 50 ? '#ff7a00' : '#dc2626')
const fmt = (s = 0) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()

/** compact: the result card only (used inside Recent Discussions on the dashboard) */
export default function GdResults({ sessionId, token, baseURL, onBack, compact, onOpenFull }: { sessionId: string; token: string; baseURL: string; onBack: () => void; compact?: boolean; onOpenFull?: () => void }) {
  const [s, setS] = useState<Session | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    setS(null); setErr(null)
    fetch(`${baseURL}/api/student/gd/session/${sessionId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => (d.success ? setS(d.session) : setErr(d.message || 'Could not load the result')))
      .catch(() => setErr('Could not load the result'))
  }, [sessionId, token, baseURL])

  if (err) return <div className="gd-card gr-center"><p>{err}</p><button className="gd-btn" onClick={onBack}><FaArrowLeft /> Back</button><style>{CSS}</style></div>
  if (!s) return <div className="gd-card gr-center"><FaSpinner className="gd-spin" size={22} /><p>Loading result…</p><style>{CSS}</style></div>

  const me = s.participants.find((p) => p.isMe)
  const overall = me?.overall ?? 0
  const rubric = (s.rubric || 1) === 2 ? RUBRIC : RUBRIC_1
  const d = new Date(s.createdAt)
  const sessionCode = `GD-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${s._id.slice(-4).toUpperCase()}`
  const r1 = me?.roundScores?.r1, r2 = me?.roundScores?.r2
  const ranked = s.participants.map((p, i) => ({ ...p, seat: i + 1 }))
  // the Participants box lists only real students, numbered P1, P2…
  const students = ranked.filter((p) => !p.isAi).map((p, i) => ({ ...p, seat: i + 1 }))

  return (
    <div className={`gr${compact ? ' is-compact' : ''}`}>
      <div className="gd-card gr-head">
        {!compact && <button className="gd-btn gr-back" onClick={onBack} title="Back to GD dashboard"><FaArrowLeft /></button>}
        <span className="gr-head-ic"><FaTrophy /></span>
        <div className="gr-head-t">
          <h2>GD Result – Individual Performance</h2>
          <p>Topic: “{s.topic.title}”</p>
        </div>
        <span className="gr-done"><FaCheckCircle /> Completed</span>
        <div className="gr-meta"><span>Session ID: <b>{sessionCode}</b></span><span>Date: <b>{d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</b></span></div>
        {compact && onOpenFull && <button className="gd-btn gr-full" onClick={onOpenFull}>Full result & transcript</button>}
      </div>

      <div className="gr-grid">
        {/* participants */}
        <div className="gd-card gr-people">
          <div className="gr-people-h"><span>Participants</span><span className="gr-people-n">{students.length}</span><span className="gr-people-ts">Total Score</span></div>
          <div className="gr-people-list">
            {students.map((p) => {
              const role = [p.isMe && 'You', p.isHost && 'Host', p.isAi && 'AI participant', p.left && 'Left early'].filter(Boolean).join(' · ') || 'Student'
              return (
                <div key={p.userId} className={`gr-person${p.isMe ? ' is-me' : ''}`}>
                  <span className="gr-av" style={{ background: p.isAi ? '#7c3aed' : COLORS[(p.seat - 1) % COLORS.length] }}>{p.isAi ? <FaRobot /> : initials(p.name)}</span>
                  <div className="gr-pinfo">
                    <span className="gr-pname">P{p.seat} – {p.name}{p.isHost && <FaCrown className="gr-crown" title="Host" />}</span>
                    <small>{role}</small>
                  </div>
                  {p.isAi
                    ? <span className="gr-score is-ai">Not scored</span>
                    : p.overall != null
                      ? <span className="gr-score" style={{ color: tone(p.overall), background: `${tone(p.overall)}14`, borderColor: `${tone(p.overall)}40` }}><b>{p.overall}</b>/100</span>
                      : <span className="gr-score is-ai">–</span>}
                </div>
              )
            })}
          </div>
          {(() => {
            const scored = ranked.filter((p) => !p.isAi && p.overall != null)
            if (!scored.length) return null
            const avg = Math.round(scored.reduce((n, p) => n + (p.overall || 0), 0) / scored.length)
            const myRank = me ? [...scored].sort((a, b) => (b.overall || 0) - (a.overall || 0)).findIndex((p) => p.isMe) + 1 : 0
            return (
              <div className="gr-people-foot">
                {myRank > 0 && <div><small>Your rank</small><b>#{myRank}<span> of {scored.length}</span></b></div>}
                <div><small>Group average</small><b>{avg}<span>/100</span></b></div>
              </div>
            )
          })()}
        </div>

        {/* my marks */}
        <div className="gd-card gr-mine">
          {me ? (
            <>
              {(() => {
                const grade = overall >= 85 ? 'Excellent' : overall >= 70 ? 'Good' : overall >= 50 ? 'Average' : 'Needs work'
                const items = rubric.map(([k, label, max]) => { const v = me.scores?.[k] ?? 0; return { k, label, max, v, pct: Math.round((v / max) * 100) } })
                const best = [...items].sort((a, b) => b.pct - a.pct)[0]
                const weak = [...items].sort((a, b) => a.pct - b.pct)[0]
                return (
                  <>
                    <div className="gr-mine-h">
                      <span className="gr-av gr-av-sm" style={{ background: COLORS[(ranked.find((p) => p.isMe)!.seat - 1) % COLORS.length] }}>{initials(me.name)}</span>
                      <h3>Your Performance – {me.name}</h3>
                      <span className="gr-grade" style={{ color: tone(overall), background: `${tone(overall)}14`, borderColor: `${tone(overall)}40` }}>{grade}</span>
                    </div>
                    <div className="gr-mine-body">
                      <div className="gr-ring-wrap">
                        <div className="gr-ring" style={{ background: `conic-gradient(${tone(overall)} ${overall * 3.6}deg, #eef2f6 0)` }}>
                          <span><b>{overall}</b><small>/100</small></span>
                        </div>
                        <small>Overall score</small>
                      </div>
                      <div className="gr-bars">
                        {items.map((it) => (
                          <div key={it.k} className="gr-bar">
                            <span>{it.label}</span>
                            <div className="gr-track"><i style={{ width: `${it.pct}%`, background: tone(it.pct) }} /></div>
                            <b>{it.v} / {it.max}</b>
                          </div>
                        ))}
                      </div>
                    </div>
                    {best && weak && best.k !== weak.k && (
                      <div className="gr-mine-foot">
                        <div className="is-good"><small>Strongest skill</small><b>{best.label}</b><em>{best.pct}%</em></div>
                        <div className="is-focus"><small>Focus next on</small><b>{weak.label}</b><em>{weak.pct}%</em></div>
                      </div>
                    )}
                  </>
                )
              })()}
            </>
          ) : <p className="gd-muted">You were not scored in this GD.</p>}
        </div>

        {/* strengths / improvements / fillers */}
        <div className="gr-col gr-col-fb">
          <div className="gr-box is-green">
            <h4><FaThumbsUp /> Strengths</h4>
            {me?.strengths?.length ? <ul>{me.strengths.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p>Nothing to highlight this time.</p>}
          </div>
          <div className="gr-box is-amber">
            <h4><FaExclamationTriangle /> Areas for Improvement</h4>
            <ul>{(me?.improvements || []).map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
          <div className="gr-box is-red">
            <h4><FaQuoteRight /> Filler Words (Detected)</h4>
            {me?.fillers?.length ? <div className="gr-chips">{me.fillers.map((f) => <span key={f.word}>{f.word} ({f.count})</span>)}</div> : <p>{(s.rubric || 1) === 2 ? 'No filler words detected. Well done!' : 'Not measured for this GD.'}</p>}
          </div>
        </div>

        {/* rounds + AI feedback */}
        <div className="gr-col gr-col-rd">
          <div className="gd-card">
            <h3>Round-wise Performance</h3>
            {[['Round 1', r1], ['Round 2', r2]].map(([l, v]) => (
              <div key={l as string} className="gr-round">
                <span>{l}</span>
                <b>{v != null ? `${v} / 50` : '–'}</b>
                <div className="gr-track"><i style={{ width: `${v != null ? ((v as number) / 50) * 100 : 0}%` }} /></div>
                <em>{v != null ? `${Math.round(((v as number) / 50) * 100)}%` : ''}</em>
              </div>
            ))}
          </div>
          <div className="gd-card gr-ai">
            <h3><span className="gr-ai-ic"><FaAi /></span> AI Feedback</h3>
            <p>{me?.summary || s.groupSummary || 'No feedback available.'}</p>
          </div>
        </div>
      </div>

      {!compact && (() => {
        const total = s.participants.reduce((n, x) => n + (x.speakingSeconds || 0), 0)
        const rounds = [...new Set(s.turns.map((t) => t.round))]
        return (
          <div className="gr-grid-2">
            <div className="gr-col">
              <div className="gd-card gr-sec">
                <div className="gr-sec-h"><span className="gr-sec-ic"><FaClock /></span><h3>Speaking Time</h3><span className="gr-chip">Total {fmt(total)}</span></div>
                <div className="gr-st">
                  {ranked.map((p) => {
                    const share = total ? Math.round(((p.speakingSeconds || 0) / total) * 100) : 0
                    const color = p.isAi ? '#8b5cf6' : COLORS[(p.seat - 1) % COLORS.length]
                    return (
                      <div key={p.userId} className={`gr-st-row${p.isMe ? ' is-me' : ''}`}>
                        <span className="gr-av gr-av-sm" style={{ background: p.isAi ? '#7c3aed' : color }}>{p.isAi ? <FaRobot /> : initials(p.name)}</span>
                        <div className="gr-st-main">
                          <div className="gr-st-top">
                            <span className="gr-st-name">P{p.seat} – {p.name}{p.isMe ? ' (You)' : ''}{p.isAi && <em>AI</em>}</span>
                            <b>{fmt(p.speakingSeconds)}</b>
                            <small>{share}%</small>
                          </div>
                          <div className="gr-track"><i style={{ width: `${share}%`, background: color }} /></div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
              {s.groupSummary && (
                <div className="gd-card gr-sec">
                  <div className="gr-sec-h"><span className="gr-sec-ic is-blue"><FaUsers /></span><h3>How the Group Did</h3></div>
                  <p className="gr-summary">{s.groupSummary}</p>
                </div>
              )}
            </div>
            <div className="gd-card gr-sec">
              <div className="gr-sec-h"><span className="gr-sec-ic"><FaComments /></span><h3>Full Discussion</h3><span className="gr-chip">{s.turns.length} turns</span></div>
              <div className="gr-transcript">
                {rounds.map((rd) => (
                  <div key={rd} className="gr-round-block">
                    <div className="gr-round-sep"><span>Round {rd}{rd === rounds[rounds.length - 1] && rounds.length > 1 ? ' · Summary & Conclusion' : ' · Opening & Discussion'}</span></div>
                    {s.turns.filter((t) => t.round === rd).map((t, i) => {
                      const seat = s.participants.findIndex((p) => p.userId === t.userId) + 1
                      const mine = t.userId === me?.userId
                      return (
                        <div key={i} className={`gr-msg${mine ? ' is-me' : ''}${t.isAi ? ' is-ai' : ''}`}>
                          <span className="gr-av gr-av-sm" style={{ background: t.isAi ? '#7c3aed' : COLORS[(seat - 1) % COLORS.length] }}>P{seat}</span>
                          <div className="gr-msg-b">
                            <div className="gr-msg-h"><b>{t.name}{mine ? ' (You)' : ''}</b>{t.isAi && <em>AI</em>}<span>{fmt(t.seconds)}</span></div>
                            <p>{t.text || <i className="gr-dim">Did not speak</i>}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      })()}
      <style>{CSS}</style>
    </div>
  )
}

const CSS = `
.gr{display:flex;flex-direction:column;gap:14px;container-type:inline-size}
.gr-center{display:flex;flex-direction:column;align-items:center;gap:10px;padding:40px}
.gr-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;border-bottom:3px solid #ff7a00}
.gr-back{width:38px;height:38px;padding:0}
.gr-full{border-color:#fdba74;color:#c2410c;background:#fff7ed}
.gr-head-ic{width:46px;height:46px;border-radius:12px;background:#ff7a00;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:20px}
.gr-head-t{flex:1;min-width:240px}
.gd-page .gr-head-t h2{font-size:20px;font-weight:800;color:#0f172a}
.gr-head-t p{margin:2px 0 0;color:#334155;font-size:13.5px;font-weight:600}
.gr-done{display:inline-flex;gap:6px;align-items:center;background:#dcfce7;color:#15803d;border:1px solid #bbf7d0;border-radius:999px;padding:6px 14px;font-weight:800;font-size:13px}
.gr-meta{display:flex;flex-direction:column;gap:2px;font-size:12.5px;color:#475569;text-align:right}
.gr-grid{display:grid;grid-template-columns:minmax(230px,.85fr) minmax(0,1.45fr) minmax(0,1.1fr) minmax(0,1fr);gap:14px;align-items:stretch}
@container (max-width:1100px){.gr-grid{grid-template-columns:1fr 1fr}}
@container (max-width:640px){.gr-grid{grid-template-columns:1fr}}
/* compact: one panel on the dashboard, in place of Recent Discussions */
.gr.is-compact{gap:12px;background:var(--dash-card-bg,#fff);border:1px solid var(--dash-border,#e2e8f0);border-top:3px solid #ff7a00;border-radius:16px;padding:14px;box-shadow:0 1px 3px rgba(15,23,42,.06)}
.gr.is-compact .gr-head{border:0;box-shadow:none;padding:0;background:none;gap:12px}
.gr.is-compact .gr-head-ic{width:40px;height:40px;font-size:18px}
.gd-page .gr.is-compact .gr-head-t h2{font-size:18px}
.gr.is-compact .gr-head-t p{font-size:13px}
.gr.is-compact .gr-done{padding:4px 12px;font-size:12.5px}
.gr.is-compact .gr-full{padding:6px 12px;font-size:12.5px}
.gr.is-compact .gr-grid{grid-template-columns:minmax(200px,.9fr) minmax(0,1.45fr) minmax(0,1.05fr) minmax(0,1fr);gap:10px;align-items:stretch}
@container (max-width:1100px){.gr.is-compact .gr-grid{grid-template-columns:1fr 1fr}}
@container (max-width:640px){.gr.is-compact .gr-grid{grid-template-columns:1fr}}
.gr.is-compact .gd-card{padding:12px;border-radius:12px;box-shadow:none}
.gr.is-compact .gr-col{gap:8px}
.gr.is-compact .gr-people{padding:8px}
.gr.is-compact .gr-person{padding:6px 6px;font-size:12.5px}
.gr.is-compact .gr-av{width:28px;height:28px;font-size:11px}
.gr.is-compact .gr-mine h3{font-size:14px;margin-bottom:8px}
.gr.is-compact .gr-mine-body{gap:14px;flex-wrap:nowrap}
.gr.is-compact .gr-ring{width:108px;height:108px}
.gr.is-compact .gr-ring span{width:84px;height:84px}
.gr.is-compact .gr-ring b{font-size:28px}
.gr.is-compact .gr-bars{min-width:0}
.gr.is-compact .gr-bar{grid-template-columns:minmax(0,1.3fr) minmax(40px,1fr) 44px;gap:8px;font-size:12px;padding:3px 0}
.gr.is-compact .gr-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gr.is-compact .gr-bar b{font-size:12px}
.gr.is-compact .gr-box{padding:9px 12px;border-radius:10px}
.gr.is-compact .gr-box h4{font-size:13px;margin-bottom:5px}
.gr.is-compact .gr-box ul{font-size:12px;line-height:1.5}
.gr.is-compact .gd-card h3{font-size:14px}
.gr.is-compact .gr-round{grid-template-columns:56px 50px 1fr 36px;font-size:12.5px;padding:4px 0}
.gr.is-compact .gr-ai p{font-size:12.5px;line-height:1.55}
.gr.is-compact .gr-ai{flex:1}
.gr-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:stretch}
.gr-grid-2>.gr-col{display:contents}
.gr-grid-2>.gr-col>:only-child{grid-column:1/-1}
.gr-grid-2>.gr-sec{grid-column:1/-1}
.gr-grid-2 .gr-summary{flex:1}
@container (max-width:800px){.gr-grid-2{grid-template-columns:1fr}}
.gr-people{padding:14px;display:flex;flex-direction:column;gap:10px}
.gr-people-h{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:800;color:#0f172a;padding:2px 4px 10px;border-bottom:1px solid #f1f5f9}
.gr-people-n{background:#f1f5f9;color:#475569;border-radius:999px;padding:1px 8px;font-size:11px}
.gr-people-ts{margin-left:auto;color:#64748b;font-weight:700;font-size:11.5px;text-transform:uppercase;letter-spacing:.04em}
.gr-people-list{display:flex;flex-direction:column;gap:6px}
.gr-person{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid #f1f5f9;border-radius:12px;font-size:13px;background:#fff}
.gr-person.is-me{background:#fff7ed;border-color:#fed7aa;box-shadow:inset 3px 0 0 #ff7a00}
.gr-pinfo{flex:1;min-width:0;display:flex;flex-direction:column}
.gr-pinfo small{font-size:11px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gr-score{flex:0 0 auto;display:inline-flex;align-items:baseline;gap:1px;font-size:11px;font-weight:700;border:1px solid;border-radius:999px;padding:3px 10px;font-variant-numeric:tabular-nums}
.gr-score b{font-size:15px;font-weight:800}
.gr-score.is-ai{color:#7c3aed;background:#f5f3ff;border-color:#ddd6fe;font-size:11px}
.gr-people-foot{margin-top:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px;padding-top:10px;border-top:1px dashed #e2e8f0}
.gr-people-foot>div{background:#f8fafc;border:1px solid #eef2f6;border-radius:10px;padding:8px 10px;display:flex;flex-direction:column}
.gr-people-foot small{font-size:11px;color:#64748b;font-weight:600}
.gr-people-foot b{font-size:18px;font-weight:800;color:#0f172a}
.gr-people-foot b span{font-size:11px;color:#64748b;font-weight:600}
.gr-pname{flex:1;min-width:0;display:flex;gap:4px;align-items:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gr-pname small{color:#94a3b8}
.gr-crown{color:#f59e0b;font-size:11px}
.gr-av{width:32px;height:32px;border-radius:50%;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;flex:0 0 auto}
.gr-av-sm{width:28px;height:28px;font-size:10.5px}
.gr-mine h3{font-size:15px}
.gr-mine-body{display:flex;gap:20px;align-items:center;flex-wrap:wrap;justify-content:center}
.gr-ring{width:132px;height:132px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:0 0 auto}
.gr-ring span{width:104px;height:104px;border-radius:50%;background:var(--dash-card-bg,#fff);display:flex;flex-direction:column;align-items:center;justify-content:center}
.gr-ring b{font-size:34px;font-weight:800;line-height:1}
.gr-ring small{color:#64748b;font-size:13px}
.gr-bars{flex:1 1 260px;min-width:0}
.gr-bar{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(48px,1fr) 46px;gap:12px;align-items:center;font-size:12.5px;padding:5px 0}
.gr-bar>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gr-bar b{text-align:right;font-size:12.5px}
.gr-bar-wide{grid-template-columns:1fr 1.4fr 48px}
.gr-track{height:8px;border-radius:5px;background:#f1f5f9;overflow:hidden}
.gr-track i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#ff9a3c,#ff7a00)}
.gr-col{display:flex;flex-direction:column;gap:14px;min-width:0}
.gr-grid>.gr-col>:last-child{flex:1}
/* full result page: 3 columns on top, the three feedback boxes side by side below */
.gr:not(.is-compact) .gr-grid{grid-template-columns:minmax(240px,.8fr) minmax(0,1.55fr) minmax(0,1fr);grid-template-areas:"people mine rd" "fb fb fb"}
.gr:not(.is-compact) .gr-people{grid-area:people}
.gr:not(.is-compact) .gr-mine{grid-area:mine;container-type:inline-size}
.gr:not(.is-compact) .gr-col-rd{grid-area:rd}
.gr:not(.is-compact) .gr-col-fb{grid-area:fb;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch}
.gr:not(.is-compact) .gr-col-fb>:last-child{flex:initial}
.gr:not(.is-compact) .gr-mine-body{flex-wrap:nowrap;justify-content:flex-start;align-items:center}
.gr:not(.is-compact) .gr-bars{flex:1 1 auto}
@container (max-width:440px){.gr:not(.is-compact) .gr-mine-body{flex-wrap:wrap;justify-content:center}}
@container (max-width:1100px){.gr:not(.is-compact) .gr-grid{grid-template-columns:minmax(230px,.8fr) minmax(0,1.4fr);grid-template-areas:"people mine" "rd rd" "fb fb"}.gr:not(.is-compact) .gr-col-rd{display:grid;grid-template-columns:1fr 1.4fr}}
@container (max-width:720px){.gr:not(.is-compact) .gr-grid{grid-template-columns:1fr;grid-template-areas:"people" "mine" "rd" "fb"}.gr:not(.is-compact) .gr-col-fb,.gr:not(.is-compact) .gr-col-rd{grid-template-columns:1fr}}
.gr-mine{display:flex;flex-direction:column}
.gr-mine-body{flex:1;padding:6px 0}
.gr-mine{gap:12px}
.gr-mine-h{display:flex;align-items:center;gap:10px}
.gd-page .gr-mine-h h3{margin:0;flex:1;min-width:0;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gr-grade{flex:0 0 auto;font-size:11.5px;font-weight:800;border:1px solid;border-radius:999px;padding:3px 10px}
.gr-ring-wrap{display:flex;flex-direction:column;align-items:center;gap:8px}
.gr-ring-wrap>small{font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em}
.gr-ring{box-shadow:0 6px 18px rgba(15,23,42,.08)}
.gr-bar{padding:6px 0;border-bottom:1px dashed #f1f5f9}
.gr-bar:last-child{border-bottom:0}
.gr-bar>span{color:#334155;font-weight:600}
.gr-mine-foot{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:10px;border-top:1px solid #f1f5f9}
.gr-mine-foot>div{display:grid;grid-template-columns:1fr auto;align-items:center;column-gap:8px;border-radius:10px;padding:8px 12px;border:1px solid}
.gr-mine-foot small{grid-column:1/-1;font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em}
.gr-mine-foot b{font-size:13px;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gr-mine-foot em{font-style:normal;font-weight:800;font-size:13px}
.gr-mine-foot .is-good{background:#f0fdf4;border-color:#bbf7d0}.gr-mine-foot .is-good small,.gr-mine-foot .is-good em{color:#15803d}
.gr-mine-foot .is-focus{background:#fff7ed;border-color:#fed7aa}.gr-mine-foot .is-focus small,.gr-mine-foot .is-focus em{color:#c2410c}
.gr.is-compact .gr-mine-foot{display:none}
.gr.is-compact .gr-mine-h h3{font-size:14px}
.gr.is-compact .gr-ring-wrap>small{display:none}
.gr.is-compact .gr-bar{border-bottom:0}
.gr-box{border-radius:14px;padding:14px 16px;border:1px solid}
.gr-box h4{font-size:14px;font-weight:800;display:flex;gap:8px;align-items:center;margin:0 0 8px}
.gr-box ul{margin:0;padding-left:18px;font-size:12.5px;line-height:1.6;color:#1e293b}
.gr-box p{margin:0;font-size:12.5px;color:#475569}
.gr-box.is-green{background:#f0fdf4;border-color:#bbf7d0}.gr-box.is-green h4{color:#15803d}
.gr-box.is-amber{background:#fffbeb;border-color:#fde68a}.gr-box.is-amber h4{color:#b45309}
.gr-box.is-red{background:#fef2f2;border-color:#fecaca}.gr-box.is-red h4{color:#b91c1c}
.gr-chips{display:flex;flex-wrap:wrap;gap:6px}
.gr-chips span{background:#fff;border:1px solid #fca5a5;color:#b91c1c;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700}
.gr-round{display:grid;grid-template-columns:62px 58px 1fr 40px;gap:8px;align-items:center;font-size:13px;padding:6px 0}
.gr-round em{font-style:normal;color:#475569;font-size:12px;text-align:right}
.gr-ai{background:#faf5ff;border-color:#e9d5ff}
.gr-ai-ic{width:28px;height:28px;border-radius:8px;background:#ede9fe;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center}
.gr-ai p{margin:0;font-size:13px;line-height:1.6;color:#334155}
.gr-sec{display:flex;flex-direction:column;gap:14px}
.gr-sec-h{display:flex;align-items:center;gap:10px}
.gd-page .gr-sec-h h3{margin:0;font-size:16px;font-weight:800;color:#0f172a;flex:1}
.gr-sec-ic{width:32px;height:32px;border-radius:9px;background:#fff1e6;color:#ea580c;display:inline-flex;align-items:center;justify-content:center;font-size:14px;flex:0 0 auto}
.gr-sec-ic.is-blue{background:#e0f2fe;color:#0284c7}
.gr-chip{font-size:12px;font-weight:700;color:#475569;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:999px;padding:3px 10px;white-space:nowrap}
.gr-st{display:flex;flex-direction:column;gap:4px}
.gr-st-row{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:10px}
.gr-st-row.is-me{background:#fff7ed}
.gr-st-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.gr-st-top{display:flex;align-items:baseline;gap:10px;font-size:13.5px}
.gr-st-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#1e293b;font-weight:600}
.gr-st-name em,.gr-msg-h em{font-style:normal;font-size:10.5px;font-weight:800;color:#7c3aed;background:#f3e8ff;border-radius:6px;padding:1px 6px;margin-left:6px}
.gr-st-top b{font-variant-numeric:tabular-nums;color:#0f172a}
.gr-st-top small{width:38px;text-align:right;color:#64748b;font-weight:600}
.gr-summary{margin:0;font-size:13.5px;line-height:1.7;color:#334155;background:#f8fafc;border-left:3px solid #0284c7;border-radius:0 10px 10px 0;padding:12px 14px}
.gr-transcript{display:flex;flex-direction:column;gap:14px;max-height:560px;overflow-y:auto;overflow-x:hidden;padding-right:8px;scrollbar-width:thin;scrollbar-color:#cbd5e1 transparent}
.gr-transcript::-webkit-scrollbar{width:6px}
.gr-transcript::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:999px}
.gr-transcript::-webkit-scrollbar-button{display:none;height:0}
.gr-round-block{display:flex;flex-direction:column;gap:10px}
.gr-round-sep{display:flex;align-items:center;gap:10px;font-size:11.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#94a3b8}
.gr-round-sep::before,.gr-round-sep::after{content:'';flex:1;height:1px;background:#e2e8f0}
.gr-msg{display:flex;gap:12px;align-items:flex-start}
.gr-msg-b{flex:1;min-width:0;background:#f8fafc;border:1px solid #eef2f6;border-radius:4px 14px 14px 14px;padding:10px 14px}
.gr-msg.is-me .gr-msg-b{background:#fff7ed;border-color:#fed7aa}
.gr-msg.is-ai .gr-msg-b{background:#faf5ff;border-color:#ede9fe}
.gr-msg-h{display:flex;align-items:center;gap:4px;margin-bottom:4px}
.gr-msg-h b{font-size:13px;color:#0f172a}
.gr-msg-h span{margin-left:auto;font-size:11.5px;color:#64748b;font-weight:700;font-variant-numeric:tabular-nums}
.gr-msg p{margin:0;font-size:13.5px;line-height:1.65;color:#334155;overflow-wrap:anywhere}
.gr-dim{color:#94a3b8}
`
