/* "Design your own": two ways to build. The equipment bench (machines, meters, supplies, loads) and the circuit
   sheet (electronic parts). Each lab opens the one that its experiments use; the student can change over. */
import { forwardRef, useState } from 'react'
import { CircuitBoard, Cog } from 'lucide-react'
import { mxConfirm } from '../../../mini-projects-mech/components/MxDialog'
import EquipBench, { type EquipDoc } from '../equip/EquipBench'
import type { EeeLab } from '../experiments'
import type { MachinesHandle } from '../MachinesLab'
import DesignLab, { type DesignDoc } from './DesignLab'

export type OwnDoc = DesignDoc | EquipDoc
interface Props { lab: EeeLab; initial?: OwnDoc | null; onDirty?: () => void }
const OwnLab = forwardRef<MachinesHandle, Props>(({ lab, initial, onDirty }, ref) => {
  const first = initial ? ('setup' in initial ? 'equip' : 'circuit') : ['machines', 'power', 'measure'].includes(lab) ? 'equip' : 'circuit'
  const [mode, setMode] = useState<'equip' | 'circuit'>(first)
  const [doc, setDoc] = useState<OwnDoc | null>(initial || null)
  const [touched, setTouched] = useState(!!initial)
  const go = async (m: 'equip' | 'circuit') => {
    if (m === mode) return
    if (touched && !(await mxConfirm({ title: 'Change the workspace?', message: 'What you built here will be removed. Save it first if you want to keep it.', confirmText: 'Change', cancelText: 'Keep mine', tone: 'warn' }))) return
    setDoc(null); setTouched(false); setMode(m)
  }
  const dirty = () => { setTouched(true); onDirty?.() }
  return (
    <>
      <div className="ow-tabs" role="tablist" aria-label="Workspace">
        <button role="tab" aria-selected={mode === 'equip'} className={mode === 'equip' ? 'on' : ''} onClick={() => go('equip')}><Cog size={16} /> Equipment bench <small>motors, meters, supplies, loads</small></button>
        <button role="tab" aria-selected={mode === 'circuit'} className={mode === 'circuit' ? 'on' : ''} onClick={() => go('circuit')}><CircuitBoard size={16} /> Circuit sheet <small>resistors, diodes, op-amps</small></button>
      </div>
      {mode === 'equip' ? <EquipBench ref={ref} initial={doc as EquipDoc | null} onDirty={dirty} /> : <DesignLab ref={ref} lab={lab} initial={doc as DesignDoc | null} onDirty={dirty} />}
    </>
  )
})
OwnLab.displayName = 'OwnLab'
export default OwnLab
