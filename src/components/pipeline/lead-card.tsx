import { useEffect, useRef } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { ArrowRight, EllipsisVertical } from 'lucide-react';
import { Button, ButtonLink, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRoot, DropdownMenuTrigger, Tag } from '../ui';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { leadName, nextStep, quotePath } from '../../lib/leads';
import { cn } from '../../lib/utils';
import { useUIStore } from '../../stores/ui-store';
import type { DealWithRelations, PipelineStage } from '../../types/schema';

const nextLook = 'px-3 text-sm';
const arrow = <ArrowRight size={16} strokeWidth={1.5} className="shrink-0" aria-hidden />;

export function LeadSummary({ lead }: { lead: DealWithRelations }) {
  const name = leadName(lead);
  return (
    <>
      <span className="block break-words font-semibold">{name}</span>
      {name !== lead.title && <span className="type-small block break-words text-text-tertiary">{lead.title}</span>}
    </>
  );
}

interface LeadCardProps {
  lead: DealWithRelations;
  stage: PipelineStage;
  stages: PipelineStage[];
  /** It just arrived from another column through a button: the keyboard follows it. */
  focused: boolean;
  onMove: (lead: DealWithRelations, stage: PipelineStage) => void;
}

export function LeadCard({ lead, stage, stages, focused, onMove }: LeadCardProps) {
  const openDrawer = useUIStore((state) => state.openDrawer);
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id });
  const title = useRef<HTMLButtonElement>(null);
  const step = nextStep(stage, stages);

  useEffect(() => {
    if (focused) title.current?.focus();
  }, [focused]);

  return (
    <article
      ref={setNodeRef}
      {...listeners}
      className={cn('flex cursor-grab select-none flex-col gap-3 border bg-bg-surface p-4', isDragging && 'opacity-40')}
    >
      <div className="flex items-start gap-1">
        <button
          ref={title}
          type="button"
          onClick={() => openDrawer('deal', lead.id)}
          className="min-h-11 min-w-0 flex-1 text-left hover:text-accent"
        >
          <LeadSummary lead={lead} />
        </button>
        <DropdownMenuRoot>
          <DropdownMenuTrigger
            aria-label={t('Move {name}', { name: leadName(lead) })}
            className="-mr-3 -mt-2 flex size-11 shrink-0 items-center justify-center text-text-tertiary hover:bg-bg-surface-2"
          >
            <EllipsisVertical size={20} strokeWidth={1.5} aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{t('Move to')}</DropdownMenuLabel>
            {stages
              .filter((other) => other.id !== stage.id)
              .map((other) => (
                <DropdownMenuItem key={other.id} onSelect={() => onMove(lead, other)}>
                  {t(other.name)}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenuRoot>
      </div>
      {lead.value != null && <span className="type-mono">{money(lead.value)}</span>}
      {step?.kind === 'talk' && (
        <Button variant="secondary" className={nextLook} onClick={() => onMove(lead, step.to)}>
          {t('Start talking')}
          {arrow}
        </Button>
      )}
      {step?.kind === 'quote' && (
        <ButtonLink variant="secondary" className={nextLook} to={quotePath(lead)} draggable={false}>
          {t('Send a quote')}
          {arrow}
        </ButtonLink>
      )}
      {step?.kind === 'win' && (
        <Button variant="secondary" className={nextLook} onClick={() => onMove(lead, step.to)}>
          {t('Mark as won')}
          {arrow}
        </Button>
      )}
      {stage.outcome === 'won' && (
        <Tag tone="green" className="self-start">
          {t('Now a customer')}
        </Tag>
      )}
    </article>
  );
}
