import * as RadixTooltip from '@radix-ui/react-tooltip';
import { cn } from '../../lib/utils';

// ─── Provider ────────────────────────────────────────────────────────────────

export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return (
    <RadixTooltip.Provider delayDuration={300} skipDelayDuration={0}>
      {children}
    </RadixTooltip.Provider>
  );
}

// ─── Root & Trigger ──────────────────────────────────────────────────────────

export const TooltipRoot = RadixTooltip.Root;
export const TooltipTrigger = RadixTooltip.Trigger;

// ─── Content ─────────────────────────────────────────────────────────────────

interface TooltipContentProps {
  children: React.ReactNode;
  className?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  sideOffset?: number;
}

export function TooltipContent({
  children,
  className,
  side = 'top',
  sideOffset = 4,
}: TooltipContentProps) {
  return (
    <RadixTooltip.Portal>
      <RadixTooltip.Content
        side={side}
        sideOffset={sideOffset}
        className={cn(
          'z-[200] max-w-xs px-2.5 py-1.5',
          'border border-border-strong bg-bg-surface',
          'type-small',
          className,
        )}
      >
        {children}
        <RadixTooltip.Arrow className="fill-border-strong" />
      </RadixTooltip.Content>
    </RadixTooltip.Portal>
  );
}

// ─── Convenience Tooltip ─────────────────────────────────────────────────────

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
}

export function Tooltip({ content, children, side = 'top' }: TooltipProps) {
  return (
    <TooltipProvider>
      <TooltipRoot>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side={side}>{content}</TooltipContent>
      </TooltipRoot>
    </TooltipProvider>
  );
}
