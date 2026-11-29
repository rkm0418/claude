import { corsHeaders, json, requireTeacher } from '../_shared/teacher.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const admin = await requireTeacher(req)
  if (!admin) return json({ error: 'forbidden' }, 403)

  const { student_id, password } = await req.json()
  if (!student_id || (password ?? '').length < 6) return json({ error: 'invalid input' }, 400)
  const { data: target } = await admin.from('profiles').select('role').eq('id', student_id).single()
  if (target?.role !== 'student') return json({ error: 'not a student' }, 400)
  const { error } = await admin.auth.admin.updateUserById(student_id, { password })
  if (error) return json({ error: error.message }, 400)
  return json({ ok: true })
})
