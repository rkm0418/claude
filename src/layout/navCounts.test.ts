import { countNewThreads, countUnseenReplies } from './navCounts'

const h = vi.hoisted(() => {
  const calls: Array<[string, unknown[]]> = []
  const o: Record<string, unknown> = {}
  for (const m of ['select', 'eq']) {
    o[m] = (...a: unknown[]) => {
      calls.push([m, a])
      return o
    }
  }
  o.then = (res: (v: unknown) => unknown) => res({ count: 3, error: null })
  return { calls, supabase: { from: () => o } }
})
vi.mock('../lib/supabase', () => ({ supabase: h.supabase }))

beforeEach(() => (h.calls.length = 0))

test('선생님: 새 글 개수는 status=new로 센다', async () => {
  expect(await countNewThreads()).toBe(3)
  expect(h.calls).toContainEqual(['eq', ['status', 'new']])
})

test('학생: 안 본 답변 개수는 answered이고 student_seen_reply=false로 센다', async () => {
  expect(await countUnseenReplies()).toBe(3)
  expect(h.calls).toContainEqual(['eq', ['status', 'answered']])
  expect(h.calls).toContainEqual(['eq', ['student_seen_reply', false]])
})
