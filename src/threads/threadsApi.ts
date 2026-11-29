import { supabase } from '../lib/supabase'
import type { Attachment, Reply, Thread } from '../lib/types'
import { BUCKET, extFor, uploadFile } from '../upload/storage'
import type { PendingFile } from '../upload/Uploader'

export interface NewThreadInput {
  kind: 'question' | 'submission'
  body: string
  files: PendingFile[]
}

export type InboxRow = Thread & { student_name: string }

export async function createThread({ kind, body, files }: NewThreadInput): Promise<Thread> {
  if (!body.trim() && files.length === 0) throw new Error('내용을 입력하거나 사진을 올려 주세요')
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw new Error('로그인이 필요해요')

  const { data: thread, error } = await supabase
    .from('threads')
    .insert({ student_id: uid, kind, body: body.trim() })
    .select()
    .single()
  if (error || !thread) throw error ?? new Error('글을 만들지 못했어요')

  const rows: Array<Omit<Attachment, 'id' | 'reply_id'>> = []
  for (const f of files) {
    const path = `${uid}/${crypto.randomUUID()}.${extFor(f.mime)}`
    await uploadFile(path, f.file, f.mime)
    rows.push({ thread_id: thread.id, file_path: path, mime: f.mime, page_index: 0 })
  }
  if (rows.length) {
    const { error: aErr } = await supabase.from('attachments').insert(rows)
    if (aErr) throw aErr
  }
  return thread as Thread
}

export async function listMyThreads(): Promise<Thread[]> {
  const { data, error } = await supabase.from('threads').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return data as Thread[]
}

export async function listInbox(filter: 'new' | 'all', studentId?: string): Promise<InboxRow[]> {
  let q = supabase.from('threads').select('*, profiles(display_name)')
  if (filter === 'new') q = q.eq('status', 'new')
  if (studentId) q = q.eq('student_id', studentId)
  const { data, error } = await q
    .order('status', { ascending: false }) // 'new' > 'answered'
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data as Array<Thread & { profiles: { display_name: string } | null }>).map(({ profiles, ...t }) => ({
    ...t,
    student_name: profiles?.display_name ?? '',
  }))
}

export async function getThread(
  id: string,
): Promise<{ thread: Thread; attachments: Attachment[]; replies: Reply[]; student_name?: string }> {
  const [t, a, r] = await Promise.all([
    supabase.from('threads').select('*, profiles(display_name)').eq('id', id).single(),
    supabase.from('attachments').select('*').eq('thread_id', id).order('page_index'),
    supabase.from('replies').select('*').eq('thread_id', id).order('created_at'),
  ])
  if (t.error) throw t.error
  const { profiles, ...thread } = t.data as Thread & { profiles?: { display_name: string } | null }
  return { thread: thread as Thread, student_name: profiles?.display_name, attachments: (a.data ?? []) as Attachment[], replies: (r.data ?? []) as Reply[] }
}

export async function markSeen(threadId: string): Promise<void> {
  const { error } = await supabase.from('threads').update({ student_seen_reply: true }).eq('id', threadId)
  if (error) throw error
}

export async function signedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
  if (error || !data) throw error ?? new Error('파일 주소를 만들지 못했어요')
  return data.signedUrl
}
