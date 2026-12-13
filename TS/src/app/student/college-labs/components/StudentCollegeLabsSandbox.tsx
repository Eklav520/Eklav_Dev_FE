import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import Editor from '@monaco-editor/react'
import {
  AlertCircle, CheckCircle2, Code2, Download, FileCode2, FolderOpen, Play, Plus, Terminal,
  Trash2, Upload,
} from 'lucide-react'
import { useAuthContext } from '@/context/useAuthContext'
import { getEditorLanguage, isValidPath, MAX_FILE_BYTES, MAX_PROJECT_BYTES, MAX_PROJECT_FILES, type ProjectFile } from './workspaceShared'

type Runtime = 'javascript' | 'python' | 'java' | 'c' | 'cpp' | 'go' | 'rust' | 'typescript' | 'php' | 'ruby'
type RunResult = {
  success: boolean
  stdout: string
  stderr: string
  compileOutput: string
  status: string
  time?: string
  memory?: number
}
type SavedWorkspace = {
  version: 1
  projectName: string
  runtime: Runtime
  entryFile: string
  stdin: string
  files: ProjectFile[]
}

const RUNTIMES: { id: Runtime; label: string; entry: string; starter: string }[] = [
  { id: 'javascript', label: 'Node.js', entry: 'main.js', starter: "const { greet } = require('./greet');\n\nconst name = require('fs').readFileSync(0, 'utf8').trim() || 'Sandbox';\nconsole.log(greet(name));\n" },
  { id: 'python', label: 'Python 3', entry: 'main.py', starter: "from greet import greet\n\nname = input().strip() or 'Sandbox'\nprint(greet(name))\n" },
  { id: 'java', label: 'Java', entry: 'Main.java', starter: 'import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner input = new Scanner(System.in);\n        String name = input.hasNextLine() ? input.nextLine() : "Sandbox";\n        System.out.println("Hello, " + name + "!");\n    }\n}\n' },
  { id: 'c', label: 'C', entry: 'main.c', starter: '#include <stdio.h>\n\nint main(void) {\n    char name[128] = "Sandbox";\n    if (scanf("%127s", name) != 1) {\n        snprintf(name, sizeof(name), "Sandbox");\n    }\n    printf("Hello, %s!\\n", name);\n    return 0;\n}\n' },
  { id: 'cpp', label: 'C++', entry: 'main.cpp', starter: '#include <iostream>\n#include <string>\n\nint main() {\n    std::string name;\n    std::getline(std::cin, name);\n    if (name.empty()) name = "Sandbox";\n    std::cout << "Hello, " << name << "!\\n";\n    return 0;\n}\n' },
  { id: 'go', label: 'Go', entry: 'main.go', starter: 'package main\n\nimport (\n    "bufio"\n    "fmt"\n    "os"\n    "strings"\n)\n\nfunc main() {\n    name, _ := bufio.NewReader(os.Stdin).ReadString(10)\n    name = strings.TrimSpace(name)\n    if name == "" { name = "Sandbox" }\n    fmt.Printf("Hello, %s!\\n", name)\n}\n' },
  { id: 'rust', label: 'Rust', entry: 'main.rs', starter: 'use std::io;\n\nfn main() {\n    let mut name = String::new();\n    io::stdin().read_line(&mut name).expect("Could not read input");\n    let name = name.trim();\n    let name = if name.is_empty() { "Sandbox" } else { name };\n    println!("Hello, {}!", name);\n}\n' },
  { id: 'typescript', label: 'TypeScript', entry: 'main.ts', starter: "const name = 'Sandbox';\nconsole.log(`Hello, ${name}!`);\n" },
  { id: 'php', label: 'PHP', entry: 'main.php', starter: "<?php\n$name = trim(fgets(STDIN) ?: '') ?: 'Sandbox';\necho \"Hello, {$name}!\\n\";\n" },
  { id: 'ruby', label: 'Ruby', entry: 'main.rb', starter: "name = (STDIN.gets || '').strip\nname = 'Sandbox' if name.empty?\nputs \"Hello, #{name}!\"\n" },
]

const DEFAULT_FILES: ProjectFile[] = [
  { path: 'main.js', content: RUNTIMES[0].starter },
  { path: 'greet.js', content: "function greet(name) {\n  return `Hello, ${name}!`;\n}\n\nmodule.exports = { greet };\n" },
  { path: 'README.md', content: '# College Labs Sandbox\n\nEdit the files and run the project in the isolated Judge0 environment.\n' },
]
function isRuntime(value: unknown): value is Runtime {
  return RUNTIMES.some(runtime => runtime.id === value)
}

function StudentCollegeLabsSandbox() {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const identity = user?.id || user?.userId || user?.email
  const storageKey = identity ? `college-labs-sandbox:v1:${identity}` : ''
  const [projectName, setProjectName] = useState('College Labs Project')
  const [runtime, setRuntime] = useState<Runtime>('javascript')
  const [entryFile, setEntryFile] = useState('main.js')
  const [files, setFiles] = useState<ProjectFile[]>(DEFAULT_FILES)
  const [activeFile, setActiveFile] = useState('main.js')
  const [openFiles, setOpenFiles] = useState<string[]>(['main.js'])
  const [stdin, setStdin] = useState('Copilot')
  const [result, setResult] = useState<RunResult | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [hydratedKey, setHydratedKey] = useState('')
  const uploadRef = useRef<HTMLInputElement | null>(null)

  const currentFile = useMemo(() => files.find(file => file.path === activeFile), [files, activeFile])
  const sourceFiles = useMemo(
    () => files.filter(file => file.path !== 'README.md' && !file.path.endsWith('.json')),
    [files],
  )

  useEffect(() => {
    if (!storageKey) return
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const workspace = JSON.parse(saved) as Partial<SavedWorkspace>
        const validFiles = Array.isArray(workspace.files)
          ? workspace.files.filter(file => file && isValidPath(file.path) && typeof file.content === 'string')
          : []
        if (validFiles.length) {
          setFiles(validFiles)
          setActiveFile(validFiles[0].path)
          setOpenFiles([validFiles[0].path])
        } else {
          setFiles(DEFAULT_FILES)
          setActiveFile(DEFAULT_FILES[0].path)
          setOpenFiles([DEFAULT_FILES[0].path])
        }
        if (typeof workspace.projectName === 'string') setProjectName(workspace.projectName)
        if (isRuntime(workspace.runtime)) setRuntime(workspace.runtime)
        if (typeof workspace.entryFile === 'string') setEntryFile(workspace.entryFile)
        if (typeof workspace.stdin === 'string') setStdin(workspace.stdin)
      } else {
        setFiles(DEFAULT_FILES)
        setActiveFile(DEFAULT_FILES[0].path)
        setOpenFiles([DEFAULT_FILES[0].path])
        setProjectName('College Labs Project')
        setRuntime('javascript')
        setEntryFile('main.js')
        setStdin('Copilot')
      }
      setSaveError('')
    } catch {
      setSaveError('Could not load the saved workspace from this browser.')
    }
    setHydratedKey(storageKey)
  }, [storageKey])

  useEffect(() => {
    if (!storageKey || hydratedKey !== storageKey) return
    const workspace: SavedWorkspace = { version: 1, projectName, runtime, entryFile, stdin, files }
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(workspace))
        setSaveError('')
      } catch {
        setSaveError('Could not save this project locally. Export a copy to avoid losing work.')
      }
    }, 350)
    return () => window.clearTimeout(timeout)
  }, [storageKey, hydratedKey, projectName, runtime, entryFile, stdin, files])

  const updateFile = (filePath: string, content: string) => {
    setFiles(current => current.map(file => file.path === filePath ? { ...file, content } : file))
    setResult(null)
  }

  const openFile = (filePath: string) => {
    setActiveFile(filePath)
    setOpenFiles(current => current.includes(filePath) ? current : [...current, filePath])
  }

  const addFile = () => {
    const filePath = window.prompt('New file path (for example: src/helper.js)')
    if (filePath === null) return
    const trimmedPath = filePath.trim()
    if (!isValidPath(trimmedPath)) {
      setUploadError('Use a relative text-file path without special characters or parent folders.')
      return
    }
    if (files.some(file => file.path === trimmedPath)) {
      setUploadError('A file with that path already exists.')
      return
    }
    setFiles(current => [...current, { path: trimmedPath, content: '' }])
    setUploadError('')
    openFile(trimmedPath)
  }

  const importFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const selected = Array.from(input.files || [])
    if (!selected.length) return
    try {
      const imported: ProjectFile[] = []
      for (const file of selected) {
        if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} exceeds the 512 KB per-file limit.`)
        const path = file.name
        if (!isValidPath(path)) throw new Error(`${file.name} is not a supported project file name.`)
        imported.push({ path, content: await file.text() })
      }
      const merged = new Map(files.map(file => [file.path, file]))
      imported.forEach(file => merged.set(file.path, file))
      const nextFiles = [...merged.values()]
      const totalBytes = nextFiles.reduce((sum, file) => sum + new Blob([file.content]).size, 0)
      if (nextFiles.length > MAX_PROJECT_FILES) throw new Error(`A project can contain at most ${MAX_PROJECT_FILES} files.`)
      if (totalBytes > MAX_PROJECT_BYTES) throw new Error('The project exceeds the 2 MB total source limit.')
      setFiles(nextFiles)
      setUploadError('')
      if (imported[0]) openFile(imported[0].path)
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not import the selected files.')
    } finally {
      input.value = ''
    }
  }

  const changeRuntime = (nextRuntime: Runtime) => {
    setRuntime(nextRuntime)
    const template = RUNTIMES.find(item => item.id === nextRuntime)
    if (!template) return
    setFiles(current => current.some(file => file.path === template.entry)
      ? current
      : [...current, { path: template.entry, content: template.starter }])
    setEntryFile(template.entry)
    openFile(template.entry)
    setResult(null)
  }

  const removeFile = (filePath: string) => {
    if (files.length === 1) {
      setUploadError('Keep at least one file in the project.')
      return
    }
    const nextFiles = files.filter(file => file.path !== filePath)
    setFiles(nextFiles)
    setOpenFiles(current => current.filter(path => path !== filePath))
    if (activeFile === filePath) setActiveFile(nextFiles[0].path)
    if (entryFile === filePath) setEntryFile(nextFiles[0].path)
    setUploadError('')
    setResult(null)
  }

  const exportProject = () => {
    const report: SavedWorkspace = { version: 1, projectName, runtime, entryFile, stdin, files }
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${projectName.trim().replace(/[^A-Za-z0-9_-]+/g, '-') || 'college-labs-project'}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const runProject = async () => {
    if (isRunning) return
    setIsRunning(true)
    setResult(null)
    try {
      const response = await fetch(`${baseURL}/api/judge/run-project`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files, runtime, entryFile, stdin }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || data.error || `Project run failed (${response.status}).`)
      setResult({
        success: !!data.success,
        stdout: String(data.stdout || ''),
        stderr: String(data.stderr || ''),
        compileOutput: String(data.compileOutput || ''),
        status: String(data.status || 'Completed'),
        time: data.time ? String(data.time) : undefined,
        memory: typeof data.memory === 'number' ? data.memory : undefined,
      })
    } catch (error) {
      setResult({
        success: false,
        stdout: '',
        stderr: error instanceof Error ? error.message : 'Could not run the project.',
        compileOutput: '',
        status: 'Runner error',
      })
    } finally {
      setIsRunning(false)
    }
  }

  const totalBytes = files.reduce((sum, file) => sum + new Blob([file.content]).size, 0)

  return (
    <div className="cl-sandbox">
      <div className="cl-sandbox-heading">
        <div>
          <div className="cl-sandbox-eyebrow"><Code2 size={14} /> ISOLATED PROJECT WORKSPACE</div>
          <input
            className="cl-sandbox-project-name"
            aria-label="Project name"
            value={projectName}
            maxLength={70}
            onChange={event => setProjectName(event.target.value)}
          />
          <div className="cl-sandbox-caption">Edit a multi-file program, provide standard input, and run it inside Judge0.</div>
        </div>
        <div className="cl-sandbox-actions">
          <span className="cl-sandbox-saved">{saveError ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}{saveError || 'Saved in this browser'}</span>
          <button type="button" className="cl-sandbox-button cl-sandbox-secondary" onClick={() => uploadRef.current?.click()}>
            <Upload size={15} /> Upload files
          </button>
          <input ref={uploadRef} type="file" multiple hidden onChange={importFiles} />
          <button type="button" className="cl-sandbox-button cl-sandbox-secondary" onClick={exportProject}>
            <Download size={15} /> Project report
          </button>
          <button type="button" className="cl-sandbox-button cl-sandbox-run" onClick={runProject} disabled={isRunning || !currentFile}>
            <Play size={15} fill="currentColor" /> {isRunning ? 'Running…' : 'Run Project'}
          </button>
        </div>
      </div>

      <div className="cl-sandbox-toolbar">
        <label>
          Runtime
          <select value={runtime} onChange={event => changeRuntime(event.target.value as Runtime)}>
            {RUNTIMES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label>
          Entry file
          <select value={entryFile} onChange={event => setEntryFile(event.target.value)}>
            {sourceFiles.map(file => <option key={file.path} value={file.path}>{file.path}</option>)}
          </select>
        </label>
        <span className="cl-sandbox-project-meta">{files.length} files · {(totalBytes / 1024).toFixed(1)} KB · no external packages or network</span>
      </div>

      {uploadError && <div className="cl-sandbox-error"><AlertCircle size={14} />{uploadError}</div>}

      <div className="cl-sandbox-workspace">
        <aside className="cl-sandbox-files">
          <div className="cl-sandbox-panel-title"><span><FolderOpen size={15} /> Project files</span><button type="button" onClick={addFile} title="Add a file" aria-label="Add a file"><Plus size={16} /></button></div>
          <div className="cl-sandbox-file-list">
            {files.map(file => (
              <div className={`cl-sandbox-file ${activeFile === file.path ? 'is-active' : ''}`} key={file.path}>
                <button type="button" onClick={() => openFile(file.path)} title={file.path}>
                  <FileCode2 size={14} /> <span>{file.path}</span>
                </button>
                {files.length > 1 && <button type="button" className="cl-sandbox-remove" title={`Remove ${file.path}`} aria-label={`Remove ${file.path}`} onClick={() => removeFile(file.path)}><Trash2 size={13} /></button>}
              </div>
            ))}
          </div>
          <div className="cl-sandbox-file-footer">Text files only · up to 2 MB</div>
        </aside>

        <div className="cl-sandbox-editor">
          <div className="cl-sandbox-editor-tabs">
            {openFiles.map(path => (
              <button type="button" key={path} className={path === activeFile ? 'is-active' : ''} onClick={() => setActiveFile(path)}>
                <FileCode2 size={13} />{path}
              </button>
            ))}
          </div>
          <div className="cl-sandbox-monaco">
            {currentFile ? (
              <Editor
                height="100%"
                language={getEditorLanguage(currentFile.path)}
                value={currentFile.content}
                onChange={value => updateFile(currentFile.path, value || '')}
                theme="vs-dark"
                options={{
                  automaticLayout: true,
                  fontSize: 13,
                  lineNumbers: 'on',
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  tabSize: 4,
                  wordWrap: 'on',
                }}
              />
            ) : <div className="cl-sandbox-empty">Choose or add a project file to start editing.</div>}
          </div>
        </div>

        <div className="cl-sandbox-output">
          <div className="cl-sandbox-panel-title">
            <span><Terminal size={15} /> Run output</span>
            {result && <span className={`cl-sandbox-status ${result.success ? 'is-ok' : 'is-error'}`}>{result.status}</span>}
          </div>
          {isRunning ? (
            <div className="cl-sandbox-empty"><span className="cl-sandbox-spinner" /> Running your project…</div>
          ) : result ? (
            <div className="cl-sandbox-output-content">
              <div className={`cl-sandbox-verdict ${result.success ? 'is-ok' : 'is-error'}`}>
                {result.success ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                {result.success ? 'Run completed' : 'Run failed'}
                {result.time && <small>{result.time}s</small>}
                {result.memory != null && <small>{result.memory} KB</small>}
              </div>
              {result.stdout && <pre className="cl-sandbox-code-output">{result.stdout}</pre>}
              {result.compileOutput && <><div className="cl-sandbox-output-label">Build output</div><pre className="cl-sandbox-code-output is-error">{result.compileOutput}</pre></>}
              {result.stderr && <><div className="cl-sandbox-output-label">Errors</div><pre className="cl-sandbox-code-output is-error">{result.stderr}</pre></>}
              {!result.stdout && !result.stderr && !result.compileOutput && <div className="cl-sandbox-empty">The process completed without output.</div>}
            </div>
          ) : (
            <div className="cl-sandbox-empty"><Terminal size={20} />Run your project to see its terminal output here.</div>
          )}
        </div>

        <div className="cl-sandbox-terminal">
          <div className="cl-sandbox-panel-title"><span><Terminal size={15} /> Standard input</span><span className="cl-sandbox-input-hint">Sent to the program when it runs</span></div>
          <textarea
            value={stdin}
            onChange={event => setStdin(event.target.value)}
            aria-label="Program standard input"
            placeholder="Type input for your program here…"
            spellCheck={false}
          />
          <div className="cl-sandbox-terminal-footer">
            <span>Project files are sent to Judge0 and executed in its isolated environment.</span>
            <button type="button" className="cl-sandbox-button cl-sandbox-run" onClick={runProject} disabled={isRunning || !currentFile}>
              <Play size={14} fill="currentColor" /> {isRunning ? 'Running…' : 'Run Project'}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .cl-sandbox { padding: 18px; background: #f8fafc; border: 1px solid #e2e8f0; border-top: 0; border-radius: 0 0 14px 14px; color: #0f172a; }
        .cl-sandbox-heading { display: flex; justify-content: space-between; align-items: center; gap: 18px; flex-wrap: wrap; margin-bottom: 16px; }
        .cl-sandbox-eyebrow { display: flex; align-items: center; gap: 6px; color: #6c63ff; font-size: .68rem; font-weight: 800; letter-spacing: .07em; }
        .cl-sandbox-project-name { display: block; width: min(440px, 75vw); padding: 0; margin: 4px 0 2px; border: 0; outline: 0; background: transparent; color: #0f172a; font-size: 1.3rem; font-weight: 800; }
        .cl-sandbox-caption { color: #64748b; font-size: .8rem; }
        .cl-sandbox-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
        .cl-sandbox-saved { display: inline-flex; align-items: center; gap: 5px; margin-right: 4px; color: ${saveError ? '#dc2626' : '#15803d'}; font-size: .7rem; font-weight: 600; }
        .cl-sandbox-button { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 34px; padding: 0 12px; border: 1px solid transparent; border-radius: 8px; font-size: .76rem; font-weight: 700; cursor: pointer; transition: .15s ease; }
        .cl-sandbox-secondary { color: #334155; background: #fff; border-color: #dbe2ea; }
        .cl-sandbox-secondary:hover { color: #4f46e5; border-color: #a5b4fc; background: #f8faff; }
        .cl-sandbox-run { color: #fff; background: #16a34a; box-shadow: 0 2px 6px #16a34a33; }
        .cl-sandbox-run:hover:not(:disabled) { background: #15803d; }
        .cl-sandbox-button:disabled { opacity: .6; cursor: not-allowed; }
        .cl-sandbox-toolbar { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; padding: 11px 12px; margin-bottom: 12px; border: 1px solid #e2e8f0; border-radius: 9px; background: #fff; }
        .cl-sandbox-toolbar label { display: flex; align-items: center; gap: 8px; color: #64748b; font-size: .68rem; font-weight: 700; }
        .cl-sandbox-toolbar select { min-width: 128px; height: 30px; padding: 0 24px 0 9px; border: 1px solid #dbe2ea; border-radius: 6px; color: #1e293b; background: #fff; font-size: .75rem; outline-color: #a5b4fc; }
        .cl-sandbox-project-meta { margin-left: auto; color: #94a3b8; font-size: .68rem; }
        .cl-sandbox-error { display: flex; align-items: center; gap: 7px; padding: 8px 10px; margin-bottom: 10px; border: 1px solid #fecaca; border-radius: 8px; color: #b91c1c; background: #fef2f2; font-size: .76rem; }
        .cl-sandbox-workspace { display: grid; grid-template-columns: minmax(170px, 220px) minmax(0, 1.2fr) minmax(245px, .9fr); grid-template-rows: minmax(350px, 52vh) 190px; gap: 8px; }
        .cl-sandbox-files, .cl-sandbox-editor, .cl-sandbox-output, .cl-sandbox-terminal { padding: 0; min-width: 0; min-height: 0; overflow: hidden; border: 1px solid #dce2ea; border-radius: 9px; background: #fff; }
        .cl-sandbox-files { display: flex; flex-direction: column; }
        .cl-sandbox-panel-title { min-height: 37px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 11px; border-bottom: 1px solid #e5e9ef; color: #334155; font-size: .73rem; font-weight: 700; }
        .cl-sandbox-panel-title > span:first-child { display: inline-flex; align-items: center; gap: 7px; }
        .cl-sandbox-panel-title svg { color: #6c63ff; }
        .cl-sandbox-panel-title button { display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 25px; padding: 0; border: 0; border-radius: 5px; color: #64748b; background: transparent; cursor: pointer; }
        .cl-sandbox-panel-title button:hover { color: #4f46e5; background: #eef2ff; }
        .cl-sandbox-file-list { flex: 1; overflow: auto; padding: 7px; }
        .cl-sandbox-file { display: flex; align-items: center; min-width: 0; margin-bottom: 3px; border-radius: 6px; }
        .cl-sandbox-file.is-active { color: #4f46e5; background: #eef2ff; }
        .cl-sandbox-file > button:first-child { display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1; padding: 8px 7px; border: 0; color: inherit; background: transparent; text-align: left; font-size: .73rem; cursor: pointer; }
        .cl-sandbox-file > button:first-child svg { flex: 0 0 auto; color: #6366f1; }
        .cl-sandbox-file > button:first-child span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .cl-sandbox-remove { display: inline-flex; align-items: center; padding: 5px; margin-right: 3px; border: 0; color: #94a3b8; background: transparent; cursor: pointer; }
        .cl-sandbox-remove:hover { color: #dc2626; }
        .cl-sandbox-file-footer { padding: 9px; border-top: 1px solid #edf0f4; color: #94a3b8; font-size: .65rem; }
        .cl-sandbox-editor { display: flex; flex-direction: column; background: #1e1e1e; border-color: #30343b; }
        .cl-sandbox-editor-tabs { display: flex; gap: 2px; flex-shrink: 0; height: 37px; overflow-x: auto; border-bottom: 1px solid #30343b; background: #252526; }
        .cl-sandbox-editor-tabs button { display: inline-flex; align-items: center; gap: 6px; max-width: 180px; padding: 0 11px; border: 0; border-bottom: 2px solid transparent; color: #9da2aa; background: transparent; white-space: nowrap; font-size: .7rem; cursor: pointer; }
        .cl-sandbox-editor-tabs button.is-active { border-bottom-color: #6c63ff; color: #f8fafc; background: #1e1e1e; }
        .cl-sandbox-monaco { flex: 1; min-height: 0; }
        .cl-sandbox-monaco > section { padding: 0 !important; }
        .cl-sandbox-output { display: flex; flex-direction: column; }
        .cl-sandbox-status { padding: 3px 7px; border-radius: 999px; font-size: .62rem; }
        .cl-sandbox-status.is-ok { color: #15803d; background: #dcfce7; }
        .cl-sandbox-status.is-error { color: #b91c1c; background: #fee2e2; }
        .cl-sandbox-output-content { min-height: 0; overflow: auto; padding: 10px; }
        .cl-sandbox-verdict { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; font-size: .73rem; font-weight: 700; }
        .cl-sandbox-verdict.is-ok { color: #15803d; }
        .cl-sandbox-verdict.is-error { color: #b91c1c; }
        .cl-sandbox-verdict small { margin-left: auto; color: #94a3b8; font-size: .64rem; font-weight: 500; }
        .cl-sandbox-output-label { margin: 9px 0 5px; color: #64748b; font-size: .67rem; font-weight: 700; }
        .cl-sandbox-code-output { margin: 0 0 8px; padding: 9px; border-radius: 6px; color: #d1fae5; background: #111827; font: 11px/1.5 'JetBrains Mono',Consolas,monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
        .cl-sandbox-code-output.is-error { color: #fecaca; background: #2a1717; }
        .cl-sandbox-empty { display: flex; align-items: center; justify-content: center; gap: 9px; height: 100%; padding: 16px; color: #94a3b8; text-align: center; font-size: .74rem; }
        .cl-sandbox-spinner { width: 15px; height: 15px; border: 2px solid #c7d2fe; border-top-color: #6c63ff; border-radius: 50%; animation: cl-sandbox-spin .8s linear infinite; }
        @keyframes cl-sandbox-spin { to { transform: rotate(360deg); } }
        .cl-sandbox-terminal { grid-column: 1 / -1; display: flex; flex-direction: column; }
        .cl-sandbox-input-hint { color: #94a3b8; font-size: .63rem; font-weight: 500; }
        .cl-sandbox-terminal textarea { flex: 1; min-height: 0; width: 100%; padding: 10px 12px; resize: none; border: 0; outline: 0; color: #334155; background: #fff; font: 11px/1.5 'JetBrains Mono',Consolas,monospace; }
        .cl-sandbox-terminal-footer { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 10px; border-top: 1px solid #e5e9ef; color: #94a3b8; font-size: .64rem; }
        @media (max-width: 1050px) {
          .cl-sandbox-workspace { grid-template-columns: minmax(155px, 200px) minmax(0, 1fr); grid-template-rows: minmax(330px, 50vh) minmax(220px, auto) 180px; }
          .cl-sandbox-output { grid-column: 1 / -1; }
        }
        @media (max-width: 650px) {
          .cl-sandbox { padding: 12px; }
          .cl-sandbox-workspace { grid-template-columns: minmax(0, 1fr); grid-template-rows: 180px minmax(350px, 55vh) 240px 180px; }
          .cl-sandbox-output, .cl-sandbox-terminal { grid-column: auto; }
          .cl-sandbox-project-meta { width: 100%; margin-left: 0; }
          .cl-sandbox-saved { width: 100%; }
        }
      `}</style>
    </div>
  )
}

export default StudentCollegeLabsSandbox
