import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ActivitySection } from '../../components/activities/activity-list';
import { kinds } from '../../components/activities/types';
import { Button, EmptyState, Message, Page, PageHeader, Segmented, Skeleton } from '../../components/ui';
import { useActivities } from '../../hooks/use-activities';
import { t } from '../../lib/i18n';
import { splitActivities } from '../../lib/tasks';
import { useUIStore } from '../../stores/ui-store';
import type { Activity } from '../../types/schema';

export default function ActivitiesIndex() {
  const openDrawer = useUIStore((state) => state.openDrawer);
  const [type, setType] = useState<Activity['type'] | 'all'>('all');
  const { data: activities, isError, refetch } = useActivities();
  const { planned, past } = useMemo(
    () => splitActivities((activities ?? []).filter((activity) => type === 'all' || activity.type === type)),
    [activities, type],
  );

  return (
    <Page>
      <PageHeader title={t('Activities')}>
        <Button onClick={() => openDrawer('activity')}>
          <Plus size={20} strokeWidth={1.5} aria-hidden />
          {t('Log an activity')}
        </Button>
      </PageHeader>

      {activities ? (
        activities.length === 0 ? (
          <EmptyState title={t('No activities yet')} description={t('Log a call, email, meeting, or note.')} />
        ) : (
          <>
            <Segmented
              label={t('Type of activity')}
              className="max-w-[720px]"
              value={type}
              onChange={setType}
              options={[{ value: 'all', label: t('All') }, ...kinds.map(([value, { name }]) => ({ value, label: t(name) }))]}
            />
            {planned.length + past.length === 0 && <p>{t('Nothing of this type yet.')}</p>}
            {/* The key brings each list back to its first page when the type changes. */}
            <ActivitySection key={`planned-${type}`} title={t('Planned')} activities={planned} planned />
            <ActivitySection key={`past-${type}`} title={t('History')} activities={past} />
          </>
        )
      ) : isError ? (
        <>
          <Message tone="error">{t('Failed to load activities.')}</Message>
          <Button variant="secondary" className="self-start" onClick={() => refetch()}>
            {t('Try again')}
          </Button>
        </>
      ) : (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4, 5].map((row) => (
            <Skeleton key={row} className="h-20" />
          ))}
        </div>
      )}
    </Page>
  );
}
