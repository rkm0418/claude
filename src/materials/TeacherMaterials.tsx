import { useEffect, useState, type FormEvent } from 'react'
import { formatWhen } from '../lib/format'
import type { Material } from '../lib/types'
import Icon from '../ui/Icon'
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
    <>
      <div className="page-head">
        <h1>수업 자료</h1>
        <p>학생들이 내려받을 PDF 자료를 올리세요.</p>
      </div>
      <form className="card" onSubmit={submit}>
        <h2>자료 올리기</h2>
        <div className="form">
          <label className="field">자료 제목<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="자료 제목 입력" /></label>
          <label className="field">
            PDF 파일 선택
            <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {error && <div className="alert" role="alert">{error}</div>}
          <button type="submit" className="btn" disabled={busy}>자료 올리기</button>
        </div>
      </form>
      {items.length > 0 && (
        <section className="card">
          {items.map((m) => (
            <div className="list-row" key={m.id}>
              <div className="row">
                <Icon name="pdf" />
                <div>
                  <b>{m.title}</b>
                  <p>PDF · {formatWhen(m.created_at).split(' · ')[0]}</p>
                </div>
              </div>
              <button type="button" className="btn secondary" onClick={async () => window.open(await downloadUrl(m), '_blank')}>열기</button>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
