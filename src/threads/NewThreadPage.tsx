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
    <form onSubmit={submit}>
      <h2>질문하기 / 풀이 제출</h2>
      <fieldset>
        <label><input type="radio" name="kind" checked={kind === 'question'} onChange={() => setKind('question')} />질문</label>
        <label><input type="radio" name="kind" checked={kind === 'submission'} onChange={() => setKind('submission')} />풀이 제출</label>
      </fieldset>
      <label>
        내용
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} style={{ width: '100%' }} />
      </label>
      <Uploader value={files} onChange={setFiles} />
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={empty || busy}>보내기</button>
    </form>
  )
}
