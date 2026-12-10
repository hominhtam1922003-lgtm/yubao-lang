/**
 * Danh mục âm giao diện tiếng Việt đã sinh bằng giọng chuẩn `vi-VN-HoaiMyNeural`
 * và xác minh Whisper 100% khớp văn bản nguồn (`docs/audit/vi-ui-audio-whisper-audit.json`).
 * Được import tĩnh để phát tức thì trong cử chỉ chạm (0 trễ fetch, vượt rào autoplay iOS/Safari).
 */

export interface ViUiAudioEntry {
  readonly id: string;
  readonly category: 'guide' | 'feedback' | 'reminder' | 'praise';
  readonly text: string;
  readonly audio: string;
}

export const VI_UI_AUDIO_ENTRIES: readonly ViUiAudioEntry[] = [
  { id: "vi-guide-intro", category: "guide", text: "Bé chạm từng hình để nghe từ mới nhé!", audio: "audio/vi/vi-guide-intro.mp3" },
  { id: "vi-guide-listen-meaning", category: "guide", text: "Bé bấm loa nghe rồi chạm vào hình đúng nhé!", audio: "audio/vi/vi-guide-listen-meaning.mp3" },
  { id: "vi-guide-listen-card", category: "guide", text: "Bé nghe tiếng rồi chạm đúng thẻ vừa nghe nhé!", audio: "audio/vi/vi-guide-listen-card.mp3" },
  { id: "vi-guide-match-pairs", category: "guide", text: "Bé nghe tiếng rồi chạm nối cặp giống nhau nhé!", audio: "audio/vi/vi-guide-match-pairs.mp3" },
  { id: "vi-hint-retry", category: "reminder", text: "Thử chọn lại một lần nữa nhé, con sắp làm được rồi!", audio: "audio/vi/vi-hint-retry.mp3" },
  { id: "vi-hint-too-fast", category: "reminder", text: "Nghe chậm một chút rồi chọn lại nhé!", audio: "audio/vi/vi-hint-too-fast.mp3" },
  { id: "vi-fb-correct", category: "feedback", text: "Giỏi lắm! Con làm đúng rồi!", audio: "audio/vi/vi-fb-correct.mp3" },
  { id: "vi-fb-wrong", category: "feedback", text: "Thử nghe lại nhé, con sắp làm được rồi!", audio: "audio/vi/vi-fb-wrong.mp3" },
  { id: "vi-fb-match-complete", category: "feedback", text: "Tuyệt vời! Bé đã ghép đúng hết tất cả các hình!", audio: "audio/vi/vi-fb-match-complete.mp3" },
  { id: "vi-fb-reviewed", category: "feedback", text: "Tốt lắm! Con vừa nhớ thêm từ mới!", audio: "audio/vi/vi-fb-reviewed.mp3" },
  { id: "vi-fb-spoke", category: "feedback", text: "Con đã đọc to rồi. Giỏi lắm!", audio: "audio/vi/vi-fb-spoke.mp3" },
  { id: "vi-praise-complete", category: "praise", text: "Hoan hô! Bé đã hoàn thành bài học rất xuất sắc!", audio: "audio/vi/vi-praise-complete.mp3" },
  { id: "vi-praise-short", category: "praise", text: "Hoan hô! Bé giỏi quá!", audio: "audio/vi/vi-praise-short.mp3" },
  { id: "vi-rest-generic", category: "reminder", text: "Hoan hô! Bé đã học rất chăm chỉ rồi! Giờ mình cho mắt nghỉ ngơi nhé!", audio: "audio/vi/vi-rest-generic.mp3" },
  { id: "vi-rest-5m", category: "reminder", text: "Hoan hô! Bé đã học rất chăm chỉ suốt 5 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!", audio: "audio/vi/vi-rest-5m.mp3" },
  { id: "vi-rest-8m", category: "reminder", text: "Hoan hô! Bé đã học rất chăm chỉ suốt 8 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!", audio: "audio/vi/vi-rest-8m.mp3" },
  { id: "vi-rest-10m", category: "reminder", text: "Hoan hô! Bé đã học rất chăm chỉ suốt 10 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!", audio: "audio/vi/vi-rest-10m.mp3" },
  { id: "vi-rest-15m", category: "reminder", text: "Hoan hô! Bé đã học rất chăm chỉ suốt 15 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!", audio: "audio/vi/vi-rest-15m.mp3" },
  { id: "vi-rest-20m", category: "reminder", text: "Hoan hô! Bé đã học rất chăm chỉ suốt 20 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!", audio: "audio/vi/vi-rest-20m.mp3" },
  { id: "vi-rest-25m", category: "reminder", text: "Hoan hô! Bé đã học rất chăm chỉ suốt 25 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!", audio: "audio/vi/vi-rest-25m.mp3" },
  { id: "vi-rest-30m", category: "reminder", text: "Hoan hô! Bé đã học rất chăm chỉ suốt 30 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!", audio: "audio/vi/vi-rest-30m.mp3" },
  { id: "vi-guide-ui01", category: "guide", text: "Nghe rồi chạm đúng chữ nhé!", audio: "audio/vi/vi-guide-ui01.mp3" },
  { id: "vi-guide-ui02", category: "guide", text: "Nghe rồi chạm nghĩa đúng nhé!", audio: "audio/vi/vi-guide-ui02.mp3" },
  { id: "vi-guide-ui03", category: "guide", text: "Chạm chữ bên trái. Nối nghĩa bên phải!", audio: "audio/vi/vi-guide-ui03.mp3" },
  { id: "vi-guide-ui04", category: "guide", text: "Chạm thẻ bên trái. Nối nghĩa bên phải!", audio: "audio/vi/vi-guide-ui04.mp3" },
  { id: "vi-guide-ui05", category: "guide", text: "Nghe kỹ nhé. Chạm đúng chữ vừa nghe!", audio: "audio/vi/vi-guide-ui05.mp3" },
  { id: "vi-guide-ui06", category: "guide", text: "Nghe kỹ nhé. Chạm đúng từ vừa nghe!", audio: "audio/vi/vi-guide-ui06.mp3" },
  { id: "vi-guide-ui07", category: "guide", text: "Ghép các chữ vừa học thành từ nhé!", audio: "audio/vi/vi-guide-ui07.mp3" },
  { id: "vi-guide-ui08", category: "guide", text: "Chạm từ tiếng Trung đúng nghĩa nhé!", audio: "audio/vi/vi-guide-ui08.mp3" },
  { id: "vi-guide-ui09", category: "guide", text: "Nghe câu rồi chạm thẻ ghép lại nhé!", audio: "audio/vi/vi-guide-ui09.mp3" },
  { id: "vi-guide-ui11", category: "guide", text: "Nghe câu rồi chọn nghĩa tiếng Việt nhé!", audio: "audio/vi/vi-guide-ui11.mp3" },
  { id: "vi-guide-ui12", category: "guide", text: "Nghe câu rồi ghép nghĩa tiếng Việt nhé!", audio: "audio/vi/vi-guide-ui12.mp3" },
  { id: "vi-guide-ui13", category: "guide", text: "Chạm thẻ để nói câu này nhé!", audio: "audio/vi/vi-guide-ui13.mp3" },
  { id: "vi-guide-ui15", category: "guide", text: "Nghe mẫu rồi đọc to theo nhé!", audio: "audio/vi/vi-guide-ui15.mp3" },
  { id: "vi-guide-ui17", category: "guide", text: "Chạm mảnh đúng để nối câu nhé!", audio: "audio/vi/vi-guide-ui17.mp3" },
  { id: "vi-guide-ui18", category: "guide", text: "Nghe lại rồi chạm đúng chữ nhé!", audio: "audio/vi/vi-guide-ui18.mp3" },
  { id: "vi-guide-ui19", category: "guide", text: "Nối các cặp từ vừa học nhé!", audio: "audio/vi/vi-guide-ui19.mp3" },
  { id: "vi-guide-ui20", category: "guide", text: "Nghe xem giọng lên hay xuống nhé!", audio: "audio/vi/vi-guide-ui20.mp3" },
  { id: "vi-guide-ui21", category: "guide", text: "Nghe rồi chọn giọng lên xuống nhé!", audio: "audio/vi/vi-guide-ui21.mp3" },
  { id: "vi-guide-ui32", category: "guide", text: "Nghe rồi chạm đúng từ nhé!", audio: "audio/vi/vi-guide-ui32.mp3" },
] as const;

export const VI_UI_AUDIO_BY_TEXT: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(VI_UI_AUDIO_ENTRIES.map((e) => [e.text, e.audio])),
);
