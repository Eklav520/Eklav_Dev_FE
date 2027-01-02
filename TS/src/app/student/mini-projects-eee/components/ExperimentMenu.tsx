/* Experiment dropdown in the top bar of every lab: all experiments of the lab, listed under their topic (or machine). */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { eeeExp } from './experiments'
import ExpIcon from './ExpIcon'

export interface Family { label: string; ids: string[] }
export default function ExperimentMenu({ families, icon, expId, done, doneText = 'Submitted', onPick }: { families: Family[]; icon: ReactNode; expId: string | null; done: Set<string>; doneText?: string; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const fam = families.find(f => expId && f.ids.includes(expId))
  useEffect(() => {
    if (!open) return
    box.current?.querySelector<HTMLElement>('.em-mm-l button.on, .em-mm-l button')?.focus()
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('mousedown', off)
    return () => window.removeEventListener('mousedown', off)
  }, [open])
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) return
    if (e.key === 'Escape') { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); setOpen(false); box.current?.querySelector('button')?.focus(); return }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const all = [...(box.current?.querySelectorAll<HTMLElement>('.em-mm-l button') || [])], i = all.indexOf(document.activeElement as HTMLElement)
    all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
  }
  return (
    <div className="em-mm" ref={box} onKeyDown={onKey}>
      <button className="em-hb em-mm-b" onClick={() => setOpen(o => !o)} aria-haspopup="true" aria-expanded={open} title="Choose an experiment">{icon} <span>{fam?.label || 'Choose an experiment'}</span> <ChevronDown size={15} className={open ? 'up' : ''} /></button>
      {open && <div className="em-mm-l">
        {families.map(f => <div key={f.label} className="em-mm-g"><small>{f.label}</small>
          {f.ids.map(id => <button key={id} className={id === expId ? 'on' : ''} onClick={() => { setOpen(false); if (id !== expId) onPick(id) }}><ExpIcon id={id} /><span>{eeeExp(id)?.short || eeeExp(id)?.title}</span>{done.has(id) && <em>{doneText}</em>}{id === expId && <Check size={15} />}</button>)}</div>)}
      </div>}
    </div>
  )
}
