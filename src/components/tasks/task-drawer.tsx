import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckSquare, Calendar, Flag } from 'lucide-react';
import {
  DrawerRoot,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
} from '../ui/drawer';
import { Button, Input } from '../ui';
import { ConfirmButton } from '../ui/confirm-button';
import { useCreateTask, useDeleteTask, useTask, useUpdateTask } from '../../hooks/use-tasks';
import { useContacts } from '../../hooks/use-contacts';
import { useCompanies } from '../../hooks/use-companies';
import { cn } from '../../lib/utils';
import { t } from '../../lib/i18n';

const schema = z.object({
  title: z.string().min(1, 'Task title is required'),
  description: z.string().optional(),
  status: z.enum(['todo', 'in_progress', 'done', 'cancelled']).default('todo'),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).default('medium'),
  due_date: z.string().optional(),
  contact_id: z.string().optional(),
  company_id: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const PRIORITY_COLORS: Record<string, string> = {
  urgent: 'text-error',
  high: 'text-warning',
  medium: 'text-accent',
  low: 'text-text-quaternary',
};

interface TaskDrawerProps {
  open: boolean;
  onClose: () => void;
  entityId?: string | null;
}

const EMPTY: FormValues = {
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  due_date: '',
  contact_id: '',
  company_id: '',
};

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-[510] text-text-secondary">{label}</label>
      {children}
      {error && <p className="text-xs text-error">{t(error)}</p>}
    </div>
  );
}

export function TaskDrawer({ open, onClose, entityId }: TaskDrawerProps) {
  const isEdit = Boolean(entityId);
  const { data: existing } = useTask(entityId ?? '');
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const { data: contacts } = useContacts();
  const { data: companies } = useCompanies();
  const createTask = useCreateTask();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (isEdit && existing) {
      reset({
        title: existing.title,
        description: existing.description ?? '',
        status: existing.status,
        priority: existing.priority,
        due_date: existing.due_date ? existing.due_date.slice(0, 10) : '',
        contact_id: existing.contact_id ?? '',
        company_id: existing.company_id ?? '',
      });
    } else if (!isEdit) {
      reset(EMPTY);
    }
  }, [isEdit, existing, reset]);

  const onSubmit = async (values: FormValues) => {
    const payload = {
      title: values.title,
      description: values.description || null,
      priority: values.priority,
      due_date: values.due_date ? new Date(values.due_date).toISOString() : null,
      contact_id: values.contact_id || null,
      company_id: values.company_id || null,
      status: values.status,
    };
    if (entityId) await updateTask.mutateAsync({ id: entityId, ...payload });
    else await createTask.mutateAsync(payload);
    reset(EMPTY);
    onClose();
  };

  return (
    <DrawerRoot open={open} onOpenChange={(v) => !v && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-radius-lg bg-accent/10 flex items-center justify-center">
              <CheckSquare size={16} className="text-accent" />
            </div>
            <div>
              <DrawerTitle>{isEdit ? t('Edit Task') : t('New Task')}</DrawerTitle>
              <DrawerDescription>
                {isEdit ? t('Update task details') : t('Create a new task to track your work')}
              </DrawerDescription>
            </div>
          </div>
        </DrawerHeader>

        <DrawerBody>
          <form id="task-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Field label={t('Title')} error={errors.title?.message}>
              <Input
                placeholder={t('Send follow-up email to Sarah')}
                {...register('title')}
              />
            </Field>

            <Field label={t('Description')} error={errors.description?.message}>
              <textarea
                placeholder={t('Additional context…')}
                rows={3}
                className={cn(
                  'w-full px-3 py-2 bg-bg-surface border border-border-default rounded-radius-md',
                  'text-sm text-text-primary placeholder:text-text-quaternary resize-none',
                  'focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent',
                )}
                {...register('description')}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t('Priority')} error={errors.priority?.message}>
                <div className="relative">
                  <Flag size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${PRIORITY_COLORS['medium']}`} />
                  <select
                    {...register('priority')}
                    className={cn(
                      'w-full pl-8 pr-3 py-2 bg-bg-surface border border-border-default rounded-radius-md',
                      'text-sm text-text-primary appearance-none focus:outline-none focus:ring-2 focus:ring-accent',
                    )}
                  >
                    <option value="urgent">{t('Urgent')}</option>
                    <option value="high">{t('High')}</option>
                    <option value="medium">{t('Medium')}</option>
                    <option value="low">{t('Low')}</option>
                  </select>
                </div>
              </Field>

              <Field label={t('Due Date')} error={errors.due_date?.message}>
                <div className="relative">
                  <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-quaternary pointer-events-none" />
                  <Input type="date" className="pl-8" {...register('due_date')} />
                </div>
              </Field>
            </div>

            <Field label={t('Status')} error={errors.status?.message}>
              <select
                {...register('status')}
                className={cn(
                  'w-full px-3 py-2 bg-bg-surface border border-border-default rounded-radius-md',
                  'text-sm text-text-primary appearance-none focus:outline-none focus:ring-2 focus:ring-accent',
                )}
              >
                <option value="todo">{t('To do')}</option>
                <option value="in_progress">{t('In progress')}</option>
                <option value="done">{t('Done')}</option>
                <option value="cancelled">{t('Cancelled')}</option>
              </select>
            </Field>

            <Field label={t('Customer')} error={errors.contact_id?.message}>
              <select
                {...register('contact_id')}
                className={cn(
                  'w-full px-3 py-2 bg-bg-surface border border-border-default rounded-radius-md',
                  'text-sm text-text-primary appearance-none focus:outline-none focus:ring-2 focus:ring-accent',
                )}
              >
                <option value="">{t('No customer')}</option>
                {(contacts ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.first_name} {c.last_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('Company')} error={errors.company_id?.message}>
              <select
                {...register('company_id')}
                className={cn(
                  'w-full px-3 py-2 bg-bg-surface border border-border-default rounded-radius-md',
                  'text-sm text-text-primary appearance-none focus:outline-none focus:ring-2 focus:ring-accent',
                )}
              >
                <option value="">{t('No company')}</option>
                {(companies ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
          </form>
        </DrawerBody>

        <DrawerFooter>
          {entityId && (
            <ConfirmButton
              className="mr-auto"
              onConfirm={() => deleteTask.mutate(entityId, { onSuccess: onClose })}
            />
          )}
          <Button variant="ghost" size="sm" onClick={onClose}>{t('Cancel')}</Button>
          <Button
            variant="primary"
            size="sm"
            type="submit"
            form="task-form"
            disabled={isSubmitting}
          >
            {isSubmitting ? t('Saving…') : isEdit ? t('Save Changes') : t('Create Task')}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </DrawerRoot>
  );
}
