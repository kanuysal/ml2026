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
    const body = (await request.json()) as { config?: Record<string, unknown>; message?: string };
    if (!body?.config || typeof body.config !== 'object') {
      return jsonResponse({ ok: false, error: 'config object required' }, 400);
    }

    const formatted = JSON.stringify(body.config, null, 2) + '\n';
    const res = await writeGithubTextFile(
      env,
      'src/data/site-config.json',
      formatted,
      body.message || 'chore(studio): update site config & homepage popup'
    );

    return jsonResponse({ ok: true, mode: 'cloudflare', commitSha: res.commitSha });
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : 'Save failed' }, 500);
  }
};
