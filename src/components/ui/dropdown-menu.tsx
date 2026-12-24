import * as RadixDropdown from '@radix-ui/react-dropdown-menu';
import { cn } from '../../lib/utils';

// ─── Root & Trigger ──────────────────────────────────────────────────────────

export const DropdownMenuRoot = RadixDropdown.Root;
export const DropdownMenuTrigger = RadixDropdown.Trigger;
export const DropdownMenuGroup = RadixDropdown.Group;
export const DropdownMenuSub = RadixDropdown.Sub;
export const DropdownMenuSubTrigger = RadixDropdown.SubTrigger;
export const DropdownMenuSubContent = RadixDropdown.SubContent;
export const DropdownMenuRadioGroup = RadixDropdown.RadioGroup;

// ─── Content ─────────────────────────────────────────────────────────────────

interface DropdownMenuContentProps {
  children: React.ReactNode;
  className?: string;
  sideOffset?: number;
  align?: 'start' | 'center' | 'end';
}

export function DropdownMenuContent({
  children,
  className,
  sideOffset = 4,
  align = 'start',
}: DropdownMenuContentProps) {
  return (
    <RadixDropdown.Portal>
      <RadixDropdown.Content
        sideOffset={sideOffset}
        align={align}
        className={cn(
          'z-[100] max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-[10rem] max-w-[calc(100vw-2rem)] overflow-y-auto',
          'border border-border-strong bg-bg-surface',
          className,
        )}
      >
        {children}
      </RadixDropdown.Content>
    </RadixDropdown.Portal>
  );
}

// ─── Item ─────────────────────────────────────────────────────────────────────

interface DropdownMenuItemProps {
  children: React.ReactNode;
  className?: string;
  onSelect?: (event: Event) => void;
  destructive?: boolean;
  disabled?: boolean;
  inset?: boolean;
}

export function DropdownMenuItem({
  children,
  className,
  onSelect,
  destructive = false,
  disabled = false,
  inset = false,
}: DropdownMenuItemProps) {
  return (
    <RadixDropdown.Item
      onSelect={onSelect}
      disabled={disabled}
      className={cn(
        'flex min-h-11 cursor-default select-none items-center gap-2 px-3 py-2',
        'text-base transition-colors',
        'focus:outline focus:outline-2 focus:-outline-offset-2 focus:outline-accent',
        destructive
          ? 'text-error hover:bg-error-soft focus:bg-error-soft'
          : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary focus:bg-bg-hover focus:text-text-primary',
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        inset && 'pl-8',
        className,
      )}
    >
      {children}
    </RadixDropdown.Item>
  );
}

// ─── Separator ───────────────────────────────────────────────────────────────

export function DropdownMenuSeparator({ className }: { className?: string }) {
  return (
    <RadixDropdown.Separator className={cn('h-px bg-border-default', className)} />
  );
}

// ─── Label ───────────────────────────────────────────────────────────────────

export function DropdownMenuLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <RadixDropdown.Label
      className={cn('type-small px-3 py-2 text-text-tertiary', className)}
    >
      {children}
    </RadixDropdown.Label>
  );
}
