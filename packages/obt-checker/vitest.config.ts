import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // A few tests start the demo command as a process or check every key vector against real Business Keys; they take
    // 3 to 5 seconds alone, so the default limit of 5 seconds failed them on a busy machine though nothing was wrong
    // (10 December 2026). The same limit as the reference server's tests.
    testTimeout: 30000,
  },
});
