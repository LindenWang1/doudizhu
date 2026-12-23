import type { ComponentPropsWithRef } from 'react'

const FIELD =
  'min-h-11 w-full min-w-0 rounded-control bg-page/60 px-3 text-body text-text shadow-[0_0_0_1.5px_var(--color-line)] placeholder:text-text-faint'

export function Field({ className = '', ...rest }: ComponentPropsWithRef<'input'>) {
  return <input className={`${FIELD} ${className}`} {...rest} />
}
