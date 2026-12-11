import {
  isGithubConfigured,
  jsonResponse,
  verifyPin,
  writeGithubTextFile,
  type StudioEnv,
} from './_github';

export const onRequestPost: PagesFunction<StudioEnv> = async ({ request, env }) => {
  if (!verifyPin(request, env)) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  if (!isGithubConfigured(env)) {
    return jsonResponse({ ok: false, error: 'GITHUB_TOKEN / GITHUB_REPO not configured' }, 503);
  }

  try {
    const body = (await request.json()) as { collection?: unknown[]; message?: string };
    if (!Array.isArray(body?.collection)) {
      return jsonResponse({ ok: false, error: 'collection array required' }, 400);
    }

    const formatted = JSON.stringify(body.collection, null, 2) + '\n';
    const res = await writeGithubTextFile(
      env,
      'src/data/collection.json',
      formatted,
      body.message || 'chore(studio): update couture collection'
    );

    return jsonResponse({ ok: true, mode: 'cloudflare', commitSha: res.commitSha });
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : 'Save failed' }, 500);
  }
};
