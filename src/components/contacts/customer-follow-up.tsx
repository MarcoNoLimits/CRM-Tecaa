import { useState } from 'react';
import { useActivities, useCreateActivity } from '../../hooks/use-activities';
import { useCustomerLeads, useCustomerTasks, type CustomerLink } from '../../hooks/use-customer-links';
import { daysLate, relativeDay, shortDate } from '../../lib/dates';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { useUIStore } from '../../stores/ui-store';
import type { TaskWithAssignee } from '../../types/schema';
import { Button, Field, Input, Message, Section, Skeleton, Tag } from '../ui';
import { LoadError } from './load-error';
import { ShowMore } from './show-more';

/** Leads, tasks and notes about one customer. Leads and tasks only appear when there are some. */
export function CustomerFollowUp({ link }: { link: CustomerLink }) {
  return (
    <>
      <Leads link={link} />
      <Tasks link={link} />
      <Notes link={link} />
    </>
  );
}

function Leads({ link }: { link: CustomerLink }) {
  const leads = useCustomerLeads(link);
  const openDrawer = useUIStore((state) => state.openDrawer);
  if (leads.isError && !leads.data) return <LoadError text={t("Couldn't load the leads. Check your connection.")} onRetry={leads.refetch} />;
  if (!leads.data?.length) return null;
  return (
    <Section title={t('Leads')}>
      <ShowMore items={leads.data} step={5}>
        {(shown) => (
          <ul className="border-t">
            {shown.map((lead) => (
              <Row
                key={lead.id}
                title={lead.title}
                detail={lead.value == null ? null : money(lead.value)}
                tag={
                  lead.pipeline_stages && (
                    <Tag tone={lead.pipeline_stages.outcome === 'won' ? 'green' : 'purple'}>{lead.pipeline_stages.name}</Tag>
                  )
                }
                onOpen={() => openDrawer('deal', lead.id)}
              />
            ))}
          </ul>
        )}
      </ShowMore>
    </Section>
  );
}

function Tasks({ link }: { link: CustomerLink }) {
  const tasks = useCustomerTasks(link);
  const openDrawer = useUIStore((state) => state.openDrawer);
  if (tasks.isError && !tasks.data) return <LoadError text={t("Couldn't load the tasks. Check your connection.")} onRetry={tasks.refetch} />;
  if (!tasks.data?.length) return null;
  return (
    <Section title={t('Tasks')}>
      <ShowMore items={tasks.data} step={5}>
        {(shown) => (
          <ul className="border-t">
            {shown.map((task) => (
              <Row
                key={task.id}
                title={task.title}
                detail={task.due_date && t('For {date}', { date: shortDate(task.due_date) })}
                tag={<TaskTag task={task} />}
                onOpen={() => openDrawer('task', task.id)}
              />
            ))}
          </ul>
        )}
      </ShowMore>
    </Section>
  );
}

function TaskTag({ task }: { task: TaskWithAssignee }) {
  if (task.status === 'done') return <Tag tone="grey">{t('Done')}</Tag>;
  if (task.due_date && daysLate(task.due_date) > 0) return <Tag tone="red">{t('Overdue')}</Tag>;
  return <Tag tone="grey">{task.status === 'in_progress' ? t('In progress') : t('To do')}</Tag>;
}

interface RowProps {
  title: string;
  detail: string | null;
  tag: React.ReactNode;
  onOpen: () => void;
}

function Row({ title, detail, tag, onOpen }: RowProps) {
  return (
    <li className="border-b">
      <button type="button" onClick={onOpen} className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left hover:bg-bg-hover">
        <span className="min-w-0">
          <span className="type-label block [overflow-wrap:anywhere]">{title}</span>
          {detail && <span className="type-small block text-text-tertiary">{detail}</span>}
        </span>
        <span className="shrink-0">{tag}</span>
      </button>
    </li>
  );
}

function Notes({ link }: { link: CustomerLink }) {
  const activities = useActivities({ [link.column]: link.id });
  const create = useCreateActivity();
  const [text, setText] = useState('');

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    create.mutate({ type: 'note', subject: text.trim(), [link.column]: link.id }, { onSuccess: () => setText('') });
  };

  return (
    <Section title={t('Notes and activities')}>
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <Field label={t('Add a note')} className="flex-[1_1_240px]">
          <Input value={text} autoComplete="off" placeholder={t('For example: prefers to be called in the evening')} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Button type="submit" variant="secondary" isLoading={create.isPending} disabled={!text.trim()}>
          {t('Add')}
        </Button>
      </form>
      {create.isError && <Message tone="error">{t("Couldn't save. Try again.")}</Message>}
      {activities.data ? (
        activities.data.length > 0 && (
          <ShowMore items={activities.data} step={5}>
            {(shown) => (
              <ul className="border-t">
                {shown.map((activity) => (
                  <li key={activity.id} className="border-b py-3">
                    <p className="[overflow-wrap:anywhere]">{activity.subject}</p>
                    {activity.description && <p className="type-small [overflow-wrap:anywhere]">{activity.description}</p>}
                    <p className="type-small text-text-tertiary">
                      {relativeDay(activity.due_date ?? activity.created_at)}, {t(activity.type)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </ShowMore>
        )
      ) : activities.isError ? (
        <LoadError text={t("Couldn't load the notes. Check your connection.")} onRetry={activities.refetch} />
      ) : (
        <Skeleton className="h-32" />
      )}
    </Section>
  );
}
