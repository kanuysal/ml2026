import { jsonResponse, verifyPin, type StudioEnv } from './_github';

interface SyncTargetInput {
  id?: string;
  label?: string;
  repo?: string;
  branch?: string;
}

interface SyncDispatchResult {
  id?: string;
  label: string;
  repo: string;
  status: 'dispatched' | 'error';
  httpStatus: number;
  message: string;
}

const REPO_PATTERN = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;

function resolveAllowedOwner(env: StudioEnv): string {
  const fromAllowed = env.ALLOWED_SYNC_OWNER?.trim();
  if (fromAllowed) return fromAllowed.toLowerCase();
  const fromRepo = env.GITHUB_REPO?.trim().split('/')[0]?.trim();
  if (fromRepo) return fromRepo.toLowerCase();
  return 'kanuysal';
}

function githubDispatchHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'User-Agent': 'MinaLidya-Satellite-Dispatcher/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
}

function formatGitHubError(status: number, bodyText: string, mode: 'dispatch' | 'workflow'): string {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText) as { message?: string };
    if (parsed?.message) detail = parsed.message;
  } catch {
    detail = bodyText.slice(0, 120);
  }

  if (status === 404) {
    return mode === 'workflow'
      ? '404 Repo/Workflow not found (.github/workflows/sync-catalog.yml)'
      : '404 Repo/Workflow not found or token lacks repo access';
  }
  if (status === 401 || status === 403) {
    return `Token lacks repo/actions scope (${status})`;
  }
  if (status === 422) {
    return `Workflow/event rejected (422)${detail ? `: ${detail}` : ''}`;
  }
  return `GitHub API error (${status})${detail ? `: ${detail}` : ''}`;
}

export const onRequestPost: PagesFunction<StudioEnv> = async ({ request, env }) => {
  if (!verifyPin(request, env)) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  const token = (env.SYNC_GITHUB_TOKEN || env.GITHUB_TOKEN || '').trim();
  if (!token) {
    return jsonResponse(
      { ok: false, error: 'SYNC_GITHUB_TOKEN or GITHUB_TOKEN not configured' },
      503
    );
  }

  try {
    const body = (await request.json()) as {
      targets?: SyncTargetInput[];
      mode?: 'dispatch' | 'workflow';
      workflowFallback?: boolean;
    };

    const rawTargets = Array.isArray(body?.targets) ? body.targets : [];
    if (rawTargets.length === 0) {
      return jsonResponse({ ok: false, error: 'targets array is required' }, 400);
    }

    const allowedOwner = resolveAllowedOwner(env);
    const normalizedTargets: Array<{ id?: string; label: string; repo: string; branch: string }> = [];

    for (const item of rawTargets) {
      const id = item?.id ? String(item.id).trim() : undefined;
      const repo = String(item?.repo || '').trim();
      const label = String(item?.label || repo).trim();
      const branch = String(item?.branch || 'main').trim() || 'main';

      if (!REPO_PATTERN.test(repo)) {
        return jsonResponse(
          { ok: false, error: `Invalid repo format: "${repo}". Expected owner/repo.` },
          400
        );
      }

      const owner = repo.split('/')[0]!.toLowerCase();
      if (owner !== allowedOwner) {
        return jsonResponse(
          {
            ok: false,
            error: `Forbidden target owner "${owner}". Only "${allowedOwner}/*" repositories are allowed.`,
          },
          403
        );
      }

      normalizedTargets.push({ ...(id ? { id } : {}), label, repo, branch });
    }

    const sourceRepo = env.GITHUB_REPO?.trim() || 'kanuysal/ML2026';
    const headers = githubDispatchHeaders(token);
    const forceWorkflow = body?.mode === 'workflow';

    const results: SyncDispatchResult[] = await Promise.all(
      normalizedTargets.map(async (target) => {
        const triggeredAt = new Date().toISOString();
        const idPart = target.id ? { id: target.id } : {};

        if (!forceWorkflow) {
          const dispatchUrl = `https://api.github.com/repos/${target.repo}/dispatches`;
          const dispatchRes = await fetch(dispatchUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              event_type: 'sync-couture-catalog',
              client_payload: {
                source_repo: sourceRepo,
                target_label: target.label,
                triggered_at: triggeredAt,
              },
            }),
          });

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

          const dispatchErrText = await dispatchRes.text().catch(() => '');
          if (dispatchRes.status !== 404 && dispatchRes.status !== 422 && !body?.workflowFallback) {
            return {
              ...idPart,
              label: target.label,
              repo: target.repo,
              status: 'error' as const,
              httpStatus: dispatchRes.status,
              message: formatGitHubError(dispatchRes.status, dispatchErrText, 'dispatch'),
            };
          }
        }

        const wfUrl = `https://api.github.com/repos/${target.repo}/actions/workflows/sync-catalog.yml/dispatches`;
        const wfRes = await fetch(wfUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ref: target.branch,
            inputs: {
              source_repo: sourceRepo,
              triggered_at: triggeredAt,
            },
          }),
        });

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

        const wfErrText = await wfRes.text().catch(() => '');
        return {
          ...idPart,
          label: target.label,
          repo: target.repo,
          status: 'error' as const,
          httpStatus: wfRes.status,
          message: formatGitHubError(wfRes.status, wfErrText, 'workflow'),
        };
      })
    );

    return jsonResponse({ ok: true, results });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Satellite dispatch failed' },
      500
    );
  }
};
