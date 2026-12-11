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
    const [col, cfg, mediaFiles] = await Promise.all([
      readGithubJsonFile(env, 'src/data/collection.json'),
      readGithubJsonFile(env, 'src/data/site-config.json'),
      listGithubDirectoryFiles(env, 'public/uploads/couture'),
    ]);

    return jsonResponse({
      ok: true,
      mode: 'cloudflare',
      githubConfigured: true,
      collection: col.content,
      config: cfg.content,
      mediaFiles,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'GitHub read error';
    return jsonResponse({ ok: false, error: message }, 500);
  }
};
