import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthProvider'

export default function ChangePasswordPage() {
  const { profile } = useAuth()
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pw.length < 6) return setMsg({ text: '비밀번호는 6자 이상이어야 해요', ok: false })
    const { error } = await supabase.auth.updateUser({ password: pw })
    setMsg(error ? { text: '비밀번호를 바꾸지 못했어요. 다시 시도해 주세요', ok: false } : { text: '비밀번호를 바꿨어요', ok: true })
    if (!error) setPw('')
  }

  return (
    <>
      <div className="page-head"><h1>내 정보</h1></div>
      <form className="card form" onSubmit={submit}>
        <h2>{profile?.display_name} 학생</h2>
        <label className="field">
          새 비밀번호
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="새 비밀번호 입력" />
        </label>
        {msg && <div className={msg.ok ? 'notice' : 'alert'} role="status">{msg.text}</div>}
        <button type="submit" className="btn">비밀번호 바꾸기</button>
      </form>
    </>
  )
}
