import { corsHeaders, json, requireTeacher } from '../_shared/teacher.ts'

const LOGIN_ID = /^[a-z0-9_]{3,20}$/

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const admin = await requireTeacher(req)
  if (!admin) return json({ error: 'forbidden' }, 403)

  const { login_id, display_name, password } = await req.json()
  if (!LOGIN_ID.test(login_id ?? '') || !display_name || (password ?? '').length < 6) {
    return json({ error: 'invalid input' }, 400)
  }
  const { data, error } = await admin.auth.admin.createUser({
    email: `${login_id}@students.invalid`,
    password,
    email_confirm: true,
  })
  if (error || !data.user) return json({ error: error?.message ?? 'create failed' }, 400)
  const { error: pErr } = await admin
    .from('profiles')
    .insert({ id: data.user.id, role: 'student', display_name, login_id })
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id)
    return json({ error: pErr.message }, 400)
  }
  return json({ id: data.user.id })
})
