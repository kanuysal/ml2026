import { isGithubConfigured, jsonResponse, verifyPin, type StudioEnv } from './_github';

export const onRequestPost: PagesFunction<StudioEnv> = async ({ request, env }) => {
  let bodyPin: string | undefined;
  try {
    const body = (await request.json()) as { pin?: string };
    bodyPin = body?.pin;
  } catch {
    bodyPin = undefined;
  }

  if (!verifyPin(request, env, bodyPin)) {
    return jsonResponse({ ok: false, error: 'Geçersiz PIN' }, 401);
  }

  return jsonResponse({
    ok: true,
    mode: 'cloudflare',
    githubConfigured: isGithubConfigured(env),
  });
};
