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
// Old links that broke -> where the file lives now (see content/media-aliases.json).
const aliasFile = path.join(root, 'content', 'media-aliases.json');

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

// Some sites (e.g. stock-video sites) refuse downloads that don't look like a web browser.
const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  Accept: 'image/avif,image/webp,image/*,video/*,audio/*,*/*;q=0.8',
  'Accept-Language': 'en-SG,en;q=0.9',
};

async function download(url) {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(120_000),
    headers: { ...BROWSER_HEADERS, Referer: `${new URL(url).origin}/` },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') || '';
  if (type.includes('text/html')) {
    throw new Error('the link returns a web page, not the file itself (see README: "If a file will not download")');
  }
  return { bytes: Buffer.from(await res.arrayBuffer()), type };
}

/**
 * Downloads everything. `files`: extra JSON files to read media links from; `content`: extra
 * already-parsed content (e.g. the question bank and settings edited in the wheel's Game Admin,
 * sent by the staff menu's "Download all media" button). `log` receives progress lines.
 * Returns a summary.
 */
export async function fetchMedia({ files = [], content = [], log = console.log } = {}) {
  const sources = [path.join(root, 'content', 'questions.json'), path.join(root, 'content', 'settings.json'), ...files.map((f) => path.resolve(f))];

  const urls = new Set([DEFAULT_LOGO_URL]);
  for (const file of sources) {
    if (!fs.existsSync(file)) {
      log(`  ! not found, skipped: ${file}`);
      continue;
    }
    collectUrls(readJson(file), urls);
  }
  for (const c of content) collectUrls(c, urls);

  fs.mkdirSync(mediaDir, { recursive: true });
  fs.mkdirSync(modelDir, { recursive: true });
  const map = fs.existsSync(mapFile) ? readJson(mapFile) : {};
  const aliases = fs.existsSync(aliasFile) ? readJson(aliasFile) : {};

  let ok = 0;
  let skipped = 0;
  const failed = [];

  log(`Downloading ${urls.size} media file(s) and the hand model...\n`);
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
    // A link that moved: download from where it lives now, but keep it under the old link too.
    const from = typeof aliases[url] === 'string' ? aliases[url] : url;
    try {
      const { bytes, type } = await download(from);
      const name = `${prefix}.${extFor(from, type)}`;
      fs.writeFileSync(path.join(mediaDir, name), bytes);
      map[url] = `/media/${name}`;
      if (from !== url) map[from] = `/media/${name}`;
      ok++;
      log(`  ok   ${(bytes.length / 1024).toFixed(0).padStart(6)} KB  ${url}${from !== url ? `\n       (moved; taken from ${from})` : ''}`);
    } catch (err) {
      failed.push(url);
      log(`  FAIL ${url}\n       ${err.message}`);
    }
  }

  const modelPath = path.join(modelDir, 'hand_landmarker.task');
  if (fs.existsSync(modelPath)) {
    log('  skip hand model (already downloaded)');
  } else {
    try {
      const { bytes } = await download(HAND_MODEL_URL);
      fs.writeFileSync(modelPath, bytes);
      log(`  ok   ${(bytes.length / 1024).toFixed(0).padStart(6)} KB  hand model`);
    } catch (err) {
      failed.push(HAND_MODEL_URL);
      log(`  FAIL hand model\n       ${err.message}`);
    }
  }

  // Only rewrite the map when it changed (the booth reloads when it does).
  const before = fs.existsSync(mapFile) ? fs.readFileSync(mapFile, 'utf8') : '';
  const after = JSON.stringify(map, null, 2) + '\n';
  if (after !== before) fs.writeFileSync(mapFile, after);
  log(`\nDone: ${ok} downloaded, ${skipped + restored} already here${restored ? ` (${restored} re-linked)` : ''}, ${failed.length} failed.`);
  if (failed.length) log('The game still works online for the failed files. See README to add them by hand.');
  return { total: urls.size + 1, downloaded: ok, already: skipped + restored, failed, mapChanged: after !== before };
}

// Run from the command line (npm run fetch-media / fetch-media.bat).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fetchMedia({ files: process.argv.slice(2) }).then((r) => {
    if (r.failed.length) process.exitCode = 1;
  });
}
