import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TeacherPlanner from './TeacherPlanner'
import { addItem, listItems, listStudents } from './plannerApi'
import { listMaterials } from '../materials/materialsApi'

vi.mock('../materials/materialsApi', () => ({ listMaterials: vi.fn() }))
vi.mock('./plannerApi', () => ({ listStudents: vi.fn(), listItems: vi.fn(), addItem: vi.fn() }))

const students = [
  { id: 's1', role: 'student', display_name: '김가을', login_id: 'kim' },
  { id: 's2', role: 'student', display_name: '이겨울', login_id: 'lee' },
]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2))
  vi.mocked(listStudents).mockResolvedValue(students as never)
  vi.mocked(listMaterials).mockResolvedValue([{ id: 'm1', title: '시 단원', file_path: 'materials/x.pdf', created_at: '' }])
  vi.mocked(listItems).mockReset()
  vi.mocked(addItem).mockReset()
  vi.mocked(listItems).mockImplementation(async (sid) =>
    sid === 's1'
      ? [{ id: 'a', student_id: 's1', due_date: '2026-12-01', title: '김가을 숙제', description: '', material_id: null, done: false }]
      : [{ id: 'b', student_id: 's2', due_date: '2026-12-01', title: '이겨울 숙제', description: '', material_id: null, done: true }],
  )
})

afterEach(() => vi.useRealTimers())

test('학생을 바꾸면 그 학생의 항목만 보인다', async () => {
  render(<TeacherPlanner />)
  expect(await screen.findByText('김가을 숙제')).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('학생 선택'), 's2')
  expect(await screen.findByText('이겨울 숙제')).toBeInTheDocument()
  expect(screen.queryByText('김가을 숙제')).not.toBeInTheDocument()
})

test('숙제 추가 폼은 선택한 학생에게 addItem을 부른다', async () => {
  vi.mocked(addItem).mockResolvedValue({} as never)
  render(<TeacherPlanner />)
  await screen.findByText('김가을 숙제')
  await userEvent.selectOptions(screen.getByLabelText('학생 선택'), 's2')
  await userEvent.type(screen.getByLabelText('날짜'), '2026-12-03')
  await userEvent.type(screen.getByLabelText('제목'), '시 감상문')
  await userEvent.type(screen.getByLabelText('설명 (선택)'), '200자')
  await userEvent.click(screen.getByRole('button', { name: '숙제 추가' }))
  expect(addItem).toHaveBeenCalledWith({
    student_id: 's2', due_date: '2026-12-03', title: '시 감상문', description: '200자', material_id: null,
  })
})

test('수업 자료를 고르면 material_id로 연결된다', async () => {
  vi.mocked(addItem).mockResolvedValue({} as never)
  render(<TeacherPlanner />)
  await screen.findByText('김가을 숙제')
  await userEvent.type(screen.getByLabelText('날짜'), '2026-12-03')
  await userEvent.type(screen.getByLabelText('제목'), '시 감상문')
  await userEvent.selectOptions(await screen.findByLabelText('수업 자료'), 'm1')
  await userEvent.click(screen.getByRole('button', { name: '숙제 추가' }))
  expect(addItem).toHaveBeenCalledWith(expect.objectContaining({ student_id: 's1', material_id: 'm1' }))
})
