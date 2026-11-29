import { useEffect, useState, type ReactNode } from 'react'
import type { Attachment, Reply, Thread } from '../lib/types'
import { formatWhen } from '../lib/format'
import Icon from '../ui/Icon'
import Loading from '../ui/Loading'
import { KindBadge } from '../ui/StatusBadge'
import { getThread, markSeen, signedUrl } from './threadsApi'

function FileView({ a, label }: { a: Attachment; label: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    signedUrl(a.file_path).then(setUrl).catch(() => setUrl(null))
  }, [a.file_path])
  if (!url) return null
  return a.mime === 'application/pdf' ? (
    <a className="btn secondary" href={url} target="_blank" rel="noreferrer" style={{ margin: '8px 0' }}><Icon name="pdf" />PDF 열기</a>
  ) : (
    <img className="photo" src={url} alt={label} />
  )
}

interface Props {
  threadId: string
  role: 'student' | 'teacher'
  replySlot?: ReactNode
  reloadKey?: number
}

export default function ThreadView({ threadId, role, replySlot, reloadKey = 0 }: Props) {
  const [data, setData] = useState<{ thread: Thread; attachments: Attachment[]; replies: Reply[]; student_name?: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getThread(threadId)
      .then((d) => {
        setData(d)
        if (role === 'student' && !d.thread.student_seen_reply) void markSeen(threadId)
      })
      .catch(() => setError('글을 불러오지 못했어요'))
  }, [threadId, role, reloadKey])

  if (error) return <div className="alert" role="alert">{error}</div>
  if (!data) return <Loading />
  const own = data.attachments.filter((a) => !a.reply_id)
  return (
    <>
      <div className="page-head"><h1>{role === 'teacher' ? '받은 글 상세' : '글 상세'}</h1></div>
      <section className="card">
        <div className="row wrap">
          <KindBadge kind={data.thread.kind} />
          {role === 'teacher' && data.student_name && <b>{data.student_name} 학생</b>}
        </div>
        <p className="muted">{formatWhen(data.thread.created_at)}</p>
        <p style={{ whiteSpace: 'pre-wrap', fontSize: 17 }}>{data.thread.body}</p>
        {own.map((a, i) => (
          <FileView key={a.id} a={a} label={`첨부 사진 ${i + 1}`} />
        ))}
      </section>
      <section className="card">
        <h2>선생님 답변</h2>
        {data.replies.length === 0 && <p className="muted">아직 답변이 없어요</p>}
        {data.replies.map((r) => (
          <div className="bubble" key={r.id}>
            {r.body && <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>}
            {data.attachments
              .filter((a) => a.reply_id === r.id)
              .map((a, i) => (
                <FileView key={a.id} a={a} label={`첨삭 사진 ${i + 1}`} />
              ))}
          </div>
        ))}
      </section>
      {role === 'teacher' && replySlot}
    </>
  )
}
