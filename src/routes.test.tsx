import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AppRoutes from './routes'

const auth = vi.hoisted(() => ({ value: { profile: null as null | { id: string; role: string }, loading: false, signOut: async () => {} } }))
vi.mock('./auth/AuthProvider', () => ({
  useAuth: () => auth.value,
  homePath: (r: string) => (r === 'teacher' ? '/teacher' : '/me'),
}))
vi.mock('./auth/LoginPage', async () => (await import('./test-stub')).stub('로그인'))
vi.mock('./auth/ChangePasswordPage', async () => (await import('./test-stub')).stub('비밀번호'))
vi.mock('./planner/StudentPlanner', async () => (await import('./test-stub')).stub('학생 플래너'))
vi.mock('./planner/TeacherPlanner', async () => (await import('./test-stub')).stub('강사 플래너'))
vi.mock('./threads/NewThreadPage', async () => (await import('./test-stub')).stub('질문 작성'))
vi.mock('./threads/StudentThreads', async () => (await import('./test-stub')).stub('내 질문 목록'))
vi.mock('./threads/ThreadView', async () => (await import('./test-stub')).stub('글 보기'))
vi.mock('./threads/ReplyBox', async () => (await import('./test-stub')).stub('답변 쓰기'))
vi.mock('./materials/StudentMaterials', async () => (await import('./test-stub')).stub('학생 자료'))
vi.mock('./materials/TeacherMaterials', async () => (await import('./test-stub')).stub('강사 자료'))
vi.mock('./teacher/Inbox', async () => (await import('./test-stub')).stub('받은 글'))
vi.mock('./layout/navCounts', () => ({ countNewThreads: async () => 0, countUnseenReplies: async () => 0 }))
vi.mock('./teacher/StudentsPage', async () => (await import('./test-stub')).stub('학생 관리'))

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
const student = { id: 's', role: 'student' }
const teacher = { id: 't', role: 'teacher' }
const setUser = (profile: typeof student | null) => (auth.value = { ...auth.value, profile })

test('비로그인으로 /me에 가면 로그인 화면', () => {
  setUser(null)
  at('/me')
  expect(screen.getByText('로그인 화면')).toBeInTheDocument()
})

test('학생이 /teacher/inbox에 가면 /me(학생 화면)로 간다', () => {
  setUser(student)
  at('/teacher/inbox')
  expect(screen.getByText('학생 플래너 화면')).toBeInTheDocument()
  expect(screen.queryByText('받은 글 화면')).not.toBeInTheDocument()
})

test('강사가 /me에 가면 /teacher(받은 글)로 간다', () => {
  setUser(teacher)
  at('/me')
  expect(screen.getByText('받은 글 화면')).toBeInTheDocument()
})

test('학생 화면에는 5개 탭이 있다', () => {
  setUser(student)
  at('/me')
  const nav = within(screen.getByRole('navigation'))
  expect(nav.getAllByRole('link').map((l) => l.textContent)).toEqual(['플래너', '질문하기', '내 질문', '수업 자료', '내 정보'])
})

test('강사 화면에는 4개 탭이 있다', () => {
  setUser(teacher)
  at('/teacher/inbox')
  const nav = within(screen.getByRole('navigation'))
  expect(nav.getAllByRole('link').map((l) => l.textContent)).toEqual(['받은 글', '플래너', '학생 관리', '수업 자료'])
})

test('로딩 중에는 로그인 화면으로 보내지 않는다', () => {
  auth.value = { ...auth.value, profile: null, loading: true }
  at('/me')
  expect(screen.queryByText('로그인 화면')).not.toBeInTheDocument()
  auth.value = { ...auth.value, loading: false }
})
