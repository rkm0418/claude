import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import NewThreadPage from './NewThreadPage'
import { createThread } from './threadsApi'

vi.mock('./threadsApi', () => ({ createThread: vi.fn() }))
vi.mock('../upload/Uploader', () => ({
  default: ({ onChange }: { onChange(v: unknown[]): void }) => (
    <button type="button" onClick={() => onChange([{ id: '1', file: new Blob(['x']), name: 'a.jpg', mime: 'image/jpeg' }])}>사진 추가(모의)</button>
  ),
}))

beforeEach(() => vi.mocked(createThread).mockReset().mockResolvedValue({} as never))

test('아무것도 없으면 보내기 버튼이 비활성', () => {
  render(<NewThreadPage />)
  expect(screen.getByRole('button', { name: '보내기' })).toBeDisabled()
})

test('글만으로 보낼 수 있고 성공하면 onDone을 부른다', async () => {
  const onDone = vi.fn()
  render(<NewThreadPage onDone={onDone} />)
  await userEvent.type(screen.getByLabelText('내용'), '이 부분이 궁금해요')
  await userEvent.click(screen.getByRole('button', { name: '보내기' }))
  expect(createThread).toHaveBeenCalledWith({ kind: 'question', body: '이 부분이 궁금해요', files: [] })
  expect(onDone).toHaveBeenCalled()
})

test('사진만으로도 보낼 수 있다(풀이 제출)', async () => {
  render(<NewThreadPage />)
  await userEvent.click(screen.getByRole('button', { name: '풀이 제출' }))
  await userEvent.click(screen.getByRole('button', { name: '사진 추가(모의)' }))
  const send = screen.getByRole('button', { name: '보내기' })
  expect(send).toBeEnabled()
  await userEvent.click(send)
  expect(vi.mocked(createThread).mock.calls[0][0]).toMatchObject({ kind: 'submission', body: '' })
  expect(vi.mocked(createThread).mock.calls[0][0].files).toHaveLength(1)
})
