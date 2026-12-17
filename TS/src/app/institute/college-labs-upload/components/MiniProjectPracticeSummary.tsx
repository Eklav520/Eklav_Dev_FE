import { useState } from 'react'
import { FaCheck, FaCheckCircle, FaChevronDown, FaFlagCheckered, FaFlask, FaMicrophone, FaRobot, FaTimesCircle } from 'react-icons/fa'
import { fmtDate } from './miniProjectAdminShared'

/* Faculty view of a student's Practice tab: milestones ticked, the latest AI code review,
   the last feature-test run and graded viva attempts. A guide for marking, not marks. */

export type PracticeSummary = {
  milestones: { key: string; week: number; title: string; done: boolean }[]
  review: {
    at: string; score: number; summary: string
    areas: { key: string; label: string; score: number; max: number; comment: string }[]
    issues: { file: string; line: number; severity: string; message: string }[]
  } | null
  reviews: number
  tests: { at: string; passed: number; total: number; results: { name: string; hidden: boolean; passed: boolean; status: string }[] } | null
  testCount: number
  viva: { submittedAt: string; score: number; summary: string; questions: { q: string; answer: string; score: number; feedback: string }[] }[]
}

const tone = (pct: number) => (pct >= 70 ? 'is-hi' : pct >= 50 ? 'is-mid' : 'is-lo')

const MiniProjectPracticeSummary = ({ practice, studentName }: { practice: PracticeSummary | null; studentName: string }) => {
  const [openViva, setOpenViva] = useState<number | null>(null)
  if (!practice) return <div className="aui-empty">No practice data.</div>
  const done = practice.milestones.filter(m => m.done).length
  const best = practice.viva.reduce((m, v) => Math.max(m, v.score || 0), -1)
  const who = studentName || 'The student'

  return (
    <div className="mpp">
      <p className="mpp-intro">What {who} did on the Practice tab. The AI scores are a guide for your marking, not part of the marks.</p>
      <div className="mpp-stats">
        <div><FaFlagCheckered /><b>{done}/{practice.milestones.length}</b><small>Milestones</small></div>
        <div><FaRobot /><b>{practice.review ? `${practice.review.score}/100` : '—'}</b><small>AI review ({practice.reviews} run{practice.reviews === 1 ? '' : 's'})</small></div>
        <div><FaFlask /><b>{practice.tests ? `${practice.tests.passed}/${practice.tests.total}` : '—'}</b><small>{practice.testCount ? 'Tests passed' : 'No tests set'}</small></div>
        <div><FaMicrophone /><b>{best >= 0 ? `${best}/100` : '—'}</b><small>Best viva ({practice.viva.length} attempt{practice.viva.length === 1 ? '' : 's'})</small></div>
      </div>

      <div className="mpp-grid">
        <section className="mpp-card">
          <h5><FaFlagCheckered /> Milestones</h5>
          <ul className="mpp-ms">
            {practice.milestones.map(m => (
              <li key={m.key} className={m.done ? 'is-done' : ''}>
                <span>{m.done ? <FaCheck size={9} /> : null}</span><em>Week {m.week}</em> {m.title}
              </li>
            ))}
          </ul>
        </section>

        <section className="mpp-card">
          <h5><FaRobot /> Latest AI code review</h5>
          {practice.review ? (
            <>
              <div className="mpp-rev-top"><b className={tone(practice.review.score)}>{practice.review.score}</b><span>/100 · {fmtDate(practice.review.at, true)}</span></div>
              {practice.review.summary && <p className="mpp-text">{practice.review.summary}</p>}
              {practice.review.areas.map(a => (
                <div key={a.key} className={`mpp-area ${tone((a.score / a.max) * 100)}`} title={a.comment}>
                  <span>{a.label}</span><div><i style={{ width: `${(a.score / a.max) * 100}%` }} /></div><b>{a.score}/{a.max}</b>
                </div>
              ))}
              {practice.review.issues.length > 0 && <p className="mpp-muted">{practice.review.issues.length} issue{practice.review.issues.length === 1 ? '' : 's'} found ({practice.review.issues.filter(i => i.severity === 'error').length} errors)</p>}
            </>
          ) : <p className="mpp-muted">No AI review run yet.</p>}
        </section>

        <section className="mpp-card">
          <h5><FaFlask /> Feature tests</h5>
          {practice.tests ? (
            <>
              <p className="mpp-muted">Last run {fmtDate(practice.tests.at, true)}</p>
              <ul className="mpp-tests">
                {practice.tests.results.map((r, i) => (
                  <li key={i} className={r.passed ? 'is-pass' : 'is-fail'}>
                    {r.passed ? <FaCheckCircle /> : <FaTimesCircle />} {r.hidden ? <i>Hidden test</i> : r.name}{!r.passed && <small>{r.status}</small>}
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="mpp-muted">{practice.testCount ? 'The student has not run the tests yet.' : 'This project has no feature tests. Add them in Edit Project → Practice.'}</p>}
        </section>

        <section className="mpp-card">
          <h5><FaMicrophone /> Viva practice</h5>
          {practice.viva.length === 0 && <p className="mpp-muted">No viva attempts yet.</p>}
          {practice.viva.map((v, n) => (
            <div key={n} className="mpp-viva">
              <button type="button" onClick={() => setOpenViva(o => (o === n ? null : n))}>
                <span>Attempt {n + 1}</span><small>{fmtDate(v.submittedAt, true)}</small><b className={tone(v.score)}>{v.score}/100</b>
                <FaChevronDown size={10} style={{ transform: openViva === n ? 'rotate(180deg)' : undefined }} />
              </button>
              {openViva === n && (
                <div className="mpp-viva-b">
                  {v.summary && <p className="mpp-text">{v.summary}</p>}
                  {v.questions.map((q, i) => (
                    <div key={i} className="mpp-q">
                      <div><b>Q{i + 1}.</b> {q.q} <em>{q.score}/10</em></div>
                      <p>{q.answer || <i>No answer</i>}</p>
                      {q.feedback && <small>{q.feedback}</small>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      </div>

      <style>{`
        .mpp { display: flex; flex-direction: column; gap: 14px; }
        .mpp-intro { margin: 0; font-size: .8rem; color: #9ca3af; }
        .mpp-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        .mpp-stats > div { display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto; column-gap: 10px; align-items: center; padding: 12px 14px; border-radius: 12px; background: #111315; border: 1px solid #25282b; }
        .mpp-stats svg { grid-row: span 2; color: #ff9a3c; font-size: 1.1rem; }
        .mpp-stats b { font-size: 1.05rem; color: #f3f4f6; } .mpp-stats small { font-size: .7rem; color: #858a90; }
        .mpp-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
        @media (max-width: 1000px) { .mpp-grid, .mpp-stats { grid-template-columns: 1fr 1fr; } .mpp-grid { grid-template-columns: 1fr; } }
        .mpp-card { padding: 14px 16px; border-radius: 12px; background: #111315; border: 1px solid #25282b; min-width: 0; }
        .mpp-card h5 { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; font-size: .88rem; font-weight: 700; color: #f3f4f6; }
        .mpp-card h5 svg { color: #ff9a3c; }
        .mpp-muted { margin: 4px 0 0; font-size: .76rem; color: #858a90; }
        .mpp-text { margin: 0 0 8px; font-size: .8rem; color: #d1d5db; line-height: 1.5; }
        .mpp-ms, .mpp-tests { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; font-size: .8rem; color: #d1d5db; }
        .mpp-ms li { display: flex; align-items: center; gap: 8px; }
        .mpp-ms li > span { width: 16px; height: 16px; border-radius: 5px; border: 1.5px solid #4b5058; display: grid; place-items: center; color: #fff; flex-shrink: 0; }
        .mpp-ms li.is-done > span { background: #22c55e; border-color: #22c55e; }
        .mpp-ms em { font-style: normal; font-size: .68rem; font-weight: 700; color: #ff9a3c; }
        .mpp-rev-top { display: flex; align-items: baseline; gap: 6px; margin-bottom: 6px; } .mpp-rev-top b { font-size: 1.6rem; } .mpp-rev-top span { font-size: .74rem; color: #858a90; }
        .is-hi { --t: #4ade80; } .is-mid { --t: #fbbf24; } .is-lo { --t: #f87171; }
        .mpp-rev-top b.is-hi, .mpp-rev-top b.is-mid, .mpp-rev-top b.is-lo, .mpp-viva b { color: var(--t); }
        .mpp-area { display: grid; grid-template-columns: 130px 1fr 44px; gap: 8px; align-items: center; font-size: .74rem; color: #cbd5e1; margin-top: 5px; }
        .mpp-area > div { height: 5px; border-radius: 9px; background: #25282b; overflow: hidden; } .mpp-area i { display: block; height: 100%; background: var(--t); }
        .mpp-area b { text-align: right; color: #e5e7eb; }
        .mpp-tests li { display: flex; align-items: center; gap: 8px; } .mpp-tests li small { margin-left: auto; color: #f87171; font-size: .7rem; }
        .mpp-tests .is-pass svg { color: #4ade80; } .mpp-tests .is-fail svg { color: #f87171; }
        .mpp-viva { border: 1px solid #25282b; border-radius: 10px; margin-top: 6px; overflow: hidden; }
        .mpp-viva > button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: 0; background: #17191c; color: #e5e7eb; font-size: .8rem; cursor: pointer; }
        .mpp-viva > button small { flex: 1; text-align: left; color: #858a90; }
        .mpp-viva-b { padding: 10px 12px; display: flex; flex-direction: column; gap: 10px; }
        .mpp-q { font-size: .78rem; color: #d1d5db; } .mpp-q em { font-style: normal; color: #ff9a3c; font-weight: 700; margin-left: 4px; }
        .mpp-q p { margin: 4px 0; color: #9ca3af; white-space: pre-wrap; } .mpp-q small { color: #c4b5fd; }
      `}</style>
    </div>
  )
}

export default MiniProjectPracticeSummary
