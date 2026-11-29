import { render, screen } from '@testing-library/react'
import ThreadView from './ThreadView'
import { getThread, markSeen } from './threadsApi'

vi.mock('./threadsApi', () => ({
  getThread: vi.fn(),
  markSeen: vi.fn(async () => {}),
  signedUrl: vi.fn(async (p: string) => `https://signed/${p}`),
}))

const data = (seen: boolean) => ({
  thread: { id: 't1', student_id: 's', kind: 'question', body: '질문 본문', status: 'answered', created_at: '2026-12-01T00:00:00Z', last_reply_at: null, student_seen_reply: seen },
  attachments: [
    { id: 'a1', thread_id: 't1', reply_id: null, file_path: 's/q.jpg', mime: 'image/jpeg', page_index: 0 },
    { id: 'a2', thread_id: 't1', reply_id: null, file_path: 's/doc.pdf', mime: 'application/pdf', page_index: 0 },
  ],
  replies: [{ id: 'r1', thread_id: 't1', body: '근거를 더 써 보세요', created_at: '2026-12-02T00:00:00Z' }],
})

beforeEach(() => vi.mocked(markSeen).mockClear())

test('학생이 열면 안 본 답변을 본 것으로 표시한다', async () => {
  vi.mocked(getThread).mockResolvedValue(data(false) as never)
  render(<ThreadView threadId="t1" role="student" />)
  expect(await screen.findByText('근거를 더 써 보세요')).toBeInTheDocument()
  expect(markSeen).toHaveBeenCalledWith('t1')
})

test('강사가 열면 표시를 바꾸지 않고 답변 슬롯을 보여준다', async () => {
  vi.mocked(getThread).mockResolvedValue(data(false) as never)
  render(<ThreadView threadId="t1" role="teacher" replySlot={<p>답변 입력칸</p>} />)
  expect(await screen.findByText('질문 본문')).toBeInTheDocument()
  expect(screen.getByText('답변 입력칸')).toBeInTheDocument()
  expect(markSeen).not.toHaveBeenCalled()
})

test('이미지는 보이고 PDF는 링크로 보인다', async () => {
  vi.mocked(getThread).mockResolvedValue(data(true) as never)
  render(<ThreadView threadId="t1" role="student" />)
  expect(await screen.findByRole('img', { name: '첨부 사진 1' })).toHaveAttribute('src', 'https://signed/s/q.jpg')
  expect(await screen.findByRole('link', { name: /PDF/ })).toHaveAttribute('href', 'https://signed/s/doc.pdf')
})
