import { useId, type ReactNode } from 'react'

interface ChoiceProps<T extends string> {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  labelHidden?: boolean
}

/** Pick one of a few. Real radio buttons underneath, so arrow keys and screen readers just work. */
export function Choice<T extends string>({ label, value, options, onChange, labelHidden = false }: ChoiceProps<T>) {
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className={labelHidden ? 'sr-only' : 'mb-2 text-small text-text-muted'}>{label}</legend>
      <div className="flex gap-1 rounded-control bg-page/60 p-1 shadow-ring">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-[0.375rem] px-3 text-center text-small text-text-muted transition-[background-color,color] duration-150 hover:text-text has-checked:bg-surface-hover has-checked:font-medium has-checked:text-text has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

interface SwitchProps {
  label: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
}

export function Switch({ label, checked, onChange }: SwitchProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-body">
      {label}
      <span className="relative inline-flex h-7 w-12 shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer absolute inset-0 z-10 cursor-pointer appearance-none rounded-full"
        />
        <span className="absolute inset-0 rounded-full bg-page shadow-[0_0_0_1.5px_var(--color-text-faint)] transition-[background-color] duration-150 peer-checked:bg-accent peer-checked:shadow-none" />
        <span className="absolute top-1 left-1 size-5 rounded-full bg-text-muted transition-[translate,background-color] duration-150 ease-out peer-checked:translate-x-5 peer-checked:bg-on-accent" />
      </span>
    </label>
  )
}
