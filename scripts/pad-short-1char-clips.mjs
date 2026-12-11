#!/usr/bin/env node
/**
 * Đệm 120ms khoảng lặng (5 khung MPEG-2 Layer III 24kHz mono nguyên bản = 5 × 24ms) vào ĐẦU và CUỐI
 * các clip 1 chữ cực ngắn (< 620ms) ở ZH/JA để trình duyệt/loa Bluetooth không cắt cụt âm tiết đầu/cuối.
 * - Không giải mã/mã hoá lại (lossless bitstream padding), giữ nguyên hoàn toàn dạng sóng lời nói & RMS -18 dBFS.
 * - Bỏ qua mọi clip đã >= 620ms (hoặc không đúng MPEG-2 Layer III 24kHz mono không có Xing/Info VBR header).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const PUB = path.join(REPO_ROOT, 'public');

const SR_TABLE = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
const BR_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BR_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 96, 112, 128, 144, 160];

function parseMp3(buf) {
  let id3End = 0;
  if (buf.length > 10 && buf.subarray(0, 3).toString('ascii') === 'ID3') {
    const sz = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
    id3End = 10 + sz;
  }
  let i = id3End;
  let firstFrameOffset = -1;
  let firstFrameEnd = id3End;
  let lastFrameEnd = id3End;
  let frames = 0;
  let totalSamples = 0;
  let firstHeader = null;
  let xingTagOffset = -1;

  while (i + 4 <= buf.length) {
    if (buf[i] === 0xff && (buf[i + 1] & 0xe0) === 0xe0) {
      const ver = (buf[i + 1] >> 3) & 3;
      const layer = (buf[i + 1] >> 1) & 3;
      const prot = buf[i + 1] & 1; // 1 = no CRC
      const bri = (buf[i + 2] >> 4) & 15;
      const sri = (buf[i + 2] >> 2) & 3;
      const pad = (buf[i + 2] >> 1) & 1;
      const mode = (buf[i + 3] >> 6) & 3; // 3 = mono
      if (layer === 1 && bri > 0 && bri < 15 && sri < 3 && SR_TABLE[ver]) {
        const sr = SR_TABLE[ver][sri];
        const kbps = ver === 3 ? BR_V1_L3[bri] : BR_V2_L3[bri];
        const spf = ver === 3 ? 1152 : 576;
        const flen = Math.floor(((ver === 3 ? 144 : 72) * kbps * 1000) / sr) + pad;
        if (flen >= 24 && i + flen <= buf.length) {
          if (firstFrameOffset < 0) {
            firstFrameOffset = i;
            firstFrameEnd = i + flen;
            firstHeader = { ver, layer, prot, bri, sri, mode, sr, kbps, flen: Math.floor(((ver === 3 ? 144 : 72) * kbps * 1000) / sr) };
            const f0 = buf.subarray(i, i + flen);
            const infoIdx = f0.indexOf('Info');
            const xingIdx = f0.indexOf('Xing');
            xingTagOffset = infoIdx >= 0 ? infoIdx : xingIdx;
          }
          frames += 1;
          totalSamples += spf;
          lastFrameEnd = i + flen;
          i += flen;
          continue;
        }
      }
    }
    i += 1;
  }

  return {
    id3End,
    firstFrameOffset,
    firstFrameEnd,
    lastFrameEnd,
    frames,
    durMs: firstHeader ? Math.round((totalSamples / firstHeader.sr) * 1000) : 0,
    firstHeader,
    xingTagOffset,
  };
}

/** Tạo 1 khung MPEG-2 Layer III 24kHz mono im lặng tuyệt đối (không CRC, pad=0, sideinfo=0 -> 576 mẫu 0 = 24.0ms). */
function buildSilentFrame(hdr) {
  const frame = Buffer.alloc(hdr.flen, 0);
  // Byte 0: 0xFF
  // Byte 1: 111 + ver(2b) + layer(01) + noCRC(1)
  frame[0] = 0xff;
  frame[1] = 0xe0 | (hdr.ver << 3) | (hdr.layer << 1) | 1;
  // Byte 2: bitrateIdx(4b) + srIdx(2b) + padding(0) + private(0)
  frame[2] = (hdr.bri << 4) | (hdr.sri << 2);
  // Byte 3: channelMode(2b) + modeExt(00) + copyright(0) + original(1) + emphasis(00)
  frame[3] = (hdr.mode << 6) | 0x04;
  return frame;
}

function collectOneCharAudioPaths() {
  const out = new Map(); // rel -> label
  for (const lang of ['zh', 'ja']) {
    const p = path.join(PUB, 'audio', lang, 'manifest.json');
    if (!fs.existsSync(p)) continue;
    const man = JSON.parse(fs.readFileSync(p, 'utf8'));
    for (const [k, rel] of Object.entries(man)) {
      const clean = String(k).replace(/[\s。！？.,!?「」『』（）()・]/g, '');
      if ([...clean].length === 1 && typeof rel === 'string') {
        out.set(rel, `${lang}:${clean}`);
      }
    }
  }
  for (const st of [1, 2, 3, 4]) {
    const p = path.join(REPO_ROOT, 'content', `stage-${st}`, 'words.json');
    if (!fs.existsSync(p)) continue;
    const words = JSON.parse(fs.readFileSync(p, 'utf8'));
    for (const w of words) {
      const clean = String(w.hanzi || '').replace(/[\s。！？.,!?]/g, '');
      if ([...clean].length === 1 && w.audio) {
        out.set(w.audio, `zh-s${st}:${clean}`);
      }
    }
  }
  return out;
}

const PAD_FRAMES_EACH_SIDE = 5; // 5 × 24ms = 120ms mỗi đầu (trong ngưỡng chuẩn 100–150ms)
const SHORT_THRESHOLD_MS = 620;

const candidates = collectOneCharAudioPaths();
let audited = 0;
let padded = 0;
let skippedXing = 0;
const paddedList = [];

for (const [rel, label] of candidates.entries()) {
  const abs = path.join(PUB, rel);
  if (!fs.existsSync(abs)) continue;
  const buf = fs.readFileSync(abs);
  const info = parseMp3(buf);
  audited += 1;
  if (!info.firstHeader) continue;
  if (info.durMs >= SHORT_THRESHOLD_MS) continue;
  if (info.firstHeader.ver !== 2 || info.firstHeader.sr !== 24000 || info.firstHeader.mode !== 3) continue;

  const silent = buildSilentFrame(info.firstHeader);
  const leadPad = Buffer.concat(Array.from({ length: PAD_FRAMES_EACH_SIDE }, () => silent));
  const trailPad = Buffer.concat(Array.from({ length: PAD_FRAMES_EACH_SIDE }, () => silent));
  const addedFrames = PAD_FRAMES_EACH_SIDE * 2;
  const addedBytes = leadPad.length + trailPad.length;

  let nextBuf;
  if (info.xingTagOffset >= 0) {
    // Giữ nguyên khung 0 (Info/Xing) & cập nhật chuẩn nFrames/nBytes rồi chèn 120ms đệm sau khung 0 và cuối file
    const prefix = buf.subarray(0, info.firstFrameOffset);
    const frame0 = Buffer.from(buf.subarray(info.firstFrameOffset, info.firstFrameEnd));
    const idx = info.xingTagOffset;
    const flags = frame0.readUInt32BE(idx + 4);
    let cursor = idx + 8;
    if (flags & 1) {
      const oldFrames = frame0.readUInt32BE(cursor);
      frame0.writeUInt32BE(oldFrames + addedFrames, cursor);
      cursor += 4;
    }
    if (flags & 2) {
      const oldBytes = frame0.readUInt32BE(cursor);
      frame0.writeUInt32BE(oldBytes + addedBytes, cursor);
      cursor += 4;
    }
    const audioFrames = buf.subarray(info.firstFrameEnd, info.lastFrameEnd);
    const suffix = buf.subarray(info.lastFrameEnd);
    nextBuf = Buffer.concat([prefix, frame0, leadPad, audioFrames, trailPad, suffix]);
  } else {
    const prefix = buf.subarray(0, info.firstFrameOffset);
    const audioFrames = buf.subarray(info.firstFrameOffset, info.lastFrameEnd);
    const suffix = buf.subarray(info.lastFrameEnd);
    nextBuf = Buffer.concat([prefix, leadPad, audioFrames, trailPad, suffix]);
  }
  const verify = parseMp3(nextBuf);
  if (verify.frames !== info.frames + addedFrames) {
    throw new Error(`Frame verification mismatch on ${rel}: ${info.frames} -> ${verify.frames}`);
  }
  fs.writeFileSync(abs, nextBuf);
  padded += 1;
  paddedList.push({ label, rel, beforeMs: info.durMs, afterMs: verify.durMs });
}

console.log(
  JSON.stringify(
    {
      audited1CharClips: audited,
      paddedCount: padded,
      skippedXing,
      padMsEachSide: PAD_FRAMES_EACH_SIDE * 24,
      samplePadded: paddedList.slice(0, 15),
    },
    null,
    2,
  ),
);
