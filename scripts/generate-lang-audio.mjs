/**
 * Script sinh gói MP3 Neural bản xứ cho toàn bộ từ vựng Tiếng Anh & Tiếng Nhật (Đợt 1 Audio).
 * Tạo `public/audio/en/*.mp3` + `public/audio/en/manifest.json` và tương tự cho `ja`,
 * giúp `langSpeech.ts` phát thẳng MP3 studio thay cho Web Speech API mà không cần sửa 1 dòng code app!
 *
 * Cách chạy (khi cài `edge-tts` hoặc `msedge-tts` trên máy build):
 *   npm install -D msedge-tts
 *   node scripts/generate-lang-audio.mjs en
 *   node scripts/generate-lang-audio.mjs ja
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const lang = process.argv[2] === 'ja' ? 'ja' : 'en';
const root = process.cwd();
const outDir = path.join(root, 'public', 'audio', lang);
fs.mkdirSync(outDir, { recursive: true });

function collectTexts(targetLang) {
  const texts = new Set();
  for (const s of [1, 2, 3, 4, 5]) {
    const f = path.join(root, 'content', targetLang, `stage-${s}`, 'words.json');
    if (!fs.existsSync(f)) continue;
    const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of list) {
      if (w.text) texts.add(w.text.trim());
      if (w.example?.target) texts.add(w.example.target.trim());
      if (Array.isArray(w.examples)) {
        for (const ex of w.examples) if (ex?.target) texts.add(ex.target.trim());
      }
    }
  }
  return Array.from(texts);
}

async function main() {
  const items = collectTexts(lang);
  console.log(`[yubao-audio] Tìm thấy ${items.length} mục văn bản cho ngôn ngữ "${lang}".`);

  let MsEdgeTTS, OUTPUT_FORMAT;
  try {
    ({ MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts'));
  } catch {
    console.log('Cài đặt gói TTS trước khi sinh MP3: npm install -D msedge-tts');
    process.exit(0);
  }

  const voice = lang === 'en' ? 'en-US-AriaNeural' : 'ja-JP-NanamiNeural';
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

  const manifest = {};
  let done = 0;
  for (const text of items) {
    const hash = crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
    const rel = `audio/${lang}/${hash}.mp3`;
    const abs = path.join(root, 'public', rel);
    if (!fs.existsSync(abs)) {
      const { audioStream } = tts.toStream(text);
      const chunks = [];
      for await (const ch of audioStream) chunks.push(ch);
      fs.writeFileSync(abs, Buffer.concat(chunks));
    }
    manifest[text] = rel;
    done += 1;
    if (done % 100 === 0) console.log(`  ... ${done}/${items.length}`);
  }
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`[yubao-audio] Hoàn tất ${done} file MP3 & manifest tại public/audio/${lang}/manifest.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
