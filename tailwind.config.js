/** Tailwind v3, the same major version the old CDN script served, so the wheel looks unchanged. */
export default {
  content: [
    './index.html',
    './*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './screens/**/*.{ts,tsx}',
    './session/**/*.{ts,tsx}',
    './throw/**/*.{ts,tsx}',
    './cards/**/*.{ts,tsx}',
    './card.html',
    './wall.html',
  ],
  theme: { extend: {} },
  plugins: [],
};
