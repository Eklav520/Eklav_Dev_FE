/* In-app preview for office files and archives — rendered in the browser, never sent to an outside viewer.
   Word (.docx) → paragraphs, headings, lists and tables · PowerPoint (.pptx) → slide-by-slide text
   Excel / CSV → sheet tables · ZIP → file list with a code / README / image viewer · text and Markdown.
   .docx / .pptx / .zip are ZIP archives: read with the browser's own DecompressionStream (no library). */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AlertTriangle, File, FileCode2, FileText, Folder, Image as ImageIcon, Loader2 } from 'lucide-react'
import * as XLSX from 'xlsx'
import { fmtSize } from './startupShared'

const ext = (name: string) => (name.split('?')[0].match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()
export const OFFICE_EXT = ['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'csv', 'zip', 'txt', 'md', 'json']
const MAX_PREVIEW_BYTES = 80 * 1024 * 1024
const TEXT_EXT = new Set(['md', 'txt', 'json', 'js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'py', 'java', 'kt', 'c', 'h', 'cpp', 'hpp', 'cs', 'go', 'rb', 'php',
  'html', 'htm', 'css', 'scss', 'less', 'xml', 'yml', 'yaml', 'toml', 'ini', 'sql', 'sh', 'bat', 'ps1', 'swift', 'dart', 'vue', 'svelte', 'gradle',
  'properties', 'csv', 'env', 'example', 'gitignore', 'dockerfile', 'lock', 'rs', 'r', 'ipynb'])
const IMG_EXT: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' }
const isTextName = (n: string) => TEXT_EXT.has(ext(n)) || /(^|\/)(readme|license|makefile|dockerfile|procfile|\.gitignore|\.env[\w.]*)$/i.test(n)

/* ── minimal ZIP reader ── */
type ZipEntry = { name: string; size: number; dir: boolean; read: () => Promise<Uint8Array> }
const inflateRaw = async (data: Uint8Array) => {
  const DS = (window as any).DecompressionStream
  if (!DS) throw new Error('This browser cannot open compressed files — please update it or download the file.')
  const stream = new Blob([data]).stream().pipeThrough(new DS('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
const readZip = (buf: ArrayBuffer): ZipEntry[] => {
  const v = new DataView(buf)
  const u8 = new Uint8Array(buf)
  let eocd = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('This does not look like a valid ZIP file.')
  const count = v.getUint16(eocd + 10, true)
  let p = v.getUint32(eocd + 16, true)
  const utf8 = new TextDecoder('utf-8')
  const out: ZipEntry[] = []
  for (let n = 0; n < count && p + 46 <= buf.byteLength; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break
    const flags = v.getUint16(p + 8, true)
    const method = v.getUint16(p + 10, true)
    const csize = v.getUint32(p + 20, true)
    const size = v.getUint32(p + 24, true)
    const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true)
    const off = v.getUint32(p + 42, true)
    const name = utf8.decode(u8.subarray(p + 46, p + 46 + nlen))
    out.push({
      name, size, dir: name.endsWith('/'),
      read: async () => {
        if (flags & 1) throw new Error('This file is password-protected.')
        const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true)
        const data = u8.subarray(start, start + csize)
        if (method === 0) return data
        if (method === 8) return inflateRaw(data)
        throw new Error('This file uses a compression the browser cannot open — download it instead.')
      },
    })
    p += 46 + nlen + xlen + clen
  }
  return out
}
const readText = async (z: ZipEntry[], name: string) => {
  const e = z.find((x) => x.name === name)
  return e ? new TextDecoder('utf-8').decode(await e.read()) : ''
}
const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml')
const kids = (el: Element) => Array.from(el.children)
const local = (el: Element) => el.localName

/* ── Word (.docx) ── */
type Run = { t: string; b?: boolean; i?: boolean; u?: boolean }
type Block = { k: 'p'; style: 'title' | 'h1' | 'h2' | 'h3' | 'li' | 'p'; runs: Run[] } | { k: 'table'; rows: Block[][][] }
const on = (rPr: Element | undefined, tag: string) => {
  const el = rPr && kids(rPr).find((c) => local(c) === tag)
  if (!el) return false
  const v = el.getAttribute('w:val')
  return v !== '0' && v !== 'false' && v !== 'none'
}
const docxRuns = (p: Element): Run[] => kids(p).flatMap((c): Run[] => {
  if (local(c) === 'hyperlink' || local(c) === 'ins' || local(c) === 'smartTag') return docxRuns(c)
  if (local(c) !== 'r') return []
  const rPr = kids(c).find((x) => local(x) === 'rPr')
  const t = kids(c).map((x) => (local(x) === 't' ? x.textContent || '' : local(x) === 'tab' ? '\t' : local(x) === 'br' || local(x) === 'cr' ? '\n'
    : local(x) === 'drawing' || local(x) === 'pict' ? ' [image] ' : '')).join('')
  return t ? [{ t, b: on(rPr, 'b'), i: on(rPr, 'i'), u: on(rPr, 'u') }] : []
})
const docxBlocks = (parent: Element): Block[] => kids(parent).flatMap((c): Block[] => {
  if (local(c) === 'p') {
    const pPr = kids(c).find((x) => local(x) === 'pPr')
    const st = (pPr && kids(pPr).find((x) => local(x) === 'pStyle')?.getAttribute('w:val')) || ''
    const h = st.match(/heading\s*(\d)/i)?.[1]
    const style = /^title$/i.test(st) ? 'title' : h ? (h === '1' ? 'h1' : h === '2' ? 'h2' : 'h3')
      : pPr && kids(pPr).some((x) => local(x) === 'numPr') || /list/i.test(st) ? 'li' : 'p'
    return [{ k: 'p', style, runs: docxRuns(c) }]
  }
  if (local(c) === 'tbl') {
    return [{ k: 'table', rows: kids(c).filter((r) => local(r) === 'tr').map((r) => kids(r).filter((x) => local(x) === 'tc').map((tc) => docxBlocks(tc))) }]
  }
  if (local(c) === 'sdt' || local(c) === 'sdtContent') return docxBlocks(c)
  return []
})
const RunView = ({ r }: { r: Run }) => {
  let n: ReactNode = r.t
  if (r.u) n = <u>{n}</u>
  if (r.i) n = <i>{n}</i>
  if (r.b) n = <b>{n}</b>
  return <>{n}</>
}
const BlocksView = ({ blocks }: { blocks: Block[] }) => (
  <>
    {blocks.map((b, i) => {
      if (b.k === 'table') {
        return (
          <table key={i}>
            <tbody>{b.rows.map((row, ri) => <tr key={ri}>{row.map((cell, ci) => <td key={ci}><BlocksView blocks={cell} /></td>)}</tr>)}</tbody>
          </table>
        )
      }
      const content = b.runs.map((r, ri) => <RunView key={ri} r={r} />)
      if (!b.runs.length) return <p key={i} className="is-empty" />
      if (b.style === 'title') return <h1 key={i}>{content}</h1>
      if (b.style === 'h1') return <h2 key={i}>{content}</h2>
      if (b.style === 'h2' || b.style === 'h3') return <h3 key={i}>{content}</h3>
      if (b.style === 'li') return <p key={i} className="is-li">• {content}</p>
      return <p key={i}>{content}</p>
    })}
  </>
)

/* ── what we render ── */
type View =
  | { k: 'docx'; blocks: Block[] }
  | { k: 'html'; html: string }
  | { k: 'slides'; slides: string[][] }
  | { k: 'sheets'; sheets: { name: string; rows: string[][]; more: boolean }[] }
  | { k: 'text'; text: string; cut: boolean }
  | { k: 'zip'; entries: ZipEntry[] }
  | { k: 'none'; why: string }

const build = async (buf: ArrayBuffer, name: string): Promise<View> => {
  const e = ext(name)
  const head = new TextDecoder('utf-8').decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 2048)))
  if (e === 'docx') {
    const z = readZip(buf)
    const doc = xml(await readText(z, 'word/document.xml'))
    const body = doc.getElementsByTagName('w:body')[0]
    if (!body) throw new Error('Could not read this Word document.')
    return { k: 'docx', blocks: docxBlocks(body) }
  }
  if (e === 'doc') {
    // Word documents saved as HTML (like the Eklav templates) open fine; old binary .doc files cannot
    if (/<html/i.test(head)) return { k: 'html', html: new TextDecoder('utf-8').decode(buf) }
    return { k: 'none', why: 'Older Word (.doc) files cannot be shown in the browser. Download it, or ask the team to upload .docx or PDF.' }
  }
  if (e === 'pptx') {
    const z = readZip(buf)
    const files = z.map((x) => x.name).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
      .sort((a, b) => Number(a.match(/(\d+)\.xml$/)![1]) - Number(b.match(/(\d+)\.xml$/)![1]))
    const slides = await Promise.all(files.map(async (f) => {
      const d = xml(await readText(z, f))
      return Array.from(d.getElementsByTagName('a:p')).map((p) => Array.from(p.getElementsByTagName('a:t')).map((t) => t.textContent || '').join('')).filter((t) => t.trim())
    }))
    return { k: 'slides', slides }
  }
  if (e === 'ppt') return { k: 'none', why: 'Older PowerPoint (.ppt) files cannot be shown in the browser. Download it, or ask the team to upload .pptx or PDF.' }
  if (e === 'xlsx' || e === 'xls' || e === 'csv') {
    const wb = XLSX.read(new Uint8Array(buf), { type: 'array' })
    return {
      k: 'sheets',
      sheets: wb.SheetNames.map((n) => {
        const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[n], { header: 1, raw: false, blankrows: false, defval: '' })
        return { name: n, rows: rows.slice(0, 500).map((r) => r.slice(0, 40).map(String)), more: rows.length > 500 }
      }),
    }
  }
  if (e === 'zip') return { k: 'zip', entries: readZip(buf).filter((x) => !x.dir && !/^__MACOSX\//.test(x.name)) }
  const cut = buf.byteLength > 1024 * 1024
  return { k: 'text', text: new TextDecoder('utf-8').decode(cut ? buf.slice(0, 1024 * 1024) : buf), cut }
}

export const OfficePreview = ({ url, name, size }: { url: string; name: string; size?: number }) => {
  const [view, setView] = useState<View | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let live = true
    setView(null); setErr('')
    if (size && size > MAX_PREVIEW_BYTES) {
      setView({ k: 'none', why: `This file is ${fmtSize(size)} — too large to preview here. Download it to open.` })
      return
    }
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error('Could not load the file for preview.'); return r.arrayBuffer() })
      .then((b) => build(b, name))
      .then((v) => live && setView(v))
      .catch((e) => live && setErr(e?.message === 'Failed to fetch' ? 'The file could not be loaded for preview (the storage may block it). Use Download instead.' : e?.message || 'Preview failed.'))
    return () => { live = false }
  }, [url, name, size])

  if (err) return <div className="sc-of-msg"><AlertTriangle size={22} /><b>Preview not available</b><span>{err}</span></div>
  if (!view) return <div className="sc-of-msg"><Loader2 size={24} className="sc-spin" /><span>Opening {name}…</span></div>
  if (view.k === 'none') return <div className="sc-of-msg"><FileText size={24} /><b>Preview not available</b><span>{view.why}</span></div>
  if (view.k === 'docx') return <div className="sc-of"><div className="sc-of-page">{view.blocks.length ? <BlocksView blocks={view.blocks} /> : <p className="sc-of-empty">This document is empty.</p>}</div></div>
  if (view.k === 'html') return <iframe className="sc-of-frame" title={name} sandbox="" srcDoc={view.html} />
  if (view.k === 'slides') return <SlidesView slides={view.slides} />
  if (view.k === 'sheets') return <SheetsView sheets={view.sheets} />
  if (view.k === 'zip') return <ZipView entries={view.entries} />
  return <div className="sc-of"><pre className="sc-of-pre">{view.text}{view.cut ? '\n\n… (first 1 MB shown — download for the full file)' : ''}</pre></div>
}

const SlidesView = ({ slides }: { slides: string[][] }) => (
  <div className="sc-of">
    <div className="sc-of-slides">
      {slides.map((s, i) => (
        <section key={i} className="sc-of-slide">
          <span>Slide {i + 1}</span>
          {s.length ? <><h3>{s[0]}</h3>{s.length > 1 && <ul>{s.slice(1).map((t, j) => <li key={j}>{t}</li>)}</ul>}</> : <p className="sc-of-empty">No text on this slide (images or charts only).</p>}
        </section>
      ))}
      {!slides.length && <p className="sc-of-empty">No slides found.</p>}
      <p className="sc-of-note">Showing the text of each slide. Download the file to see the full design.</p>
    </div>
  </div>
)

const SheetsView = ({ sheets }: { sheets: { name: string; rows: string[][]; more: boolean }[] }) => {
  const [i, setI] = useState(0)
  const s = sheets[i]
  return (
    <div className="sc-of sc-of-sheet">
      {sheets.length > 1 && (
        <div className="sc-of-tabs">{sheets.map((x, j) => <button key={x.name} type="button" className={j === i ? 'is-on' : ''} onClick={() => setI(j)}>{x.name}</button>)}</div>
      )}
      {s && s.rows.length ? (
        <div className="sc-of-tw">
          <table>
            <tbody>{s.rows.map((r, ri) => <tr key={ri} className={ri === 0 ? 'is-head' : ''}><th>{ri + 1}</th>{r.map((c, ci) => <td key={ci}>{c}</td>)}</tr>)}</tbody>
          </table>
          {s.more && <p className="sc-of-note">First 500 rows shown — download for the full sheet.</p>}
        </div>
      ) : <p className="sc-of-empty">This sheet is empty.</p>}
    </div>
  )
}

const ZipView = ({ entries }: { entries: ZipEntry[] }) => {
  // folder tree: folders first, then files, each level A–Z (node_modules hidden — flagged above instead)
  const tree = useMemo(() => {
    type Node = { dirs: Map<string, Node>; files: ZipEntry[] }
    const root: Node = { dirs: new Map(), files: [] }
    for (const e of entries) {
      if (/(^|\/)node_modules\//.test(e.name)) continue
      const parts = e.name.split('/')
      let n = root
      for (const d of parts.slice(0, -1)) { if (!n.dirs.has(d)) n.dirs.set(d, { dirs: new Map(), files: [] }); n = n.dirs.get(d)! }
      n.files.push(e)
    }
    const rows: { dir: boolean; depth: number; label: string; path: string; entry?: ZipEntry }[] = []
    const walk = (n: Node, depth: number, path: string) => {
      ;[...n.dirs.keys()].sort((a, b) => a.localeCompare(b)).forEach((d) => {
        rows.push({ dir: true, depth, label: d, path: path + d + '/' })
        walk(n.dirs.get(d)!, depth + 1, path + d + '/')
      })
      n.files.sort((a, b) => a.name.localeCompare(b.name)).forEach((f) => rows.push({ dir: false, depth, label: f.name.split('/').pop() || f.name, path: f.name, entry: f }))
    }
    walk(root, 0, '')
    return rows.slice(0, 2000)
  }, [entries])
  const readme = useMemo(() => [...entries].filter((x) => /(^|\/)readme(\.md|\.txt)?$/i.test(x.name)).sort((a, b) => a.name.length - b.name.length)[0], [entries])
  const [sel, setSel] = useState<ZipEntry | null>(readme || null)
  const [content, setContent] = useState<{ text?: string; img?: string; why?: string } | null>(null)
  const total = entries.reduce((a, x) => a + x.size, 0)
  const nodeModules = entries.filter((x) => /(^|\/)node_modules\//.test(x.name)).length
  const envFiles = entries.filter((x) => /(^|\/)\.env(\.(?!example)[\w.]+)?$/i.test(x.name))
  useEffect(() => {
    let live = true
    let urlToFree = ''
    if (!sel) { setContent(null); return }
    setContent(null)
    const e = ext(sel.name)
    if (sel.size > 1024 * 1024) { setContent({ why: `${fmtSize(sel.size)} — too large to show. Download the ZIP to open it.` }); return }
    sel.read().then((data) => {
      if (!live) return
      if (IMG_EXT[e] && e !== 'svg') { urlToFree = URL.createObjectURL(new Blob([data], { type: IMG_EXT[e] })); setContent({ img: urlToFree }) }
      else if (isTextName(sel.name)) setContent({ text: new TextDecoder('utf-8').decode(data) })
      else setContent({ why: 'This file type cannot be shown here.' })
    }).catch((x) => live && setContent({ why: x.message }))
    return () => { live = false; if (urlToFree) URL.revokeObjectURL(urlToFree) }
  }, [sel])
  return (
    <div className="sc-of sc-of-zip">
      <aside>
        <div className="sc-of-zip-h"><Folder size={15} /> {entries.length} files · {fmtSize(total)}</div>
        {(nodeModules > 0 || envFiles.length > 0) && (
          <div className="sc-of-warn">
            <AlertTriangle size={14} />
            <span>
              {nodeModules > 0 && <>Contains <b>node_modules</b> ({nodeModules} files). </>}
              {envFiles.length > 0 && <>Contains <b>{envFiles.map((x) => x.name.split('/').pop()).join(', ')}</b> — may include passwords.</>}
            </span>
          </div>
        )}
        <ul>
          {tree.map((row) => {
            const pad = { paddingLeft: 10 + Math.min(row.depth, 8) * 14 }
            if (row.dir) return <li key={`d:${row.path}`} className="is-dir" style={pad}><Folder size={13} /><span>{row.label}</span></li>
            const x = row.entry!
            const Ic = IMG_EXT[ext(x.name)] ? ImageIcon : isTextName(x.name) ? FileCode2 : File
            return (
              <li key={x.name}>
                <button type="button" className={sel === x ? 'is-on' : ''} style={pad} title={x.name} onClick={() => setSel(x)}>
                  <Ic size={13} /><span>{row.label}</span><small>{fmtSize(x.size)}</small>
                </button>
              </li>
            )
          })}
        </ul>
      </aside>
      <div className="sc-of-zip-v">
        {!sel ? <p className="sc-of-empty">Select a file to read it.</p> : (
          <>
            <div className="sc-of-zip-path">{sel.name}</div>
            {!content ? <div className="sc-of-msg"><Loader2 size={20} className="sc-spin" /></div>
              : content.img ? <img src={content.img} alt={sel.name} />
              : content.text != null ? <pre className="sc-of-pre">{content.text}</pre>
              : <p className="sc-of-empty">{content.why}</p>}
          </>
        )}
      </div>
    </div>
  )
}
