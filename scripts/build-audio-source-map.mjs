/**
 * Bộ dựng bản đồ nguồn 100% deterministic cho toàn bộ kho audio (DT2-014 / DT2-015 / YL-038).
 * Ánh xạ mọi file MP3 trong `public/audio/` về đúng câu gốc (text, pinyin, loại mục, track, stage, file JSON/manifest).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function normRel(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\/+/, '');
}

export function countZhSyllables(text) {
  return (String(text || '').match(/[\u4e00-\u9fff]/g) || []).length;
}

function detectTrackStage(relFile) {
  const m = relFile.match(/stage-(\d+)/);
  const track = relFile.includes('tracks/bct/') ? 'bct' : relFile.includes('tracks/nang-cao/') ? 'nc' : 'main';
  return { track, stage: m ? Number(m[1]) : 0 };
}

export function buildAudioSourceMap({ root = DEFAULT_ROOT } = {}) {
  const pubDir = path.join(root, 'public');
  const audioDir = path.join(pubDir, 'audio');

  const allMp3s = walk(audioDir)
    .filter((p) => p.endsWith('.mp3'))
    .map((p) => normRel(path.relative(pubDir, p)))
    .sort();

  const entries = new Map(); // rel -> { lang, variant, text, pinyin, refs: [] }
  function register(rel, lang, variant, text, pinyin, refInfo) {
    if (!rel) return;
    const key = normRel(rel);
    const cleanText = String(text || '').trim();
    if (!entries.has(key)) {
      entries.set(key, {
        file: key,
        lang,
        variant,
        text: cleanText,
        pinyin: String(pinyin || '').trim(),
        syllables: lang === 'zh' ? countZhSyllables(cleanText) : 0,
        refs: [],
      });
    }
    const cur = entries.get(key);
    if (!cur.text && cleanText) {
      cur.text = cleanText;
      if (lang === 'zh') cur.syllables = countZhSyllables(cleanText);
    }
    if (!cur.pinyin && pinyin) cur.pinyin = String(pinyin).trim();
    cur.refs.push(refInfo);
  }

  // 1. ZH content JSONs
  const zhJsonFiles = walk(path.join(root, 'content'))
    .filter((p) => p.endsWith('.json'))
    .filter((p) => {
      const rel = normRel(path.relative(root, p));
      return !rel.startsWith('content/en/') && !rel.startsWith('content/ja/');
    })
    .sort();

  for (const absFile of zhJsonFiles) {
    const relFile = normRel(path.relative(root, absFile));
    const { track, stage } = detectTrackStage(relFile);
    const data = JSON.parse(fs.readFileSync(absFile, 'utf8'));

    if (relFile.endsWith('/words.json')) {
      const list = Array.isArray(data) ? data : data.words || [];
      for (const w of list) {
        if (w.audio) {
          register(w.audio, 'zh', 'normal', w.hanzi, w.pinyin, { kind: 'word', track, stage, file: relFile, id: w.id });
        }
        if (w.audioSlow) {
          register(w.audioSlow, 'zh', 'slow', w.hanzi, w.pinyin, { kind: 'word-slow', track, stage, file: relFile, id: w.id });
        }
        (w.examples || []).forEach((ex, idx) => {
          if (ex.audio) {
            register(ex.audio, 'zh', 'normal', ex.hanzi, ex.pinyin, {
              kind: 'word-example',
              track,
              stage,
              file: relFile,
              id: `${w.id}#ex${idx}`,
              audioSlow: ex.audioSlow || null,
            });
          }
          if (ex.audioSlow) {
            register(ex.audioSlow, 'zh', 'slow', ex.hanzi, ex.pinyin, {
              kind: 'word-example-slow',
              track,
              stage,
              file: relFile,
              id: `${w.id}#ex${idx}`,
            });
          }
        });
      }
    } else if (relFile.endsWith('/readings.json')) {
      for (const r of data) {
        const fullText = (r.paragraphs || []).map((p) => p.hanzi).join(' ');
        if (r.audioFull) {
          register(r.audioFull, 'zh', 'normal', fullText, '', { kind: 'reading-full', track, stage, file: relFile, id: r.id });
        }
        (r.paragraphs || []).forEach((p, idx) => {
          if (p.audio) {
            register(p.audio, 'zh', 'normal', p.hanzi, p.pinyin, {
              kind: 'reading-paragraph',
              track,
              stage,
              file: relFile,
              id: `${r.id}#p${idx}`,
              audioSlow: p.audioSlow || null,
            });
          }
          if (p.audioSlow) {
            register(p.audioSlow, 'zh', 'slow', p.hanzi, p.pinyin, {
              kind: 'reading-paragraph-slow',
              track,
              stage,
              file: relFile,
              id: `${r.id}#p${idx}`,
            });
          }
          if (r.audioSentences?.[idx] && normRel(r.audioSentences[idx]) !== normRel(p.audio)) {
            register(r.audioSentences[idx], 'zh', 'normal', p.hanzi, p.pinyin, {
              kind: 'reading-sentence',
              track,
              stage,
              file: relFile,
              id: `${r.id}#s${idx}`,
            });
          }
        });
      }
    } else if (relFile.endsWith('/lessons.json')) {
      for (const l of data) {
        (l.dialogue || []).forEach((d, idx) => {
          if (d.audio) {
            register(d.audio, 'zh', 'normal', d.hanzi, d.pinyin, {
              kind: 'dialogue',
              track,
              stage,
              file: relFile,
              id: `${l.id}#d${idx}`,
              audioSlow: d.audioSlow || null,
            });
          }
          if (d.audioSlow) {
            register(d.audioSlow, 'zh', 'slow', d.hanzi, d.pinyin, { kind: 'dialogue-slow', track, stage, file: relFile, id: `${l.id}#d${idx}` });
          }
        });
        (l.listeningTracks || []).forEach((t) => {
          if (t.audio) {
            register(t.audio, 'zh', 'normal', t.hanzi, t.pinyin, {
              kind: 'listeningTrack',
              track,
              stage,
              file: relFile,
              id: t.id,
              audioSlow: t.audioSlow || null,
            });
          }
          if (t.audioSlow) {
            register(t.audioSlow, 'zh', 'slow', t.hanzi, t.pinyin, { kind: 'listeningTrack-slow', track, stage, file: relFile, id: t.id });
          }
        });
        (l.patterns || []).forEach((p) => {
          if (p.audio) {
            register(p.audio, 'zh', 'normal', p.exampleHanzi, p.examplePinyin, {
              kind: 'pattern',
              track,
              stage,
              file: relFile,
              id: p.id,
              audioSlow: p.audioSlow || null,
            });
          }
          if (p.audioSlow) {
            register(p.audioSlow, 'zh', 'slow', p.exampleHanzi, p.examplePinyin, { kind: 'pattern-slow', track, stage, file: relFile, id: p.id });
          }
        });
        (l.roleplay || []).forEach((rp, idx) => {
          if (rp.npcAudio) {
            register(rp.npcAudio, 'zh', 'normal', rp.npcHanzi, rp.npcPinyin, {
              kind: 'roleplay-npc',
              track,
              stage,
              file: relFile,
              id: `${l.id}#rp${idx}`,
              audioSlow: rp.npcAudioSlow || null,
            });
          }
          if (rp.npcAudioSlow) {
            register(rp.npcAudioSlow, 'zh', 'slow', rp.npcHanzi, rp.npcPinyin, { kind: 'roleplay-npc-slow', track, stage, file: relFile, id: `${l.id}#rp${idx}` });
          }
          if (rp.replyAudio) {
            register(rp.replyAudio, 'zh', 'normal', rp.expectedHanzi, rp.expectedPinyin, {
              kind: 'roleplay-reply',
              track,
              stage,
              file: relFile,
              id: `${l.id}#rp${idx}`,
              audioSlow: rp.replyAudioSlow || null,
            });
          }
          if (rp.replyAudioSlow) {
            register(rp.replyAudioSlow, 'zh', 'slow', rp.expectedHanzi, rp.expectedPinyin, { kind: 'roleplay-reply-slow', track, stage, file: relFile, id: `${l.id}#rp${idx}` });
          }
        });
        if (l.grammarSpotlight && Array.isArray(l.grammarSpotlight.examples)) {
          l.grammarSpotlight.examples.forEach((ex, ei) => {
            if (ex.audio) {
              register(ex.audio, 'zh', 'normal', ex.hanzi, ex.pinyin, {
                kind: 'grammar-spotlight-example',
                track,
                stage,
                file: relFile,
                id: `${l.id}#gs${ei}`,
                audioSlow: ex.audioSlow || null,
              });
            }
            if (ex.audioSlow) {
              register(ex.audioSlow, 'zh', 'slow', ex.hanzi, ex.pinyin, {
                kind: 'grammar-spotlight-example-slow',
                track,
                stage,
                file: relFile,
                id: `${l.id}#gs${ei}`,
              });
            }
          });
        }
        (l.grammarNotes || []).forEach((g, gi) => {
          (g.examples || []).forEach((ex, ei) => {
            if (ex.audio) {
              register(ex.audio, 'zh', 'normal', ex.hanzi, ex.pinyin, {
                kind: 'grammar-example',
                track,
                stage,
                file: relFile,
                id: `${l.id}#g${gi}-${ei}`,
                audioSlow: ex.audioSlow || null,
              });
            }
            if (ex.audioSlow) {
              register(ex.audioSlow, 'zh', 'slow', ex.hanzi, ex.pinyin, {
                kind: 'grammar-example-slow',
                track,
                stage,
                file: relFile,
                id: `${l.id}#g${gi}-${ei}`,
              });
            }
          });
        });
        for (const arrKey of ['exercises', 'stageTestItems']) {
          for (const ex of l[arrKey] || []) {
            const spoken = ex.audioText || ex.passageHanzi || ex.sentenceHanzi || ex.hanzi || ex.answer || '';
            if (ex.audio) {
              register(ex.audio, 'zh', 'normal', spoken, ex.pinyin, {
                kind: arrKey,
                track,
                stage,
                file: relFile,
                id: ex.id,
                audioSlow: ex.audioSlow || null,
              });
            }
            if (ex.audioSlow) {
              register(ex.audioSlow, 'zh', 'slow', spoken, ex.pinyin, {
                kind: `${arrKey}-slow`,
                track,
                stage,
                file: relFile,
                id: ex.id,
              });
            }
          }
        }
      }
    }
  }

  // 2. Language manifests (zh, zh/slow-manifest.json, en, ja, vi)
  for (const lang of ['zh', 'en', 'ja', 'vi']) {
    const mfPath = path.join(audioDir, lang, 'manifest.json');
    if (fs.existsSync(mfPath)) {
      const mf = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
      for (const [text, rel] of Object.entries(mf)) {
        register(rel, lang, 'normal', text, '', { kind: `${lang}-manifest`, track: 'main', stage: 0, file: `public/audio/${lang}/manifest.json`, id: text });
      }
    }
  }
  const slowMfPath = path.join(audioDir, 'zh', 'slow-manifest.json');
  if (fs.existsSync(slowMfPath)) {
    const smf = JSON.parse(fs.readFileSync(slowMfPath, 'utf8'));
    for (const [text, rel] of Object.entries(smf)) {
      register(rel, 'zh', 'slow', text, '', { kind: 'zh-slow-manifest', track: 'main', stage: 0, file: 'public/audio/zh/slow-manifest.json', id: text });
    }
  }

  const unmappedFiles = allMp3s.filter((rel) => !entries.has(rel));
  const emptyTextFiles = allMp3s.filter((rel) => entries.has(rel) && !entries.get(rel).text);

  const zhEntries = {};
  for (const rel of allMp3s) {
    const e = entries.get(rel);
    if (e && e.lang === 'zh') zhEntries[rel] = e;
  }

  return {
    summary: {
      totalMp3sOnDisk: allMp3s.length,
      mappedTotal: allMp3s.length - unmappedFiles.length,
      unmappedCount: unmappedFiles.length,
      emptyTextCount: emptyTextFiles.length,
      zhFilesCount: Object.keys(zhEntries).length,
      enFilesCount: allMp3s.filter((r) => r.startsWith('audio/en/')).length,
      jaFilesCount: allMp3s.filter((r) => r.startsWith('audio/ja/')).length,
      viFilesCount: allMp3s.filter((r) => r.startsWith('audio/vi/')).length,
    },
    unmappedFiles,
    emptyTextFiles,
    zhEntries,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = buildAudioSourceMap();
  console.log('[audio-source-map] Summary:', JSON.stringify(res.summary, null, 2));
  if (res.unmappedFiles.length > 0) {
    console.error('[audio-source-map] Unmapped sample:', res.unmappedFiles.slice(0, 20));
    process.exitCode = 1;
  }
  const outIdx = process.argv.indexOf('--out');
  if (outIdx !== -1 && process.argv[outIdx + 1]) {
    const outPath = path.resolve(DEFAULT_ROOT, process.argv[outIdx + 1]);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify({ summary: res.summary, zh: res.zhEntries }, null, 2) + '\n', 'utf8');
    console.log(`[audio-source-map] Saved to ${outPath}`);
  }
}
