import type { LangId } from '../core/types';
import type { SyntheticEvent } from 'react';

/** Presentation-only artwork for the eight current book IDs. These are
 * fantasy collectible bindings inspired by historical craft, not replicas.
 * Existing corpus, language metadata, and lesson themes are not changed. */
export type AntiqueBinding = 'east-4' | 'east-5' | 'thai' | 'raised-3' | 'raised-4' | 'raised-5';
export interface AntiqueArt {
  titleLabel: string; lore: string; color: string; binding: AntiqueBinding; cord: string; titleInk: string;
  front: string; back: string; rear: string; spine: string; thumb: string;
}
export const ANTIQUE_ARCHIVE = "/images/antique-editions-v2/archive-background.webp";
export const ANTIQUE_ARTWORK: Readonly<Record<LangId, AntiqueArt>> = {
  "zh": {
    "titleLabel": "HÁN NGỮ",
    "lore": "Thương Hiệt · truyền thuyết sáng tạo chữ",
    "color": "#3f5140",
    "binding": "east-4",
    "cord": "#806745",
    "titleInk": "#442a1b",
    "front": "/images/antique-editions-v2/zh-front.webp",
    "back": "/images/antique-editions-v2/zh-back.webp",
    "rear": "/images/antique-editions-v2/zh-rear.webp",
    "spine": "/images/antique-editions-v2/zh-spine.webp",
    "thumb": "/images/antique-editions-v2/zh-thumb.webp"
  },
  "en": {
    "titleLabel": "ANH NGỮ",
    "lore": "Arthur · thanh kiếm trong đá",
    "color": "#514835",
    "binding": "raised-4",
    "cord": "#8f704c",
    "titleInk": "#dfc294",
    "front": "/images/antique-editions-v2/en-front.webp",
    "back": "/images/antique-editions-v2/en-back.webp",
    "rear": "/images/antique-editions-v2/en-rear.webp",
    "spine": "/images/antique-editions-v2/en-spine.webp",
    "thumb": "/images/antique-editions-v2/en-thumb.webp"
  },
  "en-AU": {
    "titleLabel": "ANH NGỮ ÚC",
    "lore": "Nam Thập Tự · dấu trời dẫn đường",
    "color": "#354d63",
    "binding": "raised-3",
    "cord": "#866c50",
    "titleInk": "#dfc294",
    "front": "/images/antique-editions-v2/au-front.webp",
    "back": "/images/antique-editions-v2/au-back.webp",
    "rear": "/images/antique-editions-v2/au-rear.webp",
    "spine": "/images/antique-editions-v2/au-spine.webp",
    "thumb": "/images/antique-editions-v2/au-thumb.webp"
  },
  "ja": {
    "titleLabel": "NHẬT NGỮ",
    "lore": "Amaterasu · hang đá và chiếc gương",
    "color": "#6c3526",
    "binding": "east-4",
    "cord": "#af8e60",
    "titleInk": "#442a1b",
    "front": "/images/antique-editions-v2/ja-front.webp",
    "back": "/images/antique-editions-v2/ja-back.webp",
    "rear": "/images/antique-editions-v2/ja-rear.webp",
    "spine": "/images/antique-editions-v2/ja-spine.webp",
    "thumb": "/images/antique-editions-v2/ja-thumb.webp"
  },
  "ko": {
    "titleLabel": "HÀN NGỮ",
    "lore": "Đàn Quân · gấu và hổ trong hang",
    "color": "#81727c",
    "binding": "east-5",
    "cord": "#8d6253",
    "titleInk": "#472f28",
    "front": "/images/antique-editions-v2/ko-front.webp",
    "back": "/images/antique-editions-v2/ko-back.webp",
    "rear": "/images/antique-editions-v2/ko-rear.webp",
    "spine": "/images/antique-editions-v2/ko-spine.webp",
    "thumb": "/images/antique-editions-v2/ko-thumb.webp"
  },
  "th": {
    "titleLabel": "THÁI NGỮ",
    "lore": "Naga · huyền tích linh xà và dòng nước",
    "color": "#a15725",
    "binding": "thai",
    "cord": "#a87a3d",
    "titleInk": "#f0cd88",
    "front": "/images/antique-editions-v2/th-front.webp",
    "back": "/images/antique-editions-v2/th-back.webp",
    "rear": "/images/antique-editions-v2/th-rear.webp",
    "spine": "/images/antique-editions-v2/th-spine.webp",
    "thumb": "/images/antique-editions-v2/th-thumb.webp"
  },
  "de": {
    "titleLabel": "ĐỨC NGỮ",
    "lore": "Loreley · huyền thoại bên sông Rhine",
    "color": "#404951",
    "binding": "raised-5",
    "cord": "#8e7456",
    "titleInk": "#dfc294",
    "front": "/images/antique-editions-v2/de-front.webp",
    "back": "/images/antique-editions-v2/de-back.webp",
    "rear": "/images/antique-editions-v2/de-rear.webp",
    "spine": "/images/antique-editions-v2/de-spine.webp",
    "thumb": "/images/antique-editions-v2/de-thumb.webp"
  },
  "fr": {
    "titleLabel": "PHÁP NGỮ",
    "lore": "Người đẹp và quái vật · truyện cổ Pháp",
    "color": "#74374b",
    "binding": "raised-4",
    "cord": "#9e7654",
    "titleInk": "#dfc294",
    "front": "/images/antique-editions-v2/fr-front.webp",
    "back": "/images/antique-editions-v2/fr-back.webp",
    "rear": "/images/antique-editions-v2/fr-rear.webp",
    "spine": "/images/antique-editions-v2/fr-spine.webp",
    "thumb": "/images/antique-editions-v2/fr-thumb.webp"
  }
};

/** Keep older offline cache artwork usable; if both assets fail, leave the
 * readable matte material/label in place rather than a broken image icon. */
export const showArtwork = (event: SyntheticEvent<HTMLImageElement>) => {
  event.currentTarget.classList.remove('is-unavailable');
};
export const fallbackArtwork = (event: SyntheticEvent<HTMLImageElement>, legacy: string) => {
  const image = event.currentTarget;
  if (image.getAttribute('src') !== legacy) image.src = legacy;
  else image.classList.add('is-unavailable');
};
export function AntiqueSeam() {
  return <span className="mt-antique-seam" aria-hidden="true"><i/><i/><i/><i/><i/></span>;
}
export function AntiqueSpineDecor({title}: {title: string}) {
  return <><span className="mt-antique-spine-title" aria-hidden="true">{title}</span><i className="mt-antique-band"/><i className="mt-antique-band"/><i className="mt-antique-band"/><i className="mt-antique-band"/><i className="mt-antique-band"/></>;
}
