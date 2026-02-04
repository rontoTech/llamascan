import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Test environment
    environment: 'node',
    
    // Global test timeout
    testTimeout: 30000,
    
    // Include patterns
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    
    // Coverage
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/cli.ts'],
    },
    
    // Globals
    globals: true,
  },
});
