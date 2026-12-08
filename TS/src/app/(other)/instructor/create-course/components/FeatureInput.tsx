import { useState } from 'react'
import { FaPlus, FaTimes } from 'react-icons/fa'

/* "What students get" list for a course: type a feature, press Enter or Add. */

const MAX_FEATURES = 14

interface FeatureInputProps {
  value: string[]
  onFeaturesChange: (features: string[]) => void
}

const FeatureInput: React.FC<FeatureInputProps> = ({ value, onFeaturesChange }) => {
  const features = value || []
  const [current, setCurrent] = useState('')
  const trimmed = current.trim()
  const isDuplicate = !!trimmed && features.some((f) => f.toLowerCase() === trimmed.toLowerCase())
  const full = features.length >= MAX_FEATURES

  const add = () => {
    if (!trimmed || isDuplicate || full) return
    onFeaturesChange([...features, trimmed])
    setCurrent('')
  }

  return (
    <div className="ccx-features">
      <div className="ccx-features-row">
        <input
          className="form-control"
          type="text"
          placeholder="e.g. Lifetime access, Certificate of completion"
          value={current}
          maxLength={120}
          disabled={full}
          onChange={(e) => setCurrent(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
        />
        <button type="button" className="btn btn-primary" onClick={add} disabled={!trimmed || isDuplicate || full}>
          <FaPlus size={11} /> Add
        </button>
      </div>
      <div className="ccx-features-hint">
        {isDuplicate ? 'That feature is already in the list.'
          : full ? `You’ve added the maximum of ${MAX_FEATURES} features.`
          : `Press Enter or click Add · ${features.length}/${MAX_FEATURES} added`}
      </div>
      {features.length > 0 ? (
        <div className="ccx-features-list">
          {features.map((f, i) => (
            <span key={`${f}-${i}`} className="ccx-feature">
              {f}
              <button type="button" aria-label={`Remove ${f}`} onClick={() => onFeaturesChange(features.filter((_, j) => j !== i))}>
                <FaTimes size={9} />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <div className="ccx-features-empty">No features yet — add 3–6 short benefits students will get.</div>
      )}
    </div>
  )
}

export default FeatureInput
