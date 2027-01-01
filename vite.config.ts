import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: { port: 3060, strictPort: true },
  preview: { port: 3061, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 700 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
