import type { Activity, Task } from '../types/schema';
import { dayKey } from './dates';

/** '2026-12-24' from a date field, stored at noon so that it stays the same day everywhere. */
export const dayToTimestamp = (day: string) => new Date(`${day}T12:00:00`).toISOString();
export const timestampToDay = (value: string | null | undefined) => (value ? dayKey(new Date(value)) : '');

export type TaskGroup = 'late' | 'today' | 'later' | 'done';

export function taskGroup(task: Pick<Task, 'status' | 'due_date'>, today = dayKey()): TaskGroup {
  if (task.status === 'done' || task.status === 'cancelled') return 'done';
  const day = timestampToDay(task.due_date);
  if (!day || day > today) return 'later';
  return day < today ? 'late' : 'today';
}

const PRIORITY_ORDER: Record<Task['priority'], number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/** The first to do is on top; finished ones start with the last finished. */
export function groupTasks<T extends Task>(tasks: T[], today = dayKey()): Record<TaskGroup, T[]> {
  const groups: Record<TaskGroup, T[]> = { late: [], today: [], later: [], done: [] };
  for (const task of tasks) groups[taskGroup(task, today)].push(task);
  // Tasks without a date come after the others.
  const byDate = (a: T, b: T) =>
    (timestampToDay(a.due_date) || '9999').localeCompare(timestampToDay(b.due_date) || '9999') ||
    PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
  groups.late.sort(byDate);
  groups.today.sort(byDate);
  groups.later.sort(byDate);
  groups.done.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  return groups;
}

type Dated = Pick<Activity, 'due_date' | 'completed_at' | 'created_at'>;

/** When an activity happened, or will. */
export const activityDate = (activity: Dated) => activity.completed_at ?? activity.due_date ?? activity.created_at;

/** Planned: from today on and not done yet, soonest first. The rest is history, latest first. */
export function splitActivities<T extends Dated>(activities: T[], today = dayKey()) {
  const planned: T[] = [];
  const past: T[] = [];
  for (const activity of activities) {
    (!activity.completed_at && timestampToDay(activity.due_date) >= today ? planned : past).push(activity);
  }
  const time = (activity: T) => Date.parse(activityDate(activity));
  return { planned: planned.sort((a, b) => time(a) - time(b)), past: past.sort((a, b) => time(b) - time(a)) };
}
