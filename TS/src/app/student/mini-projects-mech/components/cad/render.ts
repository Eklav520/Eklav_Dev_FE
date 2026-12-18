/* Canvas-2D renderer for the CAD lab: perspective/orthographic camera, flat + specular shading,
   painter's-algorithm hidden surfaces, feature edges, picking, ground grid and axis triad. */
import { type Mesh, type V3, add, cross, dot, faceNormal, norm, scl, sub } from './geom'

export interface Camera { yaw: number; pitch: number; dist: number; target: V3; zoom: number; ortho?: boolean }
export interface DrawItem { id: string; mesh: Mesh; color: string; selected?: boolean; ghost?: boolean }
export interface DrawOpts { grid?: boolean; triad?: boolean; mode?: 'shaded' | 'line'; bg?: 'dark' | 'light' | 'none'; gridSize?: number }
export interface Pick { id: string; pts: [number, number][] }

/* Feature edges are cached per mesh (the mesh objects are memoised by the workspace). */
const edgeCache = new WeakMap<Mesh, boolean[][]>()
function featureEdges(m: Mesh) {
  const hit = edgeCache.get(m)
  if (hit) return hit
  const key = (p: V3) => `${p[0].toFixed(3)},${p[1].toFixed(3)},${p[2].toFixed(3)}`
  const normals = m.f.map(f => faceNormal(f.map(i => m.v[i])))
  const map = new Map<string, number[]>()
  m.f.forEach((f, fi) => f.forEach((a, k) => {
    const b = f[(k + 1) % f.length], ka = key(m.v[a]), kb = key(m.v[b])
    const e = ka < kb ? ka + '|' + kb : kb + '|' + ka
    const l = map.get(e); if (l) l.push(fi); else map.set(e, [fi])
  }))
  const res = m.f.map((f, fi) => f.map((a, k) => {
    const b = f[(k + 1) % f.length], ka = key(m.v[a]), kb = key(m.v[b])
    const l = map.get(ka < kb ? ka + '|' + kb : kb + '|' + ka) || []
    if (l.length < 2) return true
    const other = l.find(x => x !== fi)
    return other === undefined ? true : dot(normals[fi], normals[other]) < 0.9
  }))
  edgeCache.set(m, res)
  return res
}

const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }

export function basis(cam: Camera) {
  const y = (cam.yaw * Math.PI) / 180, p = (cam.pitch * Math.PI) / 180
  const e: V3 = [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)]
  const r = norm(cross([0, 0, 1], e))
  const u = cross(e, r)
  return { e, r, u }
}

export function draw(ctx: CanvasRenderingContext2D, W: number, H: number, items: DrawItem[], cam: Camera, opts: DrawOpts = {}): Pick[] {
  const { e, r, u } = basis(cam)
  const eye = add(cam.target, scl(e, cam.dist))
  const proj = (p: V3): [number, number, number] => {
    const d = sub(p, cam.target)
    const x = dot(d, r), y = dot(d, u), z = dot(d, e)
    const k = cam.ortho ? cam.zoom : (cam.zoom * cam.dist) / Math.max(cam.dist - z, cam.dist * 0.05)
    return [W / 2 + x * k, H / 2 - y * k, z]
  }
  ctx.clearRect(0, 0, W, H)
  if (opts.bg === 'dark') {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75)
    g.addColorStop(0, '#2a3a52'); g.addColorStop(1, '#0d1524')
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  } else if (opts.bg === 'light') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H) }

  // ground grid on z = 0
  if (opts.grid) {
    const S = opts.gridSize || 300, step = S > 600 ? 50 : S > 240 ? 20 : 10
    const c0 = [Math.round(cam.target[0] / step) * step, Math.round(cam.target[1] / step) * step]
    ctx.lineWidth = 1
    for (let i = -S; i <= S; i += step) {
      const major = Math.round((c0[0] + i) / step) % 5 === 0
      ctx.strokeStyle = opts.bg === 'dark' ? `rgba(148,163,184,${major ? 0.22 : 0.09})` : `rgba(100,116,139,${major ? 0.25 : 0.1})`
      let a = proj([c0[0] + i, c0[1] - S, 0]), b = proj([c0[0] + i, c0[1] + S, 0])
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke()
      const major2 = Math.round((c0[1] + i) / step) % 5 === 0
      ctx.strokeStyle = opts.bg === 'dark' ? `rgba(148,163,184,${major2 ? 0.22 : 0.09})` : `rgba(100,116,139,${major2 ? 0.25 : 0.1})`
      a = proj([c0[0] - S, c0[1] + i, 0]); b = proj([c0[0] + S, c0[1] + i, 0])
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke()
    }
  }

  // lights are fixed relative to the camera so the model is always readable
  const L = norm(add(add(e, scl(r, -0.45)), scl(u, 0.75)))
  const Hh = norm(add(L, e))
  type F = { z: number; pts: [number, number][]; fill: string; edges: boolean[]; ec: string; ew: number; id: string; alpha: number }
  const faces: F[] = []
  for (const it of items) {
    const m = it.mesh, fe = featureEdges(m), base = hex(it.color)
    const P = m.v.map(proj)
    m.f.forEach((f, fi) => {
      const w = f.map(i => m.v[i])
      const n = faceNormal(w)
      let c: V3 = [0, 0, 0]; for (const p of w) c = add(c, p); c = scl(c, 1 / w.length)
      const facing = cam.ortho ? dot(n, e) : dot(n, sub(eye, c))
      if (facing <= 0) return
      let z = 0; const pts = f.map(i => { z += P[i][2]; return [P[i][0], P[i][1]] as [number, number] })
      let fill: string
      if (opts.mode === 'line') fill = '#ffffff'
      else {
        const diff = Math.max(0, dot(n, L)), top = Math.max(0, n[2]), spec = Math.pow(Math.max(0, dot(n, Hh)), 28) * 0.45
        const k = 0.3 + 0.6 * diff + 0.12 * top
        const ch = base.map(v => Math.min(255, Math.round(v * k + 255 * spec)))
        fill = `rgb(${ch[0]},${ch[1]},${ch[2]})`
      }
      faces.push({
        z: z / f.length, pts, fill, edges: fe[fi], id: it.id, alpha: it.ghost ? 0.25 : 1,
        ec: opts.mode === 'line' ? '#0f172a' : it.selected ? '#ff7a1a' : 'rgba(10,15,28,0.55)',
        ew: opts.mode === 'line' ? 0.9 : it.selected ? 1.4 : 0.7,
      })
    })
  }
  faces.sort((a, b) => a.z - b.z)
  ctx.lineJoin = 'round'
  for (const f of faces) {
    ctx.globalAlpha = f.alpha
    ctx.beginPath(); ctx.moveTo(f.pts[0][0], f.pts[0][1])
    for (let i = 1; i < f.pts.length; i++) ctx.lineTo(f.pts[i][0], f.pts[i][1])
    ctx.closePath()
    ctx.fillStyle = f.fill; ctx.fill()
    ctx.strokeStyle = f.fill; ctx.lineWidth = 0.6; ctx.stroke() // hide hairline seams between faces
    ctx.strokeStyle = f.ec; ctx.lineWidth = f.ew
    ctx.beginPath()
    f.pts.forEach((p, k) => { if (!f.edges[k]) return; const q = f.pts[(k + 1) % f.pts.length]; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]) })
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  if (opts.triad) {
    const ox = 46, oy = H - 46, s = 30
    const axes: [V3, string, string][] = [[[1, 0, 0], '#ef4444', 'X'], [[0, 1, 0], '#22c55e', 'Y'], [[0, 0, 1], '#3b82f6', 'Z']]
    axes.sort((a, b) => dot(a[0], e) - dot(b[0], e))
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (const [v, col, lab] of axes) {
      const x = ox + dot(v, r) * s, y = oy - dot(v, u) * s
      ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x, y); ctx.stroke()
      ctx.fillStyle = col; ctx.fillText(lab, ox + dot(v, r) * (s + 10), oy - dot(v, u) * (s + 10))
    }
  }
  return faces.map(f => ({ id: f.id, pts: f.pts }))
}

export function pick(picks: Pick[], x: number, y: number): string | null {
  for (let i = picks.length - 1; i >= 0; i--) {
    const p = picks[i].pts
    let inside = false
    for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
      if ((p[a][1] > y) !== (p[b][1] > y) && x < ((p[b][0] - p[a][0]) * (y - p[a][1])) / (p[b][1] - p[a][1]) + p[a][0]) inside = !inside
    }
    if (inside) return picks[i].id
  }
  return null
}

/** Fit the camera so a bounding box fills the view. */
export function fit(cam: Camera, lo: V3, hi: V3, W: number, H: number): Camera {
  const c: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]
  const rad = Math.max(10, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2)
  const dist = rad * 4.2
  return { ...cam, target: c, dist, zoom: (Math.min(W, H) * 0.42) / rad }
}
