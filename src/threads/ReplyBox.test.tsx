import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ReplyBox from './ReplyBox'
import { sendReply, fetchBlob } from './repliesApi'
import { getThread } from './threadsApi'
import { pdfToImages } from '../annotate/pdfToImages'

vi.mock('./repliesApi', () => ({ sendReply: vi.fn(), fetchBlob: vi.fn() }))
vi.mock('./threadsApi', () => ({ getThread: vi.fn() }))
vi.mock('../annotate/pdfToImages', () => ({ pdfToImages: vi.fn() }))
vi.mock('../annotate/AnnotationEditor', () => ({
  default: ({ onDone, onCancel }: { onDone(b: Blob): void; onCancel(): void }) => (
    <div>
      <p>첨삭 화면</p>
      <button onClick={() => onDone(new Blob(['annotated'], { type: 'image/jpeg' }))}>첨삭 완료</button>
      <button onClick={onCancel}>첨삭 취소</button>
    </div>
  ),
}))
vi.mock('../upload/Uploader', () => ({
  default: ({ value, onChange }: { value: { id: string }[]; onChange(v: unknown[]): void }) => (
    <div>
      <button type="button" onClick={() => onChange([{ id: 'u1', file: new Blob(['mine']), name: 'mine.jpg', mime: 'image/jpeg' }])}>
        내 사진 올리기(모의)
      </button>
      {value.length > 0 && <p>올린 사진 {value.length}장</p>}
    </div>
  ),
}))

const att = (id: string, mime: string) => ({ id, thread_id: 't1', reply_id: null, file_path: `s/${id}`, mime, page_index: 0 })

beforeEach(() => {
  vi.mocked(sendReply).mockReset().mockResolvedValue({} as never)
  vi.mocked(fetchBlob).mockReset().mockResolvedValue(new Blob(['img'], { type: 'image/jpeg' }))
  vi.mocked(pdfToImages).mockReset().mockResolvedValue([new Blob(['p1']), new Blob(['p2'])])
  vi.mocked(getThread).mockResolvedValue({ thread: {}, attachments: [att('a1', 'image/jpeg'), att('a2', 'application/pdf')], replies: [] } as never)
})

test('텍스트도 첨삭도 없으면 보내기가 비활성', async () => {
  render(<ReplyBox threadId="t1" />)
  await screen.findByRole('button', { name: '첨삭 1' })
  expect(screen.getByRole('button', { name: '보내기' })).toBeDisabled()
})

test('텍스트만 입력하면 annotated 빈 배열로 sendReply를 부른다', async () => {
  const onSent = vi.fn()
  render(<ReplyBox threadId="t1" onSent={onSent} />)
  await userEvent.type(screen.getByLabelText('답변'), '잘했어요')
  await userEvent.click(screen.getByRole('button', { name: '보내기' }))
  expect(sendReply).toHaveBeenCalledWith({ threadId: 't1', body: '잘했어요', annotated: [] })
  expect(onSent).toHaveBeenCalled()
})

test('학생 사진을 첨삭하면 텍스트가 비어도 보낼 수 있다', async () => {
  render(<ReplyBox threadId="t1" />)
  await userEvent.click(await screen.findByRole('button', { name: '첨삭 1' }))
  await userEvent.click(await screen.findByRole('button', { name: '첨삭 완료' }))
  const send = screen.getByRole('button', { name: '보내기' })
  expect(send).toBeEnabled()
  await userEvent.click(send)
  const arg = vi.mocked(sendReply).mock.calls[0][0]
  expect(arg.body).toBe('')
  expect(arg.annotated).toHaveLength(1)
})

test('학생 PDF는 쪽을 골라서 첨삭한다', async () => {
  render(<ReplyBox threadId="t1" />)
  await userEvent.click(await screen.findByRole('button', { name: '첨삭 2' }))
  await userEvent.click(await screen.findByRole('button', { name: '2쪽' }))
  expect(await screen.findByText('첨삭 화면')).toBeInTheDocument()
})

test('강사가 올린 내 사진도 첨삭해서 보낼 수 있다', async () => {
  render(<ReplyBox threadId="t1" />)
  await userEvent.click(screen.getByRole('button', { name: '내 사진 올리기(모의)' }))
  await userEvent.click(await screen.findByRole('button', { name: '내 사진 첨삭' }))
  await userEvent.click(await screen.findByRole('button', { name: '첨삭 완료' }))
  await userEvent.click(screen.getByRole('button', { name: '보내기' }))
  expect(vi.mocked(sendReply).mock.calls[0][0].annotated).toHaveLength(1)
})
