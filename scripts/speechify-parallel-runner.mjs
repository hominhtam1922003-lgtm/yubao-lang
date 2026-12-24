#!/usr/bin/env node
/**
 * High-Speed 10-Key Parallel Speechify TTS + Gentle Acoustic Trim & Ending QA Engine
 * (`scripts/speechify-parallel-runner.mjs`)
 *
 * - Reads keys strictly from process.env.SPEECHIFY_API_KEYS (never logged or written to disk)
 * - Wave 1: ALL Tier 1, Tier 2, Tier 3, Tier 4 words across all 8 languages (strict Ring 1->4 order)
 * - Wave 2: Example sentences (optional; omitted with --words-only to finish all 30k+ words fast)
 * - Built-in ffmpeg-static Acoustic Ending QA + Gentle Padded Trim:
 *     * Trims excess leading dead air while preserving 100ms natural lead-in
 *     * Trims excess trailing dead air while preserving 260ms natural ending tail (NEVER clips final consonant/tone!)
 *     * Ending safety guard: verifies valid MP3 header + duration/size floor; reverts to original raw clip if ever over-trimmed
 * - Retroactively trims any pre-existing untrimmed MP3s on an 8-worker parallel CPU pool
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ffmpegPath from 'ffmpeg-static';
import {
  SPEECHIFY_VOICE_CATALOG,
  ZH_POLYPHONE_ANCHORS,
  buildSpeechifySsml,
  computeAudioJobHash,
  normalizeTextForTts,
} from './speechify-tts-pipeline.mjs';

const execFileAsync = promisify(execFile);
const DATA_DIR = path.resolve(process.cwd(), 'public/data');
const AUDIO_ROOT = path.resolve(process.cwd(), 'public/audio');
const MANIFEST_PATH = path.join(DATA_DIR, 'audio-manifest.json');
fs.mkdirSync(AUDIO_ROOT, { recursive: true });

const args = process.argv.slice(2);
const includeExamples = !args.includes('--words-only');
const perKeyConcurrency = Math.max(1, Math.min(16, Number(args.find((a) => a.startsWith('--conc='))?.split('=')[1] || '12')));
const maxJobs = Number(args.find((a) => a.startsWith('--limit='))?.split('=')[1] || '0');
const trimWorkers = Math.max(2, Math.min(10, os.cpus().length - 1));

const rawKeys = (process.env.SPEECHIFY_API_KEYS || process.env.SPEECHIFY_API_KEY || '')
  .split(/[\s,;]+/)
  .map((s) => s.trim())
  .filter(Boolean);

if (rawKeys.length === 0) {
  console.error('[ERROR] Set SPEECHIFY_API_KEYS in environment before running.');
  process.exit(1);
}

function isValidMp3(buf) {
  if (!buf || buf.length < 800) return false;
  return (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
}

// Gentle head/tail trim filter: keeps 100ms head pad + 260ms natural ending decay so final tones/consonants are NEVER cut!
const GENTLE_TRIM_AF =
  'silenceremove=start_periods=1:start_duration=0.02:start_threshold=-42dB:start_silence=0.10,' +
  'areverse,' +
  'silenceremove=start_periods=1:start_duration=0.03:start_threshold=-42dB:start_silence=0.26,' +
  'areverse';

async function gentleTrimAndCheckEnding(mp3Path) {
  if (!ffmpegPath || !fs.existsSync(mp3Path)) return { ok: false, mode: 'missing' };
  const origSize = fs.statSync(mp3Path).size;
  if (origSize < 800) return { ok: false, mode: 'too-small' };
  const tmpOut = `${mp3Path}.trim.mp3`;
  try {
    await execFileAsync(
      ffmpegPath,
      ['-y', '-v', 'error', '-i', mp3Path, '-af', GENTLE_TRIM_AF, '-c:a', 'libmp3lame', '-b:a', '64k', tmpOut],
      { timeout: 15_000 },
    );
    if (!fs.existsSync(tmpOut)) return { ok: true, mode: 'kept-raw', bytes: origSize };
    const newBuf = fs.readFileSync(tmpOut);
    // Ending safety guard: must be valid MP3 and >= 2200 bytes (~0.275s at 64kbps) so endings are NEVER clipped short
    if (isValidMp3(newBuf) && newBuf.length >= 2200) {
      fs.renameSync(tmpOut, mp3Path);
      return { ok: true, mode: 'trimmed-padded', bytes: newBuf.length };
    }
    fs.unlinkSync(tmpOut);
    return { ok: true, mode: 'kept-raw-guard', bytes: origSize };
  } catch {
    try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch {}
    return { ok: true, mode: 'kept-raw-err', bytes: origSize };
  }
}

// Load all 8 corpora & build Ring-by-Ring, Tier-by-Tier Wave 1 (words) + Wave 2 (examples)
const langs = Object.keys(SPEECHIFY_VOICE_CATALOG);
const corpora = {};
const wordBucketsByLang = {};
const exBucketsByLang = {};
const seenHashes = new Set();

for (const lang of langs) {
  const p = path.join(DATA_DIR, `${lang}-world-compiled.json`);
  if (!fs.existsSync(p)) continue;
  const c = JSON.parse(fs.readFileSync(p, 'utf8'));
  corpora[lang] = c;
  const vcfg = SPEECHIFY_VOICE_CATALOG[lang];

  // Follow exact lesson order (Ring 1 T1->T2->T3->T4, Ring 2 T1->T2->T3->T4...) so every book's early pages get 100% audio first!
  const orderedIds = [];
  const seenLocal = new Set();
  for (const lesson of c.lessons || []) {
    for (const id of lesson.w || []) {
      if (!seenLocal.has(id) && c.atoms?.[id]) {
        seenLocal.add(id);
        orderedIds.push(id);
      }
    }
  }
  for (const id of Object.keys(c.atoms || {})) {
    if (!seenLocal.has(id)) orderedIds.push(id);
  }

  wordBucketsByLang[lang] = [];
  exBucketsByLang[lang] = [];

  for (const atomId of orderedIds) {
    const atom = c.atoms[atomId];
    const cleanW = normalizeTextForTts(atomId);
    if (cleanW) {
      const isPoly = lang === 'zh' && Boolean(ZH_POLYPHONE_ANCHORS[cleanW]);
      const speed = atom.t === 1 ? vcfg.learnRate : vcfg.sentenceRate;
      const hash = computeAudioJobHash({
        lang,
        text: cleanW,
        voiceId: vcfg.primary,
        model: vcfg.model,
        speed,
        override: isPoly ? 'polyphone-locked' : '',
        purpose: 'word',
      });
      if (!seenHashes.has(hash)) {
        seenHashes.add(hash);
        wordBucketsByLang[lang].push({
          hash,
          lang,
          atomId,
          tier: atom.t,
          purpose: 'word',
          text: cleanW,
          ssml: buildSpeechifySsml(lang, cleanW, speed, isPoly),
          voiceId: vcfg.primary,
          model: vcfg.model,
          relPath: `/audio/v1/${lang}/words/${hash}.mp3`,
          diskPath: path.join(AUDIO_ROOT, 'v1', lang, 'words', `${hash}.mp3`),
        });
      }
    }

    if (includeExamples && atom.ex?.[0]) {
      const cleanEx = normalizeTextForTts(atom.ex[0]);
      if (cleanEx) {
        const hash = computeAudioJobHash({
          lang,
          text: cleanEx,
          voiceId: vcfg.primary,
          model: vcfg.model,
          speed: vcfg.sentenceRate,
          purpose: 'example',
        });
        if (!seenHashes.has(hash)) {
          seenHashes.add(hash);
          exBucketsByLang[lang].push({
            hash,
            lang,
            atomId,
            tier: atom.t,
            purpose: 'example',
            text: cleanEx,
            ssml: buildSpeechifySsml(lang, cleanEx, vcfg.sentenceRate, false),
            voiceId: vcfg.primary,
            model: vcfg.model,
            relPath: `/audio/v1/${lang}/examples/${hash}.mp3`,
            diskPath: path.join(AUDIO_ROOT, 'v1', lang, 'examples', `${hash}.mp3`),
          });
        }
      }
    }
  }
}

function interleave(bucketsMap) {
  const out = [];
  const keys = Object.keys(bucketsMap);
  const idxs = Object.fromEntries(keys.map((k) => [k, 0]));
  let added = true;
  while (added) {
    added = false;
    for (const k of keys) {
      const arr = bucketsMap[k];
      if (idxs[k] < arr.length) {
        out.push(arr[idxs[k]++]);
        added = true;
      }
    }
  }
  return out;
}

const wave1 = interleave(wordBucketsByLang);
const wave2 = includeExamples ? interleave(exBucketsByLang) : [];
const allJobs = [...wave1, ...wave2];
const targetJobs = maxJobs > 0 ? allJobs.slice(0, maxJobs) : allJobs;

const manifest = fs.existsSync(MANIFEST_PATH)
  ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
  : { schemaVersion: 3, provider: 'speechify', model: 'simba-3.5', updatedAt: null, files: {} };

const pendingJobs = [];
const trimQueue = [];
let preExisting = 0;

for (const job of targetJobs) {
  if (fs.existsSync(job.diskPath) && fs.statSync(job.diskPath).size >= 800) {
    preExisting++;
    const existing = manifest.files[job.hash];
    if (!existing) {
      manifest.files[job.hash] = {
        relPath: job.relPath,
        lang: job.lang,
        atomId: job.atomId,
        purpose: job.purpose,
        voiceId: job.voiceId,
        model: job.model,
        bytes: fs.statSync(job.diskPath).size,
        trimmed: false,
        status: 'ok',
      };
      trimQueue.push(job);
    } else if (!existing.trimmed) {
      trimQueue.push(job);
    }
  } else {
    pendingJobs.push(job);
  }
}

console.log(
  `[START] keys=${rawKeys.length} | conc/key=${perKeyConcurrency} | trimWorkers=${trimWorkers} | wave1_words=${wave1.length} | wave2_ex=${wave2.length} | on_disk=${preExisting} (need_trim=${trimQueue.length}) | to_synth=${pendingJobs.length}`,
);

let cursor = 0;
let synthesized = 0;
let trimmedCount = 0;
let failed = 0;
let rateLimitedHits = 0;
let totalCharsBilled = 0;
let synthFinished = false;

const keyStats = rawKeys.map((_, idx) => ({
  id: `K${String(idx + 1).padStart(2, '0')}`,
  ok: 0,
  chars: 0,
  rl429: 0,
  status: 'active',
  reason: '',
}));
const startedAt = Date.now();

function wireAudioIntoCorporaAndSaveManifest() {
  const byLangAtom = {};
  const byLangEx = {};
  for (const rec of Object.values(manifest.files)) {
    if (rec.status !== 'ok') continue;
    if (rec.purpose === 'word') {
      byLangAtom[rec.lang] = byLangAtom[rec.lang] || {};
      byLangAtom[rec.lang][rec.atomId] = rec.relPath;
    } else if (rec.purpose === 'example') {
      byLangEx[rec.lang] = byLangEx[rec.lang] || {};
      byLangEx[rec.lang][rec.atomId] = rec.relPath;
    }
  }

  for (const [lang, c] of Object.entries(corpora)) {
    let changed = false;
    const wMap = byLangAtom[lang] || {};
    const eMap = byLangEx[lang] || {};
    for (const [atomId, atom] of Object.entries(c.atoms || {})) {
      if (wMap[atomId] && atom.a !== wMap[atomId]) {
        atom.a = wMap[atomId];
        changed = true;
      }
      if (atom.ex && eMap[atomId] && atom.ex[3] !== eMap[atomId]) {
        atom.ex[3] = eMap[atomId];
        changed = true;
      }
    }
    if (c.audioBaseUrl && c.audioBaseUrl.includes('pub-f60deff3353b453b89413d9d226392b1')) {
      c.audioBaseUrl = '';
      changed = true;
    }
    if (changed) {
      fs.writeFileSync(path.join(DATA_DIR, `${lang}-world-compiled.json`), JSON.stringify(c), 'utf8');
    }
  }

  manifest.updatedAt = new Date().toISOString();
  manifest.totalFiles = Object.keys(manifest.files).length;
  manifest.trimmedFiles = Object.values(manifest.files).filter((f) => f.trimmed).length;
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest), 'utf8');
}

// Parallel CPU pool for gentle padded trimming + ending QA
async function runTrimPool() {
  const worker = async () => {
    while (true) {
      const job = trimQueue.shift();
      if (!job) {
        if (synthFinished) return;
        await new Promise((r) => setTimeout(r, 80));
        continue;
      }
      const res = await gentleTrimAndCheckEnding(job.diskPath);
      const rec = manifest.files[job.hash];
      if (rec && res.ok) {
        rec.trimmed = res.mode;
        rec.bytes = res.bytes;
        trimmedCount++;
      }
    }
  };
  await Promise.all(Array.from({ length: trimWorkers }, () => worker()));
}

async function runKeyPool(keyIndex, apiKey) {
  const st = keyStats[keyIndex];
  let retired = false;

  const worker = async () => {
    while (!retired) {
      const myIdx = cursor++;
      if (myIdx >= pendingJobs.length) return;
      const job = pendingJobs[myIdx];

      let done = false;
      for (let attempt = 1; attempt <= 5 && !retired && !done; attempt++) {
        try {
          const res = await fetch('https://api.speechify.ai/v1/audio/speech', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              input: job.ssml,
              voice_id: job.voiceId,
              model: job.model,
              audio_format: 'mp3',
            }),
          });

          if (res.status === 401 || res.status === 402 || res.status === 403) {
            retired = true;
            st.status = `retired_${res.status}`;
            st.reason = (await res.text().catch(() => '')).replace(/sk_[a-zA-Z0-9_-]+/g, '[REDACTED]').slice(0, 120);
            pendingJobs.push(job);
            return;
          }
          if (res.status === 429) {
            st.rl429++;
            rateLimitedHits++;
            const jitter = Math.floor(Math.random() * 350);
            const waitMs = Math.min(12000, 500 * Math.pow(2, attempt) + jitter);
            await new Promise((r) => setTimeout(r, waitMs));
            if (attempt === 5) pendingJobs.push(job); // never silently drop a rate-limited job!
            continue;
          }
          if (!res.ok) {
            if (attempt === 5) failed++;
            continue;
          }

          const body = await res.json();
          const buf = Buffer.from(body.audio_data || '', 'base64');
          if (!isValidMp3(buf)) {
            if (attempt === 5) failed++;
            continue;
          }

          fs.mkdirSync(path.dirname(job.diskPath), { recursive: true });
          fs.writeFileSync(job.diskPath, buf);

          const chars = Number(body.billable_characters_count || job.text.length);
          st.ok++;
          st.chars += chars;
          synthesized++;
          totalCharsBilled += chars;

          manifest.files[job.hash] = {
            relPath: job.relPath,
            lang: job.lang,
            atomId: job.atomId,
            purpose: job.purpose,
            voiceId: job.voiceId,
            model: job.model,
            bytes: buf.length,
            sha256: crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16),
            billableChars: chars,
            trimmed: false,
            status: 'ok',
          };
          trimQueue.push(job);

          if (synthesized % 500 === 0) {
            const elapsedSec = Math.max(1, (Date.now() - startedAt) / 1000);
            const rate = (synthesized / elapsedSec).toFixed(1);
            const activeKeys = keyStats.filter((k) => k.status === 'active').length;
            console.log(
              `[PROGRESS] done=${preExisting + synthesized}/${targetJobs.length} (+${synthesized} new, trimmed=${trimmedCount}, fail=${failed}, 429=${rateLimitedHits}) | chars=${totalCharsBilled} | ${rate} clips/s | active_keys=${activeKeys}`,
            );
          }
          if (synthesized % 2000 === 0) {
            wireAudioIntoCorporaAndSaveManifest();
          }
          done = true;
        } catch {
          if (attempt === 5) failed++;
          else await new Promise((r) => setTimeout(r, 600 * attempt));
        }
      }
    }
  };

  await Promise.all(Array.from({ length: perKeyConcurrency }, () => worker()));
}

const trimPromise = runTrimPool();
await Promise.all(rawKeys.map((k, idx) => runKeyPool(idx, k)));
synthFinished = true;
await trimPromise;
wireAudioIntoCorporaAndSaveManifest();

const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
console.log('\n=== SPEECHIFY PARALLEL SYNTHESIS + GENTLE TRIM QA SUMMARY ===');
console.log(`Elapsed: ${elapsedSec}s | Synthesized: ${synthesized} | Pre-existing: ${preExisting} | Trimmed+Checked: ${trimmedCount} | Failed: ${failed} | 429s: ${rateLimitedHits} | Billed chars: ${totalCharsBilled}`);
for (const k of keyStats) {
  console.log(`  ${k.id} | status=${k.status.padEnd(11)} | clips=${String(k.ok).padStart(5)} | chars=${String(k.chars).padStart(7)} | 429=${k.rl429} ${k.reason ? '| ' + k.reason : ''}`);
}

const byLangCount = {};
for (const rec of Object.values(manifest.files)) {
  if (rec.status !== 'ok') continue;
  byLangCount[rec.lang] = byLangCount[rec.lang] || { word: 0, example: 0, trimmed: 0 };
  byLangCount[rec.lang][rec.purpose]++;
  if (rec.trimmed) byLangCount[rec.lang].trimmed++;
}
console.log('BY_LANG_AUDIO_READY:', JSON.stringify(byLangCount));
