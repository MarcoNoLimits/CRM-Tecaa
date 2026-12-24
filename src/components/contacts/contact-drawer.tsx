import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCompanies } from '../../hooks/use-companies';
import { useContact, useCreateContact, useUpdateContact } from '../../hooks/use-contacts';
import { splitName } from '../../lib/customers';
import { fullName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import type { ContactWithCompany } from '../../types/schema';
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
  NativeSelect,
  Skeleton,
} from '../ui';
import { NO_TERMS, OptionalCreditFields, termsAreValid, termsOf } from './credit-terms';
import { LoadError } from './load-error';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  phone: z.string().trim(),
  email: z.string().trim().email('Enter an address like name@example.com.').or(z.literal('')),
  company_id: z.string(),
  status: z.enum(['active', 'inactive', 'lead', 'archived']),
});
type FormValues = z.infer<typeof schema>;

interface ContactDrawerProps {
  open: boolean;
  onClose: () => void;
  entityId?: string | null;
}

/** Adds a customer, or edits the one given. */
export function ContactDrawer({ open, onClose, entityId }: ContactDrawerProps) {
  const query = useContact(entityId ?? '');
  return (
    <DrawerRoot open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{entityId ? t('Edit customer') : t('Add a customer')}</DrawerTitle>
          <DrawerDescription>{entityId ? t('Update customer details') : t('A name is enough to start.')}</DrawerDescription>
        </DrawerHeader>
        {entityId && !query.data ? (
          <DrawerBody>
            {query.isError ? (
              <LoadError text={t("Couldn't load this page. Check your connection.")} onRetry={query.refetch} />
            ) : (
              <Skeleton className="h-64" />
            )}
          </DrawerBody>
        ) : (
          <ContactForm contact={entityId ? query.data : undefined} onClose={onClose} />
        )}
      </DrawerContent>
    </DrawerRoot>
  );
}

function ContactForm({ contact, onClose }: { contact?: ContactWithCompany; onClose: () => void }) {
  const { data: companies } = useCompanies();
  const create = useCreateContact();
  const update = useUpdateContact();
  const [terms, setTerms] = useState(NO_TERMS);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: contact ? fullName(contact) : '',
      phone: contact?.phone ?? '',
      email: contact?.email ?? '',
      company_id: contact?.company_id ?? '',
      status: contact?.status ?? 'active',
    },
  });
  const failure = (create.error ?? update.error) as { code?: string } | null;

  const save = handleSubmit(async ({ name, phone, email, company_id, status }) => {
    if (!termsAreValid(terms)) return;
    const values = { phone: phone || null, email: email || null, company_id: company_id || null, status };
    try {
      // The name is only split again when it changed, so "Jean Paul | Traoré" stays as it was.
      if (contact) await update.mutateAsync({ id: contact.id, ...values, ...(name !== fullName(contact) && splitName(name)) });
      else await create.mutateAsync({ ...values, ...splitName(name), ...termsOf(terms) });
      onClose();
    } catch {
      // Shown above the buttons.
    }
  });

  return (
    <>
      <DrawerBody>
        <form id="contact-form" noValidate onSubmit={save} className="flex flex-col gap-5">
          <Field label={t('Name')} error={errors.name?.message && t(errors.name.message)}>
            <Input autoComplete="off" {...register('name')} />
          </Field>
          <Field label={t('WhatsApp number')}>
            <Input type="tel" autoComplete="off" placeholder="+223" {...register('phone')} />
          </Field>
          <Field label={t('Email')} error={errors.email?.message && t(errors.email.message)}>
            <Input type="email" autoComplete="off" {...register('email')} />
          </Field>
          <Field label={t('Company')}>
            {/* Drawn again once the companies are there, so the right one is selected. */}
            <NativeSelect key={companies ? 'ready' : 'loading'} {...register('company_id')}>
              <option value="">{t('No company')}</option>
              {companies?.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t('Status')}>
            <NativeSelect {...register('status')}>
              <option value="active">{t('Active')}</option>
              <option value="lead">{t('Lead')}</option>
              <option value="inactive">{t('Inactive')}</option>
              <option value="archived">{t('Archived')}</option>
            </NativeSelect>
          </Field>
          {!contact && <OptionalCreditFields value={terms} onChange={setTerms} />}
          {failure && (
            <Message tone="error">
              {failure.code === '23505' ? t('Another customer already has this e-mail address.') : t("Couldn't save. Try again.")}
            </Message>
          )}
        </form>
      </DrawerBody>
      <DrawerFooter>
        <Button variant="secondary" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button type="submit" form="contact-form" isLoading={isSubmitting}>
          {contact ? t('Save') : t('Save the customer')}
        </Button>
      </DrawerFooter>
    </>
  );
}
