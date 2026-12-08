import { useEffect, useState } from 'react'
import { Modal } from 'react-bootstrap'
import Editor from '@monaco-editor/react'
import { BsXLg, BsTrash, BsCodeSlash } from 'react-icons/bs'

/* Coding case study for one lesson video: problem, sample input/output and the
   starter code students begin with (Monaco editor). Opened from the add-videos modal. */

export interface CaseStudy {
  title: string
  description: string
  inputExample: string
  expectedOutput: string
  boilerplate: string
}

const EMPTY: CaseStudy = { title: '', description: '', inputExample: '', expectedOutput: '', boilerplate: '' }

// Only used for syntax highlighting while editing — not saved with the case study.
const LANGS = [
  { id: 'javascript', label: 'JavaScript' },
  { id: 'python', label: 'Python' },
  { id: 'java', label: 'Java' },
  { id: 'cpp', label: 'C++' },
  { id: 'c', label: 'C' },
  { id: 'sql', label: 'SQL' },
  { id: 'html', label: 'HTML' },
  { id: 'plaintext', label: 'Plain text' },
]

type Props = {
  show: boolean
  videoName: string
  value?: CaseStudy
  onSave: (cs: CaseStudy) => void
  onRemove: () => void
  onClose: () => void
}

const CaseStudyModal = ({ show, videoName, value, onSave, onRemove, onClose }: Props) => {
  const [cs, setCs] = useState<CaseStudy>(EMPTY)
  const [lang, setLang] = useState('javascript')
  useEffect(() => { if (show) setCs(value ? { ...EMPTY, ...value } : EMPTY) }, [show, value])

  const set = (k: keyof CaseStudy) => (v: string) => setCs((c) => ({ ...c, [k]: v }))
  const canSave = !!cs.title.trim() && !!cs.description.trim()

  return (
    <Modal show={show} onHide={onClose} size="xl" centered backdrop="static" contentClassName="ccx-modal" dialogClassName="ccm-case-dialog" backdropClassName="ccm-case-backdrop ccm-blur">
      <div className="ccm-head">
        <div>
          <h5><BsCodeSlash className="me-2" />{value ? 'Edit case study' : 'Add a coding case study'}</h5>
          <p>For lesson: <b>{videoName}</b></p>
        </div>
        <button type="button" className="ccm-x" onClick={onClose} aria-label="Close"><BsXLg /></button>
      </div>

      <Modal.Body className="ccm-body">
        <div className="ccm-cs">
          <div className="ccm-cs-left">
            <label className="ccm-label">Title <span className="ccm-req">*</span></label>
            <input className="form-control" placeholder="e.g. Reverse a linked list" value={cs.title} maxLength={150} onChange={(e) => set('title')(e.target.value)} autoFocus />

            <label className="ccm-label mt-3">Problem description <span className="ccm-req">*</span></label>
            <textarea className="form-control" rows={7} placeholder="Explain the task, constraints and what the solution should do." value={cs.description} onChange={(e) => set('description')(e.target.value)} />

            <div className="ccm-cs-io">
              <div>
                <label className="ccm-label">Sample input</label>
                <textarea className="form-control ccm-mono" rows={5} placeholder={'1 2 3 4 5'} value={cs.inputExample} onChange={(e) => set('inputExample')(e.target.value)} />
              </div>
              <div>
                <label className="ccm-label">Expected output</label>
                <textarea className="form-control ccm-mono" rows={5} placeholder={'5 4 3 2 1'} value={cs.expectedOutput} onChange={(e) => set('expectedOutput')(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="ccm-cs-right">
            <div className="ccm-cs-code-head">
              <label className="ccm-label mb-0">Starter code</label>
              <select className="form-select form-select-sm ccm-lang" value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Highlighting language">
                {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
            </div>
            <div className="ccm-cs-editor">
              <Editor
                height="100%"
                language={lang}
                theme="vs-dark"
                value={cs.boilerplate}
                onChange={(v) => set('boilerplate')(v || '')}
                options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, tabSize: 2, automaticLayout: true, wordWrap: 'on' }}
              />
            </div>
            <small className="ccm-hint">The code students start with — e.g. a function signature they complete. The language picker only changes highlighting.</small>
          </div>
        </div>
      </Modal.Body>

      <div className="ccm-foot">
        {value ? (
          <button type="button" className="ccm-btn danger" onClick={onRemove}><BsTrash /> Remove case study</button>
        ) : <span />}
        <span />
        <button type="button" className="ccm-btn ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="ccm-btn primary" onClick={() => canSave && onSave({ ...cs, title: cs.title.trim() })} disabled={!canSave}>Save case study</button>
      </div>
    </Modal>
  )
}

export default CaseStudyModal
