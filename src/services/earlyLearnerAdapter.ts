/**
 * Lớp chuyển đổi học Audio-First & Hình ảnh cho nhóm tuổi 4–6 (`earlyLearnerAdapter.ts` — DT2-002):
 * - Cắt nhỏ bài học xuống 2–3 từ lõi để bé không quá tải.
 * - Loại bỏ 100% bước viết nét (`stroke-mini`) và gõ phím/ghép câu dài bắt buộc; thay bằng nghe + chạm hình.
 * - Cung cấp biểu tượng hình ảnh trực quan rõ nét cho từng nghĩa từ + hàm đọc hướng dẫn tiếng Việt (`vi-VN`).
 * - Kích thước chạm chính >= 76px (~2 cm chuẩn Hourcade et al.).
 */

import type { LangVocabItem } from '../data/lang/langTypes';
import type { DuoQuestion } from './duoSessionGenerator';
import type { LangQuestion } from './langCourseEngine';
import type { WordItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';
import { audioService } from './audioPlayer';
import { stopLangSpeech } from './langSpeech';
import { VI_UI_AUDIO_BY_TEXT } from '../data/viUiAudioManifest';
import { BESPOKE_CONCEPT_RULES, viWordRe } from '../data/vocabConceptSvgs';
import {
  ensureFluentPackLoaded,
  getCachedFluentSvg,
  getFluentPackForCue,
} from './fluentVisualLoader';

export const PRESCHOOL_TOUCH_MIN_PX = 76;
export const PRESCHOOL_MAX_CORE_WORDS = 3;

export interface VisualCue {
  id: string;
  labelVi: string;
  bg: string;
  color: string;
  svg: string;
}

/**
 * Khớp nguyên từ chuẩn Unicode cho tiếng Việt / Anh / Nhật (tránh tuyệt đối lỗi `\b` chỉ nhận ASCII của JS
 * khiến "giáo", "buổi", "mới", "chiều", "không", "mặt trăng" bị gán nhầm icon).
 */
interface ConceptRule {
  id: string;
  labelVi: string;
  bg: string;
  color: string;
  svg: string;
  /** Khớp nguyên từ trên `meaningVi` (tiếng Việt chuẩn). */
  matchVi: RegExp;
  /** Loại trừ ngữ cảnh dễ trùng chữ (vd "không" tránh "không?", "nước" tránh "đất nước"). */
  excludeVi?: RegExp;
}

const CONCEPT_RULES: ConceptRule[] = [
  // 1. Không có gì / Không sao đâu (đứng TRƯỚC question để "không có gì" / "không sao đâu" không bị bắt vào "gì"/"đâu"!)
  {
    id: 'polite-ok',
    labelVi: 'Không sao / Lịch sự',
    bg: '#F0FDFA',
    color: '#0D9488',
    matchVi: viWordRe('không có gì|không sao đâu|không sao|đừng khách sáo|có thể|được|hoàn thành'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M16 24.5l5.5 5.5L33 18.5"/></svg>',
  },
  // 2. Nghi vấn / Câu hỏi (đứng trước "không" để "không? (trợ từ nghi vấn)" luôn ra dấu hỏi ?)
  {
    id: 'question',
    labelVi: 'Câu hỏi',
    bg: '#EEF2FF',
    color: '#4F46E5',
    matchVi: /(?:không\?|phải không|có phải không|trợ từ nghi vấn|thế còn|\?|câu hỏi|xin hỏi|vấn đề|(?<![a-zA-Z0-9\u00C0-\u024F\u1E00-\u1EFF\u0300-\u036F])(?:hỏi|cái gì|gì|ai|ở đâu|đâu|bao nhiêu|mấy|tại sao|vì sao|thế nào|nào)(?![a-zA-Z0-9\u00C0-\u024F\u1E00-\u1EFF\u0300-\u036F]))/i,
    excludeVi: viWordRe('không có gì|không sao đâu|nơi nào đó|bất kỳ|thế nào cũng được|chào hỏi'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M19 18.5a5.2 5.2 0 0 1 10.1 1.7c0 3.2-4.6 4.2-5.1 6.8"/><circle cx="24" cy="33.5" r="1.4" fill="currentColor"/></svg>',
  },
  // 3. Số đếm 0–10 & trăm/nghìn (đứng TRƯỚC no & time-clock; neo chặt nguyên cụm số để tránh "du lịch một mình", "hai vợ chồng", "bốn mươi" bị gắn nhầm số 1–10!)
  {
    id: 'num-0',
    labelVi: 'Số 0',
    bg: '#F0FDF4',
    color: '#15803D',
    matchVi: viWordRe('số không|số 0'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none"><rect x="7" y="7" width="34" height="34" rx="10" fill="#DCFCE7" stroke="#16A34A" stroke-width="2.6"/><text x="24" y="31" text-anchor="middle" font-size="22" font-weight="800" fill="#15803D" font-family="system-ui,sans-serif">0</text></svg>',
  },
  ...([
    ['num-1', 'Số 1', /^(?:số\s+)?(?:một|1)$/iu],
    ['num-2', 'Số 2', /^(?:số\s+)?(?:hai|2)$/iu],
    ['num-3', 'Số 3', /^(?:số\s+)?(?:ba|3)$/iu],
    ['num-4', 'Số 4', /^(?:số\s+)?(?:bốn|4)$/iu],
    ['num-5', 'Số 5', /^số\s+(?:năm|5)$/iu],
    ['num-6', 'Số 6', /^(?:số\s+)?(?:sáu|6)$/iu],
    ['num-7', 'Số 7', /^(?:số\s+)?(?:bảy|7)$/iu],
    ['num-8', 'Số 8', /^(?:số\s+)?(?:tám|8)$/iu],
    ['num-9', 'Số 9', /^(?:số\s+)?(?:chín|9)$/iu],
    ['num-10', 'Số 10', /^(?:số\s+)?(?:mười|10)$/iu],
    ['num-20', 'Số 20', /^(?:số\s+)?(?:hai mươi|20)$/iu],
    ['num-30', 'Số 30', /^(?:số\s+)?(?:ba mươi|30)$/iu],
    ['num-40', 'Số 40', /^(?:số\s+)?(?:bốn mươi|40)$/iu],
    ['num-100', 'Số 100', /^(?:một\s+)?trăm(?:\s*\(100\))?$/iu],
    ['num-1000', 'Số 1000', /^(?:một\s+)?(?:nghìn|ngàn)(?:,\s*(?:nghìn|ngàn))?(?:\s*\(1000\))?$/iu],
    ['num-10000', 'Số 10000', /^(?:(?:một\s+)?vạn|mười\s+(?:nghìn|ngàn))(?:\s*\(10\.?000\))?$/iu],
  ] as const).map(([id, labelVi, matchVi], idx) => {
    const labelNum = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '20', '30', '40', '100', '1K', '10K'][idx] ?? String(idx + 1);
    const fontSize = labelNum.length >= 3 ? 14 : labelNum.length === 2 ? 18 : 22;
    return {
      id,
      labelVi,
      bg: '#F0FDF4',
      color: '#15803D',
      matchVi,
      svg: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none"><rect x="7" y="7" width="34" height="34" rx="10" fill="#DCFCE7" stroke="#16A34A" stroke-width="2.6"/><text x="24" y="30" text-anchor="middle" font-size="${fontSize}" font-weight="800" fill="#15803D" font-family="system-ui,sans-serif">${labelNum}</text></svg>`,
    };
  }),
  {
    id: 'count',
    labelVi: 'Số đếm',
    bg: '#F0FDF4',
    color: '#16A34A',
    matchVi: viWordRe('số đếm|đếm số|^đếm$'),
    excludeVi: viWordRe('một số|số điện thoại'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="3"/><rect x="27" y="8" width="13" height="13" rx="3"/><rect x="8" y="27" width="13" height="13" rx="3"/><circle cx="33.5" cy="33.5" r="6.5"/></svg>',
  },
  // 4. Chào hỏi
  {
    id: 'greet',
    labelVi: 'Vẫy tay chào',
    bg: '#ECFDF5',
    color: '#059669',
    matchVi: viWordRe('xin chào|chào|chào hỏi|chào buổi sáng|chào buổi tối|chào buổi chiều|chào mừng|hoan nghênh'),
    excludeVi: viWordRe('chào đời|tạm biệt'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13 30V17a2.3 2.3 0 0 1 4.6 0v7"/><path d="M17.6 24V13a2.3 2.3 0 0 1 4.6 0v11"/><path d="M22.2 24V14a2.3 2.3 0 0 1 4.6 0v10"/><path d="M26.8 24v-6a2.3 2.3 0 0 1 4.6 0v12a9.5 9.5 0 0 1-9.5 9.5h-1.4A7.5 7.5 0 0 1 13 32v-2"/><path d="M35 12c2.5 2 3.5 4.5 3.5 7.5"/><path d="M39 9c3 2.8 4.2 6 4.2 10"/></svg>',
  },
  // 3. Cảm ơn
  {
    id: 'thanks',
    labelVi: 'Cảm ơn',
    bg: '#FFF1F2',
    color: '#E11D48',
    matchVi: viWordRe('cảm ơn|cám ơn|biết ơn|đa tạ|cảm kích'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 40S9 30 9 19a8 8 0 0 1 15-4 8 8 0 0 1 15 4c0 11-15 21-15 21Z"/><path d="M19 21c0-2 1.8-3.5 3.8-3.5"/></svg>',
  },
  // 4. Tạm biệt
  {
    id: 'bye',
    labelVi: 'Tạm biệt',
    bg: '#EFF6FF',
    color: '#2563EB',
    matchVi: viWordRe('tạm biệt|chào tạm biệt|hẹn gặp lại|từ biệt'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 10h16v28H11z"/><path d="M27 24h11"/><path d="M34 19l5 5-5 5"/><circle cx="23" cy="24" r="1.4" fill="currentColor"/></svg>',
  },
  // 5. Xin lỗi
  {
    id: 'sorry',
    labelVi: 'Xin lỗi',
    bg: '#FEF3C7',
    color: '#D97706',
    matchVi: viWordRe('xin lỗi|thứ lỗi|ngại|ngượng ngùng|đáng tiếc'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M17 20h.01M31 20h.01"/><path d="M18 32c2-2.2 4-3.2 6-3.2s4 1 6 3.2"/></svg>',
  },
  // 7. Phủ định (Không / Chưa / Đừng)
  {
    id: 'no',
    labelVi: 'Không / Phủ định',
    bg: '#FEF2F2',
    color: '#DC2626',
    matchVi: viWordRe('không|không phải|không có|chưa|đừng|sai|từ chối|phản đối'),
    excludeVi: viWordRe('không sao|không có gì|không khí|không gian|số không'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M17 17l14 14M31 17L17 31"/></svg>',
  },
  // 8. Khẳng định (Đúng / Là / Vâng / Có)
  {
    id: 'yes',
    labelVi: 'Đúng / Có / Vâng',
    bg: '#ECFDF5',
    color: '#16A34A',
    matchVi: viWordRe('đúng vậy|chính xác|vâng|dạ|^đúng$|^là$|^có$'),
    excludeVi: viWordRe('có thể|không có|còn có|tên là|gọi là|có vị|thật là|hay là|hoặc là|có chút|có lúc|có người|có một'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M11 25l9 9 17-18"/></svg>',
  },
  // 9. Tốt / Khỏe / Giỏi / Ngon (Ngón cái khen — KHÔNG dùng ngôi sao!)
  {
    id: 'thumbs-up',
    labelVi: 'Tốt / Khỏe',
    bg: '#ECFDF5',
    color: '#059669',
    matchVi: viWordRe('tốt|khỏe|khỏe mạnh|giỏi|ngon|tuyệt vời|tuyệt|tốt bụng|thân thiện|đẹp|xinh đẹp|xinh'),
    excludeVi: viWordRe('không tốt|tốt nghiệp|ngủ ngon|chúc ngủ ngon'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16 22v16H10a2 2 0 0 1-2-2V24a2 2 0 0 1 2-2h6Z"/><path d="M16 22l5-10a3 3 0 0 1 5.6 1.5L25 20h10.5a3.5 3.5 0 0 1 3.4 4.3l-2.3 10A4 4 0 0 1 32.7 38H16"/></svg>',
  },
  // 10. Vui vẻ / Hạnh phúc
  {
    id: 'happy',
    labelVi: 'Vui vẻ',
    bg: '#FFFBEB',
    color: '#D97706',
    matchVi: viWordRe('vui|vui vẻ|vui mừng|hạnh phúc|cười|hân hạnh|hài lòng|chơi|đùa giỡn'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M15 19c1-1.5 2.5-1.5 3.5 0M29.5 19c1-1.5 2.5-1.5 3.5 0"/><path d="M15 27c2.2 4.5 5.4 6.5 9 6.5s6.8-2 9-6.5"/></svg>',
  },
  // 11. Yêu / Thích
  {
    id: 'love',
    labelVi: 'Yêu thích',
    bg: '#FDF2F8',
    color: '#DB2777',
    matchVi: viWordRe('thích|yêu|yêu thích|thương|quý mến'),
    excludeVi: viWordRe('giải thích|chú thích|thích hợp|thương hiệu|thương mại|thương lượng|thân thích|tổn thương|vết thương'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 39S10 29.5 10 19.5a7.5 7.5 0 0 1 14-3.8 7.5 7.5 0 0 1 14 3.8C38 29.5 24 39 24 39Z" fill="currentColor" fill-opacity="0.14"/></svg>',
  },
  // 12. Buồn / Mệt / Ốm
  {
    id: 'sad-sick',
    labelVi: 'Buồn / Mệt / Ốm',
    bg: '#F1F5F9',
    color: '#475569',
    matchVi: viWordRe('buồn|khóc|mệt|mệt mỏi|đau|ốm|bệnh|sốt|giận|lo lắng|sợ|khó chịu'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M16 20h4M28 20h4"/><path d="M17 33c2-2.6 4.5-3.8 7-3.8s5 1.2 7 3.8"/><path d="M33 25v4"/></svg>',
  },
  // 13. Thầy / Cô giáo (tách riêng khỏi Bản thân và Sách!)
  {
    id: 'teacher',
    labelVi: 'Thầy / Cô giáo',
    bg: '#EEF2FF',
    color: '#4338CA',
    matchVi: viWordRe('thầy giáo|cô giáo|giáo viên|thầy|giảng viên'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="9" width="34" height="21" rx="3"/><path d="M14 16h12M14 22h8"/><path d="M24 30v9M16 39h16"/></svg>',
  },
  // 14. Nhóm nhiều người (chúng tôi / các bạn / họ / bạn bè / đồng hành)
  {
    id: 'group',
    labelVi: 'Bạn bè / Nhóm',
    bg: '#F5F3FF',
    color: '#7C3AED',
    matchVi: viWordRe('chúng tôi|chúng mình|chúng ta|các bạn|bọn họ|^họ$|bạn bè|bạn thân|bạn học|bạn cùng lớp|bạn đồng hành|mọi người'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="17" cy="17" r="5.5"/><circle cx="32" cy="18" r="5"/><path d="M8 38c0-5.5 4-9.5 9-9.5s9 4 9 9.5"/><path d="M26 38c0-4.5 3-8 7-8s7 3.5 7 8"/></svg>',
  },
  // 15. Gia đình (đứng TRƯỚC you và person để "chú/bác/cậu", "anh chị em họ", "người nhà, gia đình", "bố/mẹ" luôn ra icon gia đình!)
  {
    id: 'family',
    labelVi: 'Gia đình',
    bg: '#FEF2F2',
    color: '#DC2626',
    matchVi: viWordRe('gia đình|người nhà|mẹ|má|bố|cha|ông|bà|bố mẹ|cha mẹ|ông bà|chú|bác|dì|cô|anh chị em họ|^vợ$|^chồng$|vợ chồng|vợ con'),
    excludeVi: viWordRe('ông ấy|bà ấy|cô ấy|ông chủ|bà chủ|đàn ông|đàn bà|cô giáo|cô gái|cô bé|chú ý|ghi chú|chú tâm|bác bỏ|uyên bác|bác sĩ'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="15" cy="16" r="4.5"/><circle cx="33" cy="16" r="4.5"/><circle cx="24" cy="22" r="3.5"/><path d="M8 38c0-5 3.2-8.5 7-8.5s7 3.5 7 8.5"/><path d="M26 38c0-5 3.2-8.5 7-8.5s7 3.5 7 8.5"/><path d="M19 38c0-3.5 2.2-6 5-6s5 2.5 5 6"/></svg>',
  },
  // 16. Bạn (ngôi 2 số ít — chỉ sang người đối diện)
  {
    id: 'you',
    labelVi: 'Bạn (đối diện)',
    bg: '#EDE9FE',
    color: '#6D28D9',
    matchVi: viWordRe('bạn|cậu|ngài'),
    excludeVi: viWordRe('bạn bè|bạn học|bạn thân|bạn cùng lớp|bạn đồng hành|bạn trai|bạn gái|cậu con trai|các bạn|chú|bác'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="30" cy="16" r="6"/><path d="M20 38c0-5.5 4.5-10 10-10s10 4.5 10 10"/><path d="M8 24h10M14 20l4 4-4 4"/></svg>',
  },
  // 17. Anh ấy / Nam giới (tách riêng khỏi Bạn và Bản thân!)
  {
    id: 'he-boy',
    labelVi: 'Anh ấy / Nam',
    bg: '#E0F2FE',
    color: '#0369A1',
    matchVi: viWordRe('anh ấy|ông ấy|con trai|đàn ông|nam|nam giới|anh trai|em trai|cậu bé'),
    excludeVi: viWordRe('đông nam|tây nam|hướng nam|phía nam|việt nam|miền nam'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="18" r="7"/><path d="M16 14c2-4 14-4 16 0"/><path d="M12 39c0-6.5 5.4-11 12-11s12 4.5 12 11"/><path d="M21 28l3 4 3-4"/></svg>',
  },
  // 18. Cô ấy / Nữ giới (tách riêng khỏi Sách!)
  {
    id: 'she-girl',
    labelVi: 'Cô ấy / Nữ',
    bg: '#FCE7F3',
    color: '#BE185D',
    matchVi: viWordRe('cô ấy|chị ấy|bà ấy|con gái|phụ nữ|đàn bà|nữ|nữ giới|chị gái|em gái|cô gái|cô bé'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="17" r="6.5"/><path d="M17.5 17c-2 3-2.5 7-1.5 10M30.5 17c2 3 2.5 7 1.5 10"/><path d="M13 39l5-11h12l5 11"/></svg>',
  },
  // 19. Bản thân (CHỈ "tôi / mình / tớ / bản thân" — chấm dứt lỗi khớp /i\b/!)
  {
    id: 'self',
    labelVi: 'Bản thân (Tôi)',
    bg: '#F0F9FF',
    color: '#0284C7',
    matchVi: viWordRe('tôi|mình|tớ|bản thân|chính mình'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="15" r="6.5"/><path d="M11 39c0-7 5.8-12 13-12s13 5 13 12"/><circle cx="24" cy="33" r="2.2" fill="currentColor"/></svg>',
  },
  // 20. Con người / Trẻ em / Em bé / Người lớn
  {
    id: 'person',
    labelVi: 'Con người',
    bg: '#ECFEFF',
    color: '#0E7490',
    matchVi: viWordRe('người|con người|trẻ em|trẻ con|đứa trẻ|em bé|bé con|các bạn nhỏ|bạn nhỏ|con cái|người lớn|người nước ngoài'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="12" r="5"/><path d="M14 23h20M24 17v13M24 30l-6 10M24 30l6 10"/></svg>',
  },
  // 21. Mèo
  {
    id: 'animal-cat',
    labelVi: 'Con mèo',
    bg: '#FFF7ED',
    color: '#EA580C',
    matchVi: viWordRe('mèo|con mèo'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V11l7 5h10l7-5v9a12 12 0 0 1-24 0Z"/><circle cx="19" cy="24" r="1.5" fill="currentColor"/><circle cx="29" cy="24" r="1.5" fill="currentColor"/><path d="M22 29l2 2 2-2M9 26h5M34 26h5"/></svg>',
  },
  // 22. Chó
  {
    id: 'animal-dog',
    labelVi: 'Con chó',
    bg: '#FEF3C7',
    color: '#B45309',
    matchVi: viWordRe('chó|con chó|cún'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 18c-3 0-5 4-4 9M35 18c3 0 5 4 4 9"/><rect x="13" y="14" width="22" height="22" rx="9"/><circle cx="20" cy="23" r="1.5" fill="currentColor"/><circle cx="28" cy="23" r="1.5" fill="currentColor"/><ellipse cx="24" cy="28" rx="2.5" ry="1.8" fill="currentColor"/></svg>',
  },
  // 23. Động vật khác (cá, chim, ngựa... — loại trừ đồ ăn/uống như sữa bò, thịt gà, trứng gà, quần bò!)
  {
    id: 'animal',
    labelVi: 'Động vật',
    bg: '#ECFDF5',
    color: '#047857',
    matchVi: viWordRe('con cá|cá|chim|con chim|ngựa|voi|thỏ|gấu|hổ|khỉ|gà|vịt|bò|lợn|heo|động vật|thú cưng'),
    excludeVi: viWordRe('cá nhân|cá tính|sữa bò|thịt bò|thịt gà|trứng gà|thịt lợn|thịt heo|thịt vịt|quần bò|leo, bò'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 24c5-8 16-10 25-4l7-6v20l-7-6c-9 6-20 4-25-4Z"/><circle cx="17" cy="22" r="1.6" fill="currentColor"/></svg>',
  },
  // 24. Đồ uống (nước uống, trà, sữa, cà phê, cốc/ly — loại trừ "đất nước", "tách ra"!)
  {
    id: 'drink',
    labelVi: 'Đồ uống',
    bg: '#ECFEFF',
    color: '#0891B2',
    matchVi: viWordRe('uống|đồ uống|thức uống|nước uống|nước lọc|nước ngọt|nước ép|nước|trà|trà sữa|sữa|sữa bò|sữa tươi|cà phê|nước cam|nước chanh|cốc|ly|tách'),
    excludeVi: viWordRe('đất nước|nước ngoài|trong nước|cả nước|nhà nước|nước mắt|quốc gia|về nước|tách ra'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20h22v9a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9v-9Z"/><path d="M33 22h4a4 4 0 0 1 0 8h-4"/><path d="M18 14c0-2 1.5-3 1.5-5M25 14c0-2 1.5-3 1.5-5"/></svg>',
  },
  // 25. Hoa quả / Trái cây
  {
    id: 'fruit',
    labelVi: 'Trái cây',
    bg: '#FEF2F2',
    color: '#E11D48',
    matchVi: viWordRe('táo|quả táo|trái cây|hoa quả|chuối|quả cam|quýt|quả quýt|nho|dưa hấu|dâu tây|xoài|quả lê'),
    excludeVi: viWordRe('cam kết|cam đoan'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M24 16c-6-3-13 1-13 9 0 8 5.5 14 10 14 1.5 0 2.5-.6 3-.6s1.5.6 3 .6c4.5 0 10-6 10-14 0-8-7-12-13-9Z"/><path d="M24 16c0-4 2.5-7 6-8"/></svg>',
  },
  // 26. Đồ ăn (cơm, bánh, mì, ăn, trứng, phô mai, rau củ, vị giác — tránh ô tô / áo măng tô!)
  {
    id: 'food',
    labelVi: 'Đồ ăn',
    bg: '#FFF7ED',
    color: '#EA580C',
    matchVi: viWordRe('ăn|bữa ăn|đồ ăn|thức ăn|món ăn|cơm|bánh|bánh mì|bánh ngọt|bánh bao|mì|phở|thịt|trứng|canh|cháo|rau|kẹo|kem|phô mai|bơ|cà chua|khoai tây|bát|cái bát|thìa|muỗng|nếm thử|có vị|bữa sáng|bữa trưa|bữa tối'),
    excludeVi: viWordRe('ô tô|áo măng tô|kem chống nắng|ăn ý|ăn nói|ăn mặc'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 24h28a14 14 0 0 1-28 0Z"/><path d="M16 38h16"/><path d="M16 18l16-6"/></svg>',
  },
  // 27. Ngôi nhà / Phòng
  {
    id: 'home',
    labelVi: 'Ngôi nhà',
    bg: '#FEF2F2',
    color: '#DC2626',
    matchVi: viWordRe('nhà|ngôi nhà|căn nhà|nhà ở|về nhà|ở nhà|phòng|căn phòng|phòng ngủ|phòng khách|cửa|địa chỉ'),
    excludeVi: viWordRe('nhà ga|nhà hàng|nhà trường|nhà nước|nhà máy|nhà khoa học|phòng học'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 23 24 9l16 14"/><path d="M13 21v18h22V21"/><path d="M20 39v-9h8v9"/></svg>',
  },
  // 28. Sách / Học tập / Trường học / Ngôn ngữ
  {
    id: 'book',
    labelVi: 'Sách & Học tập',
    bg: '#EEF2FF',
    color: '#4F46E5',
    matchVi: viWordRe('sách|học|học tập|học sinh|sinh viên|trường|trường học|đại học|phòng học|lớp học|tiết học|bài học|bài tập|kỳ thi|bài kiểm tra|viết|đọc|bút|vở|đánh vần|ngôn ngữ|tiếng anh|tiếng trung|tiếng nhật|tiếng việt|hiểu'),
    excludeVi: viWordRe('thị trường|môi trường|trường hợp'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12h12a4 4 0 0 1 4 4v22a3 3 0 0 0-3-3H8V12Z"/><path d="M40 12H28a4 4 0 0 0-4 4v22a3 3 0 0 1 3-3h13V12Z"/></svg>',
  },
  // 29. Buổi sáng / Mặt trời / Nắng
  {
    id: 'sun-morning',
    labelVi: 'Mặt trời / Buổi sáng',
    bg: '#FEFCE8',
    color: '#CA8A04',
    matchVi: viWordRe('mặt trời|buổi sáng|sáng|sáng sớm|nắng|trời nắng|ban ngày'),
    excludeVi: viWordRe('sáng tạo|sáng kiến|ánh sáng|buổi trưa'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="9"/><path d="M24 6v4M24 38v4M6 24h4M38 24h4M11 11l3 3M34 34l3 3M37 11l-3 3M14 34l-3 3"/></svg>',
  },
  // 30. Buổi tối / Mặt trăng / Ngủ ngon
  {
    id: 'moon-night',
    labelVi: 'Buổi tối / Ngủ ngon',
    bg: '#EEF2FF',
    color: '#3730A3',
    matchVi: viWordRe('buổi tối|tối|đêm|khuya|mặt trăng|chúc ngủ ngon'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M33 29a13 13 0 0 1-16-16 13 13 0 1 0 16 16Z"/><path d="M33 11v4M31 13h4"/></svg>',
  },
  // 31. Thời tiết (Mưa / Gió / Tuyết / Mây / Nóng / Lạnh)
  {
    id: 'weather',
    labelVi: 'Thời tiết',
    bg: '#F0F9FF',
    color: '#0284C7',
    matchVi: viWordRe('mưa|mây|gió|tuyết|thời tiết|lạnh|nóng|mát|ấm|mùa xuân|mùa hạ|mùa thu|mùa đông'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 28h20a7 7 0 0 0 1-14 10 10 0 0 0-19-2 6.5 6.5 0 0 0-2 16Z"/><path d="M17 34l-2 5M24 34l-2 5M31 34l-2 5"/></svg>',
  },
  // 32. Đồng hồ vật lý (chỉ dành riêng cho đồ vật đồng hồ — giờ/phút/giây/hiện tại/sớm/muộn đã tách SVG riêng!)
  {
    id: 'time-clock',
    labelVi: 'Đồng hồ',
    bg: '#F0FDFA',
    color: '#0F766E',
    matchVi: viWordRe('đồng hồ|đúng giờ'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="17"/><path d="M24 14v10l7 4"/></svg>',
  },
  // 33a. Màu sắc cụ thể (chấm màu chuẩn từng màu — không dùng chung 1 icon!)
  ...([
    ['color-red', 'Màu đỏ', '#FEF2F2', '#DC2626', 'màu đỏ|đỏ'],
    ['color-blue', 'Màu xanh dương', '#EFF6FF', '#2563EB', 'xanh dương|xanh lam|màu xanh nước biển'],
    ['color-green', 'Màu xanh lá', '#F0FDF4', '#16A34A', 'xanh lá|màu xanh lá'],
    ['color-yellow', 'Màu vàng', '#FEFCE8', '#CA8A04', 'màu vàng|vàng'],
    ['color-pink', 'Màu hồng', '#FDF2F8', '#EC4899', 'màu hồng|hồng'],
    ['color-purple', 'Màu tím', '#FAF5FF', '#9333EA', 'màu tím|tím'],
    ['color-brown', 'Màu nâu', '#FEF3C7', '#92400E', 'màu nâu|nâu'],
    ['color-black', 'Màu đen', '#F1F5F9', '#0F172A', 'màu đen|đen'],
    ['color-white', 'Màu trắng', '#F8FAFC', '#64748B', 'màu trắng|trắng'],
  ] as const).map(([id, labelVi, bg, color, pat]) => ({
    id,
    labelVi,
    bg,
    color,
    matchVi: viWordRe(pat),
    excludeVi: viWordRe('quả cam|nước cam|trà đen|đèn đỏ|bảng đen|cơm trắng|lá đỏ|đỏ mặt|tuyết phủ trắng|vội vàng|rối bời'),
    svg: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none"><circle cx="24" cy="24" r="16" fill="${id === 'color-white' ? '#FFFFFF' : color}" stroke="${id === 'color-white' ? '#94A3B8' : color}" stroke-width="3"/><circle cx="19" cy="18" r="4" fill="#FFFFFF" fill-opacity="0.35"/></svg>`,
  })),
  // 34. Ngồi / Ghế / Xin mời
  {
    id: 'sit-invite',
    labelVi: 'Ngồi / Xin mời',
    bg: '#FFFBEB',
    color: '#B45309',
    matchVi: viWordRe('ngồi|mời ngồi|ghế|chiếc ghế|cái bàn|^bàn$'),
    excludeVi: viWordRe('đèn bàn|bàn chải|bàn tay|bàn chân|bàn luận|bàn bạc|bàn giao|cơ bản'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 11v15h18"/><path d="M15 26v13M33 26v13M15 32h18"/></svg>',
  },
  // 35. Đi vào / Mở cửa / Đi / Đến / Về (loại trừ trợ từ "nhé, đi", giới từ "hướng về / về phía", trợ động từ "đến lúc phải")
  {
    id: 'move-go',
    labelVi: 'Đi / Di chuyển',
    bg: '#ECFDF5',
    color: '#0D9488',
    matchVi: viWordRe('^đi$|đi đâu|bước đi|di chuyển|^nhảy$'),
    excludeVi: viWordRe('nhé, đi|trợ từ|đến lúc|hướng về|về phía|đối với|đến từ|cho đến|tìm ra|nhận ra|thì ra|trở nên|lớn lên|tăng lên|giảm xuống|bỏ đi|mất đi|đóng lại|lên xe|xuống xe|quay về|về nước|cất công|chỉ ra'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="26" cy="11" r="4"/><path d="M19 22l6-4 5 5 5 1M24 23l-5 15M25 27l7 11"/></svg>',
  },
  // 36. Con đường (`road`/`路`/`道` — giữ nguyên cue ID `transport` theo Test 14, KHÔNG gán nhầm cho xe cộ!)
  {
    id: 'transport',
    labelVi: 'Đường đi / Con đường',
    bg: '#F1F5F9',
    color: '#475569',
    matchVi: viWordRe('con đường|đường phố'),
    excludeVi: viWordRe('ít đường|nhiều đường|không đường|đường ăn'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10 8 38h32l-8-28H16Z" fill="currentColor" fill-opacity="0.12"/><path d="M24 12v5M24 22v5M24 32v5"/></svg>',
  },
  // 37. Nhìn / Xem / Gặp / Thấy / Mắt
  {
    id: 'see',
    labelVi: 'Nhìn / Gặp / Thấy',
    bg: '#F0F9FF',
    color: '#0284C7',
    matchVi: viWordRe('nhìn|xem|gặp|thấy|mắt|tìm|phim|tivi|ảnh|tra cứu'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 24s7-11 18-11 18 11 18 11-7 11-18 11S6 24 6 24Z"/><circle cx="24" cy="24" r="5"/></svg>',
  },
  // 38a. Điện thoại / Công nghệ (đứng TRƯỚC speak-name để "điện thoại, cuộc gọi" luôn nhận icon điện thoại thay vì bong bóng thoại!)
  {
    id: 'phone',
    labelVi: 'Điện thoại',
    bg: '#EFF6FF',
    color: '#2563EB',
    matchVi: viWordRe('điện thoại|máy tính|mạng|tin nhắn|gọi điện|cuộc gọi'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="7" width="20" height="34" rx="4"/><path d="M21 35h6"/></svg>',
  },
  // 38. Nói / Giới thiệu / Trả lời / Nhắc lại (không bắt đại từ "họ" hay "điện thoại / gọi món")
  {
    id: 'speak-name',
    labelVi: 'Nói / Giao tiếp',
    bg: '#F5F3FF',
    color: '#6D28D9',
    matchVi: viWordRe('nói|nói chuyện|phát biểu|tên là|gọi là|giới thiệu|trả lời|câu trả lời|nhắc lại|hát|nhạc|bài hát'),
    excludeVi: viWordRe('bọn họ|họ hàng|điện thoại|cuộc gọi|gọi món|nói chung'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14a5 5 0 0 1 5-5h20a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H20l-9 7v-7a5 5 0 0 1-2-4V14Z"/><path d="M17 19h14M17 25h9"/></svg>',
  },
  // 39. Cho / Tặng / Giúp đỡ / Mua bán / Tiền
  {
    id: 'give-shop',
    labelVi: 'Cho / Giúp / Mua sắm',
    bg: '#FFF7ED',
    color: '#D97706',
    matchVi: viWordRe('^cho$|đưa cho|tặng|giúp|giúp đỡ|quà|mua|bán|tiền|cửa hàng|quán|chợ|siêu thị|đắt|rẻ|giá'),
    excludeVi: viWordRe('cho nên|cho đến|cho phép|vì, cho, để'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="19" width="30" height="20" rx="3"/><path d="M7 19h34v-5H7v5ZM24 14v25M24 14c-3-5-9-5-9-1s6 1 9 1Zm0 0c3-5 9-5 9-1s-6 1-9 1Z"/></svg>',
  },
  // 40. Đất nước / Thành phố / Địa điểm / Thiên nhiên
  {
    id: 'place-globe',
    labelVi: 'Đất nước / Địa điểm',
    bg: '#ECFEFF',
    color: '#0E7490',
    matchVi: viWordRe('đất nước|quốc gia|quốc tịch|nước ngoài|thành phố|việt nam|trung quốc|nhật bản|bắc kinh|công viên|bệnh viện|khách sạn|nhà hàng|núi|sông|biển|hoa|cây'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c5 5 5 29 0 34M24 7c-5 5-5 29 0 34"/></svg>',
  },
  // 42. Quần áo / Màu sắc / Cơ thể (tránh mặc dù, bắt đầu, chân thành, đầu tư!)
  {
    id: 'clothes-color',
    labelVi: 'Quần áo / Màu sắc',
    bg: '#FDF2F8',
    color: '#C026D3',
    matchVi: viWordRe('áo|quần|quần áo|váy|giày|mũ|mặc đồ|mặc thử|màu sắc|màu|đỏ|xanh|xanh lá|xanh dương|vàng|trắng|đen|hồng|tím'),
    excludeVi: viWordRe('mặc dù|mặc cả|bắt đầu|khởi đầu|đầu tư|dẫn đầu|đầu tiên|chân thành|chân thật|chân lý|đầu bếp'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10l-8 6 4 7 4-2v17h16V21l4 2 4-7-8-6a8 8 0 0 1-16 0Z"/></svg>',
  },
  // 43. Mức độ / Kích thước / Nhấn mạnh (rất, thật là, lớn, nhỏ, mới, cũ, nhanh, chậm, nhiều, ít)
  {
    id: 'degree-size',
    labelVi: 'Mức độ / Đặc điểm',
    bg: '#FFFBEB',
    color: '#D97706',
    matchVi: viWordRe('rất|thật là|quá|nhất|lớn|to|cao|dài|nhiều|nhanh|nhỏ|thấp|ngắn|ít|chậm|mới|cũ'),
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 34V22M24 34V12M36 34V18"/><path d="M20 16l4-4 4 4"/></svg>',
  },
];

/** Biểu tượng trung tính duy nhất cho hư từ/liên từ thuần ngữ pháp (cũng, còn có, và, vì, nhưng) — KHÔNG dùng hình học ngẫu nhiên! */
const NEUTRAL_WORD_CUE: VisualCue = {
  id: 'word-card',
  labelVi: 'Thẻ từ',
  bg: '#F8FAFC',
  color: '#0F766E',
  svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="11" width="32" height="26" rx="6"/><path d="M15 20h18M15 28h11"/></svg>',
};

/** Các luật neo chính xác tuyệt đối chạy TRƯỚC bộ hình riêng từng từ (số 0–10, câu lịch sự, câu hỏi). */
const EXACT_PRIORITY_RULE_IDS = new Set([
  'polite-ok',
  'question',
  'num-0', 'num-1', 'num-2', 'num-3', 'num-4', 'num-5',
  'num-6', 'num-7', 'num-8', 'num-9', 'num-10',
  'num-20', 'num-30', 'num-40', 'num-100', 'num-1000', 'num-10000', 'count',
  'color-red', 'color-blue', 'color-green', 'color-yellow',
  'color-pink', 'color-purple', 'color-brown', 'color-black', 'color-white',
]);

const EXACT_PRIORITY_RULES: ConceptRule[] = CONCEPT_RULES.filter((r) => EXACT_PRIORITY_RULE_IDS.has(r.id));
const GENERAL_FALLBACK_RULES: ConceptRule[] = CONCEPT_RULES.filter((r) => !EXACT_PRIORITY_RULE_IDS.has(r.id));

const ORDERED_VISUAL_RULES: ConceptRule[] = [
  ...EXACT_PRIORITY_RULES,
  ...BESPOKE_CONCEPT_RULES,
  ...GENERAL_FALLBACK_RULES,
];

const VISUAL_RULE_BY_ID: ReadonlyMap<string, ConceptRule> = new Map(
  ORDERED_VISUAL_RULES.map((r) => [r.id, r]),
);

/** Neo cứng các từ lõi đa nghĩa / đồng âm tiếng Việt xuyên 3 ngôn ngữ (cùng nghĩa -> đúng 1 icon, khác nghĩa -> icon khác). */
const EXACT_TARGET_TO_CUE_ID: Readonly<Record<string, string>> = {
  // Đại từ nhân xưng (tuyệt đối không rơi vào bong bóng thoại hay bà ngoại!)
  you: 'you', '你': 'you', '您': 'you', 'あなた': 'you',
  i: 'self', me: 'self', '我': 'self', 'わたし': 'self', '私': 'self', 'ぼく': 'self',
  he: 'he-boy', him: 'he-boy', '他': 'he-boy', '彼': 'he-boy',
  she: 'she-girl', her: 'she-girl', '她': 'she-girl', '彼女': 'she-girl',
  we: 'group', us: 'group', '我们': 'group', '私たち': 'group',
  they: 'group', them: 'group', '他们': 'group', '她们': 'group', '彼ら': 'group',
  '你们': 'group-you-all',
  // Chào hỏi xuyên 3 ngôn ngữ (cùng nghĩa = cùng icon)
  hello: 'greet', hi: 'greet', greet: 'greet', '你好': 'greet', '您好': 'greet', 'こんにちは': 'greet',
  'good morning': 'greet-morning', '早上好': 'greet-morning', '早安': 'greet-morning', 'おはよう': 'greet-morning', 'おはようございます': 'greet-morning',
  'good evening': 'greet-evening', '晚上好': 'greet-evening', 'こんばんは': 'greet-evening',
  'good night': 'moon-night', '晚安': 'moon-night', 'おやすみ': 'moon-night', 'おやすみなさい': 'moon-night',
  goodbye: 'bye', bye: 'bye', '再见': 'bye', '拜拜': 'bye', 'さようなら': 'bye',
  'thank you': 'thanks', thanks: 'thanks', '谢谢': 'thanks', '感谢': 'thanks', 'ありがとう': 'thanks', 'ありがとうございます': 'thanks',
  '没关系': 'happy',
  // Đồng âm tiếng Việt (đường ăn ≠ con đường; xe cộ = trans-car ≠ đường; nghỉ ngơi = act-rest)
  sugar: 'food-candy', '糖': 'food-candy', '砂糖': 'food-candy',
  road: 'transport', street: 'transport', '路': 'transport', '道': 'transport', '马路': 'trans-road',
  name: 'obj-nametag', '名字': 'obj-nametag', '名前': 'obj-nametag',
  phone: 'phone', telephone: 'phone', '电话': 'phone', '手机': 'phone', '電話': 'phone',
  rest: 'act-rest', '休息': 'act-rest', '休む': 'act-rest',
  home: 'home', house: 'home', '房子': 'home', 'うち': 'home',
  aunt: 'fam-aunt',
  // Mầm non giữ biểu tượng cụ thể (khớp Test 16)
  '几': 'question-how-many',
  '会': 'edu-understand',
  '能': 'polite-ok',
  // Lịch / Thời gian / Tuổi / Thứ tự (SVG lịch màu riêng — không dùng đồng hồ!)
  '年': 'cal-year', year: 'cal-year', years: 'cal-year',
  '今年': 'cal-this-year', 'this year': 'cal-this-year',
  '去年': 'cal-last-year', 'last year': 'cal-last-year',
  '明年': 'cal-next-year', 'next year': 'cal-next-year',
  '半年': 'cal-half-year',
  '全年': 'cal-whole-year',
  '月': 'cal-month', month: 'cal-month',
  '号': 'cal-day-num',
  '星期': 'cal-week', week: 'cal-week',
  '周末': 'cal-weekend', weekend: 'cal-weekend', '週末': 'cal-weekend',
  '星期天': 'cal-sunday', '星期日': 'cal-sun-formal', sunday: 'cal-sunday',
  '昨天': 'cal-yesterday', '昨日': 'cal-yesterday', yesterday: 'cal-yesterday',
  '今天': 'time-today', '今日': 'time-today', today: 'time-today',
  '明天': 'time-tomorrow', '明日': 'time-tomorrow', tomorrow: 'time-tomorrow',
  '天': 'cal-sun-day', day: 'cal-sun-day',
  '每天': 'cal-everyday', everyday: 'cal-everyday', 'every day': 'cal-everyday', '毎日': 'cal-everyday',
  '岁': 'age-years', '歳': 'age-years', age: 'age-years',
  '第二': 'ord-second',
  // Phương hướng & Khái niệm S1-S2 cụ thể
  '左边': 'dir-left', '左': 'dir-left', left: 'dir-left',
  '右边': 'dir-right', '右': 'dir-right', right: 'dir-right',
  '楼上': 'dir-up', '上边': 'dir-up', '上面': 'dir-up',
  '楼下': 'dir-down', '下边': 'dir-down', '下面': 'dir-down',
  '外边': 'dir-outside', '外面': 'dir-outside',
  '旁边': 'dir-next-to',
  '汉字': 'obj-hanzi',
  '公司': 'place-company',
  '菜单': 'food-menu', menu: 'food-menu',
  '忙': 'act-busy', busy: 'act-busy', '忙しい': 'act-busy',
  '起床': 'act-wake', 'wake up': 'act-wake', '起きる': 'act-wake',
  '复习': 'act-review',
  '喂': 'act-call',
  '睡觉': 'home-bed',
  '睡': 'act-rest',
  '请': 'speak-name',
  '找': 'see',
  '春天': 'season-spring',
  '瓶': 'obj-bottle',
  '星期一': 'cal-mon', monday: 'cal-mon', '月曜日': 'cal-mon',
  '星期二': 'cal-tue', tuesday: 'cal-tue', '火曜日': 'cal-tue',
  '星期三': 'cal-wed', wednesday: 'cal-wed', '水曜日': 'cal-wed',
  '星期四': 'cal-thu', thursday: 'cal-thu', '木曜日': 'cal-thu',
  '星期五': 'cal-fri', friday: 'cal-fri', '金曜日': 'cal-fri',
  '星期六': 'cal-sat', saturday: 'cal-sat', '土曜日': 'cal-sat',
  '本周': 'cal-this-week', '今週': 'cal-this-week',
  '上周': 'cal-last-week', '先週': 'cal-last-week',
  '下周': 'cal-next-week', '来週': 'cal-next-week',
  '上个月': 'cal-last-month', 'last month': 'cal-last-month', '先月': 'cal-last-month',
  '这个月': 'cal-this-month', 'this month': 'cal-this-month', '今月': 'cal-this-month',
  '下个月': 'cal-next-month', 'next month': 'cal-next-month', '来月': 'cal-next-month',
  '唱': 'act-sing', '歌う': 'act-sing', sing: 'act-sing',
  '歌': 'obj-song', song: 'obj-song',
  '歌手': 'prof-singer', singer: 'prof-singer',
  '送': 'act-deliver', deliver: 'act-deliver',
  change: 'obj-change', 'お釣り': 'obj-change',
  'そば': 'food-soba', soba: 'food-soba',
  'うどん': 'food-udon', udon: 'food-udon',
  '定食': 'food-teishoku',
  '丼': 'food-donburi',
  '節約': 'act-save-budget',
  bottle: 'obj-bottle',
  '不大': 'size-small',
  '円': 'obj-coin',
  '问题': 'obj-question-issue',
  '想': 'state-want',
  '想要': 'act-think-want',
  want: 'state-want',
  'ほしい': 'state-want',
  '需要': 'act-need',
  need: 'act-need',
  '车': 'trans-car', '汽车': 'trans-car', '小车': 'trans-car', car: 'trans-car', '車': 'trans-car', '自動車': 'trans-car',
  '车站': 'trans-station', station: 'trans-station', '駅': 'trans-station', '火车站': 'trans-station',
  '点': 'time-hour-clock', "o'clock": 'time-hour-clock',
  '小时': 'time-duration-hour', hour: 'time-duration-hour', hours: 'time-duration-hour', '時間': 'time-duration-hour',
  '分钟': 'time-minute', '分': 'time-minute', minute: 'time-minute', minutes: 'time-minute',
  '秒': 'time-second', second: 'time-second', seconds: 'time-second',
  '现在': 'time-now', now: 'time-now', '今': 'time-now', 'これから': 'time-now',
  '早': 'time-early', early: 'time-early', '早い': 'time-early', '早起き': 'time-early', '提前': 'time-early',
  '晚': 'time-late', late: 'time-late', '遅い': 'time-late', '迟到': 'time-late', '推迟': 'time-late',
  '下午': 'time-afternoon', afternoon: 'time-afternoon', '午後': 'time-afternoon',
  tonight: 'time-tonight', '今夜': 'time-tonight',
  midnight: 'time-midnight',
  '夕方': 'time-dusk', dusk: 'time-dusk',
  '时钟': 'time-clock', clock: 'time-clock', '時計': 'time-clock',
  '问': 'question', '请问': 'social-excuse-ask', ask: 'act-ask',
  '帮': 'act-help', '帮助': 'act-help', help: 'act-help',
  '给': 'act-give',
  '书': 'book', '字': 'obj-word', word: 'obj-word', sentence: 'obj-sentence',
  '语文': 'lang-general', '越南语': 'lang-general', language: 'lang-general',
  '英语': 'lang-en', english: 'lang-en', '英語': 'lang-en',
  '汉语': 'lang-zh', '中文': 'lang-zh', '中国語': 'lang-zh',
  '日本語': 'lang-ja',
  '越南': 'place-globe', '国': 'place-country', '中国': 'place-country', '日本': 'place-country', '外国': 'place-country',
  '写': 'edu-write', '听写': 'edu-write', write: 'edu-write',
  '学': 'edu-study', '学习': 'edu-study', study: 'edu-study', '勉強する': 'edu-study',
  '读': 'edu-read', '读书': 'edu-read', read: 'edu-read', '読む': 'edu-read',
  '学生': 'edu-student', '小学生': 'edu-primary-school', '中学生': 'edu-student',
  '大学生': 'edu-university', '大学': 'edu-university',
  '小学': 'edu-primary-school', '中学': 'edu-middle-school', '高中': 'edu-middle-school', '高校': 'edu-middle-school',
  '下课': 'act-exit', '课': 'edu-classroom', '上课': 'edu-classroom', '上学': 'edu-school',
  '懂': 'edu-understand', understand: 'edu-understand', '教': 'edu-teach',
  '好': 'thumbs-up', fine: 'thumbs-up',
  '好吃': 'food', '好喝': 'drink-glass',
  host: 'home-at', vegetarian: 'food-salad', spell: 'edu-letter', everyone: 'group',
  bow: 'polite-ok', 'お辞儀': 'polite-ok',
  '这里': 'obj-map', 'どこ': 'obj-map', '何': 'question', 'だれ': 'question', 'いつ': 'time-clock',
  nice: 'emo-kind', kind: 'emo-kind', friendly: 'emo-friendly',
  wonderful: 'emo-wonderful', great: 'emo-great',
  '坐': 'sit-invite', '请坐': 'act-invite-sit',
  '去': 'move-go', '走': 'act-walk', '散步': 'act-walk', '走路': 'act-walk', '走过': 'act-walk', '歩く': 'act-walk',
  '跑步': 'act-run', run: 'act-run', '走る': 'act-run', jog: 'act-run',
  swim: 'act-swim', '游泳': 'act-swim', '水泳': 'act-swim', '泳げる': 'act-swim',
  '跳': 'act-dance', '跳舞': 'act-dance',
  '出': 'act-exit', '出来': 'act-exit', '出去': 'act-go-out', '出口': 'act-exit', '出る': 'act-exit',
  '进': 'act-enter', '进去': 'act-enter', '进来': 'act-enter-here', '入口': 'act-enter', '入る': 'act-enter',
  '上车': 'act-board-up', '下车': 'act-alight-down', '开': 'trans-drive', '开车': 'trans-drive', '打开': 'act-board-up', '关上': 'act-switch-off',
  '来': 'act-come', '来到': 'act-come', '来る': 'act-come',
  '回': 'act-return', '回去': 'act-return', '回国': 'act-return', '出国': 'act-go-abroad',
  '买': 'shop-buy', buy: 'shop-buy', '買う': 'shop-buy',
  '便宜': 'shop-cheap', cheap: 'shop-cheap', '安い': 'shop-cheap',
  price: 'shop-price', '値段': 'shop-price', '運賃': 'shop-price',
  '超市': 'place-supermarket', supermarket: 'place-supermarket', 'スーパー': 'place-supermarket',
  '书店': 'place-bookstore', '本屋': 'place-bookstore',
  mall: 'place-mall', 'デパート': 'place-mall', '食堂': 'place-canteen',
  '累': 'emo-tired', '疲れる': 'emo-tired',
  '头疼': 'emo-headache', headache: 'emo-headache', '頭が痛い': 'emo-headache',
  '发烧': 'emo-fever', fever: 'emo-fever', '熱': 'emo-fever',
  '怕': 'emo-fear', '害怕': 'emo-fear', '急': 'emo-hurry', '着急': 'emo-hurry', '生气': 'emo-angry',
  classmate: 'person-classmate', partner: 'person-partner',
  parents: 'person-parents', '夫妻': 'person-parents', '夫婦': 'person-parents', '親子': 'person-parent-child',
  husband: 'fam-husband', uncle: 'fam-uncle', cousin: 'person-cousin', '叔叔': 'person-cousin',
  '子ども': 'person-child', '小朋友': 'person', '大人': 'person-adult', '外国人': 'person-foreigner',
  '看護師': 'prof-nurse', journalist: 'prof-journalist', designer: 'prof-artist',
  '长': 'size-long', '大声': 'size-long', '高': 'size-big',
  '新': 'state-new', '新しい': 'state-new', '古い': 'state-old',
  '北': 'dir-north', north: 'dir-north', '北边': 'dir-north',
  '南': 'dir-south', south: 'dir-south', '南边': 'dir-south',
  '东': 'dir-east', east: 'dir-east', '东边': 'dir-east',
  '西': 'dir-west', west: 'dir-west', '西边': 'dir-west',
  '西南': 'compass-dir', '东北': 'dir-northeast', '前边': 'dir-front', '后边': 'dir-back',
  '房间': 'home-room', '部屋': 'home-room', '在家': 'home-at', '大门': 'home-gate', '地上': 'nat-ground',
  '药店': 'place-pharmacy', '药水': 'med-syrup', '药片': 'med-tablet', tablet: 'med-tablet',
  '加油': 'emo-cheer', '拍照': 'act-take-photo', '词典': 'obj-lexicon',
  '零售': 'shop-retail', '批发': 'shop-wholesale', '单价': 'shop-unit-price', '总价': 'shop-total', '定金': 'shop-deposit', '尾款': 'shop-balance',
  '退票': 'trans-ticket-refund', '改签': 'trans-ticket-change', '症状': 'med-symptom', '诊断': 'med-diagnostic', diagnostic: 'med-diagnostic',
  '兼职': 'act-part-time', '生意': 'act-business', '赚钱': 'obj-money',
  cough: 'emo-cough', prescription: 'med-prescription', sore: 'emo-pain',
  drizzle: 'nat-drizzle', downpour: 'nat-downpour', '小雨': 'nat-drizzle', '大雨': 'nat-downpour',
  comedy: 'media-comedy', documentary: 'media-documentary', subtitle: 'media-subtitle', pagoda: 'place-pagoda',
  'check in': 'travel-checkin', 'check out': 'travel-checkout', itinerary: 'travel-itinerary', cruise: 'travel-cruise', unpack: 'travel-unpack',
  international: 'place-globe', schedule: 'act-plan', project: 'obj-blueprint', startup: 'place-startup', blueprint: 'obj-blueprint', pedagogy: 'act-teach',
  '宿題': 'obj-homework', '温かい': 'nat-warm', '熱い': 'nat-hot',
  '通販': 'shop-online', '売り切れ': 'shop-sold-out', '嫌い': 'emo-dislike', '下手': 'emo-awkward',
  '演奏': 'act-perform-music', 'スーツケース': 'travel-suitcase', '自由席': 'act-seat-free', '指定席': 'act-invite-sit',
  '見つける': 'act-found', 'すごい': 'emo-great',
  '持って行く': 'act-take-carry', '持って来る': 'act-bring-carry', '納得': 'emo-agree-nod', 'ツアー': 'travel-tour',
  '体': 'body-health', body: 'body-health', '身体': 'body-health', '健康': 'act-health-fit',
  '指': 'body-finger',
  '話せる': 'speak-name', '読める': 'edu-read', '書ける': 'edu-write', '買える': 'shop-buy', '行ける': 'move-go', '食べられる': 'food',
  '暗記': 'edu-memory', '在宅勤務': 'act-work-home', '報告': 'act-work', '進捗': 'obj-blueprint', '企画': 'act-plan',
  '弊社': 'person-partner', '貴社': 'biz-company-written', '御社': 'biz-company-spoken', '振り返る': 'act-repeat', '視野': 'see', '夢中': 'love', '自己分析': 'self',
  // Tách nốt 100% cặp va chạm thực tế xuyên ZH / EN / JA
  '漂亮': 'emo-beautiful', '好看': 'emo-good-looking',
  '瘦': 'body-slim', '难过': 'sad-sick',
  nationality: 'id-nationality', country: 'place-globe',
  glad: 'happy', pleasure: 'social-pleasure',
  fare: 'shop-fare', pass: 'trans-ticket',
  weather: 'weather', forecast: 'nat-forecast',
  literacy: 'edu-literacy', policy: 'gov-policy',
  '朝': 'sun-morning', '午前': 'time-am',
  '特急': 'trans-express-limited', '快速': 'trans-rapid-train',
  '高速道路': 'trans-highway', '横断歩道': 'trans-crosswalk',
  // Tách nốt va chạm icon sau khi xếp bậc lũy tiến 1->2->3 (v20)
  pain: 'emo-pain', '痛い': 'emo-pain', '眠い': 'emo-tired',
  'key card': 'obj-card', reservation: 'act-plan',
  discount: 'shop-price', terminal: 'trans-station',
  answer: 'obj-question-issue', utensil: 'food-menu',
  sunscreen: 'weather', wellness: 'act-health-fit',
  '健康診断': 'med-diagnostic', '通勤': 'act-work', '通学': 'edu-study',
  '節電': 'act-switch-off', '男': 'fam-husband', '歓迎': 'happy',
};

const SPECIFIC_VISUAL_RULES: ConceptRule[] = [...EXACT_PRIORITY_RULES, ...BESPOKE_CONCEPT_RULES];

function ruleToVisualCue(rule: ConceptRule): VisualCue {
  return {
    id: rule.id,
    labelVi: rule.labelVi,
    bg: rule.bg,
    color: rule.color,
    svg: rule.svg,
  };
}

function matchRuleList(rules: ConceptRule[], probe: string): VisualCue | null {
  for (const rule of rules) {
    if (rule.matchVi.test(probe) && (!rule.excludeVi || !rule.excludeVi.test(probe))) {
      return ruleToVisualCue(rule);
    }
  }
  return null;
}

/**
 * Hư từ / lượng từ / trợ từ / giới từ / liên từ / phó từ / đại từ thuần ngữ pháp
 * luôn giữ `'word-card'` trong `getVisualCueForMeaning` để UI render badge phân loại từ (POS) SVG sắc nét,
 * KHÔNG BAO GIỜ gán nhầm hình người đi bộ / mặt trời / đồ vật lên hư từ (như 吧 / 该 / 向).
 */
const ABSTRACT_NO_EMOJI_TARGETS = new Set([
  '时候', '时间', '時間',
  '第', '个', '些', '一些', '有些', '有一些', '一共', '一半', '有点儿', '一下儿', '一点儿',
  'time',
  // Hư từ / trợ từ / trợ động từ / giới từ / liên từ ZH bị gán nhầm trên live (chỉ dùng cho 7-11 trở lên, không ảnh hưởng bộ 4-6)
  '吧', '呢', '啊', '的', '了', '着', '过', '得', '地', '把', '被', '该', '应该', '向',
  '从', '跟', '比', '为', '往', '离', '让', '对', '对于', '关于', '通过', '根据', '看来',
  '和', '与', '但', '但是', '可是', '不过', '虽然', '因为', '所以', '如果', '或者', '而且', '不但', '不仅', '的话', '一边',
  '也', '都', '还', '还是', '就', '才', '只', '又', '再', '已经', '正在', '经常', '常常', '一直', '最', '更', '一定', '必须', '可能', '可以',
  '怎么', '怎么样', '什么样', '为什么', '谁', '哪里', '哪儿', '这里', '这儿', '那里', '那儿', '这边', '那边', '这个', '那个', '那些', '这些', '这', '那',
  '自己', '别人', '别的', '每', '等', '一样', '以下', '以上', '直到', '事实上', '没什么', '没事儿', '从小', '长大', '半天', '晚点',
  // Hư từ / từ trừu tượng EN & JA
  'and', 'but', 'or', 'because', 'although', 'if', 'whether', 'while', 'so', 'yet',
  'to', 'from', 'with', 'for', 'about', 'toward', 'into', 'onto', 'upon', 'around',
  'should', 'must', 'can', 'could', 'would', 'may', 'might', 'shall',
  'someone', 'anyone', 'nobody', 'everyone', 'nothing', 'everything',
  'however', 'moreover', 'therefore', 'otherwise', 'instead',
  'decarbonize', 'focus', 'multitask', 'overwhelmed', 'excursion', 'transit', 'delay', 'multilateral', 'dignitary',
  'figure out', 'turn out', 'come up with', 'end up', 'look up to', 'pick up', 'aspiration', 'endeavour', 'embark', 'broaden', 'soar',
  'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'か', 'ね', 'よ', 'から', 'まで', 'より',
  'だれ', '何', 'どこ', 'いつ', 'どう', 'なぜ', 'あまり', '全然', 'そして', 'しかし', 'でも', 'だから', 'もし',
  '恐れ入ります', 'さきほど', 'ご指摘', 'ご足労', '要約', '読解力', '語感',
  // Từ trừu tượng/nâng cao EN & JA (chặng 2–4): hiển thị huy hiệu từ loại SVG thay vì icon gần đúng gây trùng
  'strategic', 'spearhead', 'transformative', 'horizon-broadening', 'anthropology', 'demographic',
  'scholarly', 'expedite', 'garnish',
  '伝統的', '魅力的', '存じる', 'ご不明点', 'ご無沙汰しております', '即戦力', '達成感',
  'お目にかかる', '健康維持', '独学', '知り合い', '職業', '味見', '食前', '腕',
]);

const visualCueMemo = new Map<string, VisualCue>();
const MAX_VISUAL_CUE_MEMO = 2000;

function computeVisualCueForMeaning(meaningVi: string, targetText: string): VisualCue {
  const normTarget = String(targetText ?? '').trim().toLowerCase().replace(/[.!?。！？]+$/g, '');
  if (normTarget) {
    if (ABSTRACT_NO_EMOJI_TARGETS.has(normTarget)) {
      return NEUTRAL_WORD_CUE;
    }
    const exactId = EXACT_TARGET_TO_CUE_ID[normTarget];
    if (exactId) {
      const rule = VISUAL_RULE_BY_ID.get(exactId);
      if (rule) return ruleToVisualCue(rule);
    }
  }
  const cleanVi = String(meaningVi ?? '').trim();
  if (cleanVi) {
    if (/^(thời gian|lúc, thời gian, khi|lúc|khi)(\s*\([^)]*\))?$/i.test(cleanVi)) {
      return NEUTRAL_WORD_CUE;
    }
    // Ưu tiên khớp trên phần nghĩa cốt lõi (bỏ chú thích trong ngoặc đơn để tránh "(của người khác)", "(đồ ăn/đồ uống)", "(đến nơi nào đó)" gây gán nhầm icon!)
    const coreVi = cleanVi.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    const matchTarget = /trợ từ nghi vấn/i.test(cleanVi) ? cleanVi : (coreVi || cleanVi);
    const primarySense = matchTarget.split(/[,/;]/)[0]?.trim() ?? '';
    // Pass 1: Khớp các luật đặc thù (Exact + 224+ SVG riêng) trên nghĩa chính trước, rồi toàn nghĩa — không để nhóm chung (family/speak) cướp match của fam-aunt!
    if (primarySense && primarySense !== matchTarget) {
      const specPrimary = matchRuleList(SPECIFIC_VISUAL_RULES, primarySense);
      if (specPrimary) return specPrimary;
    }
    const specFull = matchRuleList(SPECIFIC_VISUAL_RULES, matchTarget);
    if (specFull) return specFull;
    // Pass 2: Nhóm khái niệm chung (ưu tiên nghĩa chính trước dấu phẩy/gạch chéo)
    if (primarySense && primarySense !== matchTarget) {
      const genPrimary = matchRuleList(GENERAL_FALLBACK_RULES, primarySense);
      if (genPrimary) return genPrimary;
    }
    const genFull = matchRuleList(GENERAL_FALLBACK_RULES, matchTarget);
    if (genFull) return genFull;
  }
  return NEUTRAL_WORD_CUE;
}

export function getVisualCueForMeaning(meaningVi: string, targetText = ''): VisualCue {
  const key = `${meaningVi}\u0000${targetText}`;
  const hit = visualCueMemo.get(key);
  if (hit) return hit;
  const res = computeVisualCueForMeaning(meaningVi, targetText);
  if (visualCueMemo.size >= MAX_VISUAL_CUE_MEMO) {
    visualCueMemo.clear();
  }
  visualCueMemo.set(key, res);
  return res;
}

function renderVisualSvgPayload(cue: VisualCue): { innerSvg: string; packAttr: string; loadedAttr: string; cls: string } {
  const cached = getCachedFluentSvg(cue.id);
  if (cached) {
    return { innerSvg: cached, packAttr: '', loadedAttr: '1', cls: ' is-fluent-color' };
  }
  const pack = getFluentPackForCue(cue.id);
  if (pack) {
    void ensureFluentPackLoaded(pack);
    return { innerSvg: cue.svg, packAttr: ` data-fluent-pack="${pack}"`, loadedAttr: '0', cls: '' };
  }
  return { innerSvg: cue.svg, packAttr: '', loadedAttr: '1', cls: '' };
}

export function renderVisualCueTileHtml(meaningVi: string, targetText = '', sizePx = 58): string {
  const cue = getVisualCueForMeaning(meaningVi, targetText);
  const { innerSvg, packAttr, loadedAttr, cls } = renderVisualSvgPayload(cue);
  const padPx = Math.max(4, Math.round(sizePx * 0.1));
  // GỐC 3: Không gắn `title` chứa nghĩa tiếng Việt lên thẻ hình minh hoạ (tránh rê chuột lộ đáp án ở Nghe mù)
  return `<span class="kids-visual-icon${cls}" data-visual-cue="${escapeHtml(cue.id)}"${packAttr} data-fluent-loaded="${loadedAttr}" aria-hidden="true" style="width:${sizePx}px;height:${sizePx}px;padding:${padPx}px;box-sizing:border-box;border-radius:16px;background:${cue.bg};color:${cue.color};border:2px solid ${cue.color}44;display:inline-flex;align-items:center;justify-content:center;flex:none;">${innerSvg}</span>`;
}

interface PosBadgeMeta {
  id: string;
  line1: string;
  line2?: string;
  label: string;
  bg: string;
  color: string;
}

const POS_THEME_BY_CAT = {
  measure: { bg: '#ECFDF5', color: '#047857' },
  ordinal: { bg: '#F0FDF4', color: '#15803D' },
  conj: { bg: '#EEF2FF', color: '#4338CA' },
  part: { bg: '#F0FDFA', color: '#0F766E' },
  modal: { bg: '#FDF2F8', color: '#BE185D' },
  prep: { bg: '#EFF6FF', color: '#1D4ED8' },
  pron: { bg: '#F5F3FF', color: '#6D28D9' },
  adv: { bg: '#FFFBEB', color: '#B45309' },
  adj: { bg: '#FFF7ED', color: '#C2410C' },
  verb: { bg: '#ECFEFF', color: '#0369A1' },
  noun: { bg: '#F1F5F9', color: '#334155' },
  interj: { bg: '#FEF2F2', color: '#B91C1C' },
} as const;

function resolveGrammarPosMeta(meaningVi: string, targetText: string, partOfSpeech = ''): PosBadgeMeta {
  const m = String(meaningVi ?? '').toLowerCase();
  const t = String(targetText ?? '').trim().toLowerCase().replace(/[.!?。！？]+$/g, '');
  const pos = String(partOfSpeech ?? '').trim().toLowerCase();

  // 1. Neo cứng đích xác cho hư từ / trợ động từ / danh từ thời gian dễ bị gán nhầm
  if (/^(时间|时候|時間|time|sự việc|chuyện|sự)$/.test(t) || /^(thời gian|lúc, thời gian, khi|việc, sự việc, chuyện)$/.test(m.trim())) {
    return { id: 'pos-noun', line1: 'DANH', line2: 'TỪ', label: 'Danh từ', ...POS_THEME_BY_CAT.noun };
  }
  if (/^(个|件|本|张|位|条|辆|次|遍|块|元|只|张|门|家|间|棵|朵|支|把|双)$/.test(t) || /lượng từ|cuốn|quyển|chiếc|kiện|tấm|tờ|lượt|vị \(lượng từ\)/.test(m)) {
    return { id: 'pos-measure', line1: 'L.TỪ', label: 'Lượng từ', ...POS_THEME_BY_CAT.measure };
  }
  if (/^第/.test(t) || /thứ tự|thứ \(chỉ số/.test(m)) {
    return { id: 'pos-ordinal', line1: 'SỐ', line2: 'THỨ', label: 'Số thứ tự', ...POS_THEME_BY_CAT.ordinal };
  }
  if (/^(该|应该|能|会|可以|可能|必须|should|must|can|could|would|may|might|shall)$/.test(t) || /trợ động từ|đến lúc phải|đáng lẽ nên|bắt buộc, phải/.test(m)) {
    return { id: 'pos-modal', line1: 'TRỢ', line2: 'Đ.TỪ', label: 'Trợ động từ', ...POS_THEME_BY_CAT.modal };
  }
  if (/^(的|了|着|过|得|地|吗|呢|吧|啊|呀|嘛|的话|は|が|を|も|か|ね|よ)$/.test(t) || /trợ từ/.test(m)) {
    return { id: 'pos-part', line1: 'TRỢ', line2: 'TỪ', label: 'Trợ từ', ...POS_THEME_BY_CAT.part };
  }
  if (
    /^(在|从|跟|比|为|离|向|往|把|被|对|对于|关于|通过|根据|to|from|with|at|in|on|for|about|toward|into|onto|upon|around|until|から|まで|より|に|で|へ|と)$/.test(t) ||
    /giới từ|hướng về|về phía|đối với|căn cứ vào|thông qua|so với/.test(m)
  ) {
    return { id: 'pos-prep', line1: 'GIỚI', line2: 'TỪ', label: 'Giới từ', ...POS_THEME_BY_CAT.prep };
  }
  if (
    /^(和|与|但是|因为|所以|虽然|如果|或者|而且|可是|但|不过|不但|不仅|and|but|or|because|if|although|however|moreover|therefore|otherwise|while|whether|so|yet|そして|しかし|でも|だから|もし)$/.test(t) ||
    /liên từ|mặc dù|tuy nhiên|bởi vì|cho nên|vì vậy|hơn nữa|không chỉ|không những|hay là/.test(m)
  ) {
    return { id: 'pos-conj', line1: 'LIÊN', line2: 'TỪ', label: 'Liên từ', ...POS_THEME_BY_CAT.conj };
  }
  if (
    /^(这|那|这里|这儿|那里|那儿|这边|那边|这个|那个|这些|那些|它|它们|几|谁|哪|哪里|哪儿|怎么|怎么样|什么样|为什么|自己|别人|别的|每|this|that|these|those|it|they|someone|anyone|nobody|everyone|nothing|everything|だれ|何|どこ|いつ|どう|なぜ)$/.test(t) ||
    /đại từ|những cái này|những cái đó|ai đó|không ai|bất kỳ ai|tự mình|người khác/.test(m)
  ) {
    return { id: 'pos-pron', line1: 'ĐẠI', line2: 'TỪ', label: 'Đại từ', ...POS_THEME_BY_CAT.pron };
  }

  // 2. Nếu có trường pos/partOfSpeech chuẩn trong dữ liệu từ vựng (ZH tiếng Việt hoặc EN mã ngắn n/v/adj/adv...)
  if (pos) {
    if (pos.includes('lượng từ') || pos === 'measure') return { id: 'pos-measure', line1: 'L.TỪ', label: 'Lượng từ', ...POS_THEME_BY_CAT.measure };
    if (pos.includes('trợ động') || pos === 'modal') return { id: 'pos-modal', line1: 'TRỢ', line2: 'Đ.TỪ', label: 'Trợ động từ', ...POS_THEME_BY_CAT.modal };
    if (pos.includes('trợ từ') || pos === 'part' || pos === 'particle') return { id: 'pos-part', line1: 'TRỢ', line2: 'TỪ', label: 'Trợ từ', ...POS_THEME_BY_CAT.part };
    if (pos.includes('giới từ') || pos === 'prep' || pos === 'preposition') return { id: 'pos-prep', line1: 'GIỚI', line2: 'TỪ', label: 'Giới từ', ...POS_THEME_BY_CAT.prep };
    if (pos.includes('liên từ') || pos === 'conj' || pos === 'conjunction') return { id: 'pos-conj', line1: 'LIÊN', line2: 'TỪ', label: 'Liên từ', ...POS_THEME_BY_CAT.conj };
    if (pos.includes('đại từ') || pos === 'pron' || pos === 'pronoun') return { id: 'pos-pron', line1: 'ĐẠI', line2: 'TỪ', label: 'Đại từ', ...POS_THEME_BY_CAT.pron };
    if (pos.includes('phó từ') || pos === 'adv' || pos === 'adverb') return { id: 'pos-adv', line1: 'PHÓ', line2: 'TỪ', label: 'Phó từ', ...POS_THEME_BY_CAT.adv };
    if (pos.includes('tính từ') || pos === 'adj' || pos === 'adjective') return { id: 'pos-adj', line1: 'TÍNH', line2: 'TỪ', label: 'Tính từ', ...POS_THEME_BY_CAT.adj };
    if (pos.includes('động từ') || pos === 'v' || pos === 'verb') return { id: 'pos-verb', line1: 'ĐỘNG', line2: 'TỪ', label: 'Động từ', ...POS_THEME_BY_CAT.verb };
    if (pos.includes('danh từ') || pos === 'n' || pos === 'noun') return { id: 'pos-noun', line1: 'DANH', line2: 'TỪ', label: 'Danh từ', ...POS_THEME_BY_CAT.noun };
    if (pos.includes('số từ') || pos === 'num' || pos === 'number') return { id: 'pos-ordinal', line1: 'SỐ', line2: 'TỪ', label: 'Số từ', ...POS_THEME_BY_CAT.ordinal };
    if (pos.includes('thán từ') || pos === 'interj' || pos === 'interjection') return { id: 'pos-interj', line1: 'THÁN', line2: 'TỪ', label: 'Thán từ', ...POS_THEME_BY_CAT.interj };
    if (pos.includes('cụm từ') || pos === 'idiom' || pos === 'phr' || pos === 'phrase') return { id: 'pos-phrase', line1: 'CỤM', line2: 'TỪ', label: 'Cụm từ', ...POS_THEME_BY_CAT.noun };
  }

  // 3. Phân loại theo từ vựng tiếng Anh/Nhật và nghĩa tiếng Việt (tránh tuyệt đối nhầm "thời gian" thành Phó từ!)
  if (
    /^(already|always|often|usually|sometimes|never|ever|soon|still|also|too|very|really|almost|quite|instead|already|正在|已经|经常|常常|一直|最|更|又|再|还|也|都|就|才|只|一边|一定|一共|有点儿|一下儿|一点儿|あまり|全然)$/.test(t) ||
    /thỉnh thoảng|thường xuyên|vừa nãy|hình như|tổng cộng|một nửa|một chút|một lát|hơi|cũng|vẫn|đều|luôn|ngay|luôn luôn|nữa|thêm|vốn dĩ|thực ra/.test(m)
  ) {
    return { id: 'pos-adv', line1: 'PHÓ', line2: 'TỪ', label: 'Phó từ', ...POS_THEME_BY_CAT.adv };
  }
  if (
    /^(cherish|gather|appreciate|celebrate|organize|prepare|improve|practice|discuss|remember|forget|decide|explain|pronounce|encourage|persuade|overcome|succeed|contribute|broaden|soar|endeavour|embark|figure out|turn out|come up with|end up|look up to|pick up|focus|multitask|delay|认识|打算|决定|希望|觉得|以为|知道|明白|相信|变成|成为|发生|变化|表示|介绍|鼓励|影响|解决|提高|坚持|总结)$/.test(t) ||
    /(?:^|[\s,])(?:trân trọng|tụ họp|quây quần|tổ chức|chuẩn bị|thảo luận|cải thiện|quyết định|giải thích|phát âm|nhận ra|quen biết|hy vọng|dự định|tìm ra|hóa ra|nghĩ ra|ngưỡng mộ|tổng kết|nướng|cắt|thái|chế biến|nêm|luộc|chiên|xào)(?=$|[\s,/])/.test(m)
  ) {
    return { id: 'pos-verb', line1: 'ĐỘNG', line2: 'TỪ', label: 'Động từ', ...POS_THEME_BY_CAT.verb };
  }
  if (
    /^(native|bilingual|overwhelmed|multilateral|scholarly|memorable|fluent|polite|quiet|same|different|similar|special|important|common|clear|easy|difficult|hard|simple|possible|impossible|safe|dangerous|strange|familiar|一样|相同|不同|特别|普通|简单|清楚|认真|重要|容易|困难|亲しい|丁寧|自然)$/.test(t) ||
    /(?:^|[\s,])(?:bản xứ|song ngữ|quá tải|đa phương|giống nhau|khác nhau|đặc biệt|quan trọng|đơn giản|rõ ràng|thân thiết|lịch sự|đói bụng|no bụng)(?=$|[\s,/])/.test(m)
  ) {
    return { id: 'pos-adj', line1: 'TÍNH', line2: 'TỪ', label: 'Tính từ', ...POS_THEME_BY_CAT.adj };
  }
  if (
    /^(furniture|leisure|tradition|hobby|culture|festival|custom|memory|effort|habit|meaning|accent|hometown|capital|village|neighbor|guest|nickname|excursion|transit|dignitary|aspiration|language|way|reason|result|effect|experience|chance|opportunity|purpose|rule|habit|skill|method|opinion|advice|situation|problem|matter|affair|香|香り|言葉|意味|連絡先|表情|語感|要約|読解力|見た目)$/.test(t) ||
    /(?:^|[\s,])(?:đồ nội thất|nội thất|thời gian rảnh|giải trí|truyền thống|phong tục|văn hóa|kỷ niệm|thói quen|ý nghĩa|giọng điệu|quê hương|thủ đô|ngôi làng|hàng xóm|khách mời|biệt danh|mùi hương|cách gọi|thông tin liên hệ|nét mặt|lần sau|lần trước)(?=$|[\s,/])/.test(m)
  ) {
    return { id: 'pos-noun', line1: 'DANH', line2: 'TỪ', label: 'Danh từ', ...POS_THEME_BY_CAT.noun };
  }
  // 4. Suy luận hình thái từ tiếng Nhật khi kho JA không gắn sẵn trường pos
  const rawJa = String(targetText ?? '').trim().replace(/[。！？.!?]+$/g, '');
  if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(rawJa)) {
    if ((rawJa.endsWith('する') && rawJa.length >= 3) || /^.*[\u4E00-\u9FFF][\u3040-\u309F]*[うくぐすつぬぶむる]$/.test(rawJa)) {
      return { id: 'pos-verb', line1: 'ĐỘNG', line2: 'TỪ', label: 'Động từ', ...POS_THEME_BY_CAT.verb };
    }
    if (
      /[\u4E00-\u9FFF\u3040-\u309F]い$/.test(rawJa) &&
      rawJa.length >= 2 &&
      !/(?:合い|払い|祝い|笑い|思い|使い|願い|違い|手伝い|見舞い|住まい|試合|場合|間違い)$/.test(rawJa)
    ) {
      return { id: 'pos-adj', line1: 'TÍNH', line2: 'TỪ', label: 'Tính từ', ...POS_THEME_BY_CAT.adj };
    }
    if (/^[\u30A1-\u30FA\u30FC・]+$/.test(rawJa) || /^[\u4E00-\u9FFF々]{2,}$/.test(rawJa)) {
      return { id: 'pos-noun', line1: 'DANH', line2: 'TỪ', label: 'Danh từ', ...POS_THEME_BY_CAT.noun };
    }
  }
  return { id: 'pos-concept', line1: 'TỪ', line2: 'VỰNG', label: 'Từ vựng', ...POS_THEME_BY_CAT.noun };
}

function renderPosBadgeSvg(pos: PosBadgeMeta): string {
  const fz1 = pos.line1.length >= 5 ? 9.2 : pos.line1.length === 4 ? 10 : 11;
  if (!pos.line2) {
    return `<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false"><rect x="3" y="3" width="42" height="42" rx="11" fill="${pos.bg}" stroke="${pos.color}" stroke-opacity="0.32" stroke-width="2"/><text x="24" y="28" text-anchor="middle" font-size="${fz1}" font-weight="900" fill="${pos.color}" font-family="system-ui,-apple-system,sans-serif" letter-spacing="0.02em">${escapeHtml(pos.line1)}</text></svg>`;
  }
  const fz2 = pos.line2.length >= 4 ? 8.8 : 9.8;
  return `<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false"><rect x="3" y="3" width="42" height="42" rx="11" fill="${pos.bg}" stroke="${pos.color}" stroke-opacity="0.32" stroke-width="2"/><text x="24" y="21.5" text-anchor="middle" font-size="${fz1}" font-weight="900" fill="${pos.color}" font-family="system-ui,-apple-system,sans-serif" letter-spacing="0.02em">${escapeHtml(pos.line1)}</text><text x="24" y="34" text-anchor="middle" font-size="${fz2}" font-weight="900" fill="${pos.color}" font-family="system-ui,-apple-system,sans-serif" letter-spacing="0.02em">${escapeHtml(pos.line2)}</text></svg>`;
}

/** Hiển thị minh họa khái niệm cho thẻ từ mới 7–11/12+/người lớn (hình màu / SVG lịch / hoặc badge phân loại từ SVG co giãn không cắt chữ!). */
export function renderConceptVisualBadgeHtml(
  meaningVi: string,
  targetText = '',
  sizePx = 40,
  partOfSpeech = '',
): string {
  const cue = getVisualCueForMeaning(meaningVi, targetText);
  if (cue.id === 'word-card') {
    const pos = resolveGrammarPosMeta(meaningVi, targetText, partOfSpeech);
    return `<span class="kids-visual-icon is-pos-badge" data-visual-cue="${escapeHtml(pos.id)}" title="${escapeHtml(pos.label)}" aria-hidden="true" style="width:${sizePx}px;height:${sizePx}px;padding:1px;box-sizing:border-box;border-radius:12px;background:${pos.bg};color:${pos.color};display:inline-flex;align-items:center;justify-content:center;flex:none;overflow:visible;">${renderPosBadgeSvg(pos)}</span>`;
  }
  const { innerSvg, packAttr, loadedAttr, cls } = renderVisualSvgPayload(cue);
  const padPx = Math.max(3, Math.round(sizePx * 0.1));
  return `<span class="kids-visual-icon${cls}" data-visual-cue="${escapeHtml(cue.id)}"${packAttr} data-fluent-loaded="${loadedAttr}" aria-hidden="true" style="width:${sizePx}px;height:${sizePx}px;padding:${padPx}px;box-sizing:border-box;border-radius:12px;background:${cue.bg};color:${cue.color};border:1.5px solid ${cue.color}44;display:inline-flex;align-items:center;justify-content:center;flex:none;">${innerSvg}</span>`;
}

/**
 * Kiểm tra bộ phương án có ánh xạ sang các hình khái niệm đặc thù, KHÔNG trùng icon giữa 2 nghĩa khác nhau.
 * Dùng cho thẻ đáp án 7–11 tuổi để không bao giờ gán chung 1 hình cho 2 nghĩa khác nhau trong cùng một câu hỏi.
 */
export function areOptionVisualsDistinct(items: Array<{ meaningVi: string; target?: string }>): boolean {
  if (items.length < 2) return false;
  const seenIds = new Set<string>();
  for (const item of items) {
    const cue = getVisualCueForMeaning(item.meaningVi, item.target ?? '');
    if (!cue || cue.id === 'word-card') return false;
    if (seenIds.has(cue.id)) return false;
    seenIds.add(cue.id);
  }
  return true;
}

let lastSpokenViPrompt = '';
let lastSpokenViAudioPath: string | null = null;
let lastSpokenViMode: 'mp3' | 'vi-tts' | 'blocked-non-vi' | 'none' = 'none';
let viPromptSpeakCount = 0;

export function getLastSpokenViPrompt(): string {
  return lastSpokenViPrompt;
}

export function getLastSpokenViAudioPath(): string | null {
  return lastSpokenViAudioPath;
}

export function getLastSpokenViMode(): 'mp3' | 'vi-tts' | 'blocked-non-vi' | 'none' {
  return lastSpokenViMode;
}

export function getViPromptSpeakCount(): number {
  return viPromptSpeakCount;
}

export function resetViPromptSpeakStatsForTests(): void {
  lastSpokenViPrompt = '';
  lastSpokenViAudioPath = null;
  lastSpokenViMode = 'none';
  viPromptSpeakCount = 0;
}

/**
 * Chuẩn hoá chuỗi văn bản trước khi phát tiếng Việt giao diện:
 * - Gỡ sạch chữ Hán (CJK), Kana Nhật, IPA `/.../`, ngoặc chứa phiên âm Pinyin/Romaji,
 *   emoji và ký tự kỹ thuật (`→`, `=`, `—`, `·`, `•`, `_`, `|`, `<>`, `[]`) để KHÔNG BAO GIỜ bị đọc kì cục.
 */
export function sanitizeVietnameseSpeechText(raw: string): string {
  if (!raw) return '';
  let out = raw;
  // Gỡ ngoặc chứa Pinyin/IPA/chữ ngoại ngữ nhưng giữ nguyên cụm chú thích tiếng Việt thuần
  out = out.replace(/\(([^)]*)\)/g, (full, inner: string) => {
    if (
      /[\u3400-\u9FFF\uF900-\uFAFF\u3040-\u30FF\/āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(inner) ||
      !/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(inner)
    ) {
      return ' ';
    }
    return full;
  });
  // Gỡ IPA /.../
  out = out.replace(/\/[^/\s][^/]*\//g, ' ');
  // Gỡ chữ Hán, Kana, Hangul
  out = out.replace(/[\u3400-\u9FFF\uF900-\uFAFF\u3040-\u30FF\uAC00-\uD7AF]+/g, ' ');
  // Gỡ emoji & biểu tượng kỹ thuật
  out = out.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ');
  out = out.replace(/[→←↔·•—–|=<>[\]{}~^_*`]+/g, ' ');
  // Dọn khoảng trắng và dấu câu thừa
  out = out.replace(/\s+([.,!?;:])/g, '$1').replace(/([.,!?;:])\1+/g, '$1').replace(/\s+/g, ' ').trim();
  return out;
}

function normalizeViLookupKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const VI_UI_AUDIO_BY_NORM_KEY: ReadonlyMap<string, string> = new Map(
  Object.entries(VI_UI_AUDIO_BY_TEXT).map(([text, rel]) => [normalizeViLookupKey(text), rel]),
);

const REST_LIMIT_AUDIO_BY_MIN: Readonly<Record<number, string>> = {
  5: 'audio/vi/vi-rest-5m.mp3',
  8: 'audio/vi/vi-rest-8m.mp3',
  10: 'audio/vi/vi-rest-10m.mp3',
  15: 'audio/vi/vi-rest-15m.mp3',
  20: 'audio/vi/vi-rest-20m.mp3',
  25: 'audio/vi/vi-rest-25m.mp3',
  30: 'audio/vi/vi-rest-30m.mp3',
};

/**
 * Ánh xạ văn bản giao diện tiếng Việt -> file MP3 chuẩn `vi-VN-HoaiMyNeural` đã kiểm Whisper (`public/audio/vi/`).
 */
export function resolveViUiAudioPath(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (VI_UI_AUDIO_BY_TEXT[trimmed]) return VI_UI_AUDIO_BY_TEXT[trimmed];

  const norm = normalizeViLookupKey(trimmed);
  const directNorm = VI_UI_AUDIO_BY_NORM_KEY.get(norm);
  if (directNorm) return directNorm;

  // Khớp thông báo nghỉ mắt theo số phút (kể cả biến thể "một chút nhé" hoặc phút tuỳ chỉnh phụ huynh đặt)
  const restMatch = trimmed.match(/học rất chăm chỉ suốt\s+(\d+)\s+phút/i);
  if (restMatch) {
    const mins = Number(restMatch[1]);
    return REST_LIMIT_AUDIO_BY_MIN[mins] ?? 'audio/vi/vi-rest-generic.mp3';
  }
  if (/cho mắt nghỉ ngơi/i.test(trimmed)) {
    return 'audio/vi/vi-rest-generic.mp3';
  }

  // Khớp an toàn nếu chuỗi phản hồi động có dính chữ ngoại ngữ sau lời khen/nhắc chuẩn
  if (/^giỏi lắm/i.test(trimmed)) return 'audio/vi/vi-fb-correct.mp3';
  if (/^thử chọn lại/i.test(trimmed)) return 'audio/vi/vi-hint-retry.mp3';
  if (/^thử nghe lại/i.test(trimmed)) return 'audio/vi/vi-fb-wrong.mp3';
  if (/^tuyệt vời.*ghép đúng/i.test(trimmed)) return 'audio/vi/vi-fb-match-complete.mp3';
  if (/^hoan hô.*hoàn thành bài học/i.test(trimmed)) return 'audio/vi/vi-praise-complete.mp3';
  if (/^hoan hô/i.test(trimmed)) return 'audio/vi/vi-praise-short.mp3';

  return null;
}

/**
 * Chỉ chọn giọng trình duyệt THỰC SỰ là tiếng Việt (`vi` / `vi-VN`).
 * Trả `null` nếu thiết bị không có giọng tiếng Việt — TUYỆT ĐỐI không rơi về giọng Anh/Trung/Nhật đọc méo chữ Việt!
 */
export function pickVietnameseBrowserVoice(): SpeechSynthesisVoice | null {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    const viVoices = voices.filter((v) => /^vi(?:-|_|$)/i.test((v.lang || '').trim()));
    if (viVoices.length === 0) return null;
    let best = viVoices[0];
    let bestScore = -1;
    for (const v of viVoices) {
      let score = /^vi[-_]vn$/i.test(v.lang) ? 100 : 50;
      if (/hoaimy|namminh|an\b|linh|google/i.test(v.name)) score += 35;
      if (/natural|neural|online/i.test(v.name)) score += 25;
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  } catch {
    return null;
  }
}

/**
 * Đọc hướng dẫn / phản hồi / câu nhắc tiếng Việt giao diện (audio-first — DT2-002):
 * 1. Ưu tiên phát MP3 giọng chuẩn `vi-VN-HoaiMyNeural` đã kiểm Whisper (`public/audio/vi/*.mp3`) qua `audioService.play()`.
 * 2. Chỉ dùng Web Speech API cho câu động chưa có MP3 KHI VÀ CHỈ KHI trình duyệt có giọng `vi` / `vi-VN` thật
 *    và văn bản đã được làm sạch khỏi chữ Hán/Kana/IPA/ký tự kỹ thuật.
 * 3. TUYỆT ĐỐI KHÔNG cho giọng Anh/Trung/Nhật mặc định của hệ điều hành đọc tiếng Việt!
 */
export function speakVietnamesePrompt(text: string): boolean {
  const raw = text.trim();
  if (!raw) return false;
  const clean = sanitizeVietnameseSpeechText(raw) || raw;
  lastSpokenViPrompt = clean;
  viPromptSpeakCount += 1;

  // Cụm C (P0): Cắt ngay mọi âm thanh ngoại ngữ / TTS cũ trước khi phát hướng dẫn tiếng Việt
  stopLangSpeech();

  const mp3Path = resolveViUiAudioPath(raw) ?? resolveViUiAudioPath(clean);
  if (mp3Path) {
    lastSpokenViAudioPath = mp3Path;
    lastSpokenViMode = 'mp3';
    void audioService.play(mp3Path, 1);
    return true;
  }

  lastSpokenViAudioPath = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
    const viVoice = pickVietnameseBrowserVoice();
    if (!viVoice) {
      // Không có giọng tiếng Việt trên hệ điều hành -> chặn im lặng thay vì để giọng tiếng Anh đọc méo chữ Việt!
      lastSpokenViMode = 'blocked-non-vi';
      return true;
    }
    try {
      const u = new SpeechSynthesisUtterance(clean);
      u.voice = viVoice;
      u.lang = 'vi-VN';
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
      lastSpokenViMode = 'vi-tts';
      return true;
    } catch {
      lastSpokenViMode = 'blocked-non-vi';
      return true;
    }
  }
  lastSpokenViMode = 'none';
  return true;
}

/** Dạng câu hỏi được phép cho trẻ 4–6 tuổi (100% nghe + chạm/chọn hình, KHÔNG viết nét/gõ chữ). */
const PRESCHOOL_ALLOWED_DUO_KINDS = new Set<DuoQuestion['kind']>([
  'listen-meaning',
  'listen-hanzi',
  'match-pairs',
]);

const PRESCHOOL_ALLOWED_LANG_KINDS = new Set<LangQuestion['kind']>([
  'listen-meaning',
  'listen-target',
  'match-pairs',
]);

/**
 * Chuyển đổi hàng đợi bài học Tiếng Trung cho nhóm 4–6 tuổi (DT2-002):
 * - Cắt lõi tối đa 2–3 từ.
 * - Loại bỏ hoàn toàn `stroke-mini` (viết nét), `word-bank` / `translate-zh-vi` / `listen-tap` (gõ/ghép câu chữ),
 *   `radical-build`, `cloze-blank`, `tone-identify`, `tone-pair`, `quick-speak`.
 * - Đảm bảo luôn có ít nhất 3 câu nghe–chọn hình + 1 màn ghép cặp hình-âm thanh ngắn!
 */
export function adaptDuoLessonForPreschool(
  questions: (DuoQuestion & { stageLevel?: number })[],
  lessonWords: WordItem[],
  stagePool: WordItem[],
): {
  coreWords: WordItem[];
  queue: (DuoQuestion & { stageLevel?: number })[];
} {
  const coreWords = lessonWords.slice(0, PRESCHOOL_MAX_CORE_WORDS);
  const coreIds = new Set(coreWords.map((w) => w.id));
  const coreHanzi = new Set(coreWords.map((w) => w.hanzi));

  // Lọc giữ các câu nghe-chọn thuộc 2–3 từ lõi (tối đa 4 câu) và KHÓA CỨNG mọi đáp án nhiễu nằm trong đúng 3 từ lõi!
  const kept: (DuoQuestion & { stageLevel?: number })[] = [];
  for (const q of questions) {
    if (!PRESCHOOL_ALLOWED_DUO_KINDS.has(q.kind)) continue;
    if (q.kind === 'match-pairs') {
      const pairs = (q.pairs ?? []).filter((p) => coreIds.size === 0 || coreIds.has(p.id)).slice(0, PRESCHOOL_MAX_CORE_WORDS);
      if (pairs.length >= 2) {
        kept.push({
          ...q,
          badge: 'Nghe & Ghép hình',
          promptVi: 'Bé nghe tiếng rồi chạm nối cặp giống nhau nhé!',
          pairs,
        });
      }
      continue;
    }
    if (q.sourceWord && coreIds.size > 0 && !coreIds.has(q.sourceWord.id)) continue;
    const rawOpts = q.options ?? [];
    const inCoreOpts =
      coreIds.size > 0
        ? rawOpts.filter((o) =>
            q.kind === 'listen-meaning' ? coreIds.has(o.value) : coreHanzi.has(o.value),
          )
        : rawOpts;
    let finalOpts = inCoreOpts.slice(0, PRESCHOOL_MAX_CORE_WORDS);
    if (coreWords.length >= 2 && finalOpts.length < Math.min(PRESCHOOL_MAX_CORE_WORDS, coreWords.length)) {
      const usedVals = new Set(finalOpts.map((o) => o.value));
      for (const cw of coreWords) {
        const val = q.kind === 'listen-meaning' ? cw.id : cw.hanzi;
        if (usedVals.has(val)) continue;
        usedVals.add(val);
        finalOpts.push(
          q.kind === 'listen-meaning'
            ? { label: cw.meaningVi, sub: cw.pinyin, value: cw.id }
            : { label: cw.hanzi, sub: cw.pinyin, value: cw.hanzi },
        );
        if (finalOpts.length >= PRESCHOOL_MAX_CORE_WORDS) break;
      }
    }
    if (!finalOpts.some((o) => o.value === q.answer)) {
      const ansOpt = rawOpts.find((o) => o.value === q.answer);
      if (ansOpt) {
        finalOpts = [ansOpt, ...finalOpts.filter((o) => o.value !== q.answer)].slice(0, PRESCHOOL_MAX_CORE_WORDS);
      }
    }
    kept.push({
      ...q,
      badge: q.kind === 'listen-meaning' ? 'Nghe & Chọn hình' : 'Nghe & Chạm thẻ',
      promptVi:
        q.kind === 'listen-meaning'
          ? 'Bé bấm loa nghe rồi chạm vào hình đúng nhé!'
          : 'Bé nghe tiếng rồi chạm đúng thẻ vừa nghe nhé!',
      hidePinyinBeforeAnswer: false,
      options: finalOpts,
    });
  }

  // Nếu sau lọc còn ít hơn 2 câu (vd bài vốn chủ yếu viết/gõ), tự dựng câu nghe-chọn hình từ 2–3 từ lõi
  if (kept.length < 2 && coreWords.length > 0) {
    const distractorSource = [...coreWords, ...stagePool].filter(
      (w, idx, arr) => arr.findIndex((x) => x.id === w.id) === idx,
    );
    for (const w of coreWords) {
      const distractors = distractorSource
        .filter((x) => x.id !== w.id && x.meaningVi !== w.meaningVi)
        .slice(0, 2);
      const opts = [
        { label: w.meaningVi, sub: w.pinyin, value: w.id },
        ...distractors.map((d) => ({ label: d.meaningVi, sub: d.pinyin, value: d.id })),
      ];
      kept.push({
        id: `kids-zh-lm-${w.id}`,
        kind: 'listen-meaning',
        badge: 'Nghe & Chọn hình',
        promptVi: 'Bé bấm loa nghe rồi chạm vào hình đúng nhé!',
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        meaningVi: w.meaningVi,
        audio: w.audio,
        options: opts,
        answer: w.id,
        explainVi: `${w.hanzi} (${w.pinyin}) nghĩa là ${w.meaningVi}`,
        sourceWord: w,
      });
    }
    if (coreWords.length >= 2) {
      kept.push({
        id: `kids-zh-mp-${coreWords[0].id}`,
        kind: 'match-pairs',
        badge: 'Nghe & Ghép hình',
        promptVi: 'Bé nghe tiếng rồi chạm nối cặp giống nhau nhé!',
        pairs: coreWords.map((w) => ({
          id: w.id,
          hanzi: w.hanzi,
          pinyin: w.pinyin,
          vi: w.meaningVi,
          audio: w.audio,
        })),
        answer: 'matched',
        explainVi: 'Tuyệt vời! Bé đã ghép đúng hết tất cả các hình!',
      });
    }
  }

  return {
    coreWords,
    queue: kept.slice(0, 5),
  };
}

/**
 * Chuyển đổi hàng đợi bài học Tiếng Anh / Tiếng Nhật cho nhóm 4–6 tuổi (DT2-002):
 * - Cắt lõi tối đa 2–3 từ.
 * - Loại bỏ 100% câu gõ chữ / ghép câu dài / điền khuyết ngữ pháp / nói bắt buộc.
 * - Chỉ giữ câu nghe + chọn hình lớn & ghép cặp 2–3 từ.
 */
export function adaptLangLessonForPreschool(
  questions: LangQuestion[],
  introWords: LangVocabItem[],
  allWords: LangVocabItem[],
): {
  coreWords: LangVocabItem[];
  queue: LangQuestion[];
} {
  const coreWords = introWords.slice(0, PRESCHOOL_MAX_CORE_WORDS);
  const coreIds = new Set(coreWords.map((w) => w.id));
  const coreTexts = new Set(coreWords.map((w) => w.text));

  const kept: LangQuestion[] = [];
  for (const q of questions) {
    if (!PRESCHOOL_ALLOWED_LANG_KINDS.has(q.kind)) continue;
    if (q.kind === 'match-pairs') {
      const pairs = (q.pairs ?? []).filter((p) => coreIds.size === 0 || coreIds.has(p.id)).slice(0, PRESCHOOL_MAX_CORE_WORDS);
      if (pairs.length >= 2) {
        kept.push({
          ...q,
          badge: 'Nghe & Ghép hình',
          promptVi: 'Bé nghe tiếng rồi chạm nối cặp giống nhau nhé!',
          pairs,
        });
      }
      continue;
    }
    if (q.sourceWord && coreIds.size > 0 && !coreIds.has(q.sourceWord.id)) continue;
    const rawOpts = q.options ?? [];
    const inCoreOpts =
      coreIds.size > 0
        ? rawOpts.filter((o) =>
            q.kind === 'listen-meaning' ? coreIds.has(o.value) : coreTexts.has(o.value),
          )
        : rawOpts;
    let finalOpts = inCoreOpts.slice(0, PRESCHOOL_MAX_CORE_WORDS);
    if (coreWords.length >= 2 && finalOpts.length < Math.min(PRESCHOOL_MAX_CORE_WORDS, coreWords.length)) {
      const usedVals = new Set(finalOpts.map((o) => o.value));
      for (const cw of coreWords) {
        const val = q.kind === 'listen-meaning' ? cw.id : cw.text;
        if (usedVals.has(val)) continue;
        usedVals.add(val);
        finalOpts.push(
          q.kind === 'listen-meaning'
            ? { label: cw.meaningVi, value: cw.id }
            : { label: cw.text, sub: cw.reading || cw.phonetic, value: cw.text },
        );
        if (finalOpts.length >= PRESCHOOL_MAX_CORE_WORDS) break;
      }
    }
    if (!finalOpts.some((o) => o.value === q.answer)) {
      const ansOpt = rawOpts.find((o) => o.value === q.answer);
      if (ansOpt) {
        finalOpts = [ansOpt, ...finalOpts.filter((o) => o.value !== q.answer)].slice(0, PRESCHOOL_MAX_CORE_WORDS);
      }
    }
    kept.push({
      ...q,
      badge: q.kind === 'listen-meaning' ? 'Nghe & Chọn hình' : 'Nghe & Chạm thẻ',
      promptVi:
        q.kind === 'listen-meaning'
          ? 'Bé bấm loa nghe rồi chạm vào hình đúng nhé!'
          : 'Bé nghe tiếng rồi chạm đúng thẻ vừa nghe nhé!',
      hideHintsBeforeAnswer: false,
      options: finalOpts,
    });
  }

  if (kept.length < 2 && coreWords.length > 0) {
    const distractorSource = [...coreWords, ...allWords].filter(
      (w, idx, arr) => arr.findIndex((x) => x.id === w.id) === idx,
    );
    for (const w of coreWords) {
      const distractors = distractorSource
        .filter((x) => x.id !== w.id && x.meaningVi !== w.meaningVi)
        .slice(0, 2);
      kept.push({
        id: `kids-lang-lm-${w.id}`,
        kind: 'listen-meaning',
        badge: 'Nghe & Chọn hình',
        promptVi: 'Bé bấm loa nghe rồi chạm vào hình đúng nhé!',
        targetText: w.text,
        reading: w.reading,
        phonetic: w.phonetic,
        meaningVi: w.meaningVi,
        options: [
          { label: w.meaningVi, value: w.id },
          ...distractors.map((d) => ({ label: d.meaningVi, value: d.id })),
        ],
        answer: w.id,
        explainVi: `${w.text} nghĩa là ${w.meaningVi}`,
        sourceWord: w,
      });
    }
  }

  return {
    coreWords,
    queue: kept.slice(0, 5),
  };
}
