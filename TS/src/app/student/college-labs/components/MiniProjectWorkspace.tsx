import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ChangeEvent } from 'react'
import Editor from '@monaco-editor/react'
import {
  AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Clock, Code2, Eraser, FileCode2, FilePlus2,
  FileText, Folder, FolderOpen, FolderPlus, Globe, Hammer, History, Maximize2, Minimize2, PackageCheck,
  Pencil, Play, Atom, Eye, Lock, PanelLeftClose, PanelLeftOpen, Hexagon, Database, Image as ImageIcon, Copy, RefreshCw, Save, Terminal, Trash2, WrapText, X, Braces, MonitorPlay, Layers, Smartphone, Wifi, BatteryFull, Signal,
} from 'lucide-react'
import {
  getEditorLanguage, isAssetPath, isValidPath, MAX_IMAGE_BYTES, storedBytes, WS_MAX_FILES, WS_MAX_PROJECT_BYTES, type ProjectFile,
} from './workspaceShared'
import { buildModulePreview, buildWebPreview, pageTitle, readDependencies } from './workspacePreview'
import { isBrowserRuntime, javaMainClass, recommendedTemplate, runtimeLabel, WS_RUNTIMES, WS_TEMPLATES, type WsRuntime, type WsTemplate } from './workspaceTemplates'

/* Open Workspace: the online IDE for one mini project. Files live on the student's submission
   (autosaved to the server); console projects run on Judge0 through the project-scoped endpoint,
   web projects render in a sandboxed iframe. */

type Api = (path: string, init?: RequestInit) => Promise<any>
type Run = { kind: 'run' | 'build'; success: boolean; status: string; time: string; memory: number | null; at: string }
type Workspace = { runtime: WsRuntime; entryFile: string; stdin: string; files: ProjectFile[]; runs: Run[]; languageChosenAt?: string | null; updatedAt: string }
type TermLine = { kind: 'cmd' | 'out' | 'err' | 'ok' | 'info'; text: string }
type Problem = { file: string; line: number; column: number; message: string; severity: 'error' | 'warning' }
type ConsoleLine = { level: string; text: string }
type SaveState = 'idle' | 'saving' | 'saved' | 'dirty' | 'error'
export type WorkspaceHandle = { flush: () => Promise<boolean>; hasFiles: () => boolean; reveal: (path: string, line?: number) => boolean }

type Props = {
  projectId: string
  title: string
  technology: string
  editable: boolean
  api: Api
  onAttachSource?: () => Promise<void>
  /** Faculty review: read-only, loads and runs the student's saved code through this API path. */
  review?: { basePath: string; studentName: string }
}

const EXT_COLOR: Record<string, string> = {
  java: '#f97316', py: '#3b82f6', js: '#eab308', jsx: '#06b6d4', tsx: '#06b6d4', ng: '#dd0031', ts: '#2563eb', html: '#ea580c', css: '#8b5cf6', json: '#16a34a',
  c: '#0ea5e9', cpp: '#0284c7', h: '#64748b', hpp: '#64748b', md: '#64748b', go: '#06b6d4', rs: '#b45309', php: '#7c3aed', rb: '#dc2626', sql: '#0d9488',
}
/** Which file colour each starter template's icon uses. */
const TPL_EXT: Record<string, string> = { javascript: 'js', python: 'py', web: 'html', react: 'jsx', angular: 'ng', typescript: 'ts', rust: 'rs', ruby: 'rb', sqlite: 'sql' }
/** A starter template's icon in its language colour (also used by the project's Language step). */
export const TemplateIcon = ({ id, size = 18 }: { id: string; size?: number }) => {
  const color = id === 'reactnative' ? '#16a34a' : EXT_COLOR[TPL_EXT[id] || id]
  const Icon = id === 'web' ? Globe : id === 'react' ? Atom : id === 'angular' ? Hexagon : id === 'reactnative' ? Smartphone : id === 'sqlite' ? Database : Code2
  return <Icon size={size} style={{ color }} />
}
const extOf = (path: string) => path.split('.').pop()?.toLowerCase() || ''
const baseName = (path: string) => path.split('/').pop() || path
const dirName = (path: string) => path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''
const fmtTime = (d: string | Date) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const fmtDateTime = (d: string) => new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

/* ---------- file tree ---------- */
type TreeNode = { name: string; path: string; folder: boolean; children: TreeNode[] }
const buildTree = (paths: string[], folders: string[]): TreeNode[] => {
  const root: TreeNode = { name: '', path: '', folder: true, children: [] }
  const ensure = (folderPath: string): TreeNode => {
    if (!folderPath) return root
    let node = root
    folderPath.split('/').forEach((part, i, all) => {
      const p = all.slice(0, i + 1).join('/')
      let next = node.children.find(c => c.folder && c.path === p)
      if (!next) { next = { name: part, path: p, folder: true, children: [] }; node.children.push(next) }
      node = next
    })
    return node
  }
  folders.forEach(ensure)
  paths.forEach(p => ensure(dirName(p)).children.push({ name: baseName(p), path: p, folder: false, children: [] }))
  const sort = (n: TreeNode) => {
    n.children.sort((a, b) => (a.folder === b.folder ? a.name.localeCompare(b.name) : a.folder ? -1 : 1))
    n.children.forEach(sort)
  }
  sort(root)
  return root.children
}

/* ---------- compiler output → problems ---------- */
const parseProblems = (text: string, files: ProjectFile[]): Problem[] => {
  const known = (raw: string) => {
    const clean = raw.replace(/^\.\//, '').replace(/^\/box\//, '')
    return files.find(f => f.path === clean || clean.endsWith(`/${f.path}`) || f.path.endsWith(`/${clean}`))?.path
  }
  const out: Problem[] = []
  const seen = new Set<string>()
  const add = (file: string | undefined, line: number, column: number, message: string, severity: Problem['severity']) => {
    if (!file) return
    const key = `${file}:${line}:${message}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({ file, line, column, message: message.trim(), severity })
  }
  let m: RegExpExecArray | null
  const javaRe = /^(\S+?\.java):(\d+): (error|warning): (.+)$/gm
  while ((m = javaRe.exec(text))) add(known(m[1]), +m[2], 1, m[4], m[3] as Problem['severity'])
  const gccRe = /^(\S+?\.(?:c|cpp|cc|h|hpp|go|rs|ts)):(\d+):(?:(\d+):)? ?(?:fatal )?(error|warning)?:? ?(.+)$/gm
  while ((m = gccRe.exec(text))) if (m[4] || /error/i.test(m[5])) add(known(m[1]), +m[2], +(m[3] || 1), m[5], (m[4] as Problem['severity']) || 'error')
  const pyRe = /File "(.+?)", line (\d+)/g
  let lastPy: RegExpExecArray | null = null
  while ((m = pyRe.exec(text))) if (known(m[1])) lastPy = m
  if (lastPy) {
    const tail = text.trim().split('\n').pop() || 'Error'
    add(known(lastPy[1]), +lastPy[2], 1, tail, 'error')
  }
  const jsRe = /(?:^|\()(\/?[\w./-]+\.(?:js|php|rb)):(\d+)(?::(\d+))?/gm
  if (!out.length) while ((m = jsRe.exec(text))) {
    const msg = text.split('\n').find(l => /Error|error:/.test(l)) || 'Runtime error'
    add(known(m[1]), +m[2], +(m[3] || 1), msg, 'error')
    break
  }
  return out
}

// Android preview: a real 360 × 640 phone screen (+ frame), scaled down to fit the panel
const PHONE_W = 380
const PHONE_H = 722   // 640 screen + 24 status bar + 38 navigation bar + 2 × 10 frame

/* ---------- runtime & entry file, worked out from the files ---------- */
const entryCandidatesFor = (runtime: WsRuntime, files: ProjectFile[]) => files.filter(f => {
  const e = extOf(f.path)
  if (runtime === 'angular') return e === 'ts' && !/\.(d|spec)\.ts$/.test(f.path)
  if (runtime === 'react' || runtime === 'reactnative') return /^(jsx?|tsx?)$/.test(e)
  if (runtime === 'web') return /^html?$/.test(e)
  if (runtime === 'sqlite') return e === 'sql'
  return !['md', 'json', 'txt', 'h', 'hpp', 'css', 'html', 'xml', 'yml', 'yaml'].includes(e) && !/__init__\.py$/.test(f.path)
})
const ENTRY_NAMES: Partial<Record<WsRuntime, RegExp>> = {
  react: /^(src\/)?(main|index)\.(jsx|tsx|js|ts)$/,
  angular: /^(src\/)?main\.ts$/,
  reactnative: /^index\.(jsx|tsx|js|ts)$/,
  web: /^(.*\/)?index\.html?$/,
  python: /^(.*\/)?(main|app)\.py$/,
  javascript: /^(.*\/)?(index|main|app|server)\.js$/,
  c: /^(.*\/)?main\.c$/,
  cpp: /^(.*\/)?main\.cpp$/,
  go: /^(.*\/)?main\.go$/,
  rust: /^(.*\/)?main\.rs$/,
  typescript: /^(.*\/)?(index|main)\.ts$/,
  php: /^(.*\/)?index\.php$/,
  sqlite: /^(.*\/)?(0*1_)?schema\.sql$/,
  ruby: /^(.*\/)?main\.rb$/,
}
/** The file a project starts from: the conventional name, or (Java) the class with main(). */
const defaultEntry = (runtime: WsRuntime, files: ProjectFile[]) => {
  const candidates = entryCandidatesFor(runtime, files)
  const byName = ENTRY_NAMES[runtime]
  const hit = runtime === 'java'
    ? candidates.find(f => /\bpublic\s+static\s+void\s+main\s*\(/.test(f.content))
    : byName && candidates.filter(f => byName.test(f.path)).sort((a, b) => a.path.length - b.path.length)[0]
  return (hit || candidates[0] || files[0])?.path || ''
}
/** Browser projects are recognised from their files (a saved runtime can be stale, e.g. React files marked "web"). */
const detectRuntime = (saved: WsRuntime, files: ProjectFile[]): WsRuntime => {
  if (!isBrowserRuntime(saved)) return saved
  if (files.some(f => /\.ts$/.test(f.path) && /from\s+['"]@angular\//.test(f.content))) return 'angular'
  if (files.some(f => /\.(jsx?|tsx?)$/.test(f.path) && /from\s+['"]react-native['"]/.test(f.content))) return 'reactnative'
  if (files.some(f => /\.(jsx|tsx)$/.test(f.path) || (/\.js$/.test(f.path) && /from\s+['"]react(-dom)?(\/client)?['"]/.test(f.content)))) return 'react'
  return 'web'
}

/* ---------- image files: preview + how to reference them in this kind of project ---------- */
const imageUsage = (path: string, runtime: WsRuntime): string[] => {
  const inPublic = path.startsWith('public/') ? path.slice('public/'.length) : ''
  if (runtime === 'react') return inPublic
    ? [`<img src="/${inPublic}" alt="" />`]
    : [`import image from '/${path}';`, '<img src={image} alt="" />']
  if (runtime === 'angular') {
    const asset = path.startsWith('src/') ? path.slice('src/'.length) : path
    return [`<img src="${asset}" alt="" />`]
  }
  if (runtime === 'web') return [`<img src="${path}" alt="" />`, `background-image: url("${path}");`]
  if (runtime === 'reactnative') return [`import photo from '/${path}';`, '<Image source={{ uri: photo }} style={{ width: 120, height: 120 }} />']
  return [`${path}  (images show in web, React, Angular and Android previews)`]
}
const ImageViewer = ({ file, runtime, onCopied }: { file: ProjectFile; runtime: WsRuntime; onCopied: (text: string) => void }) => {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const bytes = Math.round(((file.content.length - file.content.indexOf(',') - 1) * 3) / 4)
  const lines = imageUsage(file.path, runtime)
  return (
    <div className="ws-image">
      <div className="ws-image-stage"><img src={file.content} alt={file.path} onLoad={e => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} /></div>
      <div className="ws-image-info">
        <span><b>{baseName(file.path)}</b> · {size ? `${size.w} × ${size.h}px · ` : ''}{bytes >= 1024 ? `${Math.round(bytes / 1024)} KB` : `${bytes} B`}</span>
        <div className="ws-image-use">
          <span>Use it in your code:</span>
          {lines.map(line => (
            <code key={line}>
              {line}
              <button title="Copy" onClick={() => { navigator.clipboard?.writeText(line).then(() => onCopied(line)).catch(() => {}) }}><Copy size={12} /></button>
            </code>
          ))}
        </div>
      </div>
    </div>
  )
}

const MiniProjectWorkspace = forwardRef<WorkspaceHandle, Props>(({ projectId, title, technology, editable: editableProp, api, onAttachSource, review }, ref) => {
  const editable = editableProp && !review
  const wsPath = review ? review.basePath : `/student/${projectId}/workspace`
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [runtime, setRuntime] = useState<WsRuntime>('java')
  // The project's language, fixed once it is started (the server enforces this too)
  const [lockedRuntime, setLockedRuntime] = useState<WsRuntime | null>(null)
  const [entryFile, setEntryFile] = useState('')
  const [stdin, setStdin] = useState('')
  const [files, setFiles] = useState<ProjectFile[]>([])
  const [folders, setFolders] = useState<string[]>([])           // empty folders made in this session
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [selectedFolder, setSelectedFolder] = useState('')
  const [activeFile, setActiveFile] = useState('')
  const [openTabs, setOpenTabs] = useState<string[]>([])
  const [runs, setRuns] = useState<Run[]>([])
  const [busy, setBusy] = useState<'' | 'run' | 'build' | 'attach'>('')
  const [terminal, setTerminal] = useState<TermLine[]>([])
  const [command, setCommand] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [installing, setInstalling] = useState(false)
  const [buildOutput, setBuildOutput] = useState('')
  const [problems, setProblems] = useState<Problem[]>([])
  const [lastStdout, setLastStdout] = useState<string | null>(null)
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([])
  const [bottomTab, setBottomTab] = useState<'terminal' | 'output' | 'problems' | 'history'>('terminal')
  const [rightTab, setRightTab] = useState<'preview' | 'console'>('preview')
  const [previewNonce, setPreviewNonce] = useState(0)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [savedAt, setSavedAt] = useState<string>('')
  const [wrap, setWrap] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [picker, setPicker] = useState<WsTemplate | 'open' | null>(null)
  // file tree collapsed to a thin strip (remembered on this device)
  const [treeOpen, setTreeOpen] = useState(() => localStorage.getItem('mpWsTree') !== 'closed')
  const toggleTree = () => setTreeOpen(o => { localStorage.setItem('mpWsTree', o ? 'closed' : 'open'); return !o })

  const editorRef = useRef<any>(null)
  const monacoRef = useRef<any>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const termRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const revision = useRef(0)            // bumps on every change; a save only clears "dirty" for the revision it sent
  const savedRevision = useRef(0)
  const stateRef = useRef({ runtime, entryFile, stdin, files })
  stateRef.current = { runtime, entryFile, stdin, files }
  const runProjectRef = useRef<() => void>(() => {})
  const apiRef = useRef(api)          // the parent re-creates api each render; keep save() stable
  apiRef.current = api

  const say = (ok: boolean, text: string) => {
    setNotice({ ok, text })
    window.setTimeout(() => setNotice(n => (n?.text === text ? null : n)), 4000)
  }

  const currentFile = files.find(f => f.path === activeFile)
  const isWeb = isBrowserRuntime(runtime)        // web or React: shown in Preview, not run on Judge0
  const isReact = runtime === 'react'
  const isAngular = runtime === 'angular'
  const isMobile = runtime === 'reactnative'    // React Native: shown on an Android phone frame
  const phoneBoxRef = useRef<HTMLDivElement>(null)
  const [phoneScale, setPhoneScale] = useState(1)
  const htmlFiles = files.filter(f => /\.html?$/i.test(f.path))
  const previewPath = isWeb ? (htmlFiles.find(f => f.path === entryFile && !isReact && !isAngular) || htmlFiles.find(f => /(^|\/)index\.html?$/i.test(f.path)) || htmlFiles[0])?.path || '' : ''
  const entryCandidates = useMemo(() => entryCandidatesFor(runtime, files), [files, runtime])
  const tree = useMemo(() => buildTree(files.map(f => f.path), folders), [files, folders])
  const totalBytes = useMemo(() => storedBytes(files), [files])

  /* ---------- load ---------- */
  useEffect(() => {
    let alive = true
    api(wsPath)
      .then(j => {
        if (!alive) return
        const ws: Workspace | null = j.workspace
        if (ws && ws.files.length) {
          const rt = detectRuntime(ws.runtime, ws.files)
          const entry = rt === ws.runtime && entryCandidatesFor(rt, ws.files).some(f => f.path === ws.entryFile) ? ws.entryFile : defaultEntry(rt, ws.files)
          setRuntime(rt); setEntryFile(entry); setStdin(ws.stdin); setFiles(ws.files); setRuns(ws.runs || [])
          if (ws.languageChosenAt) setLockedRuntime(rt)
          savedAssets.current = new Map(ws.files.filter(f => isAssetPath(f.path)).map(f => [f.path, f.content]))
          const corrected = (rt !== ws.runtime || entry !== ws.entryFile) && editable
          if (corrected) revision.current += 1      // autosave stores the corrected runtime / entry
          const first = ws.files.find(f => f.path === entry)?.path || ws.files[0].path
          setActiveFile(first); setOpenTabs([first])
          setSaveState(corrected ? 'dirty' : 'saved'); setSavedAt(ws.updatedAt)
        } else if (editable) {
          setPicker('open')
        }
        setLoaded(true)
      })
      .catch(e => { if (alive) { setLoadError(e.message); setLoaded(true) } })
    return () => { alive = false }
  }, [projectId]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- save ---------- */
  const savedAssets = useRef(new Map<string, string>())   // image path → content the server has; not re-sent
  const save = useCallback(async (): Promise<boolean> => {
    if (!editable) return true
    const { runtime: rt, entryFile: entry, stdin: input, files: fs } = stateRef.current
    if (!fs.length) return true
    if (savedRevision.current === revision.current) return true
    const sending = revision.current
    setSaveState('saving')
    try {
      const payload = fs.map(f => (isAssetPath(f.path) && savedAssets.current.get(f.path) === f.content ? { path: f.path, keep: true } : f))
      const j = await apiRef.current(wsPath, { method: 'PUT', body: JSON.stringify({ runtime: rt, entryFile: entry, stdin: input, files: payload }) })
      savedAssets.current = new Map(fs.filter(f => isAssetPath(f.path)).map(f => [f.path, f.content]))
      savedRevision.current = Math.max(savedRevision.current, sending)
      setSavedAt(j.updatedAt || new Date().toISOString())
      setSaveState(savedRevision.current === revision.current ? 'saved' : 'dirty')
      return true
    } catch (e: any) {
      savedAssets.current = new Map()   // next save sends every image in full
      setSaveState('error')
      say(false, e.message || 'Could not save your workspace')
      return false
    }
  }, [editable, projectId])

  const touch = () => { revision.current += 1; setSaveState('dirty') }

  // Autosave a moment after the last change
  useEffect(() => {
    if (saveState !== 'dirty') return
    const t = window.setTimeout(() => { save() }, 1200)
    return () => window.clearTimeout(t)
  }, [saveState, files, stdin, runtime, entryFile, save])

  // Warn before leaving with unsaved work; best-effort save when the workspace closes
  useEffect(() => {
    const onBefore = (e: BeforeUnloadEvent) => { if (savedRevision.current !== revision.current) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', onBefore)
    return () => { window.removeEventListener('beforeunload', onBefore); if (savedRevision.current !== revision.current) save() }
  }, [save])

  const openFileRef = useRef<(path: string, line?: number) => void>(() => {})
  useImperativeHandle(ref, () => ({
    flush: save,
    hasFiles: () => stateRef.current.files.length > 0,
    // e.g. an AI review issue: open the file at that line
    reveal: (path, line) => {
      const f = stateRef.current.files.find(x => x.path === path) || stateRef.current.files.find(x => x.path.endsWith('/' + path))
      if (f) openFileRef.current(f.path, line)
      return !!f
    },
  }), [save])

  /* ---------- web console bridge ---------- */
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow || !e.data?.__mpWorkspace) return
      if (e.data.ready) { setPreviewLoading(false); return }
      if (e.data.clearProblems) { setProblems([]); return }
      if (e.data.problem) {
        const p = e.data.problem
        setProblems(list => [...list, { file: String(p.file), line: Number(p.line) || 1, column: Number(p.column) || 1, message: String(p.message), severity: 'error' }])
        return
      }
      setConsoleLines(c => [...c.slice(-199), { level: String(e.data.level), text: String(e.data.text) }])
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  // Live preview, debounced so typing doesn't reload the page on every key
  const [previewDoc, setPreviewDoc] = useState('')
  // spinner over the preview until the page paints (the frame posts { ready })
  const [previewLoading, setPreviewLoading] = useState(true)
  const [spinnerShown, setSpinnerShown] = useState(false)
  useEffect(() => { if (previewDoc) setPreviewLoading(true) }, [previewDoc, previewNonce])
  useEffect(() => {
    // a short delay keeps fast reloads (plain HTML) from flashing the spinner
    if (!previewLoading) { setSpinnerShown(false); return }
    const t = window.setTimeout(() => setSpinnerShown(true), 180)
    return () => window.clearTimeout(t)
  }, [previewLoading])
  useEffect(() => {
    if (!isWeb) return
    const t = window.setTimeout(() => {
      setPreviewDoc(isAngular || isReact || isMobile
        ? buildModulePreview(isAngular ? 'angular' : isMobile ? 'reactnative' : 'react', files, previewPath, entryFile)
        : buildWebPreview(files, previewPath))
      setConsoleLines([])
    }, isAngular ? 900 : isReact || isMobile ? 700 : 500)
    return () => window.clearTimeout(t)
  }, [files, previewPath, isWeb, isReact, isAngular, isMobile, entryFile, previewNonce])
  // keep the phone at true size and scale it to the space the panel has
  useEffect(() => {
    const el = phoneBoxRef.current
    if (!isMobile || !el) return
    const fit = () => { const r = el.getBoundingClientRect(); if (r.width && r.height) setPhoneScale(Math.min(1, r.width / PHONE_W, r.height / PHONE_H)) }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [isMobile, rightTab, loaded])

  useEffect(() => { termRef.current?.scrollTo({ top: termRef.current.scrollHeight }) }, [terminal])

  // Problems → squiggles in the editor
  useEffect(() => {
    const monaco = monacoRef.current
    if (!monaco) return
    monaco.editor.getModels().forEach((model: any) => {
      const path = model.uri.path.replace(/^\//, '')
      monaco.editor.setModelMarkers(model, 'workspace', problems.filter(p => p.file === path).map(p => ({
        startLineNumber: p.line, endLineNumber: p.line, startColumn: p.column, endColumn: 1000, message: p.message,
        severity: p.severity === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
      })))
    })
  }, [problems, activeFile])

  /* ---------- files ---------- */
  const openFile = (path: string, line?: number) => {
    setActiveFile(path)
    setOpenTabs(t => (t.includes(path) ? t : [...t, path]))
    if (line) window.setTimeout(() => { editorRef.current?.revealLineInCenter(line); editorRef.current?.setPosition({ lineNumber: line, column: 1 }); editorRef.current?.focus() }, 60)
  }
  openFileRef.current = openFile

  const closeTab = (path: string) => {
    setOpenTabs(t => {
      const next = t.filter(p => p !== path)
      if (path === activeFile) setActiveFile(next[next.length - 1] || '')
      return next
    })
  }
  const updateFile = (path: string, content: string) => {
    setFiles(fs => fs.map(f => (f.path === path ? { ...f, content } : f)))
    touch()
  }
  const askPath = (label: string, initial: string) => {
    const value = window.prompt(label, initial)
    if (value === null) return null
    const p = value.trim().replace(/^\/+/, '')
    if (!isValidPath(p)) { say(false, 'Use letters, numbers, . _ - and / only (no spaces or ..).'); return null }
    return p
  }
  const newFile = () => {
    const base = selectedFolder ? `${selectedFolder}/` : ''
    const p = askPath('New file name (you can include folders, e.g. src/utils/helper.java)', base)
    if (!p || p === base) return
    if (files.some(f => f.path === p)) { say(false, 'A file with that name already exists.'); return }
    if (isAssetPath(p)) { say(false, 'Images can\'t be created here. Use the image button (top of the Workspace panel) to upload one.'); return }
    if (files.length >= WS_MAX_FILES) { say(false, `A project can have at most ${WS_MAX_FILES} files.`); return }
    setFiles(fs => [...fs, { path: p, content: '' }])
    setFolders(fd => fd.filter(f => !p.startsWith(`${f}/`)))
    touch(); openFile(p)
  }
  const newFolder = () => {
    const p = askPath('New folder name', selectedFolder ? `${selectedFolder}/` : '')
    if (!p) return
    setFolders(fd => [...new Set([...fd, p.replace(/\/+$/, '')])])
    setSelectedFolder(p.replace(/\/+$/, ''))
  }
  const renameFile = (path: string) => {
    const p = askPath('Rename / move file', path)
    if (!p || p === path) return
    if (isAssetPath(path) !== isAssetPath(p)) { say(false, isAssetPath(path) ? 'Keep an image extension (.png, .jpg, …) when renaming an image.' : 'Code files can\'t be renamed to an image extension.'); return }
    if (files.some(f => f.path === p)) { say(false, 'A file with that name already exists.'); return }
    setFiles(fs => fs.map(f => (f.path === path ? { ...f, path: p } : f)))
    setOpenTabs(t => t.map(x => (x === path ? p : x)))
    if (activeFile === path) setActiveFile(p)
    if (entryFile === path) setEntryFile(p)
    touch()
  }
  const deleteFile = (path: string) => {
    if (!window.confirm(`Delete ${path}?`)) return
    const next = files.filter(f => f.path !== path)
    setFiles(next)
    closeTab(path)
    if (entryFile === path) setEntryFile(defaultEntry(runtime, next))
    touch()
  }
  const deleteFolder = (folder: string) => {
    const inside = files.filter(f => f.path.startsWith(`${folder}/`))
    if (inside.length && !window.confirm(`Delete ${folder}/ and its ${inside.length} file(s)?`)) return
    setFiles(fs => fs.filter(f => !f.path.startsWith(`${folder}/`)))
    setFolders(fd => fd.filter(f => f !== folder && !f.startsWith(`${folder}/`)))
    setOpenTabs(t => t.filter(p => !p.startsWith(`${folder}/`)))
    if (activeFile.startsWith(`${folder}/`)) setActiveFile('')
    if (inside.length) touch()
  }
  const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`))
    reader.readAsDataURL(file)
  })
  const uploadFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const picked = Array.from(input.files || [])
    input.value = ''
    if (!picked.length) return
    try {
      const merged = new Map(files.map(f => [f.path, f]))
      const added: string[] = []
      // Only images: code has to be written in the workspace, not brought in from outside
      const notImages = picked.filter(file => !isAssetPath(file.name))
      if (notImages.length) throw new Error(`Only images can be uploaded (PNG, JPG, GIF, SVG, WebP). Not allowed: ${notImages.map(f => f.name).join(', ')}`)
      for (const file of picked) {
        const p = `${selectedFolder ? `${selectedFolder}/` : ''}${file.name.replace(/\s+/g, '_')}`
        if (!isValidPath(p)) throw new Error(`${file.name}: use letters, numbers, . _ - in file names.`)
        if (file.size > MAX_IMAGE_BYTES) throw new Error(`${file.name} is ${Math.round(file.size / 1024)} KB. Images can be up to 500 KB; compress or resize it first.`)
        let data = await readAsDataUrl(file)
        // some browsers report SVG/ICO with an empty or generic type; the server needs data:image/…
        if (!/^data:image\//.test(data)) data = data.replace(/^data:[^;,]*/, `data:image/${/\.svg$/i.test(p) ? 'svg+xml' : /\.ico$/i.test(p) ? 'x-icon' : p.split('.').pop()!.toLowerCase().replace('jpg', 'jpeg')}`)
        merged.set(p, { path: p, content: data })
        added.push(p)
      }
      const next = [...merged.values()]
      if (next.length > WS_MAX_FILES) throw new Error(`A project can have at most ${WS_MAX_FILES} files.`)
      if (storedBytes(next) > WS_MAX_PROJECT_BYTES) throw new Error('The workspace would be larger than 10 MB. Remove or compress some images.')
      setFiles(next); touch()
      openFile(added[0])
      say(true, added.length === 1 ? `Image added: use it as "${added[0]}"` : `${added.length} images added`)
    } catch (e: any) { say(false, e.message) }
  }

  const applyTemplate = (tpl: WsTemplate) => {
    if (lockedRuntime && tpl.runtime !== lockedRuntime) {
      setPicker(null)
      return say(false, `This project uses ${runtimeLabel(lockedRuntime)}. The language can't be changed once a project is started.`)
    }
    const fs = tpl.files(title || 'Mini Project')
    setLockedRuntime(tpl.runtime)
    setRuntime(tpl.runtime); setEntryFile(tpl.entry); setStdin(tpl.stdin); setFiles(fs); setFolders([])
    setActiveFile(tpl.entry); setOpenTabs([tpl.entry]); setCollapsed(new Set()); setSelectedFolder('')
    setTerminal([]); setProblems([]); setBuildOutput(''); setLastStdout(null); setConsoleLines([])
    setRightTab('preview'); setPicker(null); touch()
  }

  /* ---------- run / build ---------- */
  const execute = async (kind: 'run' | 'build') => {
    if (busy || !files.length) return
    if (isWeb) {
      setPreviewNonce(n => n + 1); setRightTab('preview')
      say(true, 'Preview refreshed')
      return
    }
    setBusy(kind)
    const rt = WS_RUNTIMES.find(r => r.id === runtime)
    const entry = files.find(f => f.path === entryFile)
    const cmd = kind === 'build'
      ? (runtime === 'java' ? 'javac -d build $(find . -name "*.java")' : runtime === 'c' || runtime === 'cpp' ? `${runtime === 'c' ? 'gcc' : 'g++'} … -o app` : runtime === 'sqlite' ? 'sqlite3 --check *.sql' : `check ${entryFile}`)
      : rt?.command(entryFile, javaMainClass(entryFile, entry?.content)) || entryFile
    setTerminal(t => [...t, { kind: 'cmd', text: `$ ${cmd}` }])
    setBottomTab('terminal')
    save()
    try {
      const j = await api(`${wsPath}/run`, {
        // a reviewer always runs the student's saved code on the server; only the input is sent
        method: 'POST', body: JSON.stringify(review ? { stdin, kind } : { runtime, entryFile, stdin, files: files.filter(f => !isAssetPath(f.path)), kind }),
      })
      const run: Run = j.run
      const compile = String(j.compileOutput || '')
      const stderr = String(j.stderr || '')
      const stdout = String(j.stdout || '')
      const lines: TermLine[] = []
      if (stdout) lines.push({ kind: 'out', text: stdout.replace(/\n$/, '') })
      if (compile) lines.push({ kind: 'err', text: compile.replace(/\n$/, '') })
      if (stderr) lines.push({ kind: 'err', text: stderr.replace(/\n$/, '') })
      lines.push({ kind: run.success ? 'ok' : 'err', text: `${run.success ? '✓' : '✗'} ${run.status}${run.time ? ` · ${run.time}s` : ''}${run.memory != null ? ` · ${Math.round(run.memory / 1024 * 10) / 10} MB` : ''}` })
      setTerminal(t => [...t, ...lines].slice(-400))
      setBuildOutput(compile || (kind === 'build' && run.success ? stdout : '') || stderr)
      const found = parseProblems(`${compile}\n${stderr}`, files)
      setProblems(found)
      if (kind === 'run') { setLastStdout(stdout); setConsoleLines(stderr ? stderr.split('\n').filter(Boolean).map(text => ({ level: 'error', text })) : []) }
      if (found.length) setBottomTab('problems')
      setRuns(r => [run, ...r].slice(0, 15))
    } catch (e: any) {
      setTerminal(t => [...t, { kind: 'err', text: e.message || 'Run failed' }])
    } finally { setBusy('') }
  }
  runProjectRef.current = () => { execute('run') }

  /* ---------- terminal commands: npm install / uninstall / ls edit package.json ---------- */
  const print = (...lines: TermLine[]) => setTerminal(t => [...t, ...lines].slice(-400))
  const NPM_NAME = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/
  const splitSpec = (spec: string) => {
    const at = spec.lastIndexOf('@')
    return at > 0 ? { name: spec.slice(0, at), range: spec.slice(at + 1) || 'latest' } : { name: spec, range: 'latest' }
  }
  const writePackageJson = (update: (deps: Record<string, string>) => void): boolean => {
    const pkgFile = files.find(f => f.path === 'package.json')
    let pkg: any = { name: (title || 'mini-project').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mini-project', private: true }
    if (pkgFile) {
      try { pkg = JSON.parse(pkgFile.content) } catch {
        print({ kind: 'err', text: 'npm ERR! package.json is not valid JSON. Fix it first.' })
        return false
      }
    }
    pkg.dependencies = { ...(pkg.dependencies || {}) }
    update(pkg.dependencies)
    pkg.dependencies = Object.fromEntries(Object.entries(pkg.dependencies).sort(([a], [b]) => a.localeCompare(b)))
    const content = `${JSON.stringify(pkg, null, 2)}\n`
    setFiles(fs => (fs.some(f => f.path === 'package.json')
      ? fs.map(f => (f.path === 'package.json' ? { ...f, content } : f))
      : [...fs, { path: 'package.json', content }]))
    touch()
    return true
  }

  const runCommand = async (raw: string) => {
    const line = raw.trim()
    if (!line) return
    setHistory(h => [...h.filter(x => x !== line), line].slice(-50))
    setHistoryIndex(-1)
    if (line === 'clear' || line === 'cls') { setTerminal([]); return }
    print({ kind: 'cmd', text: `$ ${line}` })
    const [tool, sub = '', ...rest] = line.split(/\s+/)
    const args = rest.filter(a => !a.startsWith('-'))
    const isNpm = ['npm', 'yarn', 'pnpm'].includes(tool)
    const verb = tool === 'yarn' && !['add', 'remove', 'list'].includes(sub) && sub ? 'run' : sub

    if (line === 'help' || (isNpm && verb === 'help')) {
      print({ kind: 'info', text: 'Commands:\n  npm install <package>[@version]   add a package (React / Angular projects)\n  npm uninstall <package>           remove a package\n  npm ls                            list installed packages\n  npm run dev | npm start           run / refresh the project\n  clear                             clear the terminal' })
      return
    }
    if (!isNpm) {
      print({ kind: 'err', text: `${tool}: command not found. Type "help" to see what this terminal can do.` })
      return
    }
    if (['run', 'start', 'dev', 'serve'].includes(verb) || (tool === 'yarn' && !sub)) {
      if (isWeb) { setPreviewNonce(n => n + 1); setRightTab('preview'); print({ kind: 'ok', text: '✓ Preview is live: it recompiles automatically on every change (reloaded now).' }) }
      else execute('run')
      return
    }
    const installVerbs = ['install', 'i', 'add']
    const removeVerbs = ['uninstall', 'remove', 'rm', 'un', 'r']
    if (!installVerbs.includes(verb) && !removeVerbs.includes(verb) && !['ls', 'list'].includes(verb)) {
      print({ kind: 'err', text: `npm ${verb}: not available in the workspace. Type "help" to see what is.` })
      return
    }
    if (runtime !== 'react' && runtime !== 'angular' && runtime !== 'reactnative') {
      print({ kind: 'err', text: runtime === 'web'
        ? 'npm packages need a React, Angular or Android project. In a plain web project, add a <script src="https://cdn.jsdelivr.net/npm/<package>"> tag to index.html instead.'
        : `${runtimeLabel(runtime)} projects run in an offline sandbox, so packages can't be installed. Use the language's standard library.` })
      return
    }
    const deps = readDependencies(files)
    if (['ls', 'list'].includes(verb)) {
      if (deps === null) { print({ kind: 'err', text: 'npm ERR! package.json is not valid JSON.' }); return }
      const names = Object.keys(deps)
      print({ kind: 'out', text: names.length ? names.map((n, i) => `${i === names.length - 1 ? '└──' : '├──'} ${n}@${deps[n]}`).join('\n') : '(no packages installed)' })
      return
    }
    if (removeVerbs.includes(verb)) {
      if (!args.length) { print({ kind: 'err', text: 'npm ERR! Tell npm which package to remove, e.g. npm uninstall axios' }); return }
      const missing = args.filter(a => !deps || !(a in deps))
      if (writePackageJson(d => args.forEach(a => { delete d[a] }))) {
        const removed = args.length - missing.length
        if (missing.length) print({ kind: 'info', text: `Not installed: ${missing.join(', ')}` })
        print({ kind: 'ok', text: `removed ${removed} package${removed === 1 ? '' : 's'}` })
      }
      return
    }
    if (!args.length) {
      print({ kind: 'ok', text: `✓ Nothing to install: the ${Object.keys(deps || {}).length} package(s) in package.json are loaded automatically in Preview.` })
      return
    }
    setInstalling(true)
    try {
      const added: Record<string, string> = {}
      for (const spec of args) {
        const { name, range } = splitSpec(spec)
        if (!NPM_NAME.test(name)) { print({ kind: 'err', text: `npm ERR! Invalid package name "${name}"` }); continue }
        try {
          const r = await fetch(`https://data.jsdelivr.com/v1/packages/npm/${name}/resolved?specifier=${encodeURIComponent(range)}`)
          const j = r.ok ? await r.json() : null
          if (!j?.version) { print({ kind: 'err', text: `npm ERR! 404 '${name}${range !== 'latest' ? `@${range}` : ''}' is not in the npm registry.` }); continue }
          added[name] = j.version
        } catch {
          print({ kind: 'err', text: `npm ERR! Could not reach the npm registry to look up ${name}. Check your connection.` })
        }
      }
      const names = Object.keys(added)
      if (names.length && writePackageJson(d => names.forEach(n => { d[n] = `^${added[n]}` }))) {
        print(
          ...names.map(n => ({ kind: 'out' as const, text: `+ ${n}@${added[n]}` })),
          { kind: 'ok', text: `added ${names.length} package${names.length === 1 ? '' : 's'} to package.json · loaded from esm.sh in Preview` },
        )
        if (names.some(n => n.startsWith('@angular/'))) {
          print({ kind: 'info', text: 'Note: Angular itself stays on 17.3.12 in the preview.' })
        }
      }
    } finally { setInstalling(false) }
  }

  const attach = async () => {
    if (busy) return
    setBusy('attach')
    try {
      if (!(await save())) return
      await onAttachSource?.()
    } finally { setBusy('') }
  }

  const monacoDefaults = useRef<null | (() => void)>(null)
  useEffect(() => () => { monacoDefaults.current?.() }, [])
  const onMount = (editor: any, monaco: any) => {
    const lang = monaco.languages?.typescript
    if (lang && !monacoDefaults.current) {
      // The editor can't see @angular/* or react typings, so keep syntax errors but drop "cannot find module" noise.
      // Restored when the workspace closes, since these settings are global to Monaco.
      const tsDiag = lang.typescriptDefaults.getDiagnosticsOptions()
      const jsDiag = lang.javascriptDefaults.getDiagnosticsOptions()
      const tsOpts = lang.typescriptDefaults.getCompilerOptions()
      lang.typescriptDefaults.setDiagnosticsOptions({ ...tsDiag, noSemanticValidation: true, noSyntaxValidation: false })
      lang.javascriptDefaults.setDiagnosticsOptions({ ...jsDiag, noSemanticValidation: true, noSyntaxValidation: false })
      lang.typescriptDefaults.setCompilerOptions({ ...tsOpts, experimentalDecorators: true, jsx: lang.JsxEmit?.Preserve ?? 1, allowNonTsExtensions: true })
      monacoDefaults.current = () => {
        lang.typescriptDefaults.setDiagnosticsOptions(tsDiag)
        lang.javascriptDefaults.setDiagnosticsOptions(jsDiag)
        lang.typescriptDefaults.setCompilerOptions(tsOpts)
      }
    }
    editorRef.current = editor
    monacoRef.current = monaco
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => { save() })
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runProjectRef.current())
  }

  // The project page may itself be full screen: the workspace goes full screen on top of it, and leaving
  // returns to the full-screen project page (the browser keeps a stack of full-screen elements).
  const toggleFullscreen = () => {
    const el = rootRef.current
    if (el && document.fullscreenElement === el) document.exitFullscreen().finally(() => setFullscreen(false))
    else if (el?.requestFullscreen) el.requestFullscreen().then(() => setFullscreen(true)).catch(() => setFullscreen(f => !f))
    else setFullscreen(f => !f)
  }
  useEffect(() => {
    const onChange = () => setFullscreen(!!rootRef.current && document.fullscreenElement === rootRef.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  /* ---------- render ---------- */
  if (!loaded) {
    return (
      <div className="ws-loader" role="status" aria-live="polite">
        <WsStyles />
        <div className="ws-loader-ring"><span className="ws-loader-arc" /><Code2 size={26} /></div>
        <strong>{review ? `Opening ${review.studentName || 'the student'}'s workspace` : 'Opening your workspace'}</strong>
        <small>Loading your files, code editor and preview</small>
        <div className="ws-loader-dots" aria-hidden="true"><i /><i /><i /></div>
      </div>
    )
  }
  if (loadError) return <div className="ws-empty-page ws-err"><WsStyles /><AlertCircle size={16} /> {loadError}</div>
  if (review && !files.length) return <div className="ws-empty-page"><WsStyles /><Code2 size={16} /> {review.studentName || 'The student'} has not written any code in the Open Workspace. Check the uploaded Source Code file instead.</div>

  const recommended = recommendedTemplate(technology)
  const errorCount = problems.filter(p => p.severity === 'error').length

  const renderNode = (node: TreeNode, depth: number): React.ReactNode => {
    if (node.folder) {
      const open = !collapsed.has(node.path)
      return (
        <div key={`d:${node.path}`}>
          <div className={`ws-node ${selectedFolder === node.path ? 'is-sel' : ''}`} style={{ paddingLeft: 6 + depth * 14 }}
            onClick={() => { setSelectedFolder(node.path); setCollapsed(c => { const n = new Set(c); open ? n.add(node.path) : n.delete(node.path); return n }) }}>
            {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            {open ? <FolderOpen size={15} className="ws-folder" /> : <Folder size={15} className="ws-folder" />}
            <span className="ws-node-name">{node.name}</span>
            {editable && <button className="ws-node-act" title="Delete folder" onClick={e => { e.stopPropagation(); deleteFolder(node.path) }}><Trash2 size={12} /></button>}
          </div>
          {open && node.children.map(c => renderNode(c, depth + 1))}
        </div>
      )
    }
    return (
      <div key={node.path} className={`ws-node ${activeFile === node.path ? 'is-active' : ''}`} style={{ paddingLeft: 20 + depth * 14 }}
        onClick={() => { openFile(node.path); setSelectedFolder(dirName(node.path)) }} title={node.path}>
        {isAssetPath(node.path)
          ? <ImageIcon size={14} style={{ color: '#0d9488', flexShrink: 0 }} />
          : <FileCode2 size={14} style={{ color: EXT_COLOR[extOf(node.path)] || '#94a3b8', flexShrink: 0 }} />}
        <span className="ws-node-name">{node.name}</span>
        {node.path === entryFile && <span className="ws-entry-dot" title="Entry file">▶</span>}
        {editable && <>
          {node.path !== entryFile && entryCandidates.some(f => f.path === node.path) && (
            <button className="ws-node-act ws-node-entry" title="Set as entry file (runs first)" onClick={e => { e.stopPropagation(); setEntryFile(node.path); touch(); say(true, `${baseName(node.path)} is now the entry file`) }}><Play size={11} /></button>
          )}
          <button className="ws-node-act" title="Rename" onClick={e => { e.stopPropagation(); renameFile(node.path) }}><Pencil size={12} /></button>
          <button className="ws-node-act" title="Delete" onClick={e => { e.stopPropagation(); deleteFile(node.path) }}><Trash2 size={12} /></button>
        </>}
      </div>
    )
  }

  return (
    <div className={`ws ${fullscreen ? 'is-full' : ''}`} ref={rootRef}>
      <WsStyles />
      {notice && <div className={`ws-notice ${notice.ok ? 'is-ok' : 'is-err'}`}>{notice.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}{notice.text}</div>}
      {review
        ? <div className="ws-readonly ws-review"><Eye size={14} /> Reviewing {review.studentName || 'the student'}'s saved code (read-only). Run or Build it to check the output; you can change Program Input. Nothing you run here is saved.</div>
        : !editable && <div className="ws-readonly"><AlertTriangle size={14} /> This project is submitted, so the workspace is read-only. You can still run the code.</div>}

      <div className={`ws-top${treeOpen ? '' : ' is-tree-off'}`}>
        {/* explorer */}
        {!treeOpen ? (
          <aside className="ws-panel ws-rail">
            <button className="ws-rail-btn" onClick={toggleTree} title="Show Workspace files"><PanelLeftOpen size={16} /></button>
            <button className="ws-rail-btn" onClick={toggleTree} title={`${files.length} files`}><FolderOpen size={15} /><small>{files.length}</small></button>
            <span className="ws-rail-label" onClick={toggleTree}>Workspace</span>
          </aside>
        ) : (
        <aside className="ws-panel ws-explorer">
          <div className="ws-panel-h">
            <span className="ws-explorer-t">
              <button className="ws-collapse" onClick={toggleTree} title="Collapse Workspace"><PanelLeftClose size={15} /></button>
              Workspace
            </span>
            {editable && <span className="ws-icons">
              <button title="New file" onClick={newFile}><FilePlus2 size={15} /></button>
              <button title="New folder" onClick={newFolder}><FolderPlus size={15} /></button>
              <button title="Upload images (PNG, JPG, GIF, SVG, WebP · up to 500 KB)" onClick={() => uploadRef.current?.click()}><ImageIcon size={15} /></button>
            </span>}
            <input ref={uploadRef} type="file" multiple hidden accept=".png,.jpg,.jpeg,.gif,.webp,.svg,.ico,.bmp,.avif,image/*" onChange={uploadFiles} />
          </div>
          <div className="ws-tree" onClick={e => { if (e.target === e.currentTarget) setSelectedFolder('') }}>
            {files.length || folders.length ? (
              <>
                <div className={`ws-node ws-root ${selectedFolder === '' ? 'is-sel' : ''}`} onClick={() => setSelectedFolder('')}>
                  <FolderOpen size={15} className="ws-folder" /><span className="ws-node-name">{(title || 'project').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32)}</span>
                </div>
                {tree.map(n => renderNode(n, 1))}
              </>
            ) : <div className="ws-muted" style={{ padding: 12 }}>No files yet.</div>}
          </div>
          <div className="ws-explorer-foot" title={entryFile ? `Entry file: ${entryFile}` : undefined}>
            <span className="ws-rt-badge">{runtimeLabel(runtime)}</span>
            <span className="ws-muted">{files.length} files · {totalBytes >= 1024 * 1024 ? `${(totalBytes / 1024 / 1024).toFixed(1)} MB` : `${(totalBytes / 1024).toFixed(1)} KB`}</span>
          </div>
        </aside>
        )}

        {/* editor */}
        <div className="ws-panel ws-editor">
          <div className="ws-tabs" onWheel={e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY }}>
            {openTabs.map(p => (
              <div key={p} className={`ws-tab ${p === activeFile ? 'is-active' : ''}`} onClick={() => setActiveFile(p)} title={p}>
                {isAssetPath(p) ? <ImageIcon size={13} style={{ color: '#2dd4bf' }} /> : <FileCode2 size={13} style={{ color: EXT_COLOR[extOf(p)] || '#94a3b8' }} />}
                <span>{baseName(p)}</span>
                {problems.some(x => x.file === p && x.severity === 'error') && <span className="ws-tab-err" />}
                <button onClick={e => { e.stopPropagation(); closeTab(p) }} aria-label={`Close ${p}`}><X size={12} /></button>
              </div>
            ))}
            {editable && <button className="ws-tab-add" title="New file" onClick={newFile}>+</button>}
          </div>
          <div className="ws-toolbar">
            <span className="ws-crumb">{currentFile ? currentFile.path.split('/').join(' › ') : 'No file open'}</span>
            <span className={`ws-save ws-save-${saveState}`}>
              {saveState === 'saving' ? <><span className="ws-spin ws-spin-sm" /> Saving…</>
                : saveState === 'dirty' ? <>● Unsaved</>
                : saveState === 'error' ? <><AlertCircle size={12} /> Not saved</>
                : savedAt ? <><CheckCircle2 size={12} /> Saved {fmtTime(savedAt)}</> : null}
            </span>
            <span className="ws-icons ws-icons-dark">
              <button title="Run (Ctrl+Enter)" onClick={() => execute('run')} disabled={!!busy || !files.length} className="ws-play"><Play size={15} fill="currentColor" /></button>
              <button title="Format document" onClick={() => editorRef.current?.getAction('editor.action.formatDocument')?.run()} disabled={!editable || (!!currentFile && isAssetPath(currentFile.path))}><Braces size={15} /></button>
              <button title="Save (Ctrl+S)" onClick={() => save()} disabled={!editable}><Save size={15} /></button>
              <button title="Word wrap" className={wrap ? 'is-on' : ''} onClick={() => setWrap(w => !w)}><WrapText size={15} /></button>
              <button title={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={toggleFullscreen}>{fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
            </span>
          </div>
          <div className="ws-monaco">
            {currentFile && isAssetPath(currentFile.path) ? (
              <ImageViewer file={currentFile} runtime={runtime} onCopied={text => say(true, `Copied: ${text}`)} />
            ) : currentFile ? (
              <Editor
                height="100%"
                path={currentFile.path}
                language={getEditorLanguage(currentFile.path)}
                value={currentFile.content}
                onChange={v => editable && updateFile(currentFile.path, v ?? '')}
                onMount={onMount}
                theme="vs-dark"
                options={{
                  automaticLayout: true, fontSize: 13, minimap: { enabled: false }, scrollBeyondLastLine: false,
                  tabSize: 4, wordWrap: wrap ? 'on' : 'off', readOnly: !editable, renderWhitespace: 'selection',
                  fontFamily: "'JetBrains Mono', Consolas, monospace", smoothScrolling: true, padding: { top: 8 },
                  scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8, useShadows: false, alwaysConsumeMouseWheel: false },
                  overviewRulerLanes: 0, hideCursorInOverviewRuler: true, overviewRulerBorder: false,
                }}
              />
            ) : (
              <div className="ws-editor-empty"><Code2 size={28} /><div>Open a file from the workspace to start coding.</div></div>
            )}
          </div>
        </div>

        {/* preview / console */}
        <div className="ws-panel ws-right">
          {isWeb ? (
            /* browser tab strip doubles as the Preview / Console switch */
            <div className="ws-bx-tabs">
              <span className="ws-bx-dots" aria-hidden="true"><i /><i /><i /></span>
              <button className={`ws-bx-tab${rightTab === 'preview' ? ' is-on' : ''}`} onClick={() => setRightTab('preview')} title={pageTitle(files, previewPath) || title}>
                <Globe size={11} /><span>{pageTitle(files, previewPath) || title || 'Preview'}</span>
              </button>
              <button className={`ws-bx-tab ws-bx-tab-con${rightTab === 'console' ? ' is-on' : ''}`} onClick={() => setRightTab('console')}>
                <Terminal size={11} /><span>Console</span>
                {consoleLines.some(c => c.level === 'error') && <span className="ws-badge">{consoleLines.filter(c => c.level === 'error').length}</span>}
              </button>
            </div>
          ) : (
          <div className="ws-panel-h ws-switch">
            <button className={rightTab === 'preview' ? 'is-on' : ''} onClick={() => setRightTab('preview')}><MonitorPlay size={14} /> App Output</button>
            <button className={rightTab === 'console' ? 'is-on' : ''} onClick={() => setRightTab('console')}>
              <Terminal size={14} /> Console{consoleLines.some(c => c.level === 'error') && <span className="ws-badge">{consoleLines.filter(c => c.level === 'error').length}</span>}
            </button>
          </div>
          )}
          {rightTab === 'preview' ? (
            isMobile ? (
              <div className="ws-phone-stage">
                <div className="ws-phone-bar">
                  <span><Smartphone size={13} /> Android · React Native</span>
                  <button className="ws-bx-btn" title="Reload app" onClick={() => setPreviewNonce(n => n + 1)}><RefreshCw size={13} /></button>
                </div>
                <div className="ws-phone-fit" ref={phoneBoxRef}>
                <div className="ws-phone-sizer" style={{ width: PHONE_W * phoneScale, height: PHONE_H * phoneScale }}>
                <div className="ws-phone" style={{ width: PHONE_W, height: PHONE_H, transform: `scale(${phoneScale})` }}>
                  <div className="ws-phone-status" aria-hidden="true">
                    <span>9:41</span>
                    <i className="ws-phone-cam" />
                    <span className="ws-phone-icons"><Signal size={11} /><Wifi size={11} /><BatteryFull size={13} /></span>
                  </div>
                  <div className="ws-frame-wrap">
                    <iframe key={previewNonce} ref={iframeRef} title="App preview" className="ws-frame" sandbox="allow-scripts allow-forms allow-modals" srcDoc={previewDoc} />
                    {(spinnerShown || !previewDoc) && (
                      <div className="ws-frame-load" role="status" aria-live="polite">
                        <span className="ws-frame-spin" aria-hidden="true" />
                        <strong>Starting your Android app</strong>
                        <small>The first load downloads React Native, so it can take a few seconds</small>
                      </div>
                    )}
                  </div>
                  {/* Android navigation bar: Back fires BackHandler's hardwareBackPress inside the app */}
                  <div className="ws-phone-nav">
                    <button type="button" title="Back" aria-label="Back" onClick={() => iframeRef.current?.contentWindow?.postMessage({ __mpBack: 1 }, '*')}><ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} /></button>
                    <button type="button" title="Home: restart the app" aria-label="Home" onClick={() => setPreviewNonce(n => n + 1)}><i className="ws-phone-home" /></button>
                    <button type="button" title="Recent apps" aria-label="Recent apps" disabled><i className="ws-phone-recent" /></button>
                  </div>
                </div>
                </div>
                </div>
              </div>
            ) :             isWeb ? (
              <div className="ws-browser">
                <div className="ws-bx-bar">
                  <span className="ws-bx-nav" aria-hidden="true"><ChevronRight size={15} style={{ transform: 'rotate(180deg)' }} /><ChevronRight size={15} /></span>
                  <button className="ws-bx-btn" title="Reload" onClick={() => setPreviewNonce(n => n + 1)}><RefreshCw size={13} /></button>
                  <div className="ws-bx-url">
                    <Lock size={11} className="ws-bx-lock" aria-hidden="true" />
                    <span className="ws-bx-host">localhost:3000</span>
                    <span className="ws-bx-path">/{isReact || isAngular ? '' : (previewPath || 'index.html')}</span>
                  </div>
                </div>
                {previewPath || isReact || isAngular
                  ? (
                    <div className="ws-frame-wrap">
                      <iframe key={previewNonce} ref={iframeRef} title="Project preview" className="ws-frame" sandbox="allow-scripts allow-forms allow-modals" srcDoc={previewDoc} />
                      {(spinnerShown || !previewDoc) && (
                        <div className="ws-frame-load" role="status" aria-live="polite">
                          <span className="ws-frame-spin" aria-hidden="true" />
                          <strong>{isAngular ? 'Compiling your Angular app' : isReact ? 'Building your React app' : 'Loading your page'}</strong>
                          <small>{isAngular || isReact ? 'The first load downloads the packages, so it can take a few seconds' : 'Almost there'}</small>
                        </div>
                      )}
                    </div>
                  )
                  : <div className="ws-editor-empty ws-light"><Globe size={26} /><div>Add an <b>index.html</b> to see the preview.</div></div>}
              </div>
            ) : (
              <div className="ws-app">
                {runtime === 'sqlite' ? (
                  <div className="ws-sql-note"><Database size={14} /><span>SQL projects have no Program Input. <b>Run Project</b> runs every <code>.sql</code> file in name order (01, 02, 03…) on a fresh database and shows each <code>SELECT</code> as a table below.</span></div>
                ) : <>
                <div className="ws-app-h"><span>Program Input <small>(stdin, sent when you run)</small></span></div>
                <textarea className="ws-stdin" value={stdin} readOnly={!editable && !review} spellCheck={false}
                  placeholder="Type the input your program reads, one value per line…"
                  onChange={e => { setStdin(e.target.value); if (!review) touch() }} />
                </>}
                <div className="ws-app-h"><span>{runtime === 'sqlite' ? 'Query Results' : 'Program Output'}</span>{busy === 'run' && <span className="ws-spin ws-spin-sm" />}</div>
                <pre className="ws-stdout">{lastStdout === null ? <span className="ws-muted">Click Run Project to see your program's output here.</span> : lastStdout || <span className="ws-muted">(no output)</span>}</pre>
              </div>
            )
          ) : (
            <div className="ws-console">
              <div className="ws-console-bar"><span className="ws-muted">{isWeb ? 'console.log from the preview' : 'Errors from the last run'}</span><button title="Clear" onClick={() => setConsoleLines([])}><Eraser size={13} /></button></div>
              {consoleLines.length ? consoleLines.map((c, i) => <div key={i} className={`ws-cl ws-cl-${c.level}`}>{c.text}</div>)
                : <div className="ws-muted" style={{ padding: 12 }}>Nothing logged yet.</div>}
            </div>
          )}
        </div>
      </div>

      <div className="ws-bottom">
        {/* terminal / output / problems / history */}
        <div className="ws-panel ws-term">
          <div className="ws-panel-h ws-btabs">
            <button className={bottomTab === 'terminal' ? 'is-on' : ''} onClick={() => setBottomTab('terminal')}><Terminal size={14} /> Terminal</button>
            <button className={bottomTab === 'output' ? 'is-on' : ''} onClick={() => setBottomTab('output')}><FileText size={14} /> Output</button>
            <button className={bottomTab === 'problems' ? 'is-on' : ''} onClick={() => setBottomTab('problems')}><AlertTriangle size={14} /> Problems ({problems.length})</button>
            <button className={bottomTab === 'history' ? 'is-on' : ''} onClick={() => setBottomTab('history')}><History size={14} /> Run History</button>
            <button className="ws-clear" title="Clear terminal" onClick={() => { setTerminal([]); setBuildOutput(''); setProblems([]) }}><Eraser size={14} /></button>
          </div>
          {bottomTab === 'terminal' && (
            <div className="ws-term-body" ref={termRef} onClick={e => { if (!window.getSelection()?.toString()) (e.currentTarget.querySelector('.ws-prompt input') as HTMLInputElement | null)?.focus() }}>
              {terminal.length ? terminal.map((l, i) => <div key={i} className={`ws-tl ws-tl-${l.kind}`}>{l.text}</div>)
                : <div className="ws-tl ws-tl-info">{isAngular ? `> Angular project: ${entryFile || 'src/main.ts'} is compiled live with TypeScript in Preview. The first load downloads Angular, so give it a few seconds.` : isReact ? `> React project: ${entryFile || 'src/main.jsx'} is compiled live in Preview. Compile errors show in Problems.` : isMobile ? `> Android (React Native) project: ${entryFile || 'index.js'} runs live on the phone in Preview. Compile errors show in Problems.` : isWeb ? '> Web project: changes show live in Preview.' : `> ${runtimeLabel(runtime)} project ready. Click Run Project (Ctrl+Enter) to compile and run ${entryFile || 'your code'}.`}</div>}
              {busy && busy !== 'attach' && <div className="ws-tl ws-tl-info"><span className="ws-spin ws-spin-sm" /> {busy === 'build' ? 'Building' : 'Running'} in the sandbox…</div>}
              {installing && <div className="ws-tl ws-tl-info"><span className="ws-spin ws-spin-sm" /> Resolving packages from the npm registry…</div>}
              <form className="ws-prompt" onSubmit={e => { e.preventDefault(); if (installing) return; const c = command; setCommand(''); runCommand(c) }}>
                <span>$</span>
                <input
                  value={command}
                  disabled={!editable || installing}
                  spellCheck={false}
                  autoComplete="off"
                  aria-label="Terminal command"
                  placeholder={editable ? (isReact || isAngular ? 'npm install axios   ·   type "help"' : 'type "help"') : 'read-only'}
                  onChange={e => setCommand(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'ArrowUp' && history.length) {
                      e.preventDefault()
                      const i = historyIndex < 0 ? history.length - 1 : Math.max(0, historyIndex - 1)
                      setHistoryIndex(i); setCommand(history[i])
                    } else if (e.key === 'ArrowDown' && historyIndex >= 0) {
                      e.preventDefault()
                      const i = historyIndex + 1
                      if (i >= history.length) { setHistoryIndex(-1); setCommand('') } else { setHistoryIndex(i); setCommand(history[i]) }
                    }
                  }}
                />
              </form>
            </div>
          )}
          {bottomTab === 'output' && <pre className="ws-term-body ws-pre">{buildOutput || <span className="ws-muted">Compiler / build messages appear here.</span>}</pre>}
          {bottomTab === 'problems' && (
            <div className="ws-term-body ws-problems">
              {problems.length ? problems.map((p, i) => (
                <button key={i} className="ws-problem" onClick={() => openFile(p.file, p.line)}>
                  {p.severity === 'error' ? <AlertCircle size={13} className="ws-perr" /> : <AlertTriangle size={13} className="ws-pwarn" />}
                  <span className="ws-pmsg">{p.message}</span><span className="ws-ploc">{p.file}:{p.line}</span>
                </button>
              )) : <div className="ws-muted">No problems detected in the last build.</div>}
            </div>
          )}
          {bottomTab === 'history' && (
            <div className="ws-term-body ws-history">
              {runs.length ? runs.map((r, i) => (
                <div key={i} className="ws-hist">
                  {r.success ? <CheckCircle2 size={13} className="ws-hok" /> : <AlertCircle size={13} className="ws-perr" />}
                  <span className="ws-hkind">{r.kind === 'build' ? 'Build' : 'Run'}</span>
                  <span className="ws-hstatus">{r.status}</span>
                  <span className="ws-muted">{r.time ? `${r.time}s` : ''}</span>
                  <span className="ws-muted ws-hat"><Clock size={11} /> {fmtDateTime(r.at)}</span>
                </div>
              )) : <div className="ws-muted">Your runs and builds will be listed here.</div>}
            </div>
          )}
        </div>

        {/* quick actions + templates */}
        <div className="ws-panel ws-actions">
          <div className="ws-panel-h"><span>Quick Actions</span></div>
          <div className="ws-qa">
            <button className="ws-qa-btn ws-qa-run" onClick={() => execute('run')} disabled={!!busy || !files.length}>
              {busy === 'run' ? <span className="ws-spin ws-spin-sm ws-spin-w" /> : <Play size={14} fill="currentColor" />} {isWeb ? 'Refresh Preview' : 'Run Project'}
            </button>
            <button className="ws-qa-btn ws-qa-build" onClick={() => execute('build')} disabled={!!busy || !files.length || isWeb} title={isWeb ? 'Web projects need no build' : 'Compile / check syntax without running'}>
              {busy === 'build' ? <span className="ws-spin ws-spin-sm" /> : <Hammer size={14} />} Build
            </button>
            {!review && <button className="ws-qa-btn ws-qa-attach" onClick={attach} disabled={!!busy || !editable || !files.length} title="Zip this code and attach it as your Source Code deliverable">
              {busy === 'attach' ? <span className="ws-spin ws-spin-sm" /> : <PackageCheck size={14} />} Attach to Submission
            </button>}
          </div>
          {errorCount > 0 && <div className="ws-qa-note"><AlertCircle size={12} /> {errorCount} error(s) in the last build. See Problems.</div>}
          {!review && <>
          <div className="ws-sub-h">Starter Templates</div>
          {lockedRuntime && (
            <div className="ws-lang-lock"><Lock size={12} /><span>Language: <b>{runtimeLabel(lockedRuntime)}</b>. It can't be changed once the project is started.</span></div>
          )}
          <div className="ws-tpls">
            {WS_TEMPLATES.map(t => {
              const blocked = !!lockedRuntime && t.runtime !== lockedRuntime
              return (
              <button key={t.id} className={`ws-tpl ${runtime === t.runtime ? 'is-on' : ''}${blocked ? ' is-locked' : ''}`} disabled={!editable || blocked}
                title={blocked ? `Locked: this project uses ${runtimeLabel(lockedRuntime!)}` : runtime === t.runtime ? `Reset to the ${t.label} starter files` : t.blurb}
                onClick={() => setPicker(t)}>
                {blocked && <Lock size={10} className="ws-tpl-lock" aria-hidden="true" />}
                <span className="ws-tpl-ico"><TemplateIcon id={t.id} size={18} /></span>
                {t.label}
              </button>
              )
            })}
          </div>
          </>}
        </div>

      </div>

      {/* template picker / confirmation */}
      {picker && (
        <div className="ws-modal" onClick={() => files.length && setPicker(null)}>
          <div className="ws-modal-box" onClick={e => e.stopPropagation()}>
            {picker === 'open' ? (
              <>
                <div className="ws-modal-h">Set up your project workspace</div>
                <p className="ws-muted">Pick a starter project. It creates a folder structure you can edit, add files to and run. {recommended && <>Recommended for <b>{technology}</b>: <b>{recommended.label}</b>.</>}</p>
                <div className="ws-pick">
                  {WS_TEMPLATES.filter(t => !lockedRuntime || t.runtime === lockedRuntime).map(t => (
                    <button key={t.id} className={`ws-pick-card ${recommended?.id === t.id ? 'is-rec' : ''}`} onClick={() => applyTemplate(t)}>
                      {recommended?.id === t.id && <span className="ws-rec">Recommended</span>}
                      <b>{t.label}</b><span>{t.blurb}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="ws-modal-h">Start from the {picker.label} template?</div>
                <p className="ws-muted">{files.length ? 'This replaces every file in your workspace. Upload or copy anything you want to keep first.' : picker.blurb}</p>
                <div className="ws-modal-act">
                  <button className="ws-qa-btn" onClick={() => setPicker(null)}>Cancel</button>
                  <button className={`ws-qa-btn ${files.length ? 'ws-qa-danger' : 'ws-qa-run'}`} onClick={() => applyTemplate(picker)}>{files.length ? 'Replace files' : 'Create'}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
})
MiniProjectWorkspace.displayName = 'MiniProjectWorkspace'

const WsStyles = () => (
  <style>{`
    .ws { position: relative; display: flex; flex-direction: column; gap: 10px; color: #0f172a; }
    .ws, .ws * { scrollbar-width: thin; scrollbar-color: #cbd5e1 transparent; }
    .ws ::-webkit-scrollbar { width: 8px; height: 8px; }
    .ws ::-webkit-scrollbar-track { background: transparent; }
    .ws ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 8px; border: 2px solid transparent; background-clip: content-box; }
    .ws ::-webkit-scrollbar-thumb:hover { background: #94a3b8; background-clip: content-box; }
    .ws ::-webkit-scrollbar-button, .ws ::-webkit-scrollbar-corner { display: none; background: transparent; }
    .ws .ws-term-body, .ws .ws-stdout { scrollbar-color: #334155 transparent; }
    .ws .ws-term-body::-webkit-scrollbar-thumb, .ws .ws-stdout::-webkit-scrollbar-thumb { background: #334155; background-clip: content-box; }
    .ws .ws-term-body::-webkit-scrollbar-thumb:hover, .ws .ws-stdout::-webkit-scrollbar-thumb:hover { background: #475569; background-clip: content-box; }
    .ws .monaco-editor .scrollbar .slider { border-radius: 8px; }
    .ws.is-full { position: fixed; inset: 0; z-index: 2000; padding: 10px; background: #f1f5f9; overflow: auto; }
    .ws-loader { min-height: max(360px, calc(100vh - 240px)); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; }
    .ws-loader-ring { position: relative; width: 76px; height: 76px; margin-bottom: 14px; display: grid; place-items: center; border-radius: 50%; background: #f5f3ff; color: #6d28d9; box-shadow: 0 10px 30px rgba(109,40,217,.15); }
    .ws-loader-arc { position: absolute; inset: -5px; border-radius: 50%; padding: 4px; background: conic-gradient(from 0deg, transparent 0 25%, #a78bfa 55%, #6d28d9 100%); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; animation: ws-spin .9s linear infinite; }
    .ws-loader strong { font-size: 1rem; font-weight: 700; color: #1e293b; }
    .ws-loader small { font-size: .82rem; color: #64748b; }
    .ws-loader-dots { display: flex; gap: 6px; margin-top: 14px; }
    .ws-loader-dots i { width: 7px; height: 7px; border-radius: 50%; background: #c4b5fd; animation: ws-dot 1.2s ease-in-out infinite; }
    .ws-loader-dots i:nth-child(2) { animation-delay: .15s; } .ws-loader-dots i:nth-child(3) { animation-delay: .3s; }
    @keyframes ws-dot { 0%, 80%, 100% { transform: scale(.7); opacity: .4; } 40% { transform: scale(1.15); opacity: 1; background: #6d28d9; } }
    .ws-empty-page { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 80px 20px; color: #64748b; font-size: .85rem; }
    .ws-err { color: #dc2626; }
    .ws-muted { color: #94a3b8; font-size: .74rem; }
    .ws-panel { min-width: 0; min-height: 0; margin: 0; padding: 0; display: flex; flex-direction: column; overflow: hidden; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; }
    .ws-panel-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 42px; padding: 0 12px; border-bottom: 1px solid #edf0f4; font-weight: 700; font-size: .84rem; flex-shrink: 0; }
    .ws-icons { display: inline-flex; gap: 2px; }
    .ws-icons button { display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 6px; background: transparent; color: #64748b; cursor: pointer; }
    .ws-icons button:hover:not(:disabled) { background: #eef2ff; color: #6d28d9; }
    .ws-icons button:disabled { opacity: .4; cursor: not-allowed; }
    .ws-top { display: grid; grid-template-columns: 230px minmax(0, 1.25fr) minmax(300px, 1fr); gap: 10px; height: max(480px, calc(100vh - 330px)); }
    .ws-bottom { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(320px, 1fr); gap: 10px; height: 290px; }
    .ws.is-full .ws-top { height: calc(100vh - 330px); }

    /* explorer */
    .ws-tree { flex: 1; overflow: auto; padding: 6px 4px; }
    .ws-node { display: flex; align-items: center; gap: 6px; min-height: 28px; padding-right: 6px; border-radius: 6px; font-size: .8rem; color: #334155; cursor: pointer; user-select: none; }
    .ws-node:hover { background: #f8fafc; }
    .ws-node.is-active { background: #ede9fe; color: #5b21b6; font-weight: 600; }
    .ws-node.is-sel { background: #f5f3ff; }
    .ws-root { font-weight: 700; padding-left: 6px; }
    .ws-node-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ws-folder { color: #6366f1; flex-shrink: 0; }
    .ws-node svg:first-child { flex-shrink: 0; color: #94a3b8; }
    .ws-node-act { display: none; place-items: center; width: 22px; height: 22px; border: 0; border-radius: 5px; background: transparent; color: #94a3b8; cursor: pointer; }
    .ws-node:hover .ws-node-act { display: grid; }
    .ws-node-act:hover { background: #fff; color: #dc2626; }
    .ws-entry-dot { font-size: .55rem; color: #16a34a; }
    .ws-top { transition: grid-template-columns .2s ease; }
    .ws-top.is-tree-off { grid-template-columns: 46px minmax(0, 1.35fr) minmax(320px, 1.1fr); }
    .ws-explorer-t { display: inline-flex; align-items: center; gap: 6px; }
    .ws-collapse { width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 7px; background: transparent; color: #64748b; cursor: pointer; }
    .ws-collapse:hover { background: #f1f5f9; color: #6d28d9; }
    .ws-rail { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px 0; }
    .ws-rail-btn { width: 32px; min-height: 32px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; border: 0; border-radius: 8px; background: transparent; color: #64748b; cursor: pointer; }
    .ws-rail-btn:hover { background: #f5f3ff; color: #6d28d9; }
    .ws-rail-btn small { font-size: .6rem; font-weight: 700; }
    .ws-rail-label { margin-top: 8px; writing-mode: vertical-rl; transform: rotate(180deg); font-size: .72rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #94a3b8; cursor: pointer; }
    .ws-rail-label:hover { color: #6d28d9; }
    .ws-explorer-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; border-top: 1px solid #edf0f4; }
    .ws-rt-badge { padding: 2px 8px; border-radius: 6px; background: #f5f3ff; color: #6d28d9; font-size: .68rem; font-weight: 700; white-space: nowrap; }
    .ws-node-entry:hover { color: #16a34a !important; }

    /* editor */
    .ws-editor { background: #1e1e1e; border-color: #2d2f36; }
    .ws-tabs { display: flex; align-items: stretch; height: 38px; flex-shrink: 0; overflow-x: auto; overflow-y: hidden; background: #252526; scrollbar-width: none; }
    .ws-tabs::-webkit-scrollbar { display: none; }
    .ws-tab { display: inline-flex; align-items: center; gap: 6px; padding: 0 8px 0 12px; border-right: 1px solid #1e1e1e; border-top: 2px solid transparent; color: #9da2aa; font-size: .75rem; white-space: nowrap; cursor: pointer; }
    .ws-tab.is-active { background: #1e1e1e; color: #fff; border-top-color: #8b5cf6; }
    .ws-tab button { display: grid; place-items: center; width: 18px; height: 18px; border: 0; border-radius: 4px; background: transparent; color: inherit; opacity: .6; cursor: pointer; }
    .ws-tab button:hover { opacity: 1; background: #ffffff1a; }
    .ws-tab-err { width: 6px; height: 6px; border-radius: 50%; background: #f87171; }
    .ws-tab-add { padding: 0 12px; border: 0; background: transparent; color: #9da2aa; font-size: 1.1rem; cursor: pointer; }
    .ws-toolbar { display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 8px 0 12px; flex-shrink: 0; background: #1e1e1e; border-bottom: 1px solid #2d2f36; }
    .ws-crumb { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #8b8f97; font-size: .72rem; }
    .ws-save { display: inline-flex; align-items: center; gap: 4px; font-size: .68rem; white-space: nowrap; }
    .ws-save-saved { color: #4ade80; } .ws-save-dirty { color: #fbbf24; } .ws-save-saving { color: #a5b4fc; } .ws-save-error { color: #f87171; }
    .ws-icons-dark button { color: #a1a1aa; }
    .ws-icons-dark button:hover:not(:disabled), .ws-icons-dark button.is-on { background: #ffffff14; color: #fff; }
    .ws-icons-dark .ws-play { color: #4ade80; }
    .ws-monaco { flex: 1; min-height: 0; }
    .ws-image { display: flex; flex-direction: column; height: 100%; color: #cbd5e1; }
    .ws-image-stage { flex: 1; min-height: 0; display: grid; place-items: center; padding: 16px; overflow: auto;
      background-color: #1b1b1f; background-image: linear-gradient(45deg, #26262b 25%, transparent 25%), linear-gradient(-45deg, #26262b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #26262b 75%), linear-gradient(-45deg, transparent 75%, #26262b 75%);
      background-size: 18px 18px; background-position: 0 0, 0 9px, 9px -9px, -9px 0; }
    .ws-image-stage img { max-width: 100%; max-height: 100%; object-fit: contain; box-shadow: 0 6px 24px rgba(0,0,0,.4); }
    .ws-image-info { display: flex; flex-direction: column; gap: 8px; padding: 10px 14px; border-top: 1px solid #2d2f36; font-size: .74rem; }
    .ws-image-info b { color: #fff; }
    .ws-image-use { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .ws-image-use > span { color: #8b8f97; }
    .ws-image-use code { display: inline-flex; align-items: center; gap: 6px; padding: 3px 4px 3px 8px; border-radius: 6px; background: #111827; color: #a5f3fc; font: 11.5px 'JetBrains Mono', Consolas, monospace; }
    .ws-image-use code button { display: grid; place-items: center; width: 20px; height: 20px; border: 0; border-radius: 4px; background: transparent; color: #94a3b8; cursor: pointer; }
    .ws-image-use code button:hover { background: #ffffff14; color: #fff; }
    .ws-monaco > section { padding: 0 !important; }   /* @monaco-editor/react's wrapper is a <section>; the theme pads every section */
    .ws-editor-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; height: 100%; color: #71717a; font-size: .8rem; text-align: center; padding: 20px; }
    .ws-light { color: #94a3b8; }

    /* right */
    .ws-switch { justify-content: flex-start; gap: 4px; padding: 0 6px; }
    .ws-switch button, .ws-btabs button { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: #64748b; font-size: .78rem; font-weight: 600; cursor: pointer; }
    .ws-switch button.is-on { background: #ede9fe; color: #5b21b6; }
    .ws-badge { min-width: 16px; padding: 0 4px; border-radius: 8px; background: #ef4444; color: #fff; font-size: .62rem; line-height: 16px; text-align: center; }
    .ws-browser { flex: 1; display: flex; flex-direction: column; min-height: 0; }
    .ws-urlbar { display: flex; align-items: center; gap: 8px; margin: 8px; padding: 6px 10px; border: 1px solid #e2e8f0; border-radius: 8px; color: #475569; font-size: .74rem; background: #f8fafc; }
    .ws-urlbar span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ws-urlbar .ws-page-title { flex: 0 1 auto; max-width: 45%; padding: 1px 8px; border-radius: 6px; background: #fff; border: 1px solid #e2e8f0; color: #334155; font-weight: 600; }
    .ws-urlbar button { display: grid; place-items: center; border: 0; background: transparent; color: #64748b; cursor: pointer; }
    .ws-frame-wrap { position: relative; flex: 1; display: flex; min-height: 0; }
    .ws-frame { flex: 1; width: 100%; border: 0; background: #fff; }
    /* Android (React Native) preview: the app on a phone */
    .ws-phone-stage { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 10px 12px 12px;
      background: radial-gradient(circle at 50% 0%, #eef2ff, #f1f5f9 60%); overflow: hidden; }
    .ws-phone-bar { align-self: stretch; display: flex; align-items: center; justify-content: space-between; font-size: .74rem; font-weight: 700; color: #475569; }
    .ws-phone-bar > span { display: inline-flex; align-items: center; gap: 6px; }
    .ws-phone-bar > span svg { color: #16a34a; }
    .ws-phone-fit { flex: 1; min-height: 0; align-self: stretch; display: flex; justify-content: center; align-items: flex-start; }
    .ws-phone-sizer { position: relative; flex-shrink: 0; }
    .ws-phone { position: absolute; left: 0; top: 0; transform-origin: 0 0; display: flex; flex-direction: column;
      border: 10px solid #111827; border-radius: 34px; background: #111827; overflow: hidden; box-shadow: 0 18px 40px rgba(15, 23, 42, .28), inset 0 0 0 1px #374151; }
    .ws-phone .ws-frame-wrap { background: #fff; }
    .ws-phone .ws-frame-load small { max-width: 200px; }
    .ws-phone-status { position: relative; display: flex; align-items: center; justify-content: space-between; height: 24px; padding: 0 14px; background: #1f9d5c; color: #fff; font: 600 11px/1 Roboto, system-ui, sans-serif; flex-shrink: 0; }
    .ws-phone-cam { position: absolute; left: 50%; top: 6px; width: 11px; height: 11px; margin-left: -5.5px; border-radius: 50%; background: #0b0f19; box-shadow: inset 0 0 0 2px #1f2937; }
    .ws-phone-icons { display: inline-flex; align-items: center; gap: 4px; }
    .ws-phone-nav { display: flex; align-items: center; justify-content: space-around; height: 38px; background: #000; flex-shrink: 0; }
    .ws-phone-nav button { width: 44px; height: 30px; border: 0; border-radius: 15px; display: grid; place-items: center; background: none; color: #e5e7eb; cursor: pointer; }
    .ws-phone-nav button:hover:not(:disabled) { background: rgba(255, 255, 255, .1); }
    .ws-phone-nav button:disabled { cursor: default; opacity: .6; }
    .ws-phone-home { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; }
    .ws-phone-recent { width: 12px; height: 12px; border-radius: 2px; border: 2px solid currentColor; }
    .ws-frame-load { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
      background: #fff; text-align: center; padding: 20px; animation: ws-fade-in .15s ease-out; }
    .ws-frame-load strong { margin-top: 10px; font-size: .9rem; font-weight: 700; color: #1e293b; }
    .ws-frame-load small { font-size: .76rem; color: #64748b; max-width: 280px; line-height: 1.45; }
    .ws-frame-spin { width: 38px; height: 38px; border-radius: 50%; border: 3px solid #ede9fe; border-top-color: #7c3aed; animation: ws-frame-rot .8s linear infinite; }
    @keyframes ws-frame-rot { to { transform: rotate(360deg); } }
    @keyframes ws-fade-in { from { opacity: 0; } to { opacity: 1; } }
    .ws-bx-tabs { flex-shrink: 0; display: flex; align-items: flex-end; gap: 4px; height: 38px; padding: 0 10px; background: #e7eaf0; border-radius: 12px 12px 0 0; }
    .ws-bx-dots { margin-right: 8px; }
    .ws-bx-dots { display: flex; gap: 6px; align-self: center; }
    .ws-bx-dots i { width: 11px; height: 11px; border-radius: 50%; background: #ff5f57; box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); }
    .ws-bx-dots i:nth-child(2) { background: #febc2e; } .ws-bx-dots i:nth-child(3) { background: #28c840; }
    .ws-bx-tab { position: relative; display: flex; align-items: center; gap: 7px; min-width: 0; max-width: 230px; height: 30px; padding: 0 14px; border: 0; border-radius: 10px 10px 0 0; background: transparent; color: #64748b; font-size: .74rem; font-weight: 600; cursor: pointer; }
    .ws-bx-tab:hover { background: rgba(255,255,255,.55); color: #334155; }
    .ws-bx-tab.is-on { background: #fff; color: #1e293b; }
    .ws-bx-tab-con { flex-shrink: 0; }
    .ws-bx-tab-con svg { color: #64748b !important; }
    .ws-bx-tab .ws-badge { margin-left: 2px; }
    .ws-bx-tab span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ws-bx-tab svg { color: #6d28d9; flex-shrink: 0; }
    .ws-bx-bar { flex-shrink: 0; display: flex; align-items: center; gap: 4px; padding: 4px 8px; background: #fff; border-bottom: 1px solid #e5e7eb; }
    .ws-bx-nav { display: inline-flex; gap: 2px; color: #cbd5e1; }
    .ws-bx-btn { width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 7px; background: transparent; color: #475569; cursor: pointer; }
    .ws-bx-btn:hover { background: #f1f5f9; color: #6d28d9; }
    .ws-bx-url { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 12px; border-radius: 999px; background: #f1f3f6; font-size: .76rem; color: #64748b; }
    .ws-bx-lock { color: #16a34a; flex-shrink: 0; }
    .ws-bx-host { color: #1e293b; font-weight: 500; }
    .ws-bx-path { color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ws-app { flex: 1; display: flex; flex-direction: column; min-height: 0; padding: 8px; gap: 6px; }
    .ws-app-h { display: flex; align-items: center; justify-content: space-between; font-size: .72rem; font-weight: 700; color: #475569; }
    .ws-app-h small { font-weight: 500; color: #94a3b8; }
    .ws-sql-note { display: flex; gap: 9px; align-items: flex-start; margin-bottom: 10px; padding: 10px 12px; border-radius: 10px; background: #f0fdfa; border: 1px solid #99f6e4; color: #115e59; font-size: .8rem; line-height: 1.5; }
  .ws-sql-note svg { flex-shrink: 0; margin-top: 2px; }
  .ws-sql-note code { padding: 0 4px; border-radius: 4px; background: #ccfbf1; color: #0f766e; font-size: .76rem; }
  .ws-stdin { height: 90px; flex-shrink: 0; resize: vertical; padding: 8px 10px; border: 1px solid #e2e8f0; border-radius: 8px; font: 12px/1.5 'JetBrains Mono', Consolas, monospace; color: #1e293b; background: #f8fafc; outline-color: #c4b5fd; }
    .ws-stdout { flex: 1; min-height: 0; margin: 0; overflow: auto; padding: 10px 12px; border-radius: 8px; background: #0f172a; color: #e2e8f0; font: 12px/1.55 'JetBrains Mono', Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
    .ws-console { flex: 1; overflow: auto; font: 12px/1.5 'JetBrains Mono', Consolas, monospace; }
    .ws-console-bar { position: sticky; top: 0; display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: #fff; border-bottom: 1px solid #f1f5f9; }
    .ws-console-bar button { border: 0; background: transparent; color: #94a3b8; cursor: pointer; }
    .ws-cl { padding: 4px 10px; border-bottom: 1px solid #f8fafc; color: #334155; white-space: pre-wrap; overflow-wrap: anywhere; }
    .ws-cl-error { color: #b91c1c; background: #fef2f2; } .ws-cl-warn { color: #92400e; background: #fffbeb; } .ws-cl-info { color: #1d4ed8; }

    /* bottom */
    .ws-btabs { justify-content: flex-start; gap: 2px; padding: 0 6px; }
    .ws-btabs button.is-on { color: #0f172a; background: #f1f5f9; }
    .ws-btabs .ws-clear { margin-left: auto; padding: 0 8px; }
    .ws-term-body { flex: 1; min-height: 0; overflow: auto; margin: 0; padding: 10px 12px; background: #0b1220; color: #cbd5e1; font: 12px/1.55 'JetBrains Mono', Consolas, monospace; }
    .ws-prompt { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
    .ws-prompt span { color: #4ade80; font-weight: 700; }
    .ws-prompt input { flex: 1; min-width: 0; padding: 2px 0; border: 0; outline: 0; background: transparent !important; color: #e2e8f0 !important; font: inherit; box-shadow: none; caret-color: #4ade80; }
    .ws-prompt input::placeholder { color: #475569; }
    .ws-pre { white-space: pre-wrap; overflow-wrap: anywhere; }
    .ws-tl { white-space: pre-wrap; overflow-wrap: anywhere; display: flex; gap: 6px; align-items: center; }
    .ws-tl-cmd { color: #93c5fd; margin-top: 6px; } .ws-tl-cmd:first-child { margin-top: 0; }
    .ws-tl-out { color: #e2e8f0; display: block; } .ws-tl-err { color: #fca5a5; display: block; } .ws-tl-ok { color: #4ade80; } .ws-tl-info { color: #94a3b8; }
    .ws-problems, .ws-history { background: #fff; color: #334155; font-family: inherit; }
    .ws-problem { display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 8px; border: 0; border-radius: 6px; background: transparent; text-align: left; font-size: .76rem; cursor: pointer; }
    .ws-problem:hover { background: #f8fafc; }
    .ws-pmsg { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ws-ploc { color: #94a3b8; font-size: .7rem; white-space: nowrap; }
    .ws-perr { color: #dc2626; flex-shrink: 0; } .ws-pwarn { color: #d97706; flex-shrink: 0; } .ws-hok { color: #16a34a; flex-shrink: 0; }
    .ws-hist { display: flex; align-items: center; gap: 10px; padding: 6px 4px; border-bottom: 1px solid #f1f5f9; font-size: .76rem; }
    .ws-hkind { font-weight: 700; width: 38px; } .ws-hstatus { flex: 1; } .ws-hat { display: inline-flex; align-items: center; gap: 4px; }
    .ws-actions { overflow: auto; }
    .ws-qa { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 12px 4px; }
    .ws-qa-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 34px; padding: 0 14px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fff; color: #334155; font-size: .78rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
    .ws-qa-btn:disabled { opacity: .5; cursor: not-allowed; }
    .ws-qa-run { color: #fff; background: #16a34a; border-color: #16a34a; } .ws-qa-run:hover:not(:disabled) { background: #15803d; }
    .ws-qa-build { color: #4338ca; background: #eef2ff; border-color: #c7d2fe; }
    .ws-qa-attach { color: #6d28d9; background: #f5f3ff; border-color: #ddd6fe; }
    .ws-qa-danger { color: #fff; background: #dc2626; border-color: #dc2626; }
    .ws-qa-note { display: flex; align-items: center; gap: 5px; padding: 0 12px; color: #dc2626; font-size: .7rem; }
    .ws-sub-h { padding: 8px 12px 6px; font-size: .78rem; font-weight: 700; }
    .ws-tpls { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px; padding: 0 12px 12px; }
    .ws-tpl { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 7px 2px; min-width: 0; white-space: nowrap; border: 1px solid #e2e8f0; border-radius: 10px; background: #fff; font-size: .72rem; font-weight: 600; color: #334155; cursor: pointer; }
    .ws-tpl:hover:not(:disabled) { border-color: #c4b5fd; }
    .ws-tpl.is-on { border-color: #8b5cf6; background: #f5f3ff; box-shadow: 0 0 0 1px #8b5cf6 inset; }
    .ws-tpl:disabled { opacity: .55; cursor: not-allowed; }
    .ws-tpl { position: relative; }
    .ws-tpl.is-locked { opacity: .4; background: #f8fafc; filter: grayscale(.6); }
    .ws-tpl-lock { position: absolute; top: 5px; right: 5px; color: #94a3b8; }
    .ws-lang-lock { display: flex; align-items: flex-start; gap: 7px; margin: 0 12px 8px; padding: 7px 10px; border-radius: 8px; background: #f5f3ff; border: 1px solid #ede9fe; color: #5b21b6; font-size: .74rem; line-height: 1.45; }
    .ws-lang-lock svg { flex-shrink: 0; margin-top: 2px; }
    .ws-tpl-ico { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 8px; background: #f8fafc; }

    .ws-notice { position: absolute; top: 6px; right: 0; z-index: 5; display: flex; align-items: center; gap: 7px; padding: 8px 12px; border-radius: 9px; font-size: .78rem; font-weight: 600; box-shadow: 0 6px 18px rgba(15,23,42,.12); }
    .ws-notice.is-ok { color: #15803d; background: #f0fdf4; border: 1px solid #bbf7d0; }
    .ws-notice.is-err { color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; }
    .ws-review { border-color: #ddd6fe !important; background: #f5f3ff !important; color: #5b21b6 !important; }
    .ws-readonly { display: flex; align-items: center; gap: 7px; padding: 8px 12px; border: 1px solid #bfdbfe; border-radius: 9px; background: #eff6ff; color: #1d4ed8; font-size: .78rem; font-weight: 600; }
    .ws-spin { width: 16px; height: 16px; border: 2px solid #ddd6fe; border-top-color: #7c3aed; border-radius: 50%; animation: ws-spin .8s linear infinite; display: inline-block; flex-shrink: 0; }
    .ws-spin-sm { width: 12px; height: 12px; }
    .ws-spin-w { border-color: #ffffff66; border-top-color: #fff; }
    @keyframes ws-spin { to { transform: rotate(360deg); } }
    .ws-modal { position: fixed; inset: 0; z-index: 2100; display: grid; place-items: center; padding: 16px; background: rgba(15,23,42,.5); }
    .ws-modal-box { width: min(640px, 100%); padding: 22px 24px; border-radius: 14px; background: #fff; box-shadow: 0 24px 60px rgba(0,0,0,.25); }
    .ws-modal-h { font-size: 1.05rem; font-weight: 800; margin-bottom: 6px; }
    .ws-modal-box .ws-muted { font-size: .82rem; color: #64748b; }
    .ws-modal-act { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
    .ws-pick { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; margin-top: 14px; }
    .ws-pick-card { position: relative; display: flex; flex-direction: column; gap: 3px; padding: 14px; border: 1px solid #e2e8f0; border-radius: 12px; background: #fff; text-align: left; cursor: pointer; }
    .ws-pick-card b { font-size: .9rem; color: #0f172a; } .ws-pick-card span { font-size: .74rem; color: #64748b; }
    .ws-pick-card:hover { border-color: #a78bfa; background: #faf5ff; }
    .ws-pick-card.is-rec { border-color: #8b5cf6; box-shadow: 0 0 0 1px #8b5cf6 inset; }
    .ws-pick-card .ws-rec { position: absolute; top: -9px; right: 10px; padding: 1px 8px; border-radius: 999px; background: #7c3aed; color: #fff; font-size: .62rem; font-weight: 700; }

    @media (max-width: 1200px) {
      .ws-top { grid-template-columns: 210px minmax(0, 1fr); grid-template-rows: minmax(380px, 58vh) 320px; height: auto; }
      .ws-right { grid-column: 1 / -1; }
      .ws-top.is-tree-off { grid-template-columns: 46px minmax(0, 1fr); }
      .ws-bottom { grid-template-columns: minmax(0, 1fr) minmax(280px, 1fr); height: auto; grid-auto-rows: 290px; }
    }
    @media (max-width: 720px) {
      .ws-top { grid-template-columns: 1fr; grid-template-rows: 220px 60vh 320px; }
      .ws-top.is-tree-off { grid-template-columns: 1fr; grid-template-rows: 46px 60vh 320px; }
      .ws-rail { flex-direction: row; padding: 0 8px; } .ws-rail-label { writing-mode: horizontal-tb; transform: none; margin: 0 0 0 4px; }
      .ws-bottom { grid-template-columns: 1fr; }
    }
  `}</style>
)

export default MiniProjectWorkspace
