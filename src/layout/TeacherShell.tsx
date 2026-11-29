import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { countNewThreads } from './navCounts'
import Shell from './Shell'

export default function TeacherShell() {
  const { signOut } = useAuth()
  const location = useLocation()
  const [fresh, setFresh] = useState(0)
  useEffect(() => {
    countNewThreads().then(setFresh).catch(() => setFresh(0))
  }, [location.pathname])
  return (
    <Shell
      onSignOut={signOut}
      tabs={[
        { to: '/teacher/inbox', label: '받은 글', icon: 'inbox', badge: fresh },
        { to: '/teacher/planner', label: '플래너', icon: 'calendar' },
        { to: '/teacher/students', label: '학생 관리', icon: 'users' },
        { to: '/teacher/materials', label: '수업 자료', icon: 'book' },
      ]}
    />
  )
}
