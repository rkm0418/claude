import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import type { Attachment } from '../lib/types'
import { pdfToImages } from '../annotate/pdfToImages'
import Uploader, { type PendingFile } from '../upload/Uploader'
import Icon from '../ui/Icon'
import { fetchBlob, sendReply } from './repliesApi'
import { getThread } from './threadsApi'

const AnnotationEditor = lazy(() => import('../annotate/AnnotationEditor'))

export default function ReplyBox({ threadId, onSent }: { threadId: string; onSent?: () => void }) {
  const [body, setBody] = useState('')
  const [studentFiles, setStudentFiles] = useState<Attachment[]>([])
  const [mine, setMine] = useState<PendingFile[]>([])
  const [annotated, setAnnotated] = useState<Blob[]>([])
  const [editing, setEditing] = useState<Blob | null>(null)
  const [pages, setPages] = useState<Blob[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getThread(threadId)
      .then((d) => setStudentFiles(d.attachments.filter((a) => !a.reply_id)))
      .catch(() => setError('학생 파일을 불러오지 못했어요'))
  }, [threadId])

  async function annotate(a: Attachment) {
    setError(null)
    try {
      const blob = await fetchBlob(a.file_path)
      if (a.mime === 'application/pdf') setPages(await pdfToImages(blob))
      else setEditing(blob)
    } catch {
      setError('파일을 열지 못했어요')
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await sendReply({ threadId, body, annotated })
      setBody('')
      setAnnotated([])
      setMine([])
      onSent?.()
    } catch (err) {
      setError((err as Error).message || '보내지 못했어요. 다시 시도해 주세요')
    } finally {
      setBusy(false)
    }
  }

  const empty = !body.trim() && annotated.length === 0

  return (
    <>
      <form className="card" onSubmit={submit}>
        <h2>답변 쓰기</h2>
        <label className="field">
          답변
          <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="학생에게 답변을 남겨주세요." />
        </label>

        <h3>사진 위에 첨삭하기 (선택)</h3>
        <div className="row wrap" style={{ marginBottom: 12 }}>
          {studentFiles.map((a, i) => (
            <button type="button" className="btn secondary" key={a.id} onClick={() => annotate(a)}>
              <Icon name="pen" />{`첨삭 ${i + 1}`}
            </button>
          ))}
        </div>
        <Uploader value={mine} onChange={setMine} />
        <div className="row wrap" style={{ margin: '12px 0' }}>
          {mine
            .filter((m) => m.mime !== 'application/pdf')
            .map((m) => (
              <button type="button" className="btn secondary" key={m.id} aria-label="내 사진 첨삭" onClick={() => setEditing(m.file as Blob)}>
                <Icon name="pen" />내 사진 첨삭
              </button>
            ))}
        </div>

        {pages && (
          <div role="group" aria-label="쪽 선택" className="row wrap" style={{ margin: '12px 0' }}>
            {pages.map((p, i) => (
              <button type="button" className="btn secondary" key={i} onClick={() => { setEditing(p); setPages(null) }}>
                {`${i + 1}쪽`}
              </button>
            ))}
            <button type="button" className="btn ghost" onClick={() => setPages(null)}>닫기</button>
          </div>
        )}

        {annotated.length > 0 && <div className="notice">첨삭한 사진 {annotated.length}장이 답변과 함께 가요</div>}
        {error && <div className="alert" role="alert" style={{ marginTop: 12 }}>{error}</div>}
        <div style={{ marginTop: 16 }}>
          <button type="submit" className="btn" disabled={empty || busy}>보내기</button>
        </div>
      </form>

      {editing && (
        <Suspense fallback={<p>불러오는 중…</p>}>
          <AnnotationEditor
            src={editing}
            onDone={(b) => {
              setAnnotated((prev) => [...prev, b])
              setEditing(null)
            }}
            onCancel={() => setEditing(null)}
          />
        </Suspense>
      )}
    </>
  )
}
