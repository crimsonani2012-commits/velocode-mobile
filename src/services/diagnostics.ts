import type { DiagnosticItem, IDEFile } from '../types/ide';

export function analyzeFileDiagnostics(file: IDEFile, includeTodos = true): DiagnosticItem[] {
  const issues: DiagnosticItem[] = [];
  const lines = file.content.split('\n');

  // 1. JSON validation
  if (file.language === 'json') {
    try {
      JSON.parse(file.content);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      const posMatch = msg.match(/position\s+(\d+)/i);
      let line = 1;
      let col = 1;
      if (posMatch) {
        const pos = Number(posMatch[1]);
        const before = file.content.slice(0, pos);
        const split = before.split('\n');
        line = split.length;
        col = split[split.length - 1].length + 1;
      }
      issues.push({
        id: `${file.path}-json-err`,
        filePath: file.path,
        line,
        column: col,
        severity: 'error',
        message: msg,
        source: 'JSON',
      });
    }
    return issues;
  }

  // 2. JavaScript quick syntax check
  if (file.language === 'javascript') {
    try {
      // Strip ES import/export keywords before syntax parse
      const sanitized = file.content
        .replace(/^\s*export\s+(default\s+)?/gm, '')
        .replace(/^\s*import\s+.*?;?\s*$/gm, '');
      // eslint-disable-next-line no-new-func
      new Function(sanitized);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SyntaxError';
      issues.push({
        id: `${file.path}-js-syntax`,
        filePath: file.path,
        line: 1,
        column: 1,
        severity: 'error',
        message: `JS Syntax: ${msg}`,
        source: 'JavaScript',
      });
    }
  }

  // 3. Brace / Bracket balance check for code files
  if (
    ['javascript', 'typescript', 'css', 'java', 'kotlin', 'cpp', 'c', 'rust', 'go', 'php'].includes(
      file.language
    )
  ) {
    const stack: Array<{ ch: string; line: number; col: number }> = [];
    const pairs: Record<string, string> = { '{': '}', '(': ')', '[': ']' };
    const closing: Record<string, string> = { '}': '{', ')': '(', ']': '[' };

    let inBlockComment = false;
    lines.forEach((lineText, idx) => {
      let inStr: string | null = null;
      for (let i = 0; i < lineText.length; i++) {
        const ch = lineText[i];
        const next = lineText[i + 1];
        const prev = lineText[i - 1];
        if (inBlockComment) {
          if (ch === '*' && next === '/') {
            inBlockComment = false;
            i++;
          }
          continue;
        }
        if (inStr) {
          if (ch === inStr && prev !== '\\') inStr = null;
          continue;
        }
        if (ch === '/' && next === '/') break;
        if (ch === '/' && next === '*') {
          inBlockComment = true;
          i++;
          continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') {
          inStr = ch;
          continue;
        }
        if (pairs[ch]) {
          stack.push({ ch, line: idx + 1, col: i + 1 });
        } else if (closing[ch]) {
          const top = stack[stack.length - 1];
          if (!top || top.ch !== closing[ch]) {
            issues.push({
              id: `${file.path}-mismatch-${idx}-${i}`,
              filePath: file.path,
              line: idx + 1,
              column: i + 1,
              severity: 'error',
              message: `قوس غير متطابق '${ch}' / Unmatched '${ch}'`,
              source: 'Syntax',
            });
          } else {
            stack.pop();
          }
        }
      }
    });

    for (const unclosed of stack.slice(0, 3)) {
      issues.push({
        id: `${file.path}-unclosed-${unclosed.line}-${unclosed.col}`,
        filePath: file.path,
        line: unclosed.line,
        column: unclosed.col,
        severity: 'error',
        message: `قوس غير مغلق '${unclosed.ch}' / Unclosed '${unclosed.ch}'`,
        source: 'Syntax',
      });
    }
  }

  // 4. TODO / FIXME / NOTE highlights as info items
  if (includeTodos) {
    const todoRe = /\b(TODO|FIXME|HACK)\b[:\s-]*(.*)/i;
    lines.forEach((lineText, idx) => {
      const m = lineText.match(todoRe);
      if (m) {
        issues.push({
          id: `${file.path}-todo-${idx}`,
          filePath: file.path,
          line: idx + 1,
          column: (m.index ?? 0) + 1,
          severity: m[1].toUpperCase() === 'FIXME' ? 'warning' : 'info',
          message: `${m[1].toUpperCase()}: ${m[2].trim() || '(no details)'}`,
          source: 'TODO',
        });
      }
    });
  }

  return issues;
}

export function analyzeWorkspaceDiagnostics(files: IDEFile[], includeTodos = true): DiagnosticItem[] {
  const all: DiagnosticItem[] = [];
  for (const file of files) {
    all.push(...analyzeFileDiagnostics(file, includeTodos));
  }
  return all;
}
