import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The card website on its own (the QR code's target): just card.html and what it needs.
 * No public/ copy (the booth's hand-tracking files and media stay off the website);
 * scripts/build-site.mjs adds the card art and names the page index.html.
 */
export default defineConfig({
  plugins: [react()],
  // Relative links, so the site works at a domain's root (Cloudflare Pages, Vercel, Netlify)
  // or in a sub-folder (GitHub Pages: yourname.github.io/cip-cards/).
  base: './',
  publicDir: false,
  build: {
    outDir: 'card-site',
    emptyOutDir: true,
    rollupOptions: { input: 'card.html' },
  },
});
