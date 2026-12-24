import { useState } from 'react';
import { useLeadQuoted } from '../../hooks/use-deals';
import { type NewDocument, useCreateDocument, useLeftOn } from '../../hooks/use-shop';
import { money } from '../../lib/format';
import { documentName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import {
  addProduct,
  changeLine,
  type Discount,
  documentType,
  freeLine,
  hasPlace,
  hasValidity,
  isCredit,
  isNote,
  leftType,
  KINDS,
  type Kind,
  type Line,
  lineProblems,
  linesFrom,
  remainingLines,
  mergeNotes,
  movesStock,
  startingDiscount,
  toItem,
  toNumber,
  whatRemains,
} from '../../lib/new-document';
import { documentTotals } from '../../lib/pricing';
import type { DealWithRelations, DocumentWithDetails, LeftOn, Org, PaymentMethod, Product } from '../../types/schema';
import type { Customer } from '../shop/customer-picker';
import { PaymentMethods } from '../shop/payment-methods';
import { SaveError } from '../shop/save-error';
import { AmountUnitInput, Button, Field, Input, Message, Segmented, Textarea, WithPanel } from '../ui';
import { AddLines } from './add-lines';
import { CustomerField } from './customer-field';
import { Done } from './done';
import { type Due, DueField, dueDate } from './due-field';
import { kindTexts } from './kinds';
import { LineCard } from './line-card';
import { NotePicker } from './note-picker';
import { useCustomerAccount } from './use-customer-account';

const QUOTE_DAYS = 15;

/** What the address asked to start from, once loaded. */
export interface Start {
  customer: Customer | null;
  /** Stays linked to the new document. */
  source: DocumentWithDetails | null;
  /** What remains of it to charge or deliver. Null when the new document takes it whole. */
  left: LeftOn[] | null;
  /** Only its lines and discount are used. */
  copy: DocumentWithDetails | null;
  /** A lead's request, as a first line. */
  request: { name: string; price: string } | null;
  dealId: string | null;
  /** The lead itself, which moves forward once its quote is saved. */
  lead: DealWithRelations | null;
}

interface DocumentFormProps {
  kind: Kind;
  onKind: (kind: Kind) => void;
  start: Start;
  products: Product[];
  org: Org;
  onAgain: () => void;
}

export function DocumentForm({ kind, onKind, start: asked, products, org, onAgain }: DocumentFormProps) {
  // As it was when the form opened: once this document is saved, nothing is left of its source.
  const [start] = useState(asked);
  const [id] = useState(() => crypto.randomUUID());
  const create = useCreateDocument();
  const leadQuoted = useLeadQuoted();
  const { source, copy } = start;

  const [customer, setCustomer] = useState(start.customer);
  const [lines, setLines] = useState<Line[]>(() => {
    if (source) return remainingLines(source, start.left ?? [], org.currency).map((line) => ({ ...line, fromSource: true }));
    if (copy) return linesFrom(copy);
    return start.request ? [freeLine(start.request.name, start.request.price)] : [];
  });
  const [chosenNotes, setChosenNotes] = useState<DocumentWithDetails[]>(source && isNote(source) ? [source] : []);
  /** What was typed on the lines that come from the ticked notes. */
  const [noteEdits, setNoteEdits] = useState<Record<string, Partial<Line>>>({});
  // null: nobody touched it, so it follows the customer's own terms.
  const [typedDiscount, setDiscount] = useState<Discount | null>(null);
  const [typedDue, setDue] = useState<Due | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [deliverTo, setDeliverTo] = useState(source?.deliver_to ?? copy?.deliver_to ?? '');
  const [vehicle, setVehicle] = useState(source?.vehicle ?? copy?.vehicle ?? '');
  const [route, setRoute] = useState(source?.route ?? copy?.route ?? '');
  const [note, setNote] = useState('');
  const [checked, setChecked] = useState(false);

  const grouped = kind === 'grouped';
  const notes = grouped ? chosenNotes : [];
  const leftOnNotes = useLeftOn(notes.map((note) => note.id), 'invoice');
  /** What was sent, so that trying again sends the same even if the first time had gone through. */
  const [sentLeft, setSentLeft] = useState<LeftOn[] | null>(null);
  const notesLeft = sentLeft ?? leftOnNotes.data ?? [];
  const noteLines = mergeNotes(notes, notesLeft, org.currency).map((line) => ({ ...line, ...noteEdits[line.key] }));
  const allLines = grouped ? [...noteLines, ...lines.filter((line) => !line.fromSource)] : lines;
  // The invoice goes to the name on the delivery notes, which can be a person and their company.
  const contactId = notes[0]?.contact_id ?? (notes.length ? null : (customer?.contactId ?? null));
  const companyId = notes[0]?.company_id ?? (notes.length ? null : (customer?.companyId ?? null));
  const account = useCustomerAccount(contactId, companyId);

  const discount =
    typedDiscount ??
    startingDiscount({
      source: source ?? copy,
      notes,
      usual: account.usual,
      left: grouped ? notesLeft : source && start.left,
      lines: allLines,
      currency: org.currency,
    });
  const started = grouped ? notes : source ? [source] : [];
  const left = grouped ? notesLeft : (start.left ?? []);
  const nothingLeft = started.length > 0 && started.every((doc) => whatRemains(doc, left) === 'none');
  const partial = nothingLeft ? [] : started.filter((doc) => whatRemains(doc, left) !== 'all');
  const due = typedDue ?? (hasValidity(kind) ? QUOTE_DAYS : account.days);
  const needsSerials = (line: Line) => movesStock(kind) && Boolean(products.find((product) => product.id === line.productId)?.has_serials);
  const items = allLines.map((line) => toItem(line, needsSerials(line)));
  const totals = documentTotals(items, toNumber(discount.value), discount.unit, org.currency);

  const problems = allLines.map((line) => lineProblems(line, needsSerials(line)));
  const missing =
    (grouped && customer && notes.length === 0 && t('Tick at least one delivery.')) ||
    (allLines.length === 0 && t('Add at least one product or service.')) ||
    (!customer && kind !== 'paid' && t('Choose a customer to continue.')) ||
    (problems.some((problem) => Object.keys(problem).length > 0) && t('Some lines are not complete. Look at the fields in red.')) ||
    (totals.error && t(totals.error)) ||
    (due === '' && (isCredit(kind) || hasValidity(kind)) && t('Choose a date'));

  // Allowed, because counts in a real shop are often wrong, but said.
  const isShort = ({ productId }: Line) => {
    const product = movesStock(kind) && products.find(({ id }) => id === productId);
    if (!product) return false;
    const asked = allLines.reduce((sum, line) => sum + (line.productId === productId ? toNumber(line.quantity) : 0), 0);
    return Number(asked.toFixed(3)) > Number(product.stock);
  };

  const texts = kindTexts();
  if (create.data) return <Done doc={create.data} ready={texts[kind].ready} onAgain={onAgain} />;

  const editLine = (key: string, values: Partial<Line>) => {
    if (noteLines.some((line) => line.key === key)) setNoteEdits((edits) => ({ ...edits, [key]: { ...edits[key], ...values } }));
    else setLines((current) => current.map((line) => (line.key === key ? changeLine(line, values, org.currency) : line)));
  };
  const chooseNotes = (next: DocumentWithDetails[]) => {
    setChosenNotes(next);
    setSentLeft(null);
  };
  const chooseCustomer = (next: Customer | null) => {
    setCustomer(next);
    chooseNotes([]);
  };
  const submit = () => {
    setChecked(true);
    if (missing) {
      // Once the red fields are on screen.
      setTimeout(() => document.querySelector<HTMLElement>('#content [aria-invalid="true"]')?.focus());
      return;
    }
    const doc: NewDocument = {
      p_id: id,
      p_type: documentType(kind),
      p_items: items,
      p_contact: contactId,
      p_company: companyId,
      p_discount: toNumber(discount.value),
      p_discount_unit: discount.unit,
      p_source: grouped ? null : (source?.id ?? null),
      p_deal: start.dealId,
    };
    if (grouped) doc.p_sources = notes.map((note) => note.id);
    if (kind === 'paid') Object.assign(doc, { p_paid: totals.total, p_method: method });
    // Untouched, an invoice leaves the date to the database, which knows the customer's delay.
    if (hasValidity(kind) || (isCredit(kind) && typedDue !== null)) doc.p_due_date = dueDate(due);
    if (hasPlace(kind)) doc.p_deliver_to = deliverTo;
    if (note.trim()) doc.p_notes = note.trim();
    if (kind === 'transport_note') Object.assign(doc, { p_vehicle: vehicle, p_route: route });
    if (grouped) setSentLeft(notesLeft);
    create.mutate(doc, { onSuccess: () => kind === 'quote' && start.lead && leadQuoted(start.lead) });
  };

  const customerField = (
    <CustomerField
      value={customer}
      onChange={chooseCustomer}
      debts={account.debts}
      added={isCredit(kind) ? totals.total : 0}
      optional={kind === 'paid'}
      error={checked && !customer && kind !== 'paid' && t('Choose a customer to continue.')}
    />
  );

  return (
    <>
      <section className="flex flex-col gap-3">
        <Segmented label={t('Type of document')} options={KINDS.map((value) => ({ value, label: texts[value].name }))} value={kind} onChange={onKind} />
        <p>{texts[kind].about}</p>
      </section>

      <WithPanel
        panelLabel={t('Summary')}
        panel={
          <>
            {!grouped && customerField}
            {(isCredit(kind) || hasValidity(kind)) && <DueField validity={hasValidity(kind)} value={due} onChange={setDue} />}
            {kind === 'paid' && (
              <div className="flex flex-col gap-2">
                <p className="type-label">{t('Payment method')}</p>
                <PaymentMethods value={method} onChange={setMethod} />
              </div>
            )}
            {hasPlace(kind) && (
              <Field label={t('Deliver to')}>
                <Input placeholder={t('Address')} value={deliverTo} onChange={(e) => setDeliverTo(e.target.value)} />
              </Field>
            )}
            {kind === 'transport_note' && (
              <>
                <Field label={t('Vehicle')}>
                  <Input placeholder={t('Number plate')} value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
                </Field>
                <Field label={t('Route')}>
                  <Input placeholder={t('From where to where')} value={route} onChange={(e) => setRoute(e.target.value)} />
                </Field>
              </>
            )}
            <Field label={t('Discount on the total')} error={checked && totals.error && t(totals.error)}>
              <AmountUnitInput
                placeholder="0"
                value={discount.value}
                unit={discount.unit}
                onChange={(value) => setDiscount({ ...discount, value })}
                onUnitChange={(unit) => setDiscount({ value: '', unit })}
              />
            </Field>
            <dl className="flex flex-col gap-2 border-t border-text-primary pt-4">
              <div className="flex justify-between gap-3">
                <dt>{t('Before discounts')}</dt>
                <dd className="type-mono">{money(totals.gross)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{t('Discounts')}</dt>
                <dd className="type-mono">
                  {totals.gross > totals.total && '−'}
                  {money(totals.gross - totals.total)}
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <dt className="font-semibold">{t('Total')}</dt>
                <dd className="type-title whitespace-nowrap">{money(totals.total)}</dd>
              </div>
            </dl>
            {checked && missing && <Message tone="error">{missing}</Message>}
            {create.isError && <SaveError error={create.error} id={id} />}
            <Button size="lg" isLoading={create.isPending} disabled={leftOnNotes.isLoading} onClick={submit}>
              {texts[kind].create}
            </Button>
          </>
        }
      >
        {grouped && (
          <>
            <div className="max-w-md">{customerField}</div>
            {customer ? (
              <NotePicker
                key={customer.contactId ?? customer.companyId}
                customer={customer}
                chosen={chosenNotes}
                onChange={chooseNotes}
              />
            ) : (
              <p className="text-text-tertiary">{t('Choose a customer to see the deliveries you can invoice.')}</p>
            )}
          </>
        )}
        {nothingLeft && (
          <Message tone="warning">
            {leftType(kind) === 'invoice'
              ? t('Everything here is already invoiced. Add a product only if there is something more to charge.')
              : t('Everything here is already delivered. Add a product only if there is something more to deliver.')}
          </Message>
        )}
        {partial.length > 0 && (
          <p className="text-text-tertiary">{t('Only what is left of this is here: {documents}', { documents: partial.map(documentName).join(', ') })}</p>
        )}
        {allLines.map((line, i) => (
          <LineCard
            key={line.key}
            line={line}
            product={products.find((product) => product.id === line.productId)}
            total={totals.lines[i].total}
            short={isShort(line)}
            needsSerials={needsSerials(line)}
            problems={checked ? problems[i] : {}}
            onChange={(values) => editLine(line.key, values)}
            onRemove={i < noteLines.length ? undefined : () => setLines((current) => current.filter(({ key }) => key !== line.key))}
          />
        ))}
        <AddLines products={products} missing={checked && allLines.length === 0} onProduct={(product) => setLines((current) => addProduct(current, product))} onFree={() => setLines((current) => [...current, freeLine()])} />
        <Field label={t('Note for the customer')} hint={t('Optional. It is written on the document.')}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </WithPanel>
    </>
  );
}
