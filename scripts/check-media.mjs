// Checks the offline media in public/media against what the booth uses now.
//
//     npm run check-media                      (or double-click check-media.bat)
//     npm run check-media -- --tidy            also moves unused files to public/media/_unused
//     npm run check-media -- bank.json ...     include a question bank or settings file
//                                              exported from Game Admin (edits made there
//                                              live in that laptop's browser, not in content/)
//
// For every media link in content/questions.json, content/settings.json (and any files given)
// it says whether the downloaded copy is here. Files in public/media that no current link uses
// are listed as unused: old pictures of questions that were changed or removed, or old links.
// Nothing is deleted: --tidy only moves them into public/media/_unused, so they can come back.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mediaDir = path.join(root, 'public', 'media');
const modelPath = path.join(root, 'public', 'models', 'hand_landmarker.task');
const mapFile = path.join(root, 'content', 'media-map.json');
const aliasFile = path.join(root, 'content', 'media-aliases.json');

// Keep in step with scripts/fetch-media.mjs.
const MEDIA_KEYS = new Set(['imageUrl', 'themeSongUrl', 'backgroundVideoUrl', 'logoUrl']);
const DEFAULT_LOGO_URL = 'https://i.imgur.com/ZLGVOAB.png';
const KIND = { imageUrl: 'Question picture', themeSongUrl: 'Theme song', backgroundVideoUrl: 'Background video', logoUrl: 'Logo' };

const args = process.argv.slice(2);
const tidy = args.includes('--tidy');
const extra = args.filter((a) => !a.startsWith('--'));

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const prefixOf = (url) => crypto.createHash('sha1').update(url).digest('hex').slice(0, 12);

// Every media link in use, with what it is for.
const used = new Map(); // url -> { kind, what }
function collect(value, ctx = '', key = '') {
  if (Array.isArray(value)) value.forEach((v) => collect(v, ctx, key));
  else if (value && typeof value === 'object') {
    const here = value.text || value.question || value.name || ctx;
    for (const [k, v] of Object.entries(value)) collect(v, here, k);
  } else if (typeof value === 'string' && MEDIA_KEYS.has(key) && /^https?:\/\//i.test(value) && !used.has(value)) {
    used.set(value, { kind: KIND[key], what: String(ctx || '').slice(0, 60) });
  }
}
const sources = [path.join(root, 'content', 'questions.json'), path.join(root, 'content', 'settings.json'), ...extra.map((f) => path.resolve(f))];
for (const f of sources) {
  if (fs.existsSync(f)) collect(readJson(f));
  else console.log(`  ! not found, skipped: ${f}`);
}
if (!used.has(DEFAULT_LOGO_URL)) used.set(DEFAULT_LOGO_URL, { kind: 'Logo', what: 'built-in logo' });

const aliases = fs.existsSync(aliasFile) ? readJson(aliasFile) : {};
const onDisk = fs.existsSync(mediaDir) ? fs.readdirSync(mediaDir).filter((f) => fs.statSync(path.join(mediaDir, f)).isFile()) : [];

// A link that moved is downloaded under the old link's name (fetch-media keeps both).
const wanted = new Set();
const missing = [];
let ok = 0;
for (const [url, info] of used) {
  const names = [prefixOf(url)];
  if (typeof aliases[url] === 'string') names.push(prefixOf(aliases[url]));
  for (const n of names) wanted.add(n);
  const file = onDisk.find((f) => names.some((n) => f.startsWith(`${n}.`)));
  if (file) ok++;
  else missing.push({ url, ...info });
}
const unused = onDisk.filter((f) => !wanted.has(f.split('.')[0]));

console.log(`\nMedia in use: ${used.size} file(s) + the hand model.\n`);
console.log(`  Downloaded and in use: ${ok}`);
console.log(`  Missing (still loads online, not offline): ${missing.length}`);
for (const m of missing) console.log(`     - ${m.kind}${m.what ? `: ${m.what}` : ''}\n       ${m.url}`);
console.log(`  Hand model: ${fs.existsSync(modelPath) ? 'here' : 'MISSING'}`);
const size = (f) => fs.statSync(path.join(mediaDir, f)).size;
console.log(`  Not used any more: ${unused.length}${unused.length ? ` (${(unused.reduce((s, f) => s + size(f), 0) / 1048576).toFixed(1)} MB)` : ''}`);
for (const f of unused) console.log(`     - ${f}`);

if (tidy && unused.length) {
  const bin = path.join(mediaDir, '_unused');
  fs.mkdirSync(bin, { recursive: true });
  for (const f of unused) fs.renameSync(path.join(mediaDir, f), path.join(bin, f));
  // Drop map lines that point at moved files (the booth reloads when the map changes).
  if (fs.existsSync(mapFile)) {
    const map = readJson(mapFile);
    const kept = Object.fromEntries(Object.entries(map).filter(([, p]) => !unused.includes(String(p).replace('/media/', ''))));
    if (Object.keys(kept).length !== Object.keys(map).length) fs.writeFileSync(mapFile, JSON.stringify(kept, null, 2) + '\n');
  }
  console.log(`\nMoved ${unused.length} unused file(s) to public\\media\\_unused. Delete that folder when you are happy.`);
} else if (unused.length) {
  console.log('\nTo move the unused files out of the way, run check-media.bat again and answer Y.');
}
if (missing.length || !fs.existsSync(modelPath)) {
  console.log('To get the missing ones: fetch-media.bat (with internet), or Staff menu -> Download all media.');
  process.exitCode = 1;
}
