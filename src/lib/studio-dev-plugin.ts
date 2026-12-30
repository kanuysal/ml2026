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

async function readLocalEnvVars(): Promise<Record<string, string>> {
  const envMap: Record<string, string> = {};
  for (const fileName of ['.env', '.dev.vars']) {
    try {
      const raw = await fs.readFile(path.join(ROOT_DIR, fileName), 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (key && !(key in envMap)) {
          envMap[key] = val;
        }
      }
    } catch {
      // ignore missing env file
    }
  }
  return envMap;
}

async function resolveExpectedPin(): Promise<string> {
  if (process.env.STUDIO_PIN?.trim()) return process.env.STUDIO_PIN.trim();
  const fileEnv = await readLocalEnvVars();
  return fileEnv.STUDIO_PIN?.trim() || '7138130';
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

          if (urlPath === '/api/studio/dispatch-sync' && req.method === 'POST') {
            const fileEnv = await readLocalEnvVars();
            const getVar = (k: string) => process.env[k]?.trim() || fileEnv[k]?.trim() || '';
            const token = getVar('SYNC_GITHUB_TOKEN') || getVar('GITHUB_TOKEN');
            if (!token) {
              sendJson(res, 503, {
                ok: false,
                error: 'Yerel .env / .dev.vars içinde SYNC_GITHUB_TOKEN veya GITHUB_TOKEN tanımlı değil.',
              });
              return;
            }

            const body = await readJsonBody(req);
            const rawTargets = Array.isArray(body.targets)
              ? (body.targets as Array<{ id?: string; label?: string; repo?: string; branch?: string }>)
              : [];
            if (rawTargets.length === 0) {
              sendJson(res, 400, { ok: false, error: 'targets array is required' });
              return;
            }

            const sourceRepo = getVar('GITHUB_REPO') || 'kanuysal/ML2026';
            const allowedOwner = (
              getVar('ALLOWED_SYNC_OWNER') ||
              sourceRepo.split('/')[0] ||
              'kanuysal'
            )
              .trim()
              .toLowerCase();
            const repoPattern = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
            const normalizedTargets: Array<{ id?: string; label: string; repo: string; branch: string }> = [];

            for (const item of rawTargets) {
              const id = item?.id ? String(item.id).trim() : undefined;
              const repo = String(item?.repo || '').trim();
              const label = String(item?.label || repo).trim();
              const branch = String(item?.branch || 'main').trim() || 'main';
              if (!repoPattern.test(repo)) {
                sendJson(res, 400, {
                  ok: false,
                  error: `Invalid repo format: "${repo}". Expected owner/repo.`,
                });
                return;
              }
              const owner = repo.split('/')[0]!.toLowerCase();
              if (owner !== allowedOwner) {
                sendJson(res, 403, {
                  ok: false,
                  error: `Forbidden target owner "${owner}". Only "${allowedOwner}/*" repositories are allowed.`,
                });
                return;
              }
              normalizedTargets.push({ ...(id ? { id } : {}), label, repo, branch });
            }

            const ghHeaders = {
              Accept: 'application/vnd.github+json',
              Authorization: `Bearer ${token}`,
              'User-Agent': 'MinaLidya-Satellite-Dispatcher/1.0',
              'X-GitHub-Api-Version': '2022-11-28',
              'Content-Type': 'application/json',
            };
            const forceWorkflow = body.mode === 'workflow';

            const results = await Promise.all(
              normalizedTargets.map(async (target) => {
                const triggeredAt = new Date().toISOString();
                const idPart = target.id ? { id: target.id } : {};

                if (!forceWorkflow) {
                  const dispatchRes = await fetch(
                    `https://api.github.com/repos/${target.repo}/dispatches`,
                    {
                      method: 'POST',
                      headers: ghHeaders,
                      body: JSON.stringify({
                        event_type: 'sync-couture-catalog',
                        client_payload: {
                          source_repo: sourceRepo,
                          target_label: target.label,
                          triggered_at: triggeredAt,
                        },
                      }),
                    }
                  );

                  if (dispatchRes.ok) {
                    return {
                      ...idPart,
                      label: target.label,
                      repo: target.repo,
                      status: 'dispatched' as const,
                      httpStatus: dispatchRes.status,
                      message: 'repository_dispatch (sync-couture-catalog) dispatched',
                    };
                  }

                  const errText = await dispatchRes.text().catch(() => '');
                  if (dispatchRes.status !== 404 && dispatchRes.status !== 422 && !body.workflowFallback) {
                    return {
                      ...idPart,
                      label: target.label,
                      repo: target.repo,
                      status: 'error' as const,
                      httpStatus: dispatchRes.status,
                      message:
                        dispatchRes.status === 401 || dispatchRes.status === 403
                          ? `Token lacks repo/actions scope (${dispatchRes.status})`
                          : `GitHub API error (${dispatchRes.status}): ${errText.slice(0, 120)}`,
                    };
                  }
                }

                const wfRes = await fetch(
                  `https://api.github.com/repos/${target.repo}/actions/workflows/sync-catalog.yml/dispatches`,
                  {
                    method: 'POST',
                    headers: ghHeaders,
                    body: JSON.stringify({
                      ref: target.branch,
                      inputs: {
                        source_repo: sourceRepo,
                        triggered_at: triggeredAt,
                      },
                    }),
                  }
                );

                if (wfRes.ok) {
                  return {
                    ...idPart,
                    label: target.label,
                    repo: target.repo,
                    status: 'dispatched' as const,
                    httpStatus: wfRes.status,
                    message: `workflow_dispatch (${target.branch}) dispatched`,
                  };
                }

                const wfErr = await wfRes.text().catch(() => '');
                return {
                  ...idPart,
                  label: target.label,
                  repo: target.repo,
                  status: 'error' as const,
                  httpStatus: wfRes.status,
                  message:
                    wfRes.status === 404
                      ? '404 Repo/Workflow not found (.github/workflows/sync-catalog.yml)'
                      : wfRes.status === 401 || wfRes.status === 403
                        ? `Token lacks repo/actions scope (${wfRes.status})`
                        : `GitHub API error (${wfRes.status}): ${wfErr.slice(0, 120)}`,
                };
              })
            );

            sendJson(res, 200, { ok: true, results });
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