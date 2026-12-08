import { useRef, useState, type ReactNode } from 'react'
import { FaCloudUploadAlt, FaSyncAlt, FaTimes } from 'react-icons/fa'

/* Click-or-drop file picker used on the Create Course page (light, matches .ccx).
   Shows the chosen file as a card with Replace / Remove. */

type Props = {
  file: File | null
  onChange: (file: File | null) => void
  accept: string
  title: string
  hint: string
  icon: ReactNode
}

const fmtSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

const FilePickBox = ({ file, onChange, accept, title, hint, icon }: Props) => {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [drag, setDrag] = useState(false)

  const pick = () => inputRef.current?.click()
  const take = (f: File | null | undefined) => onChange(f || null)

  return (
    <div className="ccx-file">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }}
      />
      {file ? (
        <div className="ccx-file-card">
          <span className="ccx-file-icon">{icon}</span>
          <div className="ccx-file-info">
            <strong title={file.name}>{file.name}</strong>
            <small>{fmtSize(file.size)} · {(file.name.split('.').pop() || '').toUpperCase()}</small>
          </div>
          <button type="button" className="ccx-file-btn" onClick={pick}><FaSyncAlt size={10} /> Replace</button>
          <button type="button" className="ccx-file-btn is-danger" onClick={() => take(null)} aria-label="Remove file"><FaTimes size={11} /></button>
        </div>
      ) : (
        <button
          type="button"
          className={`ccx-drop${drag ? ' is-drag' : ''}`}
          onClick={pick}
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files?.[0]) }}
        >
          <FaCloudUploadAlt size={26} />
          <strong>{title}</strong>
          <span>{hint}</span>
          <em>Choose file</em>
        </button>
      )}
    </div>
  )
}

export default FilePickBox
