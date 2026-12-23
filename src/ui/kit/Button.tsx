import type { ComponentPropsWithRef } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'paper'
type Size = 'md' | 'lg' | 'icon'

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap select-none ' +
  'transition-[background-color,color,scale] duration-150 ease-out enabled:active:scale-[0.96] [&:is(a)]:active:scale-[0.96] ' +
  'disabled:cursor-not-allowed disabled:opacity-45 [-webkit-tap-highlight-color:transparent]'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'bg-surface-raised text-text shadow-ring hover:bg-surface-hover',
  /** For buttons sitting on light card stock. */
  paper: 'text-card-ink underline decoration-1 underline-offset-4 hover:bg-deed-shade',
  ghost: 'text-text-muted hover:bg-surface-raised hover:text-text',
}

const SIZES: Record<Size, string> = {
  md: 'min-h-11 px-4 text-small',
  lg: 'min-h-12 px-6 text-body short:min-h-11',
  icon: 'size-11 shrink-0 text-lead',
}

interface StyleProps {
  variant?: Variant
  size?: Size
  className?: string
}

export function buttonClasses({ variant = 'secondary', size = 'md', className = '' }: StyleProps) {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`
}

export function Button({ variant, size, className, type = 'button', ...rest }: StyleProps & ComponentPropsWithRef<'button'>) {
  return <button type={type} className={buttonClasses({ variant, size, className })} {...rest} />
}

type IconButtonProps = Omit<ComponentPropsWithRef<'button'>, 'aria-label'> & { label: string; variant?: Variant }

export function IconButton({ label, variant = 'ghost', ...rest }: IconButtonProps) {
  return <Button size="icon" variant={variant} aria-label={label} title={label} {...rest} />
}
