import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { countUnseenReplies } from './navCounts'
import Shell from './Shell'

export default function StudentShell() {
  const { signOut } = useAuth()
  const location = useLocation()
  const [unseen, setUnseen] = useState(0)
  useEffect(() => {
    countUnseenReplies().then(setUnseen).catch(() => setUnseen(0))
  }, [location.pathname])
  return (
    <Shell
      onSignOut={signOut}
      tabs={[
        { to: '/me', label: '플래너', icon: 'calendar', end: true },
        { to: '/me/ask', label: '질문하기', icon: 'question' },
        { to: '/me/threads', label: '내 질문', icon: 'list', dot: unseen > 0 },
        { to: '/me/materials', label: '수업 자료', icon: 'book' },
        { to: '/me/account', label: '내 정보', icon: 'person' },
      ]}
    />
  )
}
