import { useState } from 'react';
import { t } from '../../lib/i18n';
import { Button } from '../ui';

/** Shows the first `step` items, and as many again at each press. */
export function ShowMore<T>({ items, step, children }: { items: T[]; step: number; children: (shown: T[]) => React.ReactNode }) {
  const [limit, setLimit] = useState(step);
  return (
    <>
      {children(items.slice(0, limit))}
      {items.length > limit && (
        <Button variant="secondary" className="self-start" onClick={() => setLimit(limit + step)}>
          {t('Show more')}
        </Button>
      )}
    </>
  );
}
