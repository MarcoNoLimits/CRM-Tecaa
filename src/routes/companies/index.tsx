import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Search, Plus } from 'lucide-react';
import { useUIStore } from '../../stores/ui-store';
import { useCompanies } from '../../hooks/use-companies';
import { useDebounce } from '../../hooks/use-debounce';
import { Button, Skeleton } from '../../components/ui';
import type { Company } from '../../types/schema';
import { t } from '../../lib/i18n';
import { format } from '../../lib/format';

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <tr key={i} className="border-b border-border-subtle">
          <td className="px-4 py-3"><Skeleton className="h-4 w-36" /></td>
          <td className="px-4 py-3"><Skeleton className="h-4 w-32" /></td>
          <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
          <td className="px-4 py-3"><Skeleton className="h-4 w-16" /></td>
          <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
        </tr>
      ))}
    </>
  );
}

export default function CompaniesIndex() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const { data: companies, isLoading, isError, error } = useCompanies(debouncedSearch || undefined);
  const { openDrawer } = useUIStore();

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-[590] text-text-primary">{t('Companies')}</h1>
          <p className="text-sm text-text-tertiary mt-0.5">
            {companies ? t('{count} company|{count} companies', { count: companies.length }) : t('Loading…')}
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => openDrawer('company')}
        >
          <Plus size={16} className="mr-1.5" />
          {t('New Company')}
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-quaternary pointer-events-none" />
        <input
          type="text"
          placeholder={t('Search companies…')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-bg-surface border border-border-default rounded-radius-md pl-9 pr-3 py-2 text-sm text-text-primary placeholder:text-text-quaternary focus:outline-none focus:border-border-hover transition-colors"
        />
      </div>

      {/* Error */}
      {isError && (
        <div className="rounded-radius-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {t('Failed to load companies:')}{' '}{error instanceof Error ? error.message : t('Unknown error')}
        </div>
      )}

      {/* Table */}
      <div className="bg-bg-panel border border-border-default rounded-radius-lg overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border-default">
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Name')}</th>
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Domain')}</th>
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Industry')}</th>
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Size')}</th>
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Created')}</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <SkeletonRows />
            ) : companies && companies.length > 0 ? (
              companies.map((company: Company) => (
                <tr
                  key={company.id}
                  onClick={() => navigate(`/companies/${company.id}`)}
                  className="border-b border-border-subtle hover:bg-bg-hover cursor-pointer transition-colors last:border-0"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-radius-md bg-bg-surface-2 flex items-center justify-center flex-shrink-0">
                        <Building2 size={13} className="text-text-tertiary" />
                      </div>
                      <span className="font-[510] text-text-primary">{company.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {company.domain ?? <span className="text-text-quaternary">—</span>}
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {(company.industry && t(company.industry)) ?? <span className="text-text-quaternary">—</span>}
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {company.size ?? <span className="text-text-quaternary">—</span>}
                  </td>
                  <td className="px-4 py-3 text-text-tertiary">
                    {format(new Date(company.created_at), 'MMM d, yyyy')}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-4 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-radius-full bg-bg-surface-2 flex items-center justify-center">
                      <Building2 size={22} className="text-text-quaternary" />
                    </div>
                    <p className="font-[510] text-text-secondary">{t('No companies yet')}</p>
                    <p className="text-sm text-text-tertiary">{t('Get started by adding your first company.')}</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openDrawer('company')}
                    >
                      <Plus size={14} className="mr-1.5" />
                      {t('Add your first company')}
                    </Button>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
