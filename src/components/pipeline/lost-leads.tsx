import { useState } from 'react';
import { Button, EmptyState, Message, TableBox } from '../ui';
import { useUpdateDeal } from '../../hooks/use-deals';
import { shortDate } from '../../lib/dates';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { inStage, leadName } from '../../lib/leads';
import { useUIStore } from '../../stores/ui-store';
import type { DealWithRelations, PipelineStage } from '../../types/schema';

const PAGE = 20;

/** Leads that said no, with a way to start again. */
export function LostLeads({ leads, stages }: { leads: DealWithRelations[]; stages: PipelineStage[] }) {
  const openDrawer = useUIStore((state) => state.openDrawer);
  const update = useUpdateDeal();
  const [shown, setShown] = useState(PAGE);
  const first = stages.find((stage) => stage.outcome === 'open');

  if (leads.length === 0) {
    return <EmptyState title={t('No lost leads.')} description={t('A lead you mark as lost is kept here, in case they come back.')} />;
  }
  return (
    <>
      {update.isError && <Message tone="error">{t('The lead could not be moved. Check your connection and try again.')}</Message>}
      <TableBox label={t('Lost leads')} minWidth={680}>
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">{t('Customer')}</th>
              <th scope="col">{t('Request')}</th>
              <th scope="col" className="num">
                {t('Value')}
              </th>
              <th scope="col">{t('Date')}</th>
              <th scope="col">{t('Next step')}</th>
            </tr>
          </thead>
          <tbody>
            {leads.slice(0, shown).map((lead) => (
              <tr key={lead.id}>
                <th scope="row">
                  <button type="button" className="-my-3 min-h-11 py-3 text-left hover:text-accent" onClick={() => openDrawer('deal', lead.id)}>
                    {leadName(lead)}
                  </button>
                </th>
                <td>{lead.title}</td>
                <td className="num type-mono">{lead.value == null ? '' : money(lead.value)}</td>
                <td className="whitespace-nowrap">{shortDate(lead.updated_at)}</td>
                <td>
                  {first && (
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={t('Start again with {name}', { name: leadName(lead) })}
                      onClick={() => update.mutate({ id: lead.id, ...inStage(first) })}
                    >
                      {t('Start again')}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableBox>
      {leads.length > shown && (
        <Button variant="secondary" className="self-start" onClick={() => setShown(shown + PAGE)}>
          {t('Show more')}
        </Button>
      )}
    </>
  );
}
