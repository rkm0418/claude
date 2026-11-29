import { supabase } from '../lib/supabase'
import type { Attachment, Reply } from '../lib/types'
import { BUCKET, uploadFile } from '../upload/storage'

export interface SendReplyInput {
  threadId: string
  body: string
  annotated: Blob[]
}

export async function sendReply({ threadId, body, annotated }: SendReplyInput): Promise<Reply> {
  if (!body.trim() && annotated.length === 0) throw new Error('답변을 입력해 주세요')
  const { data: thread, error: tErr } = await supabase.from('threads').select('student_id').eq('id', threadId).single()
  if (tErr || !thread) throw tErr ?? new Error('글을 찾지 못했어요')

  const { data: reply, error: rErr } = await supabase
    .from('replies')
    .insert({ thread_id: threadId, body: body.trim() })
    .select()
    .single()
  if (rErr || !reply) throw rErr ?? new Error('답변을 저장하지 못했어요')

  const rows: Array<Omit<Attachment, 'id'>> = []
  for (let i = 0; i < annotated.length; i++) {
    const path = `${thread.student_id}/${crypto.randomUUID()}.jpg`
    await uploadFile(path, annotated[i], 'image/jpeg')
    rows.push({ thread_id: threadId, reply_id: reply.id, file_path: path, mime: 'image/jpeg', page_index: i })
  }
  if (rows.length) {
    const { error } = await supabase.from('attachments').insert(rows)
    if (error) throw error
  }
  const { error: uErr } = await supabase
    .from('threads')
    .update({ status: 'answered', last_reply_at: new Date().toISOString(), student_seen_reply: false })
    .eq('id', threadId)
  if (uErr) throw uErr
  return reply as Reply
}

export async function fetchBlob(path: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(BUCKET).download(path)
  if (error || !data) throw error ?? new Error('파일을 내려받지 못했어요')
  return data
}
