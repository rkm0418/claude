import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Uploader, { type PendingFile } from './Uploader'
import { prepareImage } from './prepareImage'

vi.mock('./prepareImage', async (orig) => ({
  ...(await orig<typeof import('./prepareImage')>()),
  prepareImage: vi.fn(async (f: File) => new Blob([f], { type: 'image/jpeg' })),
}))
vi.mock('./PhotoEditor', () => ({
  default: ({ onDone, onCancel }: { onDone(b: Blob): void; onCancel(): void }) => (
    <div>
      <p>편집기</p>
      <button onClick={() => onDone(new Blob(['cropped'], { type: 'image/jpeg' }))}>완료</button>
      <button onClick={onCancel}>취소</button>
    </div>
  ),
}))

let latest: PendingFile[] = []
function Harness() {
  const [v, setV] = useState<PendingFile[]>([])
  latest = v
  return <Uploader value={v} onChange={setV} />
}
const user = userEvent.setup({ applyAccept: false })
const photo = () => new File(['img'], 'photo.jpg', { type: 'image/jpeg' })
const input = () => screen.getByLabelText('사진/PDF 추가')

test('사진을 고르면 썸네일 아래 연필 버튼이 보이고, 사진을 눌러도 편집기는 열리지 않는다', async () => {
  render(<Harness />)
  await user.upload(input(), photo())
  const thumb = await screen.findByAltText('photo.jpg')
  await user.click(thumb)
  expect(screen.queryByText('편집기')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '편집' }))
  expect(screen.getByText('편집기')).toBeInTheDocument()
})

test('편집 없이도 목록에 남고, 편집 완료하면 잘린 사진으로 바뀐다', async () => {
  render(<Harness />)
  await user.upload(input(), photo())
  await screen.findByAltText('photo.jpg')
  expect(latest).toHaveLength(1)
  const before = latest[0].file
  await user.click(screen.getByRole('button', { name: '편집' }))
  await user.click(screen.getByRole('button', { name: '완료' }))
  expect(screen.queryByText('편집기')).not.toBeInTheDocument()
  expect(latest).toHaveLength(1)
  expect(latest[0].file).not.toBe(before)
})

test('PDF는 파일명 칩으로 보이고 연필 버튼이 없다', async () => {
  render(<Harness />)
  await user.upload(input(), new File(['pdf'], 'solve.pdf', { type: 'application/pdf' }))
  expect(await screen.findByText('solve.pdf')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '편집' })).not.toBeInTheDocument()
})

test('잘못된 파일은 오류를 보여주고 목록에 추가되지 않는다', async () => {
  render(<Harness />)
  await user.upload(input(), new File(['doc'], 'a.docx', { type: 'application/msword' }))
  expect(await screen.findByText('사진 또는 PDF만 올릴 수 있어요')).toBeInTheDocument()
  expect(latest).toHaveLength(0)
})

test('읽을 수 없는 사진은 안내 문구를 보여주고 추가하지 않는다', async () => {
  vi.mocked(prepareImage).mockRejectedValueOnce(new Error('읽을 수 없는 사진이에요'))
  render(<Harness />)
  await user.upload(input(), photo())
  expect(await screen.findByText('읽을 수 없는 사진이에요')).toBeInTheDocument()
  expect(latest).toHaveLength(0)
})
