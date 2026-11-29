import { useAuth } from '../auth/AuthProvider'
import Shell, { type Tab } from './Shell'

const TABS: Tab[] = [
  { to: '/me', label: '플래너', end: true },
  { to: '/me/ask', label: '질문하기' },
  { to: '/me/threads', label: '내 질문' },
  { to: '/me/materials', label: '수업 자료' },
  { to: '/me/account', label: '내 정보' },
]

export default function StudentShell() {
  const { signOut } = useAuth()
  return <Shell tabs={TABS} onSignOut={signOut} />
}
