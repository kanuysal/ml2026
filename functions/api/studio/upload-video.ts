import {
  commitMultipleBinaryFiles,
  isGithubConfigured,
  jsonResponse,
  verifyPin,
  type StudioEnv,
} from './_github';

const ALLOWED_EXT = /\.(mp4|webm|mov|m4v)$/i;

export const onRequestPost: PagesFunction<StudioEnv> = async ({ request, env }) => {
  if (!verifyPin(request, env)) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  if (!isGithubConfigured(env)) {
    return jsonResponse({ ok: false, error: 'GITHUB_TOKEN / GITHUB_REPO not configured' }, 503);
  }

  try {
    const body = (await request.json()) as {
      fileName?: string;
      videoBase64?: string;
    };

    const rawName = (body?.fileName || '').replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
    const safeName = ALLOWED_EXT.test(rawName) ? rawName : `${rawName.replace(/\.[^.]+$/, '')}.mp4`;
    const base64Content = (body?.videoBase64 || '').replace(/^data:[^;]+;base64,/, '');

    if (!safeName || !base64Content) {
      return jsonResponse({ ok: false, error: 'fileName and videoBase64 required' }, 400);
    }

    const res = await commitMultipleBinaryFiles(
      env,
      [{ path: `public/uploads/videos/${safeName}`, base64Content }],
      `chore(studio): upload popup video ${safeName}`
    );

    return jsonResponse({
      ok: true,
      mode: 'cloudflare',
      fileName: safeName,
      url: `/uploads/videos/${safeName}`,
      commitSha: res.commitSha,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : 'Video upload failed' }, 500);
  }
};
