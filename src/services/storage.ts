import { DEFAULT_EXTENSIONS } from '../data/extensions';
import { DEFAULT_RUNTIMES } from '../data/runtimes';
import { createStarterProjects } from '../data/templates';
import type {
  Breakpoint,
  ExtensionItem,
  GitState,
  IDEProject,
  IDESettings,
  RuntimeConfig,
} from '../types/ide';
import { readNativeData, saveNativeData, syncFileToNative } from './nativeBridge';

const STORAGE_KEYS = {
  projects: 'velocoder_projects_v1',
  activeProjectId: 'velocoder_active_project_v1',
  settings: 'velocoder_settings_v1',
  extensions: 'velocoder_extensions_v1',
  runtimes: 'velocoder_runtimes_v1',
  git: 'velocoder_git_v1',
  breakpoints: 'velocoder_breakpoints_v1',
};

export const DEFAULT_QUICK_SYMBOLS = [
  '{',
  '}',
  '(',
  ')',
  '[',
  ']',
  ';',
  '=>',
  '=',
  '<',
  '>',
  '"',
  "'",
  '`',
  '_',
  '/',
  '\\',
  '|',
  '&',
  '!',
  ':',
  '$',
  '#',
];

export const DEFAULT_SETTINGS: IDESettings = {
  uiLanguage: 'ar',
  themeId: 'vscode-dark-plus',
  fontSize: 13.5,
  fontFamily: 'JetBrains Mono',
  lineHeight: 1.55,
  tabSize: 2,
  insertSpaces: true,
  wordWrap: true,
  lineNumbers: true,
  minimap: false,
  bracketColorizer: true,
  autoCloseBrackets: true,
  autoSave: true,
  autoSaveDelayMs: 900,
  formatOnSave: false,
  activityBarPosition: 'bottom',
  showQuickSymbolBar: true,
  quickSymbols: DEFAULT_QUICK_SYMBOLS,
  hapticsEnabled: true,
  showStatusBar: true,
  showBreadcrumbs: true,
  terminalFontSize: 12.5,
  useNativeShell: true,
  ai: {
    provider: 'local',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    apiKey: '',
    model: 'gpt-4o-mini',
    inlineSuggestions: true,
    autoCompleteDelayMs: 650,
  },
};

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = readNativeData(key) ?? localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    const serialized = JSON.stringify(value);
    localStorage.setItem(key, serialized);
    saveNativeData(key, serialized);
  } catch {
    // storage quota ignored
  }
}

export function loadProjects(): IDEProject[] {
  const loaded = readJSON<IDEProject[] | null>(STORAGE_KEYS.projects, null);
  if (loaded && Array.isArray(loaded) && loaded.length > 0) {
    return loaded;
  }
  const starter = createStarterProjects();
  saveProjects(starter);
  // Mirror starter files to native filesystem for real shell commands inside APK
  for (const project of starter) {
    for (const file of project.files) {
      syncFileToNative(project.id, file.path, file.content);
    }
  }
  return starter;
}

export function saveProjects(projects: IDEProject[]): void {
  writeJSON(STORAGE_KEYS.projects, projects);
}

export function loadActiveProjectId(projects: IDEProject[]): string {
  const saved = readJSON<string | null>(STORAGE_KEYS.activeProjectId, null);
  if (saved && projects.some((p) => p.id === saved)) return saved;
  return projects[0]?.id ?? '';
}

export function saveActiveProjectId(id: string): void {
  writeJSON(STORAGE_KEYS.activeProjectId, id);
}

export function loadSettings(): IDESettings {
  const saved = readJSON<Partial<IDESettings> | null>(STORAGE_KEYS.settings, null);
  if (!saved) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    ai: {
      ...DEFAULT_SETTINGS.ai,
      ...(saved.ai ?? {}),
    },
  };
}

export function saveSettings(settings: IDESettings): void {
  writeJSON(STORAGE_KEYS.settings, settings);
}

export function loadExtensions(): ExtensionItem[] {
  const saved = readJSON<ExtensionItem[] | null>(STORAGE_KEYS.extensions, null);
  if (!saved || !Array.isArray(saved)) return DEFAULT_EXTENSIONS;
  // Merge any newly added default extensions
  const byId = new Map(saved.map((e) => [e.id, e]));
  return DEFAULT_EXTENSIONS.map((def) => {
    const existing = byId.get(def.id);
    return existing ? { ...def, installed: existing.installed, enabled: existing.enabled } : def;
  });
}

export function saveExtensions(extensions: ExtensionItem[]): void {
  writeJSON(STORAGE_KEYS.extensions, extensions);
}

export function loadRuntimes(): RuntimeConfig[] {
  const saved = readJSON<RuntimeConfig[] | null>(STORAGE_KEYS.runtimes, null);
  if (!saved || !Array.isArray(saved)) return DEFAULT_RUNTIMES;
  const byId = new Map(saved.map((r) => [r.id, r]));
  return DEFAULT_RUNTIMES.map((def) => {
    const existing = byId.get(def.id);
    return existing ? { ...def, installed: existing.installed, status: existing.status } : def;
  });
}

export function saveRuntimes(runtimes: RuntimeConfig[]): void {
  writeJSON(STORAGE_KEYS.runtimes, runtimes);
}

export function loadGitStates(): Record<string, GitState> {
  return readJSON<Record<string, GitState>>(STORAGE_KEYS.git, {});
}

export function saveGitStates(map: Record<string, GitState>): void {
  writeJSON(STORAGE_KEYS.git, map);
}

export function loadBreakpoints(): Breakpoint[] {
  return readJSON<Breakpoint[]>(STORAGE_KEYS.breakpoints, []);
}

export function saveBreakpoints(bps: Breakpoint[]): void {
  writeJSON(STORAGE_KEYS.breakpoints, bps);
}

export function createExportBackupJSON(data: {
  projects: IDEProject[];
  settings: IDESettings;
  extensions: ExtensionItem[];
  runtimes: RuntimeConfig[];
}): string {
  return JSON.stringify(
    {
      app: 'VeloCode Mobile IDE',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      ...data,
    },
    null,
    2
  );
}
