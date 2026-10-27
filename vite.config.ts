import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
// @ts-expect-error plain JS helper for the local booth server
import staffPlugin from './scripts/staff-plugin.mjs';

export default defineConfig({
  plugins: [react(), staffPlugin()],
  build: {
    rollupOptions: {
      // The booth game, the phone card page (the QR code's target) and the participant wall.
      input: { main: 'index.html', card: 'card.html', wall: 'wall.html' },
    },
  },
  server: {
    port: 3000,
    open: true,
  },
  test: {
    include: ['**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
  },
});
