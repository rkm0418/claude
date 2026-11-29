import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import StudentsPage from './StudentsPage'

const { invoke, order } = vi.hoisted(() => ({
  invoke: vi.fn(),
  order: vi.fn(),
}))
vi.mock('../lib/supabase', () => ({
  supabase: {
    functions: { invoke },
    from: () => ({ select: () => ({ eq: () => ({ order }) }) }),
  },
}))

beforeEach(() => {
  invoke.mockReset()
  order.mockReset()
  order.mockResolvedValue({ data: [], error: null })
})

async function fill(id: string, name: string, pw: string) {
  await userEvent.type(screen.getByLabelText('아이디'), id)
  await userEvent.type(screen.getByLabelText('이름'), name)
  await userEvent.type(screen.getByLabelText('임시 비밀번호'), pw)
  await userEvent.click(screen.getByRole('button', { name: '학생 계정 만들기' }))
}

test('잘못된 아이디면 함수를 호출하지 않고 오류를 보여준다', async () => {
  render(<StudentsPage />)
  await fill('김민수', '김민수', 'pw1234')
  expect(invoke).not.toHaveBeenCalled()
  expect(await screen.findByText('아이디는 영문 소문자, 숫자, 밑줄(_)로 3~20자여야 해요')).toBeInTheDocument()
})

test('성공하면 create-student를 호출하고 임시 비밀번호 안내를 보여준다', async () => {
  invoke.mockResolvedValue({ data: { id: 'x' }, error: null })
  order.mockResolvedValueOnce({ data: [], error: null })
  order.mockResolvedValueOnce({ data: [{ id: 'x', role: 'student', display_name: '김민수', login_id: 'kim_01' }], error: null })
  render(<StudentsPage />)
  await fill('kim_01', '김민수', 'pw1234')
  expect(invoke).toHaveBeenCalledWith('create-student', {
    body: { login_id: 'kim_01', display_name: '김민수', password: 'pw1234' },
  })
  expect(await screen.findByText(/임시 비밀번호: pw1234/)).toBeInTheDocument()
  expect(await screen.findByText('김민수')).toBeInTheDocument()
  expect(screen.getByText('kim_01')).toBeInTheDocument()
})

test('비밀번호 재설정은 창에서 새 비밀번호를 받아 reset-student-password를 부른다', async () => {
  invoke.mockResolvedValue({ data: { ok: true }, error: null })
  order.mockResolvedValue({ data: [{ id: 'x', role: 'student', display_name: '김민수', login_id: 'kim_01' }], error: null })
  render(<StudentsPage />)
  await userEvent.click(await screen.findByRole('button', { name: '비밀번호 재설정' }))
  await userEvent.type(screen.getByLabelText('새 임시 비밀번호'), 'abc')
  await userEvent.click(screen.getByRole('button', { name: '완료' }))
  expect(await screen.findByText('비밀번호는 6자 이상이어야 해요')).toBeInTheDocument()
  expect(invoke).not.toHaveBeenCalled()
  await userEvent.clear(screen.getByLabelText('새 임시 비밀번호'))
  await userEvent.type(screen.getByLabelText('새 임시 비밀번호'), 'newpass1')
  await userEvent.click(screen.getByRole('button', { name: '완료' }))
  expect(invoke).toHaveBeenCalledWith('reset-student-password', { body: { student_id: 'x', password: 'newpass1' } })
  expect(await screen.findByText(/임시 비밀번호: newpass1/)).toBeInTheDocument()
})
