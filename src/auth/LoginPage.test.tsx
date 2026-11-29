import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginPage from './LoginPage'

const signIn = vi.fn()
vi.mock('./AuthProvider', () => ({ useAuth: () => ({ signIn }) }))

test('틀린 비밀번호면 안내 문구를 보여준다', async () => {
  signIn.mockResolvedValue('아이디 또는 비밀번호가 맞지 않아요')
  render(<LoginPage />)
  await userEvent.type(screen.getByLabelText('아이디'), 'kim_01')
  await userEvent.type(screen.getByLabelText('비밀번호'), 'wrongpw')
  await userEvent.click(screen.getByRole('button', { name: '로그인' }))
  expect(signIn).toHaveBeenCalledWith('kim_01', 'wrongpw')
  expect(await screen.findByText('아이디 또는 비밀번호가 맞지 않아요')).toBeInTheDocument()
})
