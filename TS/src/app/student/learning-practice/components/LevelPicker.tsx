import { FaCheckCircle } from 'react-icons/fa'
import { PRACTICE_LEVELS, PracticeLevel } from '../levels'

type Props = {
  value: PracticeLevel
  onChange: (l: PracticeLevel) => void
  color: string
  /** One short line per level describing what the questions look like. */
  descriptions: Record<PracticeLevel, string>
  title?: string
  subtitle?: string
}

// "Choose a Difficulty Level" — three cards (Beginner / Intermediate / Advanced),
// same look as the Listening start screen, coloured per section.
export default function LevelPicker({ value, onChange, color, descriptions, title = 'Choose a Difficulty Level', subtitle }: Props) {
  return (
    <div>
      <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{title}</div>
      {subtitle && <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{subtitle}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginTop: 14 }}>
        {PRACTICE_LEVELS.map(({ id, n, label }) => {
          const active = value === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-pressed={active}
              style={{
                textAlign: 'left', position: 'relative', cursor: 'pointer',
                border: `2px solid ${active ? color : '#e2e8f0'}`, borderRadius: 14, padding: '14px 14px 12px',
                background: active ? `${color}0f` : '#fff', transition: 'all 0.15s',
                boxShadow: active ? `0 4px 14px ${color}22` : 'none',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, marginBottom: 10, height: 24 }}>
                {[1, 2, 3].map(b => (
                  <div key={b} style={{ width: 6, borderRadius: 2, height: b * 8, background: b <= n ? (active ? color : '#94a3b8') : '#e2e8f0' }} />
                ))}
              </div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: active ? color : '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 }}>Level {n}</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: active ? color : '#0f172a', margin: '2px 0 4px' }}>{label}</div>
              <div style={{ fontSize: 11.5, color: '#64748b', lineHeight: 1.5 }}>{descriptions[id]}</div>
              {active && (
                <span style={{ position: 'absolute', top: 10, right: 10, width: 20, height: 20, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FaCheckCircle style={{ color: '#fff', fontSize: 11 }} />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
