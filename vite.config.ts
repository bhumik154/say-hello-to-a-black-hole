import { defineConfig } from 'vitest/config';
import vercel from './vercel.json';

// The same headers as the live site, so the browser tests run under its security policy.
const headers = Object.fromEntries(
  vercel.headers.flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])));

export default defineConfig({
  server: { port: 3060, strictPort: true },
  preview: { port: 3061, strictPort: true, headers },
  build: { target: 'es2022', chunkSizeWarningLimit: 700, assetsInlineLimit: 0 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
