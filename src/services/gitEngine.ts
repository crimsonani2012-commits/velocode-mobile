import type { GitCommit, GitFileChange, GitState, IDEFile } from '../types/ide';

function makeHash(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return part1 + part2;
}

export function createSnapshotFromFiles(files: IDEFile[]): Record<string, string> {
  const snap: Record<string, string> = {};
  for (const f of files) {
    snap[f.path] = f.content;
  }
  return snap;
}

export function initGitState(files: IDEFile[]): GitState {
  const snapshot = createSnapshotFromFiles(files);
  const hash = makeHash(`init:${Date.now()}:${Object.keys(snapshot).join(',')}`);
  const initialCommit: GitCommit = {
    id: hash,
    shortHash: hash.slice(0, 7),
    message: 'Initial commit — project scaffold',
    author: 'VeloCode Developer',
    branch: 'main',
    timestamp: Date.now() - 600000,
    snapshot,
    parentId: null,
  };
  return {
    currentBranch: 'main',
    branches: ['main'],
    branchHeads: { main: initialCommit.id },
    commits: [initialCommit],
    stagedPaths: [],
    authorName: 'VeloCode Developer',
    authorEmail: 'dev@velocoder.app',
  };
}

export function getHeadCommit(git: GitState): GitCommit | null {
  const headId = git.branchHeads[git.currentBranch];
  if (!headId) return git.commits[0] ?? null;
  return git.commits.find((c) => c.id === headId) ?? git.commits[0] ?? null;
}

export function computeGitChanges(git: GitState, files: IDEFile[]): GitFileChange[] {
  const head = getHeadCommit(git);
  const baseSnap = head?.snapshot ?? {};
  const currSnap = createSnapshotFromFiles(files);
  const stagedSet = new Set(git.stagedPaths);
  const allPaths = new Set([...Object.keys(baseSnap), ...Object.keys(currSnap)]);

  const changes: GitFileChange[] = [];
  for (const path of Array.from(allPaths).sort()) {
    const inBase = Object.prototype.hasOwnProperty.call(baseSnap, path);
    const inCurr = Object.prototype.hasOwnProperty.call(currSnap, path);
    if (!inBase && inCurr) {
      changes.push({ path, status: stagedSet.has(path) ? 'added' : 'untracked', staged: stagedSet.has(path) });
    } else if (inBase && !inCurr) {
      changes.push({ path, status: 'deleted', staged: stagedSet.has(path) });
    } else if (inBase && inCurr && baseSnap[path] !== currSnap[path]) {
      changes.push({ path, status: 'modified', staged: stagedSet.has(path) });
    }
  }
  return changes;
}

export function createCommit(git: GitState, files: IDEFile[], message: string): GitState {
  const head = getHeadCommit(git);
  const baseSnap = head?.snapshot ?? {};
  const currSnap = createSnapshotFromFiles(files);
  const staged = new Set(git.stagedPaths);
  const nextSnap: Record<string, string> = { ...baseSnap };

  const targets = staged.size > 0 ? Array.from(staged) : Array.from(new Set([...Object.keys(baseSnap), ...Object.keys(currSnap)]));
  for (const path of targets) {
    if (Object.prototype.hasOwnProperty.call(currSnap, path)) {
      nextSnap[path] = currSnap[path];
    } else {
      delete nextSnap[path];
    }
  }

  const hash = makeHash(`${git.currentBranch}:${message}:${Date.now()}:${Object.keys(nextSnap).length}`);
  const commit: GitCommit = {
    id: hash,
    shortHash: hash.slice(0, 7),
    message: message.trim() || 'Update files',
    author: git.authorName,
    branch: git.currentBranch,
    timestamp: Date.now(),
    snapshot: nextSnap,
    parentId: head?.id ?? null,
  };

  return {
    ...git,
    commits: [commit, ...git.commits].slice(0, 100),
    branchHeads: {
      ...git.branchHeads,
      [git.currentBranch]: commit.id,
    },
    stagedPaths: [],
  };
}

export interface DiffLine {
  type: 'same' | 'add' | 'remove';
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

export function computeUnifiedDiff(oldText: string, newText: string): DiffLine[] {
  const a = oldText === '' ? [] : oldText.split('\n');
  const b = newText === '' ? [] : newText.split('\n');

  // Guard against huge files on mobile with fast prefix/suffix trim
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }

  const out: DiffLine[] = [];
  for (let i = 0; i < start; i++) {
    out.push({ type: 'same', oldLine: i + 1, newLine: i + 1, text: a[i] });
  }

  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);

  if (midA.length * midB.length <= 25000) {
    // Standard LCS DP
    const m = midA.length;
    const n = midB.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        dp[i][j] = midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (midA[i] === midB[j]) {
        out.push({ type: 'same', oldLine: start + i + 1, newLine: start + j + 1, text: midA[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        out.push({ type: 'remove', oldLine: start + i + 1, newLine: null, text: midA[i] });
        i++;
      } else {
        out.push({ type: 'add', oldLine: null, newLine: start + j + 1, text: midB[j] });
        j++;
      }
    }
    while (i < m) {
      out.push({ type: 'remove', oldLine: start + i + 1, newLine: null, text: midA[i] });
      i++;
    }
    while (j < n) {
      out.push({ type: 'add', oldLine: null, newLine: start + j + 1, text: midB[j] });
      j++;
    }
  } else {
    midA.forEach((line, i) => out.push({ type: 'remove', oldLine: start + i + 1, newLine: null, text: line }));
    midB.forEach((line, j) => out.push({ type: 'add', oldLine: null, newLine: start + j + 1, text: line }));
  }

  for (let i = endA + 1, j = endB + 1; i < a.length && j < b.length; i++, j++) {
    out.push({ type: 'same', oldLine: i + 1, newLine: j + 1, text: a[i] });
  }
  return out;
}

export function getBranchFileContent(git: GitState, path: string): string | undefined {
  const head = getHeadCommit(git);
  return head?.snapshot[path];
}
