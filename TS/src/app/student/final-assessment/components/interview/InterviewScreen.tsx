import React, { useInsertionEffect } from 'react'
import { Spinner } from 'react-bootstrap'
import { FaMicrophone, FaStop, FaCheck, FaPen, FaCode, FaArrowLeft } from 'react-icons/fa'
import GazeScanOverlay from '@/app/student/self-interview/components/GazeScanOverlay'

// The answering screen of the Technical and HR interview rounds — laid out like the Aptitude and
// Coding parts: top bar (round · source · question X of N · timer · Review & submit), the question
// and the answer on the left, the question boxes + camera on the right, and a Previous / Next
// footer. Speech-to-text, the camera and submitting stay in each round's own component.

type Q = { _id: string; topic?: string; question: string }

export type InterviewScreenProps = {
  title: string                         // "Technical Interview"
  source: string                        // "Questions from your resume"
  questions: Q[]
  idx: number
  onGo: (i: number) => void
  isAnswered: (q: Q) => boolean
  timeLeft: number
  // Answer
  value: string
  onChange: (v: string) => void
  interim?: string
  recording: boolean
  onStartRecording: () => void
  onStopRecording: () => void
  // Optional "Code" tab (Technical round)
  codeTab?: React.ReactNode
  tab?: 'answer' | 'code'
  onTab?: (t: 'answer' | 'code') => void
  // Review
  reviewing: boolean
  onReview: (on: boolean) => void
  onSubmit: () => void
  submitting: boolean
  allAnswered: boolean
  answerOf: (q: Q) => string
  // Camera
  setVideoEl: (el: HTMLVideoElement | null) => void
  cameraOn: boolean
  gaze: any
  mirror?: boolean
  // Extra panel under the camera (resume skills / topics)
  extra?: { title: string; items: string[] }
}

const fmt = (s: number) => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, '0')}:${String(Math.max(0, s) % 60).padStart(2, '0')}`

export default function InterviewScreen(p: InterviewScreenProps) {
  useInsertionEffect(() => {
    let el = document.getElementById('iv-styles') as HTMLStyleElement | null
    if (!el) { el = document.createElement('style'); el.id = 'iv-styles'; document.head.appendChild(el) }
    if (el.textContent !== IV_CSS) el.textContent = IV_CSS
  }, [])

  const q = p.questions[p.idx]
  const last = p.idx === p.questions.length - 1
  const answered = p.questions.filter(p.isAnswered).length
  const tone = p.timeLeft <= 60 ? 'danger' : p.timeLeft <= 300 ? 'warn' : 'ok'
  const words = p.value.trim() ? p.value.trim().split(/\s+/).length : 0
  const tab = p.tab || 'answer'

  const top = (
    <div className="iv-top">
      <div className="iv-top-left">
        <span className="iv-brand">{p.title}</span>
        <span className="iv-sep" />
        <span className="iv-chip">{p.source}</span>
        {!p.reviewing && <>
          <span className="iv-sep" />
          <span className="iv-count">Question <b>{p.idx + 1}</b> of {p.questions.length}</span>
        </>}
      </div>
      <div className="iv-top-right">
        <div className={'iv-timer ' + tone} role="timer">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
          {fmt(p.timeLeft)}
        </div>
        {!p.reviewing && <button type="button" className="iv-btn danger" onClick={() => p.onReview(true)}>Review & submit</button>}
      </div>
    </div>
  )

  // ── Review: every question with its answer, then submit ──
  if (p.reviewing) {
    return (
      <div className="iv">
        {top}
        <div className="iv-review">
          <div className="iv-review-inner">
            <div className="iv-review-head">
              <h2>Review your answers</h2>
              <p>You've answered <b>{answered}</b> of {p.questions.length} questions. Click a question to change its answer.</p>
            </div>
            <div className="iv-review-list">
              {p.questions.map((x, i) => {
                const a = p.answerOf(x).trim()
                return (
                  <button type="button" key={x._id} className={'iv-review-item' + (a ? ' done' : '')} onClick={() => { p.onReview(false); p.onGo(i) }}>
                    <span className="iv-review-no">{a ? <FaCheck /> : i + 1}</span>
                    <span className="iv-review-body">
                      <span className="iv-review-q">{x.question}</span>
                      <span className={'iv-review-a' + (a ? '' : ' empty')}>{a || 'Not answered yet'}</span>
                    </span>
                    <span className="iv-review-edit"><FaPen /> Edit</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        <div className="iv-foot">
          <button type="button" className="iv-btn ghost" onClick={() => p.onReview(false)}><FaArrowLeft /> Back to questions</button>
          <div className="iv-foot-right">
            {!p.allAnswered && <span className="iv-foot-note">Answer every question to submit.</span>}
            <button type="button" className="iv-btn primary" onClick={p.onSubmit} disabled={!p.allAnswered || p.submitting}>
              {p.submitting ? <><Spinner size="sm" animation="border" /> Submitting…</> : <><FaCheck /> Submit interview</>}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="iv">
      {top}
      <div className="iv-body">
        {/* ── Question + answer ── */}
        <div className="iv-mainwrap">
          <main className="iv-main">
            <div className="iv-content">
              <div className="iv-card">
                <div className="iv-qhead">
                  <span className="iv-qno">Q{p.idx + 1}</span>
                  {q?.topic && <span className="iv-topic">{q.topic}</span>}
                </div>
                <h2 className="iv-question">{q?.question}</h2>

                {p.codeTab && (
                  <div className="iv-tabs">
                    <button type="button" className={tab === 'answer' ? 'on' : ''} onClick={() => p.onTab?.('answer')}><FaMicrophone /> Spoken answer</button>
                    <button type="button" className={tab === 'code' ? 'on' : ''} onClick={() => p.onTab?.('code')}><FaCode /> Code <small>optional</small></button>
                  </div>
                )}

                {tab === 'code' && p.codeTab ? (
                  <div className="iv-code">{p.codeTab}</div>
                ) : (
                  <>
                    <div className={'iv-answer' + (p.recording ? ' live' : '')}>
                      <textarea
                        value={p.value}
                        onChange={e => p.onChange(e.target.value)}
                        placeholder="Click “Start speaking” and answer aloud — your words appear here. You can also type or correct them."
                        rows={10}
                      />
                      {p.recording && p.interim && <div className="iv-interim">{p.interim}<span className="iv-caret" /></div>}
                    </div>
                    <div className={'iv-rec' + (p.recording ? ' live' : '')}>
                      {p.recording ? (
                        <button type="button" className="iv-mic stop" onClick={p.onStopRecording} aria-label="Stop speaking"><FaStop /></button>
                      ) : (
                        <button type="button" className="iv-mic" onClick={p.onStartRecording} aria-label="Start speaking"><FaMicrophone /></button>
                      )}
                      <div className="iv-rec-text">
                        {p.recording
                          ? <><b className="live">● Listening…</b> speak naturally — pause any time, your text is kept</>
                          : <><b>{p.value.trim() ? 'Answer saved' : 'Start speaking'}</b> {p.value.trim() ? '· click the mic to add more' : '· click the mic and answer aloud'}</>}
                      </div>
                      {p.recording && <div className="iv-wave">{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ animationDelay: `${(i % 7) * 0.09}s` }} />)}</div>}
                      <span className="iv-words">{words} word{words === 1 ? '' : 's'}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </main>

          <div className="iv-foot">
            <button type="button" className="iv-btn ghost" disabled={p.idx === 0} onClick={() => p.onGo(p.idx - 1)}>← Previous</button>
            {last
              ? <button type="button" className="iv-btn primary" onClick={() => p.onReview(true)}>Review & submit →</button>
              : <button type="button" className="iv-btn primary" onClick={() => p.onGo(p.idx + 1)}>Save & Next →</button>}
          </div>
        </div>

        {/* ── Right: question boxes + camera ── */}
        <aside className="iv-side">
          <div className="iv-panel">
            <div className="iv-panel-title">Questions</div>
            <div className="iv-grid">
              {p.questions.map((x, i) => (
                <button key={x._id} type="button" className={'iv-cell' + (i === p.idx ? ' current' : p.isAnswered(x) ? ' done' : '')}
                  onClick={() => p.onGo(i)} aria-label={`Question ${i + 1}${p.isAnswered(x) ? ', answered' : ''}`}>{i + 1}</button>
              ))}
            </div>
            <div className="iv-legend">
              <span><i className="done" /> Answered · {answered}</span>
              <span><i /> Not answered · {p.questions.length - answered}</span>
              <span><i className="current" /> Current</span>
            </div>
            {p.extra && p.extra.items.length > 0 && (
              <div className="iv-extra">
                <div className="iv-panel-title">{p.extra.title}</div>
                <div className="iv-tags">
                  {p.extra.items.slice(0, 10).map(t => <span key={t}>{t}</span>)}
                  {p.extra.items.length > 10 && <span>+{p.extra.items.length - 10} more</span>}
                </div>
              </div>
            )}
          </div>

          {/* Camera preview only — proctoring is tallied in the background, nothing flashes */}
          <div className="iv-cam">
            <div className="iv-cam-head"><span><span className={'iv-recdot' + (p.cameraOn ? ' on' : '')} /> {p.cameraOn ? 'Recording' : 'Camera off'}</span></div>
            <div className="iv-cam-video" style={p.mirror ? { transform: 'scaleX(-1)' } : undefined}>
              <video ref={p.setVideoEl} autoPlay muted playsInline />
              {p.gaze?.isReady && (
                <GazeScanOverlay
                  landmarks={p.gaze.landmarks} faceDetected={p.gaze.faceDetected} direction={p.gaze.direction}
                  isLookingAway={p.gaze.isLookingAway} violationCount={p.gaze.violationCount} lookAwaySeconds={p.gaze.lookAwaySeconds}
                  headDirection={p.gaze.headDirection} isHeadTurned={p.gaze.isHeadTurned}
                  headViolationCount={p.gaze.headViolationCount} headAwaySeconds={p.gaze.headAwaySeconds}
                  widen={1} calm
                />
              )}
              {!p.cameraOn && <div className="iv-cam-empty">Camera not started</div>}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

const IV_CSS = `
  .iv { --bg: #0b0d10; --panel: #13161b; --panel2: #191d23; --line: #262b33; --text: #e9ecf1; --muted: #8b93a1; --accent: #ff7a1a;
    position: fixed; inset: 0; z-index: 5; display: flex; flex-direction: column; background: var(--bg); color: var(--text); font-family: inherit; }
  .iv, .iv * { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.16) transparent; }
  .iv *::-webkit-scrollbar { width: 8px; height: 8px; } .iv *::-webkit-scrollbar-thumb { background: rgba(255,255,255,.14); border-radius: 8px; }

  .iv-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; height: 64px; padding: 0 24px; border-bottom: 1px solid var(--line); background: var(--panel); flex-shrink: 0; }
  .iv-top-left, .iv-top-right { display: flex; align-items: center; gap: 14px; min-width: 0; }
  .iv-brand { font-size: 16px; font-weight: 800; white-space: nowrap; }
  .iv-sep { width: 1px; height: 22px; background: var(--line); }
  .iv-chip { padding: 5px 12px; border-radius: 999px; border: 1px solid rgba(255,122,26,.45); background: rgba(255,122,26,.1); color: #fdba74; font-size: 12.5px; font-weight: 700; white-space: nowrap; }
  .iv-count { color: var(--muted); font-size: 15px; white-space: nowrap; } .iv-count b { color: var(--text); }
  .iv-timer { display: inline-flex; align-items: center; gap: 8px; height: 42px; padding: 0 16px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .iv-timer.warn { color: #fbbf24; border-color: rgba(251,191,36,.4); } .iv-timer.danger { color: #f87171; border-color: rgba(248,113,113,.5); }

  .iv-body { flex: 1; min-height: 0; display: flex; }
  .iv-mainwrap { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .iv-main { flex: 1; min-height: 0; overflow-y: auto; }
  .iv-content { max-width: 1000px; margin: 0 auto; padding: 26px 40px 30px; }
  .iv-card { padding: 24px 26px; border: 1px solid var(--line); border-radius: 16px; background: var(--panel); }
  .iv-qhead { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
  .iv-qno { padding: 4px 10px; border-radius: 8px; background: var(--panel2); color: var(--muted); font-size: 12.5px; font-weight: 800; }
  .iv-topic { padding: 4px 11px; border-radius: 999px; background: rgba(59,130,246,.12); color: #93c5fd; font-size: 12px; font-weight: 700; }
  .iv-question { margin: 0 0 20px; color: #fff; font-size: 21px; font-weight: 700; line-height: 1.5; }

  .iv-tabs { display: inline-flex; gap: 4px; margin-bottom: 14px; padding: 4px; border-radius: 11px; background: var(--bg); border: 1px solid var(--line); }
  .iv-tabs button { display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 16px; border: 0; border-radius: 8px; background: transparent; color: var(--muted); font-size: 13.5px; font-weight: 700; cursor: pointer; }
  .iv-tabs button.on { background: var(--accent); color: #fff; }
  .iv-tabs small { font-weight: 600; opacity: .75; }
  .iv-code { border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: #1e1e1e; }
  .iv-code-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; background: var(--panel2); border-bottom: 1px solid var(--line); }
  .iv-code-bar > span { color: var(--muted); font-size: 13px; }
  .iv-select-wrap { display: inline-flex; align-items: center; gap: 10px; margin: 0; }
  .iv-select-wrap > span { color: var(--muted); font-size: 12.5px; font-weight: 700; }
  .iv-select { height: 36px; min-width: 150px; padding: 0 34px 0 12px; border: 1px solid var(--line); border-radius: 9px; background-color: var(--bg); color: var(--text); font-size: 13.5px; font-weight: 600; font-family: inherit; cursor: pointer; outline: none; appearance: none; -webkit-appearance: none;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238b93a1' stroke-width='2.5' stroke-linecap='round'><path d='M6 9l6 6 6-6'/></svg>");
    background-repeat: no-repeat; background-position: right 12px center; }
  .iv-select:hover { border-color: #3a414c; }
  .iv-select:focus { border-color: var(--accent); }
  .iv-select option { background: #13161b; color: #e9ecf1; }

  .iv-answer { position: relative; border: 1px solid var(--line); border-radius: 12px; background: var(--bg); transition: border-color .15s; }
  .iv-answer:focus-within { border-color: var(--accent); }
  .iv-answer.live { border-color: rgba(239,68,68,.55); }
  .iv-answer textarea { display: block; width: 100%; min-height: 220px; padding: 16px 18px; border: 0; outline: 0; resize: vertical; background: transparent; color: #fff; font-size: 15.5px; line-height: 1.75; font-family: inherit; }
  .iv-answer textarea::placeholder { color: #5b6370; }
  .iv-interim { padding: 0 18px 14px; color: #9aa3b2; font-size: 14.5px; font-style: italic; }
  .iv-caret { display: inline-block; width: 2px; height: 15px; margin-left: 3px; vertical-align: -2px; background: var(--accent); animation: iv-blink 1s steps(2) infinite; }
  @keyframes iv-blink { 50% { opacity: 0; } }

  .iv-rec { display: flex; align-items: center; gap: 14px; margin-top: 12px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--line); background: var(--bg); }
  .iv-rec.live { border-color: rgba(239,68,68,.45); }
  .iv-mic { display: grid; place-items: center; width: 48px; height: 48px; flex-shrink: 0; border: 0; border-radius: 50%; background: var(--accent); color: #fff; font-size: 18px; cursor: pointer; box-shadow: 0 6px 18px rgba(255,122,26,.3); }
  .iv-mic.stop { background: #ef4444; box-shadow: 0 0 0 6px rgba(239,68,68,.18); }
  .iv-rec-text { flex: 1; min-width: 0; color: var(--muted); font-size: 14px; }
  .iv-rec-text b { color: var(--text); } .iv-rec-text b.live { color: #f87171; }
  .iv-wave { display: flex; align-items: center; gap: 3px; height: 28px; }
  .iv-wave i { width: 3px; border-radius: 3px; background: #ef4444; animation: iv-wave .7s ease-in-out infinite alternate; }
  @keyframes iv-wave { from { height: 5px; } to { height: 24px; } }
  .iv-words { flex-shrink: 0; padding: 3px 10px; border-radius: 999px; background: var(--panel2); color: var(--muted); font-size: 12px; font-weight: 700; }

  .iv-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 40px; border-top: 1px solid var(--line); background: var(--panel); flex-shrink: 0; }
  .iv-foot-right { display: flex; align-items: center; gap: 14px; }
  .iv-foot-note { color: var(--muted); font-size: 13px; }
  .iv-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 44px; padding: 0 22px; border: 1px solid transparent; border-radius: 10px; font-size: 14.5px; font-weight: 700; cursor: pointer; }
  .iv-btn:disabled { opacity: .45; cursor: not-allowed; }
  .iv-btn.primary { background: var(--accent); color: #fff; }
  .iv-btn.ghost { background: var(--panel2); border-color: var(--line); color: var(--text); }
  .iv-btn.danger { background: #dc2626; color: #fff; }

  .iv-side { width: 320px; flex-shrink: 0; display: flex; flex-direction: column; gap: 14px; padding: 18px; border-left: 1px solid var(--line); background: var(--panel); overflow: hidden; }
  .iv-panel { flex: 1; min-height: 0; overflow-y: auto; }
  .iv-panel-title { margin-bottom: 12px; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
  .iv-grid { display: grid; grid-template-columns: repeat(auto-fill, 36px); gap: 6px; }
  .iv-cell { width: 36px; height: 36px; padding: 0; border: 1.5px solid var(--line); border-radius: 8px; background: var(--panel2); color: var(--muted); font-size: 13px; font-weight: 700; cursor: pointer; }
  .iv-cell:hover { border-color: #3a414c; color: var(--text); }
  .iv-cell.done { border-color: rgba(34,197,94,.5); background: rgba(34,197,94,.14); color: #86efac; }
  .iv-cell.current { border-color: var(--accent); background: var(--accent); color: #fff; }
  .iv-legend { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 10px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); color: var(--muted); font-size: 11.5px; }
  .iv-legend span { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
  .iv-legend i { width: 12px; height: 12px; border-radius: 4px; border: 1.5px solid var(--line); background: var(--panel2); }
  .iv-legend i.done { border-color: rgba(34,197,94,.5); background: rgba(34,197,94,.3); }
  .iv-legend i.current { border-color: var(--accent); background: var(--accent); }
  .iv-extra { margin-top: 16px; padding-top: 14px; border-top: 1px dashed var(--line); }
  .iv-tags { display: flex; flex-wrap: wrap; gap: 6px; }
  .iv-tags span { padding: 3px 10px; border-radius: 999px; background: var(--panel2); border: 1px solid var(--line); color: #cfd5de; font-size: 12px; }
  .iv-cam { flex-shrink: 0; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: #000; }
  .iv-cam-head { display: flex; align-items: center; padding: 8px 12px; background: var(--panel2); color: var(--muted); font-size: 12px; font-weight: 600; }
  .iv-cam-head > span { display: inline-flex; align-items: center; gap: 7px; }
  .iv-recdot { width: 8px; height: 8px; border-radius: 50%; background: #4b5563; } .iv-recdot.on { background: #94a3b8; }
  .iv-cam-video { position: relative; }
  .iv-cam-video video { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; background: #000; }
  .iv-cam-empty { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); font-size: 12.5px; }

  .iv-review { flex: 1; min-height: 0; overflow-y: auto; }
  .iv-review-inner { max-width: 960px; margin: 0 auto; padding: 28px 40px; }
  .iv-review-head h2 { margin: 0 0 6px; color: #fff; font-size: 22px; font-weight: 800; }
  .iv-review-head p { margin: 0 0 18px; color: var(--muted); font-size: 14.5px; } .iv-review-head b { color: var(--text); }
  .iv-review-list { display: flex; flex-direction: column; gap: 10px; }
  .iv-review-item { display: flex; align-items: flex-start; gap: 14px; width: 100%; padding: 16px 18px; border: 1px solid var(--line); border-radius: 14px; background: var(--panel); color: inherit; text-align: left; cursor: pointer; transition: border-color .15s; }
  .iv-review-item:hover { border-color: #3a414c; }
  .iv-review-item.done { border-left: 3px solid #22c55e; }
  .iv-review-no { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; border-radius: 8px; background: var(--panel2); color: var(--muted); font-size: 13px; font-weight: 800; }
  .iv-review-item.done .iv-review-no { background: rgba(34,197,94,.15); color: #4ade80; }
  .iv-review-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .iv-review-q { color: #fff; font-size: 15px; font-weight: 650; line-height: 1.5; }
  .iv-review-a { color: #b6bdc8; font-size: 14px; line-height: 1.6; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .iv-review-a.empty { color: #f87171; font-style: italic; }
  .iv-review-edit { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; color: var(--muted); font-size: 12.5px; font-weight: 700; }

  @media (max-width: 960px) {
    .iv-body { flex-direction: column; overflow-y: auto; }
    .iv-side { width: 100%; border-left: 0; border-top: 1px solid var(--line); }
    .iv-chip, .iv-sep { display: none; }
    .iv-content, .iv-review-inner { padding: 18px 16px; }
    .iv-foot { padding: 12px 16px; }
  }
`
