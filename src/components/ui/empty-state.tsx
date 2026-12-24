import type { LucideIcon } from 'lucide-react';
import { Button } from './button';

export interface EmptyStateProps {
  icon?: LucideIcon;
  /** What is missing: 'No products yet.' */
  title: string;
  /** What to do about it. */
  description?: string;
  action?: { label: string; onClick: () => void; icon?: LucideIcon };
}

/** Says there is nothing yet, then what to do. */
export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-3 border p-4 sm:p-6">
      <div className="flex items-start gap-3">
        {Icon && <Icon size={24} strokeWidth={1.5} className="shrink-0 text-text-tertiary" aria-hidden />}
        <div>
          <p className="type-label">{title}</p>
          {description && <p className="max-w-prose text-text-tertiary">{description}</p>}
        </div>
      </div>
      {action && (
        <Button variant="secondary" onClick={action.onClick}>
          {action.icon && <action.icon size={20} strokeWidth={1.5} aria-hidden />}
          {action.label}
        </Button>
      )}
    </div>
  );
}
