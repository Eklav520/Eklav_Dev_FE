import { Fragment } from 'react'
import { FaMagic, FaLightbulb, FaRegCommentDots, FaRobot, FaSpinner } from 'react-icons/fa'

/* Right panel before the answer is submitted.
   - With an outline for the loaded topic (POST /writing/scaffold): each part with its
     frame — given words in purple, {{blanks}} as orange chips.
   - Otherwise: the general structure of the writing type with examples.
   Beginner level gets the outline put into the editor to fill in. */

type Mode = 'essay' | 'email' | 'summary'
type Part = { label: string; what: string; example: string }
type Guide = { title: string; parts: Part[]; phrases: string[]; template: string }
export type ScaffoldPart = { label: string; text: string }

export const GUIDES: Record<Mode, Guide> = {
  email: {
    title: 'How to write an email',
    parts: [
      { label: 'Subject line', what: 'One short line that says why you are writing.', example: 'Subject: Leave request from 10 to 16 March' },
      { label: 'Greeting', what: 'Greet the reader by title and name.', example: 'Dear Professor Rao,' },
      { label: 'Opening', what: 'Say in one sentence why you are writing.', example: 'I am writing to request leave for one week due to a family emergency.' },
      { label: 'Details', what: 'Give the reason, dates and important facts.', example: 'My grandmother is unwell, so I need to travel home from 10 to 16 March.' },
      { label: 'Request', what: 'Ask clearly for what you need.', example: 'Could I please submit my assignments by 20 March?' },
      { label: 'Closing', what: 'Thank the reader politely.', example: 'Thank you for your understanding.' },
      { label: 'Sign-off', what: 'End with a sign-off and your name.', example: 'Regards,\nPriya Sharma, B.Tech 2nd year' },
    ],
    phrases: ['I am writing to…', 'I would be grateful if…', 'Could you please…', 'Please let me know if…', 'I look forward to hearing from you.'],
    template:
      'Subject: [Why You Are Writing]\n\n' +
      'Dear [Name],\n\n' +
      'I am writing to [Reason For Writing].\n\n' +
      '[Explain The Details In 1-2 Sentences]\n\n' +
      'Could you please [What You Need]?\n\n' +
      'Thank you for your time.\n\n' +
      'Best regards,\n[Your Name]',
  },
  essay: {
    title: 'How to write an essay',
    parts: [
      { label: 'Introduction', what: 'Introduce the topic and give your main idea.', example: 'Online learning has changed how students study. In my opinion, it has more benefits than problems.' },
      { label: 'Body paragraph 1', what: 'Your first point, with a reason or example.', example: 'Firstly, students can learn at their own pace. For example, they can replay a difficult lecture.' },
      { label: 'Body paragraph 2', what: 'Your second point, with a reason or example.', example: 'Secondly, it saves travel time and money.' },
      { label: 'Conclusion', what: 'Sum up and repeat your main idea in new words.', example: 'In conclusion, online learning gives students more freedom and saves resources.' },
    ],
    phrases: ['In my opinion…', 'Firstly, … Secondly, …', 'For example, …', 'However, …', 'In conclusion, …'],
    template:
      '[Introduce The Topic]. In my opinion, [Your Main Idea].\n\n' +
      'Firstly, [Your First Point]. For example, [An Example].\n\n' +
      'Secondly, [Your Second Point]. For example, [An Example].\n\n' +
      'In conclusion, [Your Main Idea In New Words].',
  },
  summary: {
    title: 'How to write a summary',
    parts: [
      { label: 'Opening sentence', what: 'Say what the text is about.', example: 'The text explains how regular exercise improves health.' },
      { label: 'Main points', what: 'Give the 2–3 key ideas in your own words. Leave out small details and examples.', example: 'Exercise strengthens the heart, reduces stress and helps people sleep better.' },
      { label: 'Closing sentence', what: 'Give the overall message. Do not add your opinion.', example: 'Overall, the author suggests that even short daily exercise is valuable.' },
    ],
    phrases: ['The text explains…', 'According to the author…', 'The main point is…', 'It also mentions…', 'Overall, …'],
    template:
      'The text is about [The Main Topic].\n\n' +
      '[First Main Point]. [Second Main Point]. [Third Main Point].\n\n' +
      'Overall, [The Key Message Of The Text].',
  },
}

/** Split a template line into given text and [Placeholder] pieces ({{x}} is accepted too). */
export const frameParts = (text: string) =>
  text.split(/(\[[^\]\n]+\]|\{\{[^}]+\}\})/).filter(Boolean).map(seg => {
    const m = seg.match(/^\[([^\]\n]+)\]$/) || seg.match(/^\{\{([^}]+)\}\}$/)
    return m ? { blank: true, text: m[1].trim() } : { blank: false, text: seg }
  })

const isSubject = (p: ScaffoldPart) => /^\s*subject\s*:/i.test(p.text)
const isSignOff = (p: ScaffoldPart) => /sign|regards/i.test(p.label) || /^\s*(best regards|regards|yours|sincerely|thank you,|thanks,)/i.test(p.text)

/**
 * Draw a template into the answer editor, laid out like a real document:
 * header (subject line) · divider · body paragraphs · divider · footer (sign-off).
 * Given words are plain text; each [Placeholder] is a span the student types over.
 * Section names come from CSS (::before), so they never end up in the submitted text.
 */
export const buildTemplateDom = (el: HTMLElement, parts: ScaffoldPart[]) => {
  el.innerHTML = ''
  const head = parts.filter(isSubject)
  const foot = parts.length > 2 ? parts.filter((p, i) => i === parts.length - 1 && isSignOff(p)) : []
  const body = parts.filter(p => !head.includes(p) && !foot.includes(p))

  const paragraph = (part: ScaffoldPart) => {
    const block = document.createElement('div')
    block.className = 'wp-part'
    part.text.split('\n').forEach(line => {
      const row = document.createElement('div')
      frameParts(line).forEach(seg => {
        if (seg.blank) {
          const span = document.createElement('span')
          span.className = 'wp-ph'
          span.textContent = span.dataset.ph = `[${seg.text}]`
          row.appendChild(span)
        } else {
          row.appendChild(document.createTextNode(seg.text))
        }
      })
      if (!row.childNodes.length) row.appendChild(document.createElement('br'))
      block.appendChild(row)
    })
    return block
  }
  const section = (kind: 'head' | 'body' | 'foot', items: ScaffoldPart[]) => {
    if (!items.length) return
    const sec = document.createElement('div')
    sec.className = `wp-tsec wp-tsec-${kind}`
    items.forEach(p => sec.appendChild(paragraph(p)))
    el.appendChild(sec)
  }
  const divider = () => {
    const hr = document.createElement('div')
    hr.className = 'wp-divider'
    hr.contentEditable = 'false'
    el.appendChild(hr)
  }

  section('head', head)
  if (head.length && body.length) divider()
  section('body', body)
  if (foot.length) divider()
  section('foot', foot)
}

type Props = {
  mode: Mode
  beginner: boolean
  onUseTemplate: () => void
  /** Outline for the loaded topic, if it could be prepared. */
  parts?: ScaffoldPart[] | null
  loading?: boolean
}

const WritingGuide = ({ mode, beginner, onUseTemplate, parts, loading }: Props) => {
  const g = GUIDES[mode]
  return (
    <div className="wg">
      <div className="wg-head">
        <div>
          <span className="wg-kicker">Writing guide</span>
          <h3>{parts ? 'Outline for this topic' : g.title}</h3>
          <p>
            {parts
              ? beginner
                ? 'This template is already in your answer box. Replace every orange [placeholder] with your own words and explanation.'
                : 'Follow this outline part by part, in your own words.'
              : 'Follow this structure part by part.'}
          </p>
        </div>
        {beginner && !loading && (
          <button type="button" className="wg-use" onClick={onUseTemplate}>
            <FaMagic size={11} /> {parts ? 'Reset template' : 'Use this template'}
          </button>
        )}
      </div>

      {loading && (
        <div className="wg-loading"><FaSpinner className="wg-spin" size={12} /> Preparing an outline for this topic…</div>
      )}

      {parts ? (
        <ol className="wg-parts">
          {parts.map((p, i) => (
            <li key={i}>
              <span className="wg-no">{i + 1}</span>
              <div>
                <b>{p.label}</b>
                <div className="wg-frame">
                  {frameParts(p.text).map((s, j) => s.blank
                    ? <span key={j} className="wg-blank">[{s.text}]</span>
                    : <Fragment key={j}>{s.text}</Fragment>)}
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="wg-parts">
          {g.parts.map((p, i) => (
            <li key={p.label}>
              <span className="wg-no">{i + 1}</span>
              <div>
                <b>{p.label}</b>
                <small>{p.what}</small>
                <div className="wg-ex">{p.example}</div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="wg-phrases">
        <span><FaRegCommentDots size={11} /> Useful phrases</span>
        <div>{g.phrases.map(x => <em key={x}>{x}</em>)}</div>
      </div>

      <div className="wg-ai">
        <FaRobot size={13} />
        <span>When you submit, <b>AI feedback</b> appears here — score, corrections and a model answer. Only <b>your own words</b> are marked, not the given template.</span>
      </div>

      {beginner && (
        <div className="wg-tip"><FaLightbulb size={11} /> Click an orange <b>[placeholder]</b> and type to replace it. Press <b>Tab</b> to jump to the next one.</div>
      )}

      <style>{`
        .wg { padding: 2px 2px 12px; display: flex; flex-direction: column; gap: 16px; }
        .wg-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
        .wg-kicker { font-size: .68rem; font-weight: 800; color: #6c63ff; text-transform: uppercase; letter-spacing: .08em; }
        .wg-head h3 { font-size: 1.05rem; font-weight: 800; color: #0f172a; margin: 4px 0; }
        .wg-head p { font-size: .8rem; color: #64748b; margin: 0; line-height: 1.55; max-width: 420px; }
        .wg-use { display: inline-flex; align-items: center; gap: 7px; border: 0; border-radius: 10px; padding: 9px 14px; font-size: .8rem; font-weight: 700;
          color: #fff; background: linear-gradient(135deg, #ff6a00, #ff9a3c); box-shadow: 0 4px 12px rgba(255,106,0,.25); cursor: pointer; white-space: nowrap; }
        .wg-use:hover { filter: brightness(1.05); }
        .wg-loading { display: flex; align-items: center; gap: 8px; font-size: .8rem; color: #6c63ff; background: #eef2ff; border-radius: 10px; padding: 10px 14px; }
        .wg-spin { animation: wg-spin 1s linear infinite; }
        @keyframes wg-spin { to { transform: rotate(360deg); } }
        .wg-parts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
        .wg-parts li { display: flex; gap: 12px; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 11px 14px; }
        .wg-no { width: 24px; height: 24px; border-radius: 50%; background: #6c63ff; color: #fff; font-size: .72rem; font-weight: 800; display: flex; align-items: center;
          justify-content: center; flex-shrink: 0; margin-top: 1px; }
        .wg-parts b { display: block; font-size: .84rem; color: #0f172a; }
        .wg-parts small { display: block; font-size: .76rem; color: #64748b; margin-top: 1px; line-height: 1.5; }
        .wg-ex { margin-top: 6px; font-size: .78rem; color: #334155; background: #f5f3ff; border-left: 3px solid #a5b4fc; border-radius: 6px; padding: 6px 10px;
          white-space: pre-line; font-style: italic; line-height: 1.5; }
        .wg-frame { margin-top: 5px; font-size: .8rem; color: #334155; line-height: 1.8; white-space: pre-line; }
        .wg-blank { font-weight: 600; color: #ea580c; background: #fff7ed; border-radius: 4px; padding: 0 2px; }
        .wg-phrases { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; }
        .wg-phrases > span { display: inline-flex; align-items: center; gap: 6px; font-size: .74rem; font-weight: 800; color: #0f172a; margin-bottom: 8px; }
        .wg-phrases > div { display: flex; flex-wrap: wrap; gap: 6px; }
        .wg-phrases em { font-style: normal; font-size: .74rem; font-weight: 600; color: #4338ca; background: #eef2ff; border-radius: 999px; padding: 4px 10px; }
        .wg-ai { display: flex; gap: 10px; align-items: flex-start; font-size: .76rem; color: #475569; line-height: 1.5; background: rgba(108,99,255,.07);
          border: 1px dashed #c7d2fe; border-radius: 12px; padding: 10px 14px; }
        .wg-ai svg { color: #6c63ff; flex-shrink: 0; margin-top: 2px; }
        .wg-tip { display: flex; align-items: center; gap: 7px; font-size: .75rem; color: #92400e; background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 8px 12px; }
      `}</style>
    </div>
  )
}

export default WritingGuide
