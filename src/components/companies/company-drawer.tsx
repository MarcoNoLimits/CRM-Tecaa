import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCompany, useCreateCompany, useUpdateCompany } from '../../hooks/use-companies';
import { t } from '../../lib/i18n';
import type { Company } from '../../types/schema';
import { NO_TERMS, OptionalCreditFields, termsAreValid, termsOf } from '../contacts/credit-terms';
import { LoadError } from '../contacts/load-error';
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

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  phone: z.string().trim(),
  industry: z.string(),
  size: z.string(),
  website: z.string().trim(),
});
type FormValues = z.infer<typeof schema>;

const INDUSTRIES = [
  'Retail', 'Manufacturing', 'Logistics', 'Education', 'Healthcare', 'Finance',
  'Real Estate', 'Media', 'Consulting', 'Technology', 'SaaS', 'Other',
];
const SIZES = ['1-10', '11-50', '51-200', '201-1000', '1001-5000', '5000+'];
/** Keeps a value that is not in the list, instead of losing it on the next save. */
const withCurrent = (list: string[], value: string | null | undefined) => (value && !list.includes(value) ? [value, ...list] : list);

interface CompanyDrawerProps {
  open: boolean;
  onClose: () => void;
  entityId?: string | null;
}

/** Adds a company, or edits the one given. */
export function CompanyDrawer({ open, onClose, entityId }: CompanyDrawerProps) {
  const query = useCompany(entityId ?? '');
  return (
    <DrawerRoot open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{entityId ? t('Edit company') : t('Add a company')}</DrawerTitle>
          <DrawerDescription>{entityId ? t('Update company details') : t('A name is enough to start.')}</DrawerDescription>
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
          <CompanyForm company={entityId ? query.data : undefined} onClose={onClose} />
        )}
      </DrawerContent>
    </DrawerRoot>
  );
}

function CompanyForm({ company, onClose }: { company?: Company; onClose: () => void }) {
  const create = useCreateCompany();
  const update = useUpdateCompany();
  const [terms, setTerms] = useState(NO_TERMS);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: company?.name ?? '',
      phone: company?.phone ?? '',
      industry: company?.industry ?? '',
      size: company?.size ?? '',
      website: company?.website ?? '',
    },
  });

  const save = handleSubmit(async ({ name, phone, industry, size, website }) => {
    if (!termsAreValid(terms)) return;
    const values = { name, phone: phone || null, industry: industry || null, size: size || null, website: website || null };
    try {
      if (company) await update.mutateAsync({ id: company.id, ...values });
      else await create.mutateAsync({ ...values, ...termsOf(terms) });
      onClose();
    } catch {
      // Shown above the buttons.
    }
  });

  return (
    <>
      <DrawerBody>
        <form id="company-form" noValidate onSubmit={save} className="flex flex-col gap-5">
          <Field label={t('Name')} error={errors.name?.message && t(errors.name.message)}>
            <Input autoComplete="off" {...register('name')} />
          </Field>
          <Field label={t('WhatsApp number')}>
            <Input type="tel" autoComplete="off" placeholder="+223" {...register('phone')} />
          </Field>
          <Field label={t('Industry')}>
            <NativeSelect {...register('industry')}>
              <option value="">{t('Select industry')}</option>
              {withCurrent(INDUSTRIES, company?.industry).map((industry) => (
                <option key={industry} value={industry}>
                  {t(industry)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t('Company size')}>
            <NativeSelect {...register('size')}>
              <option value="">{t('Select size')}</option>
              {withCurrent(SIZES, company?.size).map((size) => (
                <option key={size} value={size}>
                  {t('{size} employees', { size })}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t('Website')}>
            <Input type="url" autoComplete="off" {...register('website')} />
          </Field>
          {!company && <OptionalCreditFields value={terms} onChange={setTerms} />}
          {(create.isError || update.isError) && <Message tone="error">{t("Couldn't save. Try again.")}</Message>}
        </form>
      </DrawerBody>
      <DrawerFooter>
        <Button variant="secondary" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button type="submit" form="company-form" isLoading={isSubmitting}>
          {company ? t('Save') : t('Save the company')}
        </Button>
      </DrawerFooter>
    </>
  );
}
