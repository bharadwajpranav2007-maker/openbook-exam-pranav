import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react'

function subscribe(update: () => void) {
  window.addEventListener('popstate', update)
  return () => window.removeEventListener('popstate', update)
}

export function useRoute() {
  return useSyncExternalStore(subscribe, () => window.location.pathname)
}

export function navigate(path: string) {
  if (window.location.pathname === path) return
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0, behavior: 'auto' })
  requestAnimationFrame(() => {
    const target = document.querySelector<HTMLElement>('[data-page-heading]')
    target?.focus({ preventScroll: true })
  })
}

export function Link({ to, children, className, ...props }: { to: string; children: ReactNode; className?: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  return <a {...props} href={to} className={className} onClick={(e: MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(to)
  }}>{children}</a>
}
