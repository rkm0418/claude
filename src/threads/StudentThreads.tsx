import { useEffect, useState } from 'react'
import type { Thread } from '../lib/types'
import { listMyThreads } from './threadsApi'

export default function StudentThreads({ onOpen }: { onOpen(id: string): void }) {
  const [threads, setThreads] = useState<Thread[]>([])
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    listMyThreads().then(setThreads).catch(() => setError('목록을 불러오지 못했어요'))
  }, [])

  return (
    <div>
      <h2>내 질문</h2>
      {error && <p role="alert">{error}</p>}
      {threads.length === 0 && !error && <p>아직 올린 글이 없어요</p>}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {threads.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => onOpen(t.id)} style={{ textAlign: 'left', width: '100%' }}>
              <span>{t.body || '(사진만 보냈어요)'}</span>{' '}
              <small>{t.kind === 'question' ? '질문' : '풀이'} · {t.status === 'answered' ? '답변 완료' : '확인 대기'}</small>
              {t.status === 'answered' && !t.student_seen_reply && <strong> 답변 도착</strong>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
