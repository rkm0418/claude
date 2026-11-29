import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'
import { validateLoginId } from '../auth/loginId'

export default function StudentsPage() {
  const [students, setStudents] = useState<Profile[]>([])
  const [loginId, setLoginId] = useState('')
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function refresh() {
    const { data } = await supabase.from('profiles').select('*').eq('role', 'student').order('display_name')
    setStudents((data as Profile[] | null) ?? [])
  }
  useEffect(() => {
    void refresh()
  }, [])

  async function create(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    const invalid = validateLoginId(loginId)
    if (invalid) return setError(invalid)
    if (!name.trim()) return setError('이름을 입력해 주세요')
    if (pw.length < 6) return setError('비밀번호는 6자 이상이어야 해요')
    setError(null)
    const { error: err } = await supabase.functions.invoke('create-student', {
      body: { login_id: loginId, display_name: name.trim(), password: pw },
    })
    if (err) return setError('계정을 만들지 못했어요. 이미 있는 아이디일 수 있어요')
    setMsg(`${name.trim()} 학생 계정을 만들었어요. 아이디: ${loginId}, 임시 비밀번호: ${pw}`)
    setLoginId('')
    setName('')
    setPw('')
    await refresh()
  }

  async function reset(student: Profile) {
    const next = window.prompt(`${student.display_name} 학생의 새 임시 비밀번호 (6자 이상)`)
    if (!next) return
    if (next.length < 6) return setError('비밀번호는 6자 이상이어야 해요')
    const { error: err } = await supabase.functions.invoke('reset-student-password', {
      body: { student_id: student.id, password: next },
    })
    if (err) return setError('비밀번호를 재설정하지 못했어요')
    setError(null)
    setMsg(`${student.display_name} 학생의 임시 비밀번호: ${next}`)
  }

  return (
    <div>
      <h2>학생 관리</h2>
      <form onSubmit={create}>
        <label>아이디 <input value={loginId} onChange={(e) => setLoginId(e.target.value)} autoCapitalize="none" /></label>
        <label>이름 <input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>임시 비밀번호 <input value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <button type="submit">학생 계정 만들기</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {msg && <p role="status">{msg}</p>}
      <ul>
        {students.map((s) => (
          <li key={s.id}>
            {s.display_name} ({s.login_id}) <button onClick={() => reset(s)}>비밀번호 재설정</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
