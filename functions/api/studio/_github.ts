export interface StudioEnv {
  STUDIO_PIN?: string;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
  SYNC_GITHUB_TOKEN?: string;
  ALLOWED_SYNC_OWNER?: string;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function verifyPin(request: Request, env: StudioEnv, bodyPin?: string): boolean {
  const expected = (env.STUDIO_PIN || '7138130').trim();
  const headerPin = request.headers.get('X-Studio-Pin')?.trim();
  const provided = bodyPin?.trim() || headerPin || '';
  return provided.length > 0 && provided === expected;
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function decodeBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function githubHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'MinaLidya-Studio-CMS/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export function isGithubConfigured(env: StudioEnv): boolean {
  return Boolean(env.GITHUB_TOKEN?.trim() && env.GITHUB_REPO?.trim());
}

export async function readGithubJsonFile(
  env: StudioEnv,
  repoPath: string
): Promise<{ content: unknown; sha: string }> {
  const repo = env.GITHUB_REPO!.trim();
  const branch = (env.GITHUB_BRANCH || 'main').trim();
  const token = env.GITHUB_TOKEN!.trim();

  const res = await fetch(
    `https://api.github.com/repos/${repo}/contents/${repoPath}?ref=${encodeURIComponent(branch)}`,
    { headers: githubHeaders(token) }
  );
  if (!res.ok) {
    throw new Error(`GitHub read failed (${res.status}) for ${repoPath}`);
  }
  const json = (await res.json()) as { content: string; sha: string };
  return {
    content: JSON.parse(decodeBase64Utf8(json.content)) as unknown,
    sha: json.sha,
  };
}

export async function writeGithubTextFile(
  env: StudioEnv,
  repoPath: string,
  textContent: string,
  commitMessage: string
): Promise<{ commitSha?: string }> {
  const repo = env.GITHUB_REPO!.trim();
  const branch = (env.GITHUB_BRANCH || 'main').trim();
  const token = env.GITHUB_TOKEN!.trim();

  const metaRes = await fetch(
    `https://api.github.com/repos/${repo}/contents/${repoPath}?ref=${encodeURIComponent(branch)}`,
    { headers: githubHeaders(token) }
  );

  let currentSha: string | undefined;
  if (metaRes.ok) {
    const meta = (await metaRes.json()) as { sha: string };
    currentSha = meta.sha;
  }

  const putRes = await fetch(`https://api.github.com/repos/${repo}/contents/${repoPath}`, {
    method: 'PUT',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: commitMessage,
      content: encodeBase64Utf8(textContent),
      branch,
      ...(currentSha ? { sha: currentSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`GitHub commit failed (${putRes.status}): ${errText}`);
  }

  const result = (await putRes.json()) as { commit?: { sha?: string } };
  return { commitSha: result.commit?.sha };
}

export async function listGithubDirectoryFiles(
  env: StudioEnv,
  repoDir: string,
  extRegex: RegExp = /\.(webp|jpe?g|png)$/i
): Promise<string[]> {
  const repo = env.GITHUB_REPO!.trim();
  const branch = (env.GITHUB_BRANCH || 'main').trim();
  const token = env.GITHUB_TOKEN!.trim();

  const res = await fetch(
    `https://api.github.com/repos/${repo}/contents/${repoDir}?ref=${encodeURIComponent(branch)}`,
    { headers: githubHeaders(token) }
  );
  if (!res.ok) return [];
  const entries = (await res.json()) as Array<{ name: string; type: string }>;
  if (!Array.isArray(entries)) return [];
  return entries
    .filter((e) => e.type === 'file' && extRegex.test(e.name))
    .map((e) => e.name)
    .sort();
}

export async function commitMultipleBinaryFiles(
  env: StudioEnv,
  files: Array<{ path: string; base64Content: string }>,
  commitMessage: string
): Promise<{ commitSha: string }> {
  const repo = env.GITHUB_REPO!.trim();
  const branch = (env.GITHUB_BRANCH || 'main').trim();
  const token = env.GITHUB_TOKEN!.trim();
  const headers = {
    ...githubHeaders(token),
    'Content-Type': 'application/json',
  };

  const refRes = await fetch(`https://api.github.com/repos/${repo}/git/ref/heads/${branch}`, {
    headers,
  });
  if (!refRes.ok) throw new Error(`GitHub ref failed (${refRes.status})`);
  const refJson = (await refRes.json()) as { object: { sha: string } };
  const latestCommitSha = refJson.object.sha;

  const commitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits/${latestCommitSha}`, {
    headers,
  });
  if (!commitRes.ok) throw new Error(`GitHub commit lookup failed (${commitRes.status})`);
  const commitJson = (await commitRes.json()) as { tree: { sha: string } };
  const baseTreeSha = commitJson.tree.sha;

  const treeEntries = await Promise.all(
    files.map(async (file) => {
      const blobRes = await fetch(`https://api.github.com/repos/${repo}/git/blobs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          content: file.base64Content,
          encoding: 'base64',
        }),
      });
      if (!blobRes.ok) throw new Error(`GitHub blob failed (${blobRes.status}) for ${file.path}`);
      const blobJson = (await blobRes.json()) as { sha: string };
      return {
        path: file.path,
        mode: '100644' as const,
        type: 'blob' as const,
        sha: blobJson.sha,
      };
    })
  );

  const treeRes = await fetch(`https://api.github.com/repos/${repo}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeEntries,
    }),
  });
  if (!treeRes.ok) throw new Error(`GitHub tree create failed (${treeRes.status})`);
  const treeJson = (await treeRes.json()) as { sha: string };

  const newCommitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: commitMessage,
      tree: treeJson.sha,
      parents: [latestCommitSha],
    }),
  });
  if (!newCommitRes.ok) throw new Error(`GitHub commit create failed (${newCommitRes.status})`);
  const newCommitJson = (await newCommitRes.json()) as { sha: string };

  const updateRefRes = await fetch(`https://api.github.com/repos/${repo}/git/refs/heads/${branch}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ sha: newCommitJson.sha, force: false }),
  });
  if (!updateRefRes.ok) throw new Error(`GitHub ref update failed (${updateRefRes.status})`);

  return { commitSha: newCommitJson.sha };
}

export async function deleteGithubPathsAtomic(
  env: StudioEnv,
  repoPaths: string[],
  commitMessage: string
): Promise<{ commitSha?: string; deleted: string[] }> {
  if (repoPaths.length === 0) return { deleted: [] };
  const repo = env.GITHUB_REPO!.trim();
  const branch = (env.GITHUB_BRANCH || 'main').trim();
  const token = env.GITHUB_TOKEN!.trim();
  const headers = {
    ...githubHeaders(token),
    'Content-Type': 'application/json',
  };

  const refRes = await fetch(`https://api.github.com/repos/${repo}/git/ref/heads/${branch}`, {
    headers,
  });
  if (!refRes.ok) throw new Error(`GitHub ref failed (${refRes.status})`);
  const refJson = (await refRes.json()) as { object: { sha: string } };
  const latestCommitSha = refJson.object.sha;

  const commitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits/${latestCommitSha}`, {
    headers,
  });
  if (!commitRes.ok) throw new Error(`GitHub commit lookup failed (${commitRes.status})`);
  const commitJson = (await commitRes.json()) as { tree: { sha: string } };
  const baseTreeSha = commitJson.tree.sha;

  const existingChecks = await Promise.all(
    repoPaths.map(async (repoPath) => {
      const checkRes = await fetch(
        `https://api.github.com/repos/${repo}/contents/${repoPath}?ref=${encodeURIComponent(branch)}`,
        { method: 'HEAD', headers: githubHeaders(token) }
      );
      return checkRes.ok ? repoPath : null;
    })
  );
  const existingPaths = existingChecks.filter((p): p is string => Boolean(p));
  if (existingPaths.length === 0) return { deleted: [] };

  const treeRes = await fetch(`https://api.github.com/repos/${repo}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: existingPaths.map((repoPath) => ({
        path: repoPath,
        mode: '100644' as const,
        type: 'blob' as const,
        sha: null,
      })),
    }),
  });
  if (!treeRes.ok) throw new Error(`GitHub delete tree failed (${treeRes.status})`);
  const treeJson = (await treeRes.json()) as { sha: string };

  const newCommitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: commitMessage,
      tree: treeJson.sha,
      parents: [latestCommitSha],
    }),
  });
  if (!newCommitRes.ok) throw new Error(`GitHub delete commit failed (${newCommitRes.status})`);
  const newCommitJson = (await newCommitRes.json()) as { sha: string };

  const updateRefRes = await fetch(`https://api.github.com/repos/${repo}/git/refs/heads/${branch}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ sha: newCommitJson.sha, force: false }),
  });
  if (!updateRefRes.ok) throw new Error(`GitHub ref update failed (${updateRefRes.status})`);

  return { commitSha: newCommitJson.sha, deleted: existingPaths };
}
