import { createThread, listInbox } from './threadsApi'
import { uploadFile } from '../upload/storage'

const h = vi.hoisted(() => {
  const calls: Array<{ table: string; method: string; args: unknown[] }> = []
  let results: Record<string, unknown> = {}
  function builder(table: string) {
    const o: Record<string, unknown> = {}
    for (const m of ['select', 'insert', 'update', 'eq', 'order', 'single', 'in']) {
      o[m] = (...args: unknown[]) => {
        calls.push({ table, method: m, args })
        return o
      }
    }
    o.then = (res: (v: unknown) => unknown) => res(results[table] ?? { data: null, error: null })
    return o
  }
  return {
    calls,
    setResults: (r: Record<string, unknown>) => (results = r),
    supabase: {
      auth: { getUser: async () => ({ data: { user: { id: 'stu1' } } }) },
      from: (t: string) => builder(t),
    },
  }
})
vi.mock('../lib/supabase', () => ({ supabase: h.supabase }))
vi.mock('../upload/storage', async (orig) => ({
  ...(await orig<typeof import('../upload/storage')>()),
  uploadFile: vi.fn(async () => {}),
}))

const pf = (name: string, mime = 'image/jpeg') => ({ id: name, file: new Blob(['x']), name, mime })

beforeEach(() => {
  h.calls.length = 0
  vi.mocked(uploadFile).mockClear()
  h.setResults({ threads: { data: { id: 't1', student_id: 'stu1' }, error: null } })
})

test('파일 2개면 업로드 2회, attachments 2행을 기록한다', async () => {
  await createThread({ kind: 'question', body: '질문이요', files: [pf('a.jpg'), pf('b.pdf', 'application/pdf')] })
  expect(uploadFile).toHaveBeenCalledTimes(2)
  const paths = vi.mocked(uploadFile).mock.calls.map((c) => c[0])
  expect(paths[0]).toMatch(/^stu1\/.+\.jpg$/)
  expect(paths[1]).toMatch(/^stu1\/.+\.pdf$/)
  const attachInsert = h.calls.find((c) => c.table === 'attachments' && c.method === 'insert')!
  const rows = attachInsert.args[0] as Array<{ thread_id: string; file_path: string; mime: string }>
  expect(rows).toHaveLength(2)
  expect(rows[0]).toMatchObject({ thread_id: 't1', mime: 'image/jpeg' })
})

test('본문도 파일도 없으면 오류', async () => {
  await expect(createThread({ kind: 'question', body: '  ', files: [] })).rejects.toThrow('내용을 입력하거나 사진을 올려 주세요')
  expect(h.calls).toHaveLength(0)
})

test('listInbox는 새 글 필터와 학생 필터를 질의에 반영한다', async () => {
  h.setResults({ threads: { data: [], error: null } })
  await listInbox('new', 'stu9')
  const eqs = h.calls.filter((c) => c.method === 'eq').map((c) => c.args)
  expect(eqs).toContainEqual(['status', 'new'])
  expect(eqs).toContainEqual(['student_id', 'stu9'])
})
