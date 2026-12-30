interface AndroidBridgeAPI {
  isNativeApp(): boolean;
  getDeviceInfo(): string;
  getProjectsDir(): string;
  saveWorkspaceFile(projectId: string, relPath: string, content: string): boolean;
  deleteWorkspaceFile(projectId: string, relPath: string): boolean;
  writeAppData(key: string, json: string): boolean;
  readAppData(key: string): string;
  execShell(command: string, cwd: string): string;
  haptic(kind: string): void;
  setStatusBarColor(hex: string, lightIcons: boolean): void;
  shareText(title: string, text: string): void;
  copyToClipboard(text: string): void;
  showToast(message: string): void;
  openFilePicker(): void;
}

declare global {
  interface Window {
    AndroidBridge?: AndroidBridgeAPI;
    __velocoderOnFilePicked?: (filename: string, content: string) => void;
  }
}

export function isNativeAndroid(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.AndroidBridge?.isNativeApp?.());
  } catch {
    return false;
  }
}

export function getDeviceInfo(): { platform: string; model?: string; androidVersion?: string; sdk?: number } {
  if (isNativeAndroid()) {
    try {
      const raw = window.AndroidBridge!.getDeviceInfo();
      return JSON.parse(raw);
    } catch {
      return { platform: 'android-apk' };
    }
  }
  return { platform: 'web' };
}

export function syncFileToNative(projectId: string, relPath: string, content: string): void {
  if (!isNativeAndroid()) return;
  try {
    window.AndroidBridge!.saveWorkspaceFile(projectId, relPath, content);
  } catch {
    // ignore native error gracefully
  }
}

export function deleteFileFromNative(projectId: string, relPath: string): void {
  if (!isNativeAndroid()) return;
  try {
    window.AndroidBridge!.deleteWorkspaceFile(projectId, relPath);
  } catch {
    // ignore
  }
}

export function saveNativeData(key: string, value: string): void {
  if (isNativeAndroid()) {
    try {
      window.AndroidBridge!.writeAppData(key, value);
    } catch {
      // fallback handled by caller
    }
  }
}

export function readNativeData(key: string): string | null {
  if (!isNativeAndroid()) return null;
  try {
    const val = window.AndroidBridge!.readAppData(key);
    return val ? val : null;
  } catch {
    return null;
  }
}

export interface ShellExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  cwd: string;
}

export function execNativeShell(command: string, cwd: string): ShellExecResult | null {
  if (!isNativeAndroid()) return null;
  try {
    const raw = window.AndroidBridge!.execShell(command, cwd);
    return JSON.parse(raw) as ShellExecResult;
  } catch {
    return null;
  }
}

export function triggerHaptic(kind: 'light' | 'medium' | 'success' = 'light', enabled = true): void {
  if (!enabled) return;
  if (isNativeAndroid()) {
    try {
      window.AndroidBridge!.haptic(kind);
      return;
    } catch {
      // fall through
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(kind === 'light' ? 10 : kind === 'medium' ? 20 : [10, 20, 15]);
  }
}

export function syncSystemBars(headerHex: string, isDark: boolean): void {
  if (!isNativeAndroid()) return;
  try {
    window.AndroidBridge!.setStatusBarColor(headerHex, isDark);
  } catch {
    // ignore
  }
}

export function shareContent(title: string, text: string): boolean {
  if (isNativeAndroid()) {
    try {
      window.AndroidBridge!.shareText(title, text);
      return true;
    } catch {
      return false;
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    navigator.share({ title, text }).catch(() => {});
    return true;
  }
  return false;
}

export async function copyText(text: string): Promise<boolean> {
  if (isNativeAndroid()) {
    try {
      window.AndroidBridge!.copyToClipboard(text);
      return true;
    } catch {
      // fall through
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function showNativeToast(message: string): void {
  if (isNativeAndroid()) {
    try {
      window.AndroidBridge!.showToast(message);
    } catch {
      // ignore
    }
  }
}

export function requestNativeFilePicker(): boolean {
  if (!isNativeAndroid()) return false;
  try {
    window.AndroidBridge!.openFilePicker();
    return true;
  } catch {
    return false;
  }
}
