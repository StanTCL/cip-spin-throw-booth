// Booth-only helpers for the staff menu, served by the local dev server (run.bat).
//   POST /__staff/fetch-media   body: { content: [...] }   streams progress lines (text)
//   GET  /__staff/station-backup        this laptop's saved setup (station-data/backup.json), 404 if none
//   POST /__staff/station-backup        save it (the previous copy is kept as backup.prev.json)
// Downloads every media file the booth uses (including questions edited in the wheel's Game
// Admin) into public/media, plus the hand model, so the station works with Wi-Fi off.
import { fetchMedia } from './fetch-media.mjs';
import fs from 'node:fs';
import path from 'node:path';

const MAX_BACKUP = 50 * 1024 * 1024;

function stationBackup(root) {
  const dir = path.join(root, 'station-data');
  const file = path.join(dir, 'backup.json');
  const prev = path.join(dir, 'backup.prev.json');
  return (req, res) => {
    res.setHeader('x-cip-staff', '1');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'GET') {
      if (!fs.existsSync(file)) {
        res.statusCode = 404;
        res.end('no backup yet');
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(fs.readFileSync(file));
      return;
    }
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end();
      return;
    }
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size <= MAX_BACKUP) chunks.push(c);
    });
    req.on('end', () => {
      try {
        if (size > MAX_BACKUP) throw new Error('backup too large');
        const text = Buffer.concat(chunks).toString('utf8');
        const b = JSON.parse(text);
        if (!b || b.app !== 'cip-spin-throw' || typeof b.data !== 'object') throw new Error('not a station backup');
        fs.mkdirSync(dir, { recursive: true });
        if (fs.existsSync(file)) fs.copyFileSync(file, prev);
        // Write then rename, so a power cut mid-save never leaves a half-written file.
        const tmp = `${file}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(b, null, 2));
        fs.renameSync(tmp, file);
        res.end('saved');
      } catch (err) {
        res.statusCode = 400;
        res.end(String(err?.message ?? err));
      }
    });
  };
}

export default function staffPlugin() {
  return {
    name: 'cip-staff',
    configureServer(server) {
      server.middlewares.use('/__staff/station-backup', stationBackup(server.config.root));
      server.middlewares.use('/__staff/fetch-media', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', async () => {
          let content = [];
          try {
            content = JSON.parse(body || '{}').content ?? [];
          } catch {
            /* ignore */
          }
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          const log = (line) => res.write(`${line}\n`);
          try {
            const r = await fetchMedia({ content, log });
            res.end(`__RESULT__${JSON.stringify(r)}\n`);
          } catch (err) {
            res.end(`__ERROR__${err?.message ?? err}\n`);
          }
        });
      });
    },
  };
}
