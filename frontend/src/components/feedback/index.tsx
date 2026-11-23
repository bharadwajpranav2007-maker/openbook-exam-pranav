import { type ReactNode, useEffect, useId, useRef } from 'react'
import { Button } from '../ui/primitives'

export function Banner({ tone = 'info', title, children, role }: { tone?: 'info' | 'success' | 'warning' | 'danger'; title?: string; children?: ReactNode; role?: 'status' | 'alert' }) {
  return <div className={`ui-banner ui-banner-${tone}`} role={role ?? (tone === 'danger' ? 'alert' : 'status')}>
    <div>{title && <strong>{title} </strong>}{children}</div>
  </div>
}

export function EmptyState({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return <div className="ui-empty"><h3>{title}</h3>{detail && <p>{detail}</p>}{action}</div>
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="ui-error-state" role="alert"><h3>Something went wrong</h3><p>{message}</p>{retry && <Button variant="primary" onClick={retry}>Retry</Button>}</div>
}

export function Dialog({ open, title, onClose, children, actions }: { open: boolean; title: string; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  return <dialog ref={ref} className="ui-dialog" aria-labelledby={id} onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose() }}>
    <div className="ui-dialog-body">
      <h2 id={id}>{title}</h2>
      <div>{children}</div>
      {actions && <div className="ui-dialog-actions">{actions}</div>}
    </div>
  </dialog>
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', danger, busy, onConfirm, onClose }: { open: boolean; title: string; description: ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return <Dialog open={open} title={title} onClose={busy ? () => {} : onClose} actions={<>
    <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
    <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</Button>
  </>}>
    <div className="muted">{description}</div>
  </Dialog>
}
