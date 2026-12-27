import { withBase } from '../core/assetUrl';

/** All currently enabled catalog samples and browser speech playback are
 * synthetic. This notice is distinct from the learner's own mic recording
 * and from existing per-record pronunciation/assessment limitations. */
export function CatalogAudioNotice({microphone=false}:{microphone?:boolean}) {
  return <p className="bk-privacy-note bk-audio-source-note" id="catalog-audio-disclosure" data-testid="catalog-audio-disclosure">
    <strong>Giọng mẫu do AI tổng hợp (TTS), không phải bản thu người thật.</strong>{' '}
    {microphone && <>Ghi âm micro là giọng của bạn.{' '}</>}
    <a href={withBase('/audio-credits.html')} target="_blank" rel="noopener noreferrer">Nguồn âm thanh</a>
  </p>;
}
