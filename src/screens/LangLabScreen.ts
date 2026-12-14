import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderLangAppShell } from '../components/LangShell';
import { mountShadowingWaveformOverlay } from '../components/ShadowingWaveformOverlay';
import {
  buildUnambiguousIpaQuizOptions,
  ENGLISH_CONDITIONALS,
  ENGLISH_CORE_TENSES,
  ENGLISH_FUTURE_STRUCTURES,
  ENGLISH_IRREGULAR_US_UK_NOTES,
  ENGLISH_IRREGULAR_VERBS,
  formatEnIpaForAccent,
  getEnglishIpaGroups,
  VIETNAMESE_EN_TRAPS,
} from '../data/lang/englishIpaData';
import {
  HIRAGANA_46,
  JAPANESE_KANJI_CARDS,
  JAPANESE_VERB_CONJUGATIONS,
  KANA_MODIFIERS,
  KATAKANA_46,
  type KanaCharItem,
} from '../data/lang/japaneseKanaData';
import { audioService } from '../services/audioPlayer';
import {
  buildEnFinalConsonantDrill,
  CURATED_EN_FINAL_CONSONANT_SETS,
  EN_FINAL_CONSONANT_FAMILIES,
  type EnFinalConsonantDrillQuestion,
  type EnFinalConsonantFamily,
} from '../services/enFinalConsonantDrill';
import {
  buildJaDurationDrill,
  CURATED_JA_DURATION_MINIMAL_PAIRS,
  type JaDurationDrillQuestion,
} from '../services/jaDurationDrill';
import {
  loadLangCourse,
  loadLangProgress,
  loadLangStageWords,
  markLangSymbolMastered,
  recordLangMistake,
} from '../services/langCourseEngine';
import {
  getEnglishAccent,
  getJapaneseFuriganaEnabled,
  preloadLangAudioManifest,
  resolvePackagedAudioPath,
  setEnglishAccent,
  speakLangText,
  stopLangSpeech,
  type EnglishAccent,
} from '../services/langSpeech';
import { getAgeBandPolicy, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { ensureProgress, ensureSettings, recordStudyActivity } from '../services/srsEngine';
import { createManagedHanziWriter, type ManagedHanziWriter } from '../utils/hanziWriterHelper';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { matchesAccentInsensitive } from '../utils/vietnameseSearch';
import { shuffleWithSeed } from '../utils/shuffle';

export type LangLabKind = 'en-phonics' | 'ja-kana' | 'ja-kanji';

function formatFamilyLabelWithIpa(labelVi: string): string {
  const idx = labelVi.indexOf('/');
  if (idx < 0) return escapeHtml(labelVi);
  const prefix = labelVi.slice(0, idx);
  const ipaPart = labelVi.slice(idx);
  return `${escapeHtml(prefix)}<span class="ipa-text" style="text-transform:none;">${escapeHtml(ipaPart)}</span>`;
}

export async function renderLangLabScreen(root: HTMLElement, kind: LangLabKind): Promise<() => void> {
  const lang = kind === 'en-phonics' ? 'en' : 'ja';
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const body = renderLangAppShell({ root, lang, progress, settings });
  const ageBand = resolveEffectiveAgeBand(settings);
  const agePolicy = getAgeBandPolicy(ageBand);

  // =========================================================================
  // 1. PHÒNG 44 ÂM IPA TIẾNG ANH (`#/en/phonics`)
  // =========================================================================
  if (kind === 'en-phonics') {
    // Lỗi 3: Khoá phòng lý thuyết 44 Âm IPA & Thì khỏi nhóm Mầm non 4–6 tuổi
    if (!agePolicy.allowTheoryLabs) {
      body.innerHTML = `
        <section class="clay-card" data-preschool-lab-locked="en-phonics" style="padding:32px 24px;text-align:center;max-width:540px;margin:20px auto 0;">
          <div style="margin-bottom:10px;"><span class="yw-room-pill">Dành cho từ 7 tuổi trở lên</span></div>
          <h1 style="margin:0 0 8px;font-size:22px;font-weight:800;color:var(--ac-ink);">Phòng 44 Âm IPA &amp; Thì đang tạm ẩn cho bé 4–6 tuổi</h1>
          <p style="margin:0 0 20px;font-size:14.5px;color:var(--ac-muted);line-height:1.55;">
            Ở độ tuổi 4–6, bé học tự nhiên qua nghe tiếng và chạm hình lớn trên Lộ trình, chưa cần học ký hiệu phiên âm IPA hay bảng ngữ pháp Thì.
          </p>
          <a href="#/en/path" class="btn btn-comm">Quay về Lộ trình học của bé →</a>
        </section>
      `;
      return () => stopLangSpeech();
    }
    const [enCourse, , enS1, enS2, enS3, enS4] = await Promise.all([
      loadLangCourse('en'),
      preloadLangAudioManifest('en'),
      loadLangStageWords('en', 1),
      loadLangStageWords('en', 2),
      loadLangStageWords('en', 3),
      loadLangStageWords('en', 4),
    ]);
    const enStageWords = [...enS1, ...enS2, ...enS3, ...enS4];
    const enAllWords = enStageWords.length > 0 ? enStageWords : enCourse.units.flatMap((u) => u.words);
    let tab: 'ipa' | 'traps' | 'tenses' | 'quiz' | 'final-consonants' = 'ipa';
    let enAccent: EnglishAccent = getEnglishAccent();
    let activeIpaGroups = getEnglishIpaGroups(enAccent);
    let allIpa = activeIpaGroups.flatMap((g) => g.items);
    let selectedIpa = allIpa[0];
    let quizItems = shuffleWithSeed(allIpa, 73).slice(0, 8);
    let qIdx = 0;
    let qScore = 0;
    let qAns: { picked: string; ok: boolean } | null = null;
    let qDone = false;

    const EN_IPA_HEARD_KEY = 'yubao_en_ipa_heard_v1';
    const loadHeardIpaSet = (): Set<string> => {
      try {
        const raw = localStorage.getItem(EN_IPA_HEARD_KEY);
        const arr = raw ? (JSON.parse(raw) as unknown) : [];
        return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []);
      } catch {
        return new Set();
      }
    };
    const heardIpaSet = loadHeardIpaSet();
    const markIpaHeard = (ipaSym: string) => {
      if (!ipaSym) return;
      heardIpaSet.add(ipaSym);
      try {
        localStorage.setItem(EN_IPA_HEARD_KEY, JSON.stringify(Array.from(heardIpaSet)));
      } catch {
        /* ignore quota */
      }
    };

    const refreshIpaForAccent = (nextAccent: EnglishAccent) => {
      enAccent = nextAccent;
      setEnglishAccent(nextAccent);
      const prevExample = selectedIpa.example;
      activeIpaGroups = getEnglishIpaGroups(enAccent);
      allIpa = activeIpaGroups.flatMap((g) => g.items);
      selectedIpa = allIpa.find((x) => x.example === prevExample) ?? allIpa[0];
      quizItems = shuffleWithSeed(allIpa, 73).slice(0, 8);
      qIdx = 0;
      qScore = 0;
      qAns = null;
      qDone = false;
    };

    // YL-154(d): Drill "Giữ âm cuối" — chỉ dựng khi người học bấm sang tab 'final-consonants' để mở #/en/phonics tức thì
    let fcFamily: EnFinalConsonantFamily | 'all' = 'all';
    let fcQuestions: EnFinalConsonantDrillQuestion[] = [];
    let fcInitialized = false;
    const ensureEnFcDrillInitialized = () => {
      if (fcInitialized) return;
      fcInitialized = true;
      fcQuestions = buildEnFinalConsonantDrill({
        words: enAllWords,
        questionCount: 6,
        seed: 154,
      });
    };
    let fcIdx = 0;
    let fcScore = 0;
    let fcAns: { wordId: string; ok: boolean } | null = null;
    let fcDone = false;
    let enWfCleanup: (() => void) | null = null;

    const rebuildEnFcDrill = (nextFamily: EnFinalConsonantFamily | 'all', seed = Date.now() % 10000) => {
      fcFamily = nextFamily;
      fcQuestions = buildEnFinalConsonantDrill({
        words: enAllWords,
        family: nextFamily === 'all' ? undefined : nextFamily,
        questionCount: 6,
        seed,
      });
      fcIdx = 0;
      fcScore = 0;
      fcAns = null;
      fcDone = false;
    };

    const renderEn = () => {
      const lp = loadLangProgress('en');
      const masteredSet = new Set(lp.masteredSymbols);
      let mainHtml = '';

      if (tab === 'ipa') {
        mainHtml = `
          <div class="clay-card" style="padding:12px 16px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:var(--ac-surface-soft);">
            <div style="font-size:13px;font-weight:700;color:var(--ac-ink-2);">
              Hệ phiên âm đang hiển thị: <strong style="color:var(--ac-brand-text);">${enAccent === 'en-GB' ? 'Anh–Anh (RP · ' : 'Anh–Mỹ (GenAm · '}<span class="ipa-text">${enAccent === 'en-GB' ? '/əʊ/, /\u0252/, /ɪə eə ʊə/' : '/oʊ/, /ɑː/, /ɪr er ʊr/'}</span>)</strong>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-sm ${enAccent === 'en-US' ? 'btn-comm' : 'btn-soft'}" data-ipa-accent="en-US">Giọng Mỹ (US)</button>
              <button type="button" class="btn btn-sm ${enAccent === 'en-GB' ? 'btn-comm' : 'btn-soft'}" data-ipa-accent="en-GB">Giọng Anh (UK)</button>
            </div>
          </div>
          <div class="clay-card" style="padding:20px;margin-bottom:18px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:16px;">
              <div class="ipa-text" style="width:74px;height:74px;border-radius:18px;background:var(--ac-brand-soft);border:2px solid var(--ac-brand);display:flex;align-items:center;justify-content:center;font-size:28px;color:var(--ac-brand-text);">
                /${escapeHtml(selectedIpa.ipa)}/
              </div>
              <div>
                <div style="font-size:20px;font-weight:800;color:var(--ac-ink);">${escapeHtml(selectedIpa.example)} <span class="ipa-text" style="font-size:16px;color:var(--ac-brand-text);">${escapeHtml(selectedIpa.wordIpa)}</span></div>
                <div style="font-size:14px;color:var(--ac-muted);font-weight:600;">Nghĩa: ${escapeHtml(selectedIpa.vi)}</div>
                <div style="font-size:14px;color:var(--ac-ink-2);margin-top:4px;">${escapeHtml(selectedIpa.tipVi)}</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm btn-listen" data-ipa-play="1">Nghe chuẩn</button>
              <button type="button" class="btn btn-sm btn-soft" data-ipa-play="0.7">Chậm 0.7×</button>
            </div>
          </div>

          ${activeIpaGroups.map(
            (g) => `
            <section class="clay-card" style="padding:18px;margin-bottom:16px;">
              <h2 style="margin:0 0 4px;font-size:17px;color:var(--ac-ink);">${escapeHtml(g.title)}</h2>
              <div style="font-size:13.5px;color:var(--ac-muted);margin-bottom:12px;">${escapeHtml(g.subtitleVi)}</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:8px;">
                ${g.items
                  .map(
                    (it) => `
                    <button type="button" class="yw-match-card ${it.ipa === selectedIpa.ipa ? 'is-selected' : ''}" data-pick-ipa="${escapeHtml(it.ipa)}" style="min-height:70px;padding:8px;">
                      <span class="ipa-text" style="font-size:19px;color:var(--ac-brand-text);">/${escapeHtml(it.ipa)}/</span>
                      <span style="font-size:13px;font-weight:700;color:var(--ac-ink);">${escapeHtml(it.example)}</span>
                      ${masteredSet.has(it.ipa) ? `<span data-ipa-mastered style="font-size:10px;color:#059669;font-weight:700;">Đã nắm ✓</span>` : heardIpaSet.has(it.ipa) ? `<span data-ipa-heard style="font-size:10px;color:#0284C7;font-weight:700;">Đã nghe</span>` : ''}
                    </button>
                  `,
                  )
                  .join('')}
              </div>
            </section>
          `,
          ).join('')}
        `;
      } else if (tab === 'traps') {
        mainHtml = `
          <div style="display:flex;flex-direction:column;gap:14px;">
            ${VIETNAMESE_EN_TRAPS.map(
              (tr) => `
              <section class="clay-card" style="padding:18px;">
                <h2 style="margin:0 0 4px;font-size:17px;color:var(--ac-ink);">${escapeHtml(tr.title)}</h2>
                <p style="margin:0 0 12px;font-size:14px;color:var(--ac-muted);">${escapeHtml(tr.tipVi)}</p>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">
                  ${tr.pairs
                    .map(
                      (p) => `
                      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
                        <button type="button" class="yw-match-card" data-speak-en="${escapeHtml(p.a)}" style="min-height:66px;padding:8px;">
                          <span style="font-size:17px;font-weight:800;">${escapeHtml(p.a)}</span>
                          <span class="ipa-text" style="font-size:13px;color:var(--ac-brand-text);">${escapeHtml(formatEnIpaForAccent(p.aIpa, enAccent, p.a))}</span>
                          <span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(p.aVi)}</span>
                        </button>
                        <button type="button" class="yw-match-card" data-speak-en="${escapeHtml(p.b)}" style="min-height:66px;padding:8px;">
                          <span style="font-size:17px;font-weight:800;">${escapeHtml(p.b)}</span>
                          <span class="ipa-text" style="font-size:13px;color:#E11D48;">${escapeHtml(formatEnIpaForAccent(p.bIpa, enAccent, p.b))}</span>
                          <span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(p.bVi)}</span>
                        </button>
                      </div>
                    `,
                    )
                    .join('')}
                </div>
              </section>
            `,
            ).join('')}
          </div>
        `;
      } else if (tab === 'tenses') {
        mainHtml = `
          <section class="clay-card" style="padding:18px;margin-bottom:16px;">
            <h2 style="margin:0 0 12px;font-size:17px;color:var(--ac-ink);">7 Thì Cốt Lõi Tiếng Anh (chạm ví dụ để nghe)</h2>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:10px;">
              ${ENGLISH_CORE_TENSES.map(
                (t) => `
                <button type="button" class="yw-match-card" data-speak-en="${escapeHtml(t.example)}" style="align-items:flex-start;text-align:left;padding:13px 15px;">
                  <span style="font-size:14.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(t.name)}</span>
                  <span style="font-size:13px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(t.formula)}</span>
                  <span style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(t.whenVi)}</span>
                  <span style="font-size:13.5px;font-weight:700;color:var(--ac-ink-2);margin-top:4px;">“${escapeHtml(t.example)}”</span>
                  <span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(t.exampleVi)}</span>
                </button>
              `,
              ).join('')}
            </div>
          </section>
          <section class="clay-card" data-en-future-structures-section style="padding:18px;margin-bottom:16px;">
            <h2 style="margin:0 0 4px;font-size:17px;color:var(--ac-ink);">Cấu Trúc Diễn Tả Tương Lai (Be going to — tách khỏi 7 thì cốt lõi)</h2>
            <p style="margin:0 0 12px;font-size:13px;color:var(--ac-muted);">“Be going to” là cấu trúc dự định/dấu hiệu tương lai gần, không phải một thì động từ hình thái riêng biệt; đặt cạnh Will để phân biệt rõ.</p>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:10px;">
              ${ENGLISH_FUTURE_STRUCTURES.map(
                (f) => `
                <button type="button" class="yw-match-card" data-speak-en="${escapeHtml(f.example)}" style="align-items:flex-start;text-align:left;padding:13px 15px;">
                  <span style="font-size:14.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(f.name)}</span>
                  <span style="font-size:13px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(f.formula)}</span>
                  <span style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(f.whenVi)}</span>
                  <span style="font-size:13.5px;font-weight:700;color:var(--ac-ink-2);margin-top:4px;">“${escapeHtml(f.example)}”</span>
                  <span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(f.exampleVi)}</span>
                </button>
              `,
              ).join('')}
            </div>
          </section>
          <section class="clay-card" data-en-conditionals-section style="padding:18px;margin-bottom:16px;">
            <h2 style="margin:0 0 4px;font-size:17px;color:var(--ac-ink);">4 Loại Câu Điều Kiện (Conditionals — không phải thì)</h2>
            <p style="margin:0 0 12px;font-size:13px;color:var(--ac-muted);">Câu điều kiện là cấu trúc giả thiết (If...), tách riêng khỏi 7 thì động từ cốt lõi ở trên.</p>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:10px;">
              ${ENGLISH_CONDITIONALS.map(
                (c) => `
                <button type="button" class="yw-match-card" data-speak-en="${escapeHtml(c.example)}" style="align-items:flex-start;text-align:left;padding:13px 15px;">
                  <span style="font-size:14.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(c.name)}</span>
                  <span style="font-size:13px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(c.formula)}</span>
                  <span style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(c.whenVi)}</span>
                  <span style="font-size:13.5px;font-weight:700;color:var(--ac-ink-2);margin-top:4px;">“${escapeHtml(c.example)}”</span>
                  <span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(c.exampleVi)}</span>
                </button>
              `,
              ).join('')}
            </div>
          </section>
          <section class="clay-card" style="padding:18px;">
            <h2 style="margin:0 0 12px;font-size:17px;color:var(--ac-ink);">20 Động Từ Bất Quy Tắc Hay Dùng Nhất (V1 · V2 · V3)</h2>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;">
              ${ENGLISH_IRREGULAR_VERBS.map(
                (v) => `
                <button type="button" class="yw-match-card" data-speak-en="${escapeHtml(`${v.v1}, ${v.v2.split('/')[0]}, ${v.v3.split('/')[0].replace(/\s*\(US\)/i, '')}`)}" style="align-items:flex-start;text-align:left;padding:10px 13px;min-height:60px;">
                  <span style="font-size:14.5px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(v.v1)} → ${escapeHtml(v.v2)} → ${escapeHtml(v.v3)}</span>
                  <span style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(v.vi)}</span>
                  ${v.accentNoteVi ? `<span style="font-size:11.5px;color:var(--ac-ink-2);margin-top:2px;">${escapeHtml(v.accentNoteVi)}</span>` : ''}
                </button>
              `,
              ).join('')}
            </div>
            <div data-en-irregular-us-uk style="margin-top:14px;padding:12px 14px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
              <div style="font-size:13px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Khác biệt Anh–Mỹ (US) vs Anh–Anh (UK) hay gặp ở động từ bất quy tắc:</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;font-size:12px;color:var(--ac-ink-2);">
                ${ENGLISH_IRREGULAR_US_UK_NOTES.map(
                  (n) => `<div><strong>${escapeHtml(n.verb)}</strong> (${escapeHtml(n.vi)}): US <em>${escapeHtml(n.us)}</em> · UK <em>${escapeHtml(n.uk)}</em></div>`,
                ).join('')}
              </div>
            </div>
          </section>
        `;
      } else if (tab === 'quiz') {
        if (qDone) {
          mainHtml = `
            <section class="clay-card" style="padding:28px;text-align:center;max-width:540px;margin:0 auto;">
              <div style="margin-bottom:10px;"><span class="yw-room-pill">Hoàn thành</span></div>
              <h2 style="margin:0 0 8px;">Hoàn thành Luyện tai 44 âm IPA</h2>
              <p style="font-size:16px;font-weight:700;color:var(--ac-ink-2);margin:0 0 18px;">Đúng ${qScore}/${quizItems.length} câu · +${qScore * 5} XP</p>
              <button type="button" class="btn btn-comm" data-ipa-restart>Luyện bộ 8 âm mới</button>
            </section>
          `;
        } else {
          const cur = quizItems[qIdx];
          const builtQuiz = buildUnambiguousIpaQuizOptions(cur, activeIpaGroups, qIdx * 29 + 11);
          const opts = builtQuiz.options;
          mainHtml = `
            <section class="clay-card" style="padding:24px;max-width:600px;margin:0 auto;">
              <div style="display:flex;justify-content:space-between;margin-bottom:12px;">
                <span class="yw-room-pill">Câu ${qIdx + 1}/${quizItems.length} · ${builtQuiz.targetClassVi === 'nguyên âm' ? 'Nguyên âm' : 'Phụ âm'}</span>
                <span style="font-weight:800;color:var(--ac-brand-text);">Đúng: ${qScore}</span>
              </div>
              <h2 style="margin:0 0 14px;font-size:19px;">Nghe từ mẫu và chọn đúng ${builtQuiz.targetClassVi} IPA xuất hiện trong từ:</h2>
              <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:18px;">
                <button type="button" class="btn btn-listen" data-ipa-qplay="1">Nghe chuẩn</button>
                <button type="button" class="btn btn-soft" data-ipa-qplay="0.72">Nghe chậm</button>
                ${
                  qAns
                    ? `<span style="font-size:22px;font-weight:800;color:var(--ac-ink);">${escapeHtml(cur.example)}</span>
                       <span style="font-size:14px;color:var(--ac-muted);">(${escapeHtml(cur.vi)})</span>`
                    : `<span data-ipa-quiz-blind style="font-size:13.5px;font-weight:700;color:var(--ac-muted);">Nghe kỹ âm đọc rồi chọn đúng ký hiệu IPA bên dưới (từ mẫu sẽ hiện sau khi trả lời).</span>`
                }
              </div>
              <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
                ${opts
                  .map(
                    (o) => `
                    <button type="button" class="yw-match-card ${qAns && o.ipa === cur.ipa ? 'is-correct' : qAns && qAns.picked === o.ipa && !qAns.ok ? 'is-wrong' : ''}" data-ipa-qpick="${escapeHtml(o.ipa)}" ${qAns ? 'disabled' : ''}>
                      <span class="ipa-text" style="font-size:25px;">/${escapeHtml(o.ipa)}/</span>
                    </button>
                  `,
                  )
                  .join('')}
              </div>
              ${
                qAns
                  ? `<div data-ipa-quiz-feedback role="${qAns.ok ? 'status' : 'alert'}" style="margin-top:16px;padding:12px 14px;border-radius:14px;background:${qAns.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};border:1.5px solid ${qAns.ok ? 'var(--ac-brand)' : 'var(--ac-err)'};color:${qAns.ok ? 'var(--ac-ink)' : 'var(--ac-err-deep)'};display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                      <div style="font-size:14px;font-weight:700;">${qAns.ok ? '✓ Chuẩn xác!' : '✕ Chưa đúng! Đáp án đúng:'} ${escapeHtml(cur.example)} <span class="ipa-text">${escapeHtml(cur.wordIpa)}</span> (âm trọng tâm <span class="ipa-text">/${escapeHtml(cur.ipa)}/</span>)</div>
                      <button type="button" class="btn btn-sm btn-comm" data-ipa-qnext>${qIdx + 1 >= quizItems.length ? 'Xem kết quả' : 'Câu tiếp →'}</button>
                    </div>`
                  : ''
              }
            </section>
          `;
        }
      } else if (tab === 'final-consonants') {
        const families = Object.values(EN_FINAL_CONSONANT_FAMILIES);
        const cur = fcQuestions[fcIdx];
        mainHtml = `
          <section class="clay-card" data-en-final-consonant-drill style="padding:20px;margin-bottom:16px;">
            <div style="margin-bottom:10px;">
              <h2 style="margin:0 0 4px;font-size:18px;color:var(--ac-ink);">Drill L1 Người Việt: Giữ âm cuối tiếng Anh (5 họ phụ âm)</h2>
              <div style="font-size:13px;color:var(--ac-muted);">Bước 1: Nghe phân biệt âm cuối (ẩn phiên âm IPA trước khi chọn) → Bước 2: Đọc nhại Shadowing kiểm tra vùng 30% cuối từ trên sóng âm.</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
              <button type="button" class="btn btn-sm ${fcFamily === 'all' ? 'btn-comm' : 'btn-soft'}" data-en-fc-fam="all">Tất cả 5 họ</button>
              ${families
                .map(
                  (f) =>
                    `<button type="button" class="btn btn-sm ${fcFamily === f.id ? 'btn-comm' : 'btn-soft'} ipa-text" data-en-fc-fam="${f.id}">${escapeHtml(f.ipaLabel)}</button>`,
                )
                .join('')}
            </div>
            ${
              fcDone
                ? `<div style="text-align:center;padding:18px 10px;">
                    <div style="font-size:18px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Hoàn thành lượt luyện Giữ âm cuối!</div>
                    <div style="font-size:14px;color:var(--ac-muted);margin-bottom:14px;">Nghe phân biệt đúng ${fcScore}/${fcQuestions.length} câu.</div>
                    <button type="button" class="btn btn-sm btn-comm" data-en-fc-restart>Luyện bộ 6 câu mới</button>
                  </div>`
                : cur
                  ? `<div>
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                        <span class="yw-room-pill" data-en-fc-family-pill>Câu ${fcIdx + 1}/${fcQuestions.length} · ${formatFamilyLabelWithIpa(cur.familyLabelVi)}</span>
                        <span style="font-size:13px;font-weight:800;color:var(--ac-brand-text);">Đúng: ${fcScore}</span>
                      </div>
                      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px;">
                        <button type="button" class="btn btn-sm btn-listen" data-en-fc-play="1">${UI_STROKE_ICONS.soundOn} Nghe từ mẫu</button>
                        <button type="button" class="btn btn-sm btn-soft" data-en-fc-play="0.75">Nghe chậm 0,75×</button>
                        <span style="font-size:12.5px;color:var(--ac-muted);">Nghe kỹ âm kết thúc rồi chọn đúng từ tương ứng:</span>
                      </div>
                      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:12px;">
                        ${cur.options
                          .map((opt) => {
                            const cls = fcAns
                              ? opt.isCorrect
                                ? 'is-correct'
                                : fcAns.wordId === opt.wordId
                                  ? 'is-wrong'
                                  : ''
                              : '';
                            return `
                              <button type="button" class="yw-match-card ${cls}" data-en-fc-pick="${escapeHtml(opt.wordId)}" ${fcAns ? 'disabled' : ''} style="padding:10px 12px;">
                                <span lang="en" style="font-size:18px;font-weight:800;">${escapeHtml(opt.text)}</span>
                                ${fcAns ? `<span class="ipa-text" style="font-size:12.5px;color:var(--ac-brand-text);">${escapeHtml(formatEnIpaForAccent(opt.phonetic, enAccent, opt.text))} · ${escapeHtml(opt.finalPhoneme)}</span>` : ''}
                                <span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(opt.meaningVi)}</span>
                              </button>
                            `;
                          })
                          .join('')}
                      </div>
                      ${
                        fcAns
                          ? `<div data-en-fc-feedback style="padding:11px 13px;border-radius:12px;background:${fcAns.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};margin-bottom:10px;">
                              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                                <strong style="font-size:14px;color:var(--ac-ink);">${fcAns.ok ? 'Chuẩn xác!' : 'Đáp án đúng:'} ${escapeHtml(cur.target.text)} (<span class="ipa-text">${escapeHtml(formatEnIpaForAccent(cur.target.phonetic, enAccent, cur.target.text))}</span>) · âm cuối <span class="ipa-text">${escapeHtml(cur.target.finalPhoneme)}</span></strong>
                                <button type="button" class="btn btn-sm btn-comm" data-en-fc-next>${fcIdx + 1 >= fcQuestions.length ? 'Hoàn thành' : 'Câu tiếp →'}</button>
                              </div>
                              <div style="font-size:12.5px;color:var(--ac-ink-2);">Mẹo: ${escapeHtml(cur.tipVi)}</div>
                            </div>
                            <div data-en-fc-waveform-host></div>`
                          : ''
                      }
                    </div>`
                  : `<div style="font-size:13px;color:var(--ac-muted);">Chọn một họ phụ âm cuối khác để bắt đầu luyện tập.</div>`
            }
          </section>

          <section class="clay-card" style="padding:18px;">
            <h3 style="margin:0 0 8px;font-size:16px;color:var(--ac-ink);">5 Bộ cặp tối thiểu âm cuối kinh điển (chạm để nghe)</h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
              ${CURATED_EN_FINAL_CONSONANT_SETS.map(
                (set) => `
                <div style="padding:10px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);display:flex;gap:6px;flex-wrap:wrap;">
                  ${set.words
                    .map(
                      (w) => `
                    <button type="button" class="btn btn-sm btn-soft" data-speak-en="${escapeHtml(w.text)}" style="flex:1;min-width:74px;display:flex;flex-direction:column;align-items:center;padding:6px;">
                      <strong lang="en">${escapeHtml(w.text)}</strong>
                      <span class="ipa-text" style="font-size:11.5px;color:var(--ac-brand-text);">${escapeHtml(w.ipa)}</span>
                      <span style="font-size:10.5px;color:var(--ac-muted);">${escapeHtml(w.meaningVi)}</span>
                    </button>
                  `,
                    )
                    .join('')}
                </div>
              `,
              ).join('')}
            </div>
          </section>
        `;
      }

      body.innerHTML = `
        <div style="margin-bottom:16px;">
          <h1 style="margin:0 0 4px;font-size:22px;font-weight:800;color:var(--ac-ink);">Phòng Phát Âm 44 Âm IPA</h1>
          <div style="font-size:14px;color:var(--ac-muted);">12 nguyên âm đơn · 8 nguyên âm đôi · 24 phụ âm · 5 họ giữ âm cuối & bẫy phát âm Việt–Anh.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          <button type="button" class="btn btn-sm ${tab === 'ipa' ? 'btn-comm' : 'btn-soft'}" data-ipa-tab="ipa">1. Đủ 44 âm IPA</button>
          <button type="button" class="btn btn-sm ${tab === 'traps' ? 'btn-comm' : 'btn-soft'}" data-ipa-tab="traps">2. Bẫy phát âm Việt–Anh</button>
          <button type="button" class="btn btn-sm ${tab === 'tenses' ? 'btn-comm' : 'btn-soft'}" data-ipa-tab="tenses">3. 7 Thì, Tương lai & Điều kiện</button>
          <button type="button" class="btn btn-sm ${tab === 'quiz' ? 'btn-comm' : 'btn-soft'}" data-ipa-tab="quiz">4. Luyện tai 8 câu</button>
          <button type="button" class="btn btn-sm ${tab === 'final-consonants' ? 'btn-comm' : 'btn-soft'}" data-ipa-tab="final-consonants">5. Giữ âm cuối</button>
        </div>
        ${mainHtml}
      `;

      enWfCleanup?.();
      enWfCleanup = null;
      if (tab === 'final-consonants' && fcAns && fcQuestions[fcIdx]) {
        const wfHost = body.querySelector<HTMLElement>('[data-en-fc-waveform-host]');
        const cur = fcQuestions[fcIdx];
        if (wfHost) {
          enWfCleanup = mountShadowingWaveformOverlay(wfHost, {
            lang: 'en',
            targetText: cur.target.text,
            audio: cur.target.audio || resolvePackagedAudioPath('en', cur.target.text),
            highlightTailFraction: cur.tailHighlightFraction,
          });
        }
      }

      body.querySelectorAll<HTMLElement>('[data-ipa-tab]').forEach((b) => {
        b.addEventListener('click', () => {
          tab = b.dataset.ipaTab as typeof tab;
          if (tab === 'final-consonants') ensureEnFcDrillInitialized();
          renderEn();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-ipa-accent]').forEach((b) => {
        b.addEventListener('click', () => {
          const next = b.dataset.ipaAccent === 'en-GB' ? 'en-GB' : 'en-US';
          refreshIpaForAccent(next);
          renderEn();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-pick-ipa]').forEach((b) => {
        b.addEventListener('click', () => {
          const found = allIpa.find((x) => x.ipa === b.dataset.pickIpa);
          if (found) {
            selectedIpa = found;
            // GỐC 1: Chạm xem bảng âm chỉ đánh dấu Đã nghe cục bộ & phát âm thanh, không tự cộng tiến độ/nhiệm vụ/Ngọc khi chưa làm quiz
            markIpaHeard(found.ipa);
            speakLangText('en', found.example, 0.92);
            renderEn();
          }
        });
      });
      body.querySelectorAll<HTMLElement>('[data-ipa-play]').forEach((b) => {
        b.addEventListener('click', () => {
          markIpaHeard(selectedIpa.ipa);
          speakLangText('en', selectedIpa.example, Number(b.dataset.ipaPlay) || 1);
          renderEn();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-speak-en]').forEach((b) => {
        b.addEventListener('click', () => speakLangText('en', b.dataset.speakEn ?? '', 0.92));
      });
      body.querySelectorAll<HTMLElement>('[data-ipa-qplay]').forEach((b) => {
        b.addEventListener('click', () => speakLangText('en', quizItems[qIdx].example, Number(b.dataset.ipaQplay) || 1));
      });
      body.querySelectorAll<HTMLElement>('[data-ipa-qpick]').forEach((b) => {
        b.addEventListener('click', () => {
          if (qAns) return;
          const picked = b.dataset.ipaQpick ?? '';
          const ok = picked === quizItems[qIdx].ipa;
          if (ok) {
            qScore += 1;
            markLangSymbolMastered('en', picked);
            audioService.playSfx('ok');
          } else {
            audioService.playSfx('err');
            const cur = quizItems[qIdx];
            recordLangMistake('en', {
              id: `en-ipa-${cur.ipa}`,
              unitId: 1,
              text: cur.example,
              phonetic: cur.wordIpa,
              meaningVi: `${cur.vi} (âm /${cur.ipa}/)`,
              example: { target: cur.example, vi: cur.vi },
            });
          }
          qAns = { picked, ok };
          renderEn();
        });
      });
      body.querySelector('[data-ipa-qnext]')?.addEventListener('click', () => {
        if (qIdx + 1 >= quizItems.length) {
          qDone = true;
          if (qScore > 0) confetti({ particleCount: 60, spread: 70, origin: { y: 0.65 } });
          void recordStudyActivity({
            xpEarned: qScore > 0 ? Math.max(15, qScore * 5) : 0,
            gemsEarned: qScore > 0 ? undefined : 0,
            source: 'lab',
            activityKey: 'lab:en-ipa',
          });
          renderEn();
          return;
        }
        qIdx += 1;
        qAns = null;
        renderEn();
      });
      body.querySelector('[data-ipa-restart]')?.addEventListener('click', () => {
        quizItems = shuffleWithSeed(allIpa, Date.now() % 1000).slice(0, 8);
        qIdx = 0;
        qScore = 0;
        qAns = null;
        qDone = false;
        renderEn();
      });
      body.querySelectorAll<HTMLElement>('[data-en-fc-fam]').forEach((b) => {
        b.addEventListener('click', () => {
          rebuildEnFcDrill((b.dataset.enFcFam ?? 'all') as EnFinalConsonantFamily | 'all');
          renderEn();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-en-fc-play]').forEach((b) => {
        b.addEventListener('click', () => {
          const cur = fcQuestions[fcIdx];
          if (!cur) return;
          const rate = Number(b.dataset.enFcPlay) || 1;
          if (cur.target.audio) {
            void audioService.play(cur.target.audio, rate).then((ok) => {
              if (!ok) speakLangText('en', cur.target.text, rate);
            });
            return;
          }
          speakLangText('en', cur.target.text, rate);
        });
      });
      body.querySelectorAll<HTMLElement>('[data-en-fc-pick]').forEach((b) => {
        b.addEventListener('click', () => {
          if (fcAns || !fcQuestions[fcIdx]) return;
          const wid = b.dataset.enFcPick ?? '';
          const ok = wid === fcQuestions[fcIdx].target.wordId;
          if (ok) {
            fcScore += 1;
            audioService.playSfx('ok');
          } else {
            audioService.playSfx('err');
            const targetW = enAllWords.find((w) => w.id === fcQuestions[fcIdx].target.wordId);
            if (targetW) recordLangMistake('en', targetW);
          }
          fcAns = { wordId: wid, ok };
          renderEn();
        });
      });
      body.querySelector('[data-en-fc-next]')?.addEventListener('click', () => {
        if (fcIdx + 1 >= fcQuestions.length) {
          fcDone = true;
          audioService.playSfx('cheer');
        } else {
          fcIdx += 1;
          fcAns = null;
        }
        renderEn();
      });
      body.querySelector('[data-en-fc-restart]')?.addEventListener('click', () => {
        rebuildEnFcDrill(fcFamily);
        renderEn();
      });
    };

    renderEn();
    return () => {
      enWfCleanup?.();
      enWfCleanup = null;
      stopLangSpeech();
    };
  }

  // =========================================================================
  // 2. BẢNG CHỮ KANA TIẾNG NHẬT: ĐỦ 46 HIRAGANA + 46 KATAKANA + BIẾN ÂM + QUIZ + ĐỘ DÀI (`#/ja/kana`)
  // =========================================================================
  if (kind === 'ja-kana') {
    const [jaCourse, , jaS1, jaS2, jaS3, jaS4] = await Promise.all([
      loadLangCourse('ja'),
      preloadLangAudioManifest('ja'),
      loadLangStageWords('ja', 1),
      loadLangStageWords('ja', 2),
      loadLangStageWords('ja', 3),
      loadLangStageWords('ja', 4),
    ]);
    const jaStageWords = [...jaS1, ...jaS2, ...jaS3, ...jaS4];
    const jaAllWords = jaStageWords.length > 0 ? jaStageWords : jaCourse.units.flatMap((u) => u.words);
    let tab: 'hiragana' | 'katakana' | 'modifiers' | 'verbs' | 'quiz' | 'duration' = 'hiragana';
    let selectedKana: KanaCharItem = HIRAGANA_46[0];
    const allKana = [...HIRAGANA_46, ...KATAKANA_46];
    let quizItems = shuffleWithSeed(HIRAGANA_46, 41).slice(0, 10);
    let qIdx = 0;
    let qScore = 0;
    let qAns: { picked: string; ok: boolean } | null = null;
    // Cụm N (94): Sai lần 1 đánh dấu đỏ & loại phương án sai, CHO CHỌN LẠI thay vì lộ đáp án ngay
    let qEliminated: string[] = [];
    let qRetryHint = '';
    let qDone = false;

    // YL-154(d): Drill "Độ dài là nghĩa" — chỉ dựng khi bấm sang tab 'duration' để mở #/ja/kana tức thì
    let durFocus: 'all' | 'long-vowel' | 'geminate' = 'all';
    let durQuestions: JaDurationDrillQuestion[] = [];
    let durInitialized = false;
    const ensureJaDurDrillInitialized = () => {
      if (durInitialized) return;
      durInitialized = true;
      durQuestions = buildJaDurationDrill({
        words: jaAllWords,
        focus: 'all',
        questionCount: 6,
        seed: 154,
      });
    };
    let durIdx = 0;
    let durScore = 0;
    let durAns: { wordId: string; ok: boolean } | null = null;
    let durDone = false;
    let jaWfCleanup: (() => void) | null = null;

    const rebuildJaDurDrill = (nextFocus: 'all' | 'long-vowel' | 'geminate', seed = Date.now() % 10000) => {
      durFocus = nextFocus;
      durQuestions = buildJaDurationDrill({
        words: jaAllWords,
        focus: nextFocus,
        questionCount: 6,
        seed,
      });
      durIdx = 0;
      durScore = 0;
      durAns = null;
      durDone = false;
    };

    const renderKana = () => {
      const lp = loadLangProgress('ja');
      const masteredSet = new Set(lp.masteredSymbols);
      let mainHtml = '';

      if (tab === 'hiragana' || tab === 'katakana') {
        const list = tab === 'hiragana' ? HIRAGANA_46 : KATAKANA_46;
        // Lỗi 149: Xếp bảng Hiragana/Katakana đúng chuẩn gojūon 5 cột (a · i · u · e · o) với ô trống chuẩn ở hàng ya (ya _ yu _ yo), wa (wa _ _ _ wo) và hàng n
        const gojuonCells: Array<KanaCharItem | null> = [];
        for (const it of list) {
          gojuonCells.push(it);
          if (it.romaji === 'ya' || it.romaji === 'yu') {
            gojuonCells.push(null);
          } else if (it.romaji === 'wa') {
            gojuonCells.push(null, null, null);
          }
        }
        mainHtml = `
          <div class="clay-card" style="padding:20px;margin-bottom:18px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:16px;">
              <div lang="ja" class="ja-text" style="width:76px;height:76px;border-radius:18px;background:var(--ac-brand-soft);border:2px solid var(--ac-brand);display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:800;color:var(--ac-brand-text);">
                ${escapeHtml(selectedKana.kana)}
              </div>
              <div>
                <div style="font-size:21px;font-weight:800;color:var(--ac-ink);"><span class="romaji-text">${escapeHtml(selectedKana.romaji.toUpperCase())}</span> <span style="font-size:14.5px;color:var(--ac-muted);font-weight:600;">· Ví dụ: <span class="romaji-text">${escapeHtml(selectedKana.example)}</span> (${escapeHtml(selectedKana.exampleVi)})</span></div>
                <div style="font-size:14px;color:var(--ac-ink-2);margin-top:4px;">Mẹo nhớ: ${escapeHtml(selectedKana.tipVi)}</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-listen" data-kana-speak="${escapeHtml(selectedKana.kana)}">Nghe phát âm</button>
              <button type="button" class="btn btn-sm btn-soft" data-kana-speak-slow="${escapeHtml(selectedKana.kana)}">Chậm 0.7×</button>
            </div>
          </div>

          <section class="clay-card" style="padding:18px;">
            <div style="font-size:13.5px;color:var(--ac-muted);margin-bottom:10px;">Bảng 50 âm Gojūon chuẩn 5 cột nguyên âm (a · i · u · e · o) — chạm từng chữ để nghe phát âm Tokyo:</div>
            <div data-gojuon-headers style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-bottom:6px;text-align:center;font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;">
              <span>a</span><span>i</span><span>u</span><span>e</span><span>o</span>
            </div>
            <div data-gojuon-grid="5" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;">
              ${gojuonCells
                .map((it) =>
                  it
                    ? `
                  <button type="button" class="yw-match-card ${it.kana === selectedKana.kana ? 'is-selected' : ''}" data-pick-kana="${escapeHtml(it.kana)}" style="min-height:68px;padding:8px 6px;">
                    <span lang="ja" class="ja-text" style="font-size:26px;font-weight:800;color:var(--ac-ink);">${escapeHtml(it.kana)}</span>
                    <span class="romaji-text" style="font-size:12.5px;color:var(--ac-brand-text);font-weight:700;">${escapeHtml(it.romaji)}</span>
                    ${masteredSet.has(it.kana) ? `<span style="width:6px;height:6px;border-radius:50%;background:#10B981;"></span>` : ''}
                  </button>
                `
                    : `<div data-gojuon-spacer aria-hidden="true" style="min-height:68px;border-radius:12px;background:var(--ac-bg-soft);opacity:0.35;"></div>`,
                )
                .join('')}
            </div>
          </section>
        `;
      } else if (tab === 'modifiers') {
        mainHtml = `
          <div style="display:flex;flex-direction:column;gap:14px;">
            ${KANA_MODIFIERS.map(
              (m) => `
              <section class="clay-card" style="padding:18px;">
                <h2 style="margin:0 0 12px;font-size:17px;color:var(--ac-ink);">${escapeHtml(m.title)}</h2>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">
                  ${m.items
                    .map(
                      (it) => `
                      <button type="button" class="yw-match-card" data-kana-speak="${escapeHtml(it.kana)}" style="align-items:flex-start;text-align:left;padding:12px 14px;">
                        <span style="font-size:21px;font-weight:800;color:var(--ac-ink);">${escapeHtml(it.kana)}</span>
                        <span class="romaji-text" style="font-size:13.5px;color:var(--ac-brand-text);font-weight:700;">${escapeHtml(it.romaji)}</span>
                        <span style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(it.ex)}</span>
                      </button>
                    `,
                    )
                    .join('')}
                </div>
              </section>
            `,
            ).join('')}
          </div>
        `;
      } else if (tab === 'verbs') {
        mainHtml = `
          <section class="clay-card" style="padding:18px;overflow-x:auto;">
            <h2 style="margin:0 0 6px;font-size:17px;color:var(--ac-ink);">Bảng Chia Thể Động Từ Tiếng Nhật (N5 → N4–N3 · 3 Nhóm Cốt Lõi)</h2>
            <p style="margin:0 0 14px;font-size:13.5px;color:var(--ac-muted);">Chạm bất kỳ dạng động từ nào để nghe giọng Tokyo chuẩn — đủ cả 4 thể N5 cơ bản (ます · て · た · ない) và 6 thể N4–N3 (Khả năng · Ý chí · Điều kiện ば · Bị động · Sai khiến · Mệnh lệnh)!</p>
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${JAPANESE_VERB_CONJUGATIONS.map(
                (v) => `
                <div style="padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
                    <div>
                      <strong lang="ja" class="ja-text" style="font-size:18px;color:var(--ac-ink);margin-right:6px;">${getJapaneseFuriganaEnabled() ? renderJapaneseRubyHtml(v.dict, v.reading) : escapeHtml(v.dict)}</strong>
                      <span style="font-size:13.5px;color:var(--ac-muted);">= ${escapeHtml(v.vi)}</span>
                    </div>
                    <span class="chip" style="font-size:11px;">${escapeHtml(v.group)}</span>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                    ${[
                      ['ます (N5)', v.masu],
                      ['て (N5)', v.te],
                      ['た (N5)', v.ta],
                      ['ない (N5)', v.nai],
                    ]
                      .map(
                        ([lbl, form]) => `
                      <button type="button" class="btn btn-sm btn-soft" data-kana-speak="${escapeHtml(form.split(' ')[0])}" style="padding:5px 10px;font-size:12.5px;">
                        <span style="color:var(--ac-muted);">${lbl}:</span> <strong>${escapeHtml(form)}</strong>
                      </button>
                    `,
                      )
                      .join('')}
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${[
                      ['Khả năng (N4)', v.potential],
                      ['Ý chí (N4)', v.volitional],
                      ['Điều kiện ば (N4)', v.conditionalBa],
                      ['Bị động (N4–N3)', v.passive],
                      ['Sai khiến (N4–N3)', v.causative],
                      ['Mệnh lệnh (N4–N3)', v.imperative],
                    ]
                      .map(
                        ([lbl, form]) => `
                      <button type="button" class="btn btn-sm btn-soft" data-kana-speak="${escapeHtml(form.split(' ')[0])}" style="padding:5px 10px;font-size:12px;">
                        <span style="color:var(--ac-brand-text);">${lbl}:</span> <strong>${escapeHtml(form)}</strong>
                      </button>
                    `,
                      )
                      .join('')}
                  </div>
                </div>
              `,
              ).join('')}
            </div>
          </section>
        `;
      } else if (tab === 'quiz') {
        if (qDone) {
          mainHtml = `
            <section class="clay-card" style="padding:28px;text-align:center;max-width:540px;margin:0 auto;">
              <div style="margin-bottom:10px;"><span class="yw-room-pill">Hoàn thành</span></div>
              <h2 style="margin:0 0 8px;">Hoàn thành Luyện bảng chữ Kana</h2>
              <p style="font-size:16px;font-weight:700;color:var(--ac-ink-2);margin:0 0 18px;">Đúng ${qScore}/${quizItems.length} chữ · +${qScore * 4} XP</p>
              <button type="button" class="btn btn-comm" data-kana-restart>Chơi bộ 10 chữ mới</button>
            </section>
          `;
        } else {
          const cur = quizItems[qIdx];
          const opts = shuffleWithSeed(
            [cur, ...shuffleWithSeed(allKana.filter((x) => x.romaji !== cur.romaji), qIdx * 19 + 5).slice(0, 3)],
            qIdx * 31 + 7,
          );
          mainHtml = `
            <section class="clay-card" style="padding:24px;max-width:580px;margin:0 auto;text-align:center;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                <span class="yw-room-pill">Chữ ${qIdx + 1}/${quizItems.length}</span>
                <span style="font-size:12px;font-weight:700;color:var(--ac-muted);">Đúng ngay lần đầu: +1 điểm</span>
                <span style="font-weight:800;color:var(--ac-brand-text);">Đúng: ${qScore}</span>
              </div>
              <div lang="ja" class="ja-text" style="font-size:64px;font-weight:800;color:var(--ac-ink);margin:8px 0;">${escapeHtml(cur.kana)}</div>
              ${
                qAns
                  ? `<button type="button" class="btn btn-sm btn-listen" data-kana-speak="${escapeHtml(cur.kana)}" style="margin-bottom:18px;">Nghe âm đọc</button>`
                  : `<div data-kana-quiz-audio-locked style="font-size:12.5px;font-weight:600;color:var(--ac-muted);margin-bottom:16px;">Chọn cách đọc đúng bên dưới — nút nghe âm sẽ mở sau khi bạn trả lời.</div>`
              }
              <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
                ${opts
                  .map((o) => {
                    const isElim = qEliminated.includes(o.romaji);
                    const isRight = Boolean(qAns && o.romaji === cur.romaji);
                    const isWrong = isElim || Boolean(qAns && qAns.picked === o.romaji && !qAns.ok);
                    return `
                    <button type="button" class="yw-match-card ${isRight ? 'is-correct' : isWrong ? 'is-wrong' : ''}" data-kana-qpick="${escapeHtml(o.romaji)}" ${isElim ? 'data-kana-eliminated="1"' : ''} ${qAns || isElim ? 'disabled' : ''}>
                      <span class="romaji-text" style="font-size:22px;font-weight:700;">${escapeHtml(o.romaji)}</span>
                    </button>
                  `;
                  })
                  .join('')}
              </div>
              ${
                qRetryHint && !qAns
                  ? `<div data-kana-retry-hint role="status" style="margin-top:12px;padding:10px 14px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);color:var(--ac-ink);font-size:13.5px;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                      <span>${escapeHtml(qRetryHint)}</span>
                      <button type="button" class="btn btn-sm btn-listen" data-kana-speak="${escapeHtml(cur.kana)}">Nghe lại</button>
                    </div>`
                  : ''
              }
              ${
                qAns
                  ? `<div style="margin-top:16px;padding:12px 14px;border-radius:14px;background:${qAns.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                      <strong style="font-size:14px;">${qAns.ok ? 'Chính xác!' : `Đáp án: ${cur.kana} = ${cur.romaji}`}</strong>
                      <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        ${!qAns.ok ? `<button type="button" class="btn btn-sm btn-listen" data-kana-speak="${escapeHtml(cur.kana)}">Nghe lại</button>` : ''}
                        <button type="button" class="btn btn-sm btn-comm" data-kana-qnext>${qIdx + 1 >= quizItems.length ? 'Xem kết quả' : 'Chữ tiếp →'}</button>
                      </div>
                    </div>`
                  : ''
              }
            </section>
          `;
        }
      } else if (tab === 'duration') {
        const cur = durQuestions[durIdx];
        mainHtml = `
          <section class="clay-card" data-ja-duration-drill style="padding:20px;margin-bottom:16px;">
            <div style="margin-bottom:10px;">
              <h2 style="margin:0 0 4px;font-size:18px;color:var(--ac-ink);">Drill L1 Người Việt: Độ dài là nghĩa (Trường âm & Âm ngắt っ)</h2>
              <div style="font-size:13px;color:var(--ac-muted);">Bước 1: Nghe chọn nghĩa đúng (ẩn nhịp phách mora) → Bước 2: Mở nhịp phách mora (● — ◌) & đọc nối tiếp so độ dài sóng âm.</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
              <button type="button" class="btn btn-sm ${durFocus === 'all' ? 'btn-comm' : 'btn-soft'}" data-ja-dur-focus="all">Tất cả (ー & っ)</button>
              <button type="button" class="btn btn-sm ${durFocus === 'long-vowel' ? 'btn-comm' : 'btn-soft'}" data-ja-dur-focus="long-vowel">Trường âm (ー / おう)</button>
              <button type="button" class="btn btn-sm ${durFocus === 'geminate' ? 'btn-comm' : 'btn-soft'}" data-ja-dur-focus="geminate">Âm ngắt (っ / ッ)</button>
            </div>
            ${
              durDone
                ? `<div style="text-align:center;padding:18px 10px;">
                    <div style="font-size:18px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Hoàn thành lượt luyện Độ dài tiếng Nhật!</div>
                    <div style="font-size:14px;color:var(--ac-muted);margin-bottom:14px;">Nghe phân biệt đúng ${durScore}/${durQuestions.length} câu.</div>
                    <button type="button" class="btn btn-sm btn-comm" data-ja-dur-restart>Luyện bộ 6 câu mới</button>
                  </div>`
                : cur
                  ? `<div>
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                        <span class="yw-room-pill">Câu ${durIdx + 1}/${durQuestions.length} · ${escapeHtml(cur.featureLabelVi)}</span>
                        <span style="font-size:13px;font-weight:800;color:var(--ac-brand-text);">Đúng: ${durScore}</span>
                      </div>
                      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px;">
                        <button type="button" class="btn btn-sm btn-listen" data-ja-dur-play="1">${UI_STROKE_ICONS.soundOn} Nghe giọng Tokyo</button>
                        <button type="button" class="btn btn-sm btn-soft" data-ja-dur-play="0.75">Nghe chậm 0,75×</button>
                        <span style="font-size:12.5px;color:var(--ac-muted);">Nghe kỹ trường âm / nhịp nín hơi rồi chọn đáp án đúng:</span>
                      </div>
                      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:12px;">
                        ${cur.options
                          .map((opt) => {
                            const cls = durAns
                              ? opt.isCorrect
                                ? 'is-correct'
                                : durAns.wordId === opt.wordId
                                  ? 'is-wrong'
                                  : ''
                              : '';
                            return `
                              <button type="button" class="yw-match-card ${cls}" data-ja-dur-pick="${escapeHtml(opt.wordId)}" ${durAns ? 'disabled' : ''} style="padding:10px 12px;">
                                <span style="font-size:15px;font-weight:800;color:var(--ac-ink);">${escapeHtml(opt.meaningVi)}</span>
                                ${durAns ? `<span lang="ja" class="ja-text" style="font-size:16px;font-weight:800;color:var(--ac-brand-text);">${getJapaneseFuriganaEnabled() ? renderJapaneseRubyHtml(opt.text, opt.reading) : escapeHtml(opt.text)}</span>` : ''}
                                ${durAns ? `<span data-ja-mora-pattern style="font-size:12px;font-weight:800;color:var(--ac-ink-2);">${escapeHtml(opt.moraPattern)} (${opt.moraCount} phách)</span>` : ''}
                              </button>
                            `;
                          })
                          .join('')}
                      </div>
                      ${
                        durAns
                          ? `<div data-ja-dur-feedback style="padding:11px 13px;border-radius:12px;background:${durAns.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};margin-bottom:10px;">
                              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                                <strong style="font-size:14px;color:var(--ac-ink);">${durAns.ok ? 'Chuẩn xác!' : 'Đáp án đúng:'} <span lang="ja" class="ja-text">${getJapaneseFuriganaEnabled() ? renderJapaneseRubyHtml(cur.target.text, cur.target.reading) : escapeHtml(cur.target.text)}</span> · Nhịp: <span data-ja-target-mora>${escapeHtml(cur.target.moraPattern)}</span> (${cur.target.moraCount} phách)</strong>
                                <button type="button" class="btn btn-sm btn-comm" data-ja-dur-next>${durIdx + 1 >= durQuestions.length ? 'Hoàn thành' : 'Câu tiếp →'}</button>
                              </div>
                              <div style="font-size:12.5px;color:var(--ac-ink-2);">Mẹo: ${escapeHtml(cur.tipVi)}</div>
                            </div>
                            <div data-ja-dur-waveform-host></div>`
                          : ''
                      }
                    </div>`
                  : `<div style="font-size:13px;color:var(--ac-muted);">Không tìm thấy câu hỏi cho bộ lọc hiện tại.</div>`
            }
          </section>

          <section class="clay-card" style="padding:18px;">
            <h3 style="margin:0 0 8px;font-size:16px;color:var(--ac-ink);">7 Cặp tối thiểu độ dài kinh điển (Chặng 1–3 · chạm để nghe)</h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;">
              ${CURATED_JA_DURATION_MINIMAL_PAIRS.map(
                (pair) => `
                <div style="padding:11px 12px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
                    <button type="button" class="btn btn-sm btn-soft" data-kana-speak="${escapeHtml(pair.shortForm.reading)}" style="display:flex;flex-direction:column;align-items:center;padding:6px;">
                      <strong lang="ja" class="ja-text">${escapeHtml(pair.shortForm.text)}</strong>
                      <span style="font-size:11px;color:var(--ac-brand-text);">${escapeHtml(pair.shortForm.moraPattern)}</span>
                      <span style="font-size:11px;color:var(--ac-muted);">${escapeHtml(pair.shortForm.meaningVi)}</span>
                    </button>
                    <button type="button" class="btn btn-sm btn-soft" data-kana-speak="${escapeHtml(pair.longForm.reading)}" style="display:flex;flex-direction:column;align-items:center;padding:6px;">
                      <strong lang="ja" class="ja-text">${escapeHtml(pair.longForm.text)}</strong>
                      <span style="font-size:11px;color:#BE123C;">${escapeHtml(pair.longForm.moraPattern)}</span>
                      <span style="font-size:11px;color:var(--ac-muted);">${escapeHtml(pair.longForm.meaningVi)}</span>
                    </button>
                  </div>
                  <div style="font-size:11.5px;color:var(--ac-ink-2);line-height:1.4;">${escapeHtml(pair.tipVi)}</div>
                </div>
              `,
              ).join('')}
            </div>
          </section>
        `;
      }

      body.innerHTML = `
        <div style="margin-bottom:16px;">
          <h1 style="margin:0 0 4px;font-size:22px;font-weight:800;color:var(--ac-ink);">Bảng Chữ Tiếng Nhật (Hiragana & Katakana)</h1>
          <div style="font-size:14px;color:var(--ac-muted);">Trọn bộ 46 Hiragana · 46 Katakana · Biến âm · Chia thể & Độ dài trường âm/âm ngắt.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          <button type="button" class="btn btn-sm ${tab === 'hiragana' ? 'btn-comm' : 'btn-soft'}" data-k-tab="hiragana">1. 46 Hiragana (あ)</button>
          <button type="button" class="btn btn-sm ${tab === 'katakana' ? 'btn-comm' : 'btn-soft'}" data-k-tab="katakana">2. 46 Katakana (ア)</button>
          <button type="button" class="btn btn-sm ${tab === 'modifiers' ? 'btn-comm' : 'btn-soft'}" data-k-tab="modifiers">3. Biến âm & Âm ghép</button>
          <button type="button" class="btn btn-sm ${tab === 'verbs' ? 'btn-comm' : 'btn-soft'}" data-k-tab="verbs">4. Chia thể động từ</button>
          <button type="button" class="btn btn-sm ${tab === 'quiz' ? 'btn-comm' : 'btn-soft'}" data-k-tab="quiz">5. Kiểm tra 10 chữ</button>
          <button type="button" class="btn btn-sm ${tab === 'duration' ? 'btn-comm' : 'btn-soft'}" data-k-tab="duration">6. Độ dài là nghĩa</button>
        </div>
        ${mainHtml}
      `;

      jaWfCleanup?.();
      jaWfCleanup = null;
      if (tab === 'duration' && durAns && durQuestions[durIdx]) {
        const wfHost = body.querySelector<HTMLElement>('[data-ja-dur-waveform-host]');
        const cur = durQuestions[durIdx];
        if (wfHost) {
          jaWfCleanup = mountShadowingWaveformOverlay(wfHost, {
            lang: 'ja',
            targetText: cur.target.reading || cur.target.text,
            audio:
              cur.target.audio ||
              resolvePackagedAudioPath('ja', cur.target.text) ||
              resolvePackagedAudioPath('ja', cur.target.reading || ''),
            durationNoteVi: `Nhịp phách mục tiêu: ${cur.target.moraPattern} (${cur.target.moraCount} phách) — so độ dài thanh sóng dưới với mẫu!`,
          });
        }
      }

      body.querySelectorAll<HTMLElement>('[data-k-tab]').forEach((b) => {
        b.addEventListener('click', () => {
          tab = b.dataset.kTab as typeof tab;
          if (tab === 'duration') ensureJaDurDrillInitialized();
          if (tab === 'katakana' && HIRAGANA_46.includes(selectedKana)) selectedKana = KATAKANA_46[0];
          if (tab === 'hiragana' && KATAKANA_46.includes(selectedKana)) selectedKana = HIRAGANA_46[0];
          renderKana();
        });
      });
      const playKanaWithFeedback = (btn: HTMLButtonElement | null, txt: string, rate: number) => {
        const wasPlaying = Boolean(btn && btn.dataset.audioPlaying === '1');
        body.querySelectorAll<HTMLElement>('[data-kana-speak],[data-kana-speak-slow]').forEach((el) => {
          el.removeAttribute('data-audio-playing');
        });
        stopLangSpeech();
        audioService.stop();
        if (wasPlaying) return;
        const explicit = resolvePackagedAudioPath('ja', txt);
        if (btn) {
          btn.dataset.audioPlaying = '1';
          window.setTimeout(() => btn.removeAttribute('data-audio-playing'), 2600);
        }
        speakLangText('ja', txt, rate, () => btn?.removeAttribute('data-audio-playing'), undefined, explicit);
      };
      body.querySelectorAll<HTMLElement>('[data-pick-kana]').forEach((b) => {
        b.addEventListener('click', () => {
          const found = allKana.find((x) => x.kana === b.dataset.pickKana);
          if (found) {
            selectedKana = found;
            // GỐC 1: Chạm nghe bảng Kana không tự cộng tiến độ/nhiệm vụ/Ngọc
            stopLangSpeech();
            audioService.stop();
            const explicit = resolvePackagedAudioPath('ja', found.kana);
            speakLangText('ja', found.kana, 0.9, undefined, undefined, explicit);
            renderKana();
          }
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-kana-speak]').forEach((b) => {
        b.addEventListener('click', () => {
          playKanaWithFeedback(b, b.dataset.kanaSpeak ?? '', 0.9);
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-kana-speak-slow]').forEach((b) => {
        b.addEventListener('click', () => {
          playKanaWithFeedback(b, b.dataset.kanaSpeakSlow ?? '', 0.68);
        });
      });
      body.querySelectorAll<HTMLElement>('[data-kana-qpick]').forEach((b) => {
        b.addEventListener('click', () => {
          if (qAns) return;
          const picked = b.dataset.kanaQpick ?? '';
          if (qEliminated.includes(picked)) return;
          const ok = picked === quizItems[qIdx].romaji;
          if (ok) {
            if (qEliminated.length === 0) qScore += 1;
            markLangSymbolMastered('ja', quizItems[qIdx].kana);
            audioService.playSfx('ok');
            qRetryHint = '';
            qAns = { picked, ok: true };
            renderKana();
            return;
          }
          audioService.playSfx('err');
          qEliminated = [...qEliminated, picked];
          // Cho chọn lại lần 1 mà chưa lộ đáp án; sai lần 2 mới hiện đáp án đúng
          if (qEliminated.length < 2) {
            qRetryHint = `Chưa đúng ("${picked}") — bạn nghe lại âm đọc và thử chọn lại nhé!`;
            renderKana();
            return;
          }
          qRetryHint = '';
          qAns = { picked, ok: false };
          renderKana();
        });
      });
      body.querySelector('[data-kana-qnext]')?.addEventListener('click', () => {
        if (qIdx + 1 >= quizItems.length) {
          qDone = true;
          if (qScore > 0) confetti({ particleCount: 60, spread: 70, origin: { y: 0.65 } });
          void recordStudyActivity({
            xpEarned: qScore > 0 ? Math.max(15, qScore * 4) : 0,
            gemsEarned: qScore > 0 ? undefined : 0,
            source: 'lab',
            activityKey: 'lab:ja-kana',
          });
          renderKana();
          return;
        }
        qIdx += 1;
        qAns = null;
        qEliminated = [];
        qRetryHint = '';
        renderKana();
      });
      body.querySelector('[data-kana-restart]')?.addEventListener('click', () => {
        quizItems = shuffleWithSeed(allKana, Date.now() % 1000).slice(0, 10);
        qIdx = 0;
        qScore = 0;
        qAns = null;
        qEliminated = [];
        qRetryHint = '';
        qAns = null;
        qDone = false;
        renderKana();
      });
      body.querySelectorAll<HTMLElement>('[data-ja-dur-focus]').forEach((b) => {
        b.addEventListener('click', () => {
          rebuildJaDurDrill((b.dataset.jaDurFocus ?? 'all') as 'all' | 'long-vowel' | 'geminate');
          renderKana();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-ja-dur-play]').forEach((b) => {
        b.addEventListener('click', () => {
          const cur = durQuestions[durIdx];
          if (!cur) return;
          const rate = Number(b.dataset.jaDurPlay) || 1;
          if (cur.target.audio) {
            void audioService.play(cur.target.audio, rate).then((ok) => {
              if (!ok) speakLangText('ja', cur.target.reading || cur.target.text, rate);
            });
            return;
          }
          speakLangText('ja', cur.target.reading || cur.target.text, rate);
        });
      });
      body.querySelectorAll<HTMLElement>('[data-ja-dur-pick]').forEach((b) => {
        b.addEventListener('click', () => {
          if (durAns || !durQuestions[durIdx]) return;
          const wid = b.dataset.jaDurPick ?? '';
          const ok = wid === durQuestions[durIdx].target.wordId;
          if (ok) {
            durScore += 1;
            audioService.playSfx('ok');
          } else {
            audioService.playSfx('err');
          }
          durAns = { wordId: wid, ok };
          renderKana();
        });
      });
      body.querySelector('[data-ja-dur-next]')?.addEventListener('click', () => {
        if (durIdx + 1 >= durQuestions.length) {
          durDone = true;
          audioService.playSfx('cheer');
        } else {
          durIdx += 1;
          durAns = null;
        }
        renderKana();
      });
      body.querySelector('[data-ja-dur-restart]')?.addEventListener('click', () => {
        rebuildJaDurDrill(durFocus);
        renderKana();
      });
    };

    renderKana();
    return () => {
      jaWfCleanup?.();
      jaWfCleanup = null;
      stopLangSpeech();
    };
  }

  // =========================================================================
  // 3. PHÒNG 100 KANJI HÁN–VIỆT + Ô MỄ TỰ CÁCH + TÌM KIẾM + QUIZ (`#/ja/kanji`)
  // =========================================================================
  await preloadLangAudioManifest('ja');
  let kanjiMode: 'study' | 'quiz' = 'study';
  let kanjiFilter: 'all' | 'N5' | 'N4' | 'todo' = 'all';
  let kanjiQuery = '';
  let selectedKanji = JAPANESE_KANJI_CARDS[0];
  let writerInst: ManagedHanziWriter | null = null;
  let writeMsg = 'Tô theo nét mờ để nhớ mặt chữ Kanji & âm Hán–Việt';

  let kjQuiz = shuffleWithSeed(JAPANESE_KANJI_CARDS, 97).slice(0, 10);
  let kjQIdx = 0;
  let kjQScore = 0;
  let kjQAns: { picked: string; ok: boolean } | null = null;
  let kjQDone = false;

  const renderKanji = () => {
    writerInst?.dispose();
    writerInst = null;
    const lp = loadLangProgress('ja');
    const masteredSet = new Set(lp.masteredSymbols);
    const masteredKanjiCount = JAPANESE_KANJI_CARDS.filter((k) => masteredSet.has(k.char)).length;
    const qTrim = kanjiQuery.trim();
    const filteredKanji = JAPANESE_KANJI_CARDS.filter((k) => {
      if (kanjiFilter === 'N5' && k.jlpt !== 'N5') return false;
      if (kanjiFilter === 'N4' && k.jlpt !== 'N4') return false;
      if (kanjiFilter === 'todo' && masteredSet.has(k.char)) return false;
      if (!qTrim) return true;
      return (
        k.char.includes(qTrim) ||
        matchesAccentInsensitive(k.hanViet, qTrim) ||
        matchesAccentInsensitive(k.meaningVi, qTrim) ||
        matchesAccentInsensitive(k.onyomi, qTrim) ||
        matchesAccentInsensitive(k.kunyomi, qTrim) ||
        matchesAccentInsensitive(k.radicalVi, qTrim)
      );
    });

    const topHeader = `
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
        <div>
          <h1 style="margin:0 0 4px;font-size:22px;font-weight:800;color:var(--ac-ink);">Phòng 100 Kanji & Âm Hán–Việt (Chặng 1–3)</h1>
          <div style="font-size:14px;color:var(--ac-muted);">Học Kanji nhanh gấp 3 lần bằng âm Hán–Việt kết hợp Onyomi, Kunyomi, ô Mễ Tự Cách và kiểm tra phản xạ.</div>
        </div>
        <span class="yw-room-pill">Đã nắm ${masteredKanjiCount}/${JAPANESE_KANJI_CARDS.length} chữ</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
        <button type="button" class="btn btn-sm ${kanjiMode === 'study' ? 'btn-comm' : 'btn-soft'}" data-kj-mode="study">1. Học & Viết 100 chữ</button>
        <button type="button" class="btn btn-sm ${kanjiMode === 'quiz' ? 'btn-comm' : 'btn-soft'}" data-kj-mode="quiz">2. Kiểm tra Kanji – Hán Việt (10 câu)</button>
      </div>
    `;

    if (kanjiMode === 'quiz') {
      let quizHtml = '';
      if (kjQDone) {
        quizHtml = `
          <section class="clay-card" style="padding:30px;text-align:center;max-width:540px;margin:0 auto;">
            <div style="margin-bottom:10px;"><span class="yw-room-pill">Hoàn thành</span></div>
            <h2 style="margin:0 0 8px;">Hoàn thành Kiểm tra 10 chữ Kanji!</h2>
            <p style="font-size:16px;font-weight:700;color:var(--ac-ink-2);margin:0 0 18px;">Đúng ${kjQScore}/${kjQuiz.length} chữ · +${Math.max(15, kjQScore * 5)} XP</p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-comm" data-kj-qrestart>Làm bộ 10 chữ mới</button>
              <button type="button" class="btn btn-soft" data-kj-mode="study">Về bảng 100 chữ</button>
            </div>
          </section>
        `;
      } else {
        const cur = kjQuiz[kjQIdx];
        const opts = shuffleWithSeed(
          [cur, ...shuffleWithSeed(JAPANESE_KANJI_CARDS.filter((x) => x.char !== cur.char), kjQIdx * 23 + 7).slice(0, 3)],
          kjQIdx * 37 + 11,
        );
        quizHtml = `
          <section class="clay-card" style="padding:26px;max-width:600px;margin:0 auto;text-align:center;">
            <div style="display:flex;justify-content:space-between;margin-bottom:12px;">
              <span class="yw-room-pill">Chữ ${kjQIdx + 1}/${kjQuiz.length} · ${cur.jlpt === 'N5' ? 'Cơ bản (Chặng 1–2)' : 'Mở rộng (Chặng 3)'}</span>
              <span style="font-weight:800;color:var(--ac-brand-text);">Đúng: ${kjQScore}</span>
            </div>
            <div lang="ja" class="ja-text" style="font-size:78px;line-height:1.15;color:var(--ac-ink);margin:8px 0;">${escapeHtml(cur.char)}</div>
            ${
              kjQAns
                ? `<div style="font-size:13.5px;color:var(--ac-muted);margin-bottom:10px;">${escapeHtml(cur.radicalVi)} · On: ${escapeHtml(cur.onyomi)}</div>
                   <button type="button" class="btn btn-sm btn-listen" data-kj-speak="${escapeHtml(cur.compounds[0]?.word ?? cur.char)}" style="margin-bottom:18px;">Nghe từ mẫu</button>`
                : `<div data-kj-quiz-blind style="font-size:13.5px;color:var(--ac-muted);margin-bottom:18px;">Chọn đúng âm Hán–Việt &amp; nghĩa tiếng Việt của chữ Kanji trên (bộ thủ &amp; âm đọc sẽ hiện sau khi trả lời).</div>`
            }
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
              ${opts
                .map(
                  (o) => `
                  <button type="button" class="yw-match-card ${kjQAns && o.char === cur.char ? 'is-correct' : kjQAns && kjQAns.picked === o.char && !kjQAns.ok ? 'is-wrong' : ''}" data-kj-qpick="${escapeHtml(o.char)}" ${kjQAns ? 'disabled' : ''}>
                    <span style="font-size:15px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(o.hanViet)}</span>
                    <span style="font-size:14px;font-weight:700;color:var(--ac-ink);">${escapeHtml(o.meaningVi)}</span>
                  </button>
                `,
                )
                .join('')}
            </div>
            ${
              kjQAns
                ? `<div style="margin-top:16px;padding:12px 14px;border-radius:14px;background:${kjQAns.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;">
                    <div style="font-size:13.5px;font-weight:700;">${kjQAns.ok ? 'Chính xác!' : 'Đáp án:'} ${escapeHtml(cur.char)} (${escapeHtml(cur.hanViet)}) = ${escapeHtml(cur.meaningVi)}</div>
                    <button type="button" class="btn btn-sm btn-comm" data-kj-qnext>${kjQIdx + 1 >= kjQuiz.length ? 'Xem kết quả' : 'Chữ tiếp →'}</button>
                  </div>`
                : ''
            }
          </section>
        `;
      }

      body.innerHTML = `${topHeader}${quizHtml}`;
      body.querySelectorAll<HTMLElement>('[data-kj-mode]').forEach((b) => {
        b.addEventListener('click', () => {
          kanjiMode = b.dataset.kjMode as 'study' | 'quiz';
          renderKanji();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-kj-speak]').forEach((b) => {
        b.addEventListener('click', () => speakLangText('ja', b.dataset.kjSpeak ?? '', 0.92));
      });
      body.querySelectorAll<HTMLElement>('[data-kj-qpick]').forEach((b) => {
        b.addEventListener('click', () => {
          if (kjQAns) return;
          const picked = b.dataset.kjQpick ?? '';
          const ok = picked === kjQuiz[kjQIdx].char;
          if (ok) {
            kjQScore += 1;
            markLangSymbolMastered('ja', kjQuiz[kjQIdx].char);
            audioService.playSfx('ok');
          } else {
            audioService.playSfx('err');
          }
          kjQAns = { picked, ok };
          renderKanji();
        });
      });
      body.querySelector('[data-kj-qnext]')?.addEventListener('click', () => {
        if (kjQIdx + 1 >= kjQuiz.length) {
          kjQDone = true;
          if (kjQScore > 0) confetti({ particleCount: 65, spread: 72, origin: { y: 0.65 } });
          void recordStudyActivity({
            xpEarned: kjQScore > 0 ? Math.max(15, kjQScore * 5) : 0,
            gemsEarned: kjQScore > 0 ? undefined : 0,
            source: 'lab',
            activityKey: 'lab:ja-kanji',
          });
          renderKanji();
          return;
        }
        kjQIdx += 1;
        kjQAns = null;
        renderKanji();
      });
      body.querySelector('[data-kj-qrestart]')?.addEventListener('click', () => {
        kjQuiz = shuffleWithSeed(JAPANESE_KANJI_CARDS, Date.now() % 10000).slice(0, 10);
        kjQIdx = 0;
        kjQScore = 0;
        kjQAns = null;
        kjQDone = false;
        renderKanji();
      });
      return;
    }

    body.innerHTML = `
      ${topHeader}

      <section class="clay-card" style="padding:22px;margin-bottom:18px;">
        <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start;">
          <div style="display:flex;flex-direction:column;align-items:center;gap:10px;">
            <div data-ja-hw class="ac-mizige"></div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm btn-listen" data-kj-speak="${escapeHtml(selectedKanji.char)}">Nghe âm</button>
              <button type="button" class="btn btn-sm btn-soft" data-kj-anim>Xem nét</button>
              <button type="button" class="btn btn-sm btn-soft" data-kj-reset>Viết lại</button>
            </div>
          </div>

          <div style="flex:1;min-width:240px;">
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <span class="yw-room-pill">${selectedKanji.jlpt === 'N5' ? 'Cơ bản (Chặng 1–2)' : 'Mở rộng (Chặng 3)'}</span>
              <span class="chip">Hán–Việt: <strong>${escapeHtml(selectedKanji.hanViet)}</strong></span>
              <span class="chip">${escapeHtml(selectedKanji.radicalVi)}</span>
            </div>
            <div style="display:flex;align-items:baseline;gap:12px;margin-bottom:8px;">
              <span lang="ja" class="ja-text" style="font-size:48px;">${escapeHtml(selectedKanji.char)}</span>
              <span style="font-size:19px;font-weight:800;color:var(--ac-ink);">${escapeHtml(selectedKanji.meaningVi)}</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
              <div style="padding:9px 12px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
                <div style="font-size:11.5px;font-weight:700;color:var(--ac-muted);">Âm On (Onyomi)</div>
                <div style="font-size:15px;font-weight:800;color:var(--ac-ink);">${escapeHtml(selectedKanji.onyomi)}</div>
              </div>
              <div style="padding:9px 12px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
                <div style="font-size:11.5px;font-weight:700;color:var(--ac-muted);">Âm Kun (Kunyomi)</div>
                <div style="font-size:15px;font-weight:800;color:var(--ac-ink);">${escapeHtml(selectedKanji.kunyomi)}</div>
              </div>
            </div>
            <div style="font-size:13px;font-weight:700;color:var(--ac-muted);margin-bottom:6px;">Từ ghép thông dụng (chạm để nghe):</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
              ${selectedKanji.compounds
                .map(
                  (c) => `
                  <button type="button" class="btn btn-sm btn-soft" data-kj-speak="${escapeHtml(c.word)}">
                    <strong lang="ja" class="ja-text">${getJapaneseFuriganaEnabled() ? renderJapaneseRubyHtml(c.word, c.reading) : escapeHtml(c.word)}</strong> · ${escapeHtml(c.vi)}
                  </button>
                `,
                )
                .join('')}
            </div>
            <div data-kj-status style="padding:10px 12px;border-radius:11px;background:var(--ac-brand-soft);border-left:3.5px solid var(--ac-brand);font-size:13.5px;font-weight:700;color:var(--ac-brand-text);">
              ${escapeHtml(writeMsg)}
            </div>
          </div>
        </div>
      </section>

      <section class="clay-card" style="padding:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <h2 style="margin:0;font-size:16.5px;color:var(--ac-ink);">Kho Kanji cốt lõi (<span data-kj-count>${filteredKanji.length}</span>/${JAPANESE_KANJI_CARDS.length} chữ)</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${(
              [
                ['all', 'Tất cả'],
                ['N5', 'Cơ bản (Chặng 1–2)'],
                ['N4', 'Mở rộng (Chặng 3)'],
                ['todo', 'Chưa thuộc'],
              ] as const
            )
              .map(
                ([fId, fLbl]) =>
                  `<button type="button" class="btn btn-sm ${kanjiFilter === fId ? 'btn-comm' : 'btn-soft'}" data-kj-filter="${fId}" style="padding:4px 10px;font-size:12px;">${fLbl}</button>`,
              )
              .join('')}
          </div>
        </div>
        <input type="search" data-kj-search value="${escapeHtml(kanjiQuery)}" placeholder="Tìm theo chữ Kanji, âm Hán–Việt (vd: NHẬT, HỌC) hoặc nghĩa Việt…" style="width:100%;box-sizing:border-box;padding:9px 13px;border-radius:12px;border:2px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;font-weight:600;margin-bottom:12px;" />
        <div data-kj-list-container>
        ${
          filteredKanji.length === 0
            ? `<div data-kj-empty-state role="status" style="padding:18px 14px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px dashed var(--ac-border);text-align:center;font-size:13.5px;color:var(--ac-muted);font-weight:700;">
                Không tìm thấy chữ Kanji nào khớp “${escapeHtml(kanjiQuery.trim())}”. Hãy thử từ khóa khác hoặc đổi bộ lọc nhé.
              </div>`
            : `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:8px;">
                ${filteredKanji
                  .map(
                    (k) => `
                  <button type="button" class="yw-match-card ${k.char === selectedKanji.char ? 'is-selected' : ''}" data-pick-kj="${escapeHtml(k.char)}" style="min-height:74px;padding:8px 6px;">
                    <span lang="ja" class="ja-text" style="font-size:28px;">${escapeHtml(k.char)}</span>
                    <span style="font-size:11px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(k.hanViet)}</span>
                    ${masteredSet.has(k.char) ? `<span style="width:6px;height:6px;border-radius:50%;background:#10B981;"></span>` : ''}
                  </button>
                `,
                  )
                  .join('')}
              </div>`
        }
        </div>
      </section>
    `;

    // Mount HanziWriter dùng kho stroke cục bộ `/strokes/<char>.json` (có fallback Shinjitai & lỗi async!)
    const KANJI_STROKE_FALLBACK: Record<string, string> = {
      '飲': '饮',
      '聞': '闻',
      '読': '读',
      '書': '书',
      '電': '电',
      '気': '气',
    };
    const hwEl = body.querySelector<HTMLElement>('[data-ja-hw]');
    if (hwEl) {
      const strokeChar = KANJI_STROKE_FALLBACK[selectedKanji.char] ?? selectedKanji.char;
      const renderStaticFallback = () => {
        hwEl.innerHTML = `
          <div style="position:relative;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;">
            <span lang="ja" class="ja-text" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:144px;line-height:1;font-weight:700;color:#64748B;opacity:0.25;pointer-events:none;user-select:none;">${escapeHtml(selectedKanji.char)}</span>
            <canvas data-kj-fallback-canvas width="244" height="244" style="position:relative;z-index:1;width:100%;height:100%;touch-action:none;cursor:crosshair;"></canvas>
            <button type="button" class="btn btn-sm btn-comm" data-kj-mark-done style="position:absolute;bottom:6px;z-index:2;padding:4px 10px;font-size:11.5px;">Đánh dấu đã nhớ</button>
          </div>
        `;
        const canvas = hwEl.querySelector<HTMLCanvasElement>('[data-kj-fallback-canvas]');
        const ctx = canvas?.getContext?.('2d');
        if (canvas && ctx) {
          ctx.strokeStyle = '#2563EB';
          ctx.lineWidth = 8;
          ctx.lineCap = 'round';
          let drawing = false;
          const pt = (ev: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();
            return { x: ((ev.clientX - rect.left) * canvas.width) / Math.max(1, rect.width), y: ((ev.clientY - rect.top) * canvas.height) / Math.max(1, rect.height) };
          };
          canvas.addEventListener('pointerdown', (ev) => {
            drawing = true;
            const p = pt(ev);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
          });
          canvas.addEventListener('pointermove', (ev) => {
            if (!drawing) return;
            const p = pt(ev);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          });
          const endDraw = () => {
            drawing = false;
          };
          canvas.addEventListener('pointerup', endDraw);
          canvas.addEventListener('pointerleave', endDraw);
        }
        hwEl.querySelector('[data-kj-mark-done]')?.addEventListener('click', () => {
          markLangSymbolMastered('ja', selectedKanji.char);
          writeMsg = `Đã ghi nhận thuộc chữ "${selectedKanji.char}" (${selectedKanji.hanViet})!`;
          audioService.playSfx('ok');
          renderKanji();
        });
      };
      try {
        writerInst = createManagedHanziWriter({
          targetEl: hwEl,
          char: strokeChar,
          size: 244,
          padding: 18,
          showOutline: true,
          strokeColor: '#0F172A',
          radicalColor: '#BE123C',
          outlineColor: '#64748B',
          highlightColor: '#BE123C',
          drawingColor: '#2563EB',
          onMistake: (st) => {
            audioService.playSfx('err');
            const stEl = body.querySelector<HTMLElement>('[data-kj-status]');
            if (stEl) stEl.textContent = `✕ Sai nét hoặc sai hướng (lỗi ${st.mistakesOnStroke}) — vẽ lại đúng nét mờ!`;
          },
          onCorrectStroke: (st) => {
            const stEl = body.querySelector<HTMLElement>('[data-kj-status]');
            if (stEl) stEl.textContent = `✓ Chuẩn nét! Còn ${st.strokesRemaining} nét nữa.`;
          },
          onComplete: () => {
            markLangSymbolMastered('ja', selectedKanji.char);
            writeMsg = `Xuất sắc! Đã viết hoàn chỉnh chữ "${selectedKanji.char}" (${selectedKanji.hanViet}).`;
            audioService.playSfx('ok');
            const stEl = body.querySelector<HTMLElement>('[data-kj-status]');
            if (stEl) stEl.textContent = writeMsg;
          },
          onLoadError: () => {
            writerInst = null;
            renderStaticFallback();
          },
        });
      } catch {
        renderStaticFallback();
      }
    }

    body.querySelectorAll<HTMLElement>('[data-kj-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        kanjiMode = b.dataset.kjMode as 'study' | 'quiz';
        renderKanji();
      });
    });
    body.querySelectorAll<HTMLElement>('[data-kj-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        kanjiFilter = b.dataset.kjFilter as typeof kanjiFilter;
        renderKanji();
      });
    });
    const speakKanjiCardReading = (card: (typeof JAPANESE_KANJI_CARDS)[number]) => {
      const directMp3 = resolvePackagedAudioPath('ja', card.char);
      if (directMp3) {
        speakLangText('ja', card.char, 0.92, undefined, undefined, directMp3);
        return;
      }
      const kata2hira = (s: string) => s.replace(/[\u30A1-\u30F6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
      const readingCandidates = [
        ...card.kunyomi.split(/[·・、,/]/).map((x) => x.replace(/[()（）—\-\s]/g, '')),
        ...card.onyomi.split(/[·・、,/]/).map((x) => kata2hira(x.replace(/[()（）—\-\s]/g, ''))),
      ].filter(Boolean);
      for (const r of readingCandidates) {
        const mp3 = resolvePackagedAudioPath('ja', r);
        if (mp3) {
          speakLangText('ja', r, 0.92, undefined, undefined, mp3);
          return;
        }
      }
      speakLangText('ja', card.char, 0.92);
    };
    const bindPickKj = (scope: ParentNode) => {
      scope.querySelectorAll<HTMLElement>('[data-pick-kj]').forEach((b) => {
        b.addEventListener('click', () => {
          const found = JAPANESE_KANJI_CARDS.find((x) => x.char === b.dataset.pickKj);
          if (found) {
            selectedKanji = found;
            writeMsg = `Sẵn sàng viết chữ "${found.char}" (${found.hanViet})!`;
            speakKanjiCardReading(found);
            renderKanji();
          }
        });
      });
    };
    const updateKjListOnly = () => {
      const container = body.querySelector<HTMLElement>('[data-kj-list-container]');
      if (!container) return;
      const qTrim = kanjiQuery.trim();
      const nextFiltered = JAPANESE_KANJI_CARDS.filter((k) => {
        if (kanjiFilter === 'N5' && k.jlpt !== 'N5') return false;
        if (kanjiFilter === 'N4' && k.jlpt !== 'N4') return false;
        if (kanjiFilter === 'todo' && masteredSet.has(k.char)) return false;
        if (!qTrim) return true;
        return (
          matchesAccentInsensitive(k.char, qTrim) ||
          matchesAccentInsensitive(k.hanViet, qTrim) ||
          matchesAccentInsensitive(k.meaningVi, qTrim) ||
          matchesAccentInsensitive(k.onyomi, qTrim) ||
          matchesAccentInsensitive(k.kunyomi, qTrim)
        );
      });
      const countEl = body.querySelector<HTMLElement>('[data-kj-count]');
      if (countEl) countEl.textContent = String(nextFiltered.length);
      container.innerHTML =
        nextFiltered.length === 0
          ? `<div data-kj-empty-state role="status" style="padding:18px 14px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px dashed var(--ac-border);text-align:center;font-size:13.5px;color:var(--ac-muted);font-weight:700;">
              Không tìm thấy chữ Kanji nào khớp “${escapeHtml(qTrim)}”. Hãy thử từ khóa khác hoặc đổi bộ lọc nhé.
            </div>`
          : `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:8px;">
              ${nextFiltered
                .map(
                  (k) => `
                <button type="button" class="yw-match-card ${k.char === selectedKanji.char ? 'is-selected' : ''}" data-pick-kj="${escapeHtml(k.char)}" style="min-height:74px;padding:8px 6px;">
                  <span lang="ja" class="ja-text" style="font-size:28px;">${escapeHtml(k.char)}</span>
                  <span style="font-size:11px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(k.hanViet)}</span>
                  ${masteredSet.has(k.char) ? `<span style="width:6px;height:6px;border-radius:50%;background:#10B981;"></span>` : ''}
                </button>
              `,
                )
                .join('')}
            </div>`;
      bindPickKj(container);
    };
    const kjInput = body.querySelector<HTMLInputElement>('[data-kj-search]');
    let kjComposing = false;
    kjInput?.addEventListener('compositionstart', () => {
      kjComposing = true;
    });
    kjInput?.addEventListener('compositionend', (e) => {
      kjComposing = false;
      kanjiQuery = (e.target as HTMLInputElement).value;
      updateKjListOnly();
    });
    kjInput?.addEventListener('input', (e) => {
      if (kjComposing || (e as InputEvent).isComposing) return;
      kanjiQuery = (e.target as HTMLInputElement).value;
      updateKjListOnly();
    });
    bindPickKj(body);
    body.querySelectorAll<HTMLElement>('[data-kj-speak]').forEach((b) => {
      b.addEventListener('click', () => {
        const txt = b.dataset.kjSpeak ?? '';
        if (txt === selectedKanji.char) {
          speakKanjiCardReading(selectedKanji);
          return;
        }
        const explicit = resolvePackagedAudioPath('ja', txt);
        speakLangText('ja', txt, 0.92, undefined, undefined, explicit);
      });
    });
    body.querySelector('[data-kj-anim]')?.addEventListener('click', () => {
      if (!writerInst) {
        const stEl = body.querySelector<HTMLElement>('[data-kj-status]');
        if (stEl) stEl.textContent = `Bạn tô trực tiếp lên nét mờ chữ "${selectedKanji.char}" trong khung viết nhé!`;
        return;
      }
      writerInst.animateAndResume(
        () => {
          const stEl = body.querySelector<HTMLElement>('[data-kj-status]');
          if (stEl) stEl.textContent = `Đang chiếu thứ tự nét chữ "${selectedKanji.char}"…`;
        },
        () => {
          const stEl = body.querySelector<HTMLElement>('[data-kj-status]');
          if (stEl) stEl.textContent = `Đến lượt bạn tô theo nét mờ chữ "${selectedKanji.char}"!`;
        },
      );
    });
    body.querySelector('[data-kj-reset]')?.addEventListener('click', () => {
      writeMsg = `Đã xoá mặt viết — bạn tô lại chữ "${selectedKanji.char}" (${selectedKanji.hanViet}) nhé!`;
      renderKanji();
    });
  };

  renderKanji();
  return () => {
    writerInst?.dispose();
    writerInst = null;
    stopLangSpeech();
  };
}
