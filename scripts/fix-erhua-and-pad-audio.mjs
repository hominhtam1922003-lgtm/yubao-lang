/**
 * Đợt 2C: Xử lý triệt để 2 lỗi gốc phát âm:
 * 1. Sửa toàn bộ lỗi khoảng trắng thừa trước chữ "r" trong Pinyin Erhua (vd: "味儿 wèi r" -> "wèir")
 *    trong `public/data/zh-dictionary.json`.
 * 2. Đệm 3 khung MPEG Layer-3 im lặng (~78ms) ở đầu + 7 khung im lặng (~182ms) ở cuối cho mọi file MP3
 *    âm cụt (< 650ms: 407 ZH + 16 EN) bằng chính chuẩn header MPEG của từng file (0 mất chất lượng gốc, 0 cần ffmpeg).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DICT_PATH = path.join(ROOT, 'public/data/zh-dictionary.json');
const AUDIO_DIRS = [
  path.join(ROOT, 'public/audio/zh'),
  path.join(ROOT, 'public/audio/en'),
];

const BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATES_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const SAMPLERATES = {
  3: [44100, 48000, 32000], // MPEG 1
  2: [22050, 24000, 16000], // MPEG 2
  0: [11025, 12000, 8000],  // MPEG 2.5
};

function parseMpegInfo(buf) {
  let offset = 0;
  let id3End = 0;
  if (buf.length > 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    const tagSize =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    offset = 10 + tagSize;
    id3End = offset;
  }

  let totalSec = 0;
  let frames = 0;
  let firstHeader = null;
  let firstFrameOffset = -1;

  while (offset + 4 <= buf.length) {
    if (buf[offset] === 0xff && (buf[offset + 1] & 0xe0) === 0xe0) {
      const b1 = buf[offset + 1];
      const b2 = buf[offset + 2];
      const b3 = buf[offset + 3];
      const verBits = (b1 >> 3) & 0x03;
      const layerBits = (b1 >> 1) & 0x03;
      const brIdx = (b2 >> 4) & 0x0f;
      const srIdx = (b2 >> 2) & 0x03;
      const pad = (b2 >> 1) & 0x01;
      if (verBits !== 1 && layerBits === 1 && brIdx > 0 && brIdx < 15 && srIdx < 3) {
        const sr = SAMPLERATES[verBits][srIdx];
        const brKbps = verBits === 3 ? BITRATES_V1_L3[brIdx] : BITRATES_V2_L3[brIdx];
        const samplesPerFrame = verBits === 3 ? 1152 : 576;
        const frameLen = Math.floor(((samplesPerFrame / 8) * (brKbps * 1000)) / sr) + pad;
        if (frameLen >= 24 && offset + frameLen <= buf.length) {
          if (!firstHeader) {
            firstHeader = { b0: buf[offset], b1, b2, b3, verBits, sr, brKbps, samplesPerFrame };
            firstFrameOffset = offset;
          }
          totalSec += samplesPerFrame / sr;
          frames += 1;
          offset += frameLen;
          continue;
        }
      }
    }
    offset += 1;
  }
  return { totalMs: Math.round(totalSec * 1000), frames, firstHeader, firstFrameOffset, id3End };
}

function makeSilentFrame(h) {
  // Dùng nguyên thông số version/layer/bitrate/samplerate/channel của file gốc, tắt CRC (bit 0 của b1 = 1), tắt padding (bit 1 của b2 = 0)
  const b0 = 0xff;
  const b1 = h.b1 | 0x01; // protection_bit = 1 (no CRC)
  const b2 = h.b2 & ~0x02; // padding = 0
  const b3 = h.b3;
  const frameLen = Math.floor(((h.samplesPerFrame / 8) * (h.brKbps * 1000)) / h.sr);
  const frame = Buffer.alloc(frameLen, 0);
  frame[0] = b0;
  frame[1] = b1;
  frame[2] = b2;
  frame[3] = b3;
  return frame;
}

// 1. Sửa 15 lỗi dấu cách Erhua Pinyin trong zh-dictionary.json
let dictFixed = 0;
if (fs.existsSync(DICT_PATH)) {
  const dict = JSON.parse(fs.readFileSync(DICT_PATH, 'utf8'));
  for (const w of dict.words) {
    if (
      typeof w.h === 'string' &&
      w.h.length >= 2 &&
      w.h.endsWith('儿') &&
      !/^(女儿|儿子|儿童|婴儿|孤儿|健儿|男儿|少儿)$/.test(w.h) &&
      typeof w.p === 'string' &&
      /\s+r$/i.test(w.p)
    ) {
      w.p = w.p.replace(/\s+r$/i, 'r');
      dictFixed += 1;
    }
  }
  if (dictFixed > 0) {
    fs.writeFileSync(DICT_PATH, JSON.stringify(dict), 'utf8');
  }
}

// 2. Đệm MP3 âm cụt (< 650ms)
let paddedZh = 0;
let paddedEn = 0;
const MIN_DURATION_MS = 650;

for (const dir of AUDIO_DIRS) {
  if (!fs.existsSync(dir)) continue;
  const isZh = dir.endsWith('zh');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mp3'));
  for (const f of files) {
    const full = path.join(dir, f);
    const buf = fs.readFileSync(full);
    const info = parseMpegInfo(buf);
    if (info.frames > 0 && info.totalMs > 0 && info.totalMs < MIN_DURATION_MS && info.firstHeader && info.firstFrameOffset >= 0) {
      const silent = makeSilentFrame(info.firstHeader);
      const leadFrames = 3; // ~72-78ms
      const tailFrames = 7; // ~168-182ms
      const prefix = buf.subarray(0, info.firstFrameOffset);
      const audioBody = buf.subarray(info.firstFrameOffset);
      const out = Buffer.concat([
        prefix,
        ...Array.from({ length: leadFrames }, () => silent),
        audioBody,
        ...Array.from({ length: tailFrames }, () => silent),
      ]);
      fs.writeFileSync(full, out);
      if (isZh) paddedZh += 1;
      else paddedEn += 1;
    }
  }
}

console.log(`OK fix-erhua-and-pad-audio: erhuaPinyinFixed=${dictFixed}, paddedZh=${paddedZh}, paddedEn=${paddedEn}`);
