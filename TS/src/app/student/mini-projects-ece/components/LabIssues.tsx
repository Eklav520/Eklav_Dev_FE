/* ECE Virtual Labs: "What went wrong" — explains the effect of a wrong setting or connection that is visible in the
   results (distortion, aliasing, instability, unknown states, timing violations) and how to correct it. */
import { AlertTriangle, CheckCircle2 } from 'lucide-react'

export type LabIssue = { title: string; block?: string; cause: string; effect?: string; fix: string[] }

export const LabIssues = ({ issues }: { issues: LabIssue[] }) => !issues.length ? null : (
  <div className="cl-dmg li" role="status">
    <div className="cl-dmg-h"><AlertTriangle size={17} /><b>What went wrong</b><small>{issues.length} problem{issues.length === 1 ? '' : 's'} found</small></div>
    {issues.map((p, i) => (
      <div key={i} className="cl-dmg-row">
        <dl>
          <dt>Problem</dt><dd><b>{p.title}</b></dd>
          {p.block && <><dt>Where</dt><dd>{p.block}</dd></>}
          <dt>Cause</dt><dd>{p.cause}</dd>
          {p.effect && <><dt>Effect</dt><dd>{p.effect}</dd></>}
        </dl>
        <div className="cl-dmg-fix"><b><CheckCircle2 size={15} /> How to fix</b><ol>{p.fix.map(x => <li key={x}>{x}</li>)}</ol></div>
      </div>
    ))}
  </div>
)

/** Plain-text form for lab reports and submissions. */
export const issueLines = (issues: LabIssue[]) => issues.map(p => `  ${p.title}${p.block ? ` (${p.block})` : ''}: ${p.cause}${p.effect ? ` ${p.effect}` : ''} Fix: ${p.fix.join(' ')}`)

/** Turns the engine's own warnings into issues; those without a rule stay plain notes. */
export const explain = (warn: string[], rules: [RegExp, string, string[]][]) => {
  const issues: LabIssue[] = [], notes: string[] = []
  for (const w of warn) {
    const r = rules.find(([re]) => re.test(w))
    if (r) issues.push({ title: r[1], cause: w, fix: r[2] })
    else notes.push(w)
  }
  return { issues, notes }
}
