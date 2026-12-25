/** Previously audited lesson splits retained atom IDs but moved their lesson membership.
 * This small immutable compatibility map is derived solely from the phase5/6/8
 * source ledgers. Old completion + same verified atom may establish history;
 * never grant mastery from completion alone. Current actual prerequisites still apply.
 */
export const HISTORICAL_LESSON_MEMBERSHIPS: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  "en": {
    "first name": [
      "r1-t2-u8"
    ],
    "nationality": [
      "r1-t2-u7"
    ],
    "understand": [
      "r1-t2-u7"
    ],
    "vegetable": [
      "r1-t2-u9"
    ],
    "restaurant": [
      "r1-t2-u9"
    ],
    "conversation": [
      "r1-t2-u11"
    ],
    "wonderful": [
      "r1-t2-u8"
    ],
    "apartment": [
      "r1-t2-u10"
    ],
    "mistake": [
      "r1-t2-u17"
    ]
  },
  "en-AU": {
    "my shout": [
      "r1-t2-u2"
    ],
    "flat out": [
      "r1-t2-u2"
    ]
  },
  "fr": {
    "merci beaucoup": [
      "r1-t2-u3"
    ]
  },
  "ko": {
    "각각": [
      "r1-t2-u28"
    ],
    "몇몇": [
      "r1-t2-u53"
    ]
  },
  "ja": {
    "いいえ": [
      "r1-t2-u1"
    ],
    "あなた": [
      "r1-t2-u1"
    ],
    "子ども": [
      "r1-t2-u2"
    ],
    "ひらがな": [
      "r1-t2-u7"
    ],
    "カタカナ": [
      "r1-t2-u7"
    ],
    "ノート": [
      "r1-t2-u8"
    ],
    "かばん": [
      "r1-t2-u9"
    ],
    "わかる": [
      "r1-t2-u12"
    ],
    "りんご": [
      "r1-t2-u15"
    ],
    "バナナ": [
      "r1-t2-u16"
    ],
    "ジュース": [
      "r1-t2-u16"
    ],
    "ビール": [
      "r1-t2-u17"
    ],
    "うどん": [
      "r1-t2-u17"
    ],
    "天ぷら": [
      "r1-t2-u18"
    ],
    "おにぎり": [
      "r1-t2-u18"
    ],
    "カレー": [
      "r1-t2-u19"
    ],
    "サラダ": [
      "r1-t2-u19"
    ],
    "ケーキ": [
      "r1-t2-u20"
    ],
    "温かい": [
      "r1-t2-u22"
    ],
    "メニュー": [
      "r1-t2-u23"
    ]
  }
};
