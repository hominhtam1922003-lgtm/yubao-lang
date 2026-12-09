import { beforeEach, describe, expect, it } from 'vitest';
import { getAgeBandPolicy } from './ageBandPolicy';
import {
  clearAllLocalLearningData,
  exportFullBackup,
  mergeFullBackups,
  setAuthUserForTests,
  setCloudTransportForTests,
  signOutAccountSafely,
} from './authService';
import { resetDbHandle } from './db';
import { CURRENT_PRIVACY_POLICY_VERSION } from './privacyConsent';
import {
  getRecordedBufferCacheSizeForTests,
  purgeAllRecordedBuffers,
  registerRecordedBufferForTests,
} from './recorder';
import { signBackupEnvelope, validateAndSanitizeBackup } from './securityGuard';
import { ensureSettings, saveSettings } from './srsEngine';
import { setActiveAccountScope } from './storageGuard';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };
}

describe('YL-135, YL-140, YL-141 (phần Tab A) · Purge RAM giọng nói, khoá cờ ageBandPolicy & schema SettingsRecord', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    resetDbHandle();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    setActiveAccountScope(null);
    purgeAllRecordedBuffers();
  });

  it('YL-135: signOutAccountSafely & clearAllLocalLearningData đều xả sạch RAM bản thu giọng nói (purgeAllRecordedBuffers)', async () => {
    registerRecordedBufferForTests('blob:test-voice-1', null);
    expect(getRecordedBufferCacheSizeForTests()).toBeGreaterThan(0);

    await clearAllLocalLearningData();
    expect(getRecordedBufferCacheSizeForTests()).toBe(0);

    setAuthUserForTests({
      uid: 'uid-voice-135',
      displayName: 'Bé An',
      email: 'an@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });
    registerRecordedBufferForTests('blob:test-voice-2', null);
    expect(getRecordedBufferCacheSizeForTests()).toBeGreaterThan(0);

    const res = await signOutAccountSafely({ forceWithoutSync: true });
    expect(res.ok).toBe(true);
    expect(getRecordedBufferCacheSizeForTests()).toBe(0);
  });

  it('YL-140: ageBandPolicy khoá cứng allowAnonymousTelemetry=false và allowLiveAiConversation=false cho band 4-6 và 7-11', () => {
    for (const band of ['4-6', '7-11'] as const) {
      const p = getAgeBandPolicy(band);
      expect(p.isChild).toBe(true);
      expect(p.allowAnonymousTelemetry).toBe(false);
      expect(p.allowLiveAiConversation).toBe(false);
    }
    expect(getAgeBandPolicy('12+').allowLiveAiConversation).toBe(false);
    expect(getAgeBandPolicy('adult').allowLiveAiConversation).toBe(false);
  });

  it('YL-141: privacyPolicyVersion & privacyConsentAt lưu vào SettingsRecord, đi qua validateAndSanitizeBackup và merge LWW sạch', async () => {
    await ensureSettings();
    const consentIso = '2026-12-09T10:30:00.000Z';
    const saved = await saveSettings({
      privacyPolicyVersion: CURRENT_PRIVACY_POLICY_VERSION,
      privacyConsentAt: consentIso,
    });
    expect(saved.privacyPolicyVersion).toBe(CURRENT_PRIVACY_POLICY_VERSION);
    expect(saved.privacyConsentAt).toBe(consentIso);
    expect(saved.fieldUpdatedAt?.privacyPolicyVersion).toBeTruthy();
    expect(saved.fieldUpdatedAt?.privacyConsentAt).toBeTruthy();

    const backup = await exportFullBackup();
    const raw = JSON.stringify(signBackupEnvelope(backup));
    const validated = validateAndSanitizeBackup(raw, true);
    expect(validated.ok).toBe(true);
    expect(validated.backup?.settings.privacyPolicyVersion).toBe(CURRENT_PRIVACY_POLICY_VERSION);
    expect(validated.backup?.settings.privacyConsentAt).toBe(consentIso);

    // Kiểm tra mergeFullBackups giữ bản ghi đồng ý mới hơn theo LWW trường
    const olderBackup = {
      ...backup,
      settings: {
        ...backup.settings,
        privacyPolicyVersion: '2026-01-v0',
        privacyConsentAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        fieldUpdatedAt: {
          privacyPolicyVersion: '2026-01-01T00:00:00.000Z',
          privacyConsentAt: '2026-01-01T00:00:00.000Z',
        },
      },
    };
    const merged = mergeFullBackups(olderBackup, backup);
    expect(merged.settings.privacyPolicyVersion).toBe(CURRENT_PRIVACY_POLICY_VERSION);
    expect(merged.settings.privacyConsentAt).toBe(consentIso);
  });
});
