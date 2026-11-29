import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import StudentThreads from './StudentThreads'
import { listMyThreads } from './threadsApi'

vi.mock('./threadsApi', () => ({ listMyThreads: vi.fn() }))
const base = { student_id: 's', kind: 'question', created_at: '2026-12-01T00:00:00Z', last_reply_at: null }

test('답변이 도착했고 아직 안 본 글에만 "답변 도착"을 보여준다', async () => {
  vi.mocked(listMyThreads).mockResolvedValue([
    { ...base, id: 'a', body: '안 본 답변', status: 'answered', student_seen_reply: false },
    { ...base, id: 'b', body: '본 답변', status: 'answered', student_seen_reply: true },
    { ...base, id: 'c', body: '대기 중', status: 'new', student_seen_reply: true },
  ] as never)
  const onOpen = vi.fn()
  render(<StudentThreads onOpen={onOpen} />)
  expect(await screen.findAllByText('답변 도착')).toHaveLength(1)
  await userEvent.click(screen.getByText('안 본 답변'))
  expect(onOpen).toHaveBeenCalledWith('a')
})
