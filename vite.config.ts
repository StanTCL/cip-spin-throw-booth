import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // Two pages: the booth game, and the phone card page (the QR code's target in Phase 7).
      input: { main: 'index.html', card: 'card.html' },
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
