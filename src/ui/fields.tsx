import { useId, type ReactNode } from 'react'

/** A row of choices of which one is active. */
export function Choice<T extends string>({ label, value, options, onChange, hidden = false }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; hidden?: boolean }) {
  const name = useId()
  return (
    <fieldset className="choice">
      <legend className={hidden ? 'unseen' : undefined}>{label}</legend>
      <div>
        {options.map(([v, text]) => (
          <label key={v}>
            <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Switch({ checked, onChange, children, className = '' }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; className?: string }) {
  return (
    <label className={`switch ${className}`}>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i aria-hidden="true" />
      <span>{children}</span>
    </label>
  )
}

export function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <label className="select">
      <span className="unseen">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  )
}

/** A whole number. An empty field counts as 0 but stays empty while typing. */
export function Count({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="count">
      <span>{label}</span>
      <input
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={value || ''}
        onChange={(e) => onChange(Math.min(max, Number(e.target.value.replace(/\D/g, '')) || 0))}
      />
    </label>
  )
}
