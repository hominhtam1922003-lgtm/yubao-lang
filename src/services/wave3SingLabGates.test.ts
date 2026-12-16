// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { CURATED_SONGS } from '../data/songCatalog';
import {
  findActiveLineAndWord,
  gradeSingingAttempt,
  isYoutubeAdPlaying,
  matchSpokenSegment,
  parseLrcText,
} from './songSyncEngine';

describe('Đợt 3 — SingLab v2 (60fps Sync, Ad Guard, AutoSegmentMatcher, SingingGrader & LRC)', () => {
  it('đồng bộ chính xác từng câu và từng chữ với Sync Offset & chặn quảng cáo Ad Guard', () => {
    const yue = CURATED_SONGS.find((s) => s.id === 'zh-yue-liang')!;
    expect(yue).toBeTruthy();
    expect(yue.lines.length).toBeGreaterThanOrEqual(12);
    expect(yue.lines[0].startSec).toBe(14);

    const frameStart = findActiveLineAndWord(yue.lines, 14.5, 0);
    expect(frameStart.lineIdx).toBe(0);
    expect(frameStart.activeTokenIdx).toBeGreaterThanOrEqual(0);

    const frameOffset = findActiveLineAndWord(yue.lines, 13.5, 1.0);
    expect(frameOffset.lineIdx).toBe(0);

    expect(isYoutubeAdPlaying({ getVideoData: () => ({ video_id: 'AD_999' }) }, 'znX5F09ysr0')).toBe(true);
    expect(isYoutubeAdPlaying({ getVideoData: () => ({ video_id: 'znX5F09ysr0' }) }, 'znX5F09ysr0')).toBe(false);
  });

  it('AutoSegmentMatcher nhận diện đúng đoạn hát & SingingGrader chấm công bằng 65/25/10 không phạt thanh điệu', () => {
    const yue = CURATED_SONGS.find((s) => s.id === 'zh-yue-liang')!;
    const seg = matchSpokenSegment('月亮代表我的心', yue.lines, 'zh');
    expect(seg.matchedLineIdx).toBe(3);
    expect(seg.confidence).toBeGreaterThanOrEqual(0.8);

    const grade = gradeSingingAttempt({
      lang: 'zh',
      expectedText: '你问我爱你有多深',
      transcript: '你问我爱你有多深',
      expectedDurationSec: 7.5,
      actualDurationSec: 7.2,
      pitchStabilityRatio: 0.9,
    });
    expect(grade.totalScore).toBeGreaterThanOrEqual(90);
    expect(grade.lyricsScore).toBe(65);
    expect(grade.rhythmScore).toBeGreaterThanOrEqual(20);
  });

  it('BYO LRC parser tách đúng mốc [mm:ss.xx] thành SongLyricLine có Pinyin', () => {
    const lines = parseLrcText('[00:14.00] 你问我爱你有多深\n[00:21.50] 我爱你有几分', 'zh');
    expect(lines.length).toBe(2);
    expect(lines[0].startSec).toBe(14);
    expect(lines[0].endSec).toBe(21.5);
    expect(lines[0].tokens.length).toBe(8);
  });
});
