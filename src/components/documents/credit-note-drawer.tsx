import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCancelInvoice } from '../../hooks/use-shop';
import { documentNumber } from '../../lib/documents';
import { money } from '../../lib/format';
import { errorText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import type { ShopDocument } from '../../types/schema';
import {
  Button, DrawerBody, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerRoot, DrawerTitle,
  DrawerTrigger, Field, Input, Message,
} from '../ui';

/** An invoice is never edited or deleted: a credit note cancels it. */
export function CreditNoteDrawer({ invoice }: { invoice: ShopDocument }) {
  const [open, setOpen] = useState(false);
  return (
    <DrawerRoot open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button variant="secondary">{t('Make a credit note')}</Button>
      </DrawerTrigger>
      <DrawerContent>
        <CreditNoteForm invoice={invoice} />
      </DrawerContent>
    </DrawerRoot>
  );
}

function CreditNoteForm({ invoice }: { invoice: ShopDocument }) {
  const navigate = useNavigate();
  const cancel = useCancelInvoice();
  const [reason, setReason] = useState('');
  const paid = Number(invoice.paid);
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        cancel.mutate(
          { p_document: invoice.id, p_reason: reason.trim() },
          { onSuccess: (creditNote) => navigate(`/documents/${creditNote}`) },
        );
      }}
    >
      <DrawerHeader>
        <DrawerTitle>{t('Make a credit note')}</DrawerTitle>
        <DrawerDescription>{t('For the whole invoice {number}', { number: documentNumber(invoice) })}</DrawerDescription>
      </DrawerHeader>
      <DrawerBody className="flex flex-col gap-5">
        <Message tone="warning">
          <p className="type-label">{t('The invoice of {amount} will be cancelled for good.', { amount: money(invoice.total) })}</p>
          <p>{t('The products go back in stock.')}</p>
          {paid > 0 && <p>{t('Give {amount} back to the customer.', { amount: money(paid) })}</p>}
        </Message>
        <Field label={t('Reason')} hint={t('For example: products returned, wrong customer')}>
          <Input required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {cancel.isError && <Message tone="error">{errorText(cancel.error)}</Message>}
      </DrawerBody>
      <DrawerFooter>
        <DrawerClose asChild>
          <Button variant="secondary">{t('Keep the invoice')}</Button>
        </DrawerClose>
        <Button type="submit" variant="danger" isLoading={cancel.isPending} disabled={!reason.trim() || cancel.isSuccess}>
          {t('Create the credit note')}
        </Button>
      </DrawerFooter>
    </form>
  );
}
