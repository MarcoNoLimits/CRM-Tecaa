import { useQuery } from '@tanstack/react-query';
import { useCompany } from '../../hooks/use-companies';
import { useContact } from '../../hooks/use-contacts';
import { type Debt, paymentDays, usualDiscount } from '../../lib/new-document';
import { supabase } from '../../lib/supabase';

function useOwed(column: 'contact_id' | 'company_id', id: string | null) {
  return useQuery({
    queryKey: ['documents', 'owed', column, id],
    queryFn: async () => {
      const { data, error } = await supabase.from('documents').select('owed').eq(column, id!).gt('owed', 0);
      if (error) throw error;
      return (data as Array<{ owed: number | string }>).reduce((sum, doc) => sum + Number(doc.owed), 0);
    },
    enabled: Boolean(id),
  });
}

/** What a customer owes and the terms they buy on, worked out as create_document() does: a person and their company each have a limit. */
export function useCustomerAccount(contactId: string | null, companyId: string | null) {
  const { data: contact } = useContact(contactId ?? '');
  const { data: company } = useCompany(companyId ?? '');
  const byContact = useOwed('contact_id', contactId);
  const byCompany = useOwed('company_id', companyId);

  const debts: Debt[] = [];
  const add = (terms: { credit_limit: number | null } | undefined, owed: number | undefined) => {
    if (terms && owed !== undefined) debts.push({ owed, limit: terms.credit_limit === null ? null : Number(terms.credit_limit) });
  };
  add(contact, byContact.data);
  add(company, byCompany.data);
  return { debts, days: paymentDays(contact, company), usual: usualDiscount(contact, company) };
}
