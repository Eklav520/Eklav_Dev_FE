import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { FiCheck, FiChevronDown, FiSearch, FiUserPlus } from 'react-icons/fi'
import { initials } from '../candidates/types'
import type { OverviewRow } from './types'

const SHOWN = 50

interface Props {
  candidates: OverviewRow[]
  value: { id: string; name: string; email: string; jobTitle: string }
  onPick: (id: string) => void // '' for someone who is not in the list
}

/** Chooses a candidate from a list that can be searched by name, email or job. */
const CandidatePicker = ({ candidates, value, onPick }: Props) => {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [active, setActive] = useState(0)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)

  const q = search.trim().toLowerCase()
  const found = candidates.filter(c => !q || [c.name, c.email, c.jobTitle].some(v => v?.toLowerCase().includes(q)))
  const shown = found.slice(0, SHOWN)

  useEffect(() => { list.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest' }) }, [active, open])

  const show = () => { setSearch(''); setActive(Math.max(0, candidates.slice(0, SHOWN).findIndex(c => c._id === value.id))); setOpen(true) }
  const close = () => { setOpen(false); button.current?.focus() }
  const choose = (id: string) => { onPick(id); close() }
  // The row after the last candidate is "Someone not in the list".
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) return
    if (e.key === 'Escape') { e.stopPropagation(); close() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(shown.length, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)) }
    else if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); choose(shown[active]?._id || '') }
  }

  return (
    <div className="hri-pick" onKeyDown={onKeyDown} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <button ref={button} type="button" className="hri-pick-button" aria-haspopup="listbox" aria-expanded={open} aria-labelledby="hri-pick-label hri-pick-value" onClick={() => (open ? close() : show())}>
        {value.id ? (
          <>
            <span className="hrc-avatar">{initials(value.name)}</span>
            <span id="hri-pick-value"><strong>{value.name}</strong><small>{[value.jobTitle, value.email].filter(Boolean).join(' · ')}</small></span>
          </>
        ) : (
          <>
            <span className="hrc-avatar"><FiUserPlus size={15} /></span>
            <span id="hri-pick-value"><strong>Choose a candidate</strong><small>Or type the name of someone who is not in the list</small></span>
          </>
        )}
        <FiChevronDown size={17} />
      </button>
      {open && (
        <div className="hri-pick-pop">
          <div className="hrc-search">
            <FiSearch size={14} />
            <input autoFocus value={search} onChange={e => { setSearch(e.target.value); setActive(0) }} placeholder="Search name, email or job" aria-label="Search candidates"
              role="combobox" aria-expanded="true" aria-controls="hri-pick-list" aria-activedescendant={`hri-pick-${active}`} />
          </div>
          <div id="hri-pick-list" ref={list} role="listbox" aria-label="Candidates" tabIndex={-1}>
            {shown.map((c, i) => (
              <div key={c._id} id={`hri-pick-${i}`} role="option" aria-selected={c._id === value.id} className={i === active ? 'active' : ''} onMouseEnter={() => setActive(i)} onClick={() => choose(c._id)}>
                <span className="hrc-avatar">{initials(c.name)}</span>
                <span><strong>{c.name}</strong><small>{[c.jobTitle, c.email].filter(Boolean).join(' · ')}</small></span>
                <em>{c.currentStage}</em>
                <FiCheck size={16} />
              </div>
            ))}
            {!shown.length && <p>No candidate matches.</p>}
            {found.length > SHOWN && <p>Showing the first {SHOWN}. Search to find others.</p>}
            <div id={`hri-pick-${shown.length}`} role="option" aria-selected={false} className={`other${active === shown.length ? ' active' : ''}`} onMouseEnter={() => setActive(shown.length)} onClick={() => choose('')}>
              <span className="hrc-avatar"><FiUserPlus size={15} /></span>
              <span><strong>Someone not in the list</strong><small>Type their name yourself</small></span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CandidatePicker
