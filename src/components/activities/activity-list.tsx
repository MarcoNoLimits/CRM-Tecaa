import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Checkbox, ConfirmButton } from '../ui';
import { useDeleteActivity, useUpdateActivity } from '../../hooks/use-activities';
import { relativeDay, timeOf } from '../../lib/dates';
import { fullName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { activityDate } from '../../lib/tasks';
import type { ActivityWithRelations } from '../../types/schema';
import { ACTIVITY_KINDS } from './types';

const PAGE = 20;

function Person({ activity: { contacts, companies } }: { activity: ActivityWithRelations }) {
  const to = contacts ? `/contacts/${contacts.id}` : companies && `/companies/${companies.id}`;
  if (!to) return null;
  return (
    <Link to={to} className="link -my-3 inline-block break-words py-3">
      {contacts ? fullName(contacts) : companies?.name}
    </Link>
  );
}

function ActivityRow({ activity, planned }: { activity: ActivityWithRelations; planned: boolean }) {
  const update = useUpdateActivity();
  const remove = useDeleteActivity();
  const { name, icon: Icon } = ACTIVITY_KINDS[activity.type];
  const date = activityDate(activity);

  return (
    <li className="flex items-start gap-4 border-b p-4 last:border-b-0">
      {planned ? (
        <Checkbox
          className="mt-2.5"
          checked={false}
          aria-label={t('Done: {task}', { task: activity.subject })}
          onCheckedChange={() => update.mutate({ id: activity.id, completed_at: new Date().toISOString() })}
        />
      ) : (
        <Icon size={24} strokeWidth={1.5} className="mt-2.5 shrink-0 text-text-tertiary" aria-hidden />
      )}
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-6 gap-y-1">
        <div className="min-w-0 flex-[1_1_260px]">
          <p className="break-words font-semibold">{activity.subject}</p>
          <p className="type-small flex flex-wrap gap-x-3 text-text-tertiary">
            <span>{t(name)}</span>
            <Person activity={activity} />
          </p>
          {activity.description && <p className="type-small mt-1 break-words">{activity.description}</p>}
        </div>
        <p className="type-small text-text-tertiary">
          {relativeDay(date)}, {timeOf(date)}
        </p>
        {(update.isError || remove.isError) && (
          <p role="alert" className="type-small w-full text-error">
            {t('Couldn\'t save. Try again.')}
          </p>
        )}
      </div>
      <ConfirmButton
        label=""
        quiet
        disabled={remove.isPending}
        className="border-transparent px-3"
        onConfirm={() => remove.mutate(activity.id)}
      />
    </li>
  );
}

export function ActivitySection({ title, activities, planned = false }: { title: string; activities: ActivityWithRelations[]; planned?: boolean }) {
  const [shown, setShown] = useState(planned ? 5 : PAGE);
  if (activities.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="type-label">
        {title} <span className="type-small text-text-tertiary">{activities.length}</span>
      </h2>
      <ul className="border">
        {activities.slice(0, shown).map((activity) => (
          <ActivityRow key={activity.id} activity={activity} planned={planned} />
        ))}
      </ul>
      {activities.length > shown && (
        <Button variant="ghost" className="self-start" onClick={() => setShown(shown + PAGE)}>
          {t('Show more')}
        </Button>
      )}
    </section>
  );
}
