import {isTtsPolicyLearningOnlyPath} from '../core/humanLearningAudio';
import { isAtomAudioPending } from '../core/audioReviewPolicy';
import { withBase } from '../core/assetUrl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, Pause, Play, Repeat, SkipBack, SkipForward, Square } from 'lucide-react';
import type { CompiledAtom } from '../core/types';
import { playHanziAudioAsync, stopHanziAudio } from '../core/audio';

export interface PodcastTrack {
  id: string;
  atom: CompiledAtom;
}

interface StudyAudioPlayerProps {
  title: string;
  tracks: PodcastTrack[];
  audioBaseUrl: string;
  bcp47: string;
  audioRate: number;
  showPhonetics?: boolean;
  onActiveTrackChange?: (atomId: string | null) => void;
}

/**
 * Hands-Free Studio Podcast & Shadowing Player (`StudyAudioPlayer`):
 * Unlocks the 30,445-word TTS MP3 library as a continuous Pimsleur-style listening session:
 * - Plays each word cleanly at `audioRate`
 * - Optional Echo 2x mode (clear pace -> 650ms pause -> slower 0.58x echo)
 * - Brief 900ms cognitive recall gap before advancing to next track
 * - Cleanly stops on Pause, Stop, unmount, or track list change with zero audio overlap.
 */
export function StudyAudioPlayer({
  title,
  tracks: sourceTracks,
  audioBaseUrl,
  bcp47,
  audioRate,
  showPhonetics = true,
  onActiveTrackChange,
}: StudyAudioPlayerProps) {
  const tracks = useMemo(() => sourceTracks.filter(track => !isAtomAudioPending(track.atom)), [sourceTracks]);
  const [playing, setPlaying] = useState(false);
  const [idx, setIdx] = useState(0);
  const [echoSlow, setEchoSlow] = useState(false);
  const [loop, setLoop] = useState(false);
  const [phaseLabel, setPhaseLabel] = useState('');

  const runTokenRef = useRef(0);
  const loopRef = useRef(loop);
  const echoRef = useRef(echoSlow);
  const rateRef = useRef(audioRate);
  loopRef.current = loop;
  echoRef.current = echoSlow;
  rateRef.current = audioRate;

  const stopPlayback = () => {
    runTokenRef.current++;
    stopHanziAudio();
    setPlaying(false);
    setPhaseLabel('');
    onActiveTrackChange?.(null);
  };

  useEffect(() => {
    setIdx(0);
    return () => {
      runTokenRef.current++;
      stopHanziAudio();
      onActiveTrackChange?.(null);
    };
  }, [title, tracks.length]);

  const sleep = (ms: number, token: number) =>
    new Promise<boolean>((resolve) => {
      const t = window.setTimeout(() => resolve(runTokenRef.current === token), ms);
      if (runTokenRef.current !== token) {
        window.clearTimeout(t);
        resolve(false);
      }
    });

  const startFromIndex = async (startIdx: number) => {
    if (tracks.length === 0) return;
    const token = ++runTokenRef.current;
    stopHanziAudio();
    setPlaying(true);

    let cursor = Math.max(0, Math.min(tracks.length - 1, startIdx));
    while (runTokenRef.current === token) {
      const tr = tracks[cursor];
      if (!tr) break;
      setIdx(cursor);
      onActiveTrackChange?.(tr.id);
      setPhaseLabel('Đang phát chuẩn');

      const ok1 = await playHanziAudioAsync(
        tr.id,
        tr.atom.a,
        audioBaseUrl,
        rateRef.current,
        `podcast:${tr.id}`,
        bcp47,
      );
      if (runTokenRef.current !== token) return;

      if (echoRef.current && ok1) {
        setPhaseLabel('Nhắc lại chậm');
        const kept = await sleep(520, token);
        if (!kept) return;
        const slowRate = Math.max(0.5, Number((rateRef.current * 0.82).toFixed(2)));
        await playHanziAudioAsync(
          tr.id,
          tr.atom.a,
          audioBaseUrl,
          slowRate,
          `podcast-slow:${tr.id}`,
          bcp47,
        );
        if (runTokenRef.current !== token) return;
      }

      setPhaseLabel('Nhẩm nghĩa...');
      const keptPause = await sleep(900, token);
      if (!keptPause) return;

      if (cursor + 1 < tracks.length) {
        cursor++;
      } else if (loopRef.current) {
        cursor = 0;
      } else {
        break;
      }
    }

    if (runTokenRef.current === token) {
      setPlaying(false);
      setPhaseLabel('');
      onActiveTrackChange?.(null);
    }
  };

  if (tracks.length === 0) return null;
  const activeTrack = tracks[Math.min(idx, tracks.length - 1)];

  return (
    <div
      className={`bk-podcast-bar ${playing ? 'is-playing' : ''}`}
      data-testid="study-audio-player"
      role="region"
      aria-label={`Trình nghe thụ động ${title}`}
      aria-describedby="catalog-audio-disclosure"
    >
      <div className="bk-podcast-top">
        <div className="bk-podcast-meta">
          <Headphones size={14} aria-hidden="true" />
          <span className="bk-podcast-title">Nghe thụ động · {tracks.length} từ</span>
          {playing && activeTrack && (
            <span className="bk-podcast-now" data-testid="podcast-active-word">
              <strong lang={bcp47}>{activeTrack.id}</strong>{showPhonetics && ` (${activeTrack.atom.p})`} · {phaseLabel}
            </span>
          )}
        </div>
        <span className="bk-podcast-counter">
          {Math.min(idx + 1, tracks.length)}/{tracks.length}
        </span>
      </div>

      {activeTrack?.atom.audioVerification === 'machine-text-verified-needs-human-review' && <div className="bk-hint-banner">Giọng AI (TTS), không phải bản thu người thật, đã đối chiếu nội dung bằng máy; phát âm, thanh điệu hoặc giọng bản ngữ chưa xác minh.</div>}
      {activeTrack && isTtsPolicyLearningOnlyPath(activeTrack.atom.a) && <div className="bk-hint-banner">Giọng AI (TTS) được khôi phục từ tệp đã lưu; chưa xác minh phát âm bản ngữ.</div>}
      {activeTrack?.atom.audioVerification === 'human-recorded-text-verified-needs-native-review' && <div className="bk-hint-banner" data-testid="podcast-human-reviewed">{bcp47 === 'zh-CN' ? 'Bản thu người thật, đã đối chiếu nguồn và cách đọc; chưa chứng nhận chữ viết, thanh điệu hay giọng bản ngữ.' : 'Bản thu người thật, đối chiếu nội dung bằng máy; chưa xác minh phát âm bản ngữ.'} <a href={withBase('/audio-credits.html')} target="_blank" rel="noopener noreferrer">Nguồn và giấy phép</a></div>}
      <div className="bk-podcast-controls">
        <button
          type="button"
          className="bk-icon-btn"
          aria-label="Từ trước"
          disabled={tracks.length <= 1}
          onClick={() => {
            const prev = idx > 0 ? idx - 1 : tracks.length - 1;
            setIdx(prev);
            if (playing) void startFromIndex(prev);
          }}
        >
          <SkipBack size={14} />
        </button>

        <button
          type="button"
          className="bk-mini-btn is-accent"
          data-testid="btn-podcast-toggle"
          onClick={() => {
            if (playing) {
              stopPlayback();
            } else {
              void startFromIndex(idx);
            }
          }}
        >
          {playing ? <Pause size={14} /> : <Play size={14} fill="currentColor" />}
          <span>{playing ? 'Tạm dừng' : 'Nghe liên tục'}</span>
        </button>

        {playing && (
          <button
            type="button"
            className="bk-icon-btn"
            aria-label="Dừng hẳn"
            onClick={stopPlayback}
          >
            <Square size={12} />
          </button>
        )}

        <button
          type="button"
          className="bk-icon-btn"
          aria-label="Từ tiếp theo"
          disabled={tracks.length <= 1}
          onClick={() => {
            const next = (idx + 1) % tracks.length;
            setIdx(next);
            if (playing) void startFromIndex(next);
          }}
        >
          <SkipForward size={14} />
        </button>

        <button
          type="button"
          className={`bk-mini-btn ${echoSlow ? 'is-active' : ''}`}
          aria-pressed={echoSlow}
          data-testid="btn-podcast-echo"
          onClick={() => setEchoSlow((v) => !v)}
          title="Nghe theo tốc độ đã chọn rồi nhắc lại chậm hơn"
        >
          Nhại 2 lượt
        </button>

        <button
          type="button"
          className={`bk-icon-btn ${loop ? 'is-active' : ''}`}
          aria-pressed={loop}
          aria-label="Lặp lại danh sách"
          title="Lặp lại danh sách"
          onClick={() => setLoop((v) => !v)}
        >
          <Repeat size={13} />
        </button>
      </div>
    </div>
  );
}
