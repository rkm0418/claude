import { useAuth } from '../auth/AuthProvider'
import Shell, { type Tab } from './Shell'

const TABS: Tab[] = [
  { to: '/teacher/inbox', label: '받은 글' },
  { to: '/teacher/planner', label: '플래너' },
  { to: '/teacher/students', label: '학생 관리' },
  { to: '/teacher/materials', label: '수업 자료' },
]

export default function TeacherShell() {
  const { signOut } = useAuth()
  return <Shell tabs={TABS} onSignOut={signOut} />
}
