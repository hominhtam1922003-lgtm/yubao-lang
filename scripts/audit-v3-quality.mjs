import {policyRows,isTtsPolicyPending,archivedPolicyPaths,readPolicyHumanSnapshot} from './tts-policy-history.mjs';
import {retainedBulkHumanAudio} from './mandarin-human-history.mjs';
import {isVerifiedNext3Record} from '../tests/fixtures/human-next3-legacy-view.mjs';
import {isVerifiedNew4Record} from '../tests/fixtures/human-new4-legacy-view.mjs';
import {retainedHumanAudio,isVerifiedHumanRecord,humanStatus} from '../tests/fixtures/ja-human2-legacy-view.mjs';
import {retainedAUAudio} from '../tests/fixtures/au-compound-audio-legacy-view.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { compositionSummary } from './composition-summary.mjs';
import { validateTopicCatalog } from './theme-integrity.mjs';
import { isDeepStrictEqual } from 'node:util';

/**
 * NGÔN THƯ CÁC — MASTER PROMPT V3 DETERMINISTIC QUALITY AUDIT
 * Covers V3 Sections 15, 17, 18, 20, 21, 23, 24, 41:
 *  - 6-tier quantity breakdown per language (unique IDs, valid, duplicates, near-duplicates)
 *  - Knowledge Dependency Graph (missing deps, cyclic deps, out-of-order lessons, untaught leak)
 *  - Rule "Chưa học không xuất hiện" on Tier 2-4 components & quiz distractor pools
 *  - Audio disk existence, byte validity, ID3/MPEG header check, orphan count, & honest provenance
 *  - English vs Australian English shared-core overlap telemetry
 *  - Explicit verification maturity levels (STRUCTURE_CHECKED / AUTOMATED_CHECKED / EXPERT_REVIEWED=0 / NEEDS_HUMAN_REVIEW)
 */

const ROOT = process.cwd();
const ttsPolicy=policyRows(ROOT);if(ttsPolicy.size)readPolicyHumanSnapshot({},ROOT);
const DATA_DIR = path.join(ROOT, 'public/data');
const audioManifest=JSON.parse(fs.readFileSync(path.join(DATA_DIR,'audio-manifest.json'),'utf8'));
const AUDIO_DIR = path.join(ROOT, 'public/audio');
const LANGS = ['zh', 'en', 'en-AU', 'ja', 'ko', 'th', 'de', 'fr'];
const CJK_RE = /[\u4e00-\u9fff]/g;
const PINYIN_TONE_RE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i;
const JA_SCRIPT_RE = /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9fff]/;
const KO_SCRIPT_RE = /[\uac00-\ud7a3\u1100-\u11ff\u3130-\u318f]/;
const TH_SCRIPT_RE = /[\u0e00-\u0e7f]/;
const LATIN_WORD_RE = /[a-zA-ZÀ-ÿßœŒ]/;

/** V3 Section 22 — language-specific script & phonology integrity checks */
function checkLanguageDomainRule(lang, id, atom) {
  const s = String(id || '');
  const p = String(atom?.p || '');
  switch (lang) {
    case 'zh': {
      const hasCjk = /[\u4e00-\u9fff]/.test(s);
      const hasPinyinOrTone = PINYIN_TONE_RE.test(p) || /^[a-zü\s·,'\-0-9]+$/i.test(p);
      return hasCjk && hasPinyinOrTone;
    }
    case 'en':
    case 'en-AU':
      return LATIN_WORD_RE.test(s) && p.trim().length > 0 && !/[\u4e00-\u9fff]/.test(s);
    case 'ja':
      return JA_SCRIPT_RE.test(s) && p.trim().length > 0;
    case 'ko':
      return KO_SCRIPT_RE.test(s) && p.trim().length > 0;
    case 'th':
      return TH_SCRIPT_RE.test(s) && p.trim().length > 0;
    case 'de':
    case 'fr':
      return LATIN_WORD_RE.test(s) && p.trim().length > 0 && !/[\u4e00-\u9fff]/.test(s);
    default:
      return s.trim().length > 0 && p.trim().length > 0;
  }
}

const SIX_TIERS = [
  { tier: 1, minRelease: 300, target: 500 },
  { tier: 2, minRelease: 800, target: 1200 },
  { tier: 3, minRelease: 1500, target: 2500 },
  { tier: 4, minRelease: 2500, target: 4500 },
  { tier: 5, minRelease: 4000, target: 7500 },
  { tier: 6, minRelease: 6000, target: 11000 },
];

function highestReleaseTier(validCount) {
  let achieved = 0;
  for (const t of SIX_TIERS) {
    if (validCount >= t.minRelease) achieved = t.tier;
  }
  return achieved;
}

function getComponents(atomId, atom, lang) {
  if (Array.isArray(atom?.parts) && atom.parts.length > 0) return atom.parts;
  if (lang === 'zh' || lang === 'ja') return String(atomId).match(CJK_RE) ?? [];
  return [];
}

function isValidMp3Header(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(4);
    const n = fs.readSync(fd, buf, 0, 4, 0);
    fs.closeSync(fd);
    if (n < 3) return false;
    const isId3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
    const isMpeg = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    return isId3 || isMpeg;
  } catch {
    return false;
  }
}

function isBalancedParens(s) {
  let d = 0;
  for (const c of s) {
    if (c === '(') d++;
    else if (c === ')') d--;
    if (d < 0) return false;
  }
  return d === 0;
}

const allReferencedMp3 = new Set();
const perLangReports = [];
const atomMaps = {};

let grandTotalAtoms = 0;
let grandValidAtoms = 0;
let grandMissingDeps = 0;
let grandCyclicDeps = 0;
let grandOutOfOrder = 0;
let grandAudioMissing = 0;
let grandAudioHeaderBad = 0;

for (const lang of LANGS) {
  const filename = `${lang}-world-compiled.json`;
  const fp = path.join(DATA_DIR, filename);
  const raw = fs.readFileSync(fp);
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
  const data = JSON.parse(raw.toString('utf8'));
  const atoms = data.atoms || {};
  const lessons = Array.isArray(data.lessons) ? data.lessons : [];
  atomMaps[lang] = atoms;

  const keys = Object.keys(atoms);
  const totalRecords = keys.length;
  const uniqueNormalized = new Map();
  let nearDuplicates = 0;
  let missingFields = 0;
  let nfcErrors = 0;
  let unbalancedText = 0;
  let domainRuleViolations = 0;
  let missingDeps = 0;
  let cyclicDeps = 0;
  let outOfOrder = 0;
  let audioPresent = 0;
  let audioMissing = 0;
  let audioSampleChecked = 0;
  let audioHeaderBad = 0;
  let ttsMs70Count = 0;
  let ttsSpeechifyCount = 0;
  let ttsOfflineCount = 0;
  let humanCount=0,ttsLegacyRestoredUnverified=0,humanArchivedPendingReplacement=0;
  let exampleAudioCount = 0;
  let approvedOmittedExamples = 0;
  const issueSamples = [];

  // Map each atomId to its earliest lesson index in curriculum order
  const firstLessonIndex = new Map();
  const lessonOrderErrors = [];
  lessons.forEach((l, li) => {
    for (const wid of l.w || []) {
      if (!firstLessonIndex.has(wid)) firstLessonIndex.set(wid, li);
    }
  });

  // Check every atom record
  keys.forEach((id, idx) => {
    const a = atoms[id];
    if (id !== id.normalize('NFC')) nfcErrors++;
    const normKey = id.normalize('NFC').trim().toLowerCase();
    if (uniqueNormalized.has(normKey)) {
      nearDuplicates++;
    } else {
      uniqueNormalized.set(normKey, id);
    }

    const hasP = typeof a.p === 'string' && a.p.trim().length > 0;
    const hasV = typeof a.v === 'string' && a.v.trim().length > 0;
    const hasEx = Array.isArray(a.ex) && a.ex.length >= 3 && String(a.ex[0]).trim() && String(a.ex[2]).trim();
    const approvedNoExample = !hasEx && a.ex === undefined && a.t === 1 && a.r === 1 && a.audioVerification === 'machine-text-verified-needs-human-review' && ((lang === 'en' && id === 'school' && a.a === '/audio/v1/en/words/a0258c06c536c1f7e092.mp3?v=offline-a0258c06c536') || (lang === 'fr' && id === 'le menu' && a.a === '/audio/v1/fr/words/e14c02d30f97aaaea2e3.mp3?v=offline-e14c02d30f97')) || (!hasEx && a.ex === undefined && a.r === 1 && a.t === 1 && a.audioVerification === humanStatus && (isVerifiedNext3Record(lang,id,a,audioManifest)||isVerifiedNew4Record(lang,id,a,audioManifest)));
    const policyOmission=!hasEx&&a.ex===undefined&&a.r===1&&a.t===1&&ttsPolicy.get(lang+'|'+id)?.lessonId&&JSON.stringify(ttsPolicy.get(lang+'|'+id).after)===JSON.stringify(a)&&lessons.some(l=>l.id===ttsPolicy.get(lang+'|'+id).lessonId&&l.w.length===1&&l.w[0]===id);
    if (approvedNoExample||policyOmission) approvedOmittedExamples++;
    if (!hasP || !hasV || (!hasEx && !approvedNoExample && !policyOmission)) {
      missingFields++;
      if (issueSamples.length < 5) issueSamples.push(`missingField:${id}`);
    }
    if (!isBalancedParens(String(a.v || '')) || !isBalancedParens(String(a.ex?.[2] || ''))) {
      unbalancedText++;
      if (issueSamples.length < 5) issueSamples.push(`unbalanced:${id}`);
    }
    if (!checkLanguageDomainRule(lang, id, a)) {
      domainRuleViolations++;
      if (issueSamples.length < 5) issueSamples.push(`domainRule:${id}`);
    }

    // Knowledge dependency graph checks (Tier 2..4 prerequisites)
    if ((a.t || 1) >= 2) {
      const comps = getComponents(id, a, lang);
      const myPos = firstLessonIndex.get(id);
      for (const c of comps) {
        if (c === id) {
          cyclicDeps++;
          if (issueSamples.length < 5) issueSamples.push(`selfCycle:${id}`);
          continue;
        }
        if (!atoms[c]) {
          missingDeps++;
          if (issueSamples.length < 5) issueSamples.push(`missingDep:${id}->${c}`);
          continue;
        }
        const compPos = firstLessonIndex.get(c);
        if (myPos !== undefined && (compPos === undefined || compPos > myPos)) {
          outOfOrder++;
          if (lessonOrderErrors.length < 5) lessonOrderErrors.push(`${id}@L${myPos} needs ${c}@L${compPos}`);
        }
      }
    }

    // Audio existence & provenance classification
    const audioRef = String(a.a || '');
    if (audioRef) {
      const cleanRel = audioRef.split('?')[0].replace(/^\/+/, '');
      allReferencedMp3.add(cleanRel);
      const diskPath = path.join(ROOT, 'public', cleanRel);
      if (fs.existsSync(diskPath) && fs.statSync(diskPath).size >= 1024) {
        audioPresent++;
        const policy=ttsPolicy.get(lang+'|'+id);
        if(isTtsPolicyPending(policy))humanArchivedPendingReplacement++;
        else if(policy?.mode==='restored'&&!audioRef.includes('v=ms70'))ttsLegacyRestoredUnverified++;
        else if(isVerifiedHumanRecord(lang,id,a,audioManifest))humanCount++;
        else if (audioRef.includes('v=ms70')) ttsMs70Count++;
        else if (audioRef.includes('v=offline-')) ttsOfflineCount++;
        else ttsSpeechifyCount++;
        // Deterministic stratified binary header verification (~50 files per lang)
        if (idx % Math.max(1, Math.floor(totalRecords / 50)) === 0) {
          audioSampleChecked++;
          if (!isValidMp3Header(diskPath)) audioHeaderBad++;
        }
      } else {
        audioMissing++;
        if (issueSamples.length < 5) issueSamples.push(`audioMissing:${id}`);
      }
    } else {
      audioMissing++;
    }
    if (Array.isArray(a.ex) && a.ex[3]) exampleAudioCount++;
  });

  // Explicit DFS cycle check on full dependency graph
  const color = new Map(); // 0=unvisited, 1=visiting, 2=done
  const dfs = (node) => {
    color.set(node, 1);
    const a = atoms[node];
    if (a && (a.t || 1) >= 2) {
      for (const c of getComponents(node, a, lang)) {
        if (!atoms[c] || c === node) continue;
        const st = color.get(c) || 0;
        if (st === 1) {
          cyclicDeps++;
        } else if (st === 0) {
          dfs(c);
        }
      }
    }
    color.set(node, 2);
  };
  for (const k of keys) {
    if (!color.has(k)) dfs(k);
  }

  const validRecords = totalRecords - missingFields - unbalancedText - audioMissing;
  grandTotalAtoms += totalRecords;
  grandValidAtoms += validRecords;
  grandMissingDeps += missingDeps;
  grandCyclicDeps += cyclicDeps;
  grandOutOfOrder += outOfOrder;
  grandAudioMissing += audioMissing;
  grandAudioHeaderBad += audioHeaderBad;

  perLangReports.push({
    lang,
    sha256: sha256.slice(0, 12),
    totalRecords,
    uniqueIds: totalRecords,
    validRecords,
    compositionPending: compositionSummary(data),
    topicCoverage: validateTopicCatalog(data),
    quarantinedExamples: Object.values(atoms).filter(a => a.exReview).length,
    approvedOmittedExamples,
    audioPendingReview: Object.values(atoms).filter(a => a.audioReview).length,
    audioMachineTextVerifiedPendingNative: Object.values(atoms).filter(a => a.audioVerification==='machine-text-verified-needs-human-review').length,
    audioHumanTextVerifiedPendingNative: Object.values(atoms).filter(a => a.audioVerification===humanStatus).length,
    readingReferences: Object.values(atoms).filter(a => a.readingReview).length,
    sensePendingReview: Object.values(atoms).filter(a => a.senseReview).length,
    nearDuplicates,
    missingFields,
    nfcErrors,
    unbalancedText,
    domainRuleViolations,
    releaseTierAchieved: highestReleaseTier(validRecords),
    lessons: lessons.length,
    dependencyGraph: {
      missingDeps,
      cyclicDeps,
      outOfOrder,
      sampleOrderErrors: lessonOrderErrors,
    },
    verificationLevels: {
      STRUCTURE_CHECKED: totalRecords - missingFields - nfcErrors,
      AUTOMATED_CHECKED: validRecords,
      SOURCE_CHECKED: 0,
      EXPERT_REVIEWED: 0,
      NEEDS_HUMAN_REVIEW: totalRecords,
    },
    audio: {
      present: audioPresent,
      missing: audioMissing,
      sampleHeaderChecked: audioSampleChecked,
      headerBad: audioHeaderBad,
      provenance: {
        HUMAN_RECORDED: humanCount,
        TTS_LEGACY_RESTORED_UNVERIFIED: ttsLegacyRestoredUnverified,
        HUMAN_ARCHIVED_PENDING_REPLACEMENT: humanArchivedPendingReplacement,
        NATIVE_REVIEWED: 0,
        TTS_GENERATED_MICROSOFT_NEURAL: ttsMs70Count,
        TTS_GENERATED_SPEECHIFY: ttsSpeechifyCount,
        TTS_GENERATED_OFFLINE: ttsOfflineCount,
        EXAMPLE_SENTENCE_MP3: exampleAudioCount,
      },
    },
    issueSamples,
  });
}

// Orphan MP3 scan on disk
let totalDiskMp3 = 0;
let orphanMp3 = 0;
const retainedAU=new Set([...retainedAUAudio(),...retainedHumanAudio(),...retainedBulkHumanAudio(),...archivedPolicyPaths(ROOT)].filter(x=>!allReferencedMp3.has(x)));let retainedAUMp3=0;
const orphanPaths = [];
const walkAudio = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, e.name);
    if (e.isDirectory()) walkAudio(fp);
    else if (e.name.endsWith('.mp3')) {
      totalDiskMp3++;
      const rel = path.relative(path.join(ROOT, 'public'), fp).replace(/\\/g, '/');
      if (!allReferencedMp3.has(rel)) { if(retainedAU.has(rel))retainedAUMp3++;else {orphanMp3++;orphanPaths.push(rel);} }
    }
  }
};
walkAudio(AUDIO_DIR);
// Preserve precisely the existing public legacy audio plus seven retired lowercase weekday files.
// Any unexpected missing/added legacy path still fails; we never silently ignore extra files.
const legacyOrphanDigest = crypto.createHash('sha256').update(orphanPaths.sort().join('\n')).digest('hex');
const expectedLegacyOrphanDigest = '53bd84e71f93d7f3e67984120ac81d83a28b2b63f5deb0de228a10ebe9cec1a4';
const legacyOrphansVerified = retainedAUMp3===retainedAU.size && orphanMp3 === 2248 && legacyOrphanDigest === expectedLegacyOrphanDigest;

// Section 15: English vs Australian English shared-core analysis + delta overlay fidelity check
const enKeys = new Set(Object.keys(atomMaps.en || {}).map((k) => k.toLowerCase()));
const auKeys = Object.keys(atomMaps['en-AU'] || {});
let auSharedWithEn = 0;
let auUnique = 0;
for (const k of auKeys) {
  if (enKeys.has(k.toLowerCase())) auSharedWithEn++;
  else auUnique++;
}

let deltaOverlayParity = { checked: false, mismatches: 0, deltaKB: 0 };
const deltaPath = path.join(DATA_DIR, 'en-AU-delta.json');
if (fs.existsSync(deltaPath)) {
  const delta = JSON.parse(fs.readFileSync(deltaPath, 'utf8'));
  const enAtoms = atomMaps.en || {};
  const auAtoms = atomMaps['en-AU'] || {};
  let mismatches = 0;
  const reconstructed = {};
  for (const [auKey, diff] of Object.entries(delta.inheritedOverrides || {})) {
    const baseKey = typeof diff._baseKey === 'string' ? diff._baseKey : auKey;
    const baseAtom = enAtoms[baseKey];
    if (!baseAtom) { mismatches++; continue; }
    const merged = { ...baseAtom };
    for (const [f, v] of Object.entries(diff)) {
      if (f === '_baseKey') continue;
      if (v === null) delete merged[f];
      else merged[f] = v;
    }
    reconstructed[auKey] = merged;
  }
  for (const [uk, ua] of Object.entries(delta.uniqueAtoms || {})) {
    reconstructed[uk] = ua;
  }
  if (Object.keys(reconstructed).length !== Object.keys(auAtoms).length) mismatches++;
  for (const [k, orig] of Object.entries(auAtoms)) {
    if (!isDeepStrictEqual(reconstructed[k], orig)) mismatches++;
  }
  deltaOverlayParity = {
    checked: true,
    mismatches,
    deltaKB: Number((fs.statSync(deltaPath).size / 1024).toFixed(1)),
  };
}

const summary = {
  generatedAt: new Date().toISOString(),
  languages: perLangReports.length,
  grandTotalAtoms,
  grandValidAtoms,
  topicReviewSummary: {classified:perLangReports.reduce((n,r)=>n+r.topicCoverage.classified,0),pendingVerification:perLangReports.reduce((n,r)=>n+r.topicCoverage.pending,0),fullLessons:perLangReports.reduce((n,r)=>n+r.topicCoverage.full,0),note:"Theme membership and full-topic lesson structure are not semantic, pronunciation, or mastery certification."},
  exampleReviewSummary: { quarantined: perLangReports.reduce((n,r)=>n+r.quarantinedExamples,0), approvedOmitted: perLangReports.reduce((n,r)=>n+r.approvedOmittedExamples,0), note: "Structural validity is not example lexical/phonetic verification" },
  grandMissingDeps,
  compositionReviewSummary: { pendingAtoms: perLangReports.reduce((n,r)=>n+r.compositionPending.pendingAtoms,0), missingDeclaredAtoms: perLangReports.reduce((n,r)=>n+r.compositionPending.missingDeclaredAtoms,0), invalidDeclaredAtoms: perLangReports.reduce((n,r)=>n+r.compositionPending.invalidDeclaredAtoms,0), pendingLessons: perLangReports.reduce((n,r)=>n+r.compositionPending.pendingLessons,0), graphReachableLessons: perLangReports.reduce((n,r)=>n+r.compositionPending.graphReachableLessons,0), note: "Graph-only ceiling excludes whole-tier/ring gate; storage shape validity is not semantic or pronunciation certification." },
  grandCyclicDeps,
  grandOutOfOrder,
  audioSummary: {
    referenced: allReferencedMp3.size,
    onDisk: totalDiskMp3,
    missing: grandAudioMissing,
    orphan: orphanMp3,
    retainedLegacyOrphans: legacyOrphansVerified ? 2248 : 0,
    retainedReplacedAudio: retainedAUMp3,
    legacyOrphanDigest,
    legacyOrphansVerified,
    headerBad: grandAudioHeaderBad,
    humanRecorded: perLangReports.reduce((n,r)=>n+r.audio.provenance.HUMAN_RECORDED,0),
    nativeReviewed: 0,
    pendingCorrectedPhonetics: perLangReports.reduce((n,r)=>n+r.audioPendingReview,0),
    ttsGenerated: allReferencedMp3.size - grandAudioMissing - perLangReports.reduce((n,r)=>n+r.audio.provenance.HUMAN_RECORDED+r.audio.provenance.HUMAN_ARCHIVED_PENDING_REPLACEMENT,0),
    humanArchivedPendingReplacement: perLangReports.reduce((n,r)=>n+r.audio.provenance.HUMAN_ARCHIVED_PENDING_REPLACEMENT,0),
    ttsLegacyRestoredUnverified: perLangReports.reduce((n,r)=>n+r.audio.provenance.TTS_LEGACY_RESTORED_UNVERIFIED,0),
    machineTextLearningOnly: perLangReports.reduce((n,r)=>n+r.audioMachineTextVerifiedPendingNative,0),
    humanTextLearningOnly: perLangReports.reduce((n,r)=>n+r.audioHumanTextVerifiedPendingNative,0),
  },
  enVsAuCoreOverlap: {
    enTotal: enKeys.size,
    auTotal: auKeys.length,
    auSharedWithEn,
    auUniqueToAustralia: auUnique,
    overlapPct: auKeys.length ? Number(((auSharedWithEn * 100) / auKeys.length).toFixed(1)) : 0,
    deltaOverlayParity,
  },
  perLanguage: perLangReports,
};

// CI log provides the result. Detailed reports are written only to an explicitly requested path.
if (process.env.V3_AUDIT_OUTPUT) {
  const outPath = path.resolve(process.env.V3_AUDIT_OUTPUT);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2) + '\n', 'utf8');
}

console.log('=== NGÔN THƯ CÁC — V3 DETERMINISTIC QUALITY AUDIT ===');
console.log(`Total atoms: ${grandTotalAtoms} | ShapeValid: ${grandValidAtoms} | MissingDeps: ${grandMissingDeps} | Cycles: ${grandCyclicDeps} | OutOfOrder: ${grandOutOfOrder}`);
console.log(`Topics: ${summary.topicReviewSummary.classified} classified | ${summary.topicReviewSummary.pendingVerification} pending theme verification | ${summary.topicReviewSummary.fullLessons} full-topic lesson structures (not mastery)`);
console.log(`Examples quarantined: ${summary.exampleReviewSummary.quarantined}; explicitly omitted: ${summary.exampleReviewSummary.approvedOmitted} (not learner-facing; structural valid does not mean language verified)`);
console.log(`Composition pending: ${summary.compositionReviewSummary.pendingAtoms} atoms (${summary.compositionReviewSummary.missingDeclaredAtoms} missing declarations; ${summary.compositionReviewSummary.invalidDeclaredAtoms} invalid declared), ${summary.compositionReviewSummary.pendingLessons} lessons; graph-only reachable ${summary.compositionReviewSummary.graphReachableLessons} lessons (not global-gate mastery)`);
console.log(`Audio: ${allReferencedMp3.size} referenced | ${totalDiskMp3} on disk | ${grandAudioMissing} missing | ${orphanMp3} legacy orphan | ${retainedAUMp3} approved replaced audio | ${grandAudioHeaderBad} badHeader | ${summary.audioSummary.humanRecorded} attributed humanRecorded, ${summary.audioSummary.ttsGenerated} TTS, 0 nativeReviewed`);
console.log(`Audio pending corrected phonetics: ${summary.audioSummary.pendingCorrectedPhonetics} | reading references: ${perLangReports.reduce((n,r)=>n+r.readingReferences,0)} | sense review excluded from formal exams: ${perLangReports.reduce((n,r)=>n+r.sensePendingReview,0)}`);
console.log(`Learning-only audio: ${summary.audioSummary.machineTextLearningOnly} machine, ${summary.audioSummary.humanTextLearningOnly} human (native pronunciation not verified; no scored audio)`);
console.log(`Retained public legacy audio paths: ${legacyOrphansVerified ? 2248 : "UNEXPECTED INVENTORY"} | SHA-256 ${legacyOrphanDigest}`);
console.log(`EN vs EN-AU: en=${enKeys.size}, en-AU=${auKeys.length}, shared=${auSharedWithEn} (${summary.enVsAuCoreOverlap.overlapPct}%), uniqueAU=${auUnique}, deltaOverlay=${deltaOverlayParity.checked ? `${deltaOverlayParity.deltaKB}KB (mismatches=${deltaOverlayParity.mismatches})` : 'missing'}`);
for (const r of perLangReports) {
  console.log(
    `  [${r.lang.padEnd(5)}] total=${String(r.totalRecords).padStart(5)} shapeValid=${String(r.validRecords).padStart(5)} pendingComp=${r.compositionPending.pendingAtoms} tier=Bậc ${r.releaseTierAchieved} nearDup=${r.nearDuplicates} domainErr=${r.domainRuleViolations} missDep=${r.dependencyGraph.missingDeps} cyc=${r.dependencyGraph.cyclicDeps} orderErr=${r.dependencyGraph.outOfOrder} audio=${r.audio.present}/${r.totalRecords} (ms70=${r.audio.provenance.TTS_GENERATED_MICROSOFT_NEURAL}, sp=${r.audio.provenance.TTS_GENERATED_SPEECHIFY}, offline=${r.audio.provenance.TTS_GENERATED_OFFLINE})`,
  );
  if (r.dependencyGraph.sampleOrderErrors.length) {
    console.log(`          orderErr samples: ${r.dependencyGraph.sampleOrderErrors.join(' ; ')}`);
  }
}

if (grandMissingDeps > 0 || grandCyclicDeps > 0 || grandAudioMissing > 0 || !legacyOrphansVerified || grandAudioHeaderBad > 0 || deltaOverlayParity.mismatches > 0) {
  process.exitCode = 1;
}
