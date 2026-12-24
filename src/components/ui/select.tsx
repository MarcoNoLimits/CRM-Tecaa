import * as RadixSelect from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { fieldLook } from './input';

// ─── Root & Value ─────────────────────────────────────────────────────────────

export const SelectRoot = RadixSelect.Root;
export const SelectValue = RadixSelect.Value;
export const SelectGroup = RadixSelect.Group;
export const SelectLabel = RadixSelect.Label;

// ─── Trigger ─────────────────────────────────────────────────────────────────

export function SelectTrigger({ children, className, ...props }: RadixSelect.SelectTriggerProps) {
  return (
    <RadixSelect.Trigger
      className={cn(fieldLook, 'flex items-center justify-between gap-2 text-left data-[placeholder]:text-text-tertiary', className)}
      {...props}
    >
      {children}
      <RadixSelect.Icon>
        <ChevronDown size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
      </RadixSelect.Icon>
    </RadixSelect.Trigger>
  );
}

// ─── Content ─────────────────────────────────────────────────────────────────

interface SelectContentProps {
  children: React.ReactNode;
  className?: string;
  position?: 'item-aligned' | 'popper';
}

export function SelectContent({ children, className, position = 'popper' }: SelectContentProps) {
  return (
    <RadixSelect.Portal>
      <RadixSelect.Content
        position={position}
        sideOffset={4}
        className={cn(
          'z-[100] min-w-[max(8rem,var(--radix-select-trigger-width))] max-w-[calc(100vw-2rem)] overflow-hidden',
          'border border-border-strong bg-bg-surface',
          className,
        )}
      >
        <RadixSelect.Viewport className="max-h-[min(20rem,var(--radix-select-content-available-height))]">{children}</RadixSelect.Viewport>
      </RadixSelect.Content>
    </RadixSelect.Portal>
  );
}

// ─── Item ─────────────────────────────────────────────────────────────────────

interface SelectItemProps {
  value: string;
  children: React.ReactNode;
  className?: string;
}

export function SelectItem({ value, children, className }: SelectItemProps) {
  return (
    <RadixSelect.Item
      value={value}
      className={cn(
        'relative flex min-h-11 cursor-default select-none items-center gap-2 py-2 pl-9 pr-3',
        'text-base',
        'hover:bg-bg-hover hover:text-text-primary',
        'focus:bg-bg-hover focus:text-text-primary',
        'focus:outline focus:outline-2 focus:-outline-offset-2 focus:outline-accent',
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className,
      )}
    >
      <span className="absolute left-2.5 flex size-5 items-center justify-center">
        <RadixSelect.ItemIndicator>
          <Check size={20} strokeWidth={1.5} className="text-accent" aria-hidden />
        </RadixSelect.ItemIndicator>
      </span>
      <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
    </RadixSelect.Item>
  );
}

// ─── Separator ───────────────────────────────────────────────────────────────

export function SelectSeparator({ className }: { className?: string }) {
  return (
    <RadixSelect.Separator className={cn('h-px bg-border-default', className)} />
  );
}
