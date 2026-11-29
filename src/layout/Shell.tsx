import { NavLink, Outlet } from 'react-router-dom'

export interface Tab {
  to: string
  label: string
  end?: boolean
}

export default function Shell({ tabs, onSignOut }: { tabs: Tab[]; onSignOut(): void }) {
  return (
    <div className="shell">
      <header className="shell-top">
        <strong>국어 숙제 관리</strong>
        <button type="button" onClick={onSignOut}>로그아웃</button>
      </header>
      <main className="shell-main">
        <Outlet />
      </main>
      <nav className="shell-tabs" aria-label="메뉴">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end}>{t.label}</NavLink>
        ))}
      </nav>
    </div>
  )
}
