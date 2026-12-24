import { useState } from 'react';
import { Button, Checkbox, Tag } from '../ui';
import { useUpdateTask } from '../../hooks/use-tasks';
import { shortDate } from '../../lib/dates';
import { fullName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { useUIStore } from '../../stores/ui-store';
import type { TaskWithAssignee } from '../../types/schema';

const PAGE = 20;

const priorityName = (priority: TaskWithAssignee['priority']) =>
  ({ urgent: t('Urgent'), high: t('High priority'), medium: t('Medium priority'), low: t('Low priority') })[priority];

function TaskRow({ task, late }: { task: TaskWithAssignee; late: boolean }) {
  const openDrawer = useUIStore((state) => state.openDrawer);
  const update = useUpdateTask();
  const done = task.status === 'done';
  const closed = done || task.status === 'cancelled';
  const who = task.contacts ? fullName(task.contacts) : task.companies?.name;

  return (
    <li className="flex items-start gap-4 border-b p-4 last:border-b-0">
      <span className="flex h-11 items-center">
        <Checkbox
          checked={done}
          aria-label={done ? t('Not done after all: {task}', { task: task.title }) : t('Done: {task}', { task: task.title })}
          onCheckedChange={(checked) => update.mutate({ id: task.id, status: checked ? 'done' : 'todo' })}
        />
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
        <button
          type="button"
          onClick={() => openDrawer('task', task.id)}
          className="min-h-11 min-w-0 flex-[1_1_260px] text-left hover:text-accent"
        >
          <span className={cn('block break-words', closed ? 'text-text-tertiary line-through' : 'font-semibold')}>{task.title}</span>
          {who && <span className="type-small block break-words text-text-tertiary">{who}</span>}
          {task.description && !closed && <span className="type-small line-clamp-2 text-text-tertiary">{task.description}</span>}
        </button>
        {update.isError && (
          <span role="alert" className="type-small text-error">
            {t('Couldn\'t save. Try again.')}
          </span>
        )}
        <span className="type-small flex flex-wrap items-center gap-x-4 gap-y-1 text-text-tertiary">
          {task.status === 'in_progress' && <span>{t('In progress')}</span>}
          {task.status === 'cancelled' && <span>{t('Cancelled')}</span>}
          {!closed &&
            (task.priority === 'urgent' || task.priority === 'high' ? (
              <Tag tone={task.priority === 'urgent' ? 'red' : 'amber'}>{priorityName(task.priority)}</Tag>
            ) : (
              <span>{priorityName(task.priority)}</span>
            ))}
          {task.due_date && <span className={cn('sm:min-w-16 sm:text-right', late && 'text-error')}>{shortDate(task.due_date)}</span>}
        </span>
      </div>
    </li>
  );
}

export function TaskSection({ title, tasks, late = false, first = 10 }: { title: string; tasks: TaskWithAssignee[]; late?: boolean; first?: number }) {
  const [shown, setShown] = useState(first);
  if (tasks.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="type-label">
        {title} <span className="type-small text-text-tertiary">{tasks.length}</span>
      </h2>
      <ul className="border">
        {tasks.slice(0, shown).map((task) => (
          <TaskRow key={task.id} task={task} late={late} />
        ))}
      </ul>
      {tasks.length > shown && (
        <Button variant="ghost" className="self-start" onClick={() => setShown(shown + PAGE)}>
          {t('Show more')}
        </Button>
      )}
    </section>
  );
}
