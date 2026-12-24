import { useState } from 'react';
import { CloseDay } from '../../components/reports/close-day';
import { BestSellers, PaymentTotals } from '../../components/reports/report-tables';
import { Button, EmptyState, Message, Page, PageHeader, Segmented, Skeleton, StatRow, WithPanel } from '../../components/ui';
import { useOrg, useShopReport } from '../../hooks/use-shop';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { downloadFile } from '../../lib/pdf';
import { type Period, periodRange, rangeText, reportFile } from '../../lib/reports';
import { cn } from '../../lib/utils';

/** app.css prints nothing but receipts: this shows the report again, without a closing that is not done yet. */
const PRINT =
  '[print-color-adjust:exact] print:absolute print:inset-x-0 print:top-0 print:visible print:p-0 print:[&_*]:visible print:[&_aside:has(form)]:hidden';

/** Both buttons fit on one row of a phone. */
const ACTION = 'print:hidden max-sm:px-3 max-sm:text-sm';

export default function ReportsPage() {
  const [period, setPeriod] = useState<Period>('day');
  const { from, to } = periodRange(period);
  const report = useShopReport(from, to);
  const org = useOrg().data;
  // The previous period stays on screen, dimmed, while the new one loads.
  const ready = report.data && !report.isPlaceholderData ? report.data : null;

  return (
    <Page className={PRINT}>
      <PageHeader title={t('Reports')} subtitle={<span className="hidden print:inline">{[org?.name, rangeText(from, to)].filter(Boolean).join(', ')}</span>}>
        <Button variant="secondary" className={ACTION} disabled={!ready} onClick={() => window.print()}>
          {t('Print or PDF')}
        </Button>
        <Button
          variant="secondary"
          className={ACTION}
          disabled={!ready}
          onClick={() => ready && downloadFile(reportFile(ready, from, to, org?.name ?? ''))}
        >
          {t('Send to Excel')}
        </Button>
      </PageHeader>

      <Segmented
        label={t('Period')}
        className="max-w-[460px] print:hidden"
        columns={3}
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'day', label: t('Today') },
          { value: 'week', label: t('This week') },
          { value: 'month', label: t('This month') },
        ]}
      />

      {report.isError && (
        <div className="flex flex-col items-start gap-3">
          <Message tone="error" className="self-stretch">
            {t('Couldn\'t load the sales. Check your connection.')}
          </Message>
          <Button variant="secondary" onClick={() => report.refetch()}>
            {t('Try again')}
          </Button>
        </div>
      )}
      {report.isPending && <Skeleton className="h-40" />}
      {report.data && (
        <div aria-busy={!ready} className={cn('transition-opacity', !ready && 'opacity-50')}>
          <StatRow
            label={t('Key figures')}
            stats={[
              { label: t('Sold'), value: money(report.data.sold), detail: t('{count} sale|{count} sales', { count: Number(report.data.sales) }), main: true },
              {
                label: t('Profit'),
                value: money(report.data.profit),
                detail: t('After the buying price'),
                tone: Number(report.data.profit) < 0 ? 'error' : undefined,
              },
            ]}
          />
        </div>
      )}

      <WithPanel panelLabel={t('Close the day')} panel={<CloseDay />}>
        {report.isPending && <Skeleton className="h-80" />}
        {report.data && (
          <div aria-busy={!ready} className={cn('flex flex-col gap-8 transition-opacity', !ready && 'opacity-50')}>
            {report.data.products.length > 0 ? (
              <BestSellers key={period} products={report.data.products} />
            ) : (
              <EmptyState title={t('No sales in this period.')} description={t('Your best sellers will appear here.')} />
            )}
            {report.data.methods.length > 0 && <PaymentTotals methods={report.data.methods} />}
          </div>
        )}
      </WithPanel>
    </Page>
  );
}
