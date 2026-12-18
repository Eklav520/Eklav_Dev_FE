/* Parameter input for a workbench block: option list, text (bits or a number sequence) or an engineering-notation number. */
import { Field } from '../LabKit'
import { num, type Block, type ParamDef } from './engine'

const clean = (d: ParamDef, v: string) => d.seq
  ? v.replace(/[^0-9.,\s-]/g, '').split(/[\s,;]+/).filter(x => x && isFinite(Number(x))).slice(0, 16).join(', ') || String(d.def)
  : v.replace(/[^01]/g, '').slice(0, 24) || '0'

const ParamInput = ({ d, b, onSet, disabled, run }: { d: ParamDef; b: Block; onSet: (k: string, v: number | string) => void; disabled?: boolean; run: () => void }) => {
  if (d.opts) return (
    <label className="cm-field"><span>{d.label}</span>
      <select value={num(b, d.k)} disabled={disabled} onChange={e => onSet(d.k, Number(e.target.value))}>{d.opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </label>
  )
  if (d.text) return (
    <label className="cm-field"><span>{d.label}</span>
      <input key={`${b.id}-${b.p[d.k]}`} defaultValue={String(b.p[d.k] ?? d.def)} disabled={disabled} maxLength={d.seq ? 120 : 24}
        onBlur={e => { const v = clean(d, e.target.value); if (v !== b.p[d.k]) onSet(d.k, v); e.target.value = v }}
        onKeyDown={e => { if (e.key === 'Enter') { (e.target as HTMLInputElement).blur(); run() } }} />
    </label>
  )
  return <Field label={d.label} value={num(b, d.k)} unit={d.unit} min={d.min} max={d.max} int={d.int} onChange={v => onSet(d.k, v)} onEnter={run} disabled={disabled} />
}
export default ParamInput
