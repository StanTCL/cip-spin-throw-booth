// Builds the card website (card page + participant wall) into card-site/, ready to upload to GitHub Pages.
// Usage: npm run build:site   (or double-click build-card-site.bat)
import { build } from 'vite';
import { existsSync, mkdirSync, readdirSync, renameSync, copyFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'card-site';
await build({ configFile: 'vite.site.config.ts', logLevel: 'warn' });
renameSync(join(OUT, 'card.html'), join(OUT, 'index.html'));
// The wall's offline helper (a service worker) must sit next to wall.html.
copyFileSync(join('cards', 'wall-sw.js'), join(OUT, 'wall-sw.js'));

// Card art: the smaller .webp when there is one, else the .png.
const src = join('public', 'cards');
let art = 0;
if (existsSync(src)) {
  mkdirSync(join(OUT, 'cards'), { recursive: true });
  const files = readdirSync(src);
  for (const f of files) {
    const isWebp = f.endsWith('.webp');
    const isPng = f.endsWith('.png');
    if (!isWebp && !isPng) continue;
    if (isPng && files.includes(f.replace(/\.png$/, '.webp'))) continue;
    copyFileSync(join(src, f), join(OUT, 'cards', f));
    art++;
  }
}

let count = 0;
let bytes = 0;
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else {
      count++;
      bytes += s.size;
    }
  }
};
walk(OUT);
console.log(`\nCard website built in ${OUT}\\  (${count} files, ${(bytes / 1024 / 1024).toFixed(1)} MB, ${art} card images)`);
if (art < 26) console.log(`Note: ${26 - art} of the 26 card pictures (25 careers + back) not in public\\cards yet; those show the placeholder.`);
if (count > 100) console.log(`Note: ${count} files. GitHub's web upload takes about 100 files at a time: upload in two goes (README).`);
console.log('Next: upload what is INSIDE the card-site folder to your GitHub repository (README, "Card website").');
