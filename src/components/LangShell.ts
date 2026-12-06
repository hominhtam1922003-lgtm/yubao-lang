import type { LangCode } from '../data/lang/langTypes';
import type { ProgressRecord, SettingsRecord } from '../services/db';
import { renderAppShell } from './AppShell';

export function renderLangAppShell(opts: {
  root: HTMLElement;
  lang: LangCode;
  progress: ProgressRecord;
  settings: SettingsRecord;
}): HTMLElement {
  return renderAppShell({
    root: opts.root,
    lang: opts.lang,
    progress: opts.progress,
    settings: opts.settings,
  });
}
