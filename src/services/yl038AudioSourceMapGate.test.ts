import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error ESM deterministic audio source map script
import { buildAudioSourceMap } from '../../scripts/build-audio-source-map.mjs';
// @ts-expect-error ESM audio integrity gate script
import { verifyAudioIntegrity } from '../../scripts/verify-audio-integrity.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

describe('YL-038 · Bản đồ ánh xạ 100% audioPath <-> câu gốc/ngôn ngữ (0 file mồ côi ngữ cảnh)', () => {
  it('YL-038: 100% file MP3 trên đĩa (17.837/17.837 ZH+EN+JA) ánh xạ được về câu gốc có text hợp lệ & đã cắm cứng vào qa:audio CI', () => {
    const mapRes = buildAudioSourceMap({ root: ROOT });
    expect(mapRes.summary.totalMp3sOnDisk).toBeGreaterThanOrEqual(17000);
    expect(mapRes.summary.mappedTotal).toBe(mapRes.summary.totalMp3sOnDisk);
    expect(mapRes.summary.unmappedCount).toBe(0);
    expect(mapRes.summary.emptyTextCount).toBe(0);
    expect(mapRes.summary.zhFilesCount).toBeGreaterThan(7000);
    expect(mapRes.summary.enFilesCount).toBeGreaterThan(4000);
    expect(mapRes.summary.jaFilesCount).toBeGreaterThan(4000);

    // Xác minh cổng đã nối cứng trong verify-audio-integrity.mjs (chạy trên CI deploy-pages.yml)
    const verifierSrc = fs.readFileSync(path.join(ROOT, 'scripts/verify-audio-integrity.mjs'), 'utf8');
    expect(verifierSrc).toContain('buildAudioSourceMap');
    expect(verifierSrc).toContain('unmappedAudioFiles');
    expect(fs.existsSync(path.join(ROOT, 'docs/audit/zh-audio-source-map.json'))).toBe(true);
  }, 15_000); // Quét toàn bộ 17.837 MP3 + 51 JSON khi chạy song song trên CI 2 vCPU

  it('YL-038: gieo thử 1 file MP3 không gắn được câu gốc -> cả buildAudioSourceMap lẫn verifyAudioIntegrity (qa:audio) phải bắt đỏ ngay', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-yl038-'));
    try {
      const audioDir = path.join(tmp, 'public', 'audio');
      fs.mkdirSync(path.join(audioDir, 'en'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'content', 'stage-1'), { recursive: true });

      // Tạo 1 MP3 hợp lệ có nguồn rõ + 1 MP3 không có bất kỳ câu gốc nào ánh xạ tới
      const validMp3Header = Buffer.alloc(600);
      validMp3Header[0] = 0x49; // 'I'
      validMp3Header[1] = 0x44; // 'D'
      validMp3Header[2] = 0x33; // '3'
      validMp3Header[3] = 0x03;
      fs.writeFileSync(path.join(audioDir, 'mapped-hello.mp3'), validMp3Header);
      fs.writeFileSync(path.join(audioDir, 'mystery-unmapped.mp3'), validMp3Header);

      fs.writeFileSync(
        path.join(tmp, 'content', 'stage-1', 'words.json'),
        JSON.stringify([{ id: 'w-1', hanzi: '你好', pinyin: 'nǐ hǎo', audio: 'audio/mapped-hello.mp3' }]),
        'utf8',
      );
      fs.writeFileSync(path.join(audioDir, 'en', 'manifest.json'), '{}', 'utf8');

      const mapRes = buildAudioSourceMap({ root: tmp });
      expect(mapRes.summary.totalMp3sOnDisk).toBe(2);
      expect(mapRes.summary.mappedTotal).toBe(1);
      expect(mapRes.summary.unmappedCount).toBe(1);
      expect(mapRes.unmappedFiles).toContain('audio/mystery-unmapped.mp3');

      const qaRes = verifyAudioIntegrity({
        root: tmp,
        enforceZhFullCoverage: false,
        enforceSourceMap: true,
        checkMp3Headers: false,
      });
      expect(qaRes.ok).toBe(false);
      expect(qaRes.unmappedAudioFiles).toContain('audio/mystery-unmapped.mp3');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
