/* Student Startup Centre — shared page chrome: header, domain tiles and illustrations */
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Rocket } from 'lucide-react'
import '@/app/startup/startup.css'
import '../studentStartup.css'

export const BASE = '/student/startup-centre'

export const Page = ({ children }: { children: ReactNode }) => <div className="ssc sc-light">{children}</div>

export const PageHead = ({ title, subtitle, back, icon, right }: {
  title: ReactNode; subtitle?: ReactNode; back?: string; icon?: ReactNode; right?: ReactNode
}) => {
  const navigate = useNavigate()
  return (
    <div className="ssc-head">
      {back
        ? <button type="button" className="ssc-back" onClick={() => navigate(back)} aria-label="Back"><ArrowLeft size={18} /></button>
        : <span className="ssc-head-i">{icon ?? <Rocket size={22} />}</span>}
      <div style={{ minWidth: 0 }}>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {right && <div className="ssc-head-r">{right}</div>}
    </div>
  )
}

export { DomainTile } from '@/app/startup/StartupParts'

/* ── illustrations (inline SVG, no assets) ── */
export const RocketArt = () => (
  <svg width="190" height="190" viewBox="0 0 200 200" aria-hidden="true">
    <defs>
      <linearGradient id="rk-body" x1="0" x2="1"><stop offset="0" stopColor="#f5f3ff" /><stop offset="1" stopColor="#c4b5fd" /></linearGradient>
      <linearGradient id="rk-fire" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fde047" /><stop offset=".5" stopColor="#fb923c" /><stop offset="1" stopColor="#f43f5e" stopOpacity="0" /></linearGradient>
    </defs>
    <g transform="rotate(35 100 100)">
      <path d="M100 18c22 18 32 46 30 84l-60 0c-2-38 8-66 30-84z" fill="url(#rk-body)" />
      <circle cx="100" cy="66" r="13" fill="#4c1d95" stroke="#fff" strokeWidth="4" />
      <path d="M70 102l-20 26 26-6zM130 102l20 26-26-6z" fill="#f97316" />
      <path d="M78 102h44l-6 16H84z" fill="#7c3aed" />
      <path d="M86 120c4 30 10 46 14 58 4-12 10-28 14-58z" fill="url(#rk-fire)" />
    </g>
    <g fill="#fff" opacity=".85"><circle cx="30" cy="40" r="2" /><circle cx="170" cy="150" r="2.5" /><circle cx="160" cy="30" r="1.6" /><circle cx="40" cy="170" r="1.8" /></g>
    <g fill="#e9d5ff" opacity=".55"><ellipse cx="58" cy="168" rx="38" ry="14" /><ellipse cx="96" cy="176" rx="30" ry="12" /></g>
  </svg>
)

export const IdeaArt = () => (
  <svg width="200" height="150" viewBox="0 0 200 150" aria-hidden="true">
    <circle cx="150" cy="34" r="22" fill="#fde047" /><path d="M142 56h16v8h-16z" fill="#a16207" />
    <g stroke="#fbbf24" strokeWidth="3" strokeLinecap="round"><path d="M150 4v6M178 34h-6M128 34h-6M170 14l-4 4M130 14l4 4" /></g>
    <path d="M30 140c0-18 6-30 24-36l22 0c18 6 24 18 24 36z" fill="#7c3aed" />
    <circle cx="65" cy="76" r="18" fill="#fcd9b6" /><path d="M47 72c0-14 10-22 20-22s18 8 18 16c-8-6-22-4-38 6z" fill="#1e1b4b" />
    <rect x="86" y="98" width="64" height="40" rx="6" fill="#4c1d95" /><rect x="92" y="104" width="52" height="28" rx="3" fill="#a78bfa" />
    <path d="M14 140c6-20 14-30 24-34-2 14-8 26-24 34zM176 140c-4-16-10-24-18-28 0 12 6 22 18 28z" fill="#22c55e" />
  </svg>
)
export const BinArt = () => (
  <svg width="200" height="150" viewBox="0 0 200 150" aria-hidden="true">
    <path d="M34 140c4-28 16-42 30-46-4 20-14 36-30 46zM166 140c-4-28-16-42-30-46 4 20 14 36 30 46z" fill="#22c55e" />
    <rect x="64" y="46" width="72" height="94" rx="8" fill="#16a34a" /><rect x="58" y="38" width="84" height="12" rx="4" fill="#15803d" />
    <path d="M100 74l10 16h-8l6 12-16-18h8z" fill="#fff" opacity=".9" />
    <g fill="#8b5cf6"><circle cx="150" cy="30" r="12" /><circle cx="170" cy="52" r="8" /></g>
    <g fill="#fff"><circle cx="150" cy="30" r="5" /><circle cx="170" cy="52" r="3" /></g>
  </svg>
)
export const ChartArt = () => (
  <svg width="200" height="150" viewBox="0 0 200 150" aria-hidden="true">
    <g fill="#c4b5fd"><rect x="40" y="90" width="18" height="44" rx="3" /><rect x="66" y="72" width="18" height="62" rx="3" /></g>
    <g fill="#8b5cf6"><rect x="92" y="54" width="18" height="80" rx="3" /><rect x="118" y="36" width="18" height="98" rx="3" /></g>
    <path d="M36 96l30-22 26 8 40-46" stroke="#f97316" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M124 30l14 2-2 14" stroke="#f97316" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="152" cy="112" r="24" fill="#f59e0b" /><circle cx="152" cy="112" r="17" fill="#fbbf24" />
    <text x="152" y="120" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff">₹</text>
  </svg>
)
export const TeamArt = () => (
  <svg width="200" height="150" viewBox="0 0 200 150" aria-hidden="true">
    {[[60, '#f59e0b', '#fcd9b6'], [100, '#7c3aed', '#f1c27d'], [140, '#3b82f6', '#e0ac69']].map(([x, shirt, skin], i) => (
      <g key={i} transform={`translate(${x} ${i === 1 ? 0 : 8})`}>
        <path d="M-26 140c0-22 8-36 26-40 18 4 26 18 26 40z" fill={shirt as string} />
        <circle cx="0" cy="78" r="16" fill={skin as string} />
        <path d="M-16 74c0-12 8-18 16-18s16 6 16 16c-8-6-20-4-32 2z" fill="#1e1b4b" />
      </g>
    ))}
    <rect x="76" y="112" width="48" height="28" rx="4" fill="#4c1d95" /><rect x="81" y="116" width="38" height="20" rx="2" fill="#a78bfa" />
    <g transform="translate(100 24)" fill="none" stroke="#7c3aed" strokeWidth="3"><circle cx="-6" cy="0" r="6" /><circle cx="8" cy="2" r="5" /><path d="M-16 16c0-6 4-10 10-10s10 4 10 10M2 16c0-5 3-8 7-8s7 3 7 8" /></g>
  </svg>
)
