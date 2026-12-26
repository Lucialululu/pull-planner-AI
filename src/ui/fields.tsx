import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

/** A row of choices of which one is active. */
export function Choice<T extends string>({ label, value, options, onChange, hidden = false }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; hidden?: boolean }) {
  const name = useId()
  const row = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLElement>(null)
  // the white block glides to the chosen one; it needs the real widths, which change with the window and the font
  useLayoutEffect(() => {
    const place = () => {
      const l = row.current!.querySelector<HTMLElement>(':scope > label:has(:checked)')
      if (l) Object.assign(mark.current!.style, { transform: `translateX(${l.offsetLeft}px)`, width: `${l.offsetWidth}px` })
    }
    place()
    const o = new ResizeObserver(place)
    for (const l of row.current!.children) o.observe(l)
    return () => o.disconnect()
  }, [value, options.length])
  return (
    <fieldset className="choice">
      <legend className={hidden ? 'unseen' : undefined}>{label}</legend>
      <div ref={row}>
        <i ref={mark} aria-hidden="true" />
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

/** A dropdown list in the style of the app. Keys work as in a normal one: arrows, Home, End, Enter, Escape and typing a name. */
export function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void }) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const [active, setActive] = useState(0)
  const chosen = Math.max(0, options.findIndex(([v]) => v === value))

  useEffect(() => {
    if (open) (list.current?.children[active] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const show = () => {
    const r = button.current!.getBoundingClientRect()
    const below = window.innerHeight - r.bottom
    setUp(below < Math.min(420, options.length * 41 + 20) && r.top > below)
    setActive(chosen)
    setOpen(true)
  }
  const pick = (i: number) => {
    setOpen(false)
    if (options[i][0] !== value) onChange(options[i][0])
  }
  const key = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const last = options.length - 1
    const move = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[e.key]
    if (move !== undefined) {
      e.preventDefault()
      if (open) setActive(move)
      else show()
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation() // closes the list, not the panel behind it
      setOpen(false)
    } else if (e.key === 'Enter' || (e.key === ' ' && Date.now() - typed.current.at > 600)) {
      e.preventDefault()
      if (open) pick(active)
      else show()
    } else if (e.key === 'Tab') {
      if (open) pick(active)
    } else if (e.key.length === 1) {
      const t = typed.current
      t.text = (Date.now() - t.at > 600 ? '' : t.text) + e.key.toLowerCase()
      t.at = Date.now()
      const found = options.findIndex(([, text]) => text.toLowerCase().startsWith(t.text))
      if (!open) show()
      if (found >= 0) setActive(found)
    }
  }

  return (
    <div className="select">
      <button
        ref={button}
        type="button"
        role="combobox"
        className="select-button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={key}
        onBlur={() => setOpen(false)}
      >
        <span className="select-value">
          <span>{options[chosen][1]}</span>
          {options.map(([v, text]) => <span key={v} aria-hidden="true">{text}</span>)}
        </span>
        <svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg>
      </button>
      {open && (
        // pressing the mouse here must not take the focus away from the button
        <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label} className="select-list" data-up={up} onMouseDown={(e) => e.preventDefault()}>
          {options.map(([v, text], i) => (
            <li key={v} id={`${id}-${i}`} role="option" aria-selected={i === chosen} data-active={i === active} onPointerMove={() => setActive(i)} onClick={() => pick(i)}>
              {text}
            </li>
          ))}
        </ul>
      )}
    </div>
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
