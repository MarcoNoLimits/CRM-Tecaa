import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { LeadBoard } from '../../components/pipeline/lead-board';
import { LostLeads } from '../../components/pipeline/lost-leads';
import { Button, ButtonLink, EmptyState, Message, Page, PageHeader, Skeleton } from '../../components/ui';
import { useDeals } from '../../hooks/use-deals';
import { usePipelineStages } from '../../hooks/use-pipeline-stages';
import { t } from '../../lib/i18n';
import { stageOf } from '../../lib/leads';
import { useUIStore } from '../../stores/ui-store';

export default function PipelineIndex() {
  const openDrawer = useUIStore((state) => state.openDrawer);
  const [params] = useSearchParams();
  const stages = usePipelineStages();
  const leads = useDeals();
  const showLost = params.get('view') === 'lost';

  const ready = stages.data && leads.data;
  const lost = ready ? leads.data.filter((lead) => (stageOf(lead, stages.data)?.outcome ?? lead.status) === 'lost') : [];
  const failed = !ready && (stages.isError || leads.isError);

  return (
    <Page>
      {showLost ? (
        <PageHeader title={t('Lost leads')} back={{ to: '/pipeline', label: t('Leads') }} />
      ) : (
        <PageHeader title={t('Leads')}>
          {lost.length > 0 && (
            <ButtonLink variant="ghost" to="/pipeline?view=lost" className="max-sm:order-1 max-sm:px-0">
              {t('{count} lost lead|{count} lost leads', { count: lost.length })}
            </ButtonLink>
          )}
          <Button onClick={() => openDrawer('deal')}>
            <Plus size={20} strokeWidth={1.5} aria-hidden />
            {t('Add a lead')}
          </Button>
        </PageHeader>
      )}

      {failed ? (
        <>
          <Message tone="error">{t('The leads could not be loaded. Check your connection.')}</Message>
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => {
              stages.refetch();
              leads.refetch();
            }}
          >
            {t('Try again')}
          </Button>
        </>
      ) : !ready ? (
        <div className="flex gap-4 overflow-hidden">
          {[1, 2, 3, 4].map((column) => (
            <Skeleton key={column} className="h-[400px] w-[280px] shrink-0 sm:w-auto sm:flex-[1_0_230px]" />
          ))}
        </div>
      ) : showLost ? (
        <LostLeads leads={lost} stages={stages.data} />
      ) : stages.data.length === 0 ? (
        <EmptyState title={t('There are no stages yet.')} description={t('Add the stages of your leads in the settings.')} />
      ) : leads.data.length === 0 ? (
        <EmptyState title={t('No leads yet.')} description={t('Add the people who ask for a price or plan to buy. Each one shows here with what to do next.')} />
      ) : (
        <LeadBoard leads={leads.data} stages={stages.data} />
      )}
    </Page>
  );
}
