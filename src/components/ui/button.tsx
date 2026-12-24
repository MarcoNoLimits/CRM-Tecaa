import { LoaderCircle } from 'lucide-react';
import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '../../lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover hover:text-on-accent',
  secondary: 'border-border-strong bg-bg-surface text-text-primary hover:bg-bg-surface-2 hover:text-text-primary',
  ghost: 'border-transparent text-accent hover:bg-accent-soft hover:text-accent',
  danger: 'border-error bg-bg-surface text-error hover:bg-error-soft hover:text-error',
};

/** All are at least 44px tall. `sm` is only narrower; `lg` is for the one final action of a screen. */
const SIZES: Record<Size, string> = {
  sm: 'min-h-11 px-3 py-2 text-sm',
  md: 'min-h-11 px-5 py-[9px] text-base',
  lg: 'min-h-14 px-5 py-3 text-base',
};

const look = (variant: Variant, size: Size, className?: string) =>
  cn(
    'inline-flex items-center justify-center gap-2 border font-semibold no-underline transition-colors',
    'disabled:cursor-not-allowed disabled:border-bg-surface-2 disabled:bg-bg-surface-2 disabled:text-text-tertiary',
    VARIANTS[variant],
    SIZES[size],
    className,
  );

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** One `primary` (green) per screen: what the shopkeeper came to do. */
  variant?: Variant;
  size?: Size;
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading = false, disabled, type = 'button', children, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={look(variant, size, className)}
      {...props}
    >
      {isLoading && <LoaderCircle size={20} strokeWidth={1.5} className="shrink-0 animate-spin" aria-hidden />}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';

/** A link that looks like a button. */
function ButtonLink({ variant = 'primary', size = 'md', className, ...props }: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={look(variant, size, className)} {...props} />;
}

export { Button, ButtonLink };
