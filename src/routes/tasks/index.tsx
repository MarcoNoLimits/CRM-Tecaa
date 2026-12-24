import { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { TaskSection } from '../../components/tasks/task-list';
import { Button, EmptyState, Message, Page, PageHeader, Skeleton } from '../../components/ui';
import { useTasks } from '../../hooks/use-tasks';
import { t } from '../../lib/i18n';
import { groupTasks } from '../../lib/tasks';
import { useUIStore } from '../../stores/ui-store';

export default function TasksIndex() {
  const openDrawer = useUIStore((state) => state.openDrawer);
  const { data: tasks, isError, refetch } = useTasks();
  const groups = useMemo(() => groupTasks(tasks ?? []), [tasks]);
  const left = groups.late.length + groups.today.length + groups.later.length;

  return (
    <Page>
      <PageHeader title={t('Tasks')} subtitle={tasks && left > 0 && t('{count} task to do|{count} tasks to do', { count: left })}>
        <Button onClick={() => openDrawer('task')}>
          <Plus size={20} strokeWidth={1.5} aria-hidden />
          {t('New Task')}
        </Button>
      </PageHeader>

      {tasks ? (
        <>
          {tasks.length === 0 ? (
            <EmptyState title={t('No tasks yet')} description={t('Write down what you must not forget: a call, a delivery, a payment to collect.')} />
          ) : (
            left === 0 && <Message tone="success">{t('Everything is done.')}</Message>
          )}
          <TaskSection title={t('Overdue')} tasks={groups.late} late />
          <TaskSection title={t('Today')} tasks={groups.today} />
          <TaskSection title={t('Later')} tasks={groups.later} />
          <TaskSection title={t('Finished tasks')} tasks={groups.done} first={3} />
        </>
      ) : isError ? (
        <>
          <Message tone="error">{t('The tasks could not be loaded. Check your connection.')}</Message>
          <Button variant="secondary" className="self-start" onClick={() => refetch()}>
            {t('Try again')}
          </Button>
        </>
      ) : (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4, 5].map((row) => (
            <Skeleton key={row} className="h-16" />
          ))}
        </div>
      )}
    </Page>
  );
}
