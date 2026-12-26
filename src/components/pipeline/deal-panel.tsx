import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { FileText } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Button,
  ButtonLink,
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
  Skeleton,
} from '../ui';
import { AmountInput } from '../shop/amount-input';
import { type Customer, CustomerPicker } from '../shop/customer-picker';
import { useCreateDeal, useDeal, useDeleteDeal, useUpdateDeal } from '../../hooks/use-deals';
import { usePipelineStages } from '../../hooks/use-pipeline-stages';
import { t } from '../../lib/i18n';
import { inStage, leadName, quotePath, stageOf } from '../../lib/leads';
import { dayToTimestamp, timestampToDay } from '../../lib/tasks';
import type { DealWithRelations, PipelineStage } from '../../types/schema';

const schema = z.object({
  title: z.string().trim().min(1),
  value: z.string(),
  stage_id: z.string(),
  close_date: z.string(),
});
type FormValues = z.infer<typeof schema>;

interface DealPanelProps {
  open: boolean;
  onClose: () => void;
  entityId?: string | null;
}

export function DealPanel({ open, onClose, entityId }: DealPanelProps) {
  const { data: lead, isError: leadFailed } = useDeal(entityId ?? '');
  const { data: stages, isError: stagesFailed } = usePipelineStages();
  const ready = stages && (!entityId || lead);

  return (
    <DrawerRoot open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{entityId ? t('Edit lead') : t('Add a lead')}</DrawerTitle>
          <DrawerDescription>
            {entityId ? (lead ? leadName(lead) : t('Loading…')) : t('Someone who asks for a price or plans to buy.')}
          </DrawerDescription>
        </DrawerHeader>
        {ready ? (
          <LeadForm key={entityId ?? 'new'} lead={entityId ? lead : undefined} stages={stages} onClose={onClose} />
        ) : (
          <DrawerBody>
            {leadFailed || stagesFailed ? (
              <Message tone="error">{t('The leads could not be loaded. Check your connection.')}</Message>
            ) : (
              <Skeleton className="h-64" />
            )}
          </DrawerBody>
        )}
      </DrawerContent>
    </DrawerRoot>
  );
}

function LeadForm({ lead, stages, onClose }: { lead?: DealWithRelations; stages: PipelineStage[]; onClose: () => void }) {
  const create = useCreateDeal();
  const update = useUpdateDeal();
  const remove = useDeleteDeal();
  const linked = lead?.contacts || lead?.companies;
  const [customer, setCustomer] = useState<Customer | null>(
    lead && linked ? { contactId: lead.contact_id, companyId: lead.company_id, name: leadName(lead) } : null,
  );
  const current = lead ? stageOf(lead, stages) : stages.find((stage) => stage.outcome === 'open');
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: lead?.title ?? '',
      value: lead?.value == null ? '' : String(Number(lead.value)),
      stage_id: current?.id ?? '',
      close_date: timestampToDay(lead?.close_date),
    },
  });
  const saving = create.isPending || update.isPending || remove.isPending;

  const save = (values: FormValues) => {
    const stage = stages.find((other) => other.id === values.stage_id);
    const changes = {
      title: values.title,
      value: values.value ? Number(values.value) : null,
      contact_id: customer?.contactId ?? null,
      company_id: customer?.companyId ?? null,
      close_date: values.close_date ? dayToTimestamp(values.close_date) : null,
      ...(stage && inStage(stage)),
    };
    if (lead) update.mutate({ id: lead.id, ...changes }, { onSuccess: onClose });
    else create.mutate(changes, { onSuccess: onClose });
  };

  return (
    <>
      <DrawerBody className="flex flex-col gap-5">
        {/* Outside the form, so that Enter in its search does not save the lead. */}
        <div role="group" aria-label={t('Customer')} className="flex flex-col gap-2">
          <p className="type-label">{t('Customer')}</p>
          <CustomerPicker value={customer} onChange={setCustomer} />
        </div>
        <form id="lead-form" onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-5">
          <Field label={t('What they want')} error={errors.title && t('Write what the customer wants.')}>
            <Input placeholder={t('Three computers for an office')} {...register('title')} />
          </Field>
          <Controller
            name="value"
            control={control}
            render={({ field }) => (
              <Field label={t('Expected amount')}>
                <AmountInput value={field.value} onChange={field.onChange} />
              </Field>
            )}
          />
          <Field label={t('Stage')}>
            <NativeSelect {...register('stage_id')}>
              {stages.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {t(stage.name)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t('Answer expected on')}>
            <Input type="date" {...register('close_date')} />
          </Field>
        </form>
        {lead && lead.status === 'open' && (
          <ButtonLink variant="secondary" to={quotePath(lead)} onClick={onClose}>
            <FileText size={20} strokeWidth={1.5} aria-hidden />
            {t('Send a quote')}
          </ButtonLink>
        )}
        {(create.isError || update.isError || remove.isError) && (
          <Message tone="error">{t('Nothing was saved. Check your connection and try again.')}</Message>
        )}
      </DrawerBody>
      <DrawerFooter>
        {lead && (
          <ConfirmButton className="mr-auto" disabled={saving} onConfirm={() => remove.mutate(lead.id, { onSuccess: onClose })} />
        )}
        {!lead && (
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
        )}
        <Button type="submit" form="lead-form" isLoading={create.isPending || update.isPending}>
          {t('Save')}
        </Button>
      </DrawerFooter>
    </>
  );
}
