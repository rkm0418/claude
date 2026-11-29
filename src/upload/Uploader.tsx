import { useMemo, useState, type ChangeEvent } from 'react'
import Icon from '../ui/Icon'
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
  return <img src={url} alt={item.name} />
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

  const remove = (id: string) => onChange(value.filter((v) => v.id !== id))

  return (
    <div>
      <div className="upload" style={{ position: 'relative' }}>
        <Icon name="photo" />
        <b>사진/PDF 추가</b>
        <span>파일을 선택하거나 끌어다 놓으세요</span>
        <input
          type="file"
          aria-label="사진/PDF 추가"
          accept="image/*,application/pdf"
          multiple
          onChange={pick}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
        />
      </div>
      {errors.map((m, i) => (
        <p key={i} className="error-text" role="alert">{m}</p>
      ))}
      {value.length > 0 && (
        <div className="files">
          {value.map((item) =>
            item.mime === 'application/pdf' ? (
              <div className="row" key={item.id}>
                <span className="badge outline"><Icon name="pdf" />{item.name}</span>
                <button type="button" className="icon-btn" aria-label="삭제" onClick={() => remove(item.id)}><Icon name="trash" /></button>
              </div>
            ) : (
              <div className="file" key={item.id}>
                <Thumb item={item} />
                <div className="file-tools">
                  <button type="button" className="icon-btn" aria-label="편집" onClick={() => setEditing(item)}><Icon name="edit" /></button>
                  <button type="button" className="icon-btn" aria-label="삭제" onClick={() => remove(item.id)}><Icon name="trash" /></button>
                </div>
              </div>
            ),
          )}
        </div>
      )}
      {editing && (
        <PhotoEditor src={editing.file} onDone={(b) => applyEdit(editing, b)} onCancel={() => setEditing(null)} />
      )}
    </div>
  )
}
