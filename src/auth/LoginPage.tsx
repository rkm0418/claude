import { useState, type FormEvent } from 'react'
import Icon from '../ui/Icon'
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
    <form onSubmit={submit} className="login">
      <div className="brandmark" style={{ width: 48, height: 48, marginBottom: 20, display: 'grid', placeItems: 'center' }}>
        <Icon name="book" />
      </div>
      <div className="page-head">
        <h1>국어 숙제 관리</h1>
        <p>계정으로 로그인해 주세요.</p>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <label className="field">
        아이디
        <input value={id} onChange={(e) => setId(e.target.value)} autoCapitalize="none" autoComplete="username" placeholder="아이디 입력" />
      </label>
      <label className="field">
        비밀번호
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" placeholder="비밀번호 입력" />
      </label>
      <button type="submit" className="btn full" disabled={busy}>로그인</button>
    </form>
  )
}
