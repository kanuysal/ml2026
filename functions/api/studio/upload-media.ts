import {
  commitMultipleBinaryFiles,
  isGithubConfigured,
  jsonResponse,
  verifyPin,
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
    const body = (await request.json()) as {
      fileName?: string;
      fullBase64?: string;
      thumbBase64?: string;
    };

    const rawName = (body?.fileName || '').replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
    const safeName = rawName.endsWith('.webp') ? rawName : `${rawName.replace(/\.[^.]+$/, '')}.webp`;

    if (!safeName || !body.fullBase64 || !body.thumbBase64) {
      return jsonResponse({ ok: false, error: 'fileName, fullBase64, and thumbBase64 required' }, 400);
    }

    const stripDataUrl = (b64: string) => b64.replace(/^data:[^;]+;base64,/, '');

    const res = await commitMultipleBinaryFiles(
      env,
      [
        { path: `public/uploads/couture/${safeName}`, base64Content: stripDataUrl(body.fullBase64) },
        { path: `public/uploads/couture/thumbs/${safeName}`, base64Content: stripDataUrl(body.thumbBase64) },
      ],
      `chore(studio): upload ${safeName}`
    );

    return jsonResponse({
      ok: true,
      mode: 'cloudflare',
      fileName: safeName,
      url: `/uploads/couture/${safeName}`,
      thumbUrl: `/uploads/couture/thumbs/${safeName}`,
      commitSha: res.commitSha,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : 'Upload failed' }, 500);
  }
};
