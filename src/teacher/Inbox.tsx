import { useEffect, useState } from 'react'
import { formatWhen } from '../lib/format'
import type { Profile } from '../lib/types'
import { listStudents } from '../planner/plannerApi'
import { listInbox, type InboxRow } from '../threads/threadsApi'
import Empty from '../ui/Empty'
import Icon from '../ui/Icon'
import Loading from '../ui/Loading'
import { KindBadge, TeacherStatus } from '../ui/StatusBadge'

export default function Inbox({ onOpen }: { onOpen(id: string): void }) {
  const [rows, setRows] = useState<InboxRow[] | null>(null)
  const [students, setStudents] = useState<Profile[]>([])
  const [studentId, setStudentId] = useState('')
  const [onlyNew, setOnlyNew] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listStudents().then(setStudents).catch(() => {})
  }, [])
  useEffect(() => {
    listInbox(onlyNew ? 'new' : 'all', studentId || undefined)
      .then((r) => {
        setRows(r)
        setError(null)
      })
      .catch(() => setError('받은 글을 불러오지 못했어요'))
  }, [onlyNew, studentId])

  return (
    <>
      <div className="page-head">
        <h1>받은 글</h1>
        <p>학생들의 질문과 풀이를 확인하세요.</p>
      </div>
      <section className="card">
        <div className="row wrap">
          <label className="field" style={{ marginBottom: 0, minWidth: 200 }}>
            학생 선택
            <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">전체 학생</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.display_name}</option>
              ))}
            </select>
          </label>
          <label className="row" style={{ marginTop: 22 }}>
            <input type="checkbox" className="check" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />
            새 글만
          </label>
        </div>
        {error && <div className="alert" role="alert" style={{ marginTop: 12 }}>{error}</div>}
        {!rows && !error && <Loading />}
        {rows && rows.length === 0 && <Empty title="받은 글이 없어요" />}
        {rows?.map((r) => (
          <button type="button" className="row-btn" key={r.id} onClick={() => onOpen(r.id)}>
            <div>
              <b>{r.student_name}</b> <KindBadge kind={r.kind} />
              <p style={{ margin: '6px 0 0', fontSize: 16 }}>{r.body || '(사진만 보냈어요)'}</p>
              <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>{formatWhen(r.created_at)}</p>
            </div>
            <div className="row">
              <TeacherStatus t={r} />
              <Icon name="right" />
            </div>
          </button>
        ))}
      </section>
    </>
  )
}
