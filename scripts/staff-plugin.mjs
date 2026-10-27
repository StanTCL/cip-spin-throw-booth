// Booth-only helpers for the staff menu, served by the local dev server (run.bat).
//   POST /__staff/fetch-media   body: { content: [...] }   streams progress lines (text)
// Downloads every media file the booth uses (including questions edited in the wheel's Game
// Admin) into public/media, plus the hand model, so the station works with Wi-Fi off.
import { fetchMedia } from './fetch-media.mjs';

export default function staffPlugin() {
  return {
    name: 'cip-staff',
    configureServer(server) {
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
