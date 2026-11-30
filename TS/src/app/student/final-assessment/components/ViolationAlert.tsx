// src/components/ViolationAlert.tsx
import React from 'react'
import { FaExclamationTriangle } from 'react-icons/fa'

interface ViolationAlertProps {
  show: boolean
  count: number
  maxViolations: number
  onClose: () => void
}

// Plain fixed overlay instead of react-bootstrap's Modal — Modal's
// `centered` flex-centering combined with a custom margin-top override
// was producing a mismatch between the rendered button position and its
// actual clickable hit-box (clicks landed on the button only when clicked
// a bit above it). This also guarantees the alert renders above the exam's
// own fixed z-index:999999 wrappers, which sit well above Bootstrap's
// default modal z-index (~1055).
const ViolationAlert: React.FC<ViolationAlertProps> = ({
  show,
  count,
  maxViolations,
  onClose,
}) => {
  if (!show) return null

  const final = count >= maxViolations
  const left = Math.max(0, maxViolations - count)

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="va-title" className="va-wrap">
      <div className="va-card">
        <div className="va-icon"><FaExclamationTriangle /></div>
        <h3 id="va-title">{final ? 'Exam is being submitted' : 'Please stay on the exam screen'}</h3>
        <p>
          Switching tabs, pressing Alt+Tab or leaving full screen isn’t allowed during the assessment.
        </p>

        {/* Warnings used, as steps */}
        <div className="va-steps" aria-label={`Warning ${count} of ${maxViolations}`}>
          {Array.from({ length: maxViolations }).map((_, i) => (
            <span key={i} className={'va-step' + (i < count ? ' used' : '')} />
          ))}
        </div>
        <div className="va-count">
          Warning <b>{Math.min(count, maxViolations)}</b> of {maxViolations}
          {!final && <> · {left} left before your answers are submitted automatically</>}
        </div>

        {final ? (
          <div className="va-final">You reached the limit, so this round will submit in a few seconds.</div>
        ) : (
          <button className="va-btn" onClick={onClose} autoFocus>Return to exam</button>
        )}
      </div>

      <style>{`
        .va-wrap { position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(3,5,8,.78); backdrop-filter: blur(4px); }
        .va-card { width: min(440px, 100%); padding: 30px 28px 24px; border: 1px solid #3a2326; border-radius: 18px; background: #14171c; color: #e9ecf1; text-align: center; box-shadow: 0 30px 70px rgba(0,0,0,.55); }
        .va-icon { display: inline-grid; place-items: center; width: 56px; height: 56px; margin-bottom: 14px; border-radius: 16px; background: rgba(239,68,68,.12); color: #f87171; font-size: 24px; }
        .va-card h3 { margin: 0 0 8px; color: #fff; font-size: 19px; font-weight: 750; }
        .va-card p { margin: 0; color: #a3abb8; font-size: 14px; line-height: 1.55; }
        .va-steps { display: flex; justify-content: center; gap: 8px; margin: 20px 0 10px; }
        .va-step { width: 44px; height: 6px; border-radius: 6px; background: #2a2f37; }
        .va-step.used { background: #ef4444; }
        .va-count { color: #a3abb8; font-size: 13px; }
        .va-count b { color: #f87171; }
        .va-btn { width: 100%; height: 44px; margin-top: 20px; border: 0; border-radius: 11px; background: #ff7a1a; color: #fff; font-size: 15px; font-weight: 750; cursor: pointer; }
        .va-btn:hover { background: #ff8c3a; }
        .va-btn:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
        .va-final { margin-top: 18px; padding: 10px 12px; border-radius: 10px; background: rgba(245,158,11,.1); color: #fbbf24; font-size: 13.5px; }
      `}</style>
    </div>
  )
}

export default ViolationAlert
