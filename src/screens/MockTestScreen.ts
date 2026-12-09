/**
 * Phòng Thi Thử Chứng Chỉ Tính Giờ (`MockTestScreen.ts`) — HSK 1–4 · CEFR A1–B2 · JLPT N5–N3:
 * - 16 câu chuẩn cấu trúc 4 phần: Nghe hiểu · Từ vựng · Ngữ pháp · Đọc hiểu (đồng hồ đếm ngược 8 phút).
 * - Chấm điểm độc lập 4 kỹ năng, cấp Chứng nhận Yubao Score (0–120) và cập nhật điểm thi cao nhất!
 */
import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderFocusShell } from '../components/AppShell';
import { audioService } from '../services/audioPlayer';
import {
  loadStageLessons,
  loadStageWords,
  renderContentLoadErrorBanner,
  withContentFallback,
  type ContentLoadFailure,
} from '../services/contentLoader';
import type { ActiveLanguage } from '../services/db';
import type { LessonItem, WordItem } from '../types/curriculum';
import {
  loadLangCourse,
  loadLangStageWords,
  mergeUnitWords,
  pickSmartLangDistractors,
} from '../services/langCourseEngine';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import {
  clearSessionDraft,
  loadValidSessionDraft,
  renderSessionDraftBannerHtml,
  saveSessionDraft,
  type MockTestSessionDraft,
} from '../services/sessionDraft';
import { ensureProgress, ensureSettings, recordStudyActivity } from '../services/srsEngine';
import { getYubaoScore, saveMockBestScore } from '../services/yubaoScore';
import { escapeHtml } from '../utils/html';
import { shuffleWithSeed } from '../utils/shuffle';

interface MockQ {
  id: string;
  section: 'Nghe hiểu' | 'Từ vựng' | 'Ngữ pháp' | 'Đọc hiểu';
  promptVi: string;
  stimulus?: string;
  subStimulus?: string;
  speakText?: string;
  audioPath?: string;
  options: { label: string; value: string }[];
  answer: string;
  explainVi: string;
}

async function buildMockExamQuestions(
  lang: ActiveLanguage,
  targetStage: 1 | 2 | 3 | 4,
  errorBucket?: ContentLoadFailure[],
): Promise<MockQ[]> {
  const seed = Date.now() % 9999 + targetStage * 131;

  if (lang === 'zh') {
    const [words, lessons] = await Promise.all([
      withContentFallback('MockTestScreen', `stage-${targetStage}/words.json`, loadStageWords(targetStage), [] as WordItem[], errorBucket),
      withContentFallback('MockTestScreen', `stage-${targetStage}/lessons.json`, loadStageLessons(targetStage), [] as LessonItem[], errorBucket),
    ]);
    const validStagePatterns = shuffleWithSeed(
      lessons
        .flatMap((l) => l.patterns ?? [])
        .filter((p) => {
          const cs = p.slots?.choices ?? [];
          const ans = p.slots?.answerHanzi?.trim() ?? '';
          return cs.length >= 2 && new Set(cs.map((c) => c.hanzi.trim())).has(ans);
        }),
      seed + 59,
    );
    const picked = shuffleWithSeed(words, seed).slice(0, 16);
    const out: MockQ[] = [];
    picked.forEach((w, idx) => {
      const section: MockQ['section'] =
        idx < 4 ? 'Nghe hiểu' : idx < 8 ? 'Từ vựng' : idx < 12 ? 'Ngữ pháp' : 'Đọc hiểu';
      const pickUniqueDist = (keyFn: (x: typeof w) => string, salt: number) => {
        const seen = new Set<string>([keyFn(w)]);
        const res: (typeof w)[] = [];
        for (const cand of shuffleWithSeed(words, seed + idx * 17 + salt)) {
          if (cand.id === w.id) continue;
          const k = keyFn(cand);
          if (!k || seen.has(k)) continue;
          seen.add(k);
          res.push(cand);
          if (res.length >= 3) break;
        }
        return res;
      };
      if (section === 'Nghe hiểu') {
        const dist = pickUniqueDist((x) => x.meaningVi.trim().toLowerCase(), 1);
        out.push({
          id: `mock-zh-${idx}`,
          section,
          promptVi: 'Nghe phát âm tiếng Trung và chọn nghĩa tiếng Việt đúng:',
          audioPath: w.audio,
          speakText: w.hanzi,
          options: shuffleWithSeed([w, ...dist], seed + idx * 7).map((o) => ({ label: o.meaningVi, value: o.id })),
          answer: w.id,
          explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
        });
      } else if (section === 'Từ vựng') {
        const dist = pickUniqueDist((x) => x.hanzi.trim(), 2);
        out.push({
          id: `mock-zh-${idx}`,
          section,
          promptVi: 'Chọn chữ Hán đúng với nghĩa tiếng Việt sau:',
          stimulus: w.meaningVi,
          options: shuffleWithSeed([w, ...dist], seed + idx * 11).map((o) => ({ label: o.hanzi, value: o.id })),
          answer: w.id,
          explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
        });
      } else if (section === 'Ngữ pháp') {
        const pat = validStagePatterns[idx - 8];
        if (pat) {
          const uniqChoices: typeof pat.slots.choices = [];
          const seenC = new Set<string>();
          for (const c of pat.slots.choices) {
            if (seenC.has(c.hanzi.trim())) continue;
            seenC.add(c.hanzi.trim());
            uniqChoices.push(c);
          }
          out.push({
            id: `mock-zh-${idx}`,
            section,
            promptVi: pat.slots.promptVi || 'Chọn mảnh ngữ pháp đúng để hoàn thành câu:',
            stimulus: pat.frame.replace(/_{2,}/g, '＿＿'),
            subStimulus: targetStage <= 2 ? pat.pinyin : pat.meaningVi,
            options: shuffleWithSeed(uniqChoices, seed + idx * 13).map((c) => ({
              label: targetStage <= 2 ? `${c.hanzi} (${c.pinyin})` : c.hanzi,
              value: c.hanzi,
            })),
            answer: pat.slots.answerHanzi,
            explainVi: `${pat.exampleHanzi} (${pat.examplePinyin}) — ${pat.exampleVi}`,
          });
        } else {
          // Dự phòng khi stage ít pattern: kiểm tra nhận diện Pinyin chuẩn (loại từ đồng âm)
          const dist = pickUniqueDist((x) => x.pinyin.trim().toLowerCase(), 3);
          out.push({
            id: `mock-zh-${idx}`,
            section,
            promptVi: 'Chọn cách đọc Pinyin chuẩn của từ sau:',
            stimulus: w.hanzi,
            options: shuffleWithSeed([w, ...dist], seed + idx * 13).map((o) => ({ label: o.pinyin, value: o.id })),
            answer: w.id,
            explainVi: `${w.hanzi} đọc là ${w.pinyin} (${w.meaningVi}).`,
          });
        }
      } else {
        const ex0 = w.examples?.[0];
        const dist = pickUniqueDist((x) => (x.examples?.[0]?.vi || x.meaningVi).trim().toLowerCase(), 4);
        out.push({
          id: `mock-zh-${idx}`,
          section,
          promptVi: 'Đọc câu mẫu và chọn nghĩa đúng nhất:',
          stimulus: ex0?.hanzi || w.hanzi,
          // HSK 3-4 ẩn Pinyin đúng chuẩn thi thật
          subStimulus: targetStage <= 2 ? (ex0?.pinyin || w.pinyin) : undefined,
          options: shuffleWithSeed([w, ...dist], seed + idx * 19).map((o) => ({
            label: o.examples?.[0]?.vi || o.meaningVi,
            value: o.id,
          })),
          answer: w.id,
          explainVi: `${ex0?.hanzi || w.hanzi} → ${ex0?.vi || w.meaningVi}`,
        });
      }
    });
    return out;
  }

  // English or Japanese
  const [course, extra] = await Promise.all([loadLangCourse(lang), loadLangStageWords(lang, targetStage)]);
  const stageUnits = course.units.filter((u) => u.stage === targetStage);
  const allWords = stageUnits.flatMap((u) => mergeUnitWords(u, extra));
  const picked = shuffleWithSeed(allWords, seed).slice(0, 12);
  const out: MockQ[] = [];

  // 4 câu Nghe hiểu
  picked.slice(0, 4).forEach((w, i) => {
    const dist = pickSmartLangDistractors(w, allWords.filter((x) => x.unitId === w.unitId), allWords, 3, seed + i * 19);
    out.push({
      id: `mock-${lang}-l-${i}`,
      section: 'Nghe hiểu',
      promptVi: 'Nghe âm thanh mẫu và chọn nghĩa tiếng Việt chính xác:',
      speakText: w.text,
      options: shuffleWithSeed([w, ...dist], seed + i * 7).map((o) => ({ label: o.meaningVi, value: o.id })),
      answer: w.id,
      explainVi: `${w.text} (${w.phonetic}) = ${w.meaningVi}`,
    });
  });

  // 4 câu Từ vựng
  picked.slice(4, 8).forEach((w, i) => {
    const dist = pickSmartLangDistractors(w, allWords.filter((x) => x.unitId === w.unitId), allWords, 3, seed + i * 23);
    out.push({
      id: `mock-${lang}-v-${i}`,
      section: 'Từ vựng',
      promptVi: 'Chọn từ đúng với nghĩa tiếng Việt sau:',
      stimulus: w.meaningVi,
      options: shuffleWithSeed([w, ...dist], seed + i * 13).map((o) => ({ label: o.text, value: o.id })),
      answer: w.id,
      explainVi: `${w.text} (${w.phonetic}) = ${w.meaningVi}`,
    });
  });

  // 4 câu Ngữ pháp (lấy từ patterns thực của stage)
  stageUnits.forEach((u, i) => {
    const pat = u.patterns[0];
    if (!pat) return;
    out.push({
      id: `mock-${lang}-g-${i}`,
      section: 'Ngữ pháp',
      promptVi: pat.promptVi,
      stimulus: pat.frame.replace(/_{2,}/g, '＿＿'),
      subStimulus: pat.exampleVi,
      options: shuffleWithSeed(pat.choices, seed + i * 29).map((c) => ({ label: c.text, value: c.text })),
      answer: pat.answer,
      explainVi: `${pat.exampleTarget} — ${pat.exampleVi}`,
    });
  });

  // 4 câu Đọc hiểu (ưu tiên câu mẫu tự nhiên thật, tránh câu khung mẫu)
  const naturalExWords = allWords.filter(
    (w) => w.example?.target && !/Understanding "|You will often hear "|feels very /.test(w.example.target),
  );
  const readingPool = naturalExWords.length >= 4 ? naturalExWords : allWords;
  shuffleWithSeed(readingPool, seed + 47).slice(0, 4).forEach((w, i) => {
    const seenVi = new Set<string>([w.example.vi.trim().toLowerCase()]);
    const dist: typeof readingPool = [];
    for (const cand of shuffleWithSeed(readingPool, seed + i * 31)) {
      if (cand.id === w.id) continue;
      const vk = cand.example.vi.trim().toLowerCase();
      if (!vk || seenVi.has(vk)) continue;
      seenVi.add(vk);
      dist.push(cand);
      if (dist.length >= 3) break;
    }
    out.push({
      id: `mock-${lang}-r-${i}`,
      section: 'Đọc hiểu',
      promptVi: 'Đọc câu sau và chọn bản dịch sát nghĩa nhất:',
      stimulus: w.example.target,
      // JLPT N5-N4 chỉ hiện Furigana khi có Kanji; N3 ẩn Furigana chuẩn thi thật
      subStimulus: lang === 'ja' && targetStage <= 2 && /[\u4E00-\u9FFF]/.test(w.example.target) ? w.example.reading : undefined,
      speakText: w.example.target,
      options: shuffleWithSeed([w, ...dist], seed + i * 17).map((o) => ({ label: o.example.vi, value: o.id })),
      answer: w.id,
      explainVi: `${w.example.target} → "${w.example.vi}"`,
    });
  });

  return out;
}

export async function renderMockTestScreen(root: HTMLElement, forcedLang?: ActiveLanguage): Promise<() => void> {
  const [, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const lang: ActiveLanguage = forcedLang ?? settings.activeLang ?? 'zh';
  const backHref = lang === 'zh' ? '#/path' : `#/${lang}/path`;
  const accent = lang === 'zh' ? '#0F766E' : lang === 'en' ? '#2563EB' : '#BE123C';
  const examName = lang === 'zh' ? 'HSK 1–4' : lang === 'en' ? 'CEFR A1–B2' : 'JLPT N5–N3';

  const shell = renderFocusShell({ root, progressPct: 100, accentVar: accent, backHref, labelRight: 'Thi thử' });

  let phase: 'setup' | 'exam' | 'result' = 'setup';
  const initLv = settings.startingLevel ?? 1;
  let stage: 1 | 2 | 3 | 4 = initLv >= 5 ? 4 : initLv === 4 ? 3 : initLv === 3 ? 2 : 1;
  let questions: MockQ[] = [];
  let qIdx = 0;
  let answers = new Map<string, string>();
  let secLeft = 8 * 60;
  let timerId: number | null = null;
  let isNewBest = false;
  let examLoadErrors: ContentLoadFailure[] = [];

  const draftRouteKey = (st: 1 | 2 | 3 | 4 = stage) => `mock:${lang}:st${st}`;

  const persistMockDraft = () => {
    if (phase !== 'exam' || answers.size === 0 || secLeft <= 0 || questions.length === 0) return;
    saveSessionDraft({
      schemaVersion: 1,
      kind: 'mock-test',
      routeKey: draftRouteKey(stage),
      lang,
      stage,
      savedAtMs: 0,
      qIdx,
      secLeft,
      answers: Array.from(answers.entries()),
      questionSnapshot: questions,
    });
  };

  const stopTimer = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const startCountdownTimer = () => {
    stopTimer();
    timerId = window.setInterval(() => {
      secLeft -= 1;
      const m = Math.floor(secLeft / 60);
      const s = String(secLeft % 60).padStart(2, '0');
      shell.setProgress(Math.round(((qIdx + 1) / Math.max(1, questions.length)) * 100), `${m}:${s}`);
      if (secLeft <= 0) void finishExam();
    }, 1000);
  };

  const playStimulus = (q: MockQ) => {
    stopLangSpeech();
    if (q.audioPath) {
      void audioService.play(q.audioPath, 0.96).then((ok) => {
        if (!ok && q.speakText) {
          speakChineseTts(q.speakText, 0.92);
        }
      });
    } else if (q.speakText) {
      if (lang === 'en' || lang === 'ja') {
        speakLangText(lang, q.speakText, 0.95);
      } else {
        speakChineseTts(q.speakText, 0.92);
      }
    }
  };

  const finishExam = async () => {
    if (phase !== 'exam') return;
    stopTimer();
    clearSessionDraft(draftRouteKey(stage));
    phase = 'result';
    const correct = questions.filter((q) => answers.get(q.id) === q.answer).length;
    const pct = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    isNewBest = saveMockBestScore(lang, pct, stage);
    if (pct >= 70) {
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.65 } });
      audioService.playSfx('cheer');
    }
    // Nộp bài trắng (0 câu đúng) không nhận XP/Ngọc; giới hạn 2 lượt nhận thưởng/ngày (DT2-066 H59)
    const rewardXp = correct > 0 ? Math.max(15, correct * 5) : 0;
    await recordStudyActivity({
      xpEarned: rewardXp,
      gemsEarned: rewardXp > 0 ? undefined : 0,
      source: 'exam',
      activityKey: `exam:${lang}:st${stage}`,
    });
    if (correct > 0) {
      recordDailyQuestProgress({ lessons: 1, highAcc: pct >= 90 ? 1 : 0 });
    }
    render();
  };

  const startExam = async () => {
    examLoadErrors = [];
    questions = await buildMockExamQuestions(lang, stage, examLoadErrors);
    if (questions.length === 0 && examLoadErrors.length > 0) {
      render();
      return;
    }
    clearSessionDraft(draftRouteKey(stage));
    answers = new Map();
    qIdx = 0;
    secLeft = 8 * 60;
    phase = 'exam';
    render();
    startCountdownTimer();
    if (questions[0]?.section === 'Nghe hiểu') playStimulus(questions[0]);
  };

  const resumeExamFromDraft = (draft: MockTestSessionDraft) => {
    examLoadErrors = [];
    stage = draft.stage;
    questions = draft.questionSnapshot.map((q) => ({ ...q }));
    answers = new Map(draft.answers);
    qIdx = Math.max(0, Math.min(draft.qIdx, Math.max(0, questions.length - 1)));
    secLeft = Math.max(1, Math.round(draft.secLeft));
    phase = 'exam';
    render();
    startCountdownTimer();
  };

  const render = () => {
    if (phase === 'setup') {
      const scoreInfo = getYubaoScore(lang);
      const savedDraftRaw = loadValidSessionDraft(draftRouteKey(stage));
      const savedDraft = savedDraftRaw && savedDraftRaw.kind === 'mock-test' ? savedDraftRaw : null;
      const draftBannerHtml = savedDraft
        ? renderSessionDraftBannerHtml({
            summaryVi: `Phát hiện bài thi thử đang làm dở (câu ${Math.min(savedDraft.qIdx + 1, savedDraft.questionSnapshot.length)}/${savedDraft.questionSnapshot.length})`,
            detailVi: `Đã trả lời ${savedDraft.answers.length}/${savedDraft.questionSnapshot.length} câu · còn ${Math.floor(savedDraft.secLeft / 60)}:${String(savedDraft.secLeft % 60).padStart(2, '0')} (giữ nguyên đồng hồ còn lại).`,
          })
        : '';
      shell.setProgress(100, '8:00');
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:30px 26px;max-width:600px;margin:12px auto 0;text-align:center;">
          ${draftBannerHtml}
          ${renderContentLoadErrorBanner(examLoadErrors, 'Lỗi tải đề thi thử')}
          <div style="margin-bottom:10px;"><span class="yw-room-pill">Bài Kiểm Tra Tổng Hợp Nội Bộ · ${lang === 'zh' ? 'Tiếng Trung' : lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật'}</span></div>
          <h1 style="margin:0 0 8px;font-size:25px;color:var(--ac-ink);">Đề Kiểm Tra 4 Kỹ Năng Nội Bộ (8 phút)</h1>
          <p style="margin:0 0 12px;font-size:14.5px;color:var(--ac-muted);line-height:1.55;">
            16 câu tổng hợp: <strong>Nghe hiểu · Từ vựng · Ngữ pháp · Đọc hiểu</strong>. Đạt từ <strong>70%</strong> trở lên để xác nhận mốc kiểm chứng nội bộ (Đã học qua: <strong>${scoreInfo.coverage.coveragePct}%</strong> · Kiểm chứng cao nhất: <strong>${scoreInfo.verified.mockBestPct}%</strong>).
          </p>
          <div data-mt-disclaimer style="margin:0 0 16px;padding:10px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12.5px;color:var(--ac-ink-2);line-height:1.5;text-align:left;">
            Bài kiểm tra nội bộ đánh giá mức độ nắm bài trong chương trình Yubao Lang — <strong>không thay thế kỳ thi chứng chỉ quốc tế HSK / CEFR / JLPT</strong>.
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:20px;">
            ${([1, 2, 3, 4] as const)
              .map(
                (st) => `
              <button type="button" class="btn btn-sm ${stage === st ? 'btn-comm' : 'btn-soft'}" data-mt-st="${st}">
                Chặng ${st}
              </button>
            `,
              )
              .join('')}
          </div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-comm" data-mt-start style="padding:13px 28px;font-size:15.5px;">Bắt đầu làm đề →</button>
            <a href="${backHref}" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      shell.body.querySelectorAll<HTMLElement>('[data-mt-st]').forEach((b) => {
        b.addEventListener('click', () => {
          stage = (Number(b.dataset.mtSt) || 1) as 1 | 2 | 3 | 4;
          render();
        });
      });
      shell.body.querySelector('[data-draft-resume]')?.addEventListener('click', () => {
        if (savedDraft) resumeExamFromDraft(savedDraft);
      });
      shell.body.querySelector('[data-draft-restart]')?.addEventListener('click', () => {
        clearSessionDraft(draftRouteKey(stage));
        render();
      });
      shell.body.querySelector('[data-mt-start]')?.addEventListener('click', () => void startExam());
      return;
    }

    if (phase === 'result') {
      const correct = questions.filter((q) => answers.get(q.id) === q.answer).length;
      const pct = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
      const passed = pct >= 70;
      const scoreInfo = getYubaoScore(lang);
      const sections: MockQ['section'][] = ['Nghe hiểu', 'Từ vựng', 'Ngữ pháp', 'Đọc hiểu'];

      shell.setProgress(100, `${pct}%`);
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:30px 26px;max-width:620px;margin:12px auto 0;text-align:center;">
          <div style="margin-bottom:10px;"><span class="yw-room-pill ${passed ? '' : 'is-legendary'}">${passed ? 'ĐẠT MỐC KIỂM TRA NỘI BỘ' : 'CẦN ÔN THÊM'} ${isNewBest ? '· KỶ LỤC MỚI' : ''}</span></div>
          <h1 style="margin:0 0 6px;font-size:26px;color:var(--ac-ink);">Kết quả: ${correct}/${questions.length} câu (${pct}%)</h1>
          <p style="margin:0 0 12px;font-size:14.5px;color:var(--ac-muted);">
            Yubao Score hiện tại: <strong style="color:var(--ac-brand-text);">${scoreInfo.score}/120 (${escapeHtml(scoreInfo.certLabel)})</strong> · Đã học qua: <strong>${scoreInfo.coverage.coveragePct}%</strong> · Can-do: <strong>${scoreInfo.canDo.unlockedCount}/4</strong>
          </p>
          <div data-mt-disclaimer style="margin:0 0 16px;padding:9px 12px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12px;color:var(--ac-muted);">
            Kết quả đánh giá nội bộ chương trình Yubao Lang — không phải chứng chỉ khảo thí chính thức (${escapeHtml(examName)}).
          </div>

          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;text-align:left;margin-bottom:20px;">
            ${sections
              .map((sec) => {
                const list = questions.filter((q) => q.section === sec);
                const ok = list.filter((q) => answers.get(q.id) === q.answer).length;
                const sp = list.length ? Math.round((ok / list.length) * 100) : 0;
                return `
                  <div style="padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
                    <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;margin-bottom:6px;">
                      <span>${sec}</span>
                      <span style="color:${sp >= 75 ? 'var(--ac-brand-text)' : 'var(--ac-err)'};">${ok}/${list.length}</span>
                    </div>
                    <div class="progress-track" style="height:7px;"><div class="progress-fill" style="--p:${sp / 100};background:${sp >= 75 ? 'var(--ac-brand)' : 'var(--ac-gold)'};"></div></div>
                  </div>
                `;
              })
              .join('')}
          </div>

          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-comm" data-mt-retry>Làm đề mới</button>
            <a href="#/profile" class="btn btn-listen">Xem Hồ sơ Tiến độ 3 Lớp</a>
            <a href="${backHref}" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      shell.body.querySelector('[data-mt-retry]')?.addEventListener('click', () => {
        phase = 'setup';
        render();
      });
      return;
    }

    const q = questions[qIdx];
    const picked = answers.get(q.id);
    const m = Math.floor(secLeft / 60);
    const s = String(secLeft % 60).padStart(2, '0');
    shell.setProgress(Math.round(((qIdx + 1) / Math.max(1, questions.length)) * 100), `${m}:${s}`);

    shell.body.innerHTML = `
      <div class="ac-question-stage">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <span class="yw-room-pill">${escapeHtml(q.section)} · Câu ${qIdx + 1}/${questions.length}</span>
          <span style="font-size:13px;font-weight:800;color:var(--ac-muted);">Đã làm ${answers.size}/${questions.length}</span>
        </div>
        <h2 style="margin:0 0 14px;font-size:21px;color:var(--ac-ink);">${escapeHtml(q.promptVi)}</h2>

        <div class="clay-card" style="padding:20px;margin-bottom:16px;">
          ${q.subStimulus ? `<div style="font-size:13.5px;color:var(--ac-brand-text);font-weight:700;margin-bottom:4px;">${escapeHtml(q.subStimulus)}</div>` : ''}
          ${q.stimulus ? `<div style="font-size:25px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">${escapeHtml(q.stimulus)}</div>` : ''}
          ${q.audioPath || q.speakText ? `<button type="button" class="btn btn-sm btn-listen" data-mt-play>Nghe âm thanh</button>` : ''}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:18px;">
          ${q.options
            .map(
              (o) => `
            <button type="button" class="yw-match-card ${picked === o.value ? 'is-selected' : ''}" data-mt-pick="${escapeHtml(o.value)}">
              <span style="font-size:16.5px;font-weight:700;">${escapeHtml(o.label)}</span>
            </button>
          `,
            )
            .join('')}
        </div>

        <div style="display:flex;justify-content:space-between;gap:10px;">
          <button type="button" class="btn btn-soft" data-mt-prev ${qIdx === 0 ? 'disabled' : ''}>← Câu trước</button>
          ${
            qIdx + 1 < questions.length
              ? `<button type="button" class="btn btn-comm" data-mt-next>Câu tiếp →</button>`
              : `<button type="button" class="btn btn-comm" data-mt-submit>Nộp bài chấm điểm</button>`
          }
        </div>
      </div>
    `;

    shell.body.querySelector('[data-mt-play]')?.addEventListener('click', () => playStimulus(q));
    shell.body.querySelectorAll<HTMLElement>('[data-mt-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        answers.set(q.id, b.dataset.mtPick ?? '');
        persistMockDraft();
        audioService.playSfx('pop');
        render();
      });
    });
    shell.body.querySelector('[data-mt-prev]')?.addEventListener('click', () => {
      stopLangSpeech();
      qIdx = Math.max(0, qIdx - 1);
      persistMockDraft();
      render();
    });
    shell.body.querySelector('[data-mt-next]')?.addEventListener('click', () => {
      stopLangSpeech();
      qIdx = Math.min(questions.length - 1, qIdx + 1);
      persistMockDraft();
      render();
      if (questions[qIdx]?.section === 'Nghe hiểu') playStimulus(questions[qIdx]);
    });
    shell.body.querySelector('[data-mt-submit]')?.addEventListener('click', () => {
      stopLangSpeech();
      void finishExam();
    });
  };

  const onPageHide = () => persistMockDraft();
  const onVisChange = () => {
    if (document.visibilityState === 'hidden') persistMockDraft();
  };
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisChange);

  render();
  return () => {
    window.removeEventListener('pagehide', onPageHide);
    document.removeEventListener('visibilitychange', onVisChange);
    stopTimer();
    audioService.stop();
    stopLangSpeech();
  };
}
