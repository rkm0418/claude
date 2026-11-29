import { useEffect, useState } from 'react'
import type { Profile } from '../lib/types'
import { listStudents } from '../planner/plannerApi'
import { listInbox, type InboxRow } from '../threads/threadsApi'

export default function Inbox({ onOpen }: { onOpen(id: string): void }) {
  const [rows, setRows] = useState<InboxRow[]>([])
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
    <div>
      <h2>받은 글</h2>
      <label>
        학생
        <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          <option value="">전체</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.display_name}</option>
          ))}
        </select>
      </label>
      <label><input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />새 글만</label>
      {error && <p role="alert">{error}</p>}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => onOpen(r.id)} style={{ textAlign: 'left', width: '100%' }}>
              <strong>{r.student_name}</strong> <small>{r.kind === 'question' ? '질문' : '풀이'}</small>
              {r.status === 'new' && <mark> 새 글</mark>}
              <div>{r.body || '(사진만 보냈어요)'}</div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
