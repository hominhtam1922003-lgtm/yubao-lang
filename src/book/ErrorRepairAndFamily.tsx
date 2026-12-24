/**
 * Error Repair Room (zero premature answer reveal) + Family Multi-Profile + Honest Badges + Legal/Privacy Panel
 */
import { useMemo, useState } from 'react';
import { Award, CheckCircle2, FileText, ShieldCheck, Upload, UserPlus, Users, Volume2 } from 'lucide-react';
import { ALL_LANG_IDS, getCorpusMeta, type CompiledCorpus, type LangId } from '../core/types';
import { getLanguageBook } from '../core/languageRegistry';
import {
  AGE_GROUPS,
  type AgeGroup,
  type FamilyProfileSlot,
} from '../core/profileStore';
import {
  computeHonestBadges,
  getSavedProgressSummaryByLang,
  type ProgressSnapshot,
} from '../core/worldStore';
import { getTopConfusedPairs } from '../core/adaptiveEngine';
import { playHanziAudio } from '../core/audio';

interface ErrorRepairRoomProps {
  corpus: CompiledCorpus;
  progress: ProgressSnapshot;
  audioRate: number;
  onPromoteAtom: (atomId: string) => void;
  onRecordConfusion: (expectedId: string, wrongId: string) => void;
}

export function ErrorRepairRoom({
  corpus,
  progress,
  audioRate,
  onPromoteAtom,
  onRecordConfusion,
}: ErrorRepairRoomProps) {
  const meta = useMemo(() => getCorpusMeta(corpus), [corpus]);
  const [idx, setIdx] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const repairQueue = useMemo(() => {
    const confused = getTopConfusedPairs(progress, corpus, 12).map((p) => p.expectedId);
    const demoted = progress.demotedAtoms.filter((id) => Boolean(corpus.atoms[id]));
    const bookmarked = (progress.bookmarkedAtoms ?? []).filter((id) => Boolean(corpus.atoms[id]));
    return [...new Set([...demoted, ...confused, ...bookmarked])];
  }, [progress, corpus]);

  const targetId = repairQueue[idx % Math.max(1, repairQueue.length)] ?? null;
  const targetAtom = targetId ? corpus.atoms[targetId] : null;

  // Build non-leaking 3-choice recall options (NEVER reveals answer before learner chooses!)
  const options = useMemo(() => {
    if (!targetId || !targetAtom) return [];
    const correctV = targetAtom.v.split(/[;,]/)[0].trim();
    const seen = new Set<string>([correctV.toLowerCase()]);
    const list: { label: string; value: string; correct: boolean }[] = [
      { label: correctV, value: targetId, correct: true },
    ];
    const pool = [...new Set([...progress.verifiedAtoms, ...corpus.lessons.slice(0, 12).flatMap((l) => l.w)])];
    for (const cid of pool) {
      if (cid === targetId || list.length >= 3) continue;
      const a = corpus.atoms[cid];
      if (!a) continue;
      const v = a.v.split(/[;,]/)[0].trim();
      if (!v || seen.has(v.toLowerCase())) continue;
      seen.add(v.toLowerCase());
      list.push({ label: v, value: cid, correct: false });
    }
    const rot = (idx + targetId.charCodeAt(0)) % Math.max(1, list.length);
    return [...list.slice(rot), ...list.slice(0, rot)];
  }, [targetId, targetAtom, idx, progress.verifiedAtoms, corpus]);

  if (!targetId || !targetAtom) {
    return (
      <div className="bk-empty-card" data-testid="error-repair-empty">
        <CheckCircle2 size={20} />
        <h3>Phòng Sửa Lỗi đang sạch bóng!</h3>
        <p>Chưa có từ nào bị nhầm lẫn hay cần sửa lỗi. Khi bạn chọn nhầm trong bài học, từ sẽ tự động vào đây để luyện phân biệt mà không lộ đáp án trước.</p>
      </div>
    );
  }

  return (
    <div className="bk-repair-card" data-testid="error-repair-room">
      <div className="bk-section-kicker">
        PHÒNG SỬA LỖI CHỦ ĐỘNG ({repairQueue.length} từ cần khắc phục · Không lộ đáp án)
      </div>
      <div className="bk-repair-prompt">
        <strong lang={meta.bcp47}>{targetId}</strong>
        <button
          type="button"
          className="bk-mini-btn"
          onClick={() =>
            playHanziAudio(targetId, targetAtom.a, corpus.audioBaseUrl, audioRate, `repair:${targetId}`, meta.bcp47)
          }
        >
          <Volume2 size={13} /> Nghe lại
        </button>
      </div>
      <div className="bk-quiz-opts">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="bk-quiz-opt"
            onClick={() => {
              if (opt.correct) {
                setFeedback({
                  ok: true,
                  text: `Chính xác!「${targetId}」(${targetAtom.p}) = "${targetAtom.v}". Đã phục hồi thẻ về hàng ôn chuẩn.`,
                });
                onPromoteAtom(targetId);
              } else {
                onRecordConfusion(targetId, opt.value);
                const wAtom = corpus.atoms[opt.value];
                setFeedback({
                  ok: false,
                  text: `Chưa đúng — "${opt.label}" là nghĩa của「${opt.value}」(${wAtom?.p ?? ''}). Hãy nghe lại và thử chọn đáp án khác nhé!`,
                });
              }
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {feedback && (
        <div className={`bk-repair-fb ${feedback.ok ? 'is-ok' : 'is-err'}`} role="status" aria-live="polite">
          <span>{feedback.text}</span>
          {feedback.ok && (
            <button
              type="button"
              className="bk-mini-btn is-accent"
              onClick={() => {
                setFeedback(null);
                setIdx((n) => n + 1);
              }}
            >
              Từ tiếp theo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface FamilyAndBadgesSectionProps {
  activeProfileId: string;
  familyProfiles: FamilyProfileSlot[];
  progress: ProgressSnapshot;
  onSwitchProfile: (slot: FamilyProfileSlot) => void;
  onAddProfile: (label: string, ageGroup: AgeGroup) => void;
  onImportBackup: (file: File) => void;
}

export function FamilyAndBadgesSection({
  activeProfileId,
  familyProfiles,
  progress,
  onSwitchProfile,
  onAddProfile,
  onImportBackup,
}: FamilyAndBadgesSectionProps) {
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState<AgeGroup>('kid');
  const [showLegal, setShowLegal] = useState(false);

  const summaryByLang = useMemo(() => getSavedProgressSummaryByLang(), [progress, activeProfileId]);
  const startedBooksCount = useMemo(
    () => ALL_LANG_IDS.filter((id) => (summaryByLang[id]?.lessons ?? 0) > 0).length,
    [summaryByLang],
  );
  const badges = useMemo(() => computeHonestBadges(progress, startedBooksCount), [progress, startedBooksCount]);

  return (
    <>
      {/* HONEST EARNED BADGES */}
      <div className="bk-setting-group" data-testid="honest-badges-section">
        <div className="bk-section-kicker">
          <Award size={12} /> HUY HIỆU NĂNG LỰC THẬT (100% TỪ TIẾN ĐỘ ĐÃ XÁC THỰC)
        </div>
        <div className="bk-badge-grid">
          {badges.map((b) => (
            <div key={b.id} className={`bk-badge-pill ${b.earned ? 'is-earned' : ''}`} title={b.descVi}>
              <strong>{b.titleVi}</strong>
              <small>{b.earned ? 'Đã đạt' : b.progressLabel}</small>
            </div>
          ))}
        </div>
      </div>

      {/* MULTI-PROFILE FAMILY & PARENT OVERVIEW */}
      <div className="bk-setting-group" data-testid="family-profiles-section">
        <div className="bk-section-kicker">
          <Users size={12} /> HỒ SƠ GIA ĐÌNH & PHỤ HUYNH (TÁCH RIÊNG TIẾN ĐỘ TỪNG NGƯỜI)
        </div>
        <div className="bk-lang-inline">
          {familyProfiles.map((slot) => (
            <button
              key={slot.id}
              type="button"
              data-testid={`family-slot-${slot.id}`}
              className={`bk-paper-chip ${activeProfileId === slot.id ? 'is-active' : ''}`}
              onClick={() => onSwitchProfile(slot)}
            >
              {slot.label} ({AGE_GROUPS.find((a) => a.id === slot.ageGroup)?.labelVi})
            </button>
          ))}
        </div>

        <div className="bk-family-add-row">
          <input
            id="family-new-name"
            name="familyNewName"
            type="text"
            className="bk-atlas-input"
            value={newName}
            placeholder="Thêm hồ sơ (ví dụ: Bé Minh 8 tuổi)..."
            onChange={(e) => setNewName(e.target.value)}
          />
          <select
            id="family-new-age"
            name="familyNewAge"
            className="bk-atlas-input bk-age-select"
            aria-label="Chọn độ tuổi cho hồ sơ mới"
            value={newAge}
            onChange={(e) => setNewAge(e.target.value as AgeGroup)}
          >
            {AGE_GROUPS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.labelVi} ({a.rangeVi})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="bk-mini-btn is-accent"
            data-testid="btn-add-family-profile"
            onClick={() => {
              onAddProfile(newName || 'Thành viên mới', newAge);
              setNewName('');
            }}
          >
            <UserPlus size={13} /> Thêm
          </button>
        </div>

        <div className="bk-parent-summary">
          {ALL_LANG_IDS.filter((id) => (summaryByLang[id]?.lessons ?? 0) > 0).length === 0 ? (
            <small>Phụ huynh theo dõi: hồ sơ hiện tại chưa hoàn thành bài nào. Khi học xong, số bài thật của từng ngôn ngữ sẽ hiển thị tại đây.</small>
          ) : (
            <div className="bk-parent-pills">
              {ALL_LANG_IDS.map((id: LangId) => {
                const st = summaryByLang[id];
                if (!st || (st.lessons === 0 && st.xp === 0)) return null;
                return (
                  <span key={id} className="bk-pill-muted">
                    {getLanguageBook(id).nameVi}: {st.lessons} bài · {st.xp} XP
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* BACKUP IMPORT + LEGAL / PRIVACY / CHILD SAFETY TRANSPARENCY */}
      <div className="bk-setting-group">
        <div className="bk-section-kicker">
          <ShieldCheck size={12} /> KHÔI PHỤC SAO LƯU & CHÍNH SÁCH RIÊNG TƯ
        </div>
        <div className="bk-privacy-actions">
          <label className="bk-mini-btn bk-file-label">
            <Upload size={13} /> Khôi phục JSON
            <input
              id="backup-import-file"
              name="backupImportFile"
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportBackup(f);
                e.currentTarget.value = '';
              }}
            />
          </label>
          <button
            type="button"
            className="bk-mini-btn"
            data-testid="btn-toggle-legal"
            onClick={() => setShowLegal((v) => !v)}
          >
            <FileText size={13} /> {showLegal ? 'Ẩn điều khoản' : 'Điều khoản & Riêng tư trẻ em'}
          </button>
        </div>

        {showLegal && (
          <div className="bk-legal-box" data-testid="legal-privacy-box">
            <p>
              <strong>1. Minh bạch miễn phí & không khóa ngầm:</strong> Toàn bộ 8 cuốn sách (30.452 đơn vị), thuật toán ôn FSRS-5, Atlas Hệ chữ và Thi thử nội bộ hiện mở miễn phí 100%, không quảng cáo độc hại, không ép mua hàng.
            </p>
            <p>
              <strong>2. Quyền riêng tư & An toàn trẻ em:</strong> Không thu thập dữ liệu vị trí, danh bạ hay camera. Khi luyện đọc bằng Micro, âm thanh nghe lại chỉ nằm tạm trong bộ nhớ RAM trình duyệt và tự hủy khi rời bài, tuyệt đối không tải lên máy chủ ngoài.
            </p>
            <p>
              <strong>3. Quyền kiểm soát dữ liệu:</strong> Người học và phụ huynh có toàn quyền xuất file sao lưu JSON, khôi phục hoặc xóa vĩnh viễn toàn bộ hồ sơ bất kỳ lúc nào ngay tại mục này.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
