import { useEffect, useState, type ReactNode } from 'react'
import type { Attachment, Reply, Thread } from '../lib/types'
import { getThread, markSeen, signedUrl } from './threadsApi'

function FileView({ a, label }: { a: Attachment; label: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    signedUrl(a.file_path).then(setUrl).catch(() => setUrl(null))
  }, [a.file_path])
  if (!url) return null
  return a.mime === 'application/pdf' ? (
    <a href={url} target="_blank" rel="noreferrer">📄 PDF 열기</a>
  ) : (
    <img src={url} alt={label} style={{ maxWidth: '100%' }} />
  )
}

interface Props {
  threadId: string
  role: 'student' | 'teacher'
  replySlot?: ReactNode
  reloadKey?: number
}

export default function ThreadView({ threadId, role, replySlot, reloadKey = 0 }: Props) {
  const [data, setData] = useState<{ thread: Thread; attachments: Attachment[]; replies: Reply[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getThread(threadId)
      .then((d) => {
        setData(d)
        if (role === 'student' && !d.thread.student_seen_reply) void markSeen(threadId)
      })
      .catch(() => setError('글을 불러오지 못했어요'))
  }, [threadId, role, reloadKey])

  if (error) return <p role="alert">{error}</p>
  if (!data) return <p>불러오는 중…</p>
  const own = data.attachments.filter((a) => !a.reply_id)
  return (
    <div>
      <p style={{ whiteSpace: 'pre-wrap' }}>{data.thread.body}</p>
      {own.map((a, i) => (
        <FileView key={a.id} a={a} label={`첨부 사진 ${i + 1}`} />
      ))}
      <h3>답변</h3>
      {data.replies.length === 0 && <p>아직 답변이 없어요</p>}
      {data.replies.map((r) => (
        <div key={r.id}>
          {r.body && <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>}
          {data.attachments
            .filter((a) => a.reply_id === r.id)
            .map((a, i) => (
              <FileView key={a.id} a={a} label={`첨삭 사진 ${i + 1}`} />
            ))}
        </div>
      ))}
      {role === 'teacher' && replySlot}
    </div>
  )
}
