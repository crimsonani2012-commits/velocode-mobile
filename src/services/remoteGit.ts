import type { GitRemoteConfig, IDEFile } from '../types/ide';

const BINARY_EXTS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'pdf', 'zip', 'tar', 'gz',
  '7z', 'apk', 'jar', 'aab', 'so', 'class', 'dex', 'woff', 'woff2', 'ttf', 'otf',
  'mp3', 'mp4', 'wav', 'ogg', 'mov', 'avi', 'exe', 'dll', 'bin',
]);

export function parseGitHubRepo(input: string): string | null {
  const clean = input.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  if (!clean) return null;
  const urlMatch = clean.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (urlMatch) return `${urlMatch[1]}/${urlMatch[2]}`;
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(clean)) return clean;
  return null;
}

function buildHeaders(token: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
  if (token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

function apiUrl(config: GitRemoteConfig, path: string): string {
  const base = (config.apiBase || 'https://api.github.com').replace(/\/+$/, '');
  return `${base}${path}`;
}

function decodeBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function isTextFile(path: string): boolean {
  const lower = path.toLowerCase();
  if (lower.includes('node_modules/') || lower.startsWith('.git/')) return false;
  const base = lower.split('/').pop() || lower;
  const ext = base.includes('.') ? base.split('.').pop() || '' : '';
  return !BINARY_EXTS.has(ext);
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.message) detail = `${detail}: ${errBody.message}`;
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export async function testRemoteRepo(config: GitRemoteConfig): Promise<{
  fullName: string;
  defaultBranch: string;
  isPrivate: boolean;
  canPush: boolean;
}> {
  const repo = parseGitHubRepo(config.repo);
  if (!repo) throw new Error('Invalid repository format (expected owner/repo)');
  const data = await fetchJson<{
    full_name: string;
    default_branch: string;
    private: boolean;
    permissions?: { push?: boolean };
  }>(apiUrl(config, `/repos/${repo}`), {
    headers: buildHeaders(config.token),
  });
  return {
    fullName: data.full_name,
    defaultBranch: data.default_branch,
    isPrivate: Boolean(data.private),
    canPush: Boolean(data.permissions?.push),
  };
}

export async function fetchRemoteBranches(config: GitRemoteConfig): Promise<string[]> {
  const repo = parseGitHubRepo(config.repo);
  if (!repo) throw new Error('Invalid repository format (expected owner/repo)');
  const data = await fetchJson<Array<{ name: string }>>(
    apiUrl(config, `/repos/${repo}/branches?per_page=30`),
    { headers: buildHeaders(config.token) }
  );
  return data.map((b) => b.name);
}

export interface PullResult {
  files: Record<string, string>;
  commitSha: string;
  branch: string;
  fileCount: number;
  skippedCount: number;
}

export async function pullFromRemote(config: GitRemoteConfig): Promise<PullResult> {
  const repo = parseGitHubRepo(config.repo);
  if (!repo) throw new Error('Invalid repository format (expected owner/repo)');
  const headers = buildHeaders(config.token);

  let branch = config.branch.trim();
  if (!branch) {
    const info = await testRemoteRepo(config);
    branch = info.defaultBranch;
  }

  const refData = await fetchJson<{ object: { sha: string } }>(
    apiUrl(config, `/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`),
    { headers }
  );
  const commitSha = refData.object.sha;

  const treeData = await fetchJson<{
    tree: Array<{ path: string; type: string; size?: number }>;
  }>(apiUrl(config, `/repos/${repo}/git/trees/${commitSha}?recursive=1`), { headers });

  const blobs = treeData.tree.filter(
    (item) => item.type === 'blob' && isTextFile(item.path) && (item.size ?? 0) <= 200_000
  );
  const MAX_FILES = 60;
  const selected = blobs.slice(0, MAX_FILES);
  const skippedCount = treeData.tree.filter((i) => i.type === 'blob').length - selected.length;

  const files: Record<string, string> = {};
  // Fetch in small parallel batches for smooth mobile performance
  const BATCH = 6;
  for (let i = 0; i < selected.length; i += BATCH) {
    const slice = selected.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async (item) => {
        const encodedPath = item.path
          .split('/')
          .map((seg) => encodeURIComponent(seg))
          .join('/');
        const data = await fetchJson<{ content?: string; encoding?: string }>(
          apiUrl(config, `/repos/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`),
          { headers }
        );
        if (data.content && data.encoding === 'base64') {
          files[item.path] = decodeBase64Utf8(data.content);
        }
      })
    );
  }

  return {
    files,
    commitSha,
    branch,
    fileCount: Object.keys(files).length,
    skippedCount: Math.max(0, skippedCount),
  };
}

export interface PushResult {
  commitSha: string;
  shortHash: string;
  branch: string;
  url: string;
}

export async function pushToRemote(
  config: GitRemoteConfig,
  files: IDEFile[],
  message: string
): Promise<PushResult> {
  const repo = parseGitHubRepo(config.repo);
  if (!repo) throw new Error('Invalid repository format (expected owner/repo)');
  if (!config.token.trim()) {
    throw new Error('Personal Access Token is required to push');
  }
  const headers = buildHeaders(config.token);
  const branch = config.branch.trim() || 'main';

  // 1. Resolve current branch HEAD
  const refData = await fetchJson<{ object: { sha: string } }>(
    apiUrl(config, `/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`),
    { headers }
  );
  const parentCommitSha = refData.object.sha;

  // 2. Get base tree SHA
  const parentCommit = await fetchJson<{ tree: { sha: string } }>(
    apiUrl(config, `/repos/${repo}/git/commits/${parentCommitSha}`),
    { headers }
  );

  // 3. Create new tree with current workspace text files
  const treeEntries = files.map((f) => ({
    path: f.path,
    mode: '100644',
    type: 'blob',
    content: f.content,
  }));

  const newTree = await fetchJson<{ sha: string }>(
    apiUrl(config, `/repos/${repo}/git/trees`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        base_tree: parentCommit.tree.sha,
        tree: treeEntries,
      }),
    }
  );

  // 4. Create commit object
  const newCommit = await fetchJson<{ sha: string; html_url?: string }>(
    apiUrl(config, `/repos/${repo}/git/commits`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message: message.trim() || 'Update from VeloCode Mobile IDE',
        tree: newTree.sha,
        parents: [parentCommitSha],
      }),
    }
  );

  // 5. Update remote branch ref
  await fetchJson(apiUrl(config, `/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`), {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ sha: newCommit.sha, force: false }),
  });

  return {
    commitSha: newCommit.sha,
    shortHash: newCommit.sha.slice(0, 7),
    branch,
    url: newCommit.html_url ?? `https://github.com/${repo}/commit/${newCommit.sha}`,
  };
}
