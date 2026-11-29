import { useMemo, useState, type ChangeEvent } from 'react'
import PhotoEditor from './PhotoEditor'
import { prepareImage, validateFile } from './prepareImage'

export interface PendingFile {
  id: string
  file: File | Blob
  name: string
  mime: string
}

interface Props {
  value: PendingFile[]
  onChange(v: PendingFile[]): void
}

let counter = 0
const newId = () => `pf-${Date.now()}-${counter++}`

function Thumb({ item }: { item: PendingFile }) {
  const url = useMemo(() => URL.createObjectURL(item.file), [item.file])
  return <img src={url} alt={item.name} style={{ width: 96, height: 96, objectFit: 'cover' }} />
}

export default function Uploader({ value, onChange }: Props) {
  const [errors, setErrors] = useState<string[]>([])
  const [editing, setEditing] = useState<PendingFile | null>(null)

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    const added: PendingFile[] = []
    const errs: string[] = []
    for (const f of files) {
      const invalid = validateFile(f)
      if (invalid) {
        errs.push(invalid)
        continue
      }
      if (f.type === 'application/pdf') {
        added.push({ id: newId(), file: f, name: f.name, mime: 'application/pdf' })
        continue
      }
      try {
        added.push({ id: newId(), file: await prepareImage(f), name: f.name, mime: 'image/jpeg' })
      } catch (err) {
        errs.push((err as Error).message)
      }
    }
    setErrors(errs)
    if (added.length) onChange([...value, ...added])
  }

  function applyEdit(item: PendingFile, blob: Blob) {
    onChange(value.map((v) => (v.id === item.id ? { ...v, file: blob, mime: 'image/jpeg' } : v)))
    setEditing(null)
  }

  return (
    <div>
      <label>
        사진/PDF 추가
        <input type="file" accept="image/*,application/pdf" multiple onChange={pick} />
      </label>
      {errors.map((m, i) => (
        <p key={i} role="alert">{m}</p>
      ))}
      <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {value.map((item) => (
          <li key={item.id}>
            {item.mime === 'application/pdf' ? (
              <>
                <span aria-hidden>📄 </span>
                <span>{item.name}</span>
              </>
            ) : (
              <>
                <Thumb item={item} />
                <button type="button" aria-label="편집" onClick={() => setEditing(item)}>✏️</button>
              </>
            )}
            <button type="button" aria-label="삭제" onClick={() => onChange(value.filter((v) => v.id !== item.id))}>🗑</button>
          </li>
        ))}
      </ul>
      {editing && (
        <PhotoEditor src={editing.file} onDone={(b) => applyEdit(editing, b)} onCancel={() => setEditing(null)} />
      )}
    </div>
  )
}
