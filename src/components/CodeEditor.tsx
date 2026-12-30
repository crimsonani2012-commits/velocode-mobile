import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from '@codemirror/autocomplete';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo,
  undo,
} from '@codemirror/commands';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
} from '@codemirror/language';
import { type Diagnostic, linter } from '@codemirror/lint';
import { highlightSelectionMatches, openSearchPanel, search, searchKeymap } from '@codemirror/search';
import { Compartment, EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  drawSelection,
  EditorView,
  GutterMarker,
  gutter,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { analyzeFileDiagnostics } from '../services/diagnostics';
import {
  buildCodeMirrorTheme,
  createProjectCompletionSource,
  expandEmmetAbbreviation,
  getLanguageExtension,
  rainbowBracketExtension,
  todoHighlightExtension,
} from '../services/languages';
import type { Breakpoint, IDEFile, IDESettings, ThemePalette } from '../types/ide';

export interface CodeEditorHandle {
  insertText: (text: string) => void;
  undo: () => void;
  redo: () => void;
  openSearch: () => void;
  expandEmmet: () => boolean;
  jumpToLine: (line: number) => void;
  getTextBeforeCursor: () => string;
  focus: () => void;
}

interface CodeEditorProps {
  file: IDEFile;
  allFiles: IDEFile[];
  theme: ThemePalette;
  settings: IDESettings;
  breakpoints: Breakpoint[];
  activeDebugLine: number | null;
  enabledFeatures: Set<string>;
  onChange: (value: string) => void;
  onCursorChange: (pos: { line: number; col: number }) => void;
  onToggleBreakpoint: (line: number) => void;
  onSaveShortcut: () => void;
}

class BreakpointMarker extends GutterMarker {
  toDOM() {
    const el = document.createElement('div');
    el.className = 'bp-dot';
    return el;
  }
}

const bpMarker = new BreakpointMarker();
const setBreakpointsEffect = StateEffect.define<number[]>();
const setDebugLineEffect = StateEffect.define<number | null>();

const debugLineDeco = Decoration.line({ class: 'debug-active-line' });

const debugLineField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    for (const e of tr.effects) {
      if (e.is(setDebugLineEffect)) {
        if (e.value === null || e.value < 1 || e.value > tr.state.doc.lines) {
          return Decoration.none;
        }
        const line = tr.state.doc.line(e.value);
        return Decoration.set([debugLineDeco.range(line.from)]);
      }
    }
    return decos.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

const bpLinesField = StateField.define<number[]>({
  create() {
    return [];
  },
  update(lines, tr) {
    for (const e of tr.effects) {
      if (e.is(setBreakpointsEffect)) return e.value;
    }
    return lines;
  },
});

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  {
    file,
    allFiles,
    theme,
    settings,
    breakpoints,
    activeDebugLine,
    enabledFeatures,
    onChange,
    onCursorChange,
    onToggleBreakpoint,
    onSaveShortcut,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onCursorRef = useRef(onCursorChange);
  const onToggleBpRef = useRef(onToggleBreakpoint);
  const onSaveRef = useRef(onSaveShortcut);
  const allFilesRef = useRef(allFiles);
  const fileRef = useRef(file);

  onChangeRef.current = onChange;
  onCursorRef.current = onCursorChange;
  onToggleBpRef.current = onToggleBreakpoint;
  onSaveRef.current = onSaveShortcut;
  allFilesRef.current = allFiles;
  fileRef.current = file;

  // Compartments for smooth dynamic updates without remounting editor
  const compartments = useMemo(
    () => ({
      lang: new Compartment(),
      theme: new Compartment(),
      wrap: new Compartment(),
      lineNums: new Compartment(),
      tabSize: new Compartment(),
      brackets: new Compartment(),
      rainbow: new Compartment(),
      todo: new Compartment(),
      lint: new Compartment(),
      autocomplete: new Compartment(),
    }),
    []
  );

  const fileBpLines = useMemo(
    () => breakpoints.filter((b) => b.filePath === file.path && b.enabled).map((b) => b.line),
    [breakpoints, file.path]
  );

  useImperativeHandle(ref, () => ({
    insertText(text: string) {
      const view = viewRef.current;
      if (!view) return;
      const { from, to } = view.state.selection.main;
      // Smart cursor placement for paired symbols
      const pairs: Record<string, string> = { '{': '{}', '(': '()', '[': '[]', '"': '""', "'": "''", '`': '``' };
      if (settings.autoCloseBrackets && pairs[text] && from === to) {
        const pair = pairs[text];
        view.dispatch({
          changes: { from, to, insert: pair },
          selection: { anchor: from + 1 },
        });
      } else {
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
        });
      }
      view.focus();
    },
    undo() {
      if (viewRef.current) undo(viewRef.current);
    },
    redo() {
      if (viewRef.current) redo(viewRef.current);
    },
    openSearch() {
      if (viewRef.current) openSearchPanel(viewRef.current);
    },
    expandEmmet() {
      const view = viewRef.current;
      if (!view) return false;
      const pos = view.state.selection.main.head;
      const line = view.state.doc.lineAt(pos);
      const before = line.text.slice(0, pos - line.from);
      const tokenMatch = before.match(/([a-zA-Z.#!][a-zA-Z0-9_.#>*+-]*)$/);
      if (!tokenMatch) return false;
      const expanded = expandEmmetAbbreviation(tokenMatch[1]);
      if (!expanded) return false;
      const start = pos - tokenMatch[1].length;
      view.dispatch({
        changes: { from: start, to: pos, insert: expanded },
        selection: { anchor: start + expanded.length },
      });
      view.focus();
      return true;
    },
    jumpToLine(lineNum: number) {
      const view = viewRef.current;
      if (!view) return;
      const safe = Math.max(1, Math.min(view.state.doc.lines, lineNum));
      const line = view.state.doc.line(safe);
      view.dispatch({
        selection: { anchor: line.from },
        effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
      });
      view.focus();
    },
    getTextBeforeCursor() {
      const view = viewRef.current;
      if (!view) return '';
      const pos = view.state.selection.main.head;
      return view.state.doc.sliceString(Math.max(0, pos - 240), pos);
    },
    focus() {
      viewRef.current?.focus();
    },
  }));

  // Create editor once
  useEffect(() => {
    if (!containerRef.current) return;

    const bpGutter = gutter({
      class: 'bp-gutter',
      markers: (view) => {
        const builder = new RangeSetBuilder<GutterMarker>();
        const activeLines = view.state.field(bpLinesField);
        const sorted = [...activeLines].sort((a, b) => a - b);
        for (const ln of sorted) {
          if (ln >= 1 && ln <= view.state.doc.lines) {
            builder.add(view.state.doc.line(ln).from, view.state.doc.line(ln).from, bpMarker);
          }
        }
        return builder.finish();
      },
      initialSpacer: () => bpMarker,
      domEventHandlers: {
        mousedown(view, line) {
          const ln = view.state.doc.lineAt(line.from).number;
          onToggleBpRef.current(ln);
          return true;
        },
      },
    });

    const diagLinter = linter(
      () => {
        const issues = analyzeFileDiagnostics(fileRef.current, false);
        const view = viewRef.current;
        if (!view) return [];
        const doc = view.state.doc;
        return issues.slice(0, 20).map((issue): Diagnostic => {
          const ln = Math.max(1, Math.min(doc.lines, issue.line));
          const lineInfo = doc.line(ln);
          const from = Math.min(lineInfo.to, lineInfo.from + Math.max(0, issue.column - 1));
          const to = Math.min(lineInfo.to, Math.max(from + 1, lineInfo.to));
          return {
            from,
            to,
            severity: issue.severity === 'error' ? 'error' : issue.severity === 'warning' ? 'warning' : 'info',
            message: issue.message,
            source: issue.source,
          };
        });
      },
      { delay: 450 }
    );

    const state = EditorState.create({
      doc: file.content,
      extensions: [
        bpLinesField,
        debugLineField,
        bpGutter,
        compartments.lineNums.of(settings.lineNumbers ? lineNumbers() : []),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        foldGutter(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        highlightSelectionMatches(),
        search({ top: true }),
        compartments.brackets.of(settings.autoCloseBrackets ? closeBrackets() : []),
        compartments.tabSize.of([
          EditorState.tabSize.of(settings.tabSize),
          indentUnit.of(settings.insertSpaces ? ' '.repeat(settings.tabSize) : '\t'),
        ]),
        compartments.wrap.of(settings.wordWrap ? EditorView.lineWrapping : []),
        compartments.lang.of(getLanguageExtension(file.language)),
        compartments.theme.of(
          buildCodeMirrorTheme(theme, settings.fontSize, settings.fontFamily, settings.lineHeight)
        ),
        compartments.rainbow.of(
          settings.bracketColorizer && enabledFeatures.has('bracketColorizer') ? rainbowBracketExtension : []
        ),
        compartments.todo.of(enabledFeatures.has('todoHighlight') ? todoHighlightExtension : []),
        compartments.lint.of(diagLinter),
        compartments.autocomplete.of(
          autocompletion({
            activateOnTyping: true,
            override: [
              createProjectCompletionSource(file.language, allFilesRef.current, enabledFeatures.has('snippets')),
            ],
          })
        ),
        keymap.of([
          {
            key: 'Mod-s',
            run: () => {
              onSaveRef.current();
              return true;
            },
          },
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...foldKeymap,
          ...completionKeymap,
          indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            onCursorRef.current({ line: line.number, col: head - line.from + 1 });
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: containerRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external file switch or formatted content updates
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== file.content) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: file.content },
      });
    }
    view.dispatch({
      effects: [
        compartments.lang.reconfigure(getLanguageExtension(file.language)),
        compartments.autocomplete.reconfigure(
          autocompletion({
            activateOnTyping: true,
            override: [
              createProjectCompletionSource(file.language, allFiles, enabledFeatures.has('snippets')),
            ],
          })
        ),
      ],
    });
  }, [file.id, file.content, file.language, allFiles, compartments, enabledFeatures]);

  // Sync theme / font / editor settings dynamically
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        compartments.theme.reconfigure(
          buildCodeMirrorTheme(theme, settings.fontSize, settings.fontFamily, settings.lineHeight)
        ),
        compartments.wrap.reconfigure(settings.wordWrap ? EditorView.lineWrapping : []),
        compartments.lineNums.reconfigure(settings.lineNumbers ? lineNumbers() : []),
        compartments.tabSize.reconfigure([
          EditorState.tabSize.of(settings.tabSize),
          indentUnit.of(settings.insertSpaces ? ' '.repeat(settings.tabSize) : '\t'),
        ]),
        compartments.brackets.reconfigure(settings.autoCloseBrackets ? closeBrackets() : []),
        compartments.rainbow.reconfigure(
          settings.bracketColorizer && enabledFeatures.has('bracketColorizer') ? rainbowBracketExtension : []
        ),
        compartments.todo.reconfigure(enabledFeatures.has('todoHighlight') ? todoHighlightExtension : []),
      ],
    });
  }, [theme, settings, enabledFeatures, compartments]);

  // Sync breakpoints
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: setBreakpointsEffect.of(fileBpLines) });
  }, [fileBpLines, file.id]);

  // Sync active debug line highlight
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: setDebugLineEffect.of(activeDebugLine) });
    if (activeDebugLine && activeDebugLine <= view.state.doc.lines) {
      const ln = view.state.doc.line(activeDebugLine);
      view.dispatch({ effects: EditorView.scrollIntoView(ln.from, { y: 'center' }) });
    }
  }, [activeDebugLine]);

  const minimapText = useMemo(() => {
    if (!settings.minimap) return '';
    return file.content.split('\n').slice(0, 120).join('\n');
  }, [file.content, settings.minimap]);

  return (
    <div className="editor-host">
      <div className="cm-container" ref={containerRef} />
      {settings.minimap && (
        <div className="editor-minimap" aria-hidden="true">
          {minimapText}
        </div>
      )}
    </div>
  );
});
