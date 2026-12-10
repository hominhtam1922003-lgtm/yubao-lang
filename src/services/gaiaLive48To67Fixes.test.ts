import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildUnambiguousIpaQuizOptions,
  getEnglishIpaGroups,
  ipaWordContainsSymbol,
} from '../data/lang/englishIpaData';
import { buildEnFinalConsonantDrill } from './enFinalConsonantDrill';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { KANA_MODIFIERS } from '../data/lang/japaneseKanaData';
import { analyzeHanziVietnamese, buildRadicalAssemblyChallenge } from './hanziEngine';
import type { RadicalsBundle } from './contentLoader';
import type { WordItem } from '../types/curriculum';
import type { LangVocabItem } from '../data/lang/langTypes';
// @ts-expect-error ESM WOFF2 cmap verifier
import { extractWoff2CmapCodepoints } from '../../scripts/verify-font-glyphs.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

function loadAllEnglishVocab(): LangVocabItem[] {
  const out: LangVocabItem[] = ENGLISH_COURSE.units.flatMap((u) => u.words);
  for (const s of [1, 2, 3, 4]) {
    const p = path.join(ROOT, 'content', 'en', `stage-${s}`, 'words.json');
    if (fs.existsSync(p)) {
      const items = JSON.parse(fs.readFileSync(p, 'utf8')) as LangVocabItem[];
      out.push(...items);
    }
  }
  return out;
}

describe('Gaia live audit fixes — (48) IPA font & US/UK chart, (49) IPA quiz & final-consonant drill, (63) JA yoon/Kanji outline/ZH 甜, (67) Romaji font', () => {
  it('(48) & (67): self-hosted Charis SIL WOFF2 fonts cover all IPA & Romaji I/l glyphs and are wired into CSS', () => {
    const requiredIpaAndRomaji = Array.from('əʊɪɜɑɔɒʌæʃʒθðŋɡˈˌːIlieāáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜü');
    for (const file of ['yubao-ipa-400.woff2', 'yubao-ipa-700.woff2']) {
      const abs = path.join(ROOT, 'src', 'assets', 'fonts', file);
      expect(fs.existsSync(abs), `${file} exists`).toBe(true);
      const buf = fs.readFileSync(abs);
      expect(buf.length, `${file} <= 40 KB`).toBeLessThanOrEqual(40 * 1024);
      const cmap = extractWoff2CmapCodepoints(buf) as Set<number>;
      const missing = requiredIpaAndRomaji.filter((ch) => !cmap.has(ch.codePointAt(0)!));
      expect(missing, `${file} missing IPA/Romaji glyphs`).toEqual([]);
    }

    const cjkCss = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'cjk-fonts.css'), 'utf8');
    expect(cjkCss).toContain("font-family: 'Yubao IPA'");
    expect(cjkCss).toContain('yubao-ipa-400.woff2');
    expect(cjkCss).toContain('yubao-ipa-700.woff2');

    const appCss = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'app.css'), 'utf8');
    expect(appCss).toContain('--ac-font-ipa:');
    expect(appCss).toContain('--ac-font-romaji:');
    expect(appCss).toContain('.ipa-text');
    expect(appCss).toContain('.romaji-text');
    expect(appCss).toMatch(/--ac-font-ui:[^;]*'Yubao IPA'/);
  });

  it('(48): 44-IPA chart cleanly separates UK RP vs US GenAm without mixing /oʊ/ with /ɪə eə ʊə/', () => {
    const ukGroups = getEnglishIpaGroups('en-GB');
    const ukAll = ukGroups.flatMap((g) => g.items);
    const ukSymbols = new Set(ukAll.map((it) => it.ipa));
    expect(ukAll.length).toBe(44);
    expect(ukSymbols.has('əʊ')).toBe(true);
    expect(ukSymbols.has('ɒ')).toBe(true);
    expect(ukSymbols.has('ɪə')).toBe(true);
    expect(ukSymbols.has('eə')).toBe(true);
    expect(ukSymbols.has('ʊə')).toBe(true);
    expect(ukSymbols.has('oʊ')).toBe(false);
    expect(ukSymbols.has('ɪr')).toBe(false);
    expect(ukSymbols.has('er')).toBe(false);
    expect(ukSymbols.has('ʊr')).toBe(false);

    const usGroups = getEnglishIpaGroups('en-US');
    const usAll = usGroups.flatMap((g) => g.items);
    const usSymbols = new Set(usAll.map((it) => it.ipa));
    expect(usAll.length).toBe(44);
    expect(usSymbols.has('oʊ')).toBe(true);
    expect(usSymbols.has('ɪr')).toBe(true);
    expect(usSymbols.has('er')).toBe(true);
    expect(usSymbols.has('ʊr')).toBe(true);
    expect(usSymbols.has('əʊ')).toBe(false);
    expect(usSymbols.has('ɪə')).toBe(false);
    expect(usSymbols.has('eə')).toBe(false);
    expect(usSymbols.has('ʊə')).toBe(false);
  });

  it('(49): IPA quiz options are strictly unambiguous across all 44 sounds × US/UK (no coffee /k/+/f/, no pen ambiguity)', () => {
    for (const accent of ['en-US', 'en-GB'] as const) {
      const groups = getEnglishIpaGroups(accent);
      const all = groups.flatMap((g) => g.items);
      for (const target of all) {
        for (const seed of [1, 7, 19, 43, 99]) {
          const { options } = buildUnambiguousIpaQuizOptions(target, groups, seed);
          expect(options.length, `${accent} /${target.ipa}/ (${target.example})`).toBe(4);
          const uniqueIpas = new Set(options.map((o) => o.ipa));
          expect(uniqueIpas.size, `${accent} /${target.ipa}/ unique options`).toBe(4);
          expect(uniqueIpas.has(target.ipa), `${accent} /${target.ipa}/ includes target`).toBe(true);
          // Every distractor must NOT occur in target.wordIpa
          const validMatches = options.filter((o) => o.ipa === target.ipa || ipaWordContainsSymbol(target.wordIpa, o.ipa));
          expect(
            validMatches.map((m) => m.ipa),
            `${accent} target=/${target.ipa}/ (${target.example} ${target.wordIpa}) seed=${seed} had ambiguous distractors`,
          ).toEqual([target.ipa]);
        }
      }
      // Explicitly verify the exact Gaia live examples: coffee and pen
      const coffeeItems = all.filter((it) => it.example.toLowerCase() === 'coffee');
      for (const cItem of coffeeItems) {
        const { options } = buildUnambiguousIpaQuizOptions(cItem, groups, 13);
        const optIpas = options.map((o) => o.ipa);
        if (cItem.ipa === 'k') expect(optIpas).not.toContain('f');
        if (cItem.ipa === 'f') expect(optIpas).not.toContain('k');
      }
      const penItem = all.find((it) => it.example.toLowerCase() === 'pen');
      expect(penItem?.ipa).toBe('p');
      if (penItem) {
        const builtPen = buildUnambiguousIpaQuizOptions(penItem, groups, 13);
        expect(builtPen.targetClassVi).toBe('phụ âm');
        expect(builtPen.options.map((o) => o.ipa)).toContain('p');
        expect(builtPen.options.map((o) => o.ipa)).not.toContain('n');
        expect(builtPen.options.map((o) => o.ipa)).not.toContain('e');
      }
    }
  });

  it('(49): Final-Consonant Drill keeps all 3 options inside active family filter (no spelling giveaway) and pairs similar-length words', () => {
    const allEnWords = loadAllEnglishVocab();
    const pbDrill = buildEnFinalConsonantDrill({ words: allEnWords, questionCount: 10, family: 'stops-pb', seed: 101 });
    expect(pbDrill.length).toBeGreaterThanOrEqual(5);
    for (const q of pbDrill) {
      expect(q.options.length).toBe(3);
      for (const opt of q.options) {
        expect(
          opt.family,
          `stops-pb question target=${q.target.text} leaked option=${opt.text} (${opt.family})`,
        ).toBe('stops-pb');
      }
    }

    const mixedDrill = buildEnFinalConsonantDrill({ words: allEnWords, questionCount: 10, seed: 42 });
    expect(mixedDrill.length).toBe(10);
    for (const q of mixedDrill) {
      expect(q.options.length).toBe(3);
      const uniqueTexts = new Set(q.options.map((o) => o.text.toLowerCase()));
      expect(uniqueTexts.size).toBe(3);
      // Verify distractors are closely matched in length/syllables (no 1-syl work vs 2-syl download)
      const lengths = q.options.map((o) => o.text.length);
      expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(5);
    }
  });

  it('(63a): Japanese yoon table includes all 11 rows (adding にゃ ひゃ みゃ りゃ ぎゃ じゃ びゃ ぴゃ) with MP3 audio registered', () => {
    const yoonGroup = KANA_MODIFIERS.find((g) => /Âm ghép|Yoon/i.test(g.title));
    expect(yoonGroup).toBeDefined();
    const yoonRows = yoonGroup!.items.filter((it) => it.kana.includes('ゃ'));
    expect(yoonRows.length).toBe(11);
    const joined = yoonRows.map((r) => r.kana).join(' ');
    for (const req of ['きゃ', 'しゃ', 'ちゃ', 'にゃ', 'ひゃ', 'みゃ', 'りゃ', 'ぎゃ', 'じゃ', 'びゃ', 'ぴゃ']) {
      expect(joined, `missing yoon row ${req}`).toContain(req);
    }
    const jaManifest = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public', 'audio', 'ja', 'manifest.json'), 'utf8'),
    ) as Record<string, string>;
    for (const row of yoonRows) {
      const rel = jaManifest[row.kana];
      expect(rel, `JA manifest missing audio for ${row.kana}`).toBeTruthy();
      expect(fs.existsSync(path.join(ROOT, 'public', rel)), `MP3 missing on disk: ${rel}`).toBe(true);
    }
  });

  it('(63b): HanziWriter helper renders stroke outline immediately on char data load with high-contrast default color', () => {
    const helperSrc = fs.readFileSync(path.join(ROOT, 'src', 'utils', 'hanziWriterHelper.ts'), 'utf8');
    expect(helperSrc).toContain('onLoadCharDataSuccess');
    expect(helperSrc).toContain('writer.showOutline({ duration: 0 })');
    expect(helperSrc).toContain("outlineColor: opts.outlineColor ?? '#94A3B8'");
  });

  it('(63c): Radical-build for 甜 puts 舌 (left) + 甘 (right, radicalPosition=1) with accurate mnemonic, and honors semantic radical on pictophonetics', () => {
    const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'stage-1', 'words.json'), 'utf8')) as WordItem[];
    const bundle = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'radicals.json'), 'utf8')) as RadicalsBundle;
    const tian = words.find((w) => w.hanzi === '甜');
    expect(tian).toBeDefined();
    expect(tian!.mnemonic).toContain('舌');
    expect(tian!.mnemonic).toContain('甘');
    // Must describe 舌 as left (cái lưỡi) and 甘 as right (bộ cam/ngọt), NOT reversed!
    expect(tian!.mnemonic).toMatch(/Trái là 舌.*phải là bộ 甘/);

    const challenge = buildRadicalAssemblyChallenge([tian!], bundle, 1);
    expect(challenge).not.toBeNull();
    expect(challenge!.char).toBe('甜');
    expect(challenge!.radical).toBe('甘');
    expect(challenge!.otherPart).toBe('舌');
    expect(challenge!.radicalPosition).toBe(1);

    // Also verify pictophonetic right-radical char 到 uses semantic 至 rather than phonetic 刂
    const daoWord: WordItem = {
      id: 'w-test-dao',
      hanzi: '到',
      pinyin: 'dào',
      meaningVi: 'đến',
      topicId: 1,
      radical: '刂',
      level: 1,
      examples: [],
    };
    const daoChallenge = buildRadicalAssemblyChallenge([daoWord], bundle, 1);
    expect(daoChallenge).not.toBeNull();
    expect(daoChallenge!.radical).toBe('至');
    expect(daoChallenge!.otherPart).toBe('刂');
    expect(daoChallenge!.radicalPosition).toBe(0);

    // And verify analysis of 甜 itself is accurate
    const analysis = analyzeHanziVietnamese('甜', bundle, new Map([[tian!.hanzi, tian!]]));
    expect(analysis.radical).toBe('甘');
    expect(analysis.parts).toEqual(['舌', '甘']);
  });
});
