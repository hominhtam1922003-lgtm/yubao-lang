/**
 * Lưu lựa chọn bật/tắt phiên âm & gợi ý theo thao tác tay của người học (`hintPreferenceStore.ts` — YL-014):
 * - Mặc định chưa chạm tay (`null`): người mới / Chặng 1 luôn BẬT Pinyin (ZH), IPA (EN), Furigana (JA).
 * - Khi người học chủ động tắt/bật tay: lưu bền theo phạm vi tài khoản và KHÔNG BAO GIỜ bị adaptive support tự bật đè lại!
 */

import type { LangCode } from '../data/lang/langTypes';
import { setJapaneseFuriganaEnabled } from './langSpeech';
import { safeScopedGetItem, safeScopedRemoveItem, safeScopedSetItem } from './storageGuard';

const LANG_HINTS_PREF_PREFIX = 'yubao-manual-hints-pref-v1:';

export function getLangHintsPreference(lang: LangCode): boolean | null {
  const raw = safeScopedGetItem(`${LANG_HINTS_PREF_PREFIX}${lang}`);
  if (raw === 'on') return true;
  if (raw === 'off') return false;
  return null;
}

export function setLangHintsPreference(lang: LangCode, enabled: boolean): void {
  safeScopedSetItem(`${LANG_HINTS_PREF_PREFIX}${lang}`, enabled ? 'on' : 'off', `hintPreferenceStore:${lang}`);
  if (lang === 'ja') {
    setJapaneseFuriganaEnabled(enabled);
  }
}

export function clearLangHintsPreferenceForTests(lang?: LangCode): void {
  if (lang) {
    safeScopedRemoveItem(`${LANG_HINTS_PREF_PREFIX}${lang}`, 'hintPreferenceStore:clear');
    return;
  }
  safeScopedRemoveItem(`${LANG_HINTS_PREF_PREFIX}en`, 'hintPreferenceStore:clear');
  safeScopedRemoveItem(`${LANG_HINTS_PREF_PREFIX}ja`, 'hintPreferenceStore:clear');
}
