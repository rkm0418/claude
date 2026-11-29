import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function ChangePasswordPage() {
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pw.length < 6) {
      setMsg('비밀번호는 6자 이상이어야 해요')
      return
    }
    const { error } = await supabase.auth.updateUser({ password: pw })
    setMsg(error ? '비밀번호를 바꾸지 못했어요. 다시 시도해 주세요' : '비밀번호를 바꿨어요')
    if (!error) setPw('')
  }

  return (
    <form onSubmit={submit}>
      <h2>비밀번호 바꾸기</h2>
      <label>
        새 비밀번호
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
      </label>
      {msg && <p role="status">{msg}</p>}
      <button type="submit">바꾸기</button>
    </form>
  )
}
