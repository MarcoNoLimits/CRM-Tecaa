import { isToday, parseISO } from 'date-fns';
import { Link } from 'react-router-dom';
import { useDocuments } from '../../hooks/use-shop';
import { relativeDay, timeOf } from '../../lib/dates';
import { documentNumber } from '../../lib/documents';
import { currencySymbol, amount } from '../../lib/format';
import { t } from '../../lib/i18n';
import { DocumentStatus } from '../shop/status';
import { Section, Skeleton, TableBox } from '../ui';
import { LoadError } from './load-error';

export const useLatestSales = () => useDocuments({ type: 'invoice', status: 'issued', limit: 5 });

/** "11:42" today, "Hier, 11:42" before. */
const when = (date: string) => (isToday(parseISO(date)) ? timeOf(date) : `${relativeDay(date)}, ${timeOf(date)}`);

export function LatestSales() {
  const { data, isError, refetch } = useLatestSales();
  return (
    <Section title={t('Latest sales')}>
      {isError && <LoadError onRetry={refetch}>{t("Couldn't load the sales. Check your connection.")}</LoadError>}
      {!data && !isError && <Skeleton className="h-72" />}
      {data?.length === 0 && <p className="text-text-tertiary">{t('Your sales will appear here.')}</p>}
      {data && data.length > 0 && (
        <TableBox label={t('Latest sales')}>
          <table className="data-table table-fixed">
            <thead>
              <tr>
                <th scope="col" className="w-[32%]">{t('Customer')}</th>
                <th scope="col" className="w-[18%]">{t('Invoice')}</th>
                <th scope="col" className="w-[16%]">{t('Time')}</th>
                <th scope="col" className="w-[20%]">{t('Status')}</th>
                <th scope="col" className="num w-[14%]">{currencySymbol()}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((sale) => (
                <tr key={sale.id}>
                  <th scope="row" className="break-words">{sale.customer_name ?? t('Walk-in customer')}</th>
                  <td>
                    <Link to={`/documents/${sale.id}`} className="type-mono -my-3 inline-block py-3 text-text-primary underline underline-offset-2 hover:text-accent">
                      {documentNumber(sale)}
                    </Link>
                  </td>
                  <td>{when(sale.created_at)}</td>
                  <td>
                    <DocumentStatus doc={sale} />
                  </td>
                  <td className="num type-mono">{amount(sale.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableBox>
      )}
    </Section>
  );
}
