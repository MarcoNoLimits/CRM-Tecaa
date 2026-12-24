import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Message } from '../ui';

/** What the last tap or scan did. */
export interface SaleNotice {
  tone: 'success' | 'warning';
  text: string;
  /** Where to fix it. */
  link?: { to: string; label: string };
}

export function Notice({ notice, className }: { notice: SaleNotice; className?: string }) {
  return (
    <Message tone={notice.tone} className={className}>
      <div className="flex flex-wrap items-center gap-x-4">
        <span className="flex min-w-0 items-center gap-2 font-semibold">
          {notice.tone === 'success' && <Check size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />}
          <span className="min-w-0 break-words">{notice.text}</span>
        </span>
        {notice.link && (
          <Link to={notice.link.to} className="-my-2 inline-block py-2.5 text-warning underline underline-offset-2 hover:text-text-primary">
            {notice.link.label}
          </Link>
        )}
      </div>
    </Message>
  );
}
