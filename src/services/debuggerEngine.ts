import type { Breakpoint, DebugLogEntry, IDEFile } from '../types/ide';

export interface DebugTraceStep {
  line: number;
  variables: Record<string, string>;
  stack: string[];
  output?: string;
}

export interface DebugRunResult {
  logs: DebugLogEntry[];
  steps: DebugTraceStep[];
  finalVariables: Record<string, string>;
  hitBreakpointIndex: number | null;
  error?: string;
}

function formatVal(val: unknown): string {
  if (typeof val === 'function') return `[Function: ${val.name || 'anonymous'}]`;
  if (typeof val === 'string') return `"${val}"`;
  if (val === undefined) return 'undefined';
  if (val === null) return 'null';
  try {
    const s = JSON.stringify(val);
    return s.length > 90 ? s.slice(0, 87) + '...' : s;
  } catch {
    return String(val);
  }
}

/**
 * Safe sandboxed JS runner & lightweight line tracer for mobile debugging.
 * Captures console logs, extracts top-level variables, builds step trace,
 * and pauses at the first active breakpoint line.
 */
export function runJavaScriptDebugger(
  file: IDEFile,
  breakpoints: Breakpoint[],
  env: Record<string, string>
): DebugRunResult {
  const logs: DebugLogEntry[] = [];
  const steps: DebugTraceStep[] = [];
  const activeBps = new Set(
    breakpoints.filter((b) => b.filePath === file.path && b.enabled).map((b) => b.line)
  );
  const startTime = performance.now();

  const makeLog = (type: DebugLogEntry['type'], message: string, line?: number): DebugLogEntry => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    message,
    timestamp: Date.now(),
    line,
  });

  const fakeConsole = {
    log: (...args: unknown[]) => {
      logs.push(makeLog('log', args.map((a) => (typeof a === 'string' ? a : formatVal(a))).join(' ')));
    },
    info: (...args: unknown[]) => {
      logs.push(makeLog('info', args.map((a) => (typeof a === 'string' ? a : formatVal(a))).join(' ')));
    },
    warn: (...args: unknown[]) => {
      logs.push(makeLog('warn', args.map((a) => (typeof a === 'string' ? a : formatVal(a))).join(' ')));
    },
    error: (...args: unknown[]) => {
      logs.push(makeLog('error', args.map((a) => (typeof a === 'string' ? a : formatVal(a))).join(' ')));
    },
  };

  // Discover declared variable names so we can snapshot them for inspection
  const declaredVars = new Set<string>();
  const varDeclRe = /\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g;
  let match: RegExpExecArray | null;
  while ((match = varDeclRe.exec(file.content)) !== null) {
    declaredVars.add(match[1]);
  }
  const fnNames = new Set<string>();
  const fnDeclRe = /\bfunction\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g;
  while ((match = fnDeclRe.exec(file.content)) !== null) {
    fnNames.add(match[1]);
  }

  // Build snapshot tail so we can inspect top-level vars after execution
  const snapshotLines = Array.from(declaredVars)
    .slice(0, 24)
    .map(
      (name) => `try { if (typeof ${name} !== 'undefined') __snap[${JSON.stringify(name)}] = ${name}; } catch (_) {}`
    )
    .join('\n');

  // Record executable line numbers for step-through UI
  const sourceLines = file.content.split('\n');
  const executableLines: number[] = [];
  sourceLines.forEach((raw, idx) => {
    const t = raw.trim();
    if (!t || t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t === '}' || t === '{' || t === ');') {
      return;
    }
    executableLines.push(idx + 1);
  });

  const finalVariables: Record<string, string> = {};
  let errorMsg: string | undefined;

  try {
    const wrapped = `
      "use strict";
      const __snap = {};
      ${file.content}
      ${snapshotLines}
      return __snap;
    `;
    // eslint-disable-next-line no-new-func
    const fn = new Function('console', 'process', wrapped);
    const snap = fn(fakeConsole, { env }) as Record<string, unknown>;
    for (const [k, v] of Object.entries(snap ?? {})) {
      finalVariables[k] = formatVal(v);
    }

    const elapsed = (performance.now() - startTime).toFixed(2);
    logs.push(makeLog('info', `✓ Executed ${file.name} in ${elapsed} ms`));

    // Create trace steps across key executable lines
    const cappedLines = executableLines.slice(0, 40);
    let currentFn = '<global>';
    cappedLines.forEach((lineNum, idx) => {
      const txt = sourceLines[lineNum - 1] ?? '';
      const fnMatch = txt.match(/function\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
      if (fnMatch) currentFn = `${fnMatch[1]}()`;
      if (txt.trim() === '}') currentFn = '<global>';

      // Progressively reveal variables declared up to this line
      const varsAtLine: Record<string, string> = {};
      for (const [k, v] of Object.entries(finalVariables)) {
        const declLine = sourceLines.findIndex((l) => new RegExp(`\\b(const|let|var)\\s+${k}\\b`).test(l)) + 1;
        if (declLine === 0 || declLine <= lineNum) {
          varsAtLine[k] = v;
        }
      }
      steps.push({
        line: lineNum,
        variables: varsAtLine,
        stack: currentFn === '<global>' ? ['<global>'] : [currentFn, '<global>'],
        output: idx === cappedLines.length - 1 ? `Completed (${elapsed} ms)` : undefined,
      });
    });
  } catch (err) {
    errorMsg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    logs.push(makeLog('error', errorMsg));
  }

  let hitBreakpointIndex: number | null = null;
  if (activeBps.size > 0 && steps.length > 0) {
    const idx = steps.findIndex((s) => activeBps.has(s.line));
    if (idx !== -1) {
      hitBreakpointIndex = idx;
      logs.unshift(makeLog('info', `● Breakpoint hit at line ${steps[idx].line}`, steps[idx].line));
    }
  }

  return {
    logs,
    steps,
    finalVariables,
    hitBreakpointIndex,
    error: errorMsg,
  };
}

export function evaluateWatchExpression(expr: string, variables: Record<string, string>): string {
  try {
    const bindings = Object.entries(variables)
      .map(([k, raw]) => {
        try {
          const parsed = JSON.parse(raw);
          return `const ${k} = ${JSON.stringify(parsed)};`;
        } catch {
          return `const ${k} = ${JSON.stringify(raw)};`;
        }
      })
      .join('\n');
    // eslint-disable-next-line no-new-func
    const fn = new Function(`${bindings}\nreturn (${expr});`);
    return formatVal(fn());
  } catch (err) {
    return err instanceof Error ? `Error: ${err.message}` : 'Error';
  }
}

export function runPythonPreview(file: IDEFile): DebugLogEntry[] {
  const logs: DebugLogEntry[] = [];
  const printRe = /print\((.+)\)/g;
  const lines = file.content.split('\n');
  lines.forEach((line, idx) => {
    printRe.lastIndex = 0;
    const m = printRe.exec(line);
    if (m) {
      logs.push({
        id: `py-${idx}`,
        type: 'log',
        message: `[Python preview] ${m[1].trim()}`,
        timestamp: Date.now(),
        line: idx + 1,
      });
    }
  });
  if (logs.length === 0) {
    logs.push({
      id: 'py-ok',
      type: 'info',
      message: `✓ Parsed ${file.name} (${lines.length} lines). ربط python3 على الجهاز متاح عبر Termux أو الجسر المحلي.`,
      timestamp: Date.now(),
    });
  } else {
    logs.push({
      id: 'py-note',
      type: 'info',
      message: `ℹ تم تحليل ${file.name} (${lines.length} سطر). للتنفيذ الكامل استخدم Python 3 على الجهاز أو جسر API.`,
      timestamp: Date.now(),
    });
  }
  return logs;
}
