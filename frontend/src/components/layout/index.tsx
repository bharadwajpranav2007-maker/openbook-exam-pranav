import type { ReactNode } from 'react'
import { Link, useRoute } from '../../app/route'
import { useTheme } from '../../app/theme'
import { Button } from '../ui/primitives'

type NavItem = { to: string; label: string; match?: (path: string) => boolean }

export function AppShell({ brandTo = '/', nav, user, onSignOut, children }: { brandTo?: string; nav: NavItem[]; user: { username: string; role: string }; onSignOut: () => void; children: ReactNode }) {
  const route = useRoute()
  const { theme, toggle } = useTheme()
  return <div className="shell shell-lecturer">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className="sidebar" aria-label="Primary">
      <Link to={brandTo} className="brand">OpenBook</Link>
      <nav className="sidebar-nav">
        {nav.map((item) => {
          const active = item.match ? item.match(route) : route === item.to
          return <Link key={item.to} to={item.to} className={active ? 'nav-item active' : 'nav-item'} aria-current={active ? 'page' : undefined}>{item.label}</Link>
        })}
      </nav>
    </aside>
    <div className="shell-main">
      <header className="topbar">
        <div className="topbar-meta">
          <span className="muted">{user.role}</span>
          <strong>{user.username}</strong>
        </div>
        <div className="topbar-actions">
          <Button variant="ghost" size="sm" onClick={toggle} aria-label="Toggle theme">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</Button>
          <Button variant="secondary" size="sm" onClick={onSignOut}>Sign out</Button>
        </div>
      </header>
      <main id="main-content" className="content">{children}</main>
    </div>
  </div>
}

export function StudentShell({ user, onSignOut, children }: { user: { username: string; role: string }; onSignOut: () => void; children: ReactNode }) {
  const route = useRoute()
  const { theme, toggle } = useTheme()
  const nav = [
    { to: '/', label: 'Dashboard', match: (p: string) => p === '/' || p.startsWith('/exams/') },
  ]
  return <div className="shell shell-student">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="student-header">
      <Link to="/" className="brand">OpenBook</Link>
      <nav aria-label="Primary" className="student-nav">
        {nav.map((item) => {
          const active = item.match(route)
          return <Link key={item.to} to={item.to} className={active ? 'nav-item active' : 'nav-item'} aria-current={active ? 'page' : undefined}>{item.label}</Link>
        })}
      </nav>
      <div className="topbar-actions">
        <span className="muted student-user">{user.username}</span>
        <Button variant="ghost" size="sm" onClick={toggle}>{theme === 'dark' ? 'Light' : 'Dark'}</Button>
        <Button variant="secondary" size="sm" onClick={onSignOut}>Sign out</Button>
      </div>
    </header>
    <main id="main-content" className="content student-content">{children}</main>
  </div>
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: string }) {
  return <div className="page-header">
    <div>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 data-page-heading tabIndex={-1}>{title}</h1>
      {description && <p className="muted page-description">{description}</p>}
    </div>
    {actions && <div className="page-actions">{actions}</div>}
  </div>
}
