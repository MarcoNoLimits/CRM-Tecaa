import type { DealWithRelations, PipelineStage } from '../types/schema';
import { fullName } from './documents';

export const leadName = (lead: Pick<DealWithRelations, 'title' | 'contacts' | 'companies'>) =>
  lead.companies?.name || (lead.contacts && fullName(lead.contacts)) || lead.title;

/** Reaching a stage also opens, wins or loses the lead, whatever the stage is called. */
export const inStage = (stage: PipelineStage) => ({ stage_id: stage.id, status: stage.outcome });

/** A lead closed before its stage said so, or whose stage was deleted, goes where its status says. */
export function stageOf(lead: Pick<DealWithRelations, 'stage_id' | 'status'>, stages: PipelineStage[]) {
  const stage = stages.find((other) => other.id === lead.stage_id);
  if (stage && (lead.status === 'open' || stage.outcome === lead.status)) return stage;
  return stages.find((other) => other.outcome === lead.status) ?? stage;
}

export interface NextStep {
  kind: 'talk' | 'quote' | 'win';
  /** The stage the lead is in once the step is done. */
  to: PipelineStage;
}

/** The single thing to do with a lead: talk to them, then send a quote, then win. */
export function nextStep(stage: PipelineStage, stages: PipelineStage[]): NextStep | null {
  const open = stages.filter((other) => other.outcome === 'open');
  const index = open.findIndex((other) => other.id === stage.id);
  if (index < 0) return null;
  const next = open[index + 1];
  if (next && index === 0) return { kind: 'talk', to: next };
  if (next && index === 1) return { kind: 'quote', to: next };
  const won = stages.find((other) => other.outcome === 'won');
  return won ? { kind: 'win', to: won } : null;
}

/** Where a saved quote takes a lead, or null when it is already that far. */
export function stageAfterQuote(lead: Pick<DealWithRelations, 'stage_id' | 'status'>, stages: PipelineStage[]): PipelineStage | null {
  const stage = stageOf(lead, stages);
  let step = stage ? nextStep(stage, stages) : null;
  // From the first stage, the quote skips the talk.
  if (step?.kind === 'talk') step = nextStep(step.to, stages);
  return step?.kind === 'quote' ? step.to : null;
}

export function quotePath(lead: Pick<DealWithRelations, 'id' | 'contact_id' | 'company_id'>) {
  const query = new URLSearchParams({ type: 'quote', deal: lead.id });
  if (lead.contact_id) query.set('contact', lead.contact_id);
  if (lead.company_id) query.set('company', lead.company_id);
  return `/documents/new?${query}`;
}

/** The leads of each stage, the last one touched first. */
export function groupByStage(leads: DealWithRelations[], stages: PipelineStage[]) {
  const groups = new Map<string, DealWithRelations[]>(stages.map((stage) => [stage.id, []]));
  for (const lead of leads) {
    const stage = stageOf(lead, stages);
    if (stage) groups.get(stage.id)?.push(lead);
  }
  for (const group of groups.values()) group.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  return groups;
}

// Supabase returns NUMERIC columns as numbers or strings.
export const totalValue = (leads: Pick<DealWithRelations, 'value'>[]) => leads.reduce((sum, lead) => sum + Number(lead.value ?? 0), 0);
