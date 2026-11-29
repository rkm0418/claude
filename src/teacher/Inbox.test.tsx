import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Inbox from './Inbox'
import { listInbox } from '../threads/threadsApi'
import { listStudents } from '../planner/plannerApi'

vi.mock('../threads/threadsApi', () => ({ listInbox: vi.fn() }))
vi.mock('../planner/plannerApi', () => ({ listStudents: vi.fn() }))

const row = (id: string, status: string, name: string) => ({
  id, status, student_id: id, student_name: name, kind: 'question', body: `${name} 질문`, created_at: '2026-12-01T00:00:00Z',
})

beforeEach(() => {
  vi.mocked(listInbox).mockReset().mockResolvedValue([row('s1', 'new', '김가을'), row('s2', 'answered', '이겨울')] as never)
  vi.mocked(listStudents).mockResolvedValue([
    { id: 's1', display_name: '김가을' },
    { id: 's2', display_name: '이겨울' },
  ] as never)
})

test('새 글에는 "새 글" 배지가 있고 답변 완료 글에는 없다', async () => {
  render(<Inbox onOpen={() => {}} />)
  expect(await screen.findByText('김가을 질문')).toBeInTheDocument()
  expect(screen.getAllByText('새 글')).toHaveLength(1)
})

test('학생 필터를 고르면 그 학생으로 다시 불러온다', async () => {
  render(<Inbox onOpen={() => {}} />)
  await screen.findByText('김가을 질문')
  await userEvent.selectOptions(screen.getByLabelText('학생 선택'), 's2')
  expect(listInbox).toHaveBeenLastCalledWith('all', 's2')
})

test('항목을 누르면 onOpen에 글 id를 넘긴다', async () => {
  const onOpen = vi.fn()
  render(<Inbox onOpen={onOpen} />)
  await userEvent.click(await screen.findByText('이겨울 질문'))
  expect(onOpen).toHaveBeenCalledWith('s2')
})
