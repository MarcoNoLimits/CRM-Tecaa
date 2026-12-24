import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { AmountInput } from '../../components/shop/amount-input';
import { CustomerPicker, type Customer } from '../../components/shop/customer-picker';
import { Button, Input } from '../../components/ui';
import { useDeal } from '../../hooks/use-deals';
import { useCreateDocument, useDocument, useOrg, useProducts, type NewDocument } from '../../hooks/use-shop';
import { fullName, taxBreakdown, TYPE_NAMES } from '../../lib/documents';
import { formatNumber, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';

type NewType = NewDocument['p_type'];
const TYPES: NewType[] = ['quote', 'proforma', 'invoice', 'delivery_note'];

interface Line {
  key: string;
  productId: string | null;
  name: string;
  quantity: string;
  price: string;
}
const emptyLine = (): Line => ({ key: crypto.randomUUID(), productId: null, name: '', quantity: '1', price: '' });
const number = (value: string) => Number(value.replace(',', '.')) || 0;

/**
 * ?type= chooses the document, ?from= copies another one (which is how a quote
 * becomes an invoice), ?lead= starts from a lead.
 */
export default function NewDocumentPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requested = params.get('type') as NewType;
  const type = TYPES.includes(requested) ? requested : 'invoice';
  const { data: source } = useDocument(params.get('from'));
  const { data: lead } = useDeal(params.get('lead') ?? '');
  const { data: products } = useProducts();
  const { data: org } = useOrg();
  const create = useCreateDocument();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [discount, setDiscount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!source) return;
    setCustomer(
      source.contact_id || source.company_id
        ? { contactId: source.contact_id, companyId: source.company_id, name: source.customer_name ?? '' }
        : null,
    );
    setLines(
      source.document_items.map((item) => ({
        key: item.id,
        productId: item.product_id,
        name: item.name,
        quantity: String(item.quantity),
        price: String(item.unit_price),
      })),
    );
    setDiscount(source.discount ? String(source.discount) : '');
    setNotes(source.notes ?? '');
  }, [source]);

  useEffect(() => {
    if (!lead) return;
    if (lead.contact_id || lead.company_id) {
      const names = [lead.companies?.name, lead.contacts && fullName(lead.contacts)].filter(Boolean);
      setCustomer({ contactId: lead.contact_id, companyId: lead.company_id, name: names.join(', ') });
    }
    setLines([{ ...emptyLine(), name: lead.title, price: lead.value ? String(lead.value) : '' }]);
  }, [lead]);

  const filled = lines.filter((line) => line.name.trim() && number(line.quantity) > 0);
  const subtotal = filled.reduce((sum, line) => sum + number(line.quantity) * number(line.price), 0);
  const total = subtotal - number(discount);
  const priced = type !== 'delivery_note';
  const change = (key: string, values: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...values } : line)));

  const byName = useMemo(() => new Map((products ?? []).map((p) => [p.name.toLowerCase(), p])), [products]);

  const issue = async () => {
    const doc = await create.mutateAsync({
      p_id: crypto.randomUUID(), p_type: type,
      p_items: filled.map((line) => ({
        product_id: line.productId,
        name: line.name.trim(),
        quantity: number(line.quantity),
        unit_price: number(line.price),
      })),
      p_contact: customer?.contactId ?? null,
      p_company: customer?.companyId ?? null,
      p_discount: number(discount),
      p_due_date: dueDate || null,
      p_notes: notes,
      p_source: source?.id ?? null,
      p_deal: lead?.id ?? source?.deal_id ?? null,
    });
    navigate(`/documents/${doc.id}`, { replace: true });
  };

  return (
    <div className="p-4 sm:p-6 max-w-4xl space-y-6">
      <h1 className="text-2xl font-[590] text-text-primary">{t('New document')}</h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label={t('Type of document')}>
        {TYPES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={type === option}
            onClick={() => {
              params.set('type', option);
              setParams(params, { replace: true });
            }}
            className={cn(
              'px-3 py-3 rounded-radius-md border text-sm font-[510] transition-colors',
              type === option
                ? 'bg-accent border-accent text-text-primary'
                : 'bg-bg-surface border-border-default text-text-secondary hover:bg-bg-surface-2',
            )}
          >
            {t(TYPE_NAMES[option])}
          </button>
        ))}
      </div>

      <section className="space-y-2 max-w-md">
        <h2 className="text-sm font-[590] text-text-primary">{t('Customer')}</h2>
        <CustomerPicker value={customer} onChange={setCustomer} />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-[590] text-text-primary">{t('Products and services')}</h2>
        <datalist id="product-names">
          {(products ?? []).map((product) => (
            <option key={product.id} value={product.name} />
          ))}
        </datalist>
        <ul className="space-y-2">
          {lines.map((line) => (
            <li key={line.key} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <Input
                list="product-names"
                aria-label={t('Product or service')}
                placeholder={t('Product or service')}
                value={line.name}
                className="w-full sm:flex-1"
                onChange={(e) => {
                  const product = byName.get(e.target.value.trim().toLowerCase());
                  change(line.key, {
                    name: e.target.value,
                    productId: product?.id ?? null,
                    ...(product && { price: String(product.price) }),
                  });
                }}
              />
              <Input
                aria-label={t('Quantity')}
                inputMode="decimal"
                value={line.quantity}
                className="w-16 sm:w-20 text-right"
                onChange={(e) => change(line.key, { quantity: e.target.value.replace(/[^\d.,]/g, '') })}
              />
              {priced && (
                <div className="flex-1 sm:flex-none sm:w-40">
                  <AmountInput label={t('Unit price')} value={line.price} onChange={(price) => change(line.key, { price })} />
                </div>
              )}
              {priced && (
                <span className="hidden sm:block w-32 text-right text-sm text-text-primary tabular-nums">
                  {money(number(line.quantity) * number(line.price))}
                </span>
              )}
              <button
                type="button"
                aria-label={t('Remove line')}
                onClick={() => setLines(lines.length > 1 ? lines.filter((l) => l.key !== line.key) : [emptyLine()])}
                className="p-2 text-text-tertiary hover:text-error"
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setLines([...lines, emptyLine()])}
          className="inline-flex items-center gap-1.5 py-2 text-sm font-[510] text-accent-hover hover:underline"
        >
          <Plus size={15} />
          {t('Add a line')}
        </button>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="due" className="block text-sm font-[510] text-text-secondary">
              {type === 'invoice' ? t('Pay before') : type === 'delivery_note' ? t('Delivery date') : t('Valid until')}
            </label>
            <Input id="due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="notes" className="block text-sm font-[510] text-text-secondary">
              {t('Note for the customer')}
            </label>
            <textarea
              id="notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 bg-bg-surface border border-border-default rounded-radius-md text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
        </div>

        <div className="space-y-3 self-start bg-bg-panel border border-border-default rounded-radius-lg p-5">
          {priced && (
            <>
              <div className="flex items-center justify-between gap-4 text-sm text-text-secondary">
                <label htmlFor="document-discount">{t('Discount')}</label>
                <div className="w-40">
                  <AmountInput id="document-discount" value={discount} onChange={setDiscount} />
                </div>
              </div>
              {org && org.tax_rate > 0 && total > 0 && (
                <div className="flex justify-between text-sm text-text-tertiary tabular-nums">
                  <span>{t('Including tax {rate}%', { rate: formatNumber(org.tax_rate, 2) })}</span>
                  <span>{money(taxBreakdown(total, org.tax_rate).tax)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between font-[590] text-text-primary">
                <span>{t('Total')}</span>
                <span className="text-xl tabular-nums">{money(Math.max(0, total))}</span>
              </div>
            </>
          )}
          {!customer && <p className="text-sm text-text-tertiary">{t('Choose a customer to continue.')}</p>}
          {create.isError && <p className="text-sm text-error">{t((create.error as Error).message)}</p>}
          <Button
            className="w-full"
            disabled={!customer || filled.length === 0 || total < 0 || create.isPending}
            onClick={issue}
          >
            {create.isPending ? t('Saving…') : t('Create {document}', { document: t(TYPE_NAMES[type]).toLowerCase() })}
          </Button>
        </div>
      </div>
    </div>
  );
}
