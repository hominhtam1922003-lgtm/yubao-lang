import { useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Compass, Lock } from 'lucide-react';
import { FOREST_LANGUAGES, getCorpusMeta, type CompiledCorpus, type CompiledLesson, type LangId, type LessonVisualStatus } from '../core/types';
import { type ProgressSnapshot } from '../core/worldStore';
import { studyGate, verifiedStudyAtoms } from '../core/lessonIntegrity';
import {
  classifyPlacementResponse, planPlacement, placementRingBand, PLACEMENT_GOALS,
  type PlacementGoal, type PlacementProbe,
} from '../core/placementPlan';
import { getStorageOwnerRevision } from '../core/storageOwner';
import { isPlacementOwnerCurrent, readPlacementGoal, writePlacementGoal } from '../core/placementGoalStore';

const GOAL_COPY: Record<PlacementGoal, { label: string; detail: string }> = {
  beginner: { label: 'Cơ bản', detail: 'Làm quen các nền tảng đầu sách.' },
  intermediate: { label: 'Trung cấp', detail: 'Hướng tới các bài ở nhóm giữa.' },
  advanced: { label: 'Nâng cao', detail: 'Tìm những bài cấp cao có thể học ngay.' },
};
type ResponseKind = ReturnType<typeof classifyPlacementResponse>;
interface PlacementPanelProps {
  corpus: CompiledCorpus;
  progress: ProgressSnapshot;
  profileId: string;
  lang: LangId;
  statuses: ReadonlyMap<string, LessonVisualStatus>;
  onOpenLesson: (lesson: CompiledLesson) => void;
  onBack: () => void;
}
interface DiagnosticSession {
  probes: PlacementProbe[];
  responses: ResponseKind[];
}

export function PlacementPanel({ corpus, progress, profileId, lang, statuses, onOpenLesson, onBack }: PlacementPanelProps) {
  const ownerRevision = useRef(getStorageOwnerRevision()).current;
  const ownerCurrent = () => isPlacementOwnerCurrent(profileId, ownerRevision) && getCorpusMeta(corpus).lang === lang;
  const [goal, setGoal] = useState<PlacementGoal>(() => readPlacementGoal(profileId, lang, ownerRevision));
  const [saved, setSaved] = useState<boolean | null>(null);
  const [notice, setNotice] = useState('');
  const [diagnostic, setDiagnostic] = useState<DiagnosticSession | null>(null);
  const [response, setResponse] = useState('');
  const composing = useRef(false);
  const meta = getCorpusMeta(corpus);
  const learned = useMemo(() => verifiedStudyAtoms(corpus, progress), [corpus, progress]);
  const plan = useMemo(() => planPlacement(corpus, progress, goal, 8, statuses), [corpus, progress, goal, statuses]);
  const ringLabels = (value: PlacementGoal) => placementRingBand(corpus, value)
    .map(r => meta.ringNames[r - 1] ?? `Vòng ${r}`).join(' · ');
  const eligible = (lesson: CompiledLesson) => ownerCurrent() && !studyGate(corpus, lesson, learned, statuses);
  const lessonLabel = (lesson: CompiledLesson) =>
    `${meta.ringNames[lesson.r - 1] ?? `Vòng ${lesson.r}`} · ${meta.tierLabels[lesson.t - 1]} · Bài #${lesson.tu}`;
  const open = (lesson: CompiledLesson) => {
    if (!eligible(lesson)) {
      setNotice('Điều kiện bài học hoặc hồ sơ đã thay đổi. Hãy chọn lại bài phù hợp.');
      return;
    }
    onOpenLesson(lesson);
  };
  const select = (next: PlacementGoal) => {
    if (!ownerCurrent()) return;
    setGoal(next);
    setSaved(writePlacementGoal(profileId, lang, ownerRevision, next));
    setDiagnostic(null);
    setResponse('');
    setNotice('');
  };
  const startDiagnostic = () => {
    if (!ownerCurrent() || !plan.probes.length) return;
    setDiagnostic({ probes: [...plan.probes], responses: [] });
    setResponse('');
  };
  const current = diagnostic?.probes[diagnostic.responses.length];
  const currentStillEligible = !!current && plan.probes.some(p => p.id === current.id && p.target === current.target);
  const finished = !!diagnostic && diagnostic.responses.length === diagnostic.probes.length;
  const counts = diagnostic?.responses.reduce((acc, value) => {
    acc[value]++;
    return acc;
  }, { 'exact-match': 0, 'different-response': 0, skipped: 0 });
  const record = (value: string) => {
    if (!ownerCurrent() || !diagnostic || !current || !currentStillEligible) return;
    const kind = classifyPlacementResponse(current, value);
    setDiagnostic(previous => previous === diagnostic ? { ...previous, responses: [...previous.responses, kind] } : previous);
    setResponse('');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!composing.current && response.trim()) record(response);
  };
  const last = diagnostic?.responses.at(-1);

  return (
    <div className="bk-panel bk-placement-panel" data-testid="panel-placement">
      <div className="bk-page-head">
        <span className="bk-running-head">LỘ TRÌNH CÁ NHÂN · {FOREST_LANGUAGES.find(spec => spec.id === lang)?.nameVi.toUpperCase() ?? 'MỘC THƯ'}</span>
        <button type="button" className="bk-mini-btn" onClick={onBack}><ArrowLeft size={15} /> Mục lục</button>
      </div>
      <div className="bk-placement-intro">
        <span className="bk-placement-kicker"><Compass size={15} /> HỌC THEO NỀN TẢNG CỦA BẠN</span>
        <h2>Chọn mục tiêu học</h2>
        <p>Đây là mục tiêu học trong Tủ Sách, không phải kết quả kiểm tra cấp độ hay chứng nhận bên ngoài. Bạn có thể chọn nhóm cao hơn; chỉ các bài đã đủ điều kiện nền tảng mới mở được. Tiến độ và lịch ôn hiện tại không bị thay đổi.</p>
      </div>
      <div className="bk-placement-goals" role="group" aria-label="Mục tiêu học">
        {PLACEMENT_GOALS.map(value => (
          <button type="button" key={value} aria-pressed={goal === value} data-testid={`placement-goal-${value}`}
            className={`bk-placement-goal ${goal === value ? 'is-selected' : ''}`} onClick={() => select(value)}>
            <strong>{GOAL_COPY[value].label}</strong>
            <span>{ringLabels(value) || 'Nhóm cấp của sách'}</span>
            <small>{GOAL_COPY[value].detail}</small>
          </button>
        ))}
      </div>
      <small className="bk-placement-storage" role="status">
        {saved === false ? 'Chưa lưu được mục tiêu trên thiết bị; lựa chọn hiện chỉ áp dụng trong phiên này.' : saved ? 'Đã lưu mục tiêu riêng theo hồ sơ và cuốn sách trên thiết bị này.' : 'Mục tiêu được quản lý riêng theo hồ sơ và sách trên thiết bị, không phải điểm tiến độ.'}
      </small>

      <div className="bk-placement-stat-grid" aria-live="polite" aria-atomic="true">
        <div><strong data-testid="placement-available">{plan.available.toLocaleString('vi-VN')}</strong><span>Bài chưa hoàn thành có thể mở</span></div>
        <div><strong data-testid="placement-blocked">{plan.blocked.toLocaleString('vi-VN')}</strong><span>Bài chưa mở được</span></div>
      </div>
      {plan.blocked > 0 && <p className="bk-placement-hint" data-testid="placement-gap-summary">
        <Lock size={15} /> <span>{plan.prerequisiteBlocked > 0 && <>{plan.prerequisiteBlocked.toLocaleString('vi-VN')} bài cần nền tảng. </>}
          {plan.reviewBlocked > 0 && <>{plan.reviewBlocked.toLocaleString('vi-VN')} bài cần kiểm định nội dung. </>}
          {plan.otherBlocked > 0 && <>{plan.otherBlocked.toLocaleString('vi-VN')} bài chưa đáp ứng điều kiện hiện tại. </>}
          Không bỏ qua hoặc tự xác thực các bài này.</span>
      </p>}
      {notice && <p className="bk-placement-hint" role="status">{notice}</p>}

      {plan.choices.length > 0 ? (
        <section className="bk-placement-card" aria-label="Bài học phù hợp">
          <h3><BookOpen size={17} /> Bài gợi ý trong Tủ Sách</h3>
          <p>Chọn một bài thật trong nhóm đã chọn; bài sẽ đi theo đầy đủ các bước học và xác thực thông thường.</p>
          <div className="bk-placement-choices">
            {plan.choices.map((lesson, index) => (
              <button type="button" className={`bk-paper-btn bk-placement-lesson ${index === 0 ? 'is-recommended' : ''}`}
                key={lesson.id} data-testid={`placement-open-${index}`} disabled={!eligible(lesson)} onClick={() => open(lesson)}>
                <span><strong>{lessonLabel(lesson)}</strong><small>{lesson.w.length} mục · học theo quy trình đầy đủ</small></span>
                <ArrowRight size={17} />
              </button>
            ))}
          </div>
        </section>
      ) : (
        <p className="bk-placement-hint" role="status">{plan.blocked > 0
          ? 'Chưa có bài nào trong nhóm này đủ điều kiện mở ngay. Bạn không cần bắt đầu lại toàn bộ sách; hãy xác thực nền tảng cụ thể nếu có.'
          : 'Không có bài chưa hoàn thành trong nhóm đang chọn. Bạn có thể chọn mục tiêu khác hoặc trở về Mục lục.'}</p>
      )}
      {plan.foundation && !plan.choices.some(l => l.id === plan.foundation?.id) && (
        <section className="bk-placement-card is-foundation" aria-label="Nền tảng liên quan">
          <h3><Lock size={16} /> Nền tảng liên quan</h3>
          <p>Đây là một bài nền tảng thực sự liên quan đến bài đang chờ. Học bài này không tự mở tất cả bài còn khóa.</p>
          <button type="button" className="bk-paper-btn bk-placement-lesson" data-testid="placement-open-foundation"
            disabled={!eligible(plan.foundation)} onClick={() => open(plan.foundation!)}>
            <span><strong>{lessonLabel(plan.foundation)}</strong><small>Học và xác thực nền tảng theo quy trình đầy đủ</small></span>
            <ArrowRight size={16} />
          </button>
        </section>
      )}

      <section className="bk-placement-card" aria-label="Bài thử tham khảo">
        <h3>Kiểm tra nhanh cách viết · tùy chọn</h3>
        <p>Gõ cách viết bạn biết theo nghĩa tiếng Việt. Bài thử này chỉ đo mức khớp cách viết với kho từ; một cách nói khác có thể vẫn đúng. Không có điểm, XP, xác nhận trình độ hay thay đổi tiến độ.</p>
        {!diagnostic && (
          <button type="button" className="bk-paper-btn" data-testid="placement-diagnostic-start" disabled={!plan.probes.length} onClick={startDiagnostic}>
            Bắt đầu thử {plan.probes.length || ''} mục
          </button>
        )}
        {!diagnostic && !plan.probes.length && <p className="bk-placement-hint">Chưa có mẫu phù hợp đã xác minh trong nhóm này.</p>}
        {diagnostic && !finished && currentStillEligible && current && (
          <form className="bk-placement-diagnostic" data-testid="placement-diagnostic-form" onSubmit={submit}>
            <span className="bk-placement-kicker">MỤC {diagnostic.responses.length + 1} / {diagnostic.probes.length}</span>
            <p id="placement-prompt" className="bk-placement-prompt" data-testid="placement-prompt">{current.prompt}</p>
            <label htmlFor="placement-response">Cách viết của bạn</label>
            <input id="placement-response" data-testid="placement-response" aria-describedby="placement-prompt" lang={meta.bcp47} value={response}
              autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={256}
              onCompositionStart={() => { composing.current = true; }}
              onCompositionEnd={() => { composing.current = false; }}
              onKeyDown={event => { if (event.nativeEvent.isComposing || composing.current) event.stopPropagation(); }}
              onChange={event => setResponse(event.target.value)} />
            <div className="bk-placement-diagnostic-actions">
              <button type="submit" className="bk-primary-cta" data-testid="placement-diagnostic-submit" disabled={!response.trim()}>Ghi nhận</button>
              <button type="button" className="bk-paper-btn" data-testid="placement-diagnostic-skip" onClick={() => record('')}>Bỏ qua</button>
              <button type="button" className="bk-mini-btn" onClick={() => { setDiagnostic(null); setResponse(''); }}>Dừng bài thử</button>
            </div>
            {last && <p className="bk-placement-hint" aria-live="polite">
              {last === 'exact-match' ? 'Cách viết trước khớp với kho.' : last === 'different-response' ? 'Cách viết trước khác dạng ghi trong kho; chưa kết luận đúng hay sai.' : 'Đã bỏ qua mục trước.'}
            </p>}
          </form>
        )}
        {diagnostic && !finished && !currentStillEligible && (
          <p className="bk-placement-hint" role="status">Các điều kiện học đã thay đổi. Hãy <button type="button" className="bk-mini-btn" onClick={startDiagnostic}>bắt đầu lại bài thử</button>.</p>
        )}
        {finished && counts && (
          <div className="bk-placement-result" data-testid="placement-diagnostic-result" role="status">
            <strong>Đã hoàn thành bài thử tham khảo</strong>
            <span>Khớp cách viết: {counts['exact-match']} · Khác dạng: {counts['different-response']} · Bỏ qua: {counts.skipped}</span>
            <p>Không quy đổi thành cấp độ, điểm hay XP. Bạn vẫn quyết định mục tiêu học và mở bài đủ điều kiện ở trên.</p>
            <button type="button" className="bk-paper-btn" onClick={startDiagnostic}>Thử lại</button>
          </div>
        )}
      </section>
      <div className="bk-page-foot"><span>Lộ trình cá nhân</span><span>Trang mục lục</span></div>
    </div>
  );
}
