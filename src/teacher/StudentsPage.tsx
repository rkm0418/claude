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
  const [resetFor, setResetFor] = useState<Profile | null>(null)
  const [resetPw, setResetPw] = useState('')
  const [resetError, setResetError] = useState<string | null>(null)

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

  function closeReset() {
    setResetFor(null)
    setResetPw('')
    setResetError(null)
  }

  async function reset(e: FormEvent) {
    e.preventDefault()
    if (!resetFor) return
    if (resetPw.length < 6) return setResetError('비밀번호는 6자 이상이어야 해요')
    const { error: err } = await supabase.functions.invoke('reset-student-password', {
      body: { student_id: resetFor.id, password: resetPw },
    })
    if (err) return setResetError('비밀번호를 재설정하지 못했어요')
    setError(null)
    setMsg(`${resetFor.display_name} 학생의 임시 비밀번호: ${resetPw}`)
    closeReset()
  }

  return (
    <>
      <div className="page-head"><h1>학생 관리</h1></div>
      <div className="two-col">
        <form className="card" onSubmit={create}>
          <h2>계정 만들기</h2>
          <label className="field">
            아이디
            <input value={loginId} onChange={(e) => setLoginId(e.target.value)} autoCapitalize="none" placeholder="영문 소문자, 숫자, 밑줄" />
          </label>
          <label className="field">
            이름
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="학생 이름" />
          </label>
          <label className="field">
            임시 비밀번호
            <input value={pw} onChange={(e) => setPw(e.target.value)} placeholder="임시 비밀번호" />
          </label>
          {error && <div className="alert" role="alert">{error}</div>}
          {msg && <div className="notice" role="status">{msg}</div>}
          <button type="submit" className="btn">학생 계정 만들기</button>
        </form>
        <section className="card">
          <h2>학생 목록</h2>
          {students.length === 0 && <p className="muted">아직 만든 학생 계정이 없어요</p>}
          {students.map((s) => (
            <div className="list-row" key={s.id}>
              <div>
                <b>{s.display_name}</b>
                <p>{s.login_id}</p>
              </div>
              <button type="button" className="btn secondary" onClick={() => setResetFor(s)}>비밀번호 재설정</button>
            </div>
          ))}
        </section>
      </div>
      {resetFor && (
        <div className="dialog-layer" role="presentation">
          <form className="dialog" role="dialog" aria-label="비밀번호 재설정" onSubmit={reset}>
            <h2>비밀번호 재설정</h2>
            <p className="muted">{resetFor.display_name} 학생의 새 비밀번호를 정해 주세요.</p>
            <label className="field">
              새 임시 비밀번호
              <input value={resetPw} onChange={(e) => setResetPw(e.target.value)} placeholder="6자 이상" autoFocus />
            </label>
            {resetError && <p className="error-text" role="alert">{resetError}</p>}
            <div className="row">
              <button type="button" className="btn secondary" onClick={closeReset}>취소</button>
              <button type="submit" className="btn">완료</button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
