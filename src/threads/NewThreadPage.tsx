import { useState, type FormEvent } from 'react'
import Uploader, { type PendingFile } from '../upload/Uploader'
import { createThread } from './threadsApi'

export default function NewThreadPage({ onDone }: { onDone?: () => void }) {
  const [kind, setKind] = useState<'question' | 'submission'>('question')
  const [body, setBody] = useState('')
  const [files, setFiles] = useState<PendingFile[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const empty = !body.trim() && files.length === 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await createThread({ kind, body, files })
      onDone?.()
    } catch (err) {
      setError((err as Error).message || '보내지 못했어요. 다시 시도해 주세요')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>질문하기</h1>
        <p>궁금한 내용이나 풀이를 선생님께 보내세요.</p>
      </div>
      <form className="card" onSubmit={submit}>
        <div className="segmented" role="group" aria-label="종류">
          <button type="button" className={kind === 'question' ? 'selected' : ''} aria-pressed={kind === 'question'} onClick={() => setKind('question')}>질문</button>
          <button type="button" className={kind === 'submission' ? 'selected' : ''} aria-pressed={kind === 'submission'} onClick={() => setKind('submission')}>풀이 제출</button>
        </div>
        <label className="field">
          내용
          <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="내용을 입력하세요." />
        </label>
        <Uploader value={files} onChange={setFiles} />
        {error && <div className="alert" role="alert" style={{ marginTop: 12 }}>{error}</div>}
        <div style={{ marginTop: 16 }}>
          <button type="submit" className="btn full" disabled={empty || busy}>보내기</button>
        </div>
      </form>
    </>
  )
}
