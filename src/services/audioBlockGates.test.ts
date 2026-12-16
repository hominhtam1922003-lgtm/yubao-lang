import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatPinyinDisplay } from '../utils/pinyinLookup';
import { SW_AUDIO_CACHE_NAME } from '../config/releaseVersion';
import {
  getAudioSourceBadge,
  renderAudioSourceChipHtml,
  resolveLangAudioSource,
  setLangAudioManifestForTest,
} from './langSpeech';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import {
  buildAudioCoverageCensus,
  formatAudioCoverageTable,
  inspectAudioHeaderFiles,
  verifyAudioIntegrity,
  // @ts-expect-error ESM verification script
} from '../../scripts/verify-audio-integrity.mjs';
// @ts-expect-error ESM audio generator & planner script
import { buildFreeTierGenerationPlan, extractLangSpokenCatalog, parseCourseWordTuples } from '../../scripts/generate-lang-audio.mjs';
// @ts-expect-error ESM audio source map script
import { buildAudioSourceMap } from '../../scripts/build-audio-source-map.mjs';
import {
  extractWoff2CmapCodepoints,
  verifyFontGlyphs,
  // @ts-expect-error ESM YL-111 WOFF2 glyph coverage gate
} from '../../scripts/verify-font-glyphs.mjs';
import {
  verifyF0ContourManifests,
  // @ts-expect-error ESM YL-143 offline F0 reference contour manifest gate
} from '../../scripts/extract-zh-f0-contours.mjs';
import {
  extractWaveformPeaks64FromPcm,
  verifyWaveformPeakManifests,
  // @ts-expect-error ESM YL-154(c) offline 64-bar waveform peaks manifest gate
} from '../../scripts/extract-waveform-peaks.mjs';
import {
  checkZhHanVietBackfill,
  checkZhMetadataBackfill,
  loadHanVietLookupMap,
  verifyZhHanVietWordEntry,
  verifyZhMetadataWordEntry,
  // @ts-expect-error ESM YL-150/151 2-way Han-Viet, false friends & metadata gate
} from '../../scripts/verify-zh-backfill.mjs';
import {
  checkGrammarBackfill,
  verifyGrammarSpotlightSpec,
  // @ts-expect-error ESM YL-152 19-topic grammar backfill gate
} from '../../scripts/verify-grammar-backfill.mjs';
import {
  checkZhLatinTextForViolations,
  findGluedPinyinTokensInText,
  findTraditionalCharsOpenCc,
  hasNonstandardErhua,
  verifyAllContentReadings,
  verifyEnGrammarPhoneticCoverage,
  verifyEnIpaEntry,
  verifyEnPhoneticNoVietnamese,
  verifyExerciseOptionsUnique,
  verifyJaRomajiLongO,
  verifyJaRomajiTchi,
  verifyJaKanaRomajiPair,
  verifyZhCardExamplePinyinPair,
  checkZhExampleStageCoverage,
  verifyZhExampleSentenceStageLeak,
  checkEnExampleQualityGate,
  verifyEnExampleSentenceQuality,
  checkJaExampleQualityGate,
  verifyJaExampleSentenceQuality,
  verifyZhFunctionWordStageCeiling,
  verifyZhReadingStageCoverageEntry,
  verifyJaSentenceReading,
  verifyJaVaRowConvention,
  verifyTrackReadingKnownPercentEntry,
  verifyZhNeutralTonePair,
  verifyZhPinyinPair,
  verifyZhSentencePolyphonePinyin,
  verifyZhYiBuCitationPair,
  // @ts-expect-error ESM Tab C reading/phonetics QA gates
} from '../../scripts/verify-content-readings.mjs';
import {
  applyTtsReadingOverrides,
  classifySyllableToneContour,
  computeZhSurfaceTones,
  evaluateAudioCandidate,
  extractF0Track,
  formatGateResultsCsv,
  inspectMp3Buffer,
  measurePcmLoudness,
  promoteAudioIfPassed,
  runGate0Format,
  runGate1TextAndAsr,
  runGate23ToneF0,
  runGate4SpeakingRate,
  runGate5Variants,
  runGate6Loudness,
  validateSpokenSourceText,
  // @ts-expect-error ESM audio QA gate script
} from '../../scripts/audio-qa-gate.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, out);
    else out.push(p);
  }
  return out;
}

/** Synthesize a clean mono PCM Float32Array tone sweep for pure-JS F0 tracker testing. */
function synthPitchContourPcm(hzTimeline: (tRatio: number) => number, durationSec = 0.36, sampleRate = 24000): Float32Array {
  const n = Math.floor(durationSec * sampleRate);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const ratio = i / Math.max(1, n - 1);
    const hz = hzTimeline(ratio);
    const env = Math.min(1, i / 400, (n - 1 - i) / 400);
    phase += (2 * Math.PI * hz) / sampleRate;
    out[i] = 0.5 * env * Math.sin(phase);
  }
  return out;
}

describe('Audio Workstream Gates — DT2-051, DT2-040/YL-037, DT2-013, 5-Layer Gate (YL-049)', () => {
  it('DT2-051: không còn nhãn sai "phát âm bản xứ" trên giao diện nghe + hiển thị đúng nguồn MP3 vs giọng thiết bị', () => {
    const forbiddenLabelPatterns = [
      /phát âm bản xứ/i,
      /âm thanh bản xứ/i,
      /MP3 bản xứ/i,
      /câu bản xứ/i,
      /mẫu bản xứ/i,
      /hội thoại bản xứ/i,
      /câu thoại bản xứ/i,
      /chuẩn bản xứ/i,
      /thu âm MP3 bản xứ/i,
    ];
    const violations: string[] = [];
    for (const file of walkFiles(path.join(ROOT, 'src'))) {
      if (file.includes('.test.')) continue;
      // Only exempt linguistic idiom/subtitle descriptions in englishCourse/foundationCourse (none of which claim audio source)
      const rel = path.relative(ROOT, file).replace(/\\/g, '/');
      if (rel === 'src/data/lang/englishCourse.ts' || rel === 'src/data/foundationCourse.ts') continue;
      const text = fs.readFileSync(file, 'utf8');
      for (const rx of forbiddenLabelPatterns) {
        if (rx.test(text)) violations.push(`${rel} matched ${rx}`);
      }
    }
    expect(violations).toEqual([]);

    // Verify honest dynamic audio source resolution against REAL EN manifest & Stage 3 words
    const enManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/audio/en/manifest.json'), 'utf8')) as Record<
      string,
      string
    >;
    const enStage3 = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/en/stage-3/words.json'), 'utf8')) as {
      words?: { text: string; example?: { target: string } }[];
    };
    const stage3Words = Array.isArray(enStage3) ? enStage3 : (enStage3.words ?? []);
    expect(stage3Words.length).toBeGreaterThan(0);

    setLangAudioManifestForTest('en', enManifest);
    try {
      // Stage 1 & Stage 3 words present in manifest -> packaged-mp3 (100% phủ sau DT2-039)
      const backedKey = stage3Words[0].text;
      expect(resolveLangAudioSource('en', backedKey)).toBe('packaged-mp3');
      const backedChip = renderAudioSourceChipHtml('en', backedKey);
      expect(backedChip).toContain('data-audio-source="packaged-mp3"');
      expect(backedChip).toContain('Giọng mẫu chuẩn');
      expect(backedChip).not.toMatch(/bản xứ/i);

      // Synthetic phrase NOT in manifest -> device-tts (honest fallback label!)
      const unbackedText = '__dt2_051_synthetic_unbacked_phrase__';
      expect(resolveLangAudioSource('en', unbackedText)).toBe('device-tts');
      const deviceChip = renderAudioSourceChipHtml('en', unbackedText);
      expect(deviceChip).toContain('data-audio-source="device-tts"');
      expect(deviceChip).toContain('Giọng thiết bị (TTS)');
      expect(deviceChip).not.toMatch(/bản xứ/i);

      // Explicit audioPath always resolves as packaged-mp3
      expect(resolveLangAudioSource('en', 'anything', 'audio/en/custom.mp3')).toBe('packaged-mp3');
      expect(getAudioSourceBadge('device-tts').isPackagedMp3).toBe(false);
    } finally {
      setLangAudioManifestForTest('en', undefined);
    }
  });

  it('DT2-040 + YL-037 (refs/manifests/orphans + shard ZH + gieo thử MP3 mồ côi & MP3 hỏng): 0 lỗi toàn kho, bắt cứng ca gieo thử', () => {
    // Quét 100% tham chiếu/mồ côi/manifest/độ phủ + 100% header MP3 nhóm ZH (~6.782 file);
    // 2 nhóm EN & JA tách shard riêng bên dưới để chạy song song không bao giờ chạm trần timeout.
    // Trong CI, `npm run qa:audio` vẫn chạy tuần tự 100% toàn kho 16.496+ file trong 1 bước nối tiếp.
    const audit = verifyAudioIntegrity({ root: ROOT, headerBuckets: ['zh'] });
    expect(audit.summary.brokenRefsCount).toBe(0);
    expect(audit.summary.orphanFilesCount).toBe(0);
    expect(audit.summary.invalidMp3sCount).toBe(0);
    expect(audit.summary.invalidManifestKeysCount).toBe(0);
    expect(audit.summary.staleManifestEntriesCount).toBe(0);
    expect(audit.summary.underscoreSpokenItemsCount).toBe(0);
    expect(audit.ok).toBe(true);

    // Regression test: gieo thử 1 MP3 mồ côi + 1 MP3 hỏng header MPEG -> cổng PHẢI ĐỎ ngay lập tức
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-audio-ci-'));
    try {
      fs.mkdirSync(path.join(tmpRoot, 'public/audio/en'), { recursive: true });
      fs.mkdirSync(path.join(tmpRoot, 'content/en/stage-1'), { recursive: true });
      fs.mkdirSync(path.join(tmpRoot, 'src/data/lang'), { recursive: true });

      const sampleMp3 = fs.readFileSync(path.join(ROOT, 'public/audio/teacher-d5c62bd13b3e.mp3'));
      fs.writeFileSync(path.join(tmpRoot, 'public/audio/en/good.mp3'), sampleMp3);
      fs.writeFileSync(path.join(tmpRoot, 'public/audio/en/orphan-junk.mp3'), sampleMp3);
      fs.writeFileSync(path.join(tmpRoot, 'public/audio/en/corrupt-broken.mp3'), Buffer.alloc(512, 0x41));
      fs.writeFileSync(
        path.join(tmpRoot, 'public/audio/en/manifest.json'),
        JSON.stringify({ hello: 'audio/en/good.mp3', world: 'audio/en/corrupt-broken.mp3' }),
      );
      fs.writeFileSync(
        path.join(tmpRoot, 'content/en/stage-1/words.json'),
        JSON.stringify({ words: [{ text: 'hello' }, { text: 'world' }] }),
      );

      const failRes = verifyAudioIntegrity({ root: tmpRoot });
      expect(failRes.ok).toBe(false);
      expect(failRes.summary.orphanFilesCount).toBe(1);
      expect(failRes.orphanFiles).toEqual(['audio/en/orphan-junk.mp3']);
      expect(failRes.summary.invalidMp3sCount).toBe(1);
      expect(failRes.invalidMp3s[0]?.audio).toBe('audio/en/corrupt-broken.mp3');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }, 30_000);

  it('DT2-040 (shard header EN): quét 100% file MP3 tiếng Anh hợp lệ >=200B & chuẩn MPEG header', () => {
    const res = inspectAudioHeaderFiles({ root: ROOT, bucket: 'en' });
    expect(res.totalChecked).toBeGreaterThanOrEqual(4_600);
    expect(res.invalidMp3s).toEqual([]);
  }, 20_000);

  it('DT2-040 (shard header JA + đối chiếu đủ 100% kho): quét 100% file MP3 tiếng Nhật & tổng 3 shard = 100% file trên đĩa', () => {
    const ja = inspectAudioHeaderFiles({ root: ROOT, bucket: 'ja' });
    const allMp3 = walkFiles(path.join(ROOT, 'public/audio')).filter((p) => p.endsWith('.mp3'));
    const enCount = allMp3.filter((p) => p.replace(/\\/g, '/').includes('/audio/en/')).length;
    const jaCount = allMp3.filter((p) => p.replace(/\\/g, '/').includes('/audio/ja/')).length;
    const zhCount = allMp3.length - enCount - jaCount;
    expect(ja.totalChecked).toBe(jaCount);
    expect(ja.totalChecked).toBeGreaterThanOrEqual(5_000);
    expect(ja.invalidMp3s).toEqual([]);
    expect(zhCount + enCount + ja.totalChecked).toBe(ja.totalDiskMp3s);
  }, 20_000);

  it('DT2-013: toàn bộ 15 file điền khuyết đã sinh lại sạch `___`, đạt G0/G4/G5 và đã nâng AUDIO_CACHE lên v3', () => {
    const fixedItems = [
      { file: 'content/tracks/nang-cao/stage-1/lessons.json', id: 'ex-nc-t1n-4', audio: 'audio/teacher-8631b80c1d47.mp3', slow: 'audio/slow-5156933ecc80.mp3', expectedText: '我从事服务工作。' },
      { file: 'content/tracks/nang-cao/stage-1/lessons.json', id: 'ex-nc-t2n-4', audio: 'audio/teacher-a4facffe36ef.mp3', slow: 'audio/slow-a954cd928ff1.mp3', expectedText: '我的水平还不高。' },
      { file: 'content/tracks/nang-cao/stage-1/lessons.json', id: 'ex-nc-t3n-4', audio: 'audio/teacher-405dc2a3607a.mp3', slow: 'audio/slow-826870928911.mp3', expectedText: '请做得清淡一点儿。' },
      { file: 'content/tracks/nang-cao/stage-1/lessons.json', id: 'ex-nc-t4n-4', audio: 'audio/teacher-c7e75db9c6fa.mp3', slow: 'audio/slow-d8b84fc1512f.mp3', expectedText: '售后服务怎么样？' },
      { file: 'content/stage-2/lessons.json', id: 'st2-q1', audio: 'audio/female-28d1a2d58a25.mp3' },
      { file: 'content/stage-2/lessons.json', id: 'st2-q2', audio: 'audio/female-b2ff3781db38.mp3' },
      { file: 'content/stage-3/lessons.json', id: 'st3-q1', audio: 'audio/female-29f0d566ff13.mp3' },
      { file: 'content/stage-3/lessons.json', id: 'st3-q2', audio: 'audio/female-d9a1e0899812.mp3' },
      { file: 'content/tracks/bct/stage-2/lessons.json', id: 'st-bc-2-1', audio: 'audio/female-2f95879a7e95.mp3' },
      { file: 'content/tracks/bct/stage-2/lessons.json', id: 'st-bc-2-5', audio: 'audio/female-b633c3d03694.mp3' },
      { file: 'content/tracks/bct/stage-3/lessons.json', id: 'st-bc-3-1', audio: 'audio/female-f0a9c02d0a82.mp3' },
    ];

    let verifiedMp3Count = 0;
    for (const item of fixedItems) {
      const lessons = JSON.parse(fs.readFileSync(path.join(ROOT, item.file), 'utf8')) as Record<string, unknown>[];
      let found: Record<string, unknown> | null = null;
      for (const l of lessons) {
        for (const arrKey of ['exercises', 'stageTestItems']) {
          const arr = l[arrKey];
          if (Array.isArray(arr)) {
            const hit = arr.find((x: Record<string, unknown>) => x.id === item.id);
            if (hit) found = hit as Record<string, unknown>;
          }
        }
      }
      expect(found, `Missing item ${item.id}`).toBeTruthy();
      const audioText = String(found!.audioText || '');
      expect(audioText.length).toBeGreaterThan(4);
      expect(audioText).not.toMatch(/_{2,}/);
      if (item.expectedText) expect(audioText).toBe(item.expectedText);

      // For stageTestItems, ensure answer is NOT leaked into audioText
      if (item.id.startsWith('st')) {
        const answer = String(found!.answer || '');
        expect(audioText).not.toContain(answer);
      }

      const buf = fs.readFileSync(path.join(ROOT, 'public', item.audio));
      const g0 = runGate0Format({ text: audioText, lang: 'zh', variant: 'normal' }, buf);
      expect(g0.status).toBe('PASS');
      const g4 = runGate4SpeakingRate(
        { text: audioText, lang: 'zh', variant: 'normal' },
        Math.max(0.15, g0.metrics.durationSec - 0.25),
      );
      expect(g4.status).toBe('PASS');
      expect(g4.metrics.sylPerSec).toBeLessThanOrEqual(4.0);
      verifiedMp3Count++;

      if (item.slow) {
        const slowBuf = fs.readFileSync(path.join(ROOT, 'public', item.slow));
        const g0Slow = runGate0Format({ text: audioText, lang: 'zh', variant: 'slow' }, slowBuf);
        expect(g0Slow.status).toBe('PASS');
        const g4Slow = runGate4SpeakingRate(
          { text: audioText, lang: 'zh', variant: 'slow' },
          Math.max(0.15, g0Slow.metrics.durationSec - 0.25),
        );
        expect(g4Slow.status).toBe('PASS');
        const g5 = runGate5Variants(
          { text: audioText, lang: 'zh', requiredVariants: ['normal', 'slow'] },
          {
            normal: { exists: true, durationSec: g0.metrics.durationSec, gateVerdict: 'PASS' },
            slow: { exists: true, durationSec: g0Slow.metrics.durationSec, gateVerdict: 'PASS' },
          },
        );
        expect(g5.status).toBe('PASS');
        verifiedMp3Count++;
      }
    }

    expect(verifiedMp3Count).toBe(15);
    expect(SW_AUDIO_CACHE_NAME).toBe('yubao-lang-audio-v9');
    const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    expect(sw).toContain(`const AUDIO_CACHE = '${SW_AUDIO_CACHE_NAME}';`);
  });

  it('Cổng kiểm 5 lớp (YL-049): kiểm đủ G0 (MP3) · G1 (text/ASR/artifacts) · G3 (F0 contour, không tin ASR) · G4 (≤4 ât/s) · G5 (≥11 ât bắt buộc chậm + quarantine)', () => {
    const validMp3 = fs.readFileSync(path.join(ROOT, 'public/audio/teacher-d5c62bd13b3e.mp3'));

    // --- Layer 1: G0 ---
    expect(inspectMp3Buffer(validMp3).valid).toBe(true);
    expect(runGate0Format({ text: '老师好！', lang: 'zh' }, Buffer.from('not-an-mp3')).status).toBe('FAIL');

    // --- Layer 2: G1 (text sanitizer + reverse ASR + forbidden spoken artifacts) ---
    expect(validateSpokenSourceText('我从事___工作。', 'zh').errors).toContain('CONTAINS_BLANK_UNDERSCORES');
    expect(validateSpokenSourceText('I wake up at seven o\\', 'en').errors).toContain('CONTAINS_BACKSLASH_ESCAPE');
    // ASR must lock language="zh" and trim silence (YL-047 / DT2-016)
    const badAsrConfig = runGate1TextAndAsr(
      { text: '你好', lang: 'zh' },
      { transcript: '你好', language: 'auto', silenceTrimmed: false },
    );
    expect(badAsrConfig.status).toBe('FAIL');
    expect(badAsrConfig.issues).toContain('ASR_LANGUAGE_NOT_LOCKED:auto');
    expect(badAsrConfig.issues).toContain('ASR_SILENCE_NOT_TRIMMED');
    // Forbidden spoken artifact ("下划线" / "字幕") is always rejected
    const spokenArtifact = runGate1TextAndAsr(
      { text: '我从事服务工作。', lang: 'zh' },
      { transcript: '我从事下划线下划线工作', language: 'zh', silenceTrimmed: true },
    );
    expect(spokenArtifact.status).toBe('FAIL');
    expect(spokenArtifact.issues).toContain('FORBIDDEN_SPOKEN_ARTIFACT:下划线');

    // --- Layer 3: G2/G3 (surface tone sandhi + pure-JS YIN F0 contour — NEVER trusts ASR) ---
    expect(computeZhSurfaceTones('你好', 'nǐ hǎo').surfaceString).toBe('23');
    expect(computeZhSurfaceTones('我很好', 'wǒ hěn hǎo').surfaceString).toBe('223');
    expect(computeZhSurfaceTones('一共', 'yī gòng').surfaceString).toBe('24');
    expect(computeZhSurfaceTones('一家', 'yī jiā').surfaceString).toBe('41');
    expect(computeZhSurfaceTones('一、二、三。', 'yī, èr, sān.').surfaceString).toBe('141');
    expect(computeZhSurfaceTones('不要', 'bù yào').surfaceString).toBe('24');
    expect(computeZhSurfaceTones('对不起', 'duì bu qǐ').surfaceString).toBe('403');
    expect(computeZhSurfaceTones('老师', 'lǎo shī').halfThirdIndices).toEqual([0]);

    // Missing F0 -> HARD FAIL (ASR cannot certify tones)
    const noF0 = runGate23ToneF0({ text: '你好', pinyin: 'nǐ hǎo', lang: 'zh', tier: 'C' }, null);
    expect(noF0.status).toBe('FAIL');
    expect(noF0.issues).toContain('MISSING_F0_VERIFICATION_ASR_NOT_TRUSTED');

    // Pure-JS YIN F0 extraction + tone contour classification on real synthesized PCM waves
    const medianHz = 210;
    const t1Track = extractF0Track(synthPitchContourPcm(() => 260));
    const t2Track = extractF0Track(synthPitchContourPcm((r) => 185 + 75 * r));
    const t3Track = extractF0Track(synthPitchContourPcm((r) => 195 - 65 * Math.sin(Math.PI * r)));
    const t4Track = extractF0Track(synthPitchContourPcm((r) => 275 - 105 * r));

    expect(classifySyllableToneContour(t1Track.filter((f: { voiced: boolean }) => f.voiced).map((f: { f0Hz: number }) => f.f0Hz), medianHz).predictedTone).toBe(1);
    expect(classifySyllableToneContour(t2Track.filter((f: { voiced: boolean }) => f.voiced).map((f: { f0Hz: number }) => f.f0Hz), medianHz).predictedTone).toBe(2);
    expect(classifySyllableToneContour(t3Track.filter((f: { voiced: boolean }) => f.voiced).map((f: { f0Hz: number }) => f.f0Hz), medianHz).predictedTone).toBe(3);
    expect(classifySyllableToneContour(t4Track.filter((f: { voiced: boolean }) => f.voiced).map((f: { f0Hz: number }) => f.f0Hz), medianHz).predictedTone).toBe(4);

    // Tier C 你好 (surface 23): PASS when F0 is 2+3, FAIL when Tone 3 collapses to Tone 2 (YL-046)
    const passF0 = runGate23ToneF0(
      { text: '你好', pinyin: 'nǐ hǎo', lang: 'zh', tier: 'C' },
      {
        speakerMedianHz: medianHz,
        syllableContours: [
          { f0Hz: t2Track.filter((f: { voiced: boolean }) => f.voiced).map((f: { f0Hz: number }) => f.f0Hz) },
          { f0Hz: t3Track.filter((f: { voiced: boolean }) => f.voiced).map((f: { f0Hz: number }) => f.f0Hz) },
        ],
      },
    );
    expect(passF0.status).toBe('PASS');

    const collapsedTone3 = runGate23ToneF0(
      { text: '好', pinyin: 'hǎo', lang: 'zh', tier: 'B' },
      {
        speakerMedianHz: medianHz,
        syllableContours: [
          { f0Hz: t2Track.filter((f: { voiced: boolean }) => f.voiced).map((f: { f0Hz: number }) => f.f0Hz) },
        ],
      },
    );
    expect(collapsedTone3.status).toBe('FAIL');

    // --- Layer 4: G4 (Speaking rate ≤ 4.0 syl/s) ---
    expect(runGate4SpeakingRate({ text: '我明天下午去学校看朋友。', lang: 'zh', variant: 'normal' }, 2.2).status).toBe('FAIL'); // 11/2.2 = 5.0 syl/s
    expect(runGate4SpeakingRate({ text: '我明天下午去学校看朋友。', lang: 'zh', variant: 'normal' }, 4.0).status).toBe('PASS'); // 11/4.0 = 2.75 syl/s

    // --- Layer 5: G5 (ZH >= 11 syllables MUST have slow 0.75-0.8x variant + Promotion/Quarantine) ---
    const longZhMissingSlow = runGate5Variants(
      { text: '我明天下午去学校看我的朋友。', lang: 'zh' }, // 13 syllables
      { normal: { exists: true, durationSec: 4.5, gateVerdict: 'PASS' } },
    );
    expect(longZhMissingSlow.status).toBe('FAIL');
    expect(longZhMissingSlow.issues[0]).toContain('MISSING_MANDATORY_SLOW_VARIANT_GE11');

    // Full end-to-end promotion gate: FAIL -> QUARANTINE (existing repo file preserved!); PASS -> promoted!
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-gate-promote-'));
    try {
      const prodFile = path.join(tmp, 'public/audio/item.mp3');
      const stageBad = path.join(tmp, 'staging/bad.mp3');
      const stageGood = path.join(tmp, 'staging/good.mp3');
      const ledgerPath = path.join(tmp, 'gen-ledger.jsonl');
      fs.mkdirSync(path.dirname(prodFile), { recursive: true });
      fs.mkdirSync(path.dirname(stageBad), { recursive: true });
      fs.writeFileSync(prodFile, Buffer.from('OLD_SAFE_AUDIO'));
      fs.writeFileSync(stageBad, validMp3);
      fs.writeFileSync(stageGood, validMp3);

      // Bad candidate (missing F0 + artifact in ASR) must be QUARANTINED and NOT overwrite prodFile
      const badEval = evaluateAudioCandidate({
        item: { id: 'P001', text: '老师好！', pinyin: 'lǎo shī hǎo', lang: 'zh', tier: 'A' },
        mp3Buffer: validMp3,
        asrResult: { transcript: '老师下划线好', language: 'zh', silenceTrimmed: true },
        f0Input: null,
      });
      expect(badEval.verdict).toBe('QUARANTINE');
      expect(badEval.canPromoteToRepo).toBe(false);
      const qRec = promoteAudioIfPassed({ stagingPath: stageBad, targetPath: prodFile, evaluation: badEval, ledgerPath });
      expect(qRec.promoted).toBe(false);
      expect(fs.readFileSync(prodFile, 'utf8')).toBe('OLD_SAFE_AUDIO');

      // Good candidate passing all 5 layers -> promoted cleanly
      const goodEval = evaluateAudioCandidate({
        item: { id: 'P002', text: '你好', pinyin: 'nǐ hǎo', lang: 'zh', tier: 'C' },
        mp3Buffer: validMp3,
        asrResult: { transcript: '你好', language: 'zh', silenceTrimmed: true },
        f0Input: {
          speakerMedianHz: medianHz,
          syllableContours: [
            { f0Hz: t2Track.filter((f: { voiced: boolean }) => f.voiced).map((f: { f0Hz: number }) => f.f0Hz) },
            { f0Hz: t3Track.filter((f: { voiced: boolean }) => f.voiced).map((f: { f0Hz: number }) => f.f0Hz) },
          ],
        },
        voicedDurationSec: 0.9,
      });
      expect(goodEval.verdict).toBe('PASS');
      expect(goodEval.canPromoteToRepo).toBe(true);
      const pRec = promoteAudioIfPassed({ stagingPath: stageGood, targetPath: prodFile, evaluation: goodEval, ledgerPath });
      expect(pRec.promoted).toBe(true);
      expect(fs.readFileSync(prodFile).equals(validMp3)).toBe(true);

      const csv = formatGateResultsCsv([badEval, goodEval]);
      expect(csv).toContain('P001,QUARANTINE');
      expect(csv).toContain('P002,PASS');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }

    // Verify Edge TTS generator is frozen by default (YL-049)
    const genSrc = fs.readFileSync(path.join(ROOT, 'scripts/generate-lang-audio.mjs'), 'utf8');
    expect(genSrc).toContain('--allow-emergency-edge');
    expect(genSrc).toContain('validateSpokenSourceText');
  });

  it('DT2-039 (1)(2)(3): trích đủ 100% tuple EN/JA, vá đủ ZH r-t7 + 4 pattern + 14 audioText rỗng, xuất bảng phủ ngôn ngữ × chặng & kế hoạch free-tier', () => {
    // (1) Tuple extractor covers 100% of live ENGLISH_COURSE & JAPANESE_COURSE words and tuple examples
    const enSrc = fs.readFileSync(path.join(ROOT, 'src/data/lang/englishCourse.ts'), 'utf8');
    const jaSrc = fs.readFileSync(path.join(ROOT, 'src/data/lang/japaneseCourse.ts'), 'utf8');
    const enTuples = parseCourseWordTuples(enSrc, 'makeWords');
    const jaTuples = parseCourseWordTuples(jaSrc, 'makeJaWords');

    const expectedEnWords = ENGLISH_COURSE.units.flatMap((u) => u.words);
    const expectedJaWords = JAPANESE_COURSE.units.flatMap((u) => u.words);
    expect(enTuples.length).toBe(expectedEnWords.length);
    expect(jaTuples.length).toBe(expectedJaWords.length);

    const enCatalogSet = new Set(
      extractLangSpokenCatalog('en', { root: ROOT, coreOnly: false }).map((x: { text: string }) => x.text),
    );
    const jaCatalogSet = new Set(
      extractLangSpokenCatalog('ja', { root: ROOT, coreOnly: false }).map((x: { text: string }) => x.text),
    );

    for (const w of expectedEnWords) {
      expect(enCatalogSet.has(w.text), `Missing EN course word tuple: ${w.text}`).toBe(true);
      expect(enCatalogSet.has(w.example.target), `Missing EN course example tuple: ${w.example.target}`).toBe(true);
    }
    for (const w of expectedJaWords) {
      expect(jaCatalogSet.has(w.text), `Missing JA course word tuple: ${w.text}`).toBe(true);
      expect(jaCatalogSet.has(w.example.target), `Missing JA course example tuple: ${w.example.target}`).toBe(true);
    }

    // (2) Local ZH patches: r-t7 paragraph[2] & audioSentences[2], 4 missing patterns, 0 stray empty audioText
    const readings1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-1/readings.json'), 'utf8')) as {
      id: string;
      paragraphs: { hanzi: string; audio?: string }[];
      audioSentences?: string[];
    }[];
    const rt7 = readings1.find((r) => r.id === 'r-t7')!;
    expect(rt7.paragraphs[2].audio).toBeTruthy();
    expect(rt7.audioSentences?.[2]).toBe(rt7.paragraphs[2].audio);
    expect(fs.existsSync(path.join(ROOT, 'public', rt7.paragraphs[2].audio!))).toBe(true);

    // (3) Language × Stage coverage census in QA: ZH 100%, EN & JA stages 0..4 >= 99% (100% sau khi sinh full DT2-039)
    const census = buildAudioCoverageCensus({ root: ROOT });
    expect(census.zhMissingCount).toBe(0);
    expect(census.en.coveragePct).toBeGreaterThanOrEqual(99);
    expect(census.ja.coveragePct).toBeGreaterThanOrEqual(99);
    for (const row of census.rows) {
      expect(row.coveragePct, `${row.lang} ${row.stage} coverage`).toBeGreaterThanOrEqual(99);
    }
    const table = formatAudioCoverageTable(census);
    expect(table).toContain('| ZH   | stage-1');
    expect(table).toContain('| EN   | stage-1');
    expect(table).toContain('| EN   | stage-4');
    expect(table).toContain('| JA   | stage-1');
    expect(table).toContain('| JA   | stage-4');

    // Plan DT2-039 sau khi sinh full EN/JA: 0 mục thiếu, phủ 100% từ vựng & câu ví dụ stage 1..4
    const plan = buildFreeTierGenerationPlan({ root: ROOT });
    expect(plan.summary.en.missingUnique).toBe(0);
    expect(plan.summary.ja.missingUnique).toBe(0);
    expect(plan.summary.en.coveragePct).toBe(100);
    expect(plan.summary.ja.coveragePct).toBe(100);
    expect(plan.summary.en.byCategory['course-example'].covered).toBe(plan.summary.en.byCategory['course-example'].total);
    expect(plan.summary.ja.byCategory['course-example'].covered).toBe(plan.summary.ja.byCategory['course-example'].total);
    expect(plan.summary.en.byCategory['stage-example'].covered).toBe(plan.summary.en.byCategory['stage-example'].total);
    expect(plan.summary.ja.byCategory['stage-example'].covered).toBe(plan.summary.ja.byCategory['stage-example'].total);
    expect(fs.existsSync(path.join(ROOT, 'docs/audit/dt2-039-generation-plan.json'))).toBe(true);
  }, 30_000);

  it('Đợt dọn kho audio (YL-045 · YL-067 · DT2-014 · DT2-015 · DT2-016): tốc độ ZH có bản chậm, loudness chuẩn hoá, 100% ánh xạ nguồn & chứng cứ Whisper/F0', () => {
    // 1. YL-045: slow-manifest tồn tại, đủ >=2000 mục, 0 câu nhanh/dài thiếu bản chậm hợp lệ
    const slowMfPath = path.join(ROOT, 'public/audio/zh/slow-manifest.json');
    expect(fs.existsSync(slowMfPath)).toBe(true);
    const slowMf = JSON.parse(fs.readFileSync(slowMfPath, 'utf8')) as Record<string, string>;
    expect(Object.keys(slowMf).length).toBeGreaterThanOrEqual(2000);
    // Câu nhanh nhất từng ghi nhận trong sổ lỗi (4.78 ât/s) bắt buộc đã có bản chậm tồn tại
    expect(slowMf['我一点都不知道这会给你带来那么多问题。']).toBeTruthy();
    expect(fs.existsSync(path.join(ROOT, 'public', slowMf['我一点都不知道这会给你带来那么多问题。']))).toBe(true);

    // 2. YL-067: cổng đo loudness G6 bắt đúng file quá nhỏ / quá to / clipping và báo cáo toàn kho đạt 0 vi phạm
    const quietSine = new Float32Array(24000).map((_, i) => 0.005 * Math.sin((2 * Math.PI * 300 * i) / 24000));
    const normSine = new Float32Array(24000).map((_, i) => 0.178 * Math.sin((2 * Math.PI * 300 * i) / 24000));
    expect(measurePcmLoudness(normSine, 24000).activeRmsDbfs).toBeCloseTo(-18.0, 0);
    expect(runGate6Loudness(normSine, { sampleRate: 24000 }).status).toBe('PASS');
    expect(runGate6Loudness(quietSine, { sampleRate: 24000 }).status).toBe('FAIL');
    expect(runGate6Loudness({ activeRmsDbfs: -18.0, peakDbfs: 0.0 }).status).toBe('FAIL');

    const loudnessReportPath = path.join(ROOT, 'docs/audit/yl-067-loudness-report.json');
    expect(fs.existsSync(loudnessReportPath)).toBe(true);
    const lr = JSON.parse(fs.readFileSync(loudnessReportPath, 'utf8')) as {
      total_files: number;
      errors_count: number;
      after: { violations_count: number; active_rms_dbfs: { all: { spread_p95_p05: number; median: number } } };
    };
    expect(lr.errors_count).toBe(0);
    expect(lr.after.violations_count).toBe(0);
    expect(lr.after.active_rms_dbfs.all.spread_p95_p05).toBeLessThanOrEqual(3.0);

    // 3. DT2-014 & DT2-015: 100% file MP3 trên đĩa ánh xạ deterministic về nguồn, 0 mồ côi, 0 gần khớp chưa chốt
    const srcMap = buildAudioSourceMap({ root: ROOT });
    expect(srcMap.summary.unmappedCount).toBe(0);
    expect(srcMap.summary.emptyTextCount).toBe(0);
    expect(srcMap.summary.mappedTotal).toBe(srcMap.summary.totalMp3sOnDisk);

    const dt2014 = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/audit/dt2-014-orphan-resolution.json'), 'utf8')) as {
      currentRepo: { unmappedOrphansRemaining: number };
    };
    expect(dt2014.currentRepo.unmappedOrphansRemaining).toBe(0);

    const dt2015 = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/audit/dt2-015-nearmatch-verification.json'), 'utf8')) as {
      summary: { total_verified: number; confirmed_match: number; remaining_unverified_near_matches: number };
    };
    expect(dt2015.summary.total_verified).toBeGreaterThanOrEqual(150);
    expect(dt2015.summary.remaining_unverified_near_matches).toBe(0);

    // 4. DT2-016: có bằng chứng Whisper+F0 trên bể 369 từ đơn + đủ phiếu nghe thử 19 file (15 nghi sai + 4 chưa kết luận) cho user tự chốt
    const dt2016Recheck = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'docs/audit/dt2-016-priority-recheck.json'), 'utf8'),
    ) as { priority_15_and_4: { hanzi: string; verdict: string; f0: { predicted_tone: number } }[] };
    const chang = dt2016Recheck.priority_15_and_4.find((r) => r.hanzi === '长');
    expect(chang?.verdict).toBe('CONFIRMED_PASS');
    expect(chang?.f0.predicted_tone).toBe(2);

    const dt2016Pack = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'docs/audit/dt2-016-human-ear-19.json'), 'utf8'),
    ) as {
      totalFiles: number;
      suspect15Count: number;
      open4Count: number;
      items: { id: string; audioFile: string; ambiguityVi: string; humanVerdict: string }[];
    };
    expect(dt2016Pack.totalFiles).toBe(19);
    expect(dt2016Pack.suspect15Count).toBe(15);
    expect(dt2016Pack.open4Count).toBe(4);
    expect(dt2016Pack.items.every((it) => it.humanVerdict === 'PENDING_USER_REVIEW')).toBe(true);
    expect(dt2016Pack.items.every((it) => it.ambiguityVi.length > 20)).toBe(true);
    expect(dt2016Pack.items.every((it) => fs.existsSync(path.join(ROOT, 'public', it.audioFile)))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'docs/audit/dt2-016-human-ear-review.html'))).toBe(true);
  }, 30_000);

  it('Tab C (YL-073 · DT2-017 · YL-028 · YL-029 · DT2-030): từ điển ép đọc ngữ cảnh ZH/JA, 4 IPA EN khớp CMUdict, Pinyin sạch mâu thuẫn & dính âm tiết, romaji っち thống nhất, 0 phồn thể OpenCC', () => {
    // 1. Toàn kho hiện tại qua đủ cả 5 cổng mới
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.ok).toBe(true);
    expect(all.dt2017.errors).toEqual([]);
    expect(all.yl028.conflicts).toEqual([]);
    expect(all.yl028.gluedErrors).toEqual([]);
    expect(all.yl028.mismatchErrors).toEqual([]);
    expect(all.yl028.auxFieldErrors).toEqual([]);
    expect(all.yl029.errors).toEqual([]);
    expect(all.dt2030.violations).toEqual([]);
    expect(all.yl073.errors).toEqual([]);

    // 2. Gieo thử ca lỗi cho từng cổng -> bắt buộc CHẶN
    // DT2-017: bắt lại 4 ca IPA EN cũ bị sai (sedentary mất 2 nguyên âm, overhead sai trọng âm danh từ, presentation/renaissance mất ə)
    expect(verifyEnIpaEntry('sedentary', '/ˈsedntri/', 'adj').ok).toBe(false);
    expect(verifyEnIpaEntry('overhead', '/ˌoʊvərˈhed/', 'n').ok).toBe(false);
    expect(verifyEnIpaEntry('presentation', '/ˌpreznˈteɪʃən/', 'n').ok).toBe(false);
    expect(verifyEnIpaEntry('renaissance', '/rɪˈneɪsns/', 'n').ok).toBe(false);
    expect(verifyEnIpaEntry('sedentary', '/ˈsed.ən.ter.i/', 'adj').ok).toBe(true);
    expect(verifyEnIpaEntry('overhead', '/ˈoʊvərˌhed/', 'n').ok).toBe(true);

    // YL-028: bắt dính âm tiết (shíhòu, bùnéng) cả ở trường chính lẫn trường phụ mnemonic/usageNoteVi/cultureTipVi
    expect(verifyZhPinyinPair('这时候', 'zhè shíhòu').ok).toBe(false);
    expect(verifyZhPinyinPair('能不能', 'néng bùnéng').ok).toBe(false);
    expect(verifyZhPinyinPair('喝', 'zhāng').ok).toBe(false);
    expect(verifyZhPinyinPair('这时候', 'zhè shí hòu').ok).toBe(true);
    expect(findGluedPinyinTokensInText('ghi nhớ cụm 「这时候」 (zhè shíhòu) = lúc này')).toEqual(['shíhòu']);
    expect(findGluedPinyinTokensInText('ghi nhớ cụm 「能不能」 (néng bùnéng) = có thể hay không')).toEqual(['bùnéng']);
    expect(findGluedPinyinTokensInText('ghi nhớ cụm 「这时候」 (zhè shí hòu) = lúc này')).toEqual([]);

    // YL-029: bắt kiểu cch lệch chuẩn Hepburn cho mẫu っち
    expect(verifyJaRomajiTchi('まっちゃ', 'maccha').ok).toBe(false);
    expect(verifyJaRomajiTchi('すとれっち', 'sutorecchi').ok).toBe(false);
    expect(verifyJaRomajiTchi('しゅっちょう', 'shucchou').ok).toBe(false);
    expect(verifyJaRomajiTchi('まっちゃ', 'matcha').ok).toBe(true);
    expect(verifyJaRomajiTchi('すとれっち', 'sutoretchi').ok).toBe(true);
    expect(verifyJaRomajiTchi('しゅっちょう', 'shutchou').ok).toBe(true);

    // DT2-030: bảng OpenCC (3.553 chữ) bắt cả ca biên 於 và 奬 lẫn 員/瞞/沒/紐
    expect(findTraditionalCharsOpenCc('血浓於水').map((h: { trad: string }) => h.trad)).toEqual(['於']);
    expect(findTraditionalCharsOpenCc('他赢了三等奬').map((h: { trad: string }) => h.trad)).toEqual(['奬']);
    expect(findTraditionalCharsOpenCc('公司的职員设法隐瞞').map((h: { trad: string }) => h.trad)).toEqual(['員', '瞞']);
    expect(findTraditionalCharsOpenCc('公司的职员设法隐瞒')).toEqual([]);

    // YL-073: từ điển ép cách đọc ngữ cảnh hoạt động đúng cho cả JA kanji & ZH đa âm
    expect(applyTtsReadingOverrides('車', 'ja').spokenText).toBe('くるま');
    expect(applyTtsReadingOverrides('畳', 'ja').spokenText).toBe('たたみ');
    expect(applyTtsReadingOverrides('体', 'ja').spokenText).toBe('からだ');
    expect(applyTtsReadingOverrides('长', 'zh', { expectedReading: 'cháng' }).spokenText).toBe('常');
    expect(applyTtsReadingOverrides('只', 'zh', { expectedReading: 'zhǐ' }).spokenText).toBe('纸');
    const yl073Regen = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'docs/audit/yl-073-regen-whisper-results.json'), 'utf8'),
    ) as { total_regenerated: number; failed_count: number };
    expect(yl073Regen.total_regenerated).toBeGreaterThanOrEqual(45);
    expect(yl073Regen.failed_count).toBe(0);
    const yl073Audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'docs/audit/yl-073-polyphone-audit.json'), 'utf8'),
    ) as { summary: { total_mismatches: number; total_dispositioned: number; unresolved_count: number } };
    expect(yl073Audit.summary.total_mismatches).toBe(55);
    expect(yl073Audit.summary.total_dispositioned).toBe(55);
    expect(yl073Audit.summary.unresolved_count).toBe(0);
  }, 20_000);

  it('Tab C (DT2-031 · DT2-032 · DT2-034 · DT2-035): 10 ca đọc câu JA đã sửa & xác nhận Whisper, cổng DP cấp câu bắt đủ 10/10 ca gieo thử, hàng ヴァ thống nhất ゔ行, 64 bài track phụ tính lại knownPercent thật (0 bài khai 100 phẳng)', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.ok).toBe(true);
    expect(all.dt2032.checked).toBeGreaterThanOrEqual(4_370);
    expect(all.dt2032.errors).toEqual([]);
    expect(all.dt2034.vaRowChecked).toBeGreaterThanOrEqual(2);
    expect(all.dt2034.errors).toEqual([]);
    expect(all.dt2035.checked).toBe(64);
    expect(all.dt2035.flat100Count).toBe(0);
    expect(all.dt2035.errors).toEqual([]);

    // DT2-031 + DT2-032: gieo thử đủ cả 10 ca lỗi cũ + ca lỗi mới -> cổng DP cấp câu PHẢI ĐỎ 100%
    const seededDt2031 = [
      ['いろいろな意見を聞くのは楽しいです。', 'いろいろなきけんをきくのはたのしいです。'],
      ['日本で働くために、毎日日本語で話すようにしています。', 'にほんですはたらくために、まいにちにほんごではなすようにしています。'],
      ['先生のおかげです！これからも日本で活躍するために勉強を続けます。', 'せんせいのおかげです！これからもにほんのかつやくするためにべんきょうをつづけます。'],
      ['駅の近くに家があります。', 'えきのちかくにいがあります。'],
      ['食後の片付けをみんなでします。', 'しょくごのかたづけをみんなでした。'],
      ['斬新なアイデアに驚きました。', 'ざんしなあいであにおどろきました。'],
      ['正しい手順に沿って進めましょう。', 'ただしいじゅんにそってすすめましょう。'],
      ['よく噛んで食べると消化にいいです。', 'よくかんでたべるとしょうかいいです。'],
      ['開発とデザイン部門が密に連携します。', 'かいはつとでざいんぶもんがみちにれんけいします。'],
      ['優秀賞をいただき大変栄誉に存じます。', 'ゆうしゅうしょうをいただいきたいへんえいよにぞんじます。'],
      ['毎日日本語を勉強します。', 'まいにちにほんごをべんきょうしました。'],
      ['朝ごはんを食べます。', 'あさごはんをのべます。'],
    ];
    for (const [target, badReading] of seededDt2031) {
      expect(verifyJaSentenceReading(target, badReading).ok, `Must catch seeded JA error: ${target} -> ${badReading}`).toBe(false);
    }
    expect(verifyJaSentenceReading('いろいろな意見を聞くのは楽しいです。', 'いろいろないけんをきくのはたのしいです。').ok).toBe(true);
    expect(verifyJaSentenceReading('正しい手順に沿って進めましょう。', 'ただしいてじゅんにそってすすめましょう。').ok).toBe(true);

    // Bằng chứng Whisper cho 10 ca DT2-031 + 1 ca DT2-034
    const whisperProof = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'docs/audit/dt2-031-ja-whisper-results.json'), 'utf8'),
    ) as { id: string; verified: boolean }[];
    expect(whisperProof.length).toBe(11);
    expect(whisperProof.every((r) => r.verified)).toBe(true);

    // DT2-034: hàng ヴァ bắt buộc dùng Hiragana ゔ行, chặn ば行 & Katakana ヴ trong reading
    expect(verifyJaVaRowConvention('公園でヴァイオリンの演奏を聞きました。', 'こうえんでばいおりんのえんそうをききました。').ok).toBe(false);
    expect(verifyJaVaRowConvention('公園でヴァイオリンの演奏を聞きました。', 'こうえんでヴァイおりんのえんそうをききました。').ok).toBe(false);
    expect(verifyJaVaRowConvention('公園でヴァイオリンの演奏を聞きました。', 'こうえんでゔぁいおりんのえんそうをききました。').ok).toBe(true);

    // DT2-035: gieo thử 1 bài track phụ khai knownPercent = 100 phẳng khi có newWords -> cổng PHẢI ĐỎ
    const fakeTaught = new Set(['我', '是', '学生', '学习', '中文']);
    const fakeFlat100 = {
      id: 'r-seeded-flat-100',
      knownPercent: 100,
      newWords: ['水平'],
      paragraphs: [
        {
          tokens: [
            { w: '我' },
            { w: '学习' },
            { w: '中文' },
            { w: '水平', isNew: true },
            { w: '提高' },
          ],
        },
      ],
    };
    const flatCheck = verifyTrackReadingKnownPercentEntry(fakeFlat100, fakeTaught);
    expect(flatCheck.ok).toBe(false);
    expect(flatCheck.computed).toBe(60);
    expect(flatCheck.issues.some((s: string) => s.includes('TRACK_READING_FLAT_100_PLACEHOLDER'))).toBe(true);
    expect(verifyTrackReadingKnownPercentEntry({ ...fakeFlat100, knownPercent: 60 }, fakeTaught).ok).toBe(true);
  }, 20_000);

  it('Tab C (YL-046): đo F0 toàn bộ 84 từ đơn thanh 3, sinh lại 好 (w-014) đạt võng sâu >= 1,0 st (predTone=3), xuất zhTone3Catalog.json sạch 0 trùng lặp', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.yl046.ok).toBe(true);
    expect(all.yl046.total).toBeGreaterThanOrEqual(84);
    expect(all.yl046.haoDipSt).toBeGreaterThanOrEqual(1.0);

    const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/zhTone3Catalog.json'), 'utf8')) as {
      thresholds: { deepMinDipSemitones: number; shallowMinDipSemitones: number };
      summary: { total: number; deep: number; shallow: number; reject: number };
      deepWordIds: string[];
      shallowWordIds: string[];
      rejectedWordIds: string[];
    };
    expect(catalog.thresholds.deepMinDipSemitones).toBe(1.0);
    expect(catalog.thresholds.shallowMinDipSemitones).toBe(0.35);
    expect(catalog.deepWordIds).toContain('w-014');
    expect(catalog.rejectedWordIds).not.toContain('w-014');
    expect(catalog.deepWordIds.length + catalog.shallowWordIds.length + catalog.rejectedWordIds.length).toBe(catalog.summary.total);

    const audit = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/audit/zh-tone3-f0-catalog.json'), 'utf8')) as {
      round4Spotlight: {
        hao: { id: string; verdict: string; predictedTone: number; dipSemitones: number; audio: string };
        wang: { hanzi: string; verdict: string; predictedTone: number; dipSemitones: number };
        ke: { hanzi: string; verdict: string };
      };
    };
    expect(audit.round4Spotlight.hao.verdict).toBe('deep');
    expect(audit.round4Spotlight.hao.predictedTone).toBe(3);
    expect(audit.round4Spotlight.hao.dipSemitones).toBeGreaterThanOrEqual(1.0);
    expect(fs.existsSync(path.join(ROOT, 'public', audit.round4Spotlight.hao.audio))).toBe(true);
    expect(audit.round4Spotlight.wang.verdict).toBe('deep');
    expect(audit.round4Spotlight.ke).toBeTruthy();
  }, 15_000);

  it('Tab C (YL-048): 0 token Latin ngoài whitelist trong toàn kho ZH, cổng cứng chặn LATIN_TOKENS_IN_ZH, giữ whitelist Wi-Fi/SSH & bằng chứng Whisper >= 20 file', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.yl048.ok).toBe(true);
    expect(all.yl048.fieldsChecked).toBeGreaterThanOrEqual(18_000);
    expect(all.yl048.violations).toEqual([]);

    // Cổng cứng chặn tên riêng Latin ngoài whitelist (SPEC-YL-048 mục 4.2)
    const badLatin = validateSpokenSourceText('我是Yubao', 'zh');
    expect(badLatin.ok).toBe(false);
    expect(badLatin.errors).toContain('LATIN_TOKENS_IN_ZH:Yubao');
    // Cổng mở rộng phủ cả tiles / answer / hanziPrompt
    expect(checkZhLatinTextForViolations('大熊猫Yubao很可爱')).toEqual(['Yubao']);
    expect(checkZhLatinTextForViolations('Yubao的房间在四楼')).toEqual(['Yubao']);
    expect(checkZhLatinTextForViolations('大熊猫玉宝很可爱')).toEqual([]);

    const badGate1 = runGate1TextAndAsr(
      { lang: 'zh', text: '我是Yubao' },
      { transcript: '我是玉宝', language: 'zh', silenceTrimmed: true },
    );
    expect(badGate1.status).toBe('FAIL');
    expect(badGate1.issues.some((s: string) => s.includes('LATIN_TOKENS_IN_ZH:Yubao'))).toBe(true);

    // Whitelist kỹ thuật hợp lệ vẫn PASS
    expect(validateSpokenSourceText('这里有Wi-Fi吗？', 'zh').ok).toBe(true);
    expect(validateSpokenSourceText('我经常使用SSH来远程连接到我的电脑。', 'zh').ok).toBe(true);
    expect(validateSpokenSourceText('你好！我是玉宝。', 'zh').ok).toBe(true);

    // Bằng chứng Whisper khoá zh sau sinh lại (>= 20 file, phủ đủ 9 tên riêng)
    const verify = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'docs/audit/yl-048-whisper-verify.json'), 'utf8'),
    ) as {
      totalRegenerated: number;
      sampleChecked: number;
      samplePassed: number;
      namesCovered: string[];
    };
    expect(verify.totalRegenerated).toBeGreaterThanOrEqual(490);
    expect(verify.sampleChecked).toBeGreaterThanOrEqual(20);
    expect(verify.samplePassed).toBe(verify.sampleChecked);
    for (const name of ['玉宝', '小玲', '小安', '比尔', '约翰', '梅格', '爱丽丝', '简', '安妮']) {
      expect(verify.namesCovered).toContain(name);
    }
  }, 15_000);

  it('Tab C (DT2-016 vòng 2): sinh lại đủ 9/9 file FAIL vòng 1 (8 file âm + 着 w2-055 thanh nhẹ zhe thật & sửa gloss trợ từ trạng thái) kèm bằng chứng Whisper khoá zh + F0 + loudness chuẩn, giữ nguyên 10 file PASS', () => {
    const r2 = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'docs/audit/dt2-016-round2-regen-results.json'), 'utf8'),
    ) as {
      summary: {
        round1HumanPassUntouched: number;
        round1HumanFailTotal: number;
        audioRegeneratedForRound2: number;
        dataConflictHeldForGaiaDecision: number;
      };
      regeneratedFiles: {
        id: string;
        hanzi: string;
        audio: string;
        whisperZh: { raw: string; prompted: string };
        f0: { predictedTone: number; dipSemitones: number; tone3Verdict: string | null };
        loudness: { activeRmsDbfs: number; peakDbfs: number };
      }[];
      dataConflictResolvedByGaia: {
        id: string;
        hanzi: string;
        decision: string;
        pinyin: string;
        newMeaningVi: string;
        audio: string;
      };
    };

    expect(r2.summary.round1HumanPassUntouched).toBe(10);
    expect(r2.summary.round1HumanFailTotal).toBe(9);
    expect(r2.summary.audioRegeneratedForRound2).toBe(9);
    expect(r2.summary.dataConflictHeldForGaiaDecision).toBe(0);
    expect(r2.regeneratedFiles.map((x) => x.hanzi)).toEqual(['灯笼', '很', '二', '忙', '女', '女士', '变化', '空儿', '着']);

    for (const item of r2.regeneratedFiles) {
      expect(fs.existsSync(path.join(ROOT, 'public', item.audio)), `Missing regenerated file ${item.audio}`).toBe(true);
      expect(item.loudness.activeRmsDbfs).toBeGreaterThanOrEqual(-20.5);
      expect(item.loudness.activeRmsDbfs).toBeLessThanOrEqual(-16.5);
      expect(item.loudness.peakDbfs).toBeLessThanOrEqual(-0.5);
    }

    // 2 từ đơn thanh 3 sinh lại (很, 女) bắt buộc đạt võng sâu >= 1,0 st theo chuẩn YL-046
    const hen = r2.regeneratedFiles.find((x) => x.id === 'w-015')!;
    const nv = r2.regeneratedFiles.find((x) => x.id === 'w-192')!;
    expect(hen.f0.tone3Verdict).toBe('deep');
    expect(hen.f0.dipSemitones).toBeGreaterThanOrEqual(1.0);
    expect(nv.f0.tone3Verdict).toBe('deep');
    expect(nv.f0.dipSemitones).toBeGreaterThanOrEqual(1.0);

    // 着 (w2-055): giữ pinyin='zhe', sửa gloss sang trợ từ trạng thái & sinh lại audio thanh nhẹ zhe thật
    expect(r2.dataConflictResolvedByGaia.id).toBe('w2-055');
    expect(r2.dataConflictResolvedByGaia.pinyin).toBe('zhe');
    expect(r2.dataConflictResolvedByGaia.decision).toBe('KEEP_PINYIN_ZHE_FIX_GLOSS_AND_REGEN_NEUTRAL_ZHE_AUDIO');
    const stage1And2Words = [
      ...(JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-1/words.json'), 'utf8')) as {
        id: string;
        pinyin: string;
        meaningVi: string;
        mnemonic: string;
      }[]),
      ...(JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-2/words.json'), 'utf8')) as {
        id: string;
        pinyin: string;
        meaningVi: string;
        mnemonic: string;
      }[]),
    ];
    const zheWord = stage1And2Words.find((w) => w.id === 'w2-055')!;
    expect(zheWord.pinyin).toBe('zhe');
    expect(zheWord.meaningVi).not.toContain('nước cờ');
    expect(zheWord.meaningVi).not.toContain('chiêu trò');
    expect(zheWord.meaningVi).toContain('trợ từ');
  }, 15_000);

  it('Tab C (YL-022 · YL-024 · YL-025): 0 phương án trùng trong 688 câu bài tập, tách nghĩa 脚/腿 stage-3 & sửa gloss 感冒 w4-064', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.yl022.ok).toBe(true);
    expect(all.yl022.exercisesChecked).toBeGreaterThanOrEqual(680);
    expect(all.yl022.errors).toEqual([]);
    expect(all.yl024_025.ok).toBe(true);
    expect(all.yl024_025.errors).toEqual([]);

    // Gieo thử câu có 2 option trùng khác hoa/thường -> cổng PHẢI ĐỎ
    const dup = verifyExerciseOptionsUnique({
      options: [
        { label: 'hội chợ triển lãm', value: 'hội chợ triển lãm' },
        { label: 'Hội chợ triển lãm', value: 'Hội chợ triển lãm' },
      ],
    });
    expect(dup.ok).toBe(false);
    expect(dup.issues.some((s: string) => s.startsWith('DUPLICATE_OPTION_'))).toBe(true);
  }, 15_000);

  it('Tab C (DT2-022 · DT2-024 · DT2-028 · DT2-029 · DT2-033 · DT2-038 · DT2-041 · DT2-044): toàn kho xanh + gieo thử ca lỗi đều bị chặn cứng', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.ok).toBe(true);
    expect(all.yl029.errors).toEqual([]);
    expect(all.dt2024.checked).toBeGreaterThanOrEqual(8_500);
    expect(all.dt2024.errors).toEqual([]);
    expect(all.dt2028_029.grammarChecked).toBeGreaterThanOrEqual(16);
    expect(all.dt2028_029.dt2028Errors).toEqual([]);
    expect(all.dt2028_029.dt2029Errors).toEqual([]);
    expect(all.dt2032.checked).toBeGreaterThanOrEqual(4_390);
    expect(all.dt2032.errors).toEqual([]);
    expect(all.dt2038.errors).toEqual([]);
    expect(all.dt2041.errors).toEqual([]);
    expect(all.dt2044.errors).toEqual([]);

    // Gieo thử ca lỗi từng cổng mới -> BẮT BUỘC ĐỎ
    expect(verifyJaRomajiLongO('おおきい', 'ōkii').ok).toBe(false);
    expect(verifyJaRomajiLongO('おおきい', 'ookii').ok).toBe(true);
    expect(verifyJaRomajiLongO('のーと', 'nōto').ok).toBe(true);
    expect(verifyZhSentencePolyphonePinyin('我每天去遛狗。', 'wǒ měi tiān qù liú gǒu.').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('我每天去遛狗。', 'wǒ měi tiān qù liù gǒu.').ok).toBe(true);
    expect(verifyEnPhoneticNoVietnamese('sai ngữ pháp sau If').ok).toBe(false);
    expect(verifyEnPhoneticNoVietnamese('/wɪl fərˈɡet/').ok).toBe(true);
    expect(verifyEnGrammarPhoneticCoverage('If the internet drops, I will reconnect right away.', '/ɪf ði ˈɪntərnet drɑːps/').ok).toBe(false);
    expect(verifyEnGrammarPhoneticCoverage('If the internet drops, I will reconnect right away.', '/ɪf ði ˈɪntərnet drɑːps, aɪ wɪl ˌriːkəˈnekt raɪt əˈweɪ/').ok).toBe(true);

    // DT2-027: cổng DT2027_NONSTANDARD_ERHUA phủ đủ cả ' er' trung tính, ' r' tách rời, ' ér' 儿 hoá — không bắt nhầm 'ér' âm tiết thật (儿子/女儿/而且)
    expect(all.yl028.erhuaFieldsChecked).toBeGreaterThanOrEqual(16_176);
    expect(all.yl028.erhuaErrors).toBe(0);
    expect(hasNonstandardErhua('zuò xià lái xiū xī yī huì er.')).toBe(true);
    expect(hasNonstandardErhua('nà ge lǎo tou er měi tiān qù gōng yuán.')).toBe(true);
    expect(hasNonstandardErhua('nǐ jīn tiān xià wǔ yǒu kòng er ma?')).toBe(true);
    expect(hasNonstandardErhua('yī diǎn r')).toBe(true);
    expect(hasNonstandardErhua('zhè ér')).toBe(true);
    expect(hasNonstandardErhua('zuò xià lái xiū xī yī huìr.')).toBe(false);
    expect(hasNonstandardErhua('nà ge nán háir hěn xǐ huān tī zú qiú.')).toBe(false);
    expect(hasNonstandardErhua('wǒ de ér zi shí suì le.')).toBe(false);
    expect(hasNonstandardErhua('wèi nǚ ér hūn shì')).toBe(false);
    expect(hasNonstandardErhua('ér qiě cōng míng')).toBe(false);

    // DT2-025: quy ước nhất quán âm gốc GB/T 16159-2012 cho 一 (yī) & 不 (bù)
    expect(all.dt2025.ok).toBe(true);
    expect(all.dt2025.checked).toBeGreaterThanOrEqual(16_000);
    expect(all.dt2025.errors).toEqual([]);
    expect(verifyZhYiBuCitationPair('不是，我是小玲。', 'bú shì, wǒ shì Xiǎo líng.').ok).toBe(false);
    expect(verifyZhYiBuCitationPair('我们一起去。', 'wǒ men yì qǐ qù.').ok).toBe(false);
    expect(verifyZhYiBuCitationPair('一个苹果', 'yí gè píng guǒ').ok).toBe(false);
    expect(verifyZhYiBuCitationPair('不是，我是小玲。', 'bù shì, wǒ shì Xiǎo líng.').ok).toBe(true);
    expect(verifyZhYiBuCitationPair('我们一起去。', 'wǒ men yī qǐ qù.').ok).toBe(true);
    expect(verifyZhYiBuCitationPair('意思很有趣', 'yì si hěn yǒu qù').ok).toBe(true);

    // DT2-026: quy ước thanh trung tính từ điển (25 mục cốt lõi: 这个/那个/一个/东西/告诉/意思/喜欢/朋友/知道...)
    expect(all.dt2026.ok).toBe(true);
    expect(all.dt2026.checked).toBeGreaterThanOrEqual(16_000);
    expect(all.dt2026.errors).toEqual([]);
    expect(verifyZhNeutralTonePair('这个苹果很好吃。', 'zhè gè píng guǒ hěn hǎo chī.').ok).toBe(false);
    expect(verifyZhNeutralTonePair('我喜欢这个东西。', 'wǒ xǐ huān zhè ge dōng xī.').ok).toBe(false);
    expect(verifyZhNeutralTonePair('这个苹果很好吃。', 'zhè ge píng guǒ hěn hǎo chī.').ok).toBe(true);
    expect(verifyZhNeutralTonePair('东西方文化在这个国家融合。', 'dōng xī fāng wén huà zài zhè ge guó jiā róng hé.').ok).toBe(true);

    // YL-030: đối chiếu 100% kho 1.327/1.327 từ EN (1.314 gốc + 13 số đếm & màu mầm non) với CMUdict + bộ khung phụ âm + ký tự IPA hợp lệ
    expect(all.dt2017.ok).toBe(true);
    expect(all.dt2017.checked).toBe(1327);
    expect(all.dt2017.dictCovered).toBe(1327);
    expect(all.dt2017.errors).toEqual([]);
    expect(verifyEnIpaEntry('contemporary', '/kənˈpɑːzər/').ok).toBe(false);
    expect(verifyEnIpaEntry('contemporary', '/kənˈtempəreri/').ok).toBe(true);
    expect(verifyEnIpaEntry('mindfulness', '/ˈmaɪndfəlnəs/').ok).toBe(true);
    expect(verifyEnIpaEntry('smoothie', '/ˈsmuːði/').ok).toBe(true);
  }, 15_000);

  it('Tab C (YL-111 / DT2-020): 4 file WOFF2 subset SC/JP phủ 100% cmap (0 thiếu glyph), đúng ngân sách <=300/250/550 KB & bắt cứng WOFF2 hỏng', () => {
    const res = verifyFontGlyphs({ root: ROOT });
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
    expect(res.zhRequiredCount).toBeGreaterThanOrEqual(2000);
    expect(res.jaRequiredCount).toBeGreaterThanOrEqual(1300);
    expect(res.zhTotalBytes).toBeLessThanOrEqual(300 * 1024);
    expect(res.jaTotalBytes).toBeLessThanOrEqual(250 * 1024);
    expect(res.combinedBytes).toBeLessThanOrEqual(550 * 1024);
    for (const fname of ['yubao-zh-sc-400.woff2', 'yubao-zh-sc-700.woff2', 'yubao-ja-jp-400.woff2', 'yubao-ja-jp-700.woff2']) {
      expect(res.files[fname].exists).toBe(true);
      expect(res.files[fname].missingCount).toBe(0);
    }

    // Xác minh trực tiếp các ký tự cốt lõi: đủ 9 bộ thủ CJK Supplement + 玉/玲 + Phồn thể hanziScript + shinjitai Nhật
    const zhCmap = extractWoff2CmapCodepoints(fs.readFileSync(path.join(ROOT, 'src/assets/fonts/yubao-zh-sc-400.woff2')));
    for (const ch of ['玉', '玲', '⺀', '⺈', '⺊', '⺌', '⺍', '⺮', '⺷', '⺺', '⺼', '這', '學']) {
      expect(zhCmap.has(ch.codePointAt(0)!), `Missing ZH glyph ${ch}`).toBe(true);
    }
    const jaCmap = extractWoff2CmapCodepoints(fs.readFileSync(path.join(ROOT, 'src/assets/fonts/yubao-ja-jp-400.woff2')));
    for (const ch of ['直', '海', '角', '次', '駅', '広', 'あ', 'ン']) {
      expect(jaCmap.has(ch.codePointAt(0)!), `Missing JA glyph ${ch}`).toBe(true);
    }

    // Gieo thử buffer không phải WOFF2 -> cổng PHẢI ném lỗi cứng
    expect(() => extractWoff2CmapCodepoints(Buffer.from('NOT_A_VALID_WOFF2_FILE_HEADER_00000000000000000000'))).toThrow(/WOFF2_INVALID_SIGNATURE/);
  }, 15_000);

  it('Tab C (YL-143): 4 manifest contour F0 mẫu offline Stage 1–4 phủ 100% (1.591/1.591 mục, 0 thiếu, 0 lỗi schema)', () => {
    const res = verifyF0ContourManifests({ root: ROOT });
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
    let total = 0;
    for (const s of ['stage-1', 'stage-2', 'stage-3', 'stage-4'] as const) {
      expect(res.stats[s].exists).toBe(true);
      expect(res.stats[s].missingCount).toBe(0);
      expect(res.stats[s].invalidEntries).toBe(0);
      total += res.stats[s].actual;
    }
    expect(total).toBeGreaterThanOrEqual(1500);
  }, 15_000);

  it('Tab C (YL-016 / YL-017): 32/32 bài đọc ZH không rò rỉ token stage cao / topic sau (0/32) & sai lệch knownPercent = 0, bắt cứng ca gieo rò rỉ', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.yl016Readings.ok).toBe(true);
    expect(all.yl016Readings.checked).toBe(32);
    expect(all.yl016Readings.maxDrift).toBe(0);
    expect(all.yl016Readings.errors).toEqual([]);

    // Gieo thử 1 token stage 4 (常常) vào bài đọc Stage 2 -> cổng PHẢI bắt cứng
    const mockWords = [
      { hanzi: '我', level: 1, topicId: 1 },
      { hanzi: '去', level: 1, topicId: 8 },
      { hanzi: '公园', level: 2, topicId: 9 },
      { hanzi: '常常', level: 4, topicId: 27 },
    ];
    const leaked = verifyZhReadingStageCoverageEntry(
      {
        id: 'mock-s2',
        stage: 2,
        topicId: 9,
        knownPercent: 100,
        newWords: [],
        paragraphs: [
          {
            hanzi: '我常常去公园。',
            tokens: [
              { w: '我', pinyin: 'wǒ' },
              { w: '常常', pinyin: 'cháng cháng' },
              { w: '去', pinyin: 'qù' },
              { w: '公园', pinyin: 'gōng yuán' },
              { w: '。', pinyin: '' },
            ],
          },
        ],
      },
      mockWords,
    );
    expect(leaked.ok).toBe(false);
    expect(leaked.strictHigherLeaks).toContain('常常(S4/T27)');
  }, 15_000);

  it('Tab C (Đợt mới #1 — Đa âm ngữ cảnh 谁 shéi/shuí · 都 · 得 · 地 · 便宜 · 行 · 调 · 处 · 落 · 着): 0 ca lệch pinyin↔audio toàn kho & gieo thử bị chặn cứng', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.dt2024.ok).toBe(true);
    expect(all.dt2024.rulesCount).toBeGreaterThanOrEqual(40);
    expect(all.dt2024.errors).toEqual([]);

    // Gieo thử các ca lệch pinyin↔audio điển hình -> cổng PHẢI đỏ
    expect(verifyZhSentencePolyphonePinyin('你的中文老师是谁？', 'nǐ de zhōng wén lǎo shī shì shuí?').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('每个人都会有缺点。', 'měi ge rén dū huì yǒu quē diǎn.').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('一点也不便宜，贵得不得了。', 'yī diǎn yě bù biàn yí, guì dé bù dé liǎo.').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('我得去医院。', 'wǒ dé qù yī yuàn.').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('我只写了两行。', 'wǒ zhǐ xiě le liǎng xíng.').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('不要再调大电视的声音了。', 'bù yào zài diào dà diàn shì de shēng yīn le.').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('一块岩石从上面落下。', 'yī kuài yán shí cóng shàng miàn là xià.').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('这本书会有很大用处。', 'zhè běn shū huì yǒu hěn dà yòng chǔ.').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('耐心地坚持下去。', 'nài xīn dì jiān chí xià qù.').ok).toBe(false);

    // Các bản đã chuẩn hoá khớp audio nói -> PHẢI xanh
    expect(verifyZhSentencePolyphonePinyin('你的中文老师是谁？', 'nǐ de zhōng wén lǎo shī shì shéi?').ok).toBe(true);
    expect(verifyZhSentencePolyphonePinyin('每个人都会有缺点。', 'měi ge rén dōu huì yǒu quē diǎn.').ok).toBe(true);
    expect(verifyZhSentencePolyphonePinyin('一点也不便宜，贵得不得了。', 'yī diǎn yě bù pián yi, guì de bù dé liǎo.').ok).toBe(true);
    expect(verifyZhSentencePolyphonePinyin('我得去医院。', 'wǒ děi qù yī yuàn.').ok).toBe(true);
    expect(verifyZhSentencePolyphonePinyin('我只写了两行。', 'wǒ zhǐ xiě le liǎng háng.').ok).toBe(true);
  }, 15_000);

  it('Tab C (YL-154(c)): 12 manifest waveform peaks 64 cột offline (zh/en/ja × stage 1–4) phủ 100%, 0 thiếu, 0 lỗi schema', () => {
    const res = verifyWaveformPeakManifests({ root: ROOT });
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
    let total = 0;
    for (const lang of ['zh', 'en', 'ja'] as const) {
      for (const stage of [1, 2, 3, 4] as const) {
        const st = res.stats[`${lang}-s${stage}`];
        expect(st.exists).toBe(true);
        expect(st.missingCount).toBe(0);
        expect(st.invalidEntries).toBe(0);
        expect(st.actual).toBeGreaterThan(100);
        total += st.actual;
      }
    }
    expect(total).toBeGreaterThanOrEqual(7000);

    // Gieo thử tín hiệu im lặng -> trả 64 cột bằng 0; tín hiệu sine -> chuẩn hoá [2..100]
    const silent = extractWaveformPeaks64FromPcm(new Float32Array(1600));
    expect(silent.length).toBe(64);
    expect(silent.every((v: number) => v === 0)).toBe(true);
    const tone = Float32Array.from({ length: 3200 }, (_, i) => 0.4 * Math.sin((2 * Math.PI * 220 * i) / 16000));
    const tonePeaks = extractWaveformPeaks64FromPcm(tone);
    expect(tonePeaks.length).toBe(64);
    expect(Math.max(...tonePeaks)).toBe(100);
  }, 15_000);

  it('Tab C (Nhất quán cách đọc 3 ngôn ngữ ZH+EN+JA): ZH 15/15 Whisper đa âm PASS, EN 0 xung đột IPA xuyên nguồn, JA 100% kana↔romaji khớp & gieo thử bị chặn cứng', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    // ZH: 15/15 mẫu đa âm đối chiếu Whisper thật PASS
    const zh15 = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/audit/zh-polyphone-15-whisper-verify.json'), 'utf8'));
    expect(zh15.passed).toBe(15);
    expect(zh15.failed).toBe(0);

    // EN: 0 thiếu & 0 xung đột IPA giữa words.json (S1-4) + englishCourse.ts + englishIpaData.ts
    expect(all.enIpaCross.ok).toBe(true);
    expect(all.enIpaCross.checked).toBeGreaterThanOrEqual(1500);
    expect(all.enIpaCross.errors).toEqual([]);

    // JA: 100% khớp kana <-> romaji toàn bộ words.json + japaneseCourse.ts + japaneseKanaData.ts
    expect(all.jaKanaRomaji.ok).toBe(true);
    expect(all.jaKanaRomaji.checked).toBeGreaterThanOrEqual(1550);
    expect(all.jaKanaRomaji.errors).toEqual([]);

    // Gieo thử ca lệch JA kana <-> romaji -> cổng PHẢI đỏ
    expect(verifyJaKanaRomajiPair('がっこう', 'gakou').ok).toBe(false);
    expect(verifyJaKanaRomajiPair('しんかんせん', 'shinkasei').ok).toBe(false);
    expect(verifyJaKanaRomajiPair('がっこう', 'gakkou').ok).toBe(true);
    expect(verifyJaKanaRomajiPair('まっちゃ', 'matcha').ok).toBe(true);
  }, 15_000);

  it('Tab C (YL-017): 75 hư từ cơ bản ZH đã hạ đúng chặng (57->S1, 18->S2), 0 hư từ cốt lõi nằm ở S3/S4 & gieo thử bị chặn cứng', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.yl017FnStage.ok).toBe(true);
    expect(all.yl017FnStage.checked).toBe(75);
    expect(all.yl017FnStage.errors).toEqual([]);

    // Gieo thử hư từ cốt lõi 把/常常 bị đẩy lên chặng 3/4 -> cổng PHẢI đỏ
    const badMap = new Map<string, number>([['把', 3], ['常常', 4]]);
    const badRes = verifyZhFunctionWordStageCeiling(badMap);
    expect(badRes.ok).toBe(false);
    expect(badRes.errors.some((e: { hanzi: string }) => e.hanzi === '把')).toBe(true);
    expect(badRes.errors.some((e: { hanzi: string }) => e.hanzi === '常常')).toBe(true);
  }, 15_000);

  it('Tab C (Nhất quán thẻ↔ví dụ ZH + 音乐/变为): 0 ca lệch cách đọc giữa thẻ từ và ví dụ/hội thoại/bài đọc & gieo thử bị chặn cứng', () => {
    const all = verifyAllContentReadings({ root: ROOT });
    expect(all.zhCardExample.ok).toBe(true);
    expect(all.zhCardExample.canonicalWords).toBeGreaterThanOrEqual(1000);
    expect(all.zhCardExample.errors).toEqual([]);
    expect(all.dt2024.ok).toBe(true);

    // Gieo thử 2 lỗi cứng (音乐 yīn lè, 变为 biàn wèi) và lệch thẻ↔ví dụ (学生 xué shēng) -> cổng PHẢI đỏ
    expect(verifyZhSentencePolyphonePinyin('弟弟对英语和音乐很有兴趣。', 'dì di duì yīng yǔ hé yīn lè hěn yǒu xìng qù.').ok).toBe(false);
    expect(verifyZhSentencePolyphonePinyin('水沸腾后变为蒸汽。', 'shuǐ fèi téng hòu biàn wèi zhēng qì.').ok).toBe(false);
    const mockCards: [string, string[]][] = [['学生', ['xué', 'sheng']], ['音乐', ['yīn', 'yuè']]];
    expect(verifyZhCardExamplePinyinPair('我是学生。', 'wǒ shì xué shēng.', mockCards).ok).toBe(false);
    expect(verifyZhCardExamplePinyinPair('我是学生。', 'wǒ shì xué sheng.', mockCards).ok).toBe(true);
  }, 15_000);

  it('Tab C (Cổng chống lẫn clip 3 ngôn ngữ ZH+EN+JA): 0 đụng độ manifest, 0 bất thường độ dài, 0 cụm âm tách rời, 0 hallucination Whisper & gieo thử lẫn clip bị chặn cứng', () => {
    // 1. Báo cáo 6 mục nghi lẫn clip từ live: 0/6 lẫn clip trên đĩa, 0 hallucination sau cắt khoảng lặng thừa
    const audit6Path = path.join(ROOT, 'docs/audit/clip-bleed-6-suspects-audit.json');
    expect(fs.existsSync(audit6Path)).toBe(true);
    const audit6 = JSON.parse(fs.readFileSync(audit6Path, 'utf8')) as {
      verdict: string;
      fullWarehouseCollisionCheck: Record<string, number>;
      fullWarehouseDurationAnomalies: { totalScanned: number; anomalies: number };
      shortClipsMultiBurstBleed: { totalScanned: number; suspects: number };
    };
    expect(audit6.verdict).toBe('ALL_6_SUSPECT_CLIPS_CLEAN_ON_DISK_ZERO_CLIP_BLEED');
    expect(Object.values(audit6.fullWarehouseCollisionCheck).every((v) => v === 0)).toBe(true);
    expect(audit6.fullWarehouseDurationAnomalies.anomalies).toBe(0);
    expect(audit6.shortClipsMultiBurstBleed.suspects).toBe(0);

    // 2. Báo cáo cổng chống lẫn clip toàn kho 3 ngôn ngữ (scripts/audit-clip-integrity.py)
    expect(fs.existsSync(path.join(ROOT, 'scripts/audit-clip-integrity.py'))).toBe(true);
    const gateRptPath = path.join(ROOT, 'docs/audit/clip-integrity-gate-report.json');
    expect(fs.existsSync(gateRptPath)).toBe(true);
    const gateRpt = JSON.parse(fs.readFileSync(gateRptPath, 'utf8')) as {
      structural: {
        totalMp3sScanned: number;
        collisionsCount: number;
        durationAnomaliesCount: number;
        shortClipsScanned: number;
        multiBurstSuspectsCount: number;
      };
      whisperSweep: {
        totalSampled: number;
        passed: number;
        failed: number;
        hallucinationsCount: number;
        passRatePct: number;
      };
    };
    expect(gateRpt.structural.totalMp3sScanned).toBeGreaterThanOrEqual(17_000);
    expect(gateRpt.structural.collisionsCount).toBe(0);
    expect(gateRpt.structural.durationAnomaliesCount).toBe(0);
    expect(gateRpt.structural.shortClipsScanned).toBeGreaterThanOrEqual(5_000);
    expect(gateRpt.structural.multiBurstSuspectsCount).toBe(0);
    expect(gateRpt.whisperSweep.totalSampled).toBeGreaterThanOrEqual(90);
    expect(gateRpt.whisperSweep.hallucinationsCount).toBe(0);
    expect(gateRpt.whisperSweep.passRatePct).toBeGreaterThanOrEqual(98);

    // 3. Gieo thử ca lẫn clip (2 văn bản khác nhau trỏ chung 1 MP3 + 1 clip từ đơn dài bất thường >5s) -> cổng qa:audio PHẢI đỏ
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-clip-bleed-gate-'));
    try {
      const enAudioDir = path.join(tmp, 'public/audio/en');
      const enContentDir = path.join(tmp, 'content/en/stage-1');
      fs.mkdirSync(enAudioDir, { recursive: true });
      fs.mkdirSync(enContentDir, { recursive: true });

      // Tạo 1 MP3 MPEG1 Layer3 48kbps hợp lệ dài ~6.0s (~36.000B) cho từ đơn "hello" -> kích hoạt TOO_LONG_BLEED_SUSPECT
      // đồng thời gán chung cho 2 văn bản "hello" và "goodbye" -> kích hoạt manifestCollisions
      const bigMp3 = Buffer.alloc(36_000, 0x00);
      bigMp3[0] = 0xff;
      bigMp3[1] = 0xfb; // MPEG1 Layer III
      bigMp3[2] = 0x30; // 48 kbps, 44.1 kHz
      bigMp3[3] = 0xc4;
      fs.writeFileSync(path.join(enAudioDir, 'shared.mp3'), bigMp3);
      fs.writeFileSync(
        path.join(enAudioDir, 'manifest.json'),
        JSON.stringify({ hello: 'audio/en/shared.mp3', goodbye: 'audio/en/shared.mp3' }),
      );
      fs.writeFileSync(
        path.join(enContentDir, 'words.json'),
        JSON.stringify([{ id: 'en-1', word: 'hello', examples: [{ en: 'goodbye' }] }]),
      );

      const badRes = verifyAudioIntegrity({ root: tmp, enforceZhFullCoverage: false, enforceSourceMap: false });
      expect(badRes.ok).toBe(false);
      expect(badRes.summary.manifestCollisionsCount).toBe(1);
      expect(badRes.summary.clipDurationAnomaliesCount).toBe(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }, 15_000);

  it('Tab C (YL-150): 1.650/1.650 từ ZH (1.315 lõi + 335 track) đủ hanViet qua cổng 2 chiều Unihan/HVDic & 100% hạt giống giả bạn bè level 2 + gieo lỗi bị chặn cứng', () => {
    const res = checkZhHanVietBackfill({ root: ROOT });
    expect(res.ok).toBe(true);
    expect(res.coreWords).toBe(1315);
    expect(res.trackWords).toBe(335);
    expect(res.totalWords).toBe(1650);
    expect(res.falseFriends.level2).toBeGreaterThanOrEqual(30);
    expect(res.falseFriends.mandatorySeedsVerified).toBeGreaterThanOrEqual(25);
    expect(res.errors).toEqual([]);

    // Gieo thử ca bịa âm Hán-Việt, hạ giả bạn bè kinh điển xuống level 0, và ghi chú >25 từ -> cổng PHẢI đỏ
    const lookup = loadHanVietLookupMap({ root: ROOT });
    expect(verifyZhHanVietWordEntry({ hanzi: '方便', hanViet: 'Phương Tiện', falseFriendLevel: 2, falseFriendNoteVi: 'Không chỉ xe cộ; dùng nói thuận tiện hoặc đi vệ sinh.', meaningVi: 'tiện lợi' }, lookup).ok).toBe(true);
    expect(verifyZhHanVietWordEntry({ hanzi: '方便', hanViet: 'Bịa Đặt', falseFriendLevel: 2, falseFriendNoteVi: 'Cảnh báo ngắn.', meaningVi: 'tiện lợi' }, lookup).ok).toBe(false);
    expect(verifyZhHanVietWordEntry({ hanzi: '虽然', hanViet: 'Tuy Nhiên', falseFriendLevel: 0, meaningVi: 'mặc dù' }, lookup).ok).toBe(false);
    expect(verifyZhHanVietWordEntry({ hanzi: '不仅', hanViet: 'Bất Cẩn', falseFriendLevel: 2, falseFriendNoteVi: 'một hai ba bốn năm sáu bảy tám chín mười mười-một mười-hai mười-ba mười-bốn mười-lăm mười-sáu mười-bảy mười-tám mười-chín hai-mươi hai-mốt hai-hai hai-ba hai-tư hai-lăm hai-sáu', meaningVi: 'không những' }, lookup).ok).toBe(false);
  }, 15_000);

  it('Tab C (YL-151): 1.650/1.650 từ ZH (100% lõi + track) đủ partOfSpeech (12 nhãn chuẩn), literalVi, usageNoteVi thân thiện DT2-008 & gieo lỗi bị chặn cứng', () => {
    const res = checkZhMetadataBackfill({ root: ROOT });
    expect(res.ok).toBe(true);
    expect(res.coreWords).toBe(1315);
    expect(res.coreComplete).toBe(1315);
    expect(res.coreCoveragePct).toBe(100);
    expect(res.trackComplete).toBe(335);
    expect(res.duplicateTemplatesCount).toBe(0);
    expect(res.errors).toEqual([]);

    // Gieo thử nhãn POS ngoài enum, thuật ngữ nặng DT2-008 ở S1, và literalVi lặp meaningVi -> cổng PHẢI đỏ
    expect(verifyZhMetadataWordEntry({ hanzi: '手机', meaningVi: 'điện thoại', partOfSpeech: 'noun', literalVi: '手 (tay) + 机 (máy)', usageNoteVi: 'Dùng gọi điện thoại di động trong đời sống hằng ngày.' }, { stage: 1 }).ok).toBe(false);
    expect(verifyZhMetadataWordEntry({ hanzi: '起来', meaningVi: 'đứng dậy', partOfSpeech: 'Động từ', literalVi: '起 (dậy) + 来 (đến)', usageNoteVi: 'Đây là bổ ngữ xu hướng phức hợp đặt sau động từ chính.' }, { stage: 1 }).ok).toBe(false);
    expect(verifyZhMetadataWordEntry({ hanzi: '手机', meaningVi: 'điện thoại', partOfSpeech: 'Danh từ', literalVi: 'điện thoại', usageNoteVi: 'Dùng gọi điện thoại di động trong đời sống hằng ngày.' }, { stage: 1 }).ok).toBe(false);
  }, 15_000);

  it('Tab C (YL-152): phủ 100% topic ZH/EN/JA + đủ 19/19 chuyên đề ngữ pháp thiếu hẳn (12 ZH · 4 EN · 3 JA) đạt chuẩn QĐ7 & gieo lỗi bị chặn cứng', () => {
    const res = checkGrammarBackfill({ root: ROOT });
    expect(res.ok).toBe(true);
    expect(res.zhTopicsCovered).toBe(28);
    expect(res.zhSpotlightsTotal).toBeGreaterThanOrEqual(41);
    expect(res.enUnitsCovered).toBe(16);
    expect(res.jaUnitsCovered).toBe(16);
    expect(res.mandatoryIdsFound).toBe(19);
    expect(res.mandatoryIdsTotal).toBe(19);
    expect(res.errors).toEqual([]);

    // Gieo thử spotlight dài >120 từ & thiếu commonMistakeVi / ví dụ < 2 -> cổng PHẢI đỏ
    const tooLong = Array.from({ length: 130 }, () => 'từ').join(' ');
    expect(verifyGrammarSpotlightSpec({ title: 'Test', formula: 'A+B', explainVi: tooLong, vsVietnameseVi: 'một hai ba bốn năm sáu bảy tám chín mười', commonMistakeVi: 'một hai ba bốn năm sáu bảy tám chín mười', productionPromptVi: 'Viết câu', grammarMustMatchRe: 'A', examples: [{ hanzi: 'a', audio: 'audio/teacher-3495e8d398ea.mp3' }, { hanzi: 'b', audio: 'audio/teacher-3495e8d398ea.mp3' }] }, { lang: 'zh', root: ROOT, strictNew: true }).ok).toBe(false);
    expect(verifyGrammarSpotlightSpec({ title: 'Test', formula: 'A+B', explainVi: 'Giải thích ngắn gọn.', vsVietnameseVi: 'ngắn', commonMistakeVi: 'ngắn', productionPromptVi: 'Viết câu', grammarMustMatchRe: 'A', examples: [{ target: 'a' }] }, { lang: 'en', root: ROOT, strictNew: true }).ok).toBe(false);
  }, 15_000);

  it('Tab C (YL-015): 1.585/1.585 câu ví dụ ZH đạt 0 rò rỉ stage sau & 0 ký tự ngoài vốn từ điển + gieo rò rỉ bị chặn cứng', () => {
    const res = checkZhExampleStageCoverage({ root: ROOT });
    expect(res.ok).toBe(true);
    expect(res.checked).toBe(1585);
    expect(res.stage1To3Checked).toBeGreaterThanOrEqual(1283);
    expect(res.laterStageLeakedCount).toBe(0);
    expect(res.unknownCharCount).toBe(0);
    expect(res.errors).toEqual([]);

    // Gieo thử 1 câu Stage 1 chứa từ Stage 2 ("地铁站") và 1 câu chứa ký tự ngoài vốn ("汤姆") -> cổng PHẢI đỏ
    const wordStage = new Map([['我', 1], ['去', 1], ['地铁站', 2]]);
    const allowedS1 = new Set(['我', '去']);
    const leak = verifyZhExampleSentenceStageLeak('我去地铁站。', 1, wordStage, allowedS1);
    expect(leak.ok).toBe(false);
    expect(leak.laterStageTokens).toContain('地铁站(S2)');
    const unk = verifyZhExampleSentenceStageLeak('汤姆去北京。', 1, wordStage, allowedS1);
    expect(unk.ok).toBe(false);
    expect(unk.unknownTokens.length).toBeGreaterThan(0);
  }, 15_000);

  it('Tab C (DT2-036 + YL-018): 2.628/2.628 câu ví dụ EN sạch 0/8 khung khuôn mẫu, 0 nhãn B2, 0 rò rỉ stage sau, >= 2.000 surrounding types & gieo lỗi bị chặn cứng', () => {
    const res = checkEnExampleQualityGate({ root: ROOT });
    expect(res.ok).toBe(true);
    expect(res.checked).toBe(2654);
    expect(res.templateViolations).toBe(0);
    expect(res.stageLeakViolations).toBe(0);
    expect(res.uniqueSurroundingTypes).toBeGreaterThanOrEqual(2500);
    expect(res.errors).toEqual([]);

    // Gieo thử 1 câu khuôn cũ, 1 câu nhãn B2, và 1 câu Stage 1 chứa từ Stage 4 -> cổng PHẢI đỏ
    const ws = new Map([['book', 1], ['read', 1], ['corroborate', 4]]);
    const al = new Set(['book', 'read']);
    expect(verifyEnExampleSentenceQuality('You will often hear "book" in natural conversation.', 1, ws, al).ok).toBe(false);
    expect(verifyEnExampleSentenceQuality('You can apply "book" naturally in B2 discussions.', 1, ws, al).ok).toBe(false);
    expect(verifyEnExampleSentenceQuality('We read a book to corroborate this.', 1, ws, al).ok).toBe(false);
  }, 15_000);

  it('Tab C (DT2-043): 2.720/2.720 câu ví dụ JA sạch 0 câu khuôn 会話で「...」をよく使います。, tỉ lệ khung lặp < 10%, >= 3.000 surrounding chunks & gieo lỗi bị chặn cứng', () => {
    const res = checkJaExampleQualityGate({ root: ROOT });
    expect(res.ok).toBe(true);
    expect(res.checked).toBe(2720);
    expect(res.templateViolations).toBe(0);
    expect(res.maxFrameSharePct).toBeLessThan(10);
    expect(res.uniqueSurroundingChunks).toBeGreaterThanOrEqual(3000);
    expect(res.errors).toEqual([]);

    // Gieo thử 1 câu khuôn cũ -> cổng PHẢI đỏ
    expect(verifyJaExampleSentenceQuality('会話で「友達」をよく使います。').ok).toBe(false);
    expect(verifyJaExampleSentenceQuality('週末に友達と映画を見に行きます。').ok).toBe(true);
  }, 15_000);

  it('Tab C (Gaia 10/12 surface locks): khóa clip JA あい/あお/ちつ & ZH 他, preservesPitch chậm, font bộ thủ 氵/口/讠, pinyin tách âm & 0 tên Latin lọt câu ZH', () => {
    const md5 = (rel: string) =>
      crypto.createHash('md5').update(fs.readFileSync(path.join(ROOT, 'public', rel))).digest('hex');

    const jaManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/audio/ja/manifest.json'), 'utf8')) as Record<string, string>;
    const zhManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/audio/zh/manifest.json'), 'utf8')) as Record<string, string>;

    // 1. JA あい/あお/ちつ tồn tại, hợp lệ, và không bao giờ trùng clip với はい
    for (const k of ['あい', 'あお', 'ちつ']) {
      expect(jaManifest[k]).toBeTruthy();
      const buf = fs.readFileSync(path.join(ROOT, 'public', jaManifest[k]));
      expect(inspectMp3Buffer(buf).valid).toBe(true);
      expect(md5(jaManifest[k])).not.toBe(md5(jaManifest['はい']));
    }

    // 2. ZH 他 hợp lệ, khác JA た, và không mang đuôi im lặng dài > 1.0s
    const zhTaPath = zhManifest['他'];
    expect(zhTaPath).toBe('audio/teacher-73809ac0387c.mp3');
    const zhTaInspect = inspectMp3Buffer(fs.readFileSync(path.join(ROOT, 'public', zhTaPath)));
    expect(zhTaInspect.valid).toBe(true);
    expect(zhTaInspect.durationSec).toBeLessThan(1.0);
    expect(md5(zhTaPath)).not.toBe(md5(jaManifest['た']));

    // 3. audioPlayer khóa preservesPitch khi Nghe chậm
    const audioPlayerSrc = fs.readFileSync(path.join(ROOT, 'src/services/audioPlayer.ts'), 'utf8');
    expect(audioPlayerSrc).toContain('pitchedAudio.preservesPitch = true');
    expect(audioPlayerSrc).toContain('pitchedAudio.webkitPreservesPitch = true');

    // 4. --ac-font-ui có fallback Yubao Noto SC cho bộ thủ 氵/口/讠
    const appCss = fs.readFileSync(path.join(ROOT, 'src/styles/app.css'), 'utf8');
    const fontUiLine = appCss.match(/--ac-font-ui\s*:[^;]+;/)?.[0] ?? '';
    expect(fontUiLine).toContain('Yubao Noto SC');

    // 5. Pinyin dính liền tự tách âm tiết chuẩn
    expect(formatPinyinDisplay('wǒhěnhǎo,nǐhǎoma?')).toBe('wǒ hěn hǎo, nǐ hǎo ma?');

    // 6. 0 tên Latin "Linh"/"Yubao" lọt trong chuỗi câu tiếng Trung ở content/ (core + tracks)
    for (const rel of [
      'content/stage-1/lessons.json',
      'content/stage-2/lessons.json',
      'content/stage-3/lessons.json',
      'content/stage-4/lessons.json',
      'content/stage-1/readings.json',
      'content/stage-2/readings.json',
      'content/stage-3/readings.json',
      'content/stage-4/readings.json',
      'content/tracks/bct/stage-3/readings.json',
      'content/tracks/nang-cao/stage-3/readings.json',
    ]) {
      const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      expect(raw).not.toMatch(/[\u4e00-\u9fff](?:Linh|Yubao)|(?:Linh|Yubao)[\u4e00-\u9fff]/);
    }
  });
});
