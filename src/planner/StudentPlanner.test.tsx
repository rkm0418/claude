import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import StudentPlanner from './StudentPlanner'
import { listItems, setDone } from './plannerApi'
import { ymd } from '../lib/week'
import { downloadUrl, listMaterials } from '../materials/materialsApi'

vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ profile: { id: 's1' } }) }))
vi.mock('../materials/materialsApi', () => ({ listMaterials: vi.fn(), downloadUrl: vi.fn() }))
vi.mock('./plannerApi', () => ({ listItems: vi.fn(), setDone: vi.fn() }))

const item = { id: 'i1', student_id: 's1', due_date: '2026-12-02', title: '비문학 3지문', description: '', material_id: null, done: false }

beforeEach(() => {
  vi.mocked(listItems).mockReset()
  vi.mocked(setDone).mockReset()
  vi.mocked(listItems).mockResolvedValue([item])
  vi.mocked(listMaterials).mockResolvedValue([{ id: 'm1', title: '시 단원', file_path: 'materials/x.pdf', created_at: '' }])
  vi.mocked(downloadUrl).mockResolvedValue('https://signed/x.pdf')
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2))
})
afterEach(() => vi.useRealTimers())

test('체크하면 setDone(id, true)를 부른다', async () => {
  render(<StudentPlanner />)
  await userEvent.click(await screen.findByRole('checkbox', { name: /비문학 3지문/ }))
  expect(setDone).toHaveBeenCalledWith('i1', true)
})

test('다음 주 버튼은 일주일 뒤 항목을 불러온다', async () => {
  render(<StudentPlanner />)
  await screen.findByText('비문학 3지문')
  await userEvent.click(screen.getByRole('button', { name: '다음 주' }))
  const lastCall = vi.mocked(listItems).mock.calls.at(-1)!
  expect(lastCall[0]).toBe('s1')
  expect(ymd(lastCall[1])).toBe('2026-12-07')
})

test('숙제에 연결된 수업 자료가 보이고 내려받을 수 있다', async () => {
  vi.mocked(listItems).mockResolvedValue([{ ...item, material_id: 'm1' }])
  const open = vi.spyOn(window, 'open').mockImplementation(() => null)
  render(<StudentPlanner />)
  await userEvent.click(await screen.findByRole('button', { name: '자료 받기: 시 단원' }))
  expect(downloadUrl).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }))
  expect(open).toHaveBeenCalledWith('https://signed/x.pdf', '_blank')
})
