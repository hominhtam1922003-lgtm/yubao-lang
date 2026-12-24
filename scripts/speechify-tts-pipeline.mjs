#!/usr/bin/env node
/**
 * Tủ Sách Mộc Thư — Production Speechify 8-Language TTS Pipeline (`scripts/speechify-tts-pipeline.mjs`)
 *
 * Security & Compliance Invariants:
 *  - Reads authorization ONLY from process.env.SPEECHIFY_API_KEY (single authorized key).
 *  - NEVER accepts raw keys on CLI args, NEVER logs or writes any API key to manifest/logs.
 *  - NEVER rotates across multiple free-tier accounts to bypass provider quotas/limits.
 *  - Defaults to --dry-run (0 network calls, 0 billed characters) for exact character/request estimation.
 *  - Content-addressed SHA-256 idempotency key prevents duplicate synthesis/double-billing on re-runs.
 *  - Exponential backoff on HTTP 429; immediate fail-fast on HTTP 401/403/402.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'public/data');
const OUT_MANIFEST = path.join(DATA_DIR, 'audio-manifest.json');
const OUT_AUDIO_DIR = path.resolve(process.cwd(), 'audio-staging');

// Verified live against GET https://api.speechify.ai/v1/voices (1,108 voices, simba-3.5)
export const SPEECHIFY_VOICE_CATALOG = {
  zh: { locale: 'zh-CN', primary: 'nanxu', secondary: 'xubai', model: 'simba-3.5', learnRate: 0.74, sentenceRate: 0.92 },
  en: { locale: 'en-US', primary: 'carly', secondary: 'alfonso', model: 'simba-3.5', learnRate: 0.82, sentenceRate: 0.96 },
  'en-AU': { locale: 'en-AU', primary: 'kim', secondary: 'linda', model: 'simba-3.5', learnRate: 0.84, sentenceRate: 0.96 },
  ja: { locale: 'ja-JP', primary: 'akari', secondary: 'daiki', model: 'simba-3.5', learnRate: 0.78, sentenceRate: 0.94 },
  ko: { locale: 'ko-KR', primary: 'ah-reum', secondary: 'dae-hyun', model: 'simba-3.5', learnRate: 0.78, sentenceRate: 0.94 },
  th: { locale: 'th-TH', primary: 'kanya', secondary: 'kittisak', model: 'simba-3.5', learnRate: 0.72, sentenceRate: 0.9 },
  de: { locale: 'de-DE', primary: 'amalia', secondary: 'anton', model: 'simba-3.5', learnRate: 0.8, sentenceRate: 0.94 },
  fr: { locale: 'fr-FR', primary: 'adeline', secondary: 'alexandre', model: 'simba-3.5', learnRate: 0.8, sentenceRate: 0.94 },
};

// 29 Mandatory Mandarin Polyphones (chữ đa âm) requiring disambiguating anchor-word locking
export const ZH_POLYPHONE_ANCHORS = {
  行: { xing: '银行 · 行', hang: '行业 · 行' },
  长: { chang: '长城 · 长', zhang: '成长 · 长' },
  乐: { le: '快乐 · 乐', yue: '音乐 · 乐' },
  重: { zhong: '重要 · 重', chong: '重复 · 重' },
  还: { hai: '还有 · 还', huan: '归还 · 还' },
  得: { de: '得到 · 得', dei: '必须得 · 得' },
  着: { zhe: '看着 · 着', zhao: '着急 · 着' },
  了: { le: '好了 · 了', liao: '了解 · 了' },
  为: { wei4: '因为 · 为', wei2: '成为 · 为' },
  发: { fa1: '发现 · 发', fa4: '头发 · 发' },
  干: { gan1: '干净 · 干', gan4: '干活 · 干' },
  看: { kan4: '看见 · 看', kan1: '看守 · 看' },
  好: { hao3: '很好 · 好', hao4: '爱好 · 好' },
  少: { shao3: '多少 · 少', shao4: '少年 · 少' },
  空: { kong1: '天空 · 空', kong4: '有空 · 空' },
  都: { dou1: '都是 · 都', du1: '首都 · 都' },
  当: { dang1: '当然 · 当', dang4: '上当 · 当' },
  应: { ying1: '应该 · 应', ying4: '答应 · 应' },
  相: { xiang1: '相信 · 相', xiang4: '照相 · 相' },
  觉: { jue2: '觉得 · 觉', jiao4: '睡觉 · 觉' },
  系: { xi4: '关系 · 系', ji4: '系鞋带 · 系' },
  结: { jie2: '结果 · 结', jie1: '结实 · 结' },
  解: { jie3: '解决 · 解', xie4: '姓解 · 解' },
  调: { diao4: '调查 · 调', tiao2: '调整 · 调' },
  转: { zhuan3: '转弯 · 转', zhuan4: '转动 · 转' },
  藏: { cang2: '收藏 · 藏', zang4: '西藏 · 藏' },
  薄: { bao2: '很薄 · 薄', bo2: '薄弱 · 薄' },
  差: { cha4: '差不多 · 差', chai1: '出差 · 差' },
  载: { zai4: '下载 · 载', zai3: '记载 · 载' },
  曾: { ceng2: '曾经 · 曾', zeng1: '姓曾 · 曾' },
  乘: { cheng2: '乘坐 · 乘', sheng4: '千乘 · 乘' },
  盛: { sheng4: '盛开 · 盛', cheng2: '盛饭 · 盛' },
  省: { sheng3: '省钱 · 省', xing3: '反省 · 省' },
  似: { si4: '似乎 · 似', shi4: '似的 · 似' },
  熟: { shu2: '熟悉 · 熟', shou2: '熟了 · 熟' },
  血: { xue4: '血液 · 血', xie3: '流血 · 血' },
  没: { mei2: '没有 · 没', mo4: '淹没 · 没' },
  泊: { bo2: '停泊 · 泊', po1: '湖泊 · 泊' },
  模: { mo2: '模型 · 模', mu2: '模样 · 模' },
  给: { gei3: '给你 · 给', ji3: '供给 · 给' },
};

export function normalizeTextForTts(text) {
  return String(text || '')
    .normalize('NFC')
    .replace(/‿/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeAudioJobHash({ lang, text, voiceId, model, speed, override = '', purpose = 'word' }) {
  const payload = [lang, normalizeTextForTts(text), voiceId, model, String(speed), override, purpose].join('|');
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 20);
}

export function buildSpeechifySsml(lang, text, speed, isHardPolyphone = false) {
  const safe = normalizeTextForTts(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const pct = `${Math.round(speed * 100)}%`;
  if (lang === 'zh' && isHardPolyphone && safe.length === 1) {
    // Hard-word formula: clear slow single char -> 700ms shadowing pause -> repeat single char
    return `<speak><prosody rate="${pct}">${safe}</prosody><break time="700ms"/><prosody rate="${pct}">${safe}</prosody></speak>`;
  }
  return `<speak><prosody rate="${pct}">${safe}</prosody></speak>`;
}

export function planAllAudioJobs(targetLangs = Object.keys(SPEECHIFY_VOICE_CATALOG)) {
  const seenHashes = new Set();
  const jobs = [];
  const summaryByLang = {};

  for (const lang of targetLangs) {
    const voiceCfg = SPEECHIFY_VOICE_CATALOG[lang];
    const jsonPath = path.join(DATA_DIR, `${lang}-world-compiled.json`);
    if (!voiceCfg || !fs.existsSync(jsonPath)) continue;

    const corpus = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    let wordJobs = 0;
    let exJobs = 0;
    let totalChars = 0;

    for (const [atomId, atom] of Object.entries(corpus.atoms || {})) {
      const cleanWord = normalizeTextForTts(atomId);
      if (cleanWord) {
        const isPoly = lang === 'zh' && Boolean(ZH_POLYPHONE_ANCHORS[cleanWord]);
        const speed = atom.t === 1 ? voiceCfg.learnRate : voiceCfg.sentenceRate;
        const hash = computeAudioJobHash({
          lang,
          text: cleanWord,
          voiceId: voiceCfg.primary,
          model: voiceCfg.model,
          speed,
          override: isPoly ? 'polyphone-locked' : '',
          purpose: 'word',
        });
        if (!seenHashes.has(hash)) {
          seenHashes.add(hash);
          jobs.push({
            hash,
            lang,
            atomId,
            purpose: 'word',
            text: cleanWord,
            ssml: buildSpeechifySsml(lang, cleanWord, speed, isPoly),
            voiceId: voiceCfg.primary,
            model: voiceCfg.model,
            speed,
            relPath: `v1/${lang}/words/${hash}.mp3`,
          });
          wordJobs++;
          totalChars += cleanWord.length * (isPoly ? 2 : 1);
        }
      }

      const exSentence = atom.ex?.[0] ? normalizeTextForTts(atom.ex[0]) : '';
      if (exSentence) {
        const hash = computeAudioJobHash({
          lang,
          text: exSentence,
          voiceId: voiceCfg.primary,
          model: voiceCfg.model,
          speed: voiceCfg.sentenceRate,
          purpose: 'example',
        });
        if (!seenHashes.has(hash)) {
          seenHashes.add(hash);
          jobs.push({
            hash,
            lang,
            atomId,
            purpose: 'example',
            text: exSentence,
            ssml: buildSpeechifySsml(lang, exSentence, voiceCfg.sentenceRate, false),
            voiceId: voiceCfg.primary,
            model: voiceCfg.model,
            speed: voiceCfg.sentenceRate,
            relPath: `v1/${lang}/examples/${hash}.mp3`,
          });
          exJobs++;
          totalChars += exSentence.length;
        }
      }
    }

    summaryByLang[lang] = {
      locale: voiceCfg.locale,
      primaryVoice: voiceCfg.primary,
      secondaryVoice: voiceCfg.secondary,
      model: voiceCfg.model,
      wordJobs,
      exampleJobs: exJobs,
      totalJobs: wordJobs + exJobs,
      estimatedChars: totalChars,
    };
  }

  return { jobs, summaryByLang };
}

async function main() {
  const args = process.argv.slice(2);
  const execute = args.includes('--execute');
  const langArg = args.find((a) => a.startsWith('--lang='))?.split('=')[1];
  const limitArg = Number(args.find((a) => a.startsWith('--limit='))?.split('=')[1] || '0');
  const targetLangs = langArg ? [langArg] : Object.keys(SPEECHIFY_VOICE_CATALOG);

  const { jobs, summaryByLang } = planAllAudioJobs(targetLangs);
  const totalChars = Object.values(summaryByLang).reduce((s, x) => s + x.estimatedChars, 0);

  console.log('=== TỦ SÁCH MỘC THƯ — SPEECHIFY 8-LANGUAGE TTS PLAN ===');
  for (const [lang, s] of Object.entries(summaryByLang)) {
    console.log(
      `${lang.padEnd(6)} | ${s.locale.padEnd(5)} | voice=${s.primaryVoice.padEnd(8)} (${s.model}) | jobs=${String(s.totalJobs).padStart(5)} (w:${s.wordJobs} ex:${s.exampleJobs}) | chars=${String(s.estimatedChars).padStart(7)}`,
    );
  }
  console.log(`TOTAL DEDUPED JOBS: ${jobs.length} | ESTIMATED BILLABLE CHARS: ${totalChars.toLocaleString('en-US')}`);

  if (!execute) {
    console.log('[DRY-RUN] 0 network calls made, 0 characters billed. Set SPEECHIFY_API_KEY env var and pass --execute --limit=N only after key rotation & R2 provisioning.');
    return;
  }

  const apiKey = process.env.SPEECHIFY_API_KEY;
  if (!apiKey) {
    console.error('[BLOCKED] Missing process.env.SPEECHIFY_API_KEY. Refusing to run.');
    process.exit(1);
  }

  fs.mkdirSync(OUT_AUDIO_DIR, { recursive: true });
  const existingManifest = fs.existsSync(OUT_MANIFEST)
    ? JSON.parse(fs.readFileSync(OUT_MANIFEST, 'utf8'))
    : { schemaVersion: 1, provider: 'speechify', updatedAt: null, files: {} };

  const slice = limitArg > 0 ? jobs.slice(0, limitArg) : jobs;
  let synthesized = 0;
  let skipped = 0;

  for (const job of slice) {
    if (existingManifest.files[job.hash]?.status === 'ok') {
      skipped++;
      continue;
    }

    let attempt = 0;
    let done = false;
    while (attempt < 4 && !done) {
      attempt++;
      const res = await fetch('https://api.speechify.ai/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          input: job.ssml,
          voice_id: job.voiceId,
          model: job.model,
          audio_format: 'mp3',
        }),
      });

      if (res.status === 401 || res.status === 402 || res.status === 403) {
        console.error(`[FAIL-FAST] HTTP ${res.status} — stopping batch immediately to protect quota.`);
        process.exit(2);
      }
      if (res.status === 429) {
        const waitMs = Math.min(15_000, 1000 * Math.pow(2, attempt));
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      if (!res.ok) {
        console.error(`[WARN] Job ${job.hash} failed HTTP ${res.status}`);
        break;
      }

      const body = await res.json();
      const buf = Buffer.from(body.audio_data, 'base64');
      const fileOut = path.join(OUT_AUDIO_DIR, job.relPath);
      fs.mkdirSync(path.dirname(fileOut), { recursive: true });
      fs.writeFileSync(fileOut, buf);

      existingManifest.files[job.hash] = {
        relPath: job.relPath,
        lang: job.lang,
        atomId: job.atomId,
        purpose: job.purpose,
        voiceId: job.voiceId,
        model: job.model,
        bytes: buf.length,
        sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        billableChars: body.billable_characters_count ?? job.text.length,
        status: 'ok',
        generatedAt: new Date().toISOString(),
      };
      synthesized++;
      done = true;
    }
  }

  existingManifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(existingManifest, null, 2) + '\n', 'utf8');
  console.log(`[DONE] synthesized=${synthesized}, skipped=${skipped}, manifest=${OUT_MANIFEST}`);
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
if (isCli) {
  main().catch((err) => {
    console.error('[FATAL]', String(err?.message || err).replace(/sk_[a-zA-Z0-9_-]+/g, '[REDACTED]'));
    process.exit(1);
  });
}
