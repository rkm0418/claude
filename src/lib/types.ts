export interface Profile {
  id: string
  role: 'teacher' | 'student'
  display_name: string
  login_id: string
}
export interface Material {
  id: string
  title: string
  file_path: string
  created_at: string
}
export interface PlannerItem {
  id: string
  student_id: string
  due_date: string // YYYY-MM-DD
  title: string
  description: string
  material_id: string | null
  done: boolean
}
export interface Thread {
  id: string
  student_id: string
  kind: 'question' | 'submission'
  body: string
  status: 'new' | 'answered'
  created_at: string
  last_reply_at: string | null
  student_seen_reply: boolean
}
export interface Reply {
  id: string
  thread_id: string
  body: string
  created_at: string
}
export interface Attachment {
  id: string
  thread_id: string
  reply_id: string | null
  file_path: string
  mime: string
  page_index: number
}
