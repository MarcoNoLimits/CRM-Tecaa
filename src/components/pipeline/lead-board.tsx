import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { Button, Message } from '../ui';
import { useUpdateDeal } from '../../hooks/use-deals';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { groupByStage, inStage, leadName, stageOf, totalValue } from '../../lib/leads';
import { cn } from '../../lib/utils';
import type { DealWithRelations, PipelineStage } from '../../types/schema';
import { LeadCard, LeadSummary } from './lead-card';

const FEW = 6;
const MORE = 20;

// The library speaks English to screen readers; the board says where a lead went itself.
const silent = {
  announcements: { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined },
};

interface ColumnProps {
  stage: PipelineStage;
  stages: PipelineStage[];
  leads: DealWithRelations[];
  focusedId: string | null;
  onMove: (lead: DealWithRelations, stage: PipelineStage) => void;
}

function Column({ stage, stages, leads, focusedId, onMove }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const [shown, setShown] = useState(FEW);
  return (
    <section
      ref={setNodeRef}
      aria-label={t(stage.name)}
      className={cn(
        'flex min-h-[200px] w-[280px] shrink-0 flex-col gap-3 border-t-4 px-3 pb-3 pt-4 sm:w-auto sm:flex-[1_0_230px]',
        stage.outcome === 'won' ? 'border-accent' : 'border-people-strong',
        isOver ? (stage.outcome === 'won' ? 'bg-accent-soft' : 'bg-people-soft') : 'bg-bg-panel',
      )}
    >
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="type-label min-w-0 break-words">{t(stage.name)}</h2>
          <span className="type-small text-text-tertiary">{leads.length}</span>
        </div>
        <p className="type-mono text-text-tertiary">{money(totalValue(leads))}</p>
      </div>
      {leads.slice(0, shown).map((lead) => (
        <LeadCard key={lead.id} lead={lead} stage={stage} stages={stages} focused={lead.id === focusedId} onMove={onMove} />
      ))}
      {leads.length === 0 && <p className="type-small text-text-tertiary">{t('No leads')}</p>}
      {leads.length > shown && (
        <Button variant="ghost" className="text-sm" onClick={() => setShown(shown + MORE)}>
          {t('Show more')}
        </Button>
      )}
    </section>
  );
}

/** One column per stage. Lost leads have their own list, but a card's menu can send it there. */
export function LeadBoard({ leads, stages }: { leads: DealWithRelations[]; stages: PipelineStage[] }) {
  const update = useUpdateDeal();
  const [dragged, setDragged] = useState<DealWithRelations | null>(null);
  const [moved, setMoved] = useState<{ id: string | null; text: string }>({ id: null, text: '' });
  const groups = useMemo(() => groupByStage(leads, stages), [leads, stages]);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // A short press starts a drag on phones, so swiping still scrolls the board.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  const move = (lead: DealWithRelations, stage: PipelineStage, follow = true) => {
    setMoved({ id: follow ? lead.id : null, text: t('{name} is now in: {stage}', { name: leadName(lead), stage: t(stage.name) }) });
    update.mutate({ id: lead.id, ...inStage(stage) }, { onError: () => setMoved({ id: null, text: '' }) });
  };

  const drop = ({ over }: DragEndEvent) => {
    const stage = stages.find((other) => other.id === over?.id);
    if (dragged && stage && stage.id !== stageOf(dragged, stages)?.id) move(dragged, stage, false);
    setDragged(null);
  };

  return (
    <>
      {update.isError && <Message tone="error">{t('The lead could not be moved. Check your connection and try again.')}</Message>}
      <p role="status" className="sr-only">
        {moved.text}
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        accessibility={silent}
        onDragStart={({ active }) => setDragged(leads.find((lead) => lead.id === active.id) ?? null)}
        onDragEnd={drop}
        onDragCancel={() => setDragged(null)}
      >
        {/* Wider than the screen, the columns scroll sideways in here. */}
        <div className="-mx-4 flex items-start gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {stages
            .filter((stage) => stage.outcome !== 'lost')
            .map((stage) => (
              <Column
                key={stage.id}
                stage={stage}
                stages={stages}
                leads={groups.get(stage.id) ?? []}
                focusedId={moved.id}
                onMove={move}
              />
            ))}
        </div>
        <DragOverlay>
          {dragged && (
            <div className="flex cursor-grabbing flex-col gap-3 border border-people bg-bg-surface p-4">
              <div>
                <LeadSummary lead={dragged} />
              </div>
              {dragged.value != null && <span className="type-mono">{money(dragged.value)}</span>}
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </>
  );
}
