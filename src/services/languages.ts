import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete';
import { cpp } from '@codemirror/lang-cpp';
import { css } from '@codemirror/lang-css';
import { go } from '@codemirror/lang-go';
import { html } from '@codemirror/lang-html';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { php } from '@codemirror/lang-php';
import { python } from '@codemirror/lang-python';
import { rust } from '@codemirror/lang-rust';
import { sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import { yaml } from '@codemirror/lang-yaml';
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { kotlin } from '@codemirror/legacy-modes/mode/clike';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import type { Extension } from '@codemirror/state';
import { RangeSetBuilder } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { IDEFile, SupportedLanguage, ThemePalette } from '../types/ide';

export function getLanguageExtension(lang: SupportedLanguage): Extension {
  switch (lang) {
    case 'javascript':
      return javascript();
    case 'typescript':
      return javascript({ typescript: true });
    case 'jsx':
      return javascript({ jsx: true });
    case 'tsx':
      return javascript({ jsx: true, typescript: true });
    case 'python':
      return python();
    case 'html':
      return html({ autoCloseTags: true, matchClosingTags: true });
    case 'css':
      return css();
    case 'json':
      return json();
    case 'java':
      return java();
    case 'kotlin':
      return StreamLanguage.define(kotlin);
    case 'cpp':
    case 'c':
      return cpp();
    case 'rust':
      return rust();
    case 'go':
      return go();
    case 'php':
      return php();
    case 'sql':
      return sql();
    case 'markdown':
      return markdown();
    case 'xml':
      return xml();
    case 'yaml':
      return yaml();
    case 'shell':
    case 'env':
      return StreamLanguage.define(shell);
    default:
      return [];
  }
}

export function buildCodeMirrorTheme(theme: ThemePalette, fontSize: number, fontFamily: string, lineHeight: number): Extension {
  const c = theme.colors;
  const s = theme.syntax;

  const editorTheme = EditorView.theme(
    {
      '&': {
        color: c.fg,
        backgroundColor: c.bg,
        fontSize: `${fontSize}px`,
        fontFamily: `'${fontFamily}', 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`,
        height: '100%',
        direction: 'ltr',
        textAlign: 'left',
      },
      '.cm-scroller': {
        overflow: 'auto',
        lineHeight: String(lineHeight),
        fontFamily: 'inherit',
        WebkitOverflowScrolling: 'touch',
      },
      '.cm-content': {
        caretColor: c.accent,
        padding: '8px 0 80px 0',
        minHeight: '100%',
      },
      '.cm-line': {
        padding: '0 12px 0 6px',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: c.accent,
        borderLeftWidth: '2px',
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: `${c.selection} !important`,
      },
      '.cm-activeLine': {
        backgroundColor: c.lineHighlight,
      },
      '.cm-gutters': {
        backgroundColor: c.gutterBg,
        color: c.gutterFg,
        border: 'none',
        borderRight: `1px solid ${c.border}`,
        paddingRight: '2px',
      },
      '.cm-activeLineGutter': {
        backgroundColor: c.lineHighlight,
        color: c.fg,
      },
      '.cm-lineNumbers .cm-gutterElement': {
        minWidth: '30px',
        padding: '0 6px 0 2px',
        fontSize: '0.88em',
        cursor: 'pointer',
      },
      '.cm-foldGutter .cm-gutterElement': {
        padding: '0 2px',
        cursor: 'pointer',
      },
      '.cm-matchingBracket, .cm-nonmatchingBracket': {
        backgroundColor: theme.isDark ? 'rgba(86, 156, 214, 0.24)' : 'rgba(9, 105, 218, 0.16)',
        outline: `1px solid ${theme.isDark ? 'rgba(86, 156, 214, 0.65)' : 'rgba(9, 105, 218, 0.45)'}`,
        borderRadius: '2px',
      },
      '.cm-searchMatch': {
        backgroundColor: theme.isDark ? 'rgba(234, 179, 8, 0.3)' : 'rgba(255, 213, 79, 0.5)',
        outline: '1px solid rgba(234, 179, 8, 0.7)',
      },
      '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: theme.isDark ? 'rgba(249, 115, 22, 0.45)' : 'rgba(255, 152, 0, 0.55)',
      },
      '.cm-tooltip': {
        backgroundColor: c.sidebar,
        color: c.fg,
        border: `1px solid ${c.border}`,
        borderRadius: '8px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
        overflow: 'hidden',
        zIndex: '40',
      },
      '.cm-tooltip.cm-tooltip-autocomplete > ul': {
        maxHeight: '220px',
        fontFamily: 'inherit',
      },
      '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
        padding: '5px 10px',
      },
      '.cm-tooltip-autocomplete ul li[aria-selected]': {
        backgroundColor: c.accent,
        color: c.accentFg,
      },
      '.cm-panels': {
        backgroundColor: c.sidebar,
        color: c.fg,
        borderColor: c.border,
      },
      '.cm-panels.cm-panels-top': {
        borderBottom: `1px solid ${c.border}`,
      },
      '.cm-textfield': {
        backgroundColor: c.inputBg,
        color: c.fg,
        border: `1px solid ${c.border}`,
        borderRadius: '5px',
        padding: '4px 8px',
        outline: 'none',
      },
      '.cm-button': {
        backgroundImage: 'none',
        backgroundColor: c.inputBg,
        color: c.fg,
        border: `1px solid ${c.border}`,
        borderRadius: '5px',
        padding: '3px 9px',
        cursor: 'pointer',
      },
      '.cm-diagnostic-error': {
        borderBottom: `2px wavy ${c.error}`,
      },
      '.cm-diagnostic-warning': {
        borderBottom: `2px wavy ${c.warning}`,
      },
    },
    { dark: theme.isDark }
  );

  const highlightStyle = HighlightStyle.define([
    { tag: [tags.keyword, tags.definitionKeyword, tags.modifier, tags.operatorKeyword], color: s.keyword, fontWeight: '500' },
    { tag: [tags.controlKeyword, tags.moduleKeyword], color: s.control, fontWeight: '500' },
    { tag: [tags.string, tags.special(tags.string), tags.character], color: s.string },
    { tag: [tags.number, tags.integer, tags.float, tags.bool, tags.null], color: s.number },
    { tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment], color: s.comment, fontStyle: 'italic' },
    { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.labelName], color: s.func },
    { tag: [tags.variableName, tags.self], color: s.variable },
    { tag: [tags.typeName, tags.className, tags.namespace, tags.macroName], color: s.type },
    { tag: [tags.propertyName, tags.definition(tags.propertyName)], color: s.property },
    { tag: [tags.operator, tags.compareOperator, tags.arithmeticOperator, tags.logicOperator], color: s.operator },
    { tag: [tags.punctuation, tags.bracket, tags.separator], color: s.punctuation },
    { tag: [tags.tagName, tags.angleBracket], color: s.tag },
    { tag: [tags.attributeName], color: s.attribute },
    { tag: [tags.regexp], color: s.regexp },
    { tag: [tags.meta, tags.annotation, tags.processingInstruction], color: s.meta },
    { tag: [tags.heading], color: s.keyword, fontWeight: '700' },
    { tag: [tags.strong], fontWeight: '700' },
    { tag: [tags.emphasis], fontStyle: 'italic' },
    { tag: [tags.link, tags.url], color: c.accent, textDecoration: 'underline' },
  ]);

  return [editorTheme, syntaxHighlighting(highlightStyle)];
}

/** Rainbow Bracket Pair Colorizer extension */
const BRACKET_COLORS = ['#ffd700', '#da70d6', '#179fff'];
const bracketMarks = BRACKET_COLORS.map((color) =>
  Decoration.mark({ attributes: { style: `color: ${color}; font-weight: 600;` } })
);

function computeRainbowBrackets(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const opens = new Set(['(', '[', '{']);
  const closes = new Set([')', ']', '}']);
  let depth = 0;

  for (const { from, to } of view.visibleRanges) {
    const text = view.state.doc.sliceString(from, to);
    // Track simple bracket depth; skip quoted strings roughly
    let inString: string | null = null;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const prev = text[i - 1];
      if (inString) {
        if (ch === inString && prev !== '\\') inString = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        inString = ch;
        continue;
      }
      if (opens.has(ch)) {
        builder.add(from + i, from + i + 1, bracketMarks[depth % bracketMarks.length]);
        depth++;
      } else if (closes.has(ch)) {
        depth = Math.max(0, depth - 1);
        builder.add(from + i, from + i + 1, bracketMarks[depth % bracketMarks.length]);
      }
    }
  }
  return builder.finish();
}

export const rainbowBracketExtension = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = computeRainbowBrackets(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = computeRainbowBrackets(update.view);
      }
    }
  },
  { decorations: (v) => v.decorations }
);

/** TODO / FIXME / NOTE / HACK live highlighter */
const todoDecorations = {
  TODO: Decoration.mark({ attributes: { style: 'background: rgba(234,179,8,0.22); color: #facc15; padding: 0 3px; border-radius: 3px; font-weight: 700;' } }),
  FIXME: Decoration.mark({ attributes: { style: 'background: rgba(239,68,68,0.24); color: #f87171; padding: 0 3px; border-radius: 3px; font-weight: 700;' } }),
  NOTE: Decoration.mark({ attributes: { style: 'background: rgba(56,189,248,0.2); color: #38bdf8; padding: 0 3px; border-radius: 3px; font-weight: 700;' } }),
  HACK: Decoration.mark({ attributes: { style: 'background: rgba(168,85,247,0.22); color: #c084fc; padding: 0 3px; border-radius: 3px; font-weight: 700;' } }),
};

const todoRegex = /\b(TODO|FIXME|NOTE|HACK)\b/g;

function computeTodoDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (const { from, to } of view.visibleRanges) {
    const text = view.state.doc.sliceString(from, to);
    todoRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = todoRegex.exec(text)) !== null) {
      const key = m[1] as keyof typeof todoDecorations;
      builder.add(from + m.index, from + m.index + m[0].length, todoDecorations[key]);
    }
  }
  return builder.finish();
}

export const todoHighlightExtension = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = computeTodoDecorations(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = computeTodoDecorations(update.view);
      }
    }
  },
  { decorations: (v) => v.decorations }
);

/** Language snippets + workspace symbol autocomplete */
const SNIPPETS: Partial<Record<SupportedLanguage, Completion[]>> = {
  javascript: [
    { label: 'clg', type: 'snippet', detail: 'console.log', apply: 'console.log($0);' },
    { label: 'fn', type: 'snippet', detail: 'function', apply: 'function name(params) {\n  \n}' },
    { label: 'afn', type: 'snippet', detail: 'arrow fn', apply: 'const name = (params) => {\n  \n};' },
    { label: 'tryc', type: 'snippet', detail: 'try/catch', apply: 'try {\n  \n} catch (error) {\n  console.error(error);\n}' },
    { label: 'fori', type: 'snippet', detail: 'for loop', apply: 'for (let i = 0; i < arr.length; i++) {\n  \n}' },
    { label: 'fetchjson', type: 'snippet', detail: 'fetch JSON', apply: 'const res = await fetch(url);\nconst data = await res.json();' },
    { label: 'async', type: 'keyword', detail: 'async fn', apply: 'async function fetchData() {\n  \n}' },
  ],
  python: [
    { label: 'def', type: 'snippet', detail: 'function', apply: 'def func_name(args):\n    pass' },
    { label: 'cls', type: 'snippet', detail: 'class', apply: 'class MyClass:\n    def __init__(self):\n        pass' },
    { label: 'main', type: 'snippet', detail: '__main__', apply: 'if __name__ == "__main__":\n    main()' },
    { label: 'trye', type: 'snippet', detail: 'try/except', apply: 'try:\n    pass\nexcept Exception as e:\n    print(e)' },
    { label: 'pr', type: 'snippet', detail: 'print()', apply: 'print()' },
  ],
  html: [
    { label: '!', type: 'snippet', detail: 'HTML5 Boilerplate', apply: '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>Document</title>\n</head>\n<body>\n  \n</body>\n</html>' },
    { label: 'card', type: 'snippet', detail: 'div.card', apply: '<div class="card">\n  <h2>Title</h2>\n  <p>Content</p>\n</div>' },
    { label: 'btn', type: 'snippet', detail: 'button', apply: '<button type="button">Click</button>' },
  ],
  kotlin: [
    { label: 'fun', type: 'snippet', detail: 'function', apply: 'fun myFunc(arg: String): Unit {\n    \n}' },
    { label: 'main', type: 'snippet', detail: 'main()', apply: 'fun main() {\n    println("Hello VeloCode")\n}' },
    { label: 'data', type: 'snippet', detail: 'data class', apply: 'data class Model(val id: Int, val name: String)' },
  ],
  rust: [
    { label: 'fn', type: 'snippet', detail: 'function', apply: 'fn name() {\n    \n}' },
    { label: 'prl', type: 'snippet', detail: 'println!', apply: 'println!("{}", value);' },
  ],
};

export function createProjectCompletionSource(
  lang: SupportedLanguage,
  files: IDEFile[],
  snippetsEnabled: boolean
) {
  return (context: CompletionContext): CompletionResult | null => {
    const word = context.matchBefore(/[\w$!]+/);
    if (!word || (word.from === word.to && !context.explicit)) return null;

    const seen = new Set<string>();
    const options: Completion[] = [];

    if (snippetsEnabled) {
      const langSnippets = [
        ...(SNIPPETS[lang] ?? []),
        ...(lang === 'typescript' || lang === 'jsx' || lang === 'tsx' ? SNIPPETS.javascript ?? [] : []),
      ];
      for (const s of langSnippets) {
        if (!seen.has(s.label)) {
          seen.add(s.label);
          options.push(s);
        }
      }
    }

    // Extract symbols from project files (capped for mobile speed)
    const symbolRegex = /\b[A-Za-z_][A-Za-z0-9_]{2,28}\b/g;
    for (const file of files.slice(0, 12)) {
      const slice = file.content.slice(0, 6000);
      symbolRegex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = symbolRegex.exec(slice)) !== null) {
        const token = match[0];
        if (!seen.has(token)) {
          seen.add(token);
          options.push({ label: token, type: 'text', detail: file.name });
        }
        if (options.length > 140) break;
      }
      if (options.length > 140) break;
    }

    return {
      from: word.from,
      options,
      validFor: /^[\w$!]*$/,
    };
  };
}

/** Lightweight Emmet expander for mobile coding */
export function expandEmmetAbbreviation(abbr: string): string | null {
  const clean = abbr.trim();
  if (!clean) return null;
  if (clean === '!') {
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>VeloCode App</title>
</head>
<body>
  
</body>
</html>`;
  }

  // Handle simple child chain: e.g. ul>li*3 or div.card>h2+p
  const expandPart = (part: string): string => {
    const multMatch = part.match(/\*(\d+)$/);
    const count = multMatch ? Math.min(20, parseInt(multMatch[1], 10)) : 1;
    const base = multMatch ? part.slice(0, multMatch.index) : part;

    const idMatch = base.match(/#([a-zA-Z0-9_-]+)/);
    const classMatches = [...base.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map((m) => m[1]);
    const tagMatch = base.match(/^([a-zA-Z][a-zA-Z0-9-]*)/);
    const tag = tagMatch ? tagMatch[1] : 'div';

    const attrs: string[] = [];
    if (idMatch) attrs.push(`id="${idMatch[1]}"`);
    if (classMatches.length > 0) attrs.push(`class="${classMatches.join(' ')}"`);
    const attrStr = attrs.length ? ' ' + attrs.join(' ') : '';
    const voidTags = new Set(['img', 'input', 'br', 'hr', 'meta', 'link']);

    const makeOne = (idx: number) => {
      if (voidTags.has(tag)) return `<${tag}${attrStr} />`;
      return `<${tag}${attrStr}>${count > 1 ? `item ${idx + 1}` : ''}</${tag}>`;
    };
    return Array.from({ length: count }, (_, i) => makeOne(i)).join('\n  ');
  };

  if (/^[a-zA-Z.#][a-zA-Z0-9_.#>*+-]*$/.test(clean)) {
    const levels = clean.split('>');
    let result = '';
    for (let i = levels.length - 1; i >= 0; i--) {
      const siblings = levels[i].split('+').map(expandPart).join('\n  ');
      if (!result) {
        result = siblings;
      } else {
        const lastClose = siblings.lastIndexOf('</');
        if (lastClose !== -1) {
          result = `${siblings.slice(0, lastClose)}\n  ${result}\n${siblings.slice(lastClose)}`;
        } else {
          result = `${siblings}\n${result}`;
        }
      }
    }
    return result;
  }

  return null;
}

/** Fast built-in formatter for JS/TS/JSON/HTML/CSS */
export function formatCode(content: string, lang: SupportedLanguage, tabSize = 2): string {
  const indent = ' '.repeat(tabSize);
  if (lang === 'json') {
    try {
      return JSON.stringify(JSON.parse(content), null, tabSize) + '\n';
    } catch {
      return content;
    }
  }

  if (lang === 'html' || lang === 'xml') {
    const tokens = content
      .replace(/>\s+</g, '><')
      .replace(/(<[^>]+>)/g, '\n$1\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    let level = 0;
    const out: string[] = [];
    const voidRe = /^<(meta|link|img|input|br|hr|!doctype|\?xml)/i;
    for (const tok of tokens) {
      if (tok.startsWith('</')) {
        level = Math.max(0, level - 1);
      }
      out.push(indent.repeat(level) + tok);
      if (
        tok.startsWith('<') &&
        !tok.startsWith('</') &&
        !tok.startsWith('<!') &&
        !tok.endsWith('/>') &&
        !voidRe.test(tok)
      ) {
        level++;
      }
    }
    return out.join('\n') + '\n';
  }

  // Brace-based formatting for JS/TS/CSS/Java/Kotlin/C++/Rust/Go/PHP
  const lines = content.split('\n');
  let level = 0;
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      out.push('');
      continue;
    }
    if (/^[}\])]/.test(line)) {
      level = Math.max(0, level - 1);
    }
    out.push(indent.repeat(level) + line);
    const opens = (line.match(/[{([]/g) || []).length;
    const closes = (line.match(/[})\]]/g) || []).length;
    // avoid double-decreasing lines that started with closing brace
    const delta = opens - closes + (/^[}\])]/.test(line) ? 1 : 0);
    level = Math.max(0, level + delta);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
