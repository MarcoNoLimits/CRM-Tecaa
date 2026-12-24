import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { t } from '../../lib/i18n';
import { useReturnFocus } from './return-focus';

// ─── Root ─────────────────────────────────────────────────────────────────────

export const DialogRoot = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogPortal = RadixDialog.Portal;
export const DialogClose = RadixDialog.Close;

// ─── Overlay ─────────────────────────────────────────────────────────────────

export function DialogOverlay({ className }: { className?: string }) {
  return (
    <RadixDialog.Overlay
      className={cn(
        'fixed inset-0 z-50 bg-black/40',
        className,
      )}
    />
  );
}

// ─── Content ─────────────────────────────────────────────────────────────────

interface DialogContentProps {
  children: React.ReactNode;
  className?: string;
}

export function DialogContent({ children, className }: DialogContentProps) {
  const { remember, onCloseAutoFocus } = useReturnFocus();
  return (
    <RadixDialog.Portal>
      <DialogOverlay />
      <RadixDialog.Content
        onCloseAutoFocus={onCloseAutoFocus}
        className={cn(
          'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2',
          'max-h-dvh w-full max-w-md overflow-y-auto overscroll-contain border bg-bg-surface',
          className,
        )}
      >
        {remember}
        {children}
        <RadixDialog.Close
          className="absolute right-2 top-2 flex size-11 items-center justify-center hover:bg-bg-surface-2"
          aria-label={t('Close')}
        >
          <X size={20} strokeWidth={1.5} aria-hidden />
        </RadixDialog.Close>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

// ─── Header ──────────────────────────────────────────────────────────────────

export function DialogHeader({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('px-6 pb-4 pr-14 pt-6', className)}>{children}</div>;
}

// ─── Title ───────────────────────────────────────────────────────────────────

export function DialogTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <RadixDialog.Title className={cn('type-title', className)}>
      {children}
    </RadixDialog.Title>
  );
}

// ─── Description ─────────────────────────────────────────────────────────────

export function DialogDescription({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <RadixDialog.Description className={cn('type-small mt-1 text-text-tertiary', className)}>
      {children}
    </RadixDialog.Description>
  );
}

// ─── Footer ──────────────────────────────────────────────────────────────────

export function DialogFooter({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-end gap-3 px-6 pb-6 pt-2', className)}>
      {children}
    </div>
  );
}
