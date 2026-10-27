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
    // Always the same address, so this browser's saved setup (wheel layout, settings) is found again.
    strictPort: true,
    open: true,
    // The station backup file is written while the booth runs; don't reload the page for it.
    watch: { ignored: ['**/station-data/**'] },
  },
  test: {
    include: ['**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
  },
});
