-- Yubao Lang Exam Hall & Verifiable Credentials — Cloudflare D1 Schema (Đợt 5)
-- Tuân thủ Nghị định 13/2023/NĐ-CP (video/ảnh giám sát trên R2 tự xóa sau 30 ngày; D1 chỉ giữ bằng chứng hash & sổ gốc).

CREATE TABLE IF NOT EXISTS verified_exam_modules (
  module_id TEXT PRIMARY KEY,
  lang TEXT NOT NULL,               -- zh | en | ja
  band INTEGER NOT NULL,            -- 1..10
  section_kind TEXT NOT NULL,       -- listening | reading | writing | speaking
  payload_json TEXT NOT NULL,       -- Câu hỏi KHÔNG chứa đáp án (phát cho client)
  answer_key_json TEXT NOT NULL,    -- Đáp án khóa cứng phía server
  critic_ambiguity REAL NOT NULL DEFAULT 0,
  irt_difficulty REAL NOT NULL DEFAULT 0,
  irt_discrimination REAL NOT NULL DEFAULT 1,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- ACTIVE | RETIRED
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_sessions (
  session_id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  holder_name TEXT NOT NULL,
  lang TEXT NOT NULL,
  band INTEGER NOT NULL,
  mode TEXT NOT NULL,               -- practice | official
  proctoring_tier INTEGER NOT NULL, -- 0..4
  current_section_idx INTEGER NOT NULL DEFAULT 0,
  section_deadline_ms INTEGER NOT NULL,
  server_started_ms INTEGER NOT NULL,
  server_finished_ms INTEGER,
  answers_json TEXT NOT NULL DEFAULT '{}',
  proctor_events_json TEXT NOT NULL DEFAULT '[]',
  ai_scores_json TEXT,
  final_scores_json TEXT,
  integrity_score INTEGER NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'IN_PROGRESS', -- IN_PROGRESS | AI_GRADED | PENDING_HUMAN | CERTIFIED | INVALIDATED
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS proctor_pair_tokens (
  token TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  visual_nonce TEXT NOT NULL,
  room_scan_r2_key TEXT,
  cam2_heartbeats INTEGER NOT NULL DEFAULT 0,
  last_heartbeat_ms INTEGER,
  r2_purge_at TEXT NOT NULL,        -- Auto-purge sau 30 ngày theo NĐ 13/2023/NĐ-CP
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS examiner_reviews (
  review_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  role TEXT NOT NULL,               -- proctor | examiner_1 | moderator_2
  examiner_uid TEXT NOT NULL,
  is_golden_seed INTEGER NOT NULL DEFAULT 0,
  ai_draft_score REAL,
  human_score REAL,
  verdict TEXT NOT NULL,            -- CLEAN | MINOR_NOTE | INVALIDATED | APPROVED | ADJUSTED
  notes_vi TEXT,
  audio_listened_pct INTEGER DEFAULT 0,
  reviewed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS certificates (
  cert_id TEXT PRIMARY KEY,         -- VD: YB-ZH-B3-2026-8F4K9P2M
  session_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  holder_name_locked TEXT NOT NULL,
  lang TEXT NOT NULL,
  band INTEGER NOT NULL,
  tier TEXT NOT NULL,               -- completion | proficiency | verified_proctored
  grade TEXT NOT NULL,              -- Pass | Merit | Distinction
  proctoring_tier INTEGER NOT NULL,
  scores_json TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL,
  vc_jsonld TEXT NOT NULL,          -- Open Badges 3.0 / W3C Verifiable Credential
  ed25519_sig TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- ACTIVE | REVOKED
  issued_at TEXT NOT NULL,
  recommended_renewal_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_exam_sessions_uid ON exam_sessions(uid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_certificates_uid ON certificates(uid, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_examiner_session ON examiner_reviews(session_id);
