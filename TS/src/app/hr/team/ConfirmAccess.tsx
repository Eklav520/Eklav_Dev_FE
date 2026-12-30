import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { Member } from './types'

export interface Confirm { kind: 'off' | 'remove'; member: Member }

/** Asked before someone loses their access. */
const ConfirmAccess = ({ confirm: { kind, member }, hasUpcoming, busy, onCancel, onConfirm }: {
  confirm: Confirm; hasUpcoming: boolean; busy: boolean; onCancel: () => void; onConfirm: () => void
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  const title = kind === 'off' ? `Turn off access for ${member.name}?` : `Remove ${member.name}?`
  const joined = !!member.userId

  return createPortal(
    <div className="hrc hrc-modal">
      <div role="alertdialog" aria-modal="true" aria-label={title}>
        <div className="hrc-modal-head">
          <div>
            <h2>{title}</h2>
            <p>{kind === 'off'
              ? 'They are signed out now and cannot sign in until you turn access on again. They stay on the team list.'
              : joined ? 'They are signed out, can no longer sign in, and leave the team list. To bring them back, invite them again.' : 'Their invitation link stops working and they leave the team list.'}</p>
          </div>
        </div>
        <div className="hrc-form">
          {hasUpcoming && <span>They still have upcoming interviews. Give those to someone else first.</span>}
          <div className="hrt-buttons">
            <button type="button" className="hrc-btn" autoFocus onClick={onCancel}>Cancel</button>
            <button type="button" className="hrc-btn hrc-btn-danger" disabled={busy} onClick={onConfirm}>
              {kind === 'off' ? (busy ? 'Turning off…' : 'Turn off access') : (busy ? 'Removing…' : 'Remove')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default ConfirmAccess
