import { useState, type ReactNode } from 'react'
import { Navigate, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { homePath, useAuth } from './auth/AuthProvider'
import ChangePasswordPage from './auth/ChangePasswordPage'
import LoginPage from './auth/LoginPage'
import StudentShell from './layout/StudentShell'
import TeacherShell from './layout/TeacherShell'
import StudentMaterials from './materials/StudentMaterials'
import TeacherMaterials from './materials/TeacherMaterials'
import StudentPlanner from './planner/StudentPlanner'
import TeacherPlanner from './planner/TeacherPlanner'
import Inbox from './teacher/Inbox'
import StudentsPage from './teacher/StudentsPage'
import NewThreadPage from './threads/NewThreadPage'
import ReplyBox from './threads/ReplyBox'
import StudentThreads from './threads/StudentThreads'
import ThreadView from './threads/ThreadView'
import Loading from './ui/Loading'

function RequireRole({ role }: { role: 'teacher' | 'student' }): ReactNode {
  const { profile, loading } = useAuth()
  if (loading) return <Loading />
  if (!profile) return <Navigate to="/login" replace />
  if (profile.role !== role) return <Navigate to={homePath(profile.role)} replace />
  return <Outlet />
}

function Home() {
  const { profile, loading } = useAuth()
  if (loading) return <Loading />
  return <Navigate to={profile ? homePath(profile.role) : '/login'} replace />
}

function Login() {
  const { profile, loading } = useAuth()
  if (!loading && profile) return <Navigate to={homePath(profile.role)} replace />
  return <LoginPage />
}

function NewThread() {
  const navigate = useNavigate()
  return <NewThreadPage onDone={() => navigate('/me/threads')} />
}

function StudentThreadList() {
  const navigate = useNavigate()
  return <StudentThreads onOpen={(id) => navigate(`/me/threads/${id}`)} />
}

function StudentThread() {
  const { id } = useParams()
  return <ThreadView threadId={id!} role="student" />
}

function TeacherInbox() {
  const navigate = useNavigate()
  return <Inbox onOpen={(id) => navigate(`/teacher/threads/${id}`)} />
}

function TeacherThread() {
  const { id } = useParams()
  const [reloadKey, setReloadKey] = useState(0)
  return (
    <ThreadView
      threadId={id!}
      role="teacher"
      reloadKey={reloadKey}
      replySlot={<ReplyBox threadId={id!} onSent={() => setReloadKey((k) => k + 1)} />}
    />
  )
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireRole role="student" />}>
        <Route path="/me" element={<StudentShell />}>
          <Route index element={<StudentPlanner />} />
          <Route path="ask" element={<NewThread />} />
          <Route path="threads" element={<StudentThreadList />} />
          <Route path="threads/:id" element={<StudentThread />} />
          <Route path="materials" element={<StudentMaterials />} />
          <Route path="account" element={<ChangePasswordPage />} />
        </Route>
      </Route>
      <Route element={<RequireRole role="teacher" />}>
        <Route path="/teacher" element={<TeacherShell />}>
          <Route index element={<Navigate to="inbox" replace />} />
          <Route path="inbox" element={<TeacherInbox />} />
          <Route path="threads/:id" element={<TeacherThread />} />
          <Route path="planner" element={<TeacherPlanner />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="materials" element={<TeacherMaterials />} />
        </Route>
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  )
}
