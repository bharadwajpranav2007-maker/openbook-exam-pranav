import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md'
export function Button({ variant = 'secondary', size = 'md', block, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; block?: boolean }) {
  const cls = ['ui-btn', `ui-btn-${variant}`, size === 'sm' ? 'ui-btn-sm' : '', block ? 'ui-btn-block' : '', className].filter(Boolean).join(' ')
  return <button {...props} className={cls} />
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger'; children: ReactNode }) {
  return <span className={`ui-badge ui-badge-${tone}`}>{children}</span>
}

export function Card({ children, className = '', ...props }: HTMLAttributes<HTMLElement> & { children: ReactNode; className?: string }) {
  return <section {...props} className={`ui-card ${className}`.trim()}>{children}</section>
}
export function CardBody({ children, className = '', ...props }: HTMLAttributes<HTMLDivElement> & { children: ReactNode; className?: string }) {
  return <div {...props} className={`ui-card-body ${className}`.trim()}>{children}</div>
}
