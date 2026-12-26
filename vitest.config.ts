import { defineConfig } from 'vitest/config';

// The in-memory database counts its days in UTC: elsewhere, tests that compare dates fail around midnight.
process.env.TZ = 'UTC';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    globals: true,
  },
});
