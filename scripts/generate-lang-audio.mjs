/**
 * Script sinh gói MP3 Neural bản xứ (Microsoft Edge Neural TTS — đồng thời, tự resume, tự thử lại).
 * Chế độ chạy:
 *   node scripts/generate-lang-audio.mjs zh          -> Điền đủ 100% câu ví dụ thiếu trong content/ + Chặng 0 ZH + manifest zh
 *   node scripts/generate-lang-audio.mjs en-core     -> Chặng 0 EN + Onboarding + toàn bộ từ vựng Stage 1 EN
 *   node scripts/generate-lang-audio.mjs ja-core     -> Chặng 0 JA + Onboarding + toàn bộ từ vựng Stage 1 JA
 *   node scripts/generate-lang-audio.mjs en          -> Toàn bộ Chặng 0 + Stage 1..4 (từ + câu ví dụ) Tiếng Anh
 *   node scripts/generate-lang-audio.mjs ja          -> Toàn bộ Chặng 0 + Stage 1..4 (từ + câu ví dụ) Tiếng Nhật
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { validateSpokenSourceText } from './audio-qa-gate.mjs';

const mode = process.argv[2] || 'zh';
const CONCURRENCY = Math.max(1, Number(process.env.TTS_CONCURRENCY || 6));
const root = process.cwd();
const pubDir = path.join(root, 'public');

function sha12(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
}

function walkJsonFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkJsonFiles(p, out);
    else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}

function extractFoundationSpeaks(lang) {
  const fc = fs.readFileSync(path.join(root, 'src', 'data', 'foundationCourse.ts'), 'utf8');
  const [zhPart, rest] = fc.split('const JA_FOUNDATION');
  const [jaPart, enPart] = rest.split('const EN_FOUNDATION');
  const block = lang === 'zh' ? zhPart : lang === 'ja' ? jaPart : enPart;
  return [...new Set([...block.matchAll(/speakText:\s*'([^']+)'/g)].map((m) => m[1].trim()).filter(Boolean))];
}

const ONBOARDING_SAMPLES = {
  zh: ['你好', '你好！欢迎来到 Yubao。'],
  en: ["How's it going?", 'Hello! Welcome to Yubao Language Academy.'],
  ja: ['おはよう', 'こんにちは！はじめまして。'],
};

async function synthToFile(MsEdgeTTS, OUTPUT_FORMAT, voice, text, absPath, retries = 3, force = false) {
  const srcCheck = validateSpokenSourceText(text, voice.startsWith('zh') ? 'zh' : voice.startsWith('ja') ? 'ja' : 'en');
  if (!srcCheck.ok) {
    throw new Error(`Blocked unsafe TTS source text (${srcCheck.errors.join(',')}): ${JSON.stringify(text)}`);
  }
  if (!force && fs.existsSync(absPath) && fs.statSync(absPath).size > 200) return false;
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text);
      const chunks = [];
      for await (const ch of audioStream) chunks.push(ch);
      const buf = Buffer.concat(chunks);
      if (buf.length < 200) throw new Error(`Empty audio (${buf.length} bytes)`);
      fs.writeFileSync(absPath, buf);
      return true;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 350 * attempt));
    }
  }
  throw lastErr;
}

async function runPool(items, concurrency, worker) {
  let nextIdx = 0;
  let generated = 0;
  let failed = 0;
  async function runner() {
    while (nextIdx < items.length) {
      const i = nextIdx++;
      try {
        const created = await worker(items[i], i);
        if (created) generated++;
      } catch (err) {
        failed++;
        console.error(`[yubao-audio] Lỗi mục #${i}:`, err?.message || err);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => runner()));
  return { generated, failed };
}

async function runZh(MsEdgeTTS, OUTPUT_FORMAT) {
  const voice = 'zh-CN-XiaoxiaoNeural';
  const jsonFiles = walkJsonFiles(path.join(root, 'content')).filter((p) => {
    const rel = path.relative(root, p).replace(/\\/g, '/');
    return !rel.startsWith('content/en/') && !rel.startsWith('content/ja/');
  });

  const zhExisting = new Map();
  const tasks = [];
  const modifiedFiles = new Map();

  for (const file of jsonFiles) {
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      continue;
    }
    const arr = Array.isArray(parsed) ? parsed : parsed.words || parsed.items || [];
    for (const w of arr) {
      if (!w || !w.hanzi) continue;
      if (w.audio && fs.existsSync(path.join(pubDir, w.audio))) {
        zhExisting.set(w.hanzi.trim(), w.audio);
      }
      if (Array.isArray(w.examples)) {
        for (const ex of w.examples) {
          if (!ex || !ex.hanzi) continue;
          const clean = ex.hanzi.trim();
          if (ex.audio && fs.existsSync(path.join(pubDir, ex.audio))) {
            zhExisting.set(clean, ex.audio);
          } else {
            const rel = `audio/teacher-${sha12(clean)}.mp3`;
            ex.audio = rel;
            modifiedFiles.set(file, parsed);
            tasks.push({ text: clean, rel, abs: path.join(pubDir, rel) });
          }
        }
      }
    }
  }

  // Thêm toàn bộ ZH Foundation + Onboarding + cụm Lego/PinyinLab trong src/ vào manifest public/audio/zh/manifest.json
  const manifestPath = path.join(pubDir, 'audio', 'zh', 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const srcExtraZh = [];
  for (const relSrc of [
    'src/services/duoSessionGenerator.ts',
    'src/screens/StoriesScreen.ts',
    'src/screens/RadioScreen.ts',
    'src/screens/PinyinLabScreen.ts',
  ]) {
    const absSrc = path.join(root, relSrc);
    if (!fs.existsSync(absSrc)) continue;
    const body = fs.readFileSync(absSrc, 'utf8');
    for (const m of body.matchAll(/(?:hanzi|exampleHanzi|sentenceHanzi|speakText|zh|npcZh|replyZh):\s*'([^'\r\n]+)'/g)) {
      const v = m[1].trim();
      if (/[\u4e00-\u9fff]/.test(v)) srcExtraZh.push(v);
    }
  }
  const extraZh = [...new Set([...extractFoundationSpeaks('zh'), ...ONBOARDING_SAMPLES.zh, ...srcExtraZh])];
  for (const text of extraZh) {
    const existing = zhExisting.get(text);
    if (existing) {
      manifest[text] = existing;
    } else {
      const rel = `audio/zh/${sha12(text)}.mp3`;
      manifest[text] = rel;
      tasks.push({ text, rel, abs: path.join(pubDir, rel) });
    }
  }

  // Lọc trùng theo abs path
  const uniqueTasks = [...new Map(tasks.map((t) => [t.abs, t])).values()];
  console.log(`[yubao-audio:zh] Cần sinh ${uniqueTasks.length} file MP3 mới (concurrency=${CONCURRENCY})...`);

  const { generated, failed } = await runPool(uniqueTasks, CONCURRENCY, async (t) => {
    const created = await synthToFile(MsEdgeTTS, OUTPUT_FORMAT, voice, t.text, t.abs);
    return created;
  });

  for (const [file, parsed] of modifiedFiles.entries()) {
    fs.writeFileSync(file, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
  }
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(
    `[yubao-audio:zh] Xong! Sinh mới: ${generated}, lỗi: ${failed}, cập nhật ${modifiedFiles.size} file content JSON + manifest (${Object.keys(manifest).length} mục).`,
  );
}

async function runEnJa(MsEdgeTTS, OUTPUT_FORMAT, lang, coreOnly, forceShortJa = false) {
  const defaultVoice = lang === 'en' ? 'en-US-AriaNeural' : 'ja-JP-NanamiNeural';
  const outDir = path.join(pubDir, 'audio', lang);
  fs.mkdirSync(outDir, { recursive: true });
  const manifestPath = path.join(outDir, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};

  const texts = new Set([...extractFoundationSpeaks(lang), ...(ONBOARDING_SAMPLES[lang] || [])]);
  // Bổ sung toàn bộ bài học, IPA/Kana/Kanji, Truyện & Radio trong src/data/lang/
  const langSrcFiles =
    lang === 'en'
      ? ['src/data/lang/englishCourse.ts', 'src/data/lang/englishIpaData.ts']
      : ['src/data/lang/japaneseCourse.ts', 'src/data/lang/japaneseKanaData.ts'];
  const langFilter = lang === 'en' ? /[a-zA-Z]/ : /[\u3040-\u30ff\u4e00-\u9fff]/;
  for (const relSrc of langSrcFiles) {
    const absSrc = path.join(root, relSrc);
    if (!fs.existsSync(absSrc)) continue;
    const body = fs.readFileSync(absSrc, 'utf8');
    // Match keyed fields with proper escaped-quote handling (fixes YL-044 o'clock bug)
    for (const m of body.matchAll(
      /(?:target|text|sampleWord|exampleWord|kana|reading|word|npcText|line):\s*(?:'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'|"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)")/g,
    )) {
      const v = (m[1] ?? m[2] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"').trim();
      if (v && v !== 'line' && langFilter.test(v)) texts.add(v);
    }
    // Also extract tuple-style example sentences [target, reading/ipa, vi] (fixes DT2-039 structural gap)
    for (const m of body.matchAll(
      /\[\s*(?:'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'|"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)")\s*,\s*(?:'[^'\\\r\n]*(?:\\.[^'\\\r\n]*)*'|"[^"\\\r\n]*(?:\\.[^"\\\r\n]*)*")\s*,\s*(?:'[^'\\\r\n]*(?:\\.[^'\\\r\n]*)*'|"[^"\\\r\n]*(?:\\.[^"\\\r\n]*)*")\s*\]/g,
    )) {
      const v = (m[1] ?? m[2] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"').trim();
      if (v && langFilter.test(v)) texts.add(v);
    }
  }
  const stages = coreOnly ? [1] : [1, 2, 3, 4, 5];
  for (const s of stages) {
    const f = path.join(root, 'content', lang, `stage-${s}`, 'words.json');
    if (!fs.existsSync(f)) continue;
    const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of list) {
      if (w.text) texts.add(w.text.trim());
      if (!coreOnly) {
        if (w.example?.target) texts.add(w.example.target.trim());
        if (Array.isArray(w.examples)) {
          for (const ex of w.examples) if (ex?.target) texts.add(ex.target.trim());
        }
      }
    }
  }

  let items = Array.from(texts).map((text) => {
    const rel = `audio/${lang}/${sha12(text)}.mp3`;
    const isShortJa = lang === 'ja' && /^[\u3040-\u30ff]{1,2}$/.test(text);
    const voice = isShortJa ? 'ja-JP-KeitaNeural' : defaultVoice;
    return { text, rel, abs: path.join(pubDir, rel), voice, force: forceShortJa && isShortJa };
  });
  if (forceShortJa) {
    items = items.filter((it) => it.force || !fs.existsSync(it.abs));
  }

  console.log(`[yubao-audio:${mode}] Tổng ${items.length} mục (concurrency=${CONCURRENCY})...`);
  let processed = 0;
  const { generated, failed } = await runPool(items, CONCURRENCY, async (t) => {
    const created = await synthToFile(MsEdgeTTS, OUTPUT_FORMAT, t.voice, t.text, t.abs, 3, t.force);
    manifest[t.text] = t.rel;
    processed++;
    if (processed % 100 === 0) {
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
      console.log(`  [${mode}] ${processed}/${items.length} (mới: ${created ? '+' : '='})`);
    }
    return created;
  });

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`[yubao-audio:${mode}] Hoàn tất! Sinh mới: ${generated}, lỗi: ${failed}, manifest: ${Object.keys(manifest).length} mục.`);
}

async function main() {
  // YL-049: Freeze unofficial Edge TTS endpoint for production releases; require explicit emergency flag.
  if (!process.argv.includes('--allow-emergency-edge')) {
    console.error(
      '[yubao-audio] ĐÃ ĐÓNG BĂNG kênh Edge TTS không chính thức cho bản phát hành (YL-049). ' +
        'Vui lòng sinh audio chính thức qua Azure F0 (ZH) / Google Neural2 (EN/JA) và đưa qua cổng kiểm 5 lớp (`scripts/audio-qa-gate.mjs`). ' +
        'Chỉ truyền `--allow-emergency-edge` cho sửa lỗi khẩn cấp có kiểm soát.',
    );
    process.exit(1);
  }
  let MsEdgeTTS, OUTPUT_FORMAT;
  try {
    ({ MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts'));
  } catch {
    console.error('Cài đặt gói TTS trước: npm install -D msedge-tts');
    process.exit(1);
  }
  if (mode === 'zh') await runZh(MsEdgeTTS, OUTPUT_FORMAT);
  else if (mode === 'en-core') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'en', true);
  else if (mode === 'ja-core') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'ja', true);
  else if (mode === 'ja-singles') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'ja', true, true);
  else if (mode === 'en') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'en', false);
  else if (mode === 'ja') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'ja', false);
  else {
    console.error('Mode hợp lệ: zh | en-core | ja-core | en | ja');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
