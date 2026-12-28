import fs from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Plugin } from 'vite';

const ROOT_DIR = process.cwd();
const COLLECTION_PATH = path.join(ROOT_DIR, 'src', 'data', 'collection.json');
const CONFIG_PATH = path.join(ROOT_DIR, 'src', 'data', 'site-config.json');
const UPLOADS_DIR = path.join(ROOT_DIR, 'public', 'uploads', 'couture');
const THUMBS_DIR = path.join(ROOT_DIR, 'public', 'uploads', 'couture', 'thumbs');
const VIDEOS_DIR = path.join(ROOT_DIR, 'public', 'uploads', 'videos');

async function resolveExpectedPin(): Promise<string> {
  if (process.env.STUDIO_PIN?.trim()) return process.env.STUDIO_PIN.trim();
  try {
    const raw = await fs.readFile(path.join(ROOT_DIR, '.env'), 'utf8');
    const match = raw.match(/^\s*STUDIO_PIN\s*=\s*(.+)\s*$/m);
    if (match?.[1]) return match[1].trim().replace(/^["']|["']$/g, '');
  } catch {
    // ignore missing .env
  }
  return '7138130';
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

export function studioDevPlugin(): Plugin {
  return {
    name: 'ml-studio-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlPath = req.url?.split('?')[0] ?? '';
        if (!urlPath.startsWith('/api/studio/')) {
          next();
          return;
        }

        const expectedPin = await resolveExpectedPin();
        const headerPin = String(req.headers['x-studio-pin'] || '').trim();

        try {
          if (urlPath === '/api/studio/auth' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const pin = String(body.pin ?? headerPin).trim();
            if (!pin || pin !== expectedPin) {
              sendJson(res, 401, { ok: false, error: 'Geçersiz PIN' });
              return;
            }
            sendJson(res, 200, { ok: true, mode: 'local' });
            return;
          }

          if (!headerPin || headerPin !== expectedPin) {
            sendJson(res, 401, { ok: false, error: 'Unauthorized' });
            return;
          }

          if (urlPath === '/api/studio/state' && req.method === 'GET') {
            const [colRaw, cfgRaw, dirEntries, thumbEntries, videoEntries] = await Promise.all([
              fs.readFile(COLLECTION_PATH, 'utf8'),
              fs.readFile(CONFIG_PATH, 'utf8'),
              fs.readdir(UPLOADS_DIR).catch(() => [] as string[]),
              fs.readdir(THUMBS_DIR).catch(() => [] as string[]),
              fs.readdir(VIDEOS_DIR).catch(() => [] as string[]),
            ]);

            const parsedCol = JSON.parse(colRaw) as Array<{
              coverImage?: string;
              gallery?: string[];
            }>;

            const mediaSet = new Set<string>(
              dirEntries.filter((name) => /\.(webp|jpe?g|png)$/i.test(name))
            );
            for (const item of parsedCol) {
              if (item.coverImage?.startsWith('/uploads/couture/')) {
                const f = item.coverImage.split('/').pop();
                if (f) mediaSet.add(f);
              }
              for (const g of item.gallery ?? []) {
                if (g.startsWith('/uploads/couture/')) {
                  const f = g.split('/').pop();
                  if (f) mediaSet.add(f);
                }
              }
            }

            const mediaFiles = Array.from(mediaSet).sort();
            const thumbFiles = thumbEntries
              .filter((name) => /\.(webp|jpe?g|png)$/i.test(name))
              .sort();
            const videoFiles = videoEntries
              .filter((name) => /\.(mp4|webm|mov|m4v)$/i.test(name))
              .sort();

            sendJson(res, 200, {
              ok: true,
              mode: 'local',
              githubConfigured: false,
              collection: parsedCol,
              config: JSON.parse(cfgRaw),
              mediaFiles,
              thumbFiles,
              videoFiles,
            });
            return;
          }

          if (urlPath === '/api/studio/save-collection' && req.method === 'POST') {
            const body = await readJsonBody(req);
            if (!Array.isArray(body.collection)) {
              sendJson(res, 400, { ok: false, error: 'collection array required' });
              return;
            }
            await fs.writeFile(COLLECTION_PATH, JSON.stringify(body.collection, null, 2) + '\n', 'utf8');
            sendJson(res, 200, { ok: true, mode: 'local' });
            return;
          }

          if (urlPath === '/api/studio/save-config' && req.method === 'POST') {
            const body = await readJsonBody(req);
            if (!body.config || typeof body.config !== 'object') {
              sendJson(res, 400, { ok: false, error: 'config object required' });
              return;
            }
            await fs.writeFile(CONFIG_PATH, JSON.stringify(body.config, null, 2) + '\n', 'utf8');
            sendJson(res, 200, { ok: true, mode: 'local' });
            return;
          }

          if (urlPath === '/api/studio/upload-media' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const rawName = String(body.fileName ?? '')
              .replace(/[^a-zA-Z0-9._-]/g, '-')
              .toLowerCase();
            const safeName = rawName.endsWith('.webp') ? rawName : `${rawName.replace(/\.[^.]+$/, '')}.webp`;
            const fullB64 = String(body.fullBase64 ?? '').replace(/^data:[^;]+;base64,/, '');
            const thumbB64 = String(body.thumbBase64 ?? '').replace(/^data:[^;]+;base64,/, '');

            if (!safeName || !fullB64 || !thumbB64) {
              sendJson(res, 400, { ok: false, error: 'fileName, fullBase64, and thumbBase64 required' });
              return;
            }

            await Promise.all([
              fs.mkdir(UPLOADS_DIR, { recursive: true }),
              fs.mkdir(THUMBS_DIR, { recursive: true }),
            ]);
            await Promise.all([
              fs.writeFile(path.join(UPLOADS_DIR, safeName), Buffer.from(fullB64, 'base64')),
              fs.writeFile(path.join(THUMBS_DIR, safeName), Buffer.from(thumbB64, 'base64')),
            ]);

            sendJson(res, 200, {
              ok: true,
              mode: 'local',
              fileName: safeName,
              url: `/uploads/couture/${safeName}`,
              thumbUrl: `/uploads/couture/thumbs/${safeName}`,
            });
            return;
          }

          if (urlPath === '/api/studio/upload-video' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const rawName = String(body.fileName ?? '')
              .replace(/[^a-zA-Z0-9._-]/g, '-')
              .toLowerCase();
            const safeName = /\.(mp4|webm|mov|m4v)$/i.test(rawName)
              ? rawName
              : `${rawName.replace(/\.[^.]+$/, '')}.mp4`;
            const videoB64 = String(body.videoBase64 ?? '').replace(/^data:[^;]+;base64,/, '');

            if (!safeName || !videoB64) {
              sendJson(res, 400, { ok: false, error: 'fileName and videoBase64 required' });
              return;
            }

            await fs.mkdir(VIDEOS_DIR, { recursive: true });
            await fs.writeFile(path.join(VIDEOS_DIR, safeName), Buffer.from(videoB64, 'base64'));

            sendJson(res, 200, {
              ok: true,
              mode: 'local',
              fileName: safeName,
              url: `/uploads/videos/${safeName}`,
            });
            return;
          }

          if (urlPath === '/api/studio/delete-media' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const candidates = Array.isArray(body.fileNames) ? body.fileNames : [];
            const safeNames = Array.from(
              new Set(
                candidates
                  .map((n) => String(n).split('/').pop() || '')
                  .filter((n) => /^[a-z0-9._-]+\.(webp|jpe?g|png)$/i.test(n) && !n.includes('..'))
              )
            );

            if (safeNames.length === 0) {
              sendJson(res, 200, { ok: true, mode: 'local', deleted: [] });
              return;
            }

            const colRaw = await fs.readFile(COLLECTION_PATH, 'utf8');
            const parsed = JSON.parse(colRaw) as Array<{ coverImage?: string; gallery?: string[] }>;
            const stillReferenced = new Set<string>();
            for (const item of parsed) {
              if (item.coverImage?.startsWith('/uploads/couture/')) {
                const fname = item.coverImage.split('/').pop();
                if (fname) stillReferenced.add(fname);
              }
              for (const g of item.gallery ?? []) {
                if (g.startsWith('/uploads/couture/')) {
                  const fname = g.split('/').pop();
                  if (fname) stillReferenced.add(fname);
                }
              }
            }

            const orphans = safeNames.filter((name) => !stillReferenced.has(name));
            await Promise.all(
              orphans.flatMap((name) => [
                fs.unlink(path.join(UPLOADS_DIR, name)).catch(() => {}),
                fs.unlink(path.join(THUMBS_DIR, name)).catch(() => {}),
              ])
            );

            sendJson(res, 200, {
              ok: true,
              mode: 'local',
              deleted: orphans,
              skippedReferenced: safeNames.filter((n) => stillReferenced.has(n)),
            });
            return;
          }

          sendJson(res, 404, { ok: false, error: 'Not found' });
        } catch (err) {
          sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Server error' });
        }
      });
    },
  };
}