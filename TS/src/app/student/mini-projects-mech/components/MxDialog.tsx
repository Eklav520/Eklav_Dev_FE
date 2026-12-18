// In-app confirm / alert dialogs for the Mechanical labs (replaces the browser's window.confirm / alert).
// Call mxConfirm()/mxAlert() from anywhere; <MxDialogHost/> must be rendered once (MechVirtualLabs does it).
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { AlertTriangle, Info, Trash2, X } from 'lucide-react'

export type Tone = 'warn' | 'danger' | 'info'
type Req = { title: string; message: string; confirmText: string; cancelText: string | null; tone: Tone; resolve: (ok: boolean) => void }

let current: Req | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

function open(r: Omit<Req, 'resolve'>): Promise<boolean> {
  return new Promise(resolve => {
    current?.resolve(false)
    current = { ...r, resolve }
    emit()
  })
}

export const mxConfirm = (o: { title: string; message: string; confirmText?: string; cancelText?: string; tone?: Tone }) =>
  open({ title: o.title, message: o.message, confirmText: o.confirmText || 'Continue', cancelText: o.cancelText || 'Cancel', tone: o.tone || 'warn' })

export const mxAlert = (o: { title: string; message: string; tone?: Tone }) =>
  open({ title: o.title, message: o.message, confirmText: 'Got it', cancelText: null, tone: o.tone || 'info' }).then(() => undefined)

const close = (ok: boolean) => { const r = current; current = null; emit(); r?.resolve(ok) }

export function MxDialogHost() {
  const req = useSyncExternalStore(subscribe, () => current)
  const okRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!req) return
    okRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false); if (e.key === 'Enter') close(true) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [req])
  if (!req) return null
  const Icon = req.tone === 'danger' ? Trash2 : req.tone === 'info' ? Info : AlertTriangle
  return (
    <div className="mxd-back" onMouseDown={() => close(false)}>
      <div className={`mxd ${req.tone}`} role="alertdialog" aria-modal="true" aria-labelledby="mxd-t" onMouseDown={e => e.stopPropagation()}>
        <button className="mxd-x" onClick={() => close(false)} aria-label="Close"><X size={16} /></button>
        <div className="mxd-ico"><Icon size={22} /></div>
        <h3 id="mxd-t">{req.title}</h3>
        <p>{req.message}</p>
        <div className="mxd-acts">
          {req.cancelText && <button className="mxd-b ghost" onClick={() => close(false)}>{req.cancelText}</button>}
          <button ref={okRef} className="mxd-b main" onClick={() => close(true)}>{req.confirmText}</button>
        </div>
      </div>
    </div>
  )
}

export const MX_DIALOG_CSS = `
.mxd-back{position:fixed;inset:0;z-index:3000;background:rgba(10,15,30,.55);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:20px;animation:mxdF .15s ease-out}
.mxd{position:relative;width:min(420px,100%);background:var(--dash-card-bg,#fff);color:var(--dash-text,#0f172a);border-radius:16px;padding:26px 24px 20px;box-shadow:0 24px 60px rgba(2,6,23,.35);text-align:center;animation:mxdP .18s cubic-bezier(.2,.9,.3,1.2)}
.mxd-x{position:absolute;top:12px;right:12px;border:0;background:transparent;color:#94a3b8;cursor:pointer;padding:4px;border-radius:8px;display:flex}
.mxd-x:hover{background:rgba(148,163,184,.15);color:#475569}
.mxd-ico{width:52px;height:52px;border-radius:50%;margin:0 auto 14px;display:flex;align-items:center;justify-content:center}
.mxd.warn .mxd-ico{background:#fff7ed;color:#ea580c;box-shadow:0 0 0 7px #fff7ed80}
.mxd.danger .mxd-ico{background:#fef2f2;color:#dc2626;box-shadow:0 0 0 7px #fef2f280}
.mxd.info .mxd-ico{background:#eff6ff;color:#2563eb;box-shadow:0 0 0 7px #eff6ff80}
.mxd h3{margin:0 0 8px;font-size:17px;font-weight:800}
.mxd p{margin:0 0 20px;font-size:13.5px;line-height:1.55;color:var(--dash-text-muted,#64748b)}
.mxd-acts{display:flex;gap:10px}
.mxd-b{flex:1;border-radius:10px;padding:10px 14px;font-size:13.5px;font-weight:700;cursor:pointer;border:1px solid transparent}
.mxd-b.ghost{background:transparent;border-color:var(--dash-border,#e2e8f0);color:inherit}
.mxd-b.ghost:hover{background:rgba(148,163,184,.12)}
.mxd-b.main{color:#fff;background:#ff6b00}
.mxd-b.main:hover{background:#ea580c}
.mxd.danger .mxd-b.main{background:#dc2626}
.mxd.danger .mxd-b.main:hover{background:#b91c1c}
.mxd.info .mxd-b.main{background:#2563eb}
.mxd-b:focus-visible{outline:2px solid #ff6b00;outline-offset:2px}
@keyframes mxdF{from{opacity:0}}
@keyframes mxdP{from{opacity:0;transform:translateY(8px) scale(.97)}}
`
