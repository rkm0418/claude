import { uploadMaterial } from './materialsApi'
import { uploadFile } from '../upload/storage'

const h = vi.hoisted(() => {
  const calls: Array<{ method: string; args: unknown[] }> = []
  const o: Record<string, unknown> = {}
  for (const m of ['insert', 'select', 'single']) {
    o[m] = (...args: unknown[]) => {
      calls.push({ method: m, args })
      return o
    }
  }
  o.then = (res: (v: unknown) => unknown) => res({ data: { id: 'm1', title: '시 단원', file_path: 'materials/x.pdf' }, error: null })
  return { calls, supabase: { from: () => o } }
})
vi.mock('../lib/supabase', () => ({ supabase: h.supabase }))
vi.mock('../upload/storage', () => ({ uploadFile: vi.fn(async () => {}) }))

const pdf = new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })

beforeEach(() => {
  h.calls.length = 0
  vi.mocked(uploadFile).mockClear()
})

test('PDF가 아니면 거절하고 아무것도 올리지 않는다', async () => {
  await expect(uploadMaterial('제목', new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).rejects.toThrow('수업 자료는 PDF만 올릴 수 있어요')
  expect(uploadFile).not.toHaveBeenCalled()
})

test('제목이 비면 거절', async () => {
  await expect(uploadMaterial('  ', pdf)).rejects.toThrow('제목을 입력해 주세요')
  expect(uploadFile).not.toHaveBeenCalled()
})

test('PDF는 materials/ 아래로 올리고 행을 기록한다', async () => {
  await uploadMaterial('시 단원', pdf)
  expect(vi.mocked(uploadFile).mock.calls[0][0]).toMatch(/^materials\/.+\.pdf$/)
  expect(h.calls.find((c) => c.method === 'insert')!.args[0]).toMatchObject({ title: '시 단원' })
})
