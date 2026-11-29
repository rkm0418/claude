import { sendReply } from './repliesApi'
import { uploadFile } from '../upload/storage'

const h = vi.hoisted(() => {
  const calls: Array<{ table: string; method: string; args: unknown[] }> = []
  let results: Record<string, unknown> = {}
  function builder(table: string) {
    const o: Record<string, unknown> = {}
    for (const m of ['select', 'insert', 'update', 'eq', 'single']) {
      o[m] = (...args: unknown[]) => {
        calls.push({ table, method: m, args })
        return o
      }
    }
    o.then = (res: (v: unknown) => unknown) => res(results[table] ?? { data: null, error: null })
    return o
  }
  return { calls, setResults: (r: Record<string, unknown>) => (results = r), supabase: { from: (t: string) => builder(t) } }
})
vi.mock('../lib/supabase', () => ({ supabase: h.supabase }))
vi.mock('../upload/storage', async (orig) => ({ ...(await orig<typeof import('../upload/storage')>()), uploadFile: vi.fn(async () => {}) }))

beforeEach(() => {
  h.calls.length = 0
  vi.mocked(uploadFile).mockClear()
  h.setResults({ threads: { data: { student_id: 'stu1' }, error: null }, replies: { data: { id: 'r1', thread_id: 't1' }, error: null } })
})

test('첨삭 이미지는 학생 폴더에 올리고 답변에 연결하며, 글을 답변 완료로 바꾼다', async () => {
  await sendReply({ threadId: 't1', body: '잘했어요', annotated: [new Blob(['x'])] })
  expect(vi.mocked(uploadFile).mock.calls[0][0]).toMatch(/^stu1\/.+\.jpg$/)
  const att = h.calls.find((c) => c.table === 'attachments' && c.method === 'insert')!
  expect((att.args[0] as Array<{ reply_id: string }>)[0].reply_id).toBe('r1')
  const upd = h.calls.find((c) => c.table === 'threads' && c.method === 'update')!
  expect(upd.args[0]).toMatchObject({ status: 'answered', student_seen_reply: false })
})
