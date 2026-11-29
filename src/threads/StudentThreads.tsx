import { useEffect, useState } from 'react'
import { formatWhen } from '../lib/format'
import type { Thread } from '../lib/types'
import Empty from '../ui/Empty'
import Icon from '../ui/Icon'
import Loading from '../ui/Loading'
import { KindBadge, StudentStatus } from '../ui/StatusBadge'
import { listMyThreads } from './threadsApi'

export default function StudentThreads({ onOpen }: { onOpen(id: string): void }) {
  const [threads, setThreads] = useState<Thread[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    listMyThreads().then(setThreads).catch(() => setError('목록을 불러오지 못했어요'))
  }, [])

  return (
    <>
      <div className="page-head"><h1>내 질문</h1></div>
      {error && <div className="alert" role="alert">{error}</div>}
      {!threads && !error && <Loading />}
      {threads && threads.length === 0 && <Empty title="아직 올린 글이 없어요" />}
      {threads && threads.length > 0 && (
        <section className="card">
          {threads.map((t) => (
            <button type="button" className="row-btn" key={t.id} onClick={() => onOpen(t.id)}>
              <div>
                <KindBadge kind={t.kind} />
                <p style={{ margin: '6px 0 0', fontSize: 16 }}>{t.body || '(사진만 보냈어요)'}</p>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>{formatWhen(t.created_at)}</p>
              </div>
              <div className="row">
                <StudentStatus t={t} />
                <Icon name="right" />
              </div>
            </button>
          ))}
        </section>
      )}
    </>
  )
}
