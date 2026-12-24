import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { useState } from 'react';
import { useDeals } from '../../hooks/use-deals';
import { useCreateStage, useDeleteStage, usePipelineStages, useReorderStages } from '../../hooks/use-pipeline-stages';
import { t } from '../../lib/i18n';
import { Button, ConfirmButton, Field, Input, Message, Skeleton, Tag } from '../ui';
import { LoadError } from './load-error';
import { moveStage, placeNewStage } from './stage-order';

export function LeadStages() {
  const { data: stages, isError, refetch } = usePipelineStages();
  const { data: leads } = useDeals();
  const create = useCreateStage();
  const remove = useDeleteStage();
  const reorder = useReorderStages();
  const [name, setName] = useState('');

  if (!stages) {
    if (!isError) return <Skeleton className="h-60 w-full" />;
    return <LoadError onRetry={refetch} />;
  }

  const busy = create.isPending || remove.isPending || reorder.isPending;
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    try {
      const added = await create.mutateAsync({ name: name.trim(), position: stages.length });
      setName('');
      reorder.mutate(placeNewStage(stages, added));
    } catch {
      // The message below says so, and the name stays in the field.
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <ul className="border" aria-busy={busy}>
        {stages.map((stage, index) => {
          const count = (leads ?? []).filter((lead) => lead.stage_id === stage.id).length;
          const stageName = t(stage.name);
          return (
            <li key={stage.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3 last:border-b-0">
              <div className="flex min-w-0 flex-[1_1_180px] flex-wrap items-center gap-x-3 gap-y-1">
                <span className="type-label min-w-0 break-words">{stageName}</span>
                {stage.outcome === 'won' && stageName !== t('Won') && <Tag tone="green">{t('Won')}</Tag>}
                {stage.outcome === 'lost' && stageName !== t('Lost') && <Tag tone="grey">{t('Lost')}</Tag>}
                <span className="type-small w-full text-text-tertiary">{leads && t('{count} lead|{count} leads', { count })}</span>
              </div>
              <div className="flex items-center">
                <button
                  type="button"
                  aria-label={t('Move {name} up', { name: stageName })}
                  disabled={index === 0 || busy}
                  onClick={() => reorder.mutate(moveStage(stages, index, -1))}
                  className={arrow}
                >
                  <ArrowUp size={20} strokeWidth={1.5} aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={t('Move {name} down', { name: stageName })}
                  disabled={index === stages.length - 1 || busy}
                  onClick={() => reorder.mutate(moveStage(stages, index, 1))}
                  className={arrow}
                >
                  <ArrowDown size={20} strokeWidth={1.5} aria-hidden />
                </button>
              </div>
              {/* Winning and losing always need a stage, and leads never lose theirs. */}
              {stage.outcome === 'open' && leads && count === 0 && (
                <ConfirmButton disabled={busy} onConfirm={() => remove.mutate(stage.id)} />
              )}
            </li>
          );
        })}
      </ul>
      <p className="type-small text-text-tertiary">{t('To delete a stage, move its leads to another one first.')}</p>
      <form onSubmit={add} className="flex flex-wrap items-end gap-3">
        <Field label={t('New stage')} className="flex-[1_1_220px]">
          <Input value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        </Field>
        <Button type="submit" variant="secondary" isLoading={create.isPending} disabled={!name.trim() || busy}>
          <Plus size={20} strokeWidth={1.5} aria-hidden />
          {t('Add')}
        </Button>
      </form>
      {(create.isError || remove.isError || reorder.isError) && <Message tone="error">{t("Couldn't save. Try again.")}</Message>}
    </div>
  );
}

const arrow = 'flex size-11 items-center justify-center hover:bg-bg-hover disabled:cursor-not-allowed disabled:text-text-tertiary disabled:opacity-40';
