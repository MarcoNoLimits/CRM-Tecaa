import { describe, expect, it } from 'vitest';
import type { Activity, Task } from '../types/schema';
import { dayToTimestamp, groupTasks, splitActivities, taskGroup, timestampToDay } from './tasks';

const today = '2026-12-24';
const task = (id: string, day: string | null, values: Partial<Task> = {}) =>
  ({ id, status: 'todo', priority: 'medium', due_date: day && dayToTimestamp(day), updated_at: '2026-12-01T00:00:00Z', ...values }) as Task;

describe('tasks', () => {
  it('keeps the day that was typed', () => {
    expect(timestampToDay(dayToTimestamp('2026-01-01'))).toBe('2026-01-01');
    expect(timestampToDay(null)).toBe('');
  });

  it('sorts into late, today, later and done', () => {
    expect(taskGroup(task('a', '2026-12-23'), today)).toBe('late');
    expect(taskGroup(task('a', today), today)).toBe('today');
    expect(taskGroup(task('a', '2026-12-25'), today)).toBe('later');
    expect(taskGroup(task('a', null), today)).toBe('later');
    expect(taskGroup(task('a', '2026-12-01', { status: 'done' }), today)).toBe('done');
    expect(taskGroup(task('a', null, { status: 'cancelled' }), today)).toBe('done');
  });

  it('puts the first to do on top', () => {
    const groups = groupTasks(
      [task('none', null), task('low', '2026-12-26', { priority: 'low' }), task('urgent', '2026-12-26', { priority: 'urgent' }), task('soon', '2026-12-25')],
      today,
    );
    expect(groups.later.map((t) => t.id)).toEqual(['soon', 'urgent', 'low', 'none']);
  });
});

describe('activities', () => {
  const activity = (id: string, due: string | null, completed: string | null = null) =>
    ({ id, due_date: due && dayToTimestamp(due), completed_at: completed && dayToTimestamp(completed), created_at: '2026-12-10T10:00:00Z' }) as Activity;

  it('separates what is planned from what happened', () => {
    const { planned, past } = splitActivities(
      [activity('later', '2026-12-30'), activity('today', today), activity('missed', '2026-12-20'), activity('note', null), activity('done', '2026-12-30', '2026-12-23')],
      today,
    );
    expect(planned.map((a) => a.id)).toEqual(['today', 'later']);
    expect(past.map((a) => a.id)).toEqual(['done', 'missed', 'note']);
  });
});
