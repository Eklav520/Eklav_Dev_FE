import { useInsertionEffect, type ReactNode } from 'react'
import { FaCheck, FaTimes, FaMinus, FaRobot, FaMicrophone } from 'react-icons/fa'
import { SECTION_BY_KEY, groupColor, type EnglishSection } from '@/app/eklavadmin/final-assessment/components/EnglishRoundComponents/englishSections'

// One answer of the English part in the admin's Student View. Uses the Aptitude answer card's
// styles (ax-*, from AnswerCard) plus a few of its own for recordings, transcripts and AI feedback.

type Mistake = { expected?: string; said?: string } | string
export type AdminEnglishAnswer = {
  section: EnglishSection
  answerType?: string
  questionText?: string
  passage?: string
  optionA?: string; optionB?: string; optionC?: string; optionD?: string
  selectedOption?: string
  correctAnswer?: string      // option key
  fillAnswer?: string         // grammar fill-in-the-blank
  explanation?: string
  marks?: number
  isCorrect?: boolean | null
  prompt?: string
  maxWords?: number
  writtenAnswer?: string
  sentence?: string
  questionAudioUrl?: string
  imageUrl?: string
  points?: string[]
  parts?: string[]
  transcript?: string
  audioUrl?: string
  recordedSeconds?: number
  scoreAwarded?: number | null
  maxMarks?: number
  aiFeedback?: {
    percent?: number; summary?: string; mistakes?: Mistake[]; sampleAnswer?: string; needsReview?: boolean
    // Read Aloud / Listen & Repeat
    alignment?: AlignItem[]
    tips?: { word: string; said?: string; tip: string }[]
    // Read Aloud / Listen & Repeat marks: average of the word match and the AI listener
    scoreParts?: { wordMatch: number; aiListener: number | null; combined: number; marks: number; outOf: number }
    // How it was said (all spoken answers)
    voice?: VoiceAnalysis | null
  } | null
  referenceAudioUrl?: string | null   // the correct pronunciation (AI voice / the original clip)
}
type VoiceAnalysis = {
  metrics?: {
    duration?: number; speechSeconds?: number; startDelay?: number; volumeDb?: number; volumeSteadiness?: number
    clippedPercent?: number; wordsPerMinute?: number; pauseCount?: number; longestPause?: number
    pitchHz?: number; pitchVariation?: number; noSpeech?: boolean
  } | null
  ratings?: { key: string; label: string; tone: 'ok' | 'mid' | 'bad'; hint?: string }[] | null
  review?: { score: number; summary?: string; points?: string[] } | null
}
type AlignItem =
  | { type: 'match'; word: string }
  | { type: 'substitution'; expected: string; said: string }
  | { type: 'missing'; expected: string }
  | { type: 'extra'; said: string }

const fmtSecs = (s?: number) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '')

export default function EnglishAnswerCard({ ans, index }: { ans: AdminEnglishAnswer; index: number }) {
  useInsertionEffect(() => {
    let el = document.getElementById('admin-english-answer-styles') as HTMLStyleElement | null
    if (!el) { el = document.createElement('style'); el.id = 'admin-english-answer-styles'; document.head.appendChild(el) }
    if (el.textContent !== EA_CSS) el.textContent = EA_CSS
  }, [])

  const info = SECTION_BY_KEY[ans.section]
  const max = ans.maxMarks ?? ans.marks ?? 1
  const got = typeof ans.scoreAwarded === 'number' ? ans.scoreAwarded : ans.isCorrect === true ? max : ans.isCorrect === false ? 0 : null
  const status: 'ok' | 'part' | 'bad' | 'none' = got == null ? 'none' : got >= max ? 'ok' : got > 0 ? 'part' : 'bad'
  const statusLabel = got == null ? 'Not scored' : status === 'ok' ? 'Full marks' : status === 'part' ? 'Partly right' : 'No marks'
  const answer = (ans.selectedOption || ans.writtenAnswer || '').trim()
  const options = (['A', 'B', 'C', 'D'] as const).filter(k => (ans as any)[`option${k}`])
  const optText = (k?: string) => (k ? (ans as any)[`option${k}`] : '')

  const body = () => {
    switch (ans.section) {
      case 'read_aloud':
      case 'listen_repeat':
        return <>
          <div className="ax-compare">
            <div className="ax-ans ok"><span className="ax-ans-label">{ans.section === 'read_aloud' ? 'Sentence to read' : 'What the audio says'}</span><span className="ax-ans-value">{ans.sentence || '—'}</span></div>
            {/* Coloured by the word match (the marks also include the AI listener) */}
            <div className={'ax-ans ' + (!ans.transcript ? 'none' : (ans.aiFeedback?.percent ?? 0) >= 90 ? 'ok' : 'bad')}><span className="ax-ans-label">What the student said</span>
              <span className={'ax-ans-value' + (ans.transcript ? '' : ' muted')}>{ans.transcript || 'Nothing recorded'}</span></div>
          </div>
          <Pronunciation ans={ans} />
        </>
      case 'speaking_topic':
      case 'story_telling':
        return <>
          {ans.section === 'story_telling' ? (
            <div className="ea-story">
              {ans.imageUrl && <img src={ans.imageUrl} alt="" />}
              <div>
                {ans.prompt && <b>{ans.prompt}</b>}
                {(ans.points || []).length > 0 && <ul>{ans.points!.map((p, i) => <li key={i}>{p}</li>)}</ul>}
              </div>
            </div>
          ) : <div className="ea-topic"><span>Topic</span>{ans.prompt || ans.questionText}</div>}
          <Recording ans={ans} />
          <div className="ea-transcript"><span>Transcript</span><p>{ans.transcript || <i>Nothing recorded</i>}</p></div>
          <Voice voice={ans.aiFeedback?.voice} />
          <AiFeedback ans={ans} />
        </>
      case 'email_writing':
      case 'essay_writing': {
        const words = answer ? answer.split(/\s+/).length : 0
        return <>
          {ans.prompt && <div className="ea-topic"><span>{ans.section === 'email_writing' ? 'Scenario' : 'Instructions'}</span>{ans.prompt}</div>}
          <div className="ea-written">
            <div className="ea-written-head"><span>Student's answer</span><small className={ans.maxWords && words > ans.maxWords ? 'over' : ''}>{words}{ans.maxWords ? ` / ${ans.maxWords}` : ''} words</small></div>
            <p>{answer || <i>Not answered</i>}</p>
          </div>
          <AiFeedback ans={ans} />
        </>
      }
      case 'jumbled_sentence': {
        const given = answer ? answer.split('|').map(s => s.trim()).filter(Boolean) : []
        return (
          <div className="ax-compare">
            <div className={'ax-ans ' + (status === 'ok' ? 'ok' : answer ? 'bad' : 'none')}><span className="ax-ans-label">Student's order</span>
              {given.length ? <span className="ea-parts">{given.map((p, i) => <em key={i}>{p}</em>)}</span> : <span className="ax-ans-value muted">Not answered</span>}</div>
            <div className="ax-ans ok"><span className="ax-ans-label">Correct order</span><span className="ea-parts">{(ans.parts || []).map((p, i) => <em key={i}>{p}</em>)}</span></div>
          </div>
        )
      }
      default: {
        // Multiple choice (incl. Listening passage / Reading comprehension) and Grammar fill-in-the-blank
        const isFill = ans.section === 'grammar' && !options.length
        return <>
          {ans.section === 'listening_passage' && ans.questionAudioUrl && <Media label="Passage audio"><audio src={ans.questionAudioUrl} controls /></Media>}
          {ans.section === 'reading_comprehension' && ans.passage && <details className="ea-passage"><summary>Show the passage</summary><p>{ans.passage}</p></details>}
          <div className="ax-compare">
            <div className={'ax-ans ' + (status === 'ok' ? 'ok' : answer ? 'bad' : 'none')}>
              <span className="ax-ans-label">Student answer</span>
              {answer ? <span className="ax-ans-value">{!isFill && <b className="ax-key">{answer}</b>}{isFill ? answer : optText(answer)}</span> : <span className="ax-ans-value muted">Not answered</span>}
            </div>
            <div className="ax-ans ok">
              <span className="ax-ans-label">Correct answer</span>
              <span className="ax-ans-value">{isFill ? (ans.fillAnswer || '—') : <><b className="ax-key">{ans.correctAnswer || '?'}</b>{optText(ans.correctAnswer)}</>}</span>
            </div>
          </div>
          {ans.explanation && <div className="ax-explain"><b>Explanation:</b> {ans.explanation}</div>}
        </>
      }
    }
  }

  return (
    <div className={`ax-card ${status === 'part' ? 'none' : status}`} style={{ ['--ea' as any]: info ? groupColor(info.group) : '#888' }}>
      <div className="ax-head">
        <span className="ax-num">Q{index + 1}</span>
        <div className="ax-qtext">{ans.questionText || '—'}</div>
        <div className="ax-tags">
          <span className="ea-sec">{info?.label || ans.section}</span>
          <span className={`ax-status ${status === 'part' ? 'none' : status}`}>
            {status === 'ok' ? <FaCheck /> : status === 'bad' ? <FaTimes /> : <FaMinus />} {statusLabel}
          </span>
          <span className={`ax-marks ${status === 'part' ? '' : status}`}>{got ?? '–'} / {max}</span>
        </div>
      </div>
      <div className="ax-body">{body()}</div>
    </div>
  )
}

function Media({ label, children }: { label: string; children: ReactNode }) {
  return <div className="ea-media"><span>{label}</span>{children}</div>
}

function Recording({ ans }: { ans: AdminEnglishAnswer }) {
  if (!ans.audioUrl) return <div className="ea-norec"><FaMicrophone /> No recording</div>
  return (
    <div className="ea-media">
      <span>Student's recording{ans.recordedSeconds ? ` · ${fmtSecs(ans.recordedSeconds)}` : ''}</span>
      <audio src={ans.audioUrl} controls />
    </div>
  )
}

// Read Aloud / Listen & Repeat: how closely the student matched, word by word, the correct
// pronunciation to listen to next to theirs, and how to say each word they got wrong
function Pronunciation({ ans }: { ans: AdminEnglishAnswer }) {
  const fb = ans.aiFeedback || {}
  const align = fb.alignment || []
  const expectedWords = align.filter(a => a.type !== 'extra').length
  const matched = align.filter(a => a.type === 'match').length
  const wrong = align.filter(a => a.type === 'substitution').length
  const skipped = align.filter(a => a.type === 'missing').length
  const extra = align.filter(a => a.type === 'extra').length
  const pct = fb.percent ?? (expectedWords ? Math.round((matched / expectedWords) * 100) : 0)
  const tone = !ans.transcript ? 'bad' : pct >= 90 ? 'ok' : pct >= 60 ? 'mid' : 'bad'
  const verdict = !ans.transcript ? 'Nothing was recorded' : pct >= 90 ? 'Clear, accurate pronunciation' : pct >= 60 ? 'Mostly clear — a few words off' : 'Many words not pronounced clearly'

  const parts = fb.scoreParts
  const listener = parts?.aiListener ?? fb.voice?.review?.score ?? null
  const max = ans.maxMarks ?? ans.marks ?? 1
  const toneOf = (v: number) => (v >= 90 ? 'ok' : v >= 60 ? 'mid' : 'bad')

  return (
    <div className="pr">
      {/* How the marks were worked out: both checks, averaged */}
      <div className="pr-marks">
        <div className={'pr-check ' + tone}>
          <span>Pronunciation match</span>
          <b>{pct}%</b>
          <div className="pr-bar"><i style={{ width: `${Math.min(100, pct)}%` }} /></div>
          <small>{verdict}</small>
        </div>
        <div className="pr-op">+</div>
        <div className={'pr-check ' + (listener == null ? 'none' : toneOf(listener))}>
          <span><FaRobot /> AI listener</span>
          <b>{listener == null ? '—' : `${listener}/100`}</b>
          <div className="pr-bar"><i style={{ width: `${Math.min(100, listener ?? 0)}%` }} /></div>
          <small>{listener == null ? 'Not available — word match only' : fb.voice?.review?.summary || 'Clarity, stress, intonation, fluency'}</small>
        </div>
        <div className="pr-op">=</div>
        <div className={'pr-total ' + (parts ? toneOf(parts.combined) : tone)}>
          <span>Marks</span>
          <b>{parts ? parts.marks : ans.scoreAwarded ?? '–'}<small> / {max}</small></b>
          <em>{parts ? (parts.aiListener == null ? `${parts.combined}% word match` : `Average ${parts.combined}%`) : 'Word match'}</em>
        </div>
      </div>

      {/* Listen: correct vs student */}
      <div className="pr-listen">
        <div className="pr-audio ref">
          <span>✓ Correct pronunciation{ans.section === 'read_aloud' ? ' · AI voice' : ' · original clip'}</span>
          {ans.referenceAudioUrl ? <audio src={ans.referenceAudioUrl} controls preload="none" /> : <em>Not available</em>}
        </div>
        <div className="pr-audio">
          <span>Student's recording{ans.recordedSeconds ? ` · ${fmtSecs(ans.recordedSeconds)}` : ''}</span>
          {ans.audioUrl ? <audio src={ans.audioUrl} controls preload="none" /> : <em>No recording</em>}
        </div>
      </div>

      {/* ── Details: the mistakes, then how it was said ── */}
      {align.length > 0 && (
        <div className="pr-words-wrap">
          <span className="pr-label">
            Word by word
            <span className="pr-counts">
              <span><i className="m" /> {matched} of {expectedWords} matched</span>
              {wrong > 0 && <span><i className="w" /> {wrong} mispronounced</span>}
              {skipped > 0 && <span><i className="s" /> {skipped} skipped</span>}
              {extra > 0 && <span><i className="x" /> {extra} extra</span>}
            </span>
          </span>
          <div className="pr-words">
            {align.map((a, i) => a.type === 'match' ? <span key={i} className="pr-w m">{a.word}</span>
              : a.type === 'substitution' ? <span key={i} className="pr-w w" title={`Said "${a.said}"`}>{a.expected}<small>said “{a.said}”</small></span>
              : a.type === 'missing' ? <span key={i} className="pr-w s" title="Skipped">{a.expected}<small>skipped</small></span>
              : <span key={i} className="pr-w x" title="Extra word">+{a.said}<small>extra</small></span>)}
          </div>
        </div>
      )}

      {/* How to say the wrong words */}
      {(fb.tips || []).length > 0 && (
        <div className="pr-tips">
          <span className="pr-label">How to pronounce them</span>
          {fb.tips!.map((t, i) => (
            <div key={i} className="pr-tip">
              <b>{t.word}</b>{t.said && <em>said “{t.said}”</em>}
              <p>{t.tip}</p>
            </div>
          ))}
        </div>
      )}

      {/* How it was said */}
      <Voice voice={fb.voice} />
    </div>
  )
}

// How the student SAID it: an AI listener's review of the recording, plus what was measured
// from the audio — volume, pace, pauses, intonation and steadiness
const VOICE_TILES: { key: string; name: string; value: (m: NonNullable<VoiceAnalysis['metrics']>) => string }[] = [
  { key: 'volume', name: 'Volume', value: m => `${m.volumeDb} dB${m.clippedPercent ? ` · ${m.clippedPercent}% clipped` : ''}` },
  { key: 'pace', name: 'Pace', value: m => (m.wordsPerMinute ? `${m.wordsPerMinute} words / min` : '—') },
  { key: 'fluency', name: 'Pauses', value: m => (m.pauseCount ? `${m.pauseCount} pause${m.pauseCount === 1 ? '' : 's'} · longest ${m.longestPause}s` : 'No long pauses') },
  { key: 'intonation', name: 'Intonation', value: m => (m.pitchHz ? `±${m.pitchVariation} semitones · ${m.pitchHz} Hz` : '—') },
  { key: 'steadiness', name: 'Steadiness', value: m => `${m.volumeSteadiness} dB variation` },
]
function Voice({ voice }: { voice?: VoiceAnalysis | null }) {
  if (!voice) return null
  const m = voice.metrics
  const review = voice.review
  if (m?.noSpeech) return <div className="vc"><div className="vc-head">Voice & delivery</div><p className="vc-none">No speech could be heard in the recording.</p></div>
  const tone = !review ? '' : review.score >= 75 ? 'ok' : review.score >= 50 ? 'mid' : 'bad'
  return (
    <div className="vc">
      <div className="vc-head">
        Voice & delivery
        {review && <span className={'vc-score ' + tone}><FaRobot /> AI listener {review.score}/100</span>}
      </div>
      {review && (review.summary || (review.points || []).length > 0) && (
        <div className="vc-review">
          {review.summary && <p>{review.summary}</p>}
          {(review.points || []).length > 0 && <ul>{review.points!.map((p, i) => <li key={i}>{p}</li>)}</ul>}
        </div>
      )}
      {m && (voice.ratings || []).length > 0 && (
        <div className="vc-tiles">
          {VOICE_TILES.map(t => {
            const r = voice.ratings!.find(x => x.key === t.key)
            if (!r) return null
            return (
              <div key={t.key} className={'vc-tile ' + r.tone}>
                <span className="vc-name">{t.name}</span>
                <b>{r.label}</b>
                <small>{t.value(m)}</small>
                {r.hint && <em>{r.hint}</em>}
              </div>
            )
          })}
        </div>
      )}
      {m && <div className="vc-foot">Spoke for {m.speechSeconds}s of a {m.duration}s recording{m.startDelay && m.startDelay >= 2 ? ` · started after ${m.startDelay}s` : ''}</div>}
    </div>
  )
}

function AiFeedback({ ans }: { ans: AdminEnglishAnswer }) {
  const fb = ans.aiFeedback
  if (!fb) return null
  const mistakes = (fb.mistakes || []).map(m => (typeof m === 'string' ? m : `${m.said || ''} → ${m.expected || ''}`)).filter(Boolean)
  return (
    <div className={'ea-fb' + (fb.needsReview ? ' warn' : '')}>
      <div className="ea-fb-head"><FaRobot /> AI evaluation{fb.percent != null && <b>{fb.percent}%</b>}</div>
      {fb.summary && <p>{fb.summary}</p>}
      {mistakes.length > 0 && <ul>{mistakes.map((m, i) => <li key={i}>{m}</li>)}</ul>}
      {fb.sampleAnswer && <details><summary>Model answer</summary><p>{fb.sampleAnswer}</p></details>}
    </div>
  )
}

const EA_CSS = `
  .ea-sec { padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; color: var(--ea); background: color-mix(in srgb, var(--ea) 10%, #fff); border: 1px solid color-mix(in srgb, var(--ea) 35%, #fff); }
  .ea-media { display: flex; flex-direction: column; gap: 6px; }
  .ea-media span, .ea-topic span, .ea-transcript span, .ea-written-head span { color: #6b7280; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
  .ea-media audio { height: 36px; max-width: 420px; }
  .ea-norec { display: inline-flex; align-items: center; gap: 6px; color: #9ca3af; font-size: 12.5px; font-style: italic; }
  .ea-topic { display: flex; flex-direction: column; gap: 4px; padding: 10px 14px; border-radius: 10px; background: #fff7ed; border: 1px solid #fed7aa; color: #111827; font-size: 14px; font-weight: 600; }
  .ea-story { display: flex; gap: 14px; padding: 10px; border-radius: 10px; background: #fff7ed; border: 1px solid #fed7aa; }
  .ea-story img { width: 170px; height: 115px; object-fit: cover; border-radius: 8px; flex-shrink: 0; }
  .ea-story b { color: #111827; font-size: 14px; }
  .ea-story ul { margin: 6px 0 0; padding-left: 18px; color: #374151; font-size: 13px; line-height: 1.6; }
  .ea-transcript p, .ea-written p { margin: 4px 0 0; color: #111827; font-size: 14px; line-height: 1.65; white-space: pre-wrap; }
  .ea-transcript, .ea-written { padding: 10px 14px; border-radius: 10px; background: #f9fafb; border: 1px solid #e5e7eb; }
  .ea-written-head { display: flex; align-items: center; justify-content: space-between; }
  .ea-written-head small { color: #6b7280; font-size: 12px; } .ea-written-head small.over { color: #dc2626; font-weight: 700; }
  .ea-parts { display: flex; flex-wrap: wrap; gap: 6px; }
  .ea-parts em { font-style: normal; padding: 3px 9px; border-radius: 7px; background: rgba(17,24,39,.06); color: #111827; font-size: 13px; }
  .ea-passage summary { cursor: pointer; color: #2563eb; font-size: 12.5px; font-weight: 600; }
  .ea-passage p { margin: 8px 0 0; padding: 10px 14px; border-radius: 10px; background: #f9fafb; color: #374151; font-size: 13.5px; line-height: 1.7; white-space: pre-wrap; }
  .ea-fb { padding: 12px 14px; border-radius: 10px; background: #f5f3ff; border: 1px solid #ddd6fe; color: #3b0764; font-size: 13px; }
  .ea-fb.warn { background: #fffbeb; border-color: #fde68a; color: #78350f; }
  .ea-fb-head { display: flex; align-items: center; gap: 7px; margin-bottom: 4px; font-weight: 800; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
  .ea-fb-head b { margin-left: auto; padding: 1px 9px; border-radius: 999px; background: rgba(124,58,237,.12); font-size: 12px; }
  .ea-fb p { margin: 4px 0; line-height: 1.55; }
  .ea-fb ul { margin: 6px 0 0; padding-left: 18px; line-height: 1.6; }
  .ea-fb details summary { margin-top: 6px; cursor: pointer; font-weight: 700; }
  .ea-words { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .ea-words span { padding: 2px 9px; border-radius: 7px; background: #fff; border: 1px solid #ddd6fe; font-size: 12.5px; }
  .ea-words s { color: #dc2626; }
  /* Voice & delivery (all spoken answers) */
  .vc { padding: 14px 16px; border-radius: 12px; border: 1px solid #e5e7eb; background: #fff; }
  .vc-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; color: #111827; font-size: 12px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
  .vc-score { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; padding: 3px 11px; border-radius: 999px; font-size: 12px; letter-spacing: 0; text-transform: none; }
  .vc-score.ok { background: #dcfce7; color: #15803d; } .vc-score.mid { background: #fef3c7; color: #92400e; } .vc-score.bad { background: #fee2e2; color: #b91c1c; }
  .vc-review { margin-bottom: 12px; padding: 10px 14px; border-radius: 10px; background: #f5f3ff; border: 1px solid #ddd6fe; color: #2e1065; font-size: 13px; }
  .vc-review p { margin: 0 0 4px; font-weight: 600; line-height: 1.5; }
  .vc-review ul { margin: 0; padding-left: 18px; line-height: 1.6; }
  .vc-tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
  .vc-tile { display: flex; flex-direction: column; gap: 3px; padding: 10px 12px; border-radius: 10px; border: 1px solid; min-width: 0; }
  .vc-tile.ok { background: #f0fdf4; border-color: #bbf7d0; } .vc-tile.mid { background: #fffbeb; border-color: #fde68a; } .vc-tile.bad { background: #fef2f2; border-color: #fecaca; }
  .vc-name { color: #6b7280; font-size: 10.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
  .vc-tile b { font-size: 13.5px; line-height: 1.3; }
  .vc-tile.ok b { color: #15803d; } .vc-tile.mid b { color: #b45309; } .vc-tile.bad b { color: #b91c1c; }
  .vc-tile small { color: #4b5563; font-size: 11.5px; }
  .vc-tile em { margin-top: 2px; color: #374151; font-size: 11.5px; font-style: normal; line-height: 1.4; }
  .vc-foot { margin-top: 8px; color: #6b7280; font-size: 12px; }
  .vc-none { margin: 0; color: #6b7280; font-size: 13px; }
  @media (max-width: 1000px) { .vc-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }

  /* Pronunciation (Read Aloud / Listen & Repeat) */
  .pr { display: flex; flex-direction: column; gap: 12px; }
  .pr-listen { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pr-audio { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border-radius: 10px; border: 1px solid #e5e7eb; background: #f9fafb; }
  .pr-audio.ref { border-color: #bbf7d0; background: #f0fdf4; }
  .pr-audio span { color: #6b7280; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
  .pr-audio.ref span { color: #15803d; }
  .pr-audio audio { width: 100%; height: 36px; }
  .pr-audio em { color: #9ca3af; font-size: 12.5px; }
  .pr-marks { display: grid; grid-template-columns: 1fr auto 1fr auto minmax(150px, .7fr); align-items: stretch; gap: 10px; }
  .pr-check, .pr-total { display: flex; flex-direction: column; gap: 5px; padding: 12px 14px; border-radius: 12px; border: 1px solid; min-width: 0; }
  .pr-check.ok, .pr-total.ok { background: #f0fdf4; border-color: #bbf7d0; --pr: #16a34a; }
  .pr-check.mid, .pr-total.mid { background: #fffbeb; border-color: #fde68a; --pr: #d97706; }
  .pr-check.bad, .pr-total.bad { background: #fef2f2; border-color: #fecaca; --pr: #dc2626; }
  .pr-check.none { background: #f9fafb; border-color: #e5e7eb; --pr: #9ca3af; }
  .pr-check > span, .pr-total > span { display: inline-flex; align-items: center; gap: 6px; color: #6b7280; font-size: 11px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; }
  .pr-check > b { color: var(--pr); font-size: 24px; font-weight: 800; line-height: 1.1; }
  .pr-check small { color: #4b5563; font-size: 12px; line-height: 1.4; }
  .pr-op { display: grid; place-items: center; color: #9ca3af; font-size: 22px; font-weight: 800; }
  .pr-total { justify-content: center; align-items: center; text-align: center; border-width: 2px; }
  .pr-total > b { color: var(--pr); font-size: 30px; font-weight: 800; line-height: 1.1; }
  .pr-total > b small { color: #6b7280; font-size: 16px; font-weight: 700; }
  .pr-total em { color: #374151; font-size: 12px; font-style: normal; font-weight: 600; }
  .pr-label .pr-counts { margin-left: 10px; text-transform: none; letter-spacing: 0; font-weight: 600; }
  .pr-label { display: flex !important; align-items: center; flex-wrap: wrap; gap: 4px; }
  .pr-score { display: flex; align-items: center; gap: 16px; padding: 12px 16px; border-radius: 12px; border: 1px solid; }
  .pr-score.ok { background: #f0fdf4; border-color: #bbf7d0; --pr: #16a34a; }
  .pr-score.mid { background: #fffbeb; border-color: #fde68a; --pr: #d97706; }
  .pr-score.bad { background: #fef2f2; border-color: #fecaca; --pr: #dc2626; }
  .pr-pct { display: flex; flex-direction: column; align-items: center; min-width: 92px; }
  .pr-pct b { color: var(--pr); font-size: 28px; font-weight: 800; line-height: 1; }
  .pr-pct span { margin-top: 4px; color: #6b7280; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; text-align: center; }
  .pr-score-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px; }
  .pr-verdict { color: #111827; font-size: 14px; font-weight: 700; }
  .pr-bar { height: 8px; border-radius: 8px; background: rgba(17,24,39,.08); overflow: hidden; }
  .pr-bar i { display: block; height: 100%; background: var(--pr); border-radius: 8px; }
  .pr-counts { display: flex; flex-wrap: wrap; gap: 6px 14px; color: #4b5563; font-size: 12.5px; }
  .pr-counts span { display: inline-flex; align-items: center; gap: 6px; }
  .pr-counts i { width: 9px; height: 9px; border-radius: 3px; }
  .pr-counts i.m { background: #22c55e; } .pr-counts i.w { background: #ef4444; } .pr-counts i.s { background: #9ca3af; } .pr-counts i.x { background: #f59e0b; }
  .pr-label { display: block; margin-bottom: 7px; color: #6b7280; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
  .pr-words { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px; border-radius: 10px; background: #f9fafb; border: 1px solid #e5e7eb; }
  .pr-w { display: inline-flex; flex-direction: column; align-items: center; padding: 4px 9px; border-radius: 7px; font-size: 14px; font-weight: 600; line-height: 1.3; }
  .pr-w small { font-size: 10.5px; font-weight: 600; opacity: .85; }
  .pr-w.m { background: #dcfce7; color: #166534; }
  .pr-w.w { background: #fee2e2; color: #991b1b; }
  .pr-w.s { background: #f3f4f6; color: #6b7280; text-decoration: line-through; }
  .pr-w.s small { text-decoration: none; }
  .pr-w.x { background: #fef3c7; color: #92400e; }
  .pr-tips { display: flex; flex-direction: column; gap: 6px; }
  .pr-tip { padding: 9px 12px; border-radius: 9px; background: #eff6ff; border: 1px solid #bfdbfe; }
  .pr-tip b { color: #1e3a8a; font-size: 13.5px; }
  .pr-tip em { margin-left: 8px; color: #6b7280; font-size: 12px; font-style: normal; }
  .pr-tip p { margin: 3px 0 0; color: #1f2937; font-size: 13px; line-height: 1.5; }
  @media (max-width: 720px) { .ea-story { flex-direction: column; } .ea-story img { width: 100%; height: auto; } .pr-listen { grid-template-columns: 1fr; } .pr-score { flex-direction: column; align-items: stretch; } .pr-marks { grid-template-columns: 1fr; } .pr-op { display: none; } }
`
