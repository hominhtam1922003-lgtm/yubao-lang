import { reviewEligibility, buildRepairChoices, startReviewPass, inspectReviewPass, rateReviewPass } from '../core/lessonIntegrity';
import { isAtomAudioPending } from '../core/audioReviewPolicy';
/**
 * Error Repair Room (zero premature answer reveal) + Family Multi-Profile + Honest Badges + Legal/Privacy Panel
 */
import { useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, FileText, ShieldCheck, Upload, UserPlus, Users, Volume2, X } from 'lucide-react';
import { ALL_LANG_IDS, getCorpusMeta, type CompiledCorpus, type LangId } from '../core/types';
import { getLanguageBook } from '../core/languageRegistry';
import { CORPUS_RELEASE_COUNTS } from '../core/corpusRevision';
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
import { playBookChime } from '../core/pageSound';

interface ErrorRepairRoomProps {
  corpus: CompiledCorpus;
  progress: ProgressSnapshot;
  audioRate: number;
  onRepairAnswer: (atomId: string, pickedId: string) => boolean;
  onRecordConfusion: (expectedId: string, wrongId: string) => void;
}

export function ErrorRepairRoom({
  corpus,
  progress,
  audioRate,
  onRepairAnswer,
  onRecordConfusion,
}: ErrorRepairRoomProps) {
  const meta = useMemo(() => getCorpusMeta(corpus), [corpus]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; pickedVal?: string } | null>(null);
  const [lockedCard, setLockedCard] = useState<{
    id: string;
    atom: CompiledCorpus['atoms'][string];
    options: { label: string; value: string; correct: boolean }[];
  } | null>(null);

  const eligible = useMemo(() => reviewEligibility(corpus, progress), [corpus, progress]);
  const repairQueue = useMemo(() => {
    const confused = getTopConfusedPairs(progress, corpus, 12).map(p => p.expectedId);
    const requested = [...new Set([...progress.demotedAtoms, ...confused, ...(progress.bookmarkedAtoms ?? [])])];
    return requested.filter(id => (eligible.known.has(id) || eligible.recoverable.has(id)) && buildRepairChoices(corpus, progress, id, eligible).length === 3);
  }, [progress, corpus, eligible]);
  const [pass, setPass] = useState(() => startReviewPass(repairQueue));
  const passage = inspectReviewPass(pass, repairQueue);
  const queueTargetId = passage.currentId;
  const queueTargetAtom = queueTargetId ? corpus.atoms[queueTargetId] : null;
  const queueOptions = useMemo(() => queueTargetId ? buildRepairChoices(corpus, progress, queueTargetId, eligible) : [], [queueTargetId, corpus, progress, eligible]);

  const targetId = lockedCard?.id ?? queueTargetId;
  const targetAtom = lockedCard?.atom ?? queueTargetAtom;
  const options = lockedCard?.options ?? queueOptions;

  if (!targetId || !targetAtom) {
    if (pass.rated.length > 0 || repairQueue.length > 0) {
      return (
        <div className="bk-empty-card" data-testid="error-repair-complete">
          <CheckCircle2 size={20} />
          <h3>Đã xong lượt chữa lỗi</h3>
          <p>Đã chữa {pass.rated.length} từ. Lịch sử nhầm lẫn và XP vẫn được giữ nguyên.</p>
          {repairQueue.length > 0 && <button type="button" className="bk-mini-btn" data-testid="btn-repair-repeat"
            onClick={() => setPass(startReviewPass(repairQueue))}>Bắt đầu lượt mới</button>}
        </div>
      );
    }
    return (
      <div className="bk-empty-card" data-testid="error-repair-empty">
        <CheckCircle2 size={20} />
        <h3>Chưa có từ cần chữa</h3>
        <p>Chỉ chữa lỗi từ đã học và có đủ lựa chọn đã xác thực. Nếu chưa đủ, hãy học hoặc ôn lại bài tương ứng.</p>
      </div>
    );
  }

  return (
    <div className="bk-repair-card" data-testid="error-repair-room">
      <div className="bk-section-kicker">
        TRANG CHỮA LỖI ({repairQueue.length} từ)
      </div>
      <div className="bk-repair-prompt">
        <strong lang={meta.bcp47}>{targetId}</strong>
        <button
          type="button"
          className="bk-mini-btn"
          disabled={isAtomAudioPending(targetAtom)}
          onClick={() =>
            playHanziAudio(targetId, targetAtom.a, corpus.audioBaseUrl, audioRate, `repair:${targetId}`, meta.bcp47)
          }
        >
          <Volume2 size={13} /> Nghe lại
        </button>
      </div>
      <div className="bk-quiz-opts">
        {options.map((opt) => {
          const isSolved = Boolean(feedback?.ok);
          const optCls = isSolved
            ? opt.correct
              ? 'is-correct'
              : 'is-dim'
            : feedback && !feedback.ok && feedback.pickedVal === opt.value
              ? 'is-wrong'
              : '';
          return (
            <button
              key={opt.value}
              type="button"
              disabled={isSolved}
              className={`bk-quiz-opt ${optCls}`}
              data-testid={`repair-opt-${opt.value}`}
              onClick={() => {
                if (feedback?.ok) return;
                if (opt.correct) {
                  if(!onRepairAnswer(targetId, opt.value))return;
                  playBookChime('lock');
                  setLockedCard({ id: targetId, atom: targetAtom, options });
                  setFeedback({
                    ok: true,
                    pickedVal: opt.value,
                    text: `Chính xác!「${targetId}」(${targetAtom.p}) = "${targetAtom.v}". Đã luyện lại nghĩa. Không cấp thêm XP hay xác thực mới.`,
                  });
                  setPass(old => rateReviewPass(old, repairQueue, targetId, false));
                } else {
                  playBookChime('incorrect');
                  onRecordConfusion(targetId, opt.value);
                  const wAtom = corpus.atoms[opt.value];
                  setFeedback({
                    ok: false,
                    pickedVal: opt.value,
                    text: `Chưa đúng — "${opt.label}" là nghĩa của「${opt.value}」(${wAtom?.p ?? ''}). Hãy nghe lại và thử chọn đáp án khác nhé!`,
                  });
                }
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      {feedback && (
        <div className={`bk-repair-fb ${feedback.ok ? 'is-ok' : 'is-err'}`} role="status" aria-live="polite">
          <span>{feedback.text}</span>
          {feedback.ok && (
            <button
              type="button"
              className="bk-mini-btn is-accent"
              data-testid="btn-repair-next"
              onClick={() => {
                setLockedCard(null);
                setFeedback(null);
              }}
            >
              {passage.complete ? 'Kết thúc lượt chữa lỗi' : 'Từ tiếp theo'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface FamilyAndBadgesSectionProps {
  section?: 'identity' | 'data' | 'all';
  corpus: CompiledCorpus;
  activeProfileId: string;
  familyProfiles: FamilyProfileSlot[];
  progress: ProgressSnapshot;
  onSwitchProfile: (slot: FamilyProfileSlot) => void;
  onAddProfile: (label: string, ageGroup: AgeGroup) => void;
  onRemoveProfile?: (slotId: string) => void;
  onImportBackup: (file: File) => void;
}

export function FamilyAndBadgesSection({
  section = 'all',
  corpus,
  activeProfileId,
  familyProfiles,
  progress,
  onSwitchProfile,
  onAddProfile,
  onRemoveProfile,
  onImportBackup,
}: FamilyAndBadgesSectionProps) {
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState<AgeGroup>('kid');
  const [familyError, setFamilyError] = useState('');
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);
  const [showLegal, setShowLegal] = useState(false);
  const famInputRef = useRef<HTMLInputElement | null>(null);

  const summaryByLang = useMemo(() => getSavedProgressSummaryByLang(), [progress, activeProfileId]);
  const startedBooksCount = useMemo(
    () => ALL_LANG_IDS.filter((id) => (summaryByLang[id]?.lessons ?? 0) > 0).length,
    [summaryByLang],
  );
  const badges = useMemo(() => computeHonestBadges(progress, startedBooksCount, corpus), [progress, startedBooksCount,corpus]);

  return (
    <>
      {section !== 'data' && <>
      {/* HONEST EARNED BADGES */}
      <div className="bk-setting-group" data-testid="honest-badges-section">
        <div className="bk-section-kicker">
          <Award size={12} /> DẤU MỐC HỌC TẬP
        </div>
        <p className="bk-setting-note">Mốc xác thực tính theo sách hiện tại. Mốc hoạt động ghi nhận lịch sử học; tiến độ cũ vẫn được giữ nguyên.</p>
        <div className="bk-badge-grid">
          {badges.map((b) => (
            <div key={b.id} className={`bk-badge-pill ${b.earned ? 'is-earned' : ''}`} title={b.descVi} data-testid={`study-badge-${b.id}`} data-badge-kind={b.kind}>
              <strong>{b.titleVi}</strong>
              <small>{b.earned ? (b.kind==='verified'?'Đã xác thực':'Đã ghi nhận') : b.progressLabel}</small>
            </div>
          ))}
        </div>
      </div>

      {/* MULTI-PROFILE FAMILY & PARENT OVERVIEW */}
      <div className="bk-setting-group" data-testid="family-profiles-section">
        <div className="bk-section-kicker">
          <Users size={12} /> HỒ SƠ GIA ĐÌNH
        </div>
        <div className="bk-lang-inline">
          {familyProfiles.map((slot) => (
            <div key={slot.id} className="bk-family-chip-wrap">
              <button
                type="button"
                data-testid={`family-slot-${slot.id}`}
                aria-pressed={activeProfileId === slot.id}
                className={`bk-paper-chip ${activeProfileId === slot.id ? 'is-active' : ''}`}
                onClick={() => onSwitchProfile(slot)}
              >
                {slot.label} ({AGE_GROUPS.find((a) => a.id === slot.ageGroup)?.labelVi})
              </button>
              {slot.id !== 'default' && onRemoveProfile && (
                pendingRemoveId === slot.id ? (
                  <span className="bk-family-confirm-group" role="group" aria-label={`Xác nhận xóa hồ sơ ${slot.label}`}>
                    <button
                      type="button"
                      className="bk-mini-btn is-danger"
                      data-testid={`btn-confirm-remove-family-${slot.id}`}
                      onClick={() => {
                        setPendingRemoveId(null);
                        onRemoveProfile(slot.id);
                      }}
                    >
                      Xóa?
                    </button>
                    <button
                      type="button"
                      className="bk-mini-btn"
                      data-testid={`btn-cancel-remove-family-${slot.id}`}
                      onClick={() => setPendingRemoveId(null)}
                    >
                      Hủy
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="bk-family-remove-btn"
                    data-testid={`btn-remove-family-${slot.id}`}
                    aria-label={`Xóa hồ sơ ${slot.label}`}
                    title={`Xóa hồ sơ ${slot.label}`}
                    onClick={() => setPendingRemoveId(slot.id)}
                  >
                    <X size={13} />
                  </button>
                )
              )}
            </div>
          ))}
        </div>

        <div className="bk-family-add-row">
          <input
            ref={famInputRef}
            id="family-new-name"
            name="familyNewName"
            type="text"
            className="bk-atlas-input"
            aria-label="Tên hồ sơ gia đình mới"
            aria-invalid={Boolean(familyError)}
            aria-describedby={familyError ? 'family-form-error' : undefined}
            data-testid="input-family-name"
            value={newName}
            placeholder="Tên thành viên mới..."
            onChange={(e) => {
              setNewName(e.target.value);
              if (familyError) setFamilyError('');
            }}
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
              const clean = newName.trim();
              if (familyProfiles.length >= 6) {
                setFamilyError('Đã đạt tối đa 6 hồ sơ gia đình. Xóa bớt hồ sơ cũ trước khi thêm mới.');
                famInputRef.current?.focus();
                return;
              }
              if (clean.length < 2) {
                setFamilyError('Nhập tên thành viên ít nhất 2 ký tự.');
                famInputRef.current?.focus();
                return;
              }
              if (familyProfiles.some((s) => s.label.trim().toLowerCase() === clean.toLowerCase())) {
                setFamilyError('Tên hồ sơ này đã tồn tại — chọn tên khác để dễ phân biệt.');
                famInputRef.current?.focus();
                return;
              }
              setFamilyError('');
              onAddProfile(clean, newAge);
              setNewName('');
            }}
          >
            <UserPlus size={13} /> Thêm
          </button>
        </div>
        {familyError && (
          <div id="family-form-error" className="bk-ex-error" role="alert" data-testid="family-error">
            {familyError}
          </div>
        )}

        <div className="bk-parent-summary">
          {ALL_LANG_IDS.filter((id) => (summaryByLang[id]?.lessons ?? 0) > 0).length === 0 ? (
            <small>Chưa có bài hoàn thành ở hồ sơ này.</small>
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

      </>}
      {section !== 'identity' && (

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
              className="bk-sr-file-input"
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
            aria-expanded={showLegal}
            onClick={() => setShowLegal((v) => !v)}
          >
            <FileText size={13} /> {showLegal ? 'Ẩn điều khoản' : 'Điều khoản & Riêng tư trẻ em'}
          </button>
        </div>

        {showLegal && (
          <div className="bk-legal-box" data-testid="legal-privacy-box">
            <p>
              <strong>1. Minh bạch truy cập:</strong> Cả {ALL_LANG_IDS.length} quyển sách ({ALL_LANG_IDS.reduce((total,lang)=>total+CORPUS_RELEASE_COUNTS[lang],0).toLocaleString('vi-VN')} mục từ), Sổ Ôn Chữ, Bảng chữ & âm và Đề thi thử đều mở sẵn, không quảng cáo, không khóa trả phí ẩn.
            </p>
            <p>
              <strong>2. Quyền riêng tư & An toàn trẻ em:</strong> Ứng dụng không yêu cầu vị trí, danh bạ hay camera. Chỉ dùng Micro khi bạn chủ động chọn. Chế độ “Ghi âm & nghe lại” giữ bản ghi trong bộ nhớ trình duyệt và xóa khi rời bài; ứng dụng không tải bản ghi này lên máy chủ. Chế độ nhận dạng chữ bằng giọng nói của trình duyệt có thể gửi âm thanh tới dịch vụ nhận dạng của nhà cung cấp trình duyệt; hãy đọc chính sách của họ, hoặc chọn ghi âm cục bộ/tự đọc nếu không muốn dùng dịch vụ đó. Nhận dạng chữ không phải chấm phát âm, âm vị hoặc thanh điệu. Người học nhỏ tuổi nên dùng Micro với sự hướng dẫn của phụ huynh.
            </p>
            <p>
              <strong>3. Quyền kiểm soát dữ liệu:</strong> Bạn có thể xuất bản sao lưu, khôi phục hoặc xóa sạch toàn bộ hồ sơ bất kỳ lúc nào ngay tại đây.
            </p>
          </div>
        )}
      </div>
      )}
    </>
  );
}
