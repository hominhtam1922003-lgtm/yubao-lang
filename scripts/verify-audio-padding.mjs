/**
 * CI Gate: `qa:audio-padding` (Đợt 2C):
 * 1. Xác minh 0 mục Erhua bị lỗi dấu cách thừa ("... r") trong `public/data/zh-dictionary.json`.
 * 2. Xác minh 0 file MP3 âm cụt (< 650ms) trong `public/audio/zh` và `public/audio/en`.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DICT_PATH = path.join(ROOT, 'public/data/zh-dictionary.json');
const BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATES_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const SAMPLERATES = {
  3: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  0: [11025, 12000, 8000],
};

function getMp3DurationMs(buf) {
  let offset = 0;
  if (buf.length > 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    const tagSize =
      ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
    offset = 10 + tagSize;
  }
  let totalSec = 0;
  while (offset + 4 <= buf.length) {
    if (buf[offset] === 0xff && (buf[offset + 1] & 0xe0) === 0xe0) {
      const b1 = buf[offset + 1];
      const b2 = buf[offset + 2];
      const verBits = (b1 >> 3) & 0x03;
      const layerBits = (b1 >> 1) & 0x03;
      const brIdx = (b2 >> 4) & 0x0f;
      const srIdx = (b2 >> 2) & 0x03;
      const pad = (b2 >> 1) & 0x01;
      if (verBits !== 1 && layerBits === 1 && brIdx > 0 && brIdx < 15 && srIdx < 3) {
        const sr = SAMPLERATES[verBits][srIdx];
        const brKbps = verBits === 3 ? BITRATES_V1_L3[brIdx] : BITRATES_V2_L3[brIdx];
        const samples = verBits === 3 ? 1152 : 576;
        const len = Math.floor(((samples / 8) * (brKbps * 1000)) / sr) + pad;
        if (len >= 24 && offset + len <= buf.length) {
          totalSec += samples / sr;
          offset += len;
          continue;
        }
      }
    }
    offset += 1;
  }
  return Math.round(totalSec * 1000);
}

const dict = JSON.parse(fs.readFileSync(DICT_PATH, 'utf8'));
const brokenErhua = [];
for (const w of dict.words) {
  if (
    typeof w.h === 'string' &&
    w.h.length >= 2 &&
    w.h.endsWith('儿') &&
    !/^(女儿|儿子|儿童|婴儿|孤儿|健儿|男儿|少儿)$/.test(w.h) &&
    typeof w.p === 'string' &&
    /\s+r$/i.test(w.p)
  ) {
    brokenErhua.push(`${w.h} (${w.p})`);
  }
}

const shortFiles = [];
let scanned = 0;
for (const sub of ['zh', 'en']) {
  const dir = path.join(ROOT, 'public/audio', sub);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.mp3')) continue;
    scanned += 1;
    const ms = getMp3DurationMs(fs.readFileSync(path.join(dir, f)));
    if (ms > 0 && ms < 650) {
      shortFiles.push(`${sub}/${f} (${ms}ms)`);
    }
  }
}

if (brokenErhua.length > 0 || shortFiles.length > 0) {
  console.error(`FAIL qa:audio-padding — brokenErhua=${brokenErhua.length}, shortMp3=${shortFiles.length}`);
  if (brokenErhua.length) console.error('  Erhua:', brokenErhua.slice(0, 10));
  if (shortFiles.length) console.error('  Short MP3:', shortFiles.slice(0, 10));
  process.exit(1);
}

console.log(`PASS qa:audio-padding — 0 lỗi Pinyin Erhua, 0 file âm cụt < 650ms (đã quét ${scanned} file ZH+EN).`);
