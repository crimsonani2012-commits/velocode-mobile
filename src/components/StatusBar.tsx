import { AlertTriangle, Cpu, GitBranch, Smartphone, XCircle } from 'lucide-react';
import { isNativeAndroid } from '../services/nativeBridge';
import type { SupportedLanguage } from '../types/ide';

interface StatusBarProps {
  branch: string;
  errorsCount: number;
  warningsCount: number;
  cursor: { line: number; col: number };
  language: SupportedLanguage | null;
  runtimeName: string;
  themeName: string;
  onBranchClick: () => void;
  onProblemsClick: () => void;
  onRuntimeClick: () => void;
  onThemeClick: () => void;
}

export function StatusBar({
  branch,
  errorsCount,
  warningsCount,
  cursor,
  language,
  runtimeName,
  themeName,
  onBranchClick,
  onProblemsClick,
  onRuntimeClick,
  onThemeClick,
}: StatusBarProps) {
  return (
    <footer className="status-bar">
      <div className="status-group">
        <span className="status-item" onClick={onBranchClick}>
          <GitBranch size={11} />
          <span>{branch}</span>
        </span>
        <span className="status-item" onClick={onProblemsClick}>
          <XCircle size={11} />
          <span>{errorsCount}</span>
          <AlertTriangle size={11} style={{ marginInlineStart: 3 }} />
          <span>{warningsCount}</span>
        </span>
        {isNativeAndroid() && (
          <span className="status-item" title="Android APK Native Bridge Active">
            <Smartphone size={11} />
            <span>APK</span>
          </span>
        )}
      </div>

      <div className="status-group">
        <span className="status-item mono">
          Ln {cursor.line}, Col {cursor.col}
        </span>
        {language && <span className="status-item">{language.toUpperCase()}</span>}
        <span className="status-item" onClick={onRuntimeClick}>
          <Cpu size={11} />
          <span>{runtimeName.split(' ')[0]}</span>
        </span>
        <span className="status-item" onClick={onThemeClick} style={{ opacity: 0.92 }}>
          {themeName.split(' ')[0]}
        </span>
      </div>
    </footer>
  );
}
