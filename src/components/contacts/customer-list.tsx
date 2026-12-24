import { Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { delayText, discountText, type CustomerRow } from '../../lib/customers';
import { formatNumber } from '../../lib/format';
import { t } from '../../lib/i18n';
import { dueStatus } from '../shop/status';
import { Button, Input, PersonBadge, TableBox, Tag } from '../ui';

const PAGE = 50;

interface CustomerListProps {
  /** What the list holds, for screen readers and the first column. */
  label: string;
  column: string;
  searchLabel: string;
  rows: CustomerRow[];
}

/** The search field and table shared by customers and companies. */
export function CustomerList({ label, column, searchLabel, rows }: CustomerListProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const found = search.trim() ? rows.filter((row) => row.matches(search.trim())) : rows;

  return (
    <>
      <div className="relative">
        <Search size={20} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-3 text-text-tertiary" aria-hidden />
        <Input
          type="search"
          className="pl-10"
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setLimit(PAGE);
          }}
        />
      </div>
      {found.length === 0 ? (
        <p role="status">{t('Nobody matches “{search}”. Check the spelling or try the phone number.', { search: search.trim() })}</p>
      ) : (
        <TableBox label={label} minWidth={700}>
          <table className="data-table [&_:is(td,th)]:px-3">
            <thead>
              <tr>
                <th scope="col">{column}</th>
                <th scope="col" className="num">{t('Owes')}</th>
                <th scope="col">{t('Status')}</th>
                <th scope="col">{t('Delay')}</th>
                <th scope="col" className="num">{t('Limit')}</th>
                <th scope="col">{t('Discount')}</th>
              </tr>
            </thead>
            <tbody>
              {found.slice(0, limit).map((row) => (
                // The link in the row does the same with the keyboard.
                // biome-ignore lint/a11y/useKeyWithClickEvents: see above
                <tr key={row.key} data-href={row.to} onClick={() => navigate(row.to)}>
                  <th scope="row">
                    <div className="flex items-center gap-3">
                      <PersonBadge name={row.name} />
                      <div className="min-w-0">
                        <Link
                          to={row.to}
                          onClick={(e) => e.stopPropagation()}
                          className="text-text-primary no-underline [overflow-wrap:anywhere] hover:underline"
                        >
                          {row.name}
                        </Link>
                        {row.detail && <div className="font-normal text-text-tertiary">{row.detail}</div>}
                      </div>
                    </div>
                  </th>
                  <td className="num type-mono">{formatNumber(row.owed, 2)}</td>
                  <td>
                    <DebtTag owed={row.owed} dueDate={row.dueDate} />
                  </td>
                  <td className="whitespace-nowrap">{row.terms && delayText(row.terms)}</td>
                  <td className="num type-mono">
                    {row.terms && (row.terms.credit_limit == null ? t('No limit') : formatNumber(Number(row.terms.credit_limit), 2))}
                  </td>
                  <td>{row.terms && discountText(row.terms)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableBox>
      )}
      {found.length > limit && (
        <Button variant="secondary" className="self-start" onClick={() => setLimit(limit + PAGE)}>
          {t('Show more')}
        </Button>
      )}
    </>
  );
}

export function DebtTag({ owed, dueDate }: { owed: number; dueDate: string | null }) {
  if (owed <= 0) return <Tag tone="green">{t('Owes nothing')}</Tag>;
  const { tone, text } = dueStatus(dueDate);
  return <Tag tone={tone}>{text}</Tag>;
}
