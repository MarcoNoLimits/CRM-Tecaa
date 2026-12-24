import { describe, it, expect } from 'vitest';
import { cn } from './utils';

describe('utils', () => {
  describe('cn', () => {
    it('merges class names correctly', () => {
      expect(cn('bg-primary', 'text-secondary')).toBe('bg-primary text-secondary');
      expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
    });

    it('handles conditional classes', () => {
      expect(cn('base', true && 'is-true', false && 'is-false')).toBe('base is-true');
    });
  });
});
