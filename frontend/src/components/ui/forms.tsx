import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useId } from 'react'

type Base = { label: string; hint?: string; error?: string; children: ReactNode }
export function Field({ label, hint, error, children }: Base) {
  return <label className="ui-field"><span className="ui-label">{label}</span>{children}{hint && !error && <span className="ui-hint">{hint}</span>}{error && <span className="ui-error" role="alert">{error}</span>}</label>
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const { label, hint, error, id, ...rest } = props
  const auto = useId()
  return <Field label={label} hint={hint} error={error}><input id={id ?? auto} className="ui-input" aria-invalid={error ? true : undefined} {...rest} /></Field>
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; error?: string }) {
  const { label, hint, error, ...rest } = props
  return <Field label={label} hint={hint} error={error}><textarea className="ui-textarea" aria-invalid={error ? true : undefined} {...rest} /></Field>
}

export function SelectInput(props: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string; error?: string }) {
  const { label, hint, error, children, ...rest } = props
  return <Field label={label} hint={hint} error={error}><select className="ui-select" aria-invalid={error ? true : undefined} {...rest}>{children}</select></Field>
}
