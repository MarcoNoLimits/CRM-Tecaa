import { describe, expect, it } from 'vitest';
import { moveStage, placeNewStage } from './stage-order';

const stage = (id: string, outcome: 'open' | 'won' | 'lost' = 'open') => ({ id, outcome });
const STAGES = [stage('new'), stage('quote'), stage('won', 'won'), stage('lost', 'lost')];
const ids = (order: Array<{ id: string }>) => order.map(({ id }) => id);

describe('stage order', () => {
  it('moves a stage up and down, and numbers all of them again', () => {
    expect(ids(moveStage(STAGES, 1, -1))).toEqual(['quote', 'new', 'won', 'lost']);
    expect(ids(moveStage(STAGES, 1, 1))).toEqual(['new', 'won', 'quote', 'lost']);
    expect(moveStage(STAGES, 0, 1).map(({ position }) => position)).toEqual([0, 1, 2, 3]);
  });

  it('puts a new stage before won and lost', () => {
    expect(ids(placeNewStage(STAGES, stage('visit')))).toEqual(['new', 'quote', 'visit', 'won', 'lost']);
    expect(ids(placeNewStage([...STAGES, stage('visit')], stage('visit')))).toEqual(['new', 'quote', 'visit', 'won', 'lost']);
    expect(ids(placeNewStage([stage('new')], stage('visit')))).toEqual(['new', 'visit']);
  });
});
