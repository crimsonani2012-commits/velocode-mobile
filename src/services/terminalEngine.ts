import type { GitState, IDEFile, IDEProject } from '../types/ide';
import { computeGitChanges } from './gitEngine';
import { execNativeShell, isNativeAndroid } from './nativeBridge';

export interface TerminalCommandContext {
  project: IDEProject;
  git: GitState;
  cwd: string;
  useNativeShell: boolean;
  onCreateFile: (path: string, content: string) => void;
  onDeleteFile: (path: string) => void;
  onOpenFile: (path: string) => void;
  onRunActive: (path?: string) => void;
  onClear: () => void;
  onSetCwd: (cwd: string) => void;
  onGitCommit: (message: string) => void;
  onGitCheckout: (branch: string, create: boolean) => void;
  onSetEnv: (key: string, value: string) => void;
}

export interface TerminalResult {
  lines: Array<{ type: 'output' | 'error' | 'info' | 'success'; text: string }>;
  handled: boolean;
}

function resolvePath(cwd: string, target: string): string {
  if (!target || target === '.') return cwd;
  const raw = target.startsWith('/') ? target : `${cwd}/${target}`;
  const parts = raw.split('/').filter(Boolean);
  const stack: string[] = [];
  for (const p of parts) {
    if (p === '.') continue;
    if (p === '..') stack.pop();
    else stack.push(p);
  }
  return stack.join('/');
}

function findFile(files: IDEFile[], cwd: string, arg: string): IDEFile | undefined {
  const norm = resolvePath(cwd, arg);
  return files.find((f) => f.path === norm || f.path === arg || f.name === arg);
}

function buildTree(files: IDEFile[]): string {
  const paths = files.map((f) => f.path).sort();
  if (!paths.length) return '(empty workspace)';
  return paths.map((p) => `├── ${p}`).join('\n');
}

function executeInlineJs(code: string, env: Record<string, string>): TerminalResult {
  const logs: Array<{ type: 'output' | 'error' | 'info' | 'success'; text: string }> = [];
  const fakeConsole = {
    log: (...args: unknown[]) => logs.push({ type: 'output', text: args.map(stringifyArg).join(' ') }),
    info: (...args: unknown[]) => logs.push({ type: 'info', text: args.map(stringifyArg).join(' ') }),
    warn: (...args: unknown[]) => logs.push({ type: 'info', text: `⚠ ${args.map(stringifyArg).join(' ')}` }),
    error: (...args: unknown[]) => logs.push({ type: 'error', text: args.map(stringifyArg).join(' ') }),
  };
  try {
    // eslint-disable-next-line no-new-func
    const fn = new Function('console', 'process', code);
    const result = fn(fakeConsole, { env });
    if (result !== undefined) {
      logs.push({ type: 'success', text: `=> ${stringifyArg(result)}` });
    }
  } catch (err) {
    logs.push({ type: 'error', text: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
  }
  return { lines: logs.length ? logs : [{ type: 'success', text: '(done, no output)' }], handled: true };
}

function stringifyArg(v: unknown): string {
  if (typeof v === 'string') return v;
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

export function runTerminalCommand(rawInput: string, ctx: TerminalCommandContext): TerminalResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return { lines: [], handled: true };

  // Tokenize preserving quotes
  const tokens: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(trimmed)) !== null) {
    tokens.push(m[1] ?? m[2] ?? m[3]);
  }
  const cmd = (tokens[0] ?? '').toLowerCase();
  const args = tokens.slice(1);
  const { project, git, cwd } = ctx;

  // Built-in workspace commands
  switch (cmd) {
    case 'clear':
    case 'cls':
      ctx.onClear();
      return { lines: [], handled: true };

    case 'help':
      return {
        handled: true,
        lines: [
          {
            type: 'info',
            text: [
              'VeloCode Integrated Terminal — الأوامر المدعومة:',
              '  ls [dir]               عرض الملفات والمجلدات',
              '  tree                   شجرة ملفات المشروع',
              '  pwd                    المسار الحالي',
              '  cd <dir>               الانتقال إلى مجلد',
              '  cat <file>             عرض محتوى ملف',
              '  touch <file>           إنشاء ملف جديد',
              '  rm <file>              حذف ملف',
              '  grep <text>            البحث عن نص في جميع الملفات',
              '  wc <file>              عدد الأسطر والكلمات والأحرف',
              '  open <file>            فتح ملف في المحرر',
              '  node/js <file|code>    تشغيل كود JavaScript',
              '  run [file]             تشغيل الملف النشط',
              '  git status|log|branch|commit -m "msg"|checkout [-b] <name>',
              '  env / export K=V       عرض أو تعيين متغيرات البيئة',
              '  echo <text>            طباعة نص',
              '  date / whoami / uname  معلومات النظام',
              '  clear                  مسح الطرفية',
              isNativeAndroid()
                ? '  [APK] أي أمر Linux/POSIX آخر يُنفّذ مباشرة عبر Android shell!'
                : '  [Web] شغّل أوامر المشروع فورًا داخل المتصفح.',
            ].join('\n'),
          },
        ],
      };

    case 'pwd':
      return { handled: true, lines: [{ type: 'output', text: `/${project.name}${cwd ? '/' + cwd : ''}` }] };

    case 'whoami':
      return { handled: true, lines: [{ type: 'output', text: 'velocoder' }] };

    case 'uname':
      return {
        handled: true,
        lines: [
          {
            type: 'output',
            text: isNativeAndroid()
              ? 'Android VeloCode-Runtime arm64-v8a POSIX'
              : 'VeloCode-WebSandbox ES2022',
          },
        ],
      };

    case 'date':
      return { handled: true, lines: [{ type: 'output', text: new Date().toLocaleString() }] };

    case 'echo':
      return { handled: true, lines: [{ type: 'output', text: args.join(' ') }] };

    case 'env':
      return {
        handled: true,
        lines: [
          {
            type: 'output',
            text: Object.entries(project.env)
              .map(([k, v]) => `${k}=${v}`)
              .join('\n') || '(no environment variables)',
          },
        ],
      };

    case 'export': {
      const assign = args.join(' ');
      const idx = assign.indexOf('=');
      if (idx === -1) return { handled: true, lines: [{ type: 'error', text: 'Usage: export KEY=VALUE' }] };
      const k = assign.slice(0, idx).trim();
      const v = assign.slice(idx + 1).trim();
      ctx.onSetEnv(k, v);
      return { handled: true, lines: [{ type: 'success', text: `Set ${k}=${v}` }] };
    }

    case 'cd': {
      const target = args[0] ?? '';
      if (!target || target === '/' || target === '~') {
        ctx.onSetCwd('');
        return { handled: true, lines: [] };
      }
      const next = resolvePath(cwd, target);
      ctx.onSetCwd(next);
      return { handled: true, lines: [] };
    }

    case 'ls':
    case 'dir': {
      const targetDir = args[0] ? resolvePath(cwd, args[0]) : cwd;
      const prefix = targetDir ? `${targetDir}/` : '';
      const entries = new Set<string>();
      for (const f of project.files) {
        if (!prefix || f.path.startsWith(prefix)) {
          const rest = prefix ? f.path.slice(prefix.length) : f.path;
          const first = rest.split('/')[0];
          entries.add(rest.includes('/') ? `${first}/` : first);
        }
      }
      const sorted = Array.from(entries).sort();
      return {
        handled: true,
        lines: [{ type: 'output', text: sorted.length ? sorted.join('  ') : '(empty directory)' }],
      };
    }

    case 'tree':
      return { handled: true, lines: [{ type: 'output', text: `${project.name}/\n${buildTree(project.files)}` }] };

    case 'cat': {
      if (!args[0]) return { handled: true, lines: [{ type: 'error', text: 'Usage: cat <file>' }] };
      const file = findFile(project.files, cwd, args[0]);
      if (!file) return { handled: true, lines: [{ type: 'error', text: `cat: ${args[0]}: No such file` }] };
      return { handled: true, lines: [{ type: 'output', text: file.content }] };
    }

    case 'touch': {
      if (!args[0]) return { handled: true, lines: [{ type: 'error', text: 'Usage: touch <file>' }] };
      const path = resolvePath(cwd, args[0]);
      ctx.onCreateFile(path, '');
      return { handled: true, lines: [{ type: 'success', text: `Created ${path}` }] };
    }

    case 'rm': {
      if (!args[0]) return { handled: true, lines: [{ type: 'error', text: 'Usage: rm <file>' }] };
      const file = findFile(project.files, cwd, args[0]);
      if (!file) return { handled: true, lines: [{ type: 'error', text: `rm: ${args[0]}: No such file` }] };
      ctx.onDeleteFile(file.path);
      return { handled: true, lines: [{ type: 'success', text: `Removed ${file.path}` }] };
    }

    case 'open': {
      if (!args[0]) return { handled: true, lines: [{ type: 'error', text: 'Usage: open <file>' }] };
      const file = findFile(project.files, cwd, args[0]);
      if (!file) return { handled: true, lines: [{ type: 'error', text: `open: ${args[0]}: No such file` }] };
      ctx.onOpenFile(file.path);
      return { handled: true, lines: [{ type: 'success', text: `Opened ${file.path}` }] };
    }

    case 'wc': {
      if (!args[0]) return { handled: true, lines: [{ type: 'error', text: 'Usage: wc <file>' }] };
      const file = findFile(project.files, cwd, args[0]);
      if (!file) return { handled: true, lines: [{ type: 'error', text: `wc: ${args[0]}: No such file` }] };
      const linesCount = file.content.split('\n').length;
      const wordsCount = file.content.trim() ? file.content.trim().split(/\s+/).length : 0;
      const charsCount = file.content.length;
      return { handled: true, lines: [{ type: 'output', text: `  ${linesCount} lines  ${wordsCount} words  ${charsCount} chars  ${file.path}` }] };
    }

    case 'grep': {
      const q = args.join(' ');
      if (!q) return { handled: true, lines: [{ type: 'error', text: 'Usage: grep <pattern>' }] };
      const hits: string[] = [];
      for (const f of project.files) {
        f.content.split('\n').forEach((line, idx) => {
          if (line.toLowerCase().includes(q.toLowerCase())) {
            hits.push(`${f.path}:${idx + 1}: ${line.trim()}`);
          }
        });
      }
      return {
        handled: true,
        lines: [{ type: hits.length ? 'output' : 'info', text: hits.length ? hits.slice(0, 40).join('\n') : `No matches for "${q}"` }],
      };
    }

    case 'run': {
      ctx.onRunActive(args[0] ? resolvePath(cwd, args[0]) : undefined);
      return { handled: true, lines: [{ type: 'info', text: `Running ${args[0] ?? 'active file'}...` }] };
    }

    case 'node':
    case 'js': {
      if (args.length === 0) {
        return { handled: true, lines: [{ type: 'info', text: 'Usage: node <file.js>  or  js -e "console.log(2+2)"' }] };
      }
      if (args[0] === '-e') {
        return executeInlineJs(args.slice(1).join(' '), project.env);
      }
      const file = findFile(project.files, cwd, args[0]);
      if (file) {
        return executeInlineJs(file.content, project.env);
      }
      return executeInlineJs(args.join(' '), project.env);
    }

    case 'git': {
      const sub = args[0] ?? 'status';
      if (sub === 'status') {
        const changes = computeGitChanges(git, project.files);
        if (changes.length === 0) {
          return { handled: true, lines: [{ type: 'success', text: `On branch ${git.currentBranch}\nnothing to commit, working tree clean` }] };
        }
        const out = changes.map((c) => `  ${c.status.toUpperCase().padEnd(9)} ${c.path}${c.staged ? ' (staged)' : ''}`).join('\n');
        return { handled: true, lines: [{ type: 'output', text: `On branch ${git.currentBranch}\n${out}` }] };
      }
      if (sub === 'log') {
        const lines = git.commits.slice(0, 10).map((c) => `${c.shortHash} (${c.branch}) ${c.message}`);
        return { handled: true, lines: [{ type: 'output', text: lines.join('\n') }] };
      }
      if (sub === 'branch') {
        const out = git.branches.map((b) => `${b === git.currentBranch ? '* ' : '  '}${b}`).join('\n');
        return { handled: true, lines: [{ type: 'output', text: out }] };
      }
      if (sub === 'commit') {
        const mIdx = args.indexOf('-m');
        const msg = mIdx !== -1 ? args.slice(mIdx + 1).join(' ') : 'CLI commit';
        ctx.onGitCommit(msg);
        return { handled: true, lines: [{ type: 'success', text: `[${git.currentBranch}] Committed: ${msg}` }] };
      }
      if (sub === 'checkout') {
        const create = args[1] === '-b';
        const branchName = create ? args[2] : args[1];
        if (!branchName) return { handled: true, lines: [{ type: 'error', text: 'Usage: git checkout [-b] <branch>' }] };
        ctx.onGitCheckout(branchName, create);
        return { handled: true, lines: [{ type: 'success', text: `Switched to ${create ? 'new ' : ''}branch '${branchName}'` }] };
      }
      return { handled: true, lines: [{ type: 'info', text: `git ${sub}: supported commands are status, log, branch, commit -m, checkout` }] };
    }

    default:
      break;
  }

  // Fallback to real Android shell if running inside APK!
  if (ctx.useNativeShell && isNativeAndroid()) {
    const res = execNativeShell(trimmed, cwd);
    if (res) {
      const lines: TerminalResult['lines'] = [];
      if (res.stdout.trim()) lines.push({ type: 'output', text: res.stdout.trimEnd() });
      if (res.stderr.trim()) lines.push({ type: 'error', text: res.stderr.trimEnd() });
      if (!lines.length && res.exitCode === 0) lines.push({ type: 'success', text: '(exit 0)' });
      return { handled: true, lines };
    }
  }

  return {
    handled: false,
    lines: [
      {
        type: 'error',
        text: `command not found: ${cmd}. اكتب 'help' لعرض الأوامر المتاحة.`,
      },
    ],
  };
}
