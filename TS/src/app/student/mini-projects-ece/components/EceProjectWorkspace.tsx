/* The Source Code step of an ECE mini project (runtime "circuit" or "logic"): the circuit simulator instead of
   the code editor. The design is autosaved into the project workspace as circuit.json, with netlist.cir
   (read by the AI review / viva and the faculty) and results.txt (latest measurements). */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Cpu, Microchip, CheckCircle2, Loader2, AlertCircle, Paperclip, Save } from 'lucide-react'
import type { WorkspaceHandle } from '@/app/student/college-labs/components/MiniProjectWorkspace'
import EceStyles from './EceStyles'
import CircuitLab, { type LabHandle } from './circuit/CircuitLab'
import { emptyCircuit, type Circuit } from './circuit/model'
import { netlistText } from './circuit/netlist'

type Api = (path: string, init?: RequestInit) => Promise<any>
type Props = { projectId: string; title: string; runtime: 'circuit' | 'logic'; editable: boolean; api: Api; onAttachSource?: () => Promise<void> }
type Status = 'saved' | 'unsaved' | 'saving' | 'error'

const EceProjectWorkspace = forwardRef<WorkspaceHandle, Props>(({ projectId, title, runtime, editable, api, onAttachSource }, ref) => {
  const kit = runtime === 'logic' ? 'digital' : 'analog'
  const [initial, setInitial] = useState<Circuit | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState<Status>('saved')
  const [attaching, setAttaching] = useState(false)
  const others = useRef<{ path: string; content: string }[]>([])   // README.md and other files are kept as they are
  const pending = useRef<Circuit | null>(null)
  const timer = useRef<number>(0)
  const labRef = useRef<LabHandle>(null)
  const current = useRef<Circuit | null>(null)

  useEffect(() => {
    api(`/student/${projectId}/workspace`)
      .then(j => {
        const files: { path: string; content: string }[] = j.workspace?.files || []
        const f = files.find(x => x.path === 'circuit.json')
        let c: Circuit = emptyCircuit(kit)
        try { if (f) c = { ...emptyCircuit(kit), ...JSON.parse(f.content), kit } } catch { /* a damaged file starts empty */ }
        others.current = files.filter(x => !['circuit.json', 'netlist.cir', 'results.txt'].includes(x.path) && !/\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i.test(x.path))
        current.current = c
        setInitial(c)
      })
      .catch(e => setError(e.message))
  }, [projectId]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (): Promise<boolean> => {
    window.clearTimeout(timer.current)
    const c = pending.current
    if (!c || !editable) return true
    pending.current = null
    setStatus('saving')
    try {
      const results = labRef.current?.resultSummary() || ''
      const files = [
        { path: 'circuit.json', content: JSON.stringify(c) },
        { path: 'netlist.cir', content: netlistText(c, title) },
        ...(results ? [{ path: 'results.txt', content: `Simulation results — ${title}\n\n${results}\n` }] : []),
        ...others.current,
      ]
      await api(`/student/${projectId}/workspace`, { method: 'PUT', body: JSON.stringify({ runtime, entryFile: 'netlist.cir', stdin: '', files }) })
      setStatus(pending.current ? 'unsaved' : 'saved')
      return true
    } catch (e: any) {
      pending.current = pending.current || c
      setStatus('error'); setError(e.message)
      return false
    }
  }

  useImperativeHandle(ref, () => ({
    flush: save,
    hasFiles: () => (current.current?.parts.length ?? 0) > 0,
    reveal: () => false,
  }))
  // save when leaving the page
  useEffect(() => () => { if (pending.current) save() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !initial) return <div className="mp-box" style={{ color: '#b91c1c' }}><AlertCircle size={16} /> {error}</div>
  if (!initial) return <div className="mp-box" style={{ textAlign: 'center', padding: 40 }}><Loader2 size={22} className="mp-spin" /></div>

  const Icon = kit === 'digital' ? Microchip : Cpu
  return (
    <div className="ece-proj-ws">
      <EceStyles />
      <CircuitLab
        ref={labRef}
        kit={kit}
        initial={initial}
        readOnly={!editable}
        title={kit === 'digital' ? 'Digital Logic Workspace' : 'Circuit Simulation Workspace'}
        icon={<Icon size={20} style={{ color: '#fb923c' }} />}
        onChange={c => {
          current.current = c
          if (!editable) return
          pending.current = c
          setStatus('unsaved')
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(save, 1500)
        }}
        actions={
          <>
            <span className="ece-proj-bar">
              {status === 'saving' ? <><Loader2 size={13} className="spin" /> Saving…</> : status === 'saved' ? <span className="ok"><CheckCircle2 size={13} style={{ verticalAlign: -2 }} /> Saved</span> : status === 'error' ? <span style={{ color: '#fca5a5' }}><AlertCircle size={13} style={{ verticalAlign: -2 }} /> {error || 'Not saved'}</span> : 'Unsaved changes'}
            </span>
            {editable && <button className="cl-btn" onClick={() => { pending.current = pending.current || current.current; save() }} title="Save now (results of the latest run are saved too)"><Save size={15} /> Save</button>}
            {editable && onAttachSource && (
              <button className="cl-btn cl-btn-primary" disabled={attaching} onClick={async () => { setAttaching(true); try { pending.current = pending.current || current.current; await save(); await onAttachSource() } finally { setAttaching(false) } }}>
                {attaching ? <Loader2 size={15} className="spin" /> : <Paperclip size={15} />} Attach to submission
              </button>
            )}
          </>
        }
      />
      <style>{'.ece-proj-ws .spin{animation:cl-spin 1s linear infinite}'}</style>
    </div>
  )
})
EceProjectWorkspace.displayName = 'EceProjectWorkspace'
export default EceProjectWorkspace
