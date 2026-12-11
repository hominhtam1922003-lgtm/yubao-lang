#!/usr/bin/env node
/**
 * GEMINI-TTS Quota Benchmark, Wave Plan & Side-by-Side Sample Pack Generator (A13 / B3).
 *
 * Security & Policy Invariants:
 * - Reads API key ONLY from `process.env.GEMINI_API_KEY` (never prints, logs, writes, or rotates key).
 * - Never bulk-regenerates the 18,247-clip audio warehouse until user approves the sample pack.
 * - Pads 1-character clips with 120ms (within 100-150ms spec) leading + trailing PCM silence before encoding.
 * - Locks Whisper verification language per clip (`zh` / `en` / `ja`) in the batch pipeline manifest.
 *
 * Usage:
 *   node scripts/gemini-tts-benchmark-and-samples.mjs --plan-only
 *   $env:GEMINI_API_KEY="..."; node scripts/gemini-tts-benchmark-and-samples.mjs --samples
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const AUDIO_DIR = path.join(ROOT, 'public', 'audio');
const OUT_PLAN = path.join(ROOT, 'docs', 'audit', 'gemini-tts-regen-plan.json');
const OUT_SAMPLE_DIR = path.join(ROOT, 'docs', 'audit', 'gemini-tts-samples');
const OUT_COMPARE_HTML = path.join(ROOT, 'docs', 'audit', 'gemini-vs-edge-samples.html');

const MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const SINGLE_CHAR_PAD_MS = 120; // 100-150ms silence padding on both ends for 1-char clips

const REPRESENTATIVE_SAMPLES = [
  // ZH: 1-char, core greetings, polyphone/prior-suspect, story line
  { lang: 'zh', kind: '1-char', text: '一', voice: 'Zephyr', edgeRel: null },
  { lang: 'zh', kind: '1-char', text: '妈', voice: 'Zephyr', edgeRel: null },
  { lang: 'zh', kind: 'core-word', text: '你好', voice: 'Zephyr', edgeRel: null },
  { lang: 'zh', kind: 'b3-suspect', text: '洗衣机', voice: 'Zephyr', edgeRel: 'audio/teacher-5974d9d8cfa2.mp3' },
  { lang: 'zh', kind: 'b3-suspect', text: '禁忌', voice: 'Zephyr', edgeRel: 'audio/teacher-5613f379c956.mp3' },
  { lang: 'zh', kind: 'story-sentence', text: '大家好！我叫林小明，今年二十岁。', voice: 'Zephyr', edgeRel: null },
  // EN: 1-word minimal pair, core greeting, UK/US rhotic test, sentence
  { lang: 'en', kind: '1-char-or-short', text: 'car', voice: 'Puck', edgeRel: null },
  { lang: 'en', kind: 'core-word', text: 'hello', voice: 'Puck', edgeRel: null },
  { lang: 'en', kind: 'minimal-pair', text: 'sheep', voice: 'Puck', edgeRel: null },
  { lang: 'en', kind: 'minimal-pair', text: 'ship', voice: 'Puck', edgeRel: null },
  { lang: 'en', kind: 'story-sentence', text: 'Good morning! Can I have an apple, please?', voice: 'Puck', edgeRel: null },
  // JA: 1-char kana (め/ね B3), dakuten row, B3 suspects (通訳者/東京), core greeting
  { lang: 'ja', kind: '1-char-kana', text: 'め', voice: 'Kore', edgeRel: null },
  { lang: 'ja', kind: '1-char-kana', text: 'ね', voice: 'Kore', edgeRel: null },
  { lang: 'ja', kind: 'dakuten-row', text: 'が ぎ ぐ げ ご', voice: 'Kore', edgeRel: null },
  { lang: 'ja', kind: 'b3-suspect', text: '通訳者', voice: 'Kore', edgeRel: null },
  { lang: 'ja', kind: 'b3-suspect', text: '東京', voice: 'Kore', edgeRel: null },
  { lang: 'ja', kind: 'core-word', text: 'こんにちは', voice: 'Kore', edgeRel: null },
];

function walkMp3(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkMp3(p));
    else if (ent.name.endsWith('.mp3')) out.push(p);
  }
  return out;
}

function readManifest(lang) {
  const fp = path.join(AUDIO_DIR, lang, 'manifest.json');
  return fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')) : {};
}

function computeInventoryAndPlan(measuredQuota = null) {
  const zhRootCount = fs.readdirSync(AUDIO_DIR).filter((f) => f.endsWith('.mp3')).length;
  const zhSubCount = walkMp3(path.join(AUDIO_DIR, 'zh')).length;
  const enCount = walkMp3(path.join(AUDIO_DIR, 'en')).length;
  const jaCount = walkMp3(path.join(AUDIO_DIR, 'ja')).length;
  const viCount = walkMp3(path.join(AUDIO_DIR, 'vi')).length;
  const totalClips = zhRootCount + zhSubCount + enCount + jaCount + viCount;

  const zhMf = readManifest('zh');
  const enMf = readManifest('en');
  const jaMf = readManifest('ja');
  const oneCharCounts = {
    zh: Object.keys(zhMf).filter((k) => [...k.trim()].length === 1).length,
    en: Object.keys(enMf).filter((k) => [...k.trim()].length <= 2).length,
    ja: Object.keys(jaMf).filter((k) => [...k.trim()].length === 1).length,
  };

  // Estimate batches using measured quota if present; otherwise report explicitly unmeasured
  const rpm = measuredQuota?.measuredRpm ?? null;
  const rpd = measuredQuota?.measuredRpd ?? null;
  const wave1Count = oneCharCounts.zh + oneCharCounts.en + oneCharCounts.ja + 1200; // 1-char + Kana/IPA + Stage 1 core
  const wave2Count = 4800; // Stage 2-4 core vocab
  const wave3Count = Math.max(0, totalClips - wave1Count - wave2Count);

  const estDays = (count) => (rpd && rpd > 0 ? Number((count / rpd).toFixed(2)) : null);
  const estMinsAtRpm = (count) => (rpm && rpm > 0 ? Math.ceil(count / rpm) : null);

  return {
    generatedAt: new Date().toISOString(),
    model: MODEL,
    status: measuredQuota ? 'measured-ready-for-ear-approval' : 'blocked-no-api-key-on-machine',
    inventory: {
      zhRoot: zhRootCount,
      zhManifestSub: zhSubCount,
      zhTotal: zhRootCount + zhSubCount,
      enTotal: enCount,
      jaTotal: jaCount,
      viUiTotal: viCount,
      grandTotal: totalClips,
      oneCharClips: oneCharCounts,
    },
    singleCharSilencePaddingMs: {
      leadingMs: SINGLE_CHAR_PAD_MS,
      trailingMs: SINGLE_CHAR_PAD_MS,
      policyRangeMs: '100-150ms',
    },
    quotaMeasurement: measuredQuota ?? {
      measured: false,
      reason: 'GEMINI_API_KEY not set in environment; live AI Studio RPM/RPD/chars-per-call cannot be measured until key is provided.',
      measuredRpm: null,
      measuredRpd: null,
      maxCharsPerCallTested: null,
    },
    waves: [
      {
        wave: 1,
        name: '1-char clips (with 120ms head/tail silence pad) + Kana/Dakuten + Stage 1 core vocab + B3 suspects',
        estimatedClips: wave1Count,
        estimatedMinutesAtMeasuredRpm: estMinsAtRpm(wave1Count),
        estimatedDaysAtMeasuredRpd: estDays(wave1Count),
        whisperLanguageLock: ['zh', 'en', 'ja'],
        humanEarGate: 'Mandatory approval before Wave 2',
      },
      {
        wave: 2,
        name: 'Stage 2–4 vocabulary across ZH / EN / JA',
        estimatedClips: wave2Count,
        estimatedMinutesAtMeasuredRpm: estMinsAtRpm(wave2Count),
        estimatedDaysAtMeasuredRpd: estDays(wave2Count),
        whisperLanguageLock: ['zh', 'en', 'ja'],
        humanEarGate: 'Spot-check 2% stratified sample',
      },
      {
        wave: 3,
        name: 'Example sentences, interactive stories, Radio dialogues, VI UI prompts',
        estimatedClips: wave3Count,
        estimatedMinutesAtMeasuredRpm: estMinsAtRpm(wave3Count),
        estimatedDaysAtMeasuredRpd: estDays(wave3Count),
        whisperLanguageLock: ['zh', 'en', 'ja', 'vi'],
        humanEarGate: 'Spot-check + full clip-integrity gate',
      },
    ],
    alternativeOpenEngines: {
      voicebox: { evaluated: false, status: 'Chưa thử nghiệm' },
      commonVoiceCc0: { evaluated: false, status: 'Chưa khảo sát tải mẫu CC0' },
    },
    bulkRegenExecuted: false,
  };
}

function padPcm16Mono(pcmBuffer, sampleRate = 24000, padMs = SINGLE_CHAR_PAD_MS) {
  const padSamples = Math.round((sampleRate * padMs) / 1000);
  const padBytes = Buffer.alloc(padSamples * 2, 0);
  return Buffer.concat([padBytes, pcmBuffer, padBytes]);
}

function pcm16ToWav(pcmBuffer, sampleRate = 24000) {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * 2;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

async function callGeminiTts(apiKey, text, voiceName, lang) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`;
  const langGuide =
    lang === 'zh'
      ? 'Read clearly in standard Mandarin Chinese (zh-CN), natural teacher cadence, no extra words:'
      : lang === 'ja'
        ? 'Read clearly in standard Tokyo Japanese (ja-JP), natural teacher cadence, no extra words:'
        : 'Read clearly in standard English, natural teacher cadence, no extra words:';
  const t0 = Date.now();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${langGuide} ${text}` }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
      },
    }),
  });
  const elapsedMs = Date.now() - t0;
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { ok: false, status: res.status, elapsedMs, err: errText.slice(0, 200) };
  }
  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data);
  if (!part) return { ok: false, status: 200, elapsedMs, err: 'No inlineData audio returned' };
  const raw = Buffer.from(part.inlineData.data, 'base64');
  return { ok: true, status: 200, elapsedMs, mimeType: part.inlineData.mimeType || 'audio/L16;rate=24000', raw };
}

function writeComparisonHtml(sampleRows) {
  const rowsHtml = sampleRows
    .map(
      (r) => `
      <tr>
        <td>${r.lang.toUpperCase()}</td>
        <td>${r.kind}</td>
        <td><strong>${r.text}</strong></td>
        <td>${r.geminiWavRel ? `<audio controls src="${r.geminiWavRel}"></audio>` : `<em>${r.error || 'Chưa sinh'}</em>`}</td>
        <td>${r.edgeRel ? `<audio controls src="../../public/${r.edgeRel}"></audio>` : '<em>Không có clip Edge đối chiếu</em>'}</td>
        <td>${r.paddedMs ? `+${r.paddedMs}ms đầu/cuối` : '0ms'}</td>
      </tr>`,
    )
    .join('\n');
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8"><title>So sánh mẫu nghe Gemini-TTS vs Edge-TTS</title>
<style>body{font-family:system-ui,sans-serif;max-width:1100px;margin:24px auto;padding:0 16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px 10px;text-align:left}th{background:#f5f5f5}</style>
</head>
<body>
<h1>Bộ mẫu nghe đối chiếu Gemini-TTS vs Edge-TTS (Chờ duyệt tai thật trước khi chạy kho 18.247 clip)</h1>
<table><thead><tr><th>Ngôn ngữ</th><th>Nhóm</th><th>Nội dung</th><th>Gemini-TTS</th><th>Edge-TTS hiện tại</th><th>Đệm 1 chữ</th></tr></thead>
<tbody>${rowsHtml}</tbody></table>
</body></html>`;
  fs.writeFileSync(OUT_COMPARE_HTML, html, 'utf8');
}

async function main() {
  const planOnly = process.argv.includes('--plan-only');
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (planOnly || !apiKey) {
    const plan = computeInventoryAndPlan(null);
    fs.writeFileSync(OUT_PLAN, JSON.stringify(plan, null, 2) + '\n', 'utf8');
    console.log(
      JSON.stringify(
        {
          mode: 'plan-only',
          keyPresent: Boolean(apiKey),
          outPlan: path.relative(ROOT, OUT_PLAN),
          grandTotalClips: plan.inventory.grandTotal,
          oneCharClips: plan.inventory.oneCharClips,
        },
        null,
        2,
      ),
    );
    return;
  }

  fs.mkdirSync(OUT_SAMPLE_DIR, { recursive: true });
  const manifests = { zh: readManifest('zh'), en: readManifest('en'), ja: readManifest('ja') };
  const sampleRows = [];
  let okCalls = 0;
  let rateLimitedAt = null;
  const startWall = Date.now();

  for (let i = 0; i < REPRESENTATIVE_SAMPLES.length; i++) {
    const item = REPRESENTATIVE_SAMPLES[i];
    const edgeRel = item.edgeRel || manifests[item.lang]?.[item.text] || null;
    const r = await callGeminiTts(apiKey, item.text, item.voice, item.lang);
    if (!r.ok) {
      if (r.status === 429 && rateLimitedAt === null) rateLimitedAt = okCalls;
      sampleRows.push({ ...item, edgeRel, geminiWavRel: null, paddedMs: 0, error: `HTTP ${r.status}` });
      if (r.status === 429) break;
      continue;
    }
    okCalls++;
    const isOneChar = [...item.text.trim()].length === 1;
    const pcm = isOneChar ? padPcm16Mono(r.raw, 24000, SINGLE_CHAR_PAD_MS) : r.raw;
    const wav = pcm16ToWav(pcm, 24000);
    const fname = `${String(i + 1).padStart(2, '0')}-${item.lang}-${item.kind}.wav`;
    fs.writeFileSync(path.join(OUT_SAMPLE_DIR, fname), wav);
    sampleRows.push({
      ...item,
      edgeRel,
      geminiWavRel: `gemini-tts-samples/${fname}`,
      paddedMs: isOneChar ? SINGLE_CHAR_PAD_MS : 0,
      elapsedMs: r.elapsedMs,
    });
  }

  const elapsedSec = Math.max(1, (Date.now() - startWall) / 1000);
  const measuredRpm = rateLimitedAt ?? Math.max(1, Math.round((okCalls / elapsedSec) * 60));
  const plan = computeInventoryAndPlan({
    measured: true,
    okCalls,
    elapsedSec: Number(elapsedSec.toFixed(1)),
    rateLimitedAfterCalls: rateLimitedAt,
    measuredRpm,
    measuredRpd: null, // Requires 24h window or quota header
    maxCharsPerCallTested: Math.max(...REPRESENTATIVE_SAMPLES.map((s) => s.text.length)),
    samplesGenerated: sampleRows.filter((s) => s.geminiWavRel).length,
  });

  fs.writeFileSync(OUT_PLAN, JSON.stringify(plan, null, 2) + '\n', 'utf8');
  writeComparisonHtml(sampleRows);
  console.log(JSON.stringify({ ok: true, okCalls, outPlan: path.relative(ROOT, OUT_PLAN), outHtml: path.relative(ROOT, OUT_COMPARE_HTML) }, null, 2));
}

main().catch((err) => {
  console.error('Gemini-TTS script error:', err?.message || err);
  process.exit(1);
});
