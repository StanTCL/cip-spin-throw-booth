// Copies MediaPipe's WebAssembly runtime from the installed npm package into
// public/mediapipe/wasm, so hand tracking loads from this laptop instead of a CDN.
// Runs automatically after `npm install` and before `npm run dev` / `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const dest = path.join(root, 'public', 'mediapipe', 'wasm');

if (!fs.existsSync(src)) {
  console.warn('[copy-mediapipe] @mediapipe/tasks-vision is not installed yet; run npm install.');
  process.exit(0);
}

fs.mkdirSync(dest, { recursive: true });
let copied = 0;
for (const name of fs.readdirSync(src)) {
  const from = path.join(src, name);
  const to = path.join(dest, name);
  const fresh = !fs.existsSync(to) || fs.statSync(to).size !== fs.statSync(from).size;
  if (fresh) {
    fs.copyFileSync(from, to);
    copied++;
  }
}
console.log(`[copy-mediapipe] wasm runtime ready in public/mediapipe/wasm (${copied} file(s) updated)`);
