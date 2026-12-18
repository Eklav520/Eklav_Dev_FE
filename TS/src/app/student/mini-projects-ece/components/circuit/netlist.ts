/* A readable SPICE-style netlist of a design (for the AI assistant, AI review / viva of ECE projects
   and the project's source files). Node 0 is ground. */
import { buildNets, type Circuit } from './model'
import { partDef, pinsOf } from './parts'

export const netlistText = (c: Circuit, title = 'Circuit'): string => {
  const nets = buildNets(c, pinsOf)
  const groundNets = new Set(c.parts.filter(p => p.type === 'ground').map(p => nets.pinNet[p.id][0]))
  const names = new Map<number, string>()
  let k = 1
  const nodeName = (n: number) => {
    if (groundNets.has(n)) return '0'
    if (!names.has(n)) names.set(n, `N${k++}`)
    return names.get(n)!
  }
  const lines = [`* ${title}`, `* ${c.kit === 'digital' ? 'Digital logic' : 'Analog'} circuit — ${c.parts.length} parts, exported from Eklav ECE Virtual Labs`, '* Format: NAME  TYPE  pin=node …  value / settings', '']
  for (const p of c.parts) {
    if (p.type === 'ground') continue
    const def = partDef(p.type)
    const pins = pinsOf(p.type).map((pin, i) => `${pin.name}=${nodeName(nets.pinNet[p.id][i])}`).join(' ')
    const props = def.props.map(d => `${d.key}=${String(p.props[d.key])}`).join(' ')
    lines.push(`${p.name.padEnd(6)} ${def.label.padEnd(20)} ${pins}${props ? `  ${props}` : ''}`)
  }
  const unconnected = c.parts.filter(p => p.type !== 'ground' && nets.pinNet[p.id].some(n => c.parts.reduce((s, q) => s + nets.pinNet[q.id].filter(x => x === n).length, 0) + c.wires.filter(w => nets.wireNet[w.id] === n).length <= 1))
  if (unconnected.length) lines.push('', `* Unconnected pins on: ${unconnected.map(p => p.name).join(', ')}`)
  if (c.kit === 'analog' && !groundNets.size) lines.push('', '* Warning: no ground symbol in the circuit')
  if (c.notes?.length) lines.push('', '* Labels:', ...c.notes.map(n => `*   ${n.text}`))
  return lines.join('\n') + '\n'
}
