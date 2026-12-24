import type { PipelineStage } from '../../types/schema';

type Stage = Pick<PipelineStage, 'id' | 'outcome'>;

const numbered = (stages: Stage[]) => stages.map(({ id }, position) => ({ id, position }));

/** The order after moving one stage by `step` places. */
export function moveStage(stages: Stage[], index: number, step: 1 | -1) {
  const next = [...stages];
  const [moved] = next.splice(index, 1);
  next.splice(index + step, 0, moved);
  return numbered(next);
}

/** A new stage comes after the open ones, before the lead is won or lost. */
export function placeNewStage(stages: Stage[], added: Stage) {
  const others = stages.filter((stage) => stage.id !== added.id);
  const closed = others.findIndex((stage) => stage.outcome !== 'open');
  others.splice(closed === -1 ? others.length : closed, 0, added);
  return numbered(others);
}
