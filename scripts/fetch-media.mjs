// Downloads every online file the game uses, so the booth runs with Wi-Fi off.
//
// Run once on a computer WITH internet, from the project folder:
//     npm run fetch-media
// To include a question bank or settings file exported from the admin panel:
//     npm run fetch-media -- path\to\CIP_Questions_Bank_123.json path\to\CIP_Global_Settings_123.json
//
// What it does:
//   - question images, theme song, background video and logo -> public/media/
//     and writes "online URL -> local path" into content/media-map.json
//   - the MediaPipe hand model -> public/models/hand_landmarker.task
// Files already downloaded are skipped, so it is safe to run again.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mediaDir = path.join(root, 'public', 'media');
const modelDir = path.join(root, 'public', 'models');
const mapFile = path.join(root, 'content', 'media-map.json');

// Keep in step with throw/handTracker.ts.
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// JSON keys whose values are media URLs.
const MEDIA_KEYS = new Set(['imageUrl', 'themeSongUrl', 'backgroundVideoUrl', 'logoUrl']);
// The logo is a built-in default when settings.json has no logoUrl (see constants.ts).
const DEFAULT_LOGO_URL = 'https://i.imgur.com/ZLGVOAB.png';

const EXT_BY_TYPE = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
};

function collectUrls(value, found, key = '') {
  if (Array.isArray(value)) value.forEach((v) => collectUrls(v, found, key));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) collectUrls(v, found, k);
  } else if (typeof value === 'string' && MEDIA_KEYS.has(key) && /^https?:\/\//i.test(value)) {
    found.add(value);
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function extFor(url, contentType) {
  const type = (contentType || '').split(';')[0].trim().toLowerCase();
  if (EXT_BY_TYPE[type]) return EXT_BY_TYPE[type];
  const m = new URL(url).pathname.match(/\.([a-z0-9]{2,4})$/i);
  return m ? m[1].toLowerCase() : 'bin';
}

async function download(url) {
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') || '';
  if (type.includes('text/html')) {
    throw new Error('the link returns a web page, not the file itself (see README: "If a file will not download")');
  }
  return { bytes: Buffer.from(await res.arrayBuffer()), type };
}

async function main() {
  const sources = [path.join(root, 'content', 'questions.json'), path.join(root, 'content', 'settings.json')];
  for (const arg of process.argv.slice(2)) sources.push(path.resolve(arg));

  const urls = new Set([DEFAULT_LOGO_URL]);
  for (const file of sources) {
    if (!fs.existsSync(file)) {
      console.warn(`  ! not found, skipped: ${file}`);
      continue;
    }
    collectUrls(readJson(file), urls);
  }

  fs.mkdirSync(mediaDir, { recursive: true });
  fs.mkdirSync(modelDir, { recursive: true });
  const map = fs.existsSync(mapFile) ? readJson(mapFile) : {};

  let ok = 0;
  let skipped = 0;
  const failed = [];

  console.log(`Downloading ${urls.size} media file(s) and the hand model...\n`);
  const onDisk = fs.readdirSync(mediaDir);
  let restored = 0;
  for (const url of urls) {
    const existing = map[url];
    if (existing && fs.existsSync(path.join(root, 'public', existing))) {
      skipped++;
      continue;
    }
    // Files are named after their link, so one downloaded earlier is found even if
    // media-map.json was replaced (e.g. by copying an update over this folder).
    const prefix = crypto.createHash('sha1').update(url).digest('hex').slice(0, 12);
    const already = onDisk.find((f) => f.startsWith(`${prefix}.`));
    if (already) {
      map[url] = `/media/${already}`;
      restored++;
      continue;
    }
    try {
      const { bytes, type } = await download(url);
      const name = `${prefix}.${extFor(url, type)}`;
      fs.writeFileSync(path.join(mediaDir, name), bytes);
      map[url] = `/media/${name}`;
      ok++;
      console.log(`  ok   ${(bytes.length / 1024).toFixed(0).padStart(6)} KB  ${url}`);
    } catch (err) {
      failed.push(url);
      console.log(`  FAIL ${url}\n       ${err.message}`);
    }
  }

  const modelPath = path.join(modelDir, 'hand_landmarker.task');
  if (fs.existsSync(modelPath)) {
    console.log('  skip hand model (already downloaded)');
  } else {
    try {
      const { bytes } = await download(HAND_MODEL_URL);
      fs.writeFileSync(modelPath, bytes);
      console.log(`  ok   ${(bytes.length / 1024).toFixed(0).padStart(6)} KB  hand model`);
    } catch (err) {
      failed.push(HAND_MODEL_URL);
      console.log(`  FAIL hand model\n       ${err.message}`);
    }
  }

  fs.writeFileSync(mapFile, JSON.stringify(map, null, 2) + '\n');
  console.log(`\nDone: ${ok} downloaded, ${skipped + restored} already here${restored ? ` (${restored} re-linked)` : ''}, ${failed.length} failed.`);
  if (failed.length) {
    console.log('The game still works online for the failed files. See README to add them by hand.');
    process.exitCode = 1;
  }
}

main();
