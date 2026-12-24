import { useState } from 'react';
import { useShopSummary } from '../../hooks/use-shop';
import { currencySymbol } from '../../lib/format';
import { t } from '../../lib/i18n';
import { BarChart, BarList, Section, Segmented, Skeleton } from '../ui';
import { LoadError } from './load-error';
import { type Period, dayBars, daysIn, rangeText, weekBars } from './period';

const card = 'flex min-w-0 flex-col gap-5 border p-4 sm:p-6';

/** Sales over time and best sellers, both following one period switch. */
export function Activity() {
  const [period, setPeriod] = useState<Period>('week');
  const summary = useShopSummary(daysIn(period));
  const days = summary.data?.days ?? [];
  const top = summary.data?.top ?? [];
  const values = { currency: currencySymbol() };
  const title = period === 'week' ? t('Sales per day, {currency}', values) : t('Sales per week, {currency}', values);
  return (
    <Section
      title={t('Your activity')}
      action={
        <Segmented
          label={t('Period')}
          className="w-full sm:w-[300px]"
          columns={2}
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'week', label: t('Last 7 days') },
            { value: 'month', label: t('So far this month') },
          ]}
        />
      }
    >
      {summary.data ? (
        <div className="flex flex-wrap gap-6">
          <div className={`${card} flex-[3_1_460px]`}>
            {days.some((day) => day.sales > 0) ? (
              <BarChart key={period} title={title} bars={period === 'week' ? dayBars(days) : weekBars(days)} />
            ) : (
              <div>
                <h3 className="type-label">{title}</h3>
                <p className="type-small text-text-tertiary">{t('No sales in this period.')}</p>
              </div>
            )}
          </div>
          <div className={`${card} flex-[2_1_300px]`}>
            <div>
              <h3 className="type-label">{t('Best sellers, {currency}', values)}</h3>
              <p className="type-small text-text-tertiary">
                {top.length ? rangeText(days[0].day, days[days.length - 1].day) : t('Your best sellers will appear here.')}
              </p>
            </div>
            {top.length > 0 && <BarList items={top.map((product) => ({ label: product.name, value: Number(product.total) }))} />}
          </div>
        </div>
      ) : summary.isError ? (
        <LoadError onRetry={summary.refetch}>{t("Couldn't load the sales. Check your connection.")}</LoadError>
      ) : (
        <Skeleton className="h-[378px]" />
      )}
    </Section>
  );
}
