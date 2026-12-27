import {policyRows,isTtsPolicyPending,readTtsPolicy,reversePolicy} from './tts-policy-history.mjs';
import {isVerifiedHumanRecord,humanStatus} from '../tests/fixtures/ja-human2-legacy-view.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { compositionSummary } from './composition-summary.mjs';
import { validateTopicCatalog } from './theme-integrity.mjs';

const DATA_DIR = path.resolve(process.cwd(), 'public/data');
const OUT_FILE = path.join(DATA_DIR, 'library-manifest.json');
const audioManifest=JSON.parse(fs.readFileSync(path.join(DATA_DIR,'audio-manifest.json'),'utf8'));

const LANG_ORDER = ['zh', 'en', 'en-AU', 'ja', 'ko', 'th', 'de', 'fr'];

const ttsPolicy=policyRows();if(ttsPolicy.size)reversePolicy({},audioManifest,readTtsPolicy());
const entries = [];
let totalAtoms = 0;
let totalLessons = 0;
let totalBytes = 0;

for (const langId of LANG_ORDER) {
  const filename = `${langId}-world-compiled.json`;
  const fullPath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(fullPath)) continue;

  const rawBuf = fs.readFileSync(fullPath);
  const sha256 = crypto.createHash('sha256').update(rawBuf).digest('hex');
  const data = JSON.parse(rawBuf.toString('utf8'));
  const atoms = data.atoms || {};
  const lessons = Array.isArray(data.lessons) ? data.lessons : [];
  const themes = Array.isArray(data.themes) ? data.themes : [];
  const topic=validateTopicCatalog(data);

  const tierCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let ttsMs70 = 0;
  let ttsSpeechify = 0;
  let ttsOffline = 0;
  let humanRecorded=0,ttsLegacyRestoredUnverified=0,humanArchivedPendingReplacement=0;
  for (const [id,a] of Object.entries(atoms)) {
    const t = a.t;
    if (t >= 1 && t <= 4) tierCounts[t]++;
    if (typeof a.a === 'string' && a.a.length > 0) {
      const policy=ttsPolicy.get(langId+'|'+id);
      if(isTtsPolicyPending(policy))humanArchivedPendingReplacement++;
      else if(policy?.mode==='restored'&&!a.a.includes('v=ms70'))ttsLegacyRestoredUnverified++;
      else if(isVerifiedHumanRecord(langId,id,a,audioManifest))humanRecorded++;
      else if (a.a.includes('v=ms70')) ttsMs70++;
      else if (a.a.includes('v=offline-')) ttsOffline++;
      else ttsSpeechify++;
    }
  }

  const atomCount = Object.keys(atoms).length;
  const lessonCount = lessons.length;
  totalAtoms += atomCount;
  totalLessons += lessonCount;
  totalBytes += rawBuf.length;

  entries.push({
    id: langId,
    dataFile: `/data/${filename}`,
    version: data.version ?? 1,
    bcp47: data.bcp47 ?? (langId === 'zh' ? 'zh-CN' : langId),
    scriptMode: data.scriptMode ?? (langId === 'zh' ? 'cjk' : 'latin'),
    atomCount,
    lessonCount,
    themeCount: themes.length,
    themeCoverage: {classified:topic.classified,unclassified:topic.unclassified,pendingVerification:topic.pending,fullLessons:topic.full,mixedOrUnclassifiedLessons:topic.mixed},
    ringCount: lessons.reduce((m, l) => Math.max(m, l.r || 1), 1),
    ringLabel: data.ringLabel ?? 'HSK',
    tierCounts,
    bytes: rawBuf.length,
    sha256,
    compositionPending: compositionSummary(data),
    quarantinedExamples: Object.values(atoms).filter(a => a.exReview).length,
    missingExamples: Object.values(atoms).filter(a => !Array.isArray(a.ex) || !a.ex[0] || !a.ex[1] || !a.ex[2]).length,
    audioPendingReview: Object.values(atoms).filter(a => a.audioReview).length,
    audioMachineTextVerifiedPendingNative: Object.values(atoms).filter(a => a.audioVerification==='machine-text-verified-needs-human-review').length,
    audioHumanTextVerifiedPendingNative: Object.values(atoms).filter(a => a.audioVerification===humanStatus).length,
    readingReferences: Object.values(atoms).filter(a => a.readingReview).length,
    sensePendingReview: Object.values(atoms).filter(a => a.senseReview).length,
    verificationLevels: {
      structureChecked: atomCount,
      automatedChecked: atomCount,
      sourceChecked: 0,
      expertReviewed: 0,
      needsHumanReview: atomCount,
    },
    audioProvenance: {
      ttsGenerated: ttsMs70 + ttsSpeechify + ttsOffline + ttsLegacyRestoredUnverified,
      ttsLegacyRestoredUnverified,
      humanArchivedPendingReplacement,
      ttsMicrosoftNeural: ttsMs70,
      ttsSpeechify,
      ttsOffline,
      humanRecorded,
      nativeReviewed: 0,
    },
    licenseNote: 'Curated open-standard pedagogical dataset for Tủ Sách Mộc Thư (storage and declared graph checks; pending composition and TTS/attributed human audio review recorded separately; NEEDS_HUMAN_REVIEW for native sign-off)',
  });
}

const manifest = {
  schemaVersion: 3,
  generatedAt: new Date().toISOString(),
  languageCount: entries.length,
  totalAtoms,
  totalLessons,
  totalBytes,
  verificationPolicy: {
    automatedChecked: totalAtoms,
    themePendingVerification: entries.reduce((n,e)=>n+e.themeCoverage.pendingVerification,0),
    compositionPending: entries.reduce((n,e)=>n+e.compositionPending.pendingAtoms,0),
    note: "Storage/declared graph checks and component declarations are not semantic, native pronunciation, or mastery certification.",
    expertReviewed: 0,
    needsHumanReview: totalAtoms,
    audioSource: 'TTS_GENERATED (Microsoft Neural + Speechify + offline Kokoro/Piper) plus '+entries.reduce((n,e)=>n+e.audioProvenance.humanRecorded,0)+' attributed human recordings; 0 native-reviewed',
  },
  languages: entries,
};

fs.writeFileSync(OUT_FILE, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(
  `[library-manifest] Wrote ${entries.length} languages | ${totalAtoms} atoms | ${totalLessons} lessons | ${(totalBytes / 1024 / 1024).toFixed(2)} MB`,
);
