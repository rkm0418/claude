import { useEffect, useState, type FormEvent } from 'react'
import type { Material } from '../lib/types'
import { downloadUrl, listMaterials, uploadMaterial } from './materialsApi'

export default function TeacherMaterials() {
  const [items, setItems] = useState<Material[]>([])
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = () => listMaterials().then(setItems).catch(() => setError('수업 자료를 불러오지 못했어요'))
  useEffect(() => {
    void refresh()
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!file) return setError('PDF 파일을 골라 주세요')
    setBusy(true)
    setError(null)
    try {
      await uploadMaterial(title, file)
      setTitle('')
      setFile(null)
      await refresh()
    } catch (err) {
      setError((err as Error).message || '올리지 못했어요')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <h2>수업 자료</h2>
      <form onSubmit={submit}>
        <label>자료 제목 <input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>
          PDF 파일 <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <button type="submit" disabled={busy}>자료 올리기</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {items.map((m) => (
          <li key={m.id}>
            {m.title}{' '}
            <button type="button" onClick={async () => window.open(await downloadUrl(m), '_blank')}>열기</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
