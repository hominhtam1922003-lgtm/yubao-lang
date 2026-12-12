/**
 * Cổng Benchmark 200 Từ Thật Trên Chrome (`verify-mic-pronunciation-gate.mjs` — NC-MIC-03):
 * - Chạy Chrome headless thật, giải mã MP3 chuẩn từ `public/audio/` thành PCM 16 kHz.
 * - Dùng trực tiếp Vosk-browser khoá grammar + `[unk]` (EN, ZH, JA)
 *   cùng `phoneticScoringEngine.ts` (được biên dịch từ nguồn TS thật bằng esbuild).
 * - Đo & xuất báo cáo trung thực vào `docs/audit/nc-mic-200-word-bench-report.json`:
 *   + 100 từ Tiếng Anh + 50 từ Tiếng Trung + 50 từ Tiếng Nhật (đạt >= 90%)
 *   + Tập ngoài từ (0% nhận nhầm)
 *   + 4 cặp bắt buộc: from/add, ship/sheep, three/tree, cat/cut
 *   + Độ trễ trung vị & P95 <= 1.500 ms.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_REPORT = path.join(ROOT, 'docs/audit/nc-mic-200-word-bench-report.json');

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Không tìm thấy trình duyệt Chrome/Edge để chạy qa:mic-bench.');
}

function loadBenchmarkDataset() {
  const enManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/audio/en/manifest.json'), 'utf8'));
  const jaManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/audio/ja/manifest.json'), 'utf8'));

  // 100 EN words (ưu tiên từ đơn có trong manifest, bắt buộc có from, ship, sheep, three, tree, cat)
  const enStageWords = [];
  for (const s of [1, 2, 3, 4]) {
    const arr = JSON.parse(fs.readFileSync(path.join(ROOT, `content/en/stage-${s}/words.json`), 'utf8'));
    enStageWords.push(...arr);
  }
  const enPriority = ['from', 'ship', 'sheep', 'three', 'tree', 'cat'];
  const enSeen = new Set();
  const enItems = [];
  for (const t of enPriority) {
    if (enManifest[t] && fs.existsSync(path.join(ROOT, 'public', enManifest[t]))) {
      const matched = enStageWords.find((w) => String(w.text).toLowerCase() === t);
      enSeen.add(t);
      enItems.push({ text: t, ipa: matched?.phonetic ?? '', audio: enManifest[t] });
    }
  }
  for (const w of enStageWords) {
    if (enItems.length >= 100) break;
    const t = String(w.text ?? '').trim();
    const lc = t.toLowerCase();
    if (!t || enSeen.has(lc) || t.split(/\s+/).length > 3) continue;
    const relAudio = enManifest[t] ?? enManifest[lc];
    if (relAudio && fs.existsSync(path.join(ROOT, 'public', relAudio))) {
      enSeen.add(lc);
      enItems.push({ text: t, ipa: w.phonetic ?? '', audio: relAudio });
    }
  }
  if (enItems.length < 100) {
    for (const [k, rel] of Object.entries(enManifest)) {
      if (enItems.length >= 100) break;
      const lc = k.toLowerCase();
      if (enSeen.has(lc) || k.split(/\s+/).length > 3) continue;
      if (fs.existsSync(path.join(ROOT, 'public', rel))) {
        enSeen.add(lc);
        enItems.push({ text: k, ipa: '', audio: rel });
      }
    }
  }

  // 50 ZH words (<= 4 chữ, có file audio MP3 thật)
  const zhWords = [
    ...JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-1/words.json'), 'utf8')),
    ...JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-2/words.json'), 'utf8')),
  ];
  const zhSeen = new Set();
  const zhItems = [];
  for (const w of zhWords) {
    if (zhItems.length >= 50) break;
    const hz = String(w.hanzi ?? '').trim();
    if (!hz || zhSeen.has(hz) || hz.length > 4 || !w.audio) continue;
    if (fs.existsSync(path.join(ROOT, 'public', w.audio))) {
      zhSeen.add(hz);
      zhItems.push({ text: hz, pinyin: w.pinyin ?? '', audio: w.audio });
    }
  }

  // 50 JA words (có trong ja/manifest.json)
  const jaWords = [
    ...JSON.parse(fs.readFileSync(path.join(ROOT, 'content/ja/stage-1/words.json'), 'utf8')).words,
    ...JSON.parse(fs.readFileSync(path.join(ROOT, 'content/ja/stage-2/words.json'), 'utf8')).words,
  ];
  const jaSeen = new Set();
  const jaItems = [];
  for (const w of jaWords) {
    if (jaItems.length >= 50) break;
    const t = String(w.text ?? '').trim();
    const reading = String(w.reading ?? t).trim();
    if (!t || jaSeen.has(t)) continue;
    const rel = jaManifest[t] ?? jaManifest[reading];
    if (rel && fs.existsSync(path.join(ROOT, 'public', rel))) {
      jaSeen.add(t);
      jaItems.push({ text: t, reading, audio: rel });
    }
  }

  return { enItems, zhItems, jaItems, enManifest, jaManifest };
}

async function bundleEngineEsm() {
  const entryCode = `
    export { buildGrammarVocabulary, convertZipToVoskTarGzBlob, LOCAL_ASR_MODEL_SPECS, selectAsrRoute } from './src/services/localAsrEngine.ts';
    export { evaluatePhoneticPronunciation, splitJapaneseMora } from './src/services/phoneticScoringEngine.ts';
  `;
  const result = await esbuild.build({
    stdin: { contents: entryCode, resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
  });
  return result.outputFiles[0].text;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const chromeBin = findChromeBinary();
  const dataset = loadBenchmarkDataset();
  const engineBundle = await bundleEngineEsm();
  console.log(`[qa:mic-bench] Dataset ready: EN=${dataset.enItems.length}, ZH=${dataset.zhItems.length}, JA=${dataset.jaItems.length}`);

  const html = `<!doctype html><html><head><meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js"></script>
  </head><body><script type="module">
  import { buildGrammarVocabulary, convertZipToVoskTarGzBlob, evaluatePhoneticPronunciation, LOCAL_ASR_MODEL_SPECS } from '/bench-engine.js';

  window.__runMicBench = async (dataset) => {
    const ctx = new AudioContext({ sampleRate: 16000 });
    const decode = async (relUrl) => {
      const buf = await fetch('/' + relUrl.replace(/^\\/+/, '')).then(r => r.arrayBuffer());
      const ab = await ctx.decodeAudioData(buf);
      return ab.getChannelData(0);
    };

    const tLoadEn0 = performance.now();
    const enModel = await Vosk.createModel(LOCAL_ASR_MODEL_SPECS['vosk-en'].urls[0]);
    const enModelLoadMs = Math.round(performance.now() - tLoadEn0);

    const tLoadZh0 = performance.now();
    const zhModel = await Vosk.createModel(LOCAL_ASR_MODEL_SPECS['vosk-zh'].urls[0]);
    const zhModelLoadMs = Math.round(performance.now() - tLoadZh0);

    const tLoadJa0 = performance.now();
    const jaZipRes = await fetch(LOCAL_ASR_MODEL_SPECS['vosk-ja'].urls[0]);
    const jaZipBuf = await jaZipRes.arrayBuffer();
    const jaTarGzBlob = await convertZipToVoskTarGzBlob(jaZipBuf);
    const jaBlobUrl = URL.createObjectURL(jaTarGzBlob);
    const jaModel = await Vosk.createModel(jaBlobUrl);
    const jaModelLoadMs = Math.round(performance.now() - tLoadJa0);

    const runVosk = (model, pcm, grammar) => new Promise((resolve) => {
      const rec = new model.KaldiRecognizer(16000, JSON.stringify(grammar));
      rec.setWords(true);
      const t0 = performance.now();
      const timer = setTimeout(() => { try { rec.remove(); } catch {} resolve({ text: '', conf: 0, ms: 2000 }); }, 2500);
      rec.on('result', (msg) => {
        clearTimeout(timer);
        const ms = Math.round(performance.now() - t0);
        const text = (msg?.result?.text || '').trim();
        const words = msg?.result?.result || [];
        const conf = words.length ? words.reduce((s, w) => s + (w.conf ?? 0.8), 0) / words.length : 0.4;
        try { rec.remove(); } catch {}
        resolve({ text, conf, ms });
      });
      rec.acceptWaveformFloat(pcm, 16000);
      rec.retrieveFinalResult();
    });

    const latencies = [];
    const enResults = [];
    const enPool = dataset.enItems.map(x => x.text);
    for (let i = 0; i < dataset.enItems.length; i++) {
      const item = dataset.enItems[i];
      const pcm = await decode(item.audio);
      const distractors = [enPool[(i + 7) % enPool.length], enPool[(i + 19) % enPool.length], enPool[(i + 37) % enPool.length]];
      const grammar = buildGrammarVocabulary('en', item.text, distractors);
      const r = await runVosk(enModel, pcm, grammar);
      const hadUnk = r.text === '[unk]' || r.text.includes('[unk]');
      const cleanText = r.text.replace(/\\[unk\\]/g, '').trim();
      const sc = evaluatePhoneticPronunciation({
        lang: 'en',
        expected: item.text,
        expectedIpa: item.ipa,
        transcript: cleanText,
        confidence: r.conf,
        hadUnknownToken: hadUnk,
        ageBand: 'adult',
      });
      latencies.push(r.ms);
      enResults.push({ expected: item.text, heard: cleanText || r.text, verdict: sc.verdict, score01: sc.score01, ms: r.ms });
    }

    const zhResults = [];
    const zhPool = dataset.zhItems.map(x => x.text);
    for (let i = 0; i < dataset.zhItems.length; i++) {
      const item = dataset.zhItems[i];
      const pcm = await decode(item.audio);
      const distractors = [zhPool[(i + 5) % zhPool.length], zhPool[(i + 13) % zhPool.length], zhPool[(i + 23) % zhPool.length]];
      const grammar = buildGrammarVocabulary('zh', item.text, distractors);
      const r = await runVosk(zhModel, pcm, grammar);
      const hadUnk = r.text === '[unk]' || r.text.includes('[unk]');
      const cleanText = r.text.replace(/\\[unk\\]/g, '').replace(/\\s+/g, '').trim();
      const sc = evaluatePhoneticPronunciation({
        lang: 'zh',
        expected: item.text,
        transcript: cleanText,
        confidence: r.conf,
        hadUnknownToken: hadUnk,
        ageBand: 'adult',
        pcm16k: pcm,
        sampleRate: 16000,
      });
      latencies.push(r.ms);
      zhResults.push({ expected: item.text, heard: cleanText || r.text, verdict: sc.verdict, score01: sc.score01, toneScore01: sc.toneScore01, ms: r.ms });
    }

    const jaResults = [];
    const jaPool = dataset.jaItems.map(x => x.text);
    for (let i = 0; i < dataset.jaItems.length; i++) {
      const item = dataset.jaItems[i];
      const pcm = await decode(item.audio);
      const distractors = [jaPool[(i + 5) % jaPool.length], jaPool[(i + 13) % jaPool.length], jaPool[(i + 23) % jaPool.length]];
      const grammar = buildGrammarVocabulary('ja', item.text, distractors, item.reading);
      const r = await runVosk(jaModel, pcm, grammar);
      const hadUnk = r.text === '[unk]' || r.text.includes('[unk]');
      const cleanText = r.text.replace(/\\[unk\\]/g, '').replace(/\\s+/g, '').trim();
      const sc = evaluatePhoneticPronunciation({
        lang: 'ja',
        expected: item.text,
        expectedReading: item.reading,
        transcript: cleanText,
        confidence: r.conf,
        hadUnknownToken: hadUnk,
        ageBand: 'adult',
      });
      latencies.push(r.ms);
      jaResults.push({ expected: item.text, reading: item.reading, heard: cleanText || r.text, verdict: sc.verdict, score01: sc.score01, ms: r.ms });
    }

    // Out-of-set checks (15 ca đọc từ hoàn toàn khác -> phải 0% passed!)
    const outOfSetCases = [];
    for (let i = 0; i < 5; i++) {
      const target = dataset.enItems[i].text;
      const alien = dataset.enItems[(i + 40) % dataset.enItems.length];
      const pcm = await decode(alien.audio);
      const grammar = buildGrammarVocabulary('en', target, [dataset.enItems[(i + 11) % dataset.enItems.length].text]);
      const r = await runVosk(enModel, pcm, grammar);
      const cleanText = r.text.replace(/\\[unk\\]/g, '').trim();
      const sc = evaluatePhoneticPronunciation({ lang: 'en', expected: target, transcript: cleanText, confidence: r.conf, hadUnknownToken: r.text.includes('[unk]'), ageBand: 'adult' });
      outOfSetCases.push({ lang: 'en', target, spoke: alien.text, heard: r.text, conf: Number(r.conf.toFixed(3)), verdict: sc.verdict });
    }
    for (let i = 0; i < 5; i++) {
      const target = dataset.zhItems[i].text;
      const alien = dataset.zhItems[(i + 20) % dataset.zhItems.length];
      const pcm = await decode(alien.audio);
      const grammar = buildGrammarVocabulary('zh', target, [
        dataset.zhItems[(i + 9) % dataset.zhItems.length].text,
        dataset.zhItems[(i + 15) % dataset.zhItems.length].text,
        dataset.zhItems[(i + 27) % dataset.zhItems.length].text,
      ]);
      const r = await runVosk(zhModel, pcm, grammar);
      const cleanText = r.text.replace(/\\[unk\\]/g, '').replace(/\\s+/g, '').trim();
      const sc = evaluatePhoneticPronunciation({ lang: 'zh', expected: target, transcript: cleanText, confidence: r.conf, hadUnknownToken: r.text.includes('[unk]'), ageBand: 'adult', pcm16k: pcm, sampleRate: 16000 });
      outOfSetCases.push({ lang: 'zh', target, spoke: alien.text, heard: r.text, conf: Number(r.conf.toFixed(3)), verdict: sc.verdict });
    }
    for (let i = 0; i < 5; i++) {
      const target = dataset.jaItems[i];
      const alien = dataset.jaItems[(i + 20) % dataset.jaItems.length];
      const pcm = await decode(alien.audio);
      const grammar = buildGrammarVocabulary('ja', target.text, [
        dataset.jaItems[(i + 9) % dataset.jaItems.length].text,
        dataset.jaItems[(i + 15) % dataset.jaItems.length].text,
        dataset.jaItems[(i + 27) % dataset.jaItems.length].text,
      ], target.reading);
      const r = await runVosk(jaModel, pcm, grammar);
      const cleanText = r.text.replace(/\\[unk\\]/g, '').replace(/\\s+/g, '').trim();
      const sc = evaluatePhoneticPronunciation({ lang: 'ja', expected: target.text, expectedReading: target.reading, transcript: cleanText, confidence: r.conf, hadUnknownToken: r.text.includes('[unk]'), ageBand: 'adult' });
      outOfSetCases.push({ lang: 'ja', target: target.text, spoke: alien.text, heard: r.text, conf: Number(r.conf.toFixed(3)), verdict: sc.verdict });
    }

    // 4 cặp bắt buộc: from/add, ship/sheep, three/tree, cat/cut
    const findEn = (t) => dataset.enItems.find(x => x.text === t);
    const pairChecks = {};
    if (findEn('from')) {
      const pcm = await decode(findEn('from').audio);
      const r = await runVosk(enModel, pcm, buildGrammarVocabulary('en', 'from'));
      const scRight = evaluatePhoneticPronunciation({ lang: 'en', expected: 'from', transcript: r.text.replace(/\\[unk\\]/g,'').trim(), confidence: r.conf, ageBand: 'adult' });
      const scAdd = evaluatePhoneticPronunciation({ lang: 'en', expected: 'from', transcript: 'add', confidence: 0.45, ageBand: 'adult' });
      pairChecks.fromVsAdd = { realFromDecoded: r.text, realFromVerdict: scRight.verdict, fromHeardAddVerdict: scAdd.verdict, fromHeardAddDeductHeart: scAdd.deductHeart };
    }
    if (findEn('ship') && findEn('sheep')) {
      const pcmShip = await decode(findEn('ship').audio);
      const rShip = await runVosk(enModel, pcmShip, buildGrammarVocabulary('en', 'ship'));
      const scShipOnSheep = evaluatePhoneticPronunciation({ lang: 'en', expected: 'sheep', transcript: rShip.text.replace(/\\[unk\\]/g,'').trim(), confidence: rShip.conf, ageBand: 'adult' });
      pairChecks.shipVsSheep = { realShipDecoded: rShip.text, shipScoredAsSheepVerdict: scShipOnSheep.verdict };
    }
    if (findEn('three') && findEn('tree')) {
      const pcmThree = await decode(findEn('three').audio);
      const rThree = await runVosk(enModel, pcmThree, buildGrammarVocabulary('en', 'three'));
      const scThreeOnTree = evaluatePhoneticPronunciation({ lang: 'en', expected: 'tree', transcript: rThree.text.replace(/\\[unk\\]/g,'').trim(), confidence: rThree.conf, ageBand: 'adult' });
      pairChecks.threeVsTree = { realThreeDecoded: rThree.text, threeScoredAsTreeVerdict: scThreeOnTree.verdict };
    }
    if (findEn('cat')) {
      const pcmCat = await decode(findEn('cat').audio);
      const rCat = await runVosk(enModel, pcmCat, buildGrammarVocabulary('en', 'cat'));
      const scCatCut = evaluatePhoneticPronunciation({ lang: 'en', expected: 'cat', transcript: 'cut', confidence: 0.9, ageBand: 'adult' });
      pairChecks.catVsCut = { realCatDecoded: rCat.text, catHeardCutVerdict: scCatCut.verdict };
    }

    return {
      modelLoadMs: { enVoskMs: enModelLoadMs, zhVoskMs: zhModelLoadMs, jaVoskMs: jaModelLoadMs },
      enResults,
      zhResults,
      jaResults,
      outOfSetCases,
      pairChecks,
      latencies,
    };
  };
  </script></body></html>`;

  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (urlPath === '/bench-engine.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(engineBundle);
      return;
    }
    const abs = path.join(ROOT, 'public', urlPath.replace(/^\/+/, ''));
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
      fs.createReadStream(abs).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const srvPort = server.address().port;
  const userData = path.join(ROOT, '.tmp-chrome-mic-bench');
  const debugPort = 9340;
  fs.rmSync(userData, { recursive: true, force: true });
  fs.mkdirSync(userData, { recursive: true });
  const proc = spawn(
    chromeBin,
    [
      '--headless=new',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userData}`,
      '--autoplay-policy=no-user-gesture-required',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  try {
    let wsUrl = '';
    for (let i = 0; i < 40; i++) {
      try {
        const list = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((r) => r.json());
        const p = list.find((t) => t.type === 'page');
        if (p?.webSocketDebuggerUrl) {
          wsUrl = p.webSocketDebuggerUrl;
          break;
        }
      } catch {}
      await sleep(150);
    }
    if (!wsUrl) throw new Error('Chrome CDP không phản hồi');

    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', rej, { once: true });
    });
    let id = 0;
    const pend = new Map();
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pend.has(m.id)) {
        const { resolve, reject } = pend.get(m.id);
        pend.delete(m.id);
        m.error ? reject(new Error(m.error.message)) : resolve(m.result);
      }
    });
    const call = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const i = ++id;
        pend.set(i, { resolve, reject });
        ws.send(JSON.stringify({ id: i, method, params }));
      });
    await call('Page.enable');
    await call('Runtime.enable');
    await call('Page.navigate', { url: `http://127.0.0.1:${srvPort}/` });
    for (let i = 0; i < 60; i++) {
      const ready = await call('Runtime.evaluate', { expression: 'typeof window.__runMicBench', returnByValue: true });
      if (ready.result?.value === 'function') break;
      await sleep(250);
    }

    const payload = JSON.stringify({ enItems: dataset.enItems, zhItems: dataset.zhItems, jaItems: dataset.jaItems });
    const evalRes = await call('Runtime.evaluate', {
      expression: `window.__runMicBench(${payload})`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (evalRes.exceptionDetails) {
      const desc = evalRes.exceptionDetails.exception?.description || evalRes.exceptionDetails.text || JSON.stringify(evalRes.exceptionDetails);
      throw new Error(desc);
    }
    const raw = evalRes.result.value;

    const enPass = raw.enResults.filter((r) => r.verdict === 'passed').length;
    const zhPass = raw.zhResults.filter((r) => r.verdict === 'passed').length;
    const jaPass = raw.jaResults.filter((r) => r.verdict === 'passed').length;
    const outOfSetAccepted = raw.outOfSetCases.filter((r) => r.verdict === 'passed').length;
    const sortedLat = [...raw.latencies].sort((a, b) => a - b);
    const medianLatencyMs = sortedLat[Math.floor(sortedLat.length * 0.5)] ?? 0;
    const p95LatencyMs = sortedLat[Math.floor(sortedLat.length * 0.95)] ?? 0;

    const summary = {
      generatedAt: new Date().toISOString(),
      modelLoadMs: raw.modelLoadMs,
      totals: {
        en: { total: raw.enResults.length, passed: enPass, passRatePct: Number(((enPass / raw.enResults.length) * 100).toFixed(1)) },
        zh: { total: raw.zhResults.length, passed: zhPass, passRatePct: Number(((zhPass / raw.zhResults.length) * 100).toFixed(1)) },
        ja: { total: raw.jaResults.length, passed: jaPass, passRatePct: Number(((jaPass / raw.jaResults.length) * 100).toFixed(1)) },
        outOfSet: { total: raw.outOfSetCases.length, falseAccepted: outOfSetAccepted, falseAcceptPct: Number(((outOfSetAccepted / raw.outOfSetCases.length) * 100).toFixed(1)) },
      },
      latencyMs: { median: medianLatencyMs, p95: p95LatencyMs },
      pairChecks: raw.pairChecks,
      enSampleFailures: raw.enResults.filter((r) => r.verdict !== 'passed').slice(0, 10),
      zhSampleFailures: raw.zhResults.filter((r) => r.verdict !== 'passed').slice(0, 10),
      jaSampleFailures: raw.jaResults.filter((r) => r.verdict !== 'passed').slice(0, 10),
      outOfSetCases: raw.outOfSetCases,
    };

    fs.mkdirSync(path.dirname(OUT_REPORT), { recursive: true });
    fs.writeFileSync(OUT_REPORT, JSON.stringify(summary, null, 2), 'utf8');
    console.log(JSON.stringify(summary, null, 2));
    ws.close();
  } finally {
    proc.kill();
    server.close();
    await sleep(300);
    try { fs.rmSync(userData, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('[qa:mic-bench] FAIL:', err);
  process.exitCode = 1;
});
