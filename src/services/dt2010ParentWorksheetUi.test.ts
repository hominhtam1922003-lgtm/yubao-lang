// @vitest-environment happy-dom
/**
 * Bộ kiểm thử DOM thật cho DT2-010 (nối nút In phiếu ôn ở nhà trên ParentAreaScreen):
 * 1. Mở Khu phụ huynh (`#/parents`), vượt Cổng phụ huynh, chọn hồ sơ con có từ yếu (Bé An):
 *    - Hiển thị nút `[data-pa-print-worksheet]` với số từ yếu thật + xem trước đúng từ của Bé An.
 *    - Bấm nút thật -> tạo Blob HTML in được chứa đúng từ yếu của Bé An + trang đáp án riêng cho phụ huynh,
 *      gọi `window.open(blobUrl, '_blank', ...)`, và hiện thông báo trạng thái `[data-pa-notice]`.
 * 2. Chuyển sang xem hồ sơ con trống (Bé Bình — 0 từ yếu, 0 thẻ đến hạn):
 *    - Không rò từ của Bé An, hiện rõ `"Chưa có từ cần ôn"`.
 *    - Bấm nút thật -> mở bản xem phiếu trống `"Chưa có từ cần ôn"`, không lỗi.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeParentGateModal, resetParentGateSession } from '../components/ParentGateModal';
import { renderParentAreaScreen } from '../screens/ParentAreaScreen';
import { clearAllDbStores, getDb, resetDbHandle } from './db';
import { recordMistake } from './mistakeBank';
import {
  clearFamilyRosterForTests,
  createChildProfile,
  ensureFamilyRosterInitialized,
} from './parentProfileStore';
import { addCardToSrs, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

function installCleanStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

const flush = (ms = 30) => new Promise((r) => setTimeout(r, ms));
async function waitUntil(pred: () => boolean | Promise<boolean>, timeoutMs = 4000, stepMs = 20): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await pred()) return;
    await flush(stepMs);
  }
}

describe('DT2-010 (UI DOM): Nút in phiếu ôn ở nhà trên ParentAreaScreen đọc đúng dữ kiện theo hồ sơ con đang chọn', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    installCleanStorage();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetParentGateSession();
    closeParentGateModal();
    clearFamilyRosterForTests();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    await saveSettings({
      learnerName: 'Bé An',
      activeLang: 'zh',
      ageBand: '4-6',
      onboardingDone: true,
      onboardingVersion: 3,
    });
  });

  afterEach(() => {
    closeParentGateModal();
    resetParentGateSession();
    vi.restoreAllMocks();
  });

  it('bấm nút In phiếu ôn thật trên ParentAreaScreen mở đúng worksheet của hồ sơ con có từ yếu và báo trống ở hồ sơ con chưa có từ yếu', async () => {
    // 1) Khởi tạo Bé An (có 1 từ lỗi + 1 thẻ FSRS đến hạn)
    const roster0 = await ensureFamilyRosterInitialized();
    const childAnId = roster0.profiles[0].id;

    recordMistake({
      id: 'zh-w-apple',
      topicId: 1,
      stage: 1,
      hanzi: '苹果',
      pinyin: 'píngguǒ',
      meaningVi: 'Quả táo',
      diagTag: 'tone-only',
    });
    const dueCard = await addCardToSrs({
      itemId: 'zh-w-thanks',
      facet: 'vocab',
      hanzi: '谢谢',
      pinyin: 'xièxie',
      meaningVi: 'Cảm ơn',
      tags: ['topic-1'],
    });
    // Đẩy hạn thẻ FSRS về quá khứ để chắc chắn đến hạn ôn
    const db = await getDb();
    await db.put('cards', {
      ...dueCard,
      card: {
        ...dueCard.card,
        due: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      },
    });

    // 2) Tạo hồ sơ con thứ 2: Bé Bình (hoàn toàn trống — 0 lỗi, 0 thẻ FSRS)
    const createdBinh = await createChildProfile({ name: 'Bé Bình', ageBand: '7-11', activateNow: false });
    expect(createdBinh.ok).toBe(true);
    const childBinhId = createdBinh.profile!.id;

    // 3) Render ParentAreaScreen & vượt Cổng phụ huynh thật
    await renderParentAreaScreen(root);
    const expectedAns = root.querySelector<HTMLElement>('[data-pa-gate-question]')?.dataset.paGateExpected ?? '';
    const gateInput = root.querySelector<HTMLInputElement>('[data-pa-gate-input]')!;
    gateInput.value = expectedAns;
    root.querySelector<HTMLFormElement>('[data-pa-gate-form]')?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await waitUntil(() => Boolean(root.querySelector('[data-pa-worksheet-box]')));

    // Chặn & thu Blob HTML thật khi bấm nút In phiếu ôn
    const capturedBlobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      capturedBlobs.push(obj as Blob);
      return `blob:test-worksheet-${capturedBlobs.length}`;
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => ({ closed: false } as Window));

    // --- KỊCH BẢN A: Hồ sơ đang chọn là Bé An (có 2 từ yếu/đến hạn) ---
    const wsBoxAn = root.querySelector<HTMLElement>('[data-pa-worksheet-box]');
    expect(wsBoxAn).not.toBeNull();
    expect(wsBoxAn?.dataset.worksheetProfile).toBe(childAnId);
    expect(wsBoxAn?.dataset.worksheetCount).toBe('2');
    expect(root.querySelector('[data-pa-worksheet-preview]')?.textContent).toContain('苹果');
    expect(root.querySelector('[data-pa-worksheet-preview]')?.textContent).toContain('谢谢');

    const printBtnAn = root.querySelector<HTMLButtonElement>(`[data-pa-print-worksheet="${childAnId}"]`);
    expect(printBtnAn).not.toBeNull();
    printBtnAn?.click();
    await waitUntil(() => capturedBlobs.length >= 1 && Boolean(root.querySelector('[data-pa-notice]')));

    expect(openSpy).toHaveBeenCalledTimes(1);
    // Cụm F: KHÔNG truyền 'noopener,noreferrer' vào window.open (chuẩn WHATWG buộc trả null gây báo sai "bị chặn popup");
    // thay vào đó mở blob cùng nguồn và ngắt `win.opener = null` sau khi kiểm tra mở thành công.
    expect(openSpy).toHaveBeenLastCalledWith('blob:test-worksheet-1', '_blank');
    expect(capturedBlobs.length).toBe(1);
    const htmlAn = await capturedBlobs[0].text();
    expect(htmlAn).toContain('Bé An');
    expect(htmlAn).toContain('苹果');
    expect(htmlAn).toContain('谢谢');
    // Có trang đáp án tách riêng cho phụ huynh
    expect(htmlAn).toContain('page-break-before: always');
    expect(htmlAn).toContain('Quả táo');
    expect(htmlAn).toContain('Cảm ơn');
    expect(root.querySelector('[data-pa-notice]')?.textContent).toContain('2 từ yếu của Bé An');

    // --- KỊCH BẢN B: Chuyển sang xem hồ sơ Bé Bình (trống) ngay trên Khu phụ huynh ---
    const selectBinhBtn = root.querySelector<HTMLButtonElement>(`[data-pa-select="${childBinhId}"]`);
    expect(selectBinhBtn).not.toBeNull();
    selectBinhBtn?.click();
    await waitUntil(() => root.querySelector<HTMLElement>('[data-pa-worksheet-box]')?.dataset.worksheetProfile === childBinhId);

    const wsBoxBinh = root.querySelector<HTMLElement>('[data-pa-worksheet-box]');
    expect(wsBoxBinh?.dataset.worksheetProfile).toBe(childBinhId);
    expect(wsBoxBinh?.dataset.worksheetCount).toBe('0');
    expect(root.querySelector('[data-pa-worksheet-empty]')?.textContent?.toLowerCase()).toContain('chưa có từ cần ôn');
    expect(wsBoxBinh?.textContent).not.toContain('苹果');

    const printBtnBinh = root.querySelector<HTMLButtonElement>(`[data-pa-print-worksheet="${childBinhId}"]`);
    expect(printBtnBinh).not.toBeNull();
    printBtnBinh?.click();
    await waitUntil(() => capturedBlobs.length >= 2 && Boolean(root.querySelector('[data-pa-notice]')?.textContent?.toLowerCase().includes('chưa có từ cần ôn')));

    expect(openSpy).toHaveBeenCalledTimes(2);
    expect(capturedBlobs.length).toBe(2);
    const htmlBinh = await capturedBlobs[1].text();
    expect(htmlBinh).toContain('Bé Bình');
    expect(htmlBinh.toLowerCase()).toContain('chưa có từ cần ôn');
    expect(htmlBinh).not.toContain('苹果');
    expect(root.querySelector('[data-pa-notice]')?.textContent?.toLowerCase()).toContain('chưa có từ cần ôn');
  }, 15000);
});
