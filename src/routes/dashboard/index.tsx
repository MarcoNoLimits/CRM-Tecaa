import { useNavigate } from 'react-router-dom';
import { FileText, Store } from 'lucide-react';
import { Button, Skeleton } from '../../components/ui';
import { useDashboardStats } from '../../hooks/use-dashboard';
import { useShopSummary } from '../../hooks/use-shop';
import { format, formatNumber, money, shortMoney } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { useUIStore } from '../../stores/ui-store';

const panel = 'bg-bg-panel border border-border-default rounded-radius-lg p-5';
const listButton =
  'w-full flex items-center justify-between gap-4 py-2.5 text-left text-sm hover:text-text-primary transition-colors';

export default function DashboardIndex() {
  const navigate = useNavigate();
  const { openDrawer } = useUIStore();
  const { data: summary, isError } = useShopSummary(14);
  const crm = useDashboardStats();
  const days = summary?.days ?? [];
  const today = days.at(-1);
  const highest = Math.max(1, ...days.map((day) => day.total));
  const period = days.reduce((sum, day) => sum + day.total, 0);

  const alerts = [
    summary && summary.unpaid > 0 && {
      text: t('{count} unpaid invoice|{count} unpaid invoices', { count: summary.unpaid }),
      value: money(summary.owed),
      go: '/documents?show=unpaid',
    },
    summary && summary.low_stock > 0 && {
      text: t('{count} product running out|{count} products running out', { count: summary.low_stock }),
      value: null,
      go: '/products?show=low',
    },
    crm.tasksOverdue > 0 && {
      text: t('{count} late task|{count} late tasks', { count: crm.tasksOverdue }),
      value: null,
      go: '/tasks',
    },
  ].filter((alert) => alert !== false && alert !== undefined);

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-text-tertiary">{t('Sold today')}</p>
          {today ? (
            <>
              <h1 className="text-3xl sm:text-4xl font-[590] text-text-primary tabular-nums">{money(today.total)}</h1>
              <p className="text-sm text-text-tertiary mt-1">
                {t('{count} sale, {profit} profit|{count} sales, {profit} profit', {
                  count: today.sales,
                  profit: money(today.profit),
                })}
              </p>
            </>
          ) : isError ? (
            <p className="py-2 text-sm text-error">{t("Couldn't load the sales. Check your connection.")}</p>
          ) : (
            <Skeleton className="h-10 w-48 mt-1" />
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => navigate('/documents/new')}>
            <FileText size={16} className="mr-2" />
            {t('New document')}
          </Button>
          <Button onClick={() => navigate('/till')}>
            <Store size={16} className="mr-2" />
            {t('Open the till')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className={`${panel} lg:col-span-2`}>
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <h2 className="text-sm font-[590] text-text-primary">{t('Sales over the last 14 days')}</h2>
            <span className="text-sm text-text-secondary tabular-nums">{money(period)}</span>
          </div>
          <div className="flex items-end gap-1.5 h-40">
            {days.map((day, index) => {
              const date = new Date(`${day.day}T12:00:00`);
              return (
                <div
                  key={day.day}
                  title={`${format(date, 'MMM d')}: ${money(day.total)}`}
                  className="flex-1 h-full flex flex-col justify-end items-center gap-2"
                >
                  <div
                    className={cn('w-full rounded-t', index === days.length - 1 ? 'bg-accent-hover' : 'bg-accent')}
                    style={{ height: `${(day.total / highest) * 100}%`, minHeight: day.total > 0 ? 3 : 0 }}
                  />
                  <span className="text-[11px] text-text-tertiary tabular-nums">{format(date, 'd')}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className={panel}>
          <h2 className="text-sm font-[590] text-text-primary mb-2">{t('To look at')}</h2>
          {alerts.length > 0 ? (
            <div className="divide-y divide-border-subtle">
              {alerts.map((alert) => (
                <button key={alert.go} type="button" onClick={() => navigate(alert.go)} className={listButton}>
                  <span className="text-text-secondary">{alert.text}</span>
                  {alert.value && <span className="text-warning tabular-nums shrink-0">{alert.value}</span>}
                </button>
              ))}
            </div>
          ) : (
            <p className="py-2 text-sm text-text-tertiary">{t('Everything is in order.')}</p>
          )}
        </section>

        <section className={panel}>
          <h2 className="text-sm font-[590] text-text-primary mb-2">{t('Best sellers')}</h2>
          {summary?.top.length ? (
            <div className="divide-y divide-border-subtle">
              {summary.top.map((product) => (
                <div key={product.name} className="flex justify-between gap-4 py-2.5 text-sm">
                  <span className="text-text-secondary truncate">{product.name}</span>
                  <span className="text-text-tertiary tabular-nums shrink-0">{formatNumber(product.quantity, 3)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-2 text-sm text-text-tertiary">{t('Your best sellers will appear here.')}</p>
          )}
        </section>

        <section className={`${panel} lg:col-span-2`}>
          <div className="flex items-baseline justify-between gap-4 mb-2">
            <h2 className="text-sm font-[590] text-text-primary">{t('Latest leads')}</h2>
            <button
              type="button"
              onClick={() => navigate('/pipeline')}
              className="text-sm text-accent-hover hover:underline tabular-nums"
            >
              {t('{count} open, {value}', { count: crm.activeDeals, value: shortMoney(crm.pipelineValue) })}
            </button>
          </div>
          {crm.recentDeals.length ? (
            <div className="divide-y divide-border-subtle">
              {crm.recentDeals.map((deal) => (
                <button key={deal.id} type="button" onClick={() => openDrawer('deal', deal.id)} className={listButton}>
                  <span className="min-w-0 truncate text-text-secondary">{deal.title}</span>
                  <span className="flex items-center gap-4 shrink-0">
                    <span className="hidden sm:inline text-xs text-text-tertiary">{deal.pipeline_stages?.name}</span>
                    <span className="tabular-nums text-text-primary">{money(deal.value)}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="py-2 text-sm text-text-tertiary">{t('No leads yet.')}</p>
          )}
        </section>
      </div>
    </div>
  );
}
