import { describe, expect, it } from 'vitest';
import type { DealWithRelations, PipelineStage } from '../types/schema';
import { groupByStage, inStage, leadName, nextStep, quotePath, stageAfterQuote, stageOf, totalValue } from './leads';

const stage = (id: string, outcome: PipelineStage['outcome'] = 'open') => ({ id, name: id, outcome }) as PipelineStage;
const stages = [stage('new'), stage('talking'), stage('quoted'), stage('Victoire', 'won'), stage('Abandon', 'lost')];
const lead = (values: Partial<DealWithRelations>) =>
  ({ id: 'a', title: 'Clé', status: 'open', stage_id: 'new', contacts: null, companies: null, updated_at: '2026-12-01T00:00:00Z', ...values }) as DealWithRelations;

describe('leads', () => {
  it('takes the status from the outcome of the stage, not from its name', () => {
    expect(inStage(stages[3])).toEqual({ stage_id: 'Victoire', status: 'won' });
    expect(inStage(stage('Won over soon'))).toEqual({ stage_id: 'Won over soon', status: 'open' });
  });

  it('gives each stage a single next step', () => {
    expect(stages.map((s) => nextStep(s, stages)?.kind ?? null)).toEqual(['talk', 'quote', 'win', null, null]);
    expect(nextStep(stages[1], stages)?.to.id).toBe('quoted');
    expect(nextStep(stages[2], stages)?.to.id).toBe('Victoire');
    expect(nextStep(stages[0], [stages[0], stages[3]])?.kind).toBe('win');
    expect(nextStep(stages[0], [stages[0]])).toBeNull();
  });

  it('moves a lead on once its quote is saved, never back', () => {
    const target = (stage_id: string, status: 'open' | 'won' = 'open') => stageAfterQuote({ stage_id, status }, stages)?.id ?? null;
    expect([target('new'), target('talking'), target('quoted'), target('Victoire', 'won')]).toEqual(['quoted', 'quoted', null, null]);
  });

  it('keeps leads whose stage was deleted', () => {
    expect(stageOf(lead({ stage_id: null }), stages)?.id).toBe('new');
    expect(stageOf(lead({ stage_id: 'gone', status: 'won' }), stages)?.id).toBe('Victoire');
  });

  it('believes a lead closed without changing its stage', () => {
    expect(stageOf(lead({ stage_id: 'talking', status: 'lost' }), stages)?.id).toBe('Abandon');
    expect(stageOf(lead({ stage_id: 'Victoire', status: 'open' }), stages)?.id).toBe('Victoire');
  });

  it('puts the last lead touched first', () => {
    const groups = groupByStage([lead({ id: 'old' }), lead({ id: 'recent', updated_at: '2026-12-20T00:00:00Z' })], stages);
    expect(groups.get('new')?.map((l) => l.id)).toEqual(['recent', 'old']);
    expect(groups.get('quoted')).toEqual([]);
  });

  it('adds amounts that come as text', () => {
    expect(totalValue([{ value: '1500' as unknown as number }, { value: 500 }, { value: null }])).toBe(2000);
  });

  it('names a lead and opens its quote', () => {
    const person = { id: 'c', first_name: 'Mariam', last_name: 'Cissé' };
    expect(leadName(lead({ contacts: person, companies: { id: 'e', name: 'Hôtel du Fleuve' } }))).toBe('Hôtel du Fleuve');
    expect(leadName(lead({ contacts: person }))).toBe('Mariam Cissé');
    expect(leadName(lead({}))).toBe('Clé');
    expect(quotePath({ id: 'a', contact_id: 'c', company_id: null })).toBe('/documents/new?type=quote&deal=a&contact=c');
  });
});
