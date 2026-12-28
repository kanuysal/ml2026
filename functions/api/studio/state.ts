import {
  isGithubConfigured,
  jsonResponse,
  listGithubDirectoryFiles,
  readGithubJsonFile,
  verifyPin,
  type StudioEnv,
} from './_github';

export const onRequestGet: PagesFunction<StudioEnv> = async ({ request, env }) => {
  if (!verifyPin(request, env)) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  if (!isGithubConfigured(env)) {
    return jsonResponse(
      {
        ok: false,
        mode: 'cloudflare',
        githubConfigured: false,
        error: 'Cloudflare Pages env vars (GITHUB_TOKEN, GITHUB_REPO) missing.',
      },
      503
    );
  }

  try {
    const [col, cfg, repoMediaFiles, thumbFiles, videoFiles] = await Promise.all([
      readGithubJsonFile(env, 'src/data/collection.json'),
      readGithubJsonFile(env, 'src/data/site-config.json'),
      listGithubDirectoryFiles(env, 'public/uploads/couture').catch(() => [] as string[]),
      listGithubDirectoryFiles(env, 'public/uploads/couture/thumbs').catch(() => [] as string[]),
      listGithubDirectoryFiles(env, 'public/uploads/videos', /\.(mp4|webm|mov|m4v)$/i).catch(
        () => [] as string[]
      ),
    ]);

    const mediaSet = new Set<string>(repoMediaFiles);
    if (Array.isArray(col.content)) {
      for (const rawItem of col.content as Array<{ coverImage?: unknown; gallery?: unknown }>) {
        if (typeof rawItem.coverImage === 'string' && rawItem.coverImage.startsWith('/uploads/couture/')) {
          const fname = rawItem.coverImage.split('/').pop();
          if (fname) mediaSet.add(fname);
        }
        if (Array.isArray(rawItem.gallery)) {
          for (const g of rawItem.gallery) {
            if (typeof g === 'string' && g.startsWith('/uploads/couture/')) {
              const fname = g.split('/').pop();
              if (fname) mediaSet.add(fname);
            }
          }
        }
      }
    }

    return jsonResponse({
      ok: true,
      mode: 'cloudflare',
      githubConfigured: true,
      collection: col.content,
      config: cfg.content,
      mediaFiles: Array.from(mediaSet).sort(),
      thumbFiles,
      videoFiles,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'GitHub read error';
    return jsonResponse({ ok: false, error: message }, 500);
  }
};