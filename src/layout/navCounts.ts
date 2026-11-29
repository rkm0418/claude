import { supabase } from '../lib/supabase'

/** 선생님: 아직 답변하지 않은 새 글 개수. */
export async function countNewThreads(): Promise<number> {
  const { count } = await supabase.from('threads').select('id', { count: 'exact', head: true }).eq('status', 'new')
  return count ?? 0
}

/** 학생: 도착했지만 아직 안 본 답변 개수. */
export async function countUnseenReplies(): Promise<number> {
  const { count } = await supabase
    .from('threads')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'answered')
    .eq('student_seen_reply', false)
  return count ?? 0
}
