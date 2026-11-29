import { NavLink, Outlet } from 'react-router-dom'
import Icon, { type IconName } from '../ui/Icon'

export interface Tab {
  to: string
  label: string
  icon: IconName
  end?: boolean
  /** 숫자 배지(0이면 숨김) 또는 점 표시 */
  badge?: number
  dot?: boolean
}

export default function Shell({ tabs, onSignOut }: { tabs: Tab[]; onSignOut(): void }) {
  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <div className="brandmark"><Icon name="book" /></div>
          국어 숙제 관리
        </div>
        <button type="button" className="btn ghost" onClick={onSignOut}>
          <Icon name="logout" />로그아웃
        </button>
      </header>
      <nav className="tabs" aria-label="메뉴">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
            <Icon name={t.icon} />
            {t.label}
            {t.badge ? <span className="badge" aria-label={`새 글 ${t.badge}개`}>{t.badge}</span> : null}
            {t.dot ? <i className="dot" aria-label="새 답변" /> : null}
          </NavLink>
        ))}
      </nav>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
