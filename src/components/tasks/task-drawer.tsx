import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Button,
  ConfirmButton,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
  Field,
  Input,
  Message,
  NativeSelect,
  Segmented,
  Skeleton,
  Textarea,
} from '../ui';
import { type Customer, CustomerPicker } from '../shop/customer-picker';
import { useCompany } from '../../hooks/use-companies';
import { useContact } from '../../hooks/use-contacts';
import { useCreateTask, useDeleteTask, useTask, useUpdateTask } from '../../hooks/use-tasks';
import { fullName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { dayToTimestamp, timestampToDay } from '../../lib/tasks';
import type { TaskWithAssignee } from '../../types/schema';

const schema = z.object({
  title: z.string().trim().min(1),
  due_date: z.string(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  status: z.enum(['todo', 'in_progress', 'done', 'cancelled']),
  description: z.string(),
});
type FormValues = z.infer<typeof schema>;

interface TaskDrawerProps {
  open: boolean;
  onClose: () => void;
  entityId?: string | null;
}

export function TaskDrawer({ open, onClose, entityId }: TaskDrawerProps) {
  const { data: task, isError } = useTask(entityId ?? '');
  const contact = useContact((entityId && task?.contact_id) || '');
  const company = useCompany((entityId && task?.company_id) || '');
  // isLoading is false for a customer that is not looked up.
  const ready = !entityId || (task && !contact.isLoading && !company.isLoading);
  const name = company.data?.name ?? (contact.data && fullName(contact.data));

  return (
    <DrawerRoot open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{entityId ? t('Edit task') : t('New task')}</DrawerTitle>
          <DrawerDescription>{t('Something to do, for you or for a customer.')}</DrawerDescription>
        </DrawerHeader>
        {ready ? (
          <TaskForm
            key={entityId ?? 'new'}
            task={entityId ? task : undefined}
            customer={entityId && task && name ? { contactId: task.contact_id, companyId: task.company_id, name } : null}
            onClose={onClose}
          />
        ) : (
          <DrawerBody>
            {isError ? (
              <Message tone="error">{t('The tasks could not be loaded. Check your connection.')}</Message>
            ) : (
              <Skeleton className="h-64" />
            )}
          </DrawerBody>
        )}
      </DrawerContent>
    </DrawerRoot>
  );
}

function TaskForm({ task, customer: linked, onClose }: { task?: TaskWithAssignee; customer: Customer | null; onClose: () => void }) {
  const create = useCreateTask();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const [customer, setCustomer] = useState(linked);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: task?.title ?? '',
      due_date: timestampToDay(task?.due_date),
      priority: task?.priority ?? 'medium',
      status: task?.status ?? 'todo',
      description: task?.description ?? '',
    },
  });
  const saving = create.isPending || update.isPending || remove.isPending;

  const save = (values: FormValues) => {
    const changes = {
      ...values,
      description: values.description.trim() || null,
      due_date: values.due_date ? dayToTimestamp(values.due_date) : null,
      contact_id: customer?.contactId ?? null,
      company_id: customer?.companyId ?? null,
    };
    if (task) update.mutate({ id: task.id, ...changes }, { onSuccess: onClose });
    else create.mutate(changes, { onSuccess: onClose });
  };

  return (
    <>
      <DrawerBody className="flex flex-col gap-5">
        <form id="task-form" onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-5">
          <Field label={t('What needs doing')} error={errors.title && t('Write what needs doing.')}>
            <Input placeholder={t('Call back about the order')} {...register('title')} />
          </Field>
          <Field label={t('Due on')}>
            <Input type="date" {...register('due_date')} />
          </Field>
          <Controller
            name="priority"
            control={control}
            render={({ field }) => (
              <div className="flex flex-col gap-2">
                <p className="type-label">{t('Priority')}</p>
                <Segmented
                  label={t('Priority')}
                  columns={4}
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    { value: 'low', label: t('Low') },
                    { value: 'medium', label: t('Medium') },
                    { value: 'high', label: t('High') },
                    { value: 'urgent', label: t('Urgent') },
                  ]}
                />
              </div>
            )}
          />
          {task && (
            <Field label={t('Status')}>
              <NativeSelect {...register('status')}>
                <option value="todo">{t('To do')}</option>
                <option value="in_progress">{t('In progress')}</option>
                <option value="done">{t('Done')}</option>
                <option value="cancelled">{t('Cancelled')}</option>
              </NativeSelect>
            </Field>
          )}
          <Field label={t('Notes')}>
            <Textarea {...register('description')} />
          </Field>
        </form>
        <div role="group" aria-label={t('Customer (optional)')} className="flex flex-col gap-2">
          <p className="type-label">{t('Customer (optional)')}</p>
          <CustomerPicker value={customer} onChange={setCustomer} />
        </div>
        {(create.isError || update.isError || remove.isError) && (
          <Message tone="error">{t('Nothing was saved. Check your connection and try again.')}</Message>
        )}
      </DrawerBody>
      <DrawerFooter>
        {task && (
          <ConfirmButton className="mr-auto" disabled={saving} onConfirm={() => remove.mutate(task.id, { onSuccess: onClose })} />
        )}
        {!task && (
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
        )}
        <Button type="submit" form="task-form" isLoading={create.isPending || update.isPending}>
          {t('Save')}
        </Button>
      </DrawerFooter>
    </>
  );
}
