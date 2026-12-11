import {
  deleteGithubPathsAtomic,
  isGithubConfigured,
  jsonResponse,
  readGithubJsonFile,
  verifyPin,
  type StudioEnv,
} from './_github';

interface MinimalProductRef {
  coverImage?: string;
  gallery?: string[];
}

export const onRequestPost: PagesFunction<StudioEnv> = async ({ request, env }) => {
  if (!verifyPin(request, env)) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  if (!isGithubConfigured(env)) {
    return jsonResponse({ ok: false, error: 'GITHUB_TOKEN / GITHUB_REPO not configured' }, 503);
  }

  try {
    const body = (await request.json()) as { fileNames?: string[] };
    const candidates = Array.isArray(body?.fileNames) ? body.fileNames : [];
    const safeNames = Array.from(
      new Set(
        candidates
          .map((n) => String(n).split('/').pop() || '')
          .filter((n) => /^[a-z0-9._-]+\.(webp|jpe?g|png)$/i.test(n) && !n.includes('..'))
      )
    );

    if (safeNames.length === 0) {
      return jsonResponse({ ok: true, mode: 'cloudflare', deleted: [] });
    }

    // Server-side guard: verify zero remaining products in collection.json reference these files
    const { content } = await readGithubJsonFile(env, 'src/data/collection.json');
    const stillReferenced = new Set<string>();
    if (Array.isArray(content)) {
      for (const item of content as MinimalProductRef[]) {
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
    }

    const orphans = safeNames.filter((name) => !stillReferenced.has(name));
    if (orphans.length === 0) {
      return jsonResponse({ ok: true, mode: 'cloudflare', deleted: [], skippedReferenced: safeNames });
    }

    const repoPaths = orphans.flatMap((name) => [
      `public/uploads/couture/${name}`,
      `public/uploads/couture/thumbs/${name}`,
    ]);

    const res = await deleteGithubPathsAtomic(
      env,
      repoPaths,
      `chore(studio): remove ${orphans.length} orphan couture media files`
    );

    return jsonResponse({
      ok: true,
      mode: 'cloudflare',
      deleted: orphans,
      commitSha: res.commitSha,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : 'Delete media failed' }, 500);
  }
};
