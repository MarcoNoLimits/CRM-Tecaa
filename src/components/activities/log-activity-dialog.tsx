import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Button,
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
  Segmented,
  Textarea,
} from '../ui';
import { type Customer, CustomerPicker } from '../shop/customer-picker';
import { useCreateActivity } from '../../hooks/use-activities';
import { dayKey, timeOf } from '../../lib/dates';
import { t } from '../../lib/i18n';
import { kinds } from './types';

const schema = z.object({
  type: z.enum(['call', 'email', 'meeting', 'note']),
  subject: z.string().trim().min(1),
  when: z.string().min(1),
  description: z.string(),
});
type FormValues = z.infer<typeof schema>;

export function LogActivityDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <DrawerRoot open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('Log an activity')}</DrawerTitle>
          <DrawerDescription>{t('Keep track of what you said to a customer.')}</DrawerDescription>
        </DrawerHeader>
        <ActivityForm onClose={onClose} />
      </DrawerContent>
    </DrawerRoot>
  );
}

function ActivityForm({ onClose }: { onClose: () => void }) {
  const create = useCreateActivity();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'call', subject: '', when: `${dayKey()}T${timeOf(new Date())}`, description: '' },
  });

  const save = ({ when, ...values }: FormValues) => {
    const date = new Date(when);
    create.mutate(
      {
        ...values,
        description: values.description.trim() || null,
        due_date: date.toISOString(),
        // Something still to come is planned, the rest has happened.
        completed_at: date > new Date() ? null : date.toISOString(),
        contact_id: customer?.contactId ?? null,
        company_id: customer?.companyId ?? null,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <>
      <DrawerBody className="flex flex-col gap-5">
        {/* Outside the form, so that Enter in its search does not save the activity. */}
        <div role="group" aria-label={t('Customer')} className="flex flex-col gap-2">
          <p className="type-label">{t('Customer')}</p>
          <CustomerPicker value={customer} onChange={setCustomer} />
        </div>
        <form id="activity-form" onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-5">
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <div className="flex flex-col gap-2">
                <p className="type-label">{t('Type')}</p>
                <Segmented
                  label={t('Type of activity')}
                  columns={2}
                  value={field.value}
                  onChange={field.onChange}
                  options={kinds.map(([value, { name, icon }]) => ({ value, label: t(name), icon }))}
                />
              </div>
            )}
          />
          <Field label={t('Subject')} error={errors.subject && t('Write in a few words what it was about.')}>
            <Input placeholder={t('Asked for the price of a printer')} {...register('subject')} />
          </Field>
          <Field
            label={t('When')}
            error={errors.when && t('Choose a date and a time.')}
            hint={t('Choose a date to come to plan it.')}
          >
            <Input type="datetime-local" {...register('when')} />
          </Field>
          <Field label={t('Notes')}>
            <Textarea {...register('description')} />
          </Field>
        </form>
        {create.isError && <Message tone="error">{t('Nothing was saved. Check your connection and try again.')}</Message>}
      </DrawerBody>
      <DrawerFooter>
        <Button variant="secondary" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button type="submit" form="activity-form" isLoading={create.isPending}>
          {t('Save')}
        </Button>
      </DrawerFooter>
    </>
  );
}
