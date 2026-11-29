import { useState, type FormEvent } from 'react'
import { useAuth } from './AuthProvider'

export default function LoginPage() {
  const { signIn } = useAuth()
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(await signIn(id.trim(), pw))
    setBusy(false)
  }

  return (
    <form onSubmit={submit} style={{ maxWidth: 360, margin: '15vh auto', padding: 16 }}>
      <h1>국어 숙제 관리</h1>
      <label>
        아이디
        <input value={id} onChange={(e) => setId(e.target.value)} autoCapitalize="none" autoComplete="username" />
      </label>
      <label>
        비밀번호
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy}>로그인</button>
    </form>
  )
}
