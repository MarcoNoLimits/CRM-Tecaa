import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCreateContact } from '../../hooks/use-contacts';
import { splitName } from '../../lib/customers';
import { fullName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { Button, Field, Input, Message } from '../ui';
import { NO_TERMS, OptionalCreditFields, termsAreValid, termsOf } from './credit-terms';

export const ADD_CUSTOMER_FIELD = 'new-customer-name';

/** A name is enough; the phone number and credit terms can wait. */
export function AddCustomer() {
  const create = useCreateContact();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState(NO_TERMS);
  const [nameMissing, setNameMissing] = useState(false);

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setNameMissing(!name.trim());
    if (!name.trim() || !termsAreValid(terms)) return;
    create.mutate(
      { ...splitName(name), phone: phone.trim() || null, status: 'active', ...termsOf(terms) },
      {
        onSuccess: () => {
          setName('');
          setPhone('');
          setTerms(NO_TERMS);
        },
      },
    );
  };

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-5">
      <h2 className="type-label">{t('Add a customer')}</h2>
      <Field label={t('Name')} error={nameMissing && !name.trim() && t('Enter a name.')}>
        <Input id={ADD_CUSTOMER_FIELD} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t('WhatsApp number')}>
        <Input type="tel" autoComplete="off" placeholder="+223" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <OptionalCreditFields value={terms} onChange={setTerms} />
      {create.isError && <Message tone="error">{t("Couldn't save. Try again.")}</Message>}
      {create.isSuccess && (
        <Message tone="success">
          {t('{name} is saved.', { name: fullName(create.data) })}{' '}
          <Link to={`/contacts/${create.data.id}`} className="link">
            {t('See this customer')}
          </Link>
        </Message>
      )}
      <Button type="submit" isLoading={create.isPending}>
        {t('Save the customer')}
      </Button>
    </form>
  );
}
