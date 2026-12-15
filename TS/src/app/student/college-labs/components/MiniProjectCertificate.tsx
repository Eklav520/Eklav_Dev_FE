import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import QRCode from 'qrcode'
import { FaTimes, FaDownload } from 'react-icons/fa'
import logo from '@/assets/images/logo_black.png'

/**
 * Mini project completion certificate — "Heritage" design:
 * ivory parchment, double gold border with corner flourishes, maroon title,
 * wax seal, blank Head of Department line (signed by the college) and the Eklav Team signature.
 * The 960×678 sheet is captured with html2canvas and saved as a landscape PDF.
 */
interface Props {
  studentName: string
  projectTitle: string
  projectId: string
  studentId: string
  college?: string
  technology?: string
  grade: string
  completionDate?: string
  /** Skip the preview: render off-screen, save the PDF as soon as fonts + QR are ready, then close */
  autoDownload?: boolean
  onClose: () => void
}

const W = 960
const H = 678
const MAROON = '#7a1f2b'
const GOLD = '#a37a2c'
const INK = '#3b2a1a'

// Stable certificate ID from project + student, so re-downloads carry the same number.
const hashSuffix = (a: string, b: string) => {
  let h = 0
  for (const ch of `${a}|${b}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return String(h % 100000).padStart(5, '0')
}

// One corner ornament (top-left orientation); the others are mirrored copies inside the backdrop SVG.
// Everything decorative lives in a single SVG because html2canvas drops CSS-transformed / repeated small SVGs.
const flourishPaths = (
  <>
    <path d="M6 84 V6 H84" />
    <path d="M14 76 V14 H76" />
    <path d="M14 14 q24 4 30 30 q-26 -6 -30 -30z" fill={GOLD} fillOpacity=".18" />
    <circle cx="44" cy="44" r="3" fill={GOLD} />
    <path d="M26 6 q4 8 0 8 M6 26 q8 4 8 0" />
  </>
)

const WaxSeal = () => (
  <svg width="118" height="150" viewBox="0 0 118 150">
    <path d="M34 82 L20 146 L40 132 L52 148 L58 92Z" fill="#9b1c2c" />
    <path d="M84 82 L98 146 L78 132 L66 148 L60 92Z" fill={MAROON} />
    <path d="M59 6 C80 4 92 14 102 26 C114 40 114 60 106 76 C96 96 76 104 58 102 C38 104 18 94 10 76 C2 58 6 36 18 24 C28 12 40 6 59 6Z" fill="#a3202f" />
    <circle cx="59" cy="54" r="38" fill="#b62636" />
    <circle cx="59" cy="54" r="38" fill="none" stroke="#7d1622" strokeWidth="2" />
    <circle cx="59" cy="54" r="31" fill="none" stroke="#e9a7ae" strokeWidth=".8" strokeDasharray="3 2" />
    <text x="59" y="51" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize="11" fontWeight="800" fill="#ffe3e6" letterSpacing="1">EKLAV</text>
    <text x="59" y="66" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize="7.5" fontWeight="700" fill="#ffd1d6" letterSpacing="1.5">CERTIFIED</text>
    <ellipse cx="44" cy="30" rx="12" ry="5" fill="#fff" opacity=".14" transform="rotate(-25 44 30)" />
  </svg>
)

const MiniProjectCertificate: React.FC<Props> = ({
  studentName, projectTitle, projectId, studentId, college, technology, grade,
  completionDate, autoDownload = false, onClose,
}) => {
  const certRef = useRef<HTMLDivElement>(null)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [fontsReady, setFontsReady] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const dateObj = completionDate ? new Date(completionDate) : new Date()
  const dateStr = dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  const certificateId = `EKLAV-MP-${dateObj.toISOString().slice(0, 10)}-${hashSuffix(projectId, studentId)}`

  // Long names / titles step down in size so they stay on one line.
  const nameSize = studentName.length > 30 ? 46 : studentName.length > 22 ? 54 : 64
  const titleSize = projectTitle.length > 60 ? 19 : projectTitle.length > 42 ? 22 : 26

  useEffect(() => {
    QRCode.toDataURL(`Eklav Mini Project Certificate ${certificateId} — ${studentName} — ${projectTitle}`,
      { width: 160, margin: 0, color: { dark: '#2a1d10', light: '#00000000' } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''))
  }, [certificateId, studentName, projectTitle])

  useEffect(() => {
    const id = 'eklav-mp-cert-font'
    if (!document.getElementById(id)) {
      const link = document.createElement('link')
      link.id = id
      link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@700;800&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Great+Vibes&family=Montserrat:wght@500;700&family=Playfair+Display:ital,wght@0,700;1,700&display=swap'
      document.head.appendChild(link)
    }
    ;(document as any).fonts?.ready?.then(() => setFontsReady(true)).catch(() => setFontsReady(true))
    const t = setTimeout(() => setFontsReady(true), 1500)
    return () => clearTimeout(t)
  }, [])

  const handleDownload = async () => {
    if (!certRef.current) return
    setDownloading(true)
    try {
      const canvas = await html2canvas(certRef.current, { scale: 2, backgroundColor: '#fbf3e2', useCORS: true })
      const pdf = new jsPDF('landscape', 'pt', [W, H])
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, W, H)
      const safe = (s: string) => s.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_')
      pdf.save(`${safe(studentName)}_${safe(projectTitle)}_Certificate.pdf`)
    } finally {
      setDownloading(false)
    }
  }

  // Direct download: wait for fonts + QR, capture once, then close.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (!autoDownload || autoStarted.current || !fontsReady || !qrDataUrl) return
    autoStarted.current = true
    const t = setTimeout(() => { handleDownload().catch(() => {}).finally(onClose) }, 200)
    return () => clearTimeout(t)
  }, [autoDownload, fontsReady, qrDataUrl]) // eslint-disable-line react-hooks/exhaustive-deps

  const serif = "'Cormorant Garamond', Georgia, serif"
  const sans = "Montserrat, 'Segoe UI', Arial, sans-serif"
  const hl: React.CSSProperties = { color: '#fff', background: MAROON, padding: '0 8px', borderRadius: 3, fontFamily: "'Playfair Display', Georgia, serif", fontSize: 15, fontWeight: 700 }
  const sigLabel: React.CSSProperties = { borderTop: `1px solid ${GOLD}`, paddingTop: 4, fontFamily: 'Cinzel, Georgia, serif', fontSize: 11, fontWeight: 700, color: INK, letterSpacing: 0.5 }
  const sigOrg: React.CSSProperties = { fontSize: 12, fontStyle: 'italic', color: '#6b5843' }
  const metaLabel: React.CSSProperties = { fontSize: 8, letterSpacing: 1.5, textTransform: 'uppercase', color: '#8a7356' }
  const metaVal: React.CSSProperties = { fontSize: 10.5, fontWeight: 700, color: INK }

  const sheet = (
    <div
      ref={certRef}
      style={{
        width: W, height: H, position: 'relative', overflow: 'hidden', boxSizing: 'border-box',
        background: '#f8edd6',
        fontFamily: serif, color: INK,
      }}
    >
      {/* Parchment shading + corner flourishes (one SVG so html2canvas keeps them) */}
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <radialGradient id="mpcParch" cx="50%" cy="50%" r="72%">
            <stop offset="0" stopColor="#fffaf0" /><stop offset=".7" stopColor="#f8edd6" /><stop offset="1" stopColor="#efdfbd" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill="url(#mpcParch)" />
        <g fill="none" stroke={GOLD} strokeWidth="1.3">
          <g transform="translate(18 18)">{flourishPaths}</g>
          <g transform={`translate(${W - 18} 18) scale(-1 1)`}>{flourishPaths}</g>
          <g transform={`translate(18 ${H - 18}) scale(1 -1)`}>{flourishPaths}</g>
          <g transform={`translate(${W - 18} ${H - 18}) scale(-1 -1)`}>{flourishPaths}</g>
        </g>
      </svg>

      {/* Double gold border */}
      <div style={{ position: 'absolute', inset: 14, border: `1px solid ${GOLD}` }} />
      <div style={{ position: 'absolute', inset: 18, border: `1px solid ${GOLD}` }} />
      <div style={{ position: 'absolute', inset: 24, border: '1px solid #c9a961' }} />

      <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '44px 104px 0', textAlign: 'center', boxSizing: 'border-box' }}>
        <img src={logo} alt="Eklav" crossOrigin="anonymous" style={{ height: 32, objectFit: 'contain' }} />
        <div style={{ fontFamily: 'Cinzel, Georgia, serif', fontWeight: 700, fontSize: 34, letterSpacing: 5, color: MAROON, marginTop: 10, textTransform: 'uppercase', lineHeight: 1.15 }}>
          Certificate of Completion
        </div>
        <div style={{ color: GOLD, fontSize: 22, lineHeight: 1, marginTop: 2 }}>❦</div>
        <div style={{ fontStyle: 'italic', fontSize: 19, marginTop: 10, color: '#5b4630' }}>This is to certify that</div>
        <div style={{ fontFamily: fontsReady ? "'Great Vibes', cursive" : serif, fontSize: nameSize, lineHeight: 1.1, color: '#2a1d10', whiteSpace: 'nowrap', padding: '0 24px' }}>
          {studentName}
        </div>
        <div style={{ fontSize: 17.5, lineHeight: 1.55, color: '#4a3826', marginTop: 6 }}>
          has, with diligence and distinction, completed the mini project
        </div>
        <div style={{ fontFamily: "'Playfair Display', Georgia, serif", fontStyle: 'italic', fontWeight: 700, fontSize: titleSize, color: MAROON, margin: '8px 0 6px', lineHeight: 1.25 }}>
          “{projectTitle}”
        </div>
        <div style={{ fontSize: 17.5, lineHeight: 1.7, color: '#4a3826', marginTop: 4 }}>
          {college ? <>at <b>{college}</b> </> : null}on the Eklav platform{technology ? <>, developed in <b>{technology}</b></> : null} and evaluated by the faculty,
          <br />and has been awarded the grade <span style={hl}>{grade}</span>.
        </div>

        {/* Signatures + wax seal */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', width: '100%', marginTop: 'auto' }}>
          <div style={{ width: 200, textAlign: 'center' }}>
            <div style={{ height: 36 }} />
            <div style={sigLabel}>Head of Department</div>
            {college && <div style={sigOrg}>{college}</div>}
          </div>
          <div style={{ marginBottom: -22 }}><WaxSeal /></div>
          <div style={{ width: 200, textAlign: 'center' }}>
            <div style={{ fontFamily: fontsReady ? "'Great Vibes', cursive" : serif, fontSize: 31, color: '#2a1d10', height: 36, lineHeight: '36px' }}>Eklav Team</div>
            <div style={sigLabel}>Head of Learning</div>
            <div style={sigOrg}>Eklav EdTech</div>
          </div>
        </div>

        {/* Certificate number / QR / date */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', padding: '0 0 40px', marginTop: 4, fontFamily: sans }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', textAlign: 'left' }}>
            {qrDataUrl && <img src={qrDataUrl} alt="QR" style={{ width: 38, height: 38 }} />}
            <div><div style={metaLabel}>Certificate No.</div><div style={metaVal}>{certificateId}</div></div>
          </div>
          <div style={{ textAlign: 'right' }}><div style={metaLabel}>Awarded On</div><div style={metaVal}>{dateStr}</div></div>
        </div>
      </div>
    </div>
  )

  if (autoDownload) {
    // Off-screen render purely for the PDF capture.
    return createPortal(<div style={{ position: 'fixed', left: -12000, top: 0, pointerEvents: 'none' }}>{sheet}</div>, document.body)
  }

  return createPortal(
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.72)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, overflowY: 'auto' }}
      onClick={onClose}>
      <button onClick={onClose} title="Close"
        style={{ position: 'fixed', top: 18, right: 22, zIndex: 501, width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1e293b', border: '1px solid #334155', color: '#f1f5f9', cursor: 'pointer', boxShadow: '0 4px 14px rgba(0,0,0,0.35)' }}>
        <FaTimes size={16} />
      </button>
      <div onClick={e => e.stopPropagation()}
        style={{ background: '#1e293b', borderRadius: 16, padding: 20, maxWidth: '100%', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '1rem' }}>Mini Project Certificate</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}><FaTimes size={18} /></button>
        </div>
        <div style={{ overflow: 'auto', maxWidth: '90vw', maxHeight: 'calc(100vh - 180px)' }}>{sheet}</div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
          <button onClick={handleDownload} disabled={downloading}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: MAROON, color: '#fff', border: 'none', borderRadius: 8, padding: '10px 24px', fontWeight: 700, fontSize: 14, cursor: downloading ? 'wait' : 'pointer', opacity: downloading ? 0.75 : 1 }}>
            <FaDownload size={14} /> {downloading ? 'Preparing PDF…' : 'Download Certificate (PDF)'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default MiniProjectCertificate
