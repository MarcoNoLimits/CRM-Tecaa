import { Link, useNavigate } from 'react-router-dom';
import type { BoughtProduct } from '../../lib/customers';
import { shortDate } from '../../lib/dates';
import { documentName, quantity } from '../../lib/documents';
import { formatNumber } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentWithDetails } from '../../types/schema';
import { ShowMore } from '../contacts/show-more';
import { Section, TableBox } from '../ui';
import { DocumentStatus } from './status';

/** Everything issued to a customer, newest first. A company's list also says who bought. */
export function CustomerDocuments({ documents, withName }: { documents: DocumentWithDetails[]; withName?: boolean }) {
  const navigate = useNavigate();
  return (
    <Section title={t('Documents')}>
      {documents.length === 0 ? (
        <p>{t('No documents yet. Make a sale or a quote to start.')}</p>
      ) : (
        <ShowMore items={documents} step={8}>
          {(shown) => (
            <TableBox label={t('Documents')} minWidth={520}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">{t('Document')}</th>
                    <th scope="col">{t('Date')}</th>
                    <th scope="col" className="num">{t('Total')}</th>
                    <th scope="col">{t('Status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((doc) => (
                    // The link in the row does the same with the keyboard.
                    // biome-ignore lint/a11y/useKeyWithClickEvents: see above
                    <tr key={doc.id} data-href={`/documents/${doc.id}`} onClick={() => navigate(`/documents/${doc.id}`)}>
                      <th scope="row">
                        <Link
                          to={`/documents/${doc.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-text-primary no-underline hover:underline"
                        >
                          {documentName(doc)}
                        </Link>
                        {withName && <div className="font-normal text-text-tertiary [overflow-wrap:anywhere]">{doc.customer_name}</div>}
                      </th>
                      <td className="whitespace-nowrap">{shortDate(doc.created_at)}</td>
                      <td className="num type-mono">{formatNumber(Number(doc.total), 2)}</td>
                      <td>
                        <DocumentStatus doc={doc} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableBox>
          )}
        </ShowMore>
      )}
    </Section>
  );
}

/** What they buy most, and the price they last paid for it. */
export function CustomerProducts({ products }: { products: BoughtProduct[] }) {
  if (products.length === 0) return null;
  return (
    <Section title={t('Products bought')}>
      <ShowMore items={products} step={5}>
        {(shown) => (
          <TableBox label={t('Products bought')} minWidth={440}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{t('Product')}</th>
                  <th scope="col" className="num">{t('Quantity')}</th>
                  <th scope="col" className="num">{t('Last price')}</th>
                  <th scope="col">{t('Last bought')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((product) => (
                  <tr key={product.key}>
                    <th scope="row" className="[overflow-wrap:anywhere]">
                      {product.productId ? (
                        <Link to={`/products/${product.productId}`} className="text-text-primary no-underline hover:underline">
                          {product.name}
                        </Link>
                      ) : (
                        product.name
                      )}
                    </th>
                    <td className="num type-mono">{quantity(product.quantity)}</td>
                    <td className="num type-mono">{formatNumber(product.lastPrice, 2)}</td>
                    <td className="whitespace-nowrap">{shortDate(product.lastDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableBox>
        )}
      </ShowMore>
    </Section>
  );
}
