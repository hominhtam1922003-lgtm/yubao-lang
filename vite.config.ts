import { defineConfig, type Plugin } from 'vite';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CONTENT_VAULT_VER,
  RELEASE_NUM,
  SW_AUDIO_CACHE_NAME,
  SW_CACHE_NAME,
  SW_STROKES_CACHE_NAME,
} from './src/config/releaseVersion';

const YBC_MAGIC = [0x59, 0x42, 0x43, 0x31]; // "YBC1"
const VAULT_SEED = 'yb-atelier-vault-2026-v1';

function deriveStreamByte(pathKey: string, index: number): number {
  const k = `${VAULT_SEED}:${pathKey}`;
  const c1 = k.charCodeAt(index % k.length);
  const c2 = k.charCodeAt((index * 7 + 3) % k.length);
  return ((c1 ^ ((c2 + index * 31) & 0xff)) + ((index * 13) & 0xff)) & 0xff;
}

function sealJsonFileToYbc(relJsonPath: string, jsonText: string): Buffer {
  const raw = Buffer.from(jsonText, 'utf8');
  const out = Buffer.allocUnsafe(YBC_MAGIC.length + raw.length);
  for (let i = 0; i < YBC_MAGIC.length; i++) out[i] = YBC_MAGIC[i];
  const normKey = relJsonPath.replace(/\\/g, '/').replace(/^\/+/, '');
  for (let i = 0; i < raw.length; i++) {
    out[YBC_MAGIC.length + i] = raw[i] ^ deriveStreamByte(normKey, i);
  }
  return out;
}

/**
 * Đóng gói toàn bộ `content/**\/*.json` thành nhị phân `.ybc` chống cào `curl .../words.json`!
 * Không sao chép bất kỳ file `.json` thuần nào vào `dist/content/`.
 */
function sealContentDirSync(srcDir: string, destDir: string, relPrefix = 'content') {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const relChild = `${relPrefix}/${entry.name}`;
    if (entry.isDirectory()) {
      sealContentDirSync(srcPath, path.join(destDir, entry.name), relChild);
    } else if (entry.name.endsWith('.json')) {
      const jsonText = fs.readFileSync(srcPath, 'utf8');
      const sealed = sealJsonFileToYbc(relChild, jsonText);
      const ybcDest = path.join(destDir, entry.name.replace(/\.json$/, '.ybc'));
      fs.writeFileSync(ybcDest, sealed);
    } else {
      fs.copyFileSync(srcPath, path.join(destDir, entry.name));
    }
  }
}

function contentStaticPlugin(base: string): Plugin {
  const contentRoot = path.resolve(__dirname, 'content');
  const prefix = `${base.replace(/\/$/, '')}/content/`;

  return {
    name: 'yubao-lang-content-sealed-vault',
    enforce: 'pre',
    configureServer(server) {
      // Live Neural TTS endpoint (dev server only) — mount trực tiếp tại /api/tts trước SPA fallback
      server.middlewares.use('/api/tts', (req, res) => {
        void (async () => {
          try {
            const rawUrl = req.url || '';
            const qs = rawUrl.includes('?') ? rawUrl.split('?')[1] : '';
            const params = new URLSearchParams(qs);
            const lang = params.get('lang') || 'zh';
            const text = (params.get('text') || '').trim().slice(0, 300);
            if (!text || !['zh', 'en', 'ja'].includes(lang)) {
              res.statusCode = 400;
              res.end('Bad request');
              return;
            }
            const hash = crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
            const cacheDir = path.resolve(__dirname, 'public', 'audio', lang);
            const cacheFile = path.join(cacheDir, `${hash}.mp3`);
            if (fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 200) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'audio/mpeg');
              res.setHeader('Cache-Control', 'public, max-age=86400');
              fs.createReadStream(cacheFile).pipe(res);
              return;
            }
            const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
            const isShortJaKana = lang === 'ja' && /^[\u3040-\u30ff]{1,2}$/.test(text);
            const voice =
              lang === 'en'
                ? 'en-US-AriaNeural'
                : lang === 'ja'
                  ? isShortJaKana
                    ? 'ja-JP-KeitaNeural'
                    : 'ja-JP-NanamiNeural'
                  : 'zh-CN-XiaoxiaoNeural';
            const tts = new MsEdgeTTS();
            await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
            const { audioStream } = tts.toStream(text);
            const chunks: Buffer[] = [];
            for await (const ch of audioStream) chunks.push(Buffer.from(ch));
            const buf = Buffer.concat(chunks);
            if (buf.length < 200) {
              res.statusCode = 502;
              res.end('Empty TTS');
              return;
            }
            fs.mkdirSync(cacheDir, { recursive: true });
            fs.writeFileSync(cacheFile, buf);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'audio/mpeg');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            res.end(buf);
          } catch (err) {
            res.statusCode = 503;
            res.end(`TTS unavailable: ${err instanceof Error ? err.message : String(err)}`);
          }
        })();
      });

      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url || '').split('?')[0];
        if (!reqPath.startsWith(prefix)) return next();
        const rel = decodeURIComponent(reqPath.slice(prefix.length));
        if (rel.includes('..')) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        const isYbc = rel.endsWith('.ybc');
        const diskRel = isYbc ? rel.replace(/\.ybc$/, '.json') : rel;
        const resolved = path.resolve(contentRoot, diskRel);
        const isInsideRoot = resolved === contentRoot || resolved.startsWith(`${contentRoot}${path.sep}`);
        if (!isInsideRoot || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
        if (isYbc) {
          const text = fs.readFileSync(resolved, 'utf8');
          const buf = sealJsonFileToYbc(`content/${diskRel}`, text);
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('X-Robots-Tag', 'noindex, noai');
          res.end(buf);
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('X-Robots-Tag', 'noindex, noai');
        fs.createReadStream(resolved).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve(__dirname, 'dist');
      const targetContent = path.join(outDir, 'content');
      if (fs.existsSync(targetContent)) {
        fs.rmSync(targetContent, { recursive: true, force: true });
      }
      sealContentDirSync(contentRoot, targetContent, 'content');

      // YB-P0-SEC-02: Đóng gói từ điển Trung 6.331 từ sang nhị phân .ybc và xoá file JSON thuần khỏi dist/data/
      const plainDictPath = path.join(outDir, 'data', 'zh-dictionary.json');
      if (fs.existsSync(plainDictPath)) {
        const dictJson = fs.readFileSync(plainDictPath, 'utf8');
        const sealedDict = sealJsonFileToYbc('data/zh-dictionary.json', dictJson);
        fs.writeFileSync(path.join(outDir, 'data', 'zh-dictionary.ybc'), sealedDict);
        fs.unlinkSync(plainDictPath);
        console.log('[Yubao Vault] Sealed dist/data/zh-dictionary.json -> zh-dictionary.ybc (plaintext removed)');
      }

      // Kiểm định tự động chống rò rỉ Gemini API key / hardcoded Google API key vào bundle client (YL-134)
      const assetsDir = path.join(outDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        const allowedFirebaseWebKey = (process.env.VITE_FIREBASE_API_KEY || '').trim();
        const forbidden = [
          /generativelanguage\.googleapis\.com/i,
          /LOCAL_GEMINI_KEYS/,
          /VITE_GEMINI_API_KEY/,
        ];
        for (const f of fs.readdirSync(assetsDir)) {
          if (!f.endsWith('.js')) continue;
          const body = fs.readFileSync(path.join(assetsDir, f), 'utf8');
          for (const rx of forbidden) {
            if (rx.test(body)) {
              throw new Error(`[Yubao Zero-Key Guard] Phát hiện chuỗi nhạy cảm (${rx}) trong bundle client: ${f}`);
            }
          }
          const foundKeys = body.match(/AIza[0-9A-Za-z\-_]{20,}/g) ?? [];
          for (const k of foundKeys) {
            if (!allowedFirebaseWebKey || k !== allowedFirebaseWebKey) {
              throw new Error(`[Yubao Zero-Key Guard] Phát hiện API key không được phép trong bundle client: ${f}`);
            }
          }
        }
      }

      // DT2-045 Build Guard: chuẩn hóa tên file #U<hex>.json (nếu có) và xác thực cây dist/strokes/
      const distStrokes = path.join(outDir, 'strokes');
      if (!fs.existsSync(distStrokes)) {
        throw new Error('[Yubao Stroke Guard] Thiếu thư mục dist/strokes/ sau khi build.');
      }
      const hashURe = /^#U([0-9a-fA-F]{4,6})\.json$/;
      for (const name of fs.readdirSync(distStrokes)) {
        const m = hashURe.exec(name);
        if (m) {
          const decoded = `${String.fromCodePoint(Number.parseInt(m[1], 16))}.json`;
          fs.renameSync(path.join(distStrokes, name), path.join(distStrokes, decoded));
        }
      }
      for (const name of fs.readdirSync(distStrokes)) {
        if (!name.endsWith('.json') || name.includes('#') || Array.from(name.slice(0, -5)).length !== 1) {
          throw new Error(`[Yubao Stroke Guard] Tên file nét chữ không hợp lệ trong dist/strokes/: ${name}`);
        }
      }
      for (const sampleChar of ['一', '水', '专', '仓', '伙', '廴', '瓦', '日']) {
        const samplePath = path.join(distStrokes, `${sampleChar}.json`);
        if (!fs.existsSync(samplePath)) {
          throw new Error(`[Yubao Stroke Guard] Thiếu file nét mẫu trong dist/strokes/: ${sampleChar}.json`);
        }
        const parsed = JSON.parse(fs.readFileSync(samplePath, 'utf8')) as { strokes?: unknown[]; medians?: unknown[] };
        if (!Array.isArray(parsed.strokes) || parsed.strokes.length === 0 || !Array.isArray(parsed.medians)) {
          throw new Error(`[Yubao Stroke Guard] File nét mẫu hỏng JSON trong dist/strokes/: ${sampleChar}.json`);
        }
      }

      // DT2-054 Build Guard: đồng bộ cứng phiên bản Service Worker <-> Content Vault
      const distSwPath = path.join(outDir, 'sw.js');
      if (!fs.existsSync(distSwPath)) {
        throw new Error('[Yubao SW Guard] Thiếu dist/sw.js sau khi build.');
      }
      const swBody = fs.readFileSync(distSwPath, 'utf8');
      if (
        !swBody.includes(`const CACHE_NAME = '${SW_CACHE_NAME}';`) ||
        !swBody.includes(`const STROKES_CACHE = '${SW_STROKES_CACHE_NAME}';`) ||
        !swBody.includes(`const AUDIO_CACHE = '${SW_AUDIO_CACHE_NAME}';`) ||
        !CONTENT_VAULT_VER.endsWith(`-v${RELEASE_NUM}`)
      ) {
        throw new Error(
          `[Yubao SW Guard] Lệch phiên bản giữa public/sw.js và src/config/releaseVersion.ts (expected ${SW_CACHE_NAME}, ${SW_STROKES_CACHE_NAME}, ${SW_AUDIO_CACHE_NAME}, vault=${CONTENT_VAULT_VER}).`,
        );
      }

      // YL-040: Xuất `dist/release-meta.json` đóng dấu commit SHA + hash sw.js/index.html + số đếm tài nguyên
      // để cổng sau deploy & trang `#/status` phát hiện ngay nếu live phục vụ bản cũ hoặc CDN nửa cũ nửa mới.
      const countFilesWithExt = (dir: string, ext: string): number => {
        if (!fs.existsSync(dir)) return 0;
        let total = 0;
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, e.name);
          if (e.isDirectory()) total += countFilesWithExt(p, ext);
          else if (e.name.endsWith(ext)) total += 1;
        }
        return total;
      };
      let commitSha = (process.env.GITHUB_SHA || '').trim();
      if (!commitSha) {
        try {
          commitSha = execSync('git rev-parse HEAD', {
            cwd: __dirname,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
          }).trim();
        } catch {
          // Fallback đọc thẳng .git/HEAD khi máy Windows không có `git` trong PATH
          try {
            const headPath = path.join(__dirname, '.git', 'HEAD');
            if (fs.existsSync(headPath)) {
              const rawHead = fs.readFileSync(headPath, 'utf8').trim();
              if (rawHead.startsWith('ref:')) {
                const refFile = path.join(__dirname, '.git', rawHead.slice(4).trim());
                if (fs.existsSync(refFile)) commitSha = fs.readFileSync(refFile, 'utf8').trim();
              } else if (/^[0-9a-f]{40}$/i.test(rawHead)) {
                commitSha = rawHead;
              }
            }
          } catch {
            // ignore
          }
          if (!commitSha) commitSha = 'local-dev';
        }
      }
      const indexHtmlPath = path.join(outDir, 'index.html');
      const indexBody = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf8') : '';

      // DT2-047 Build Guard: bản build thật bắt buộc có đủ thẻ og:*/twitter:*/apple-touch-icon & không để mồ côi icon-512/og-image
      const requiredHtmlTokens = [
        'property="og:image"',
        'property="og:title"',
        'property="og:description"',
        'name="twitter:card"',
        'name="twitter:image"',
        'rel="apple-touch-icon"',
        'icons/og-yubao-lang.png',
      ];
      for (const tok of requiredHtmlTokens) {
        if (!indexBody.includes(tok)) {
          throw new Error(`[Yubao Asset Guard DT2-047] Thiếu thẻ/tham chiếu bắt buộc trong dist/index.html: ${tok}`);
        }
      }
      const distManifestPath = path.join(outDir, 'manifest.webmanifest');
      if (!fs.existsSync(distManifestPath) || !fs.readFileSync(distManifestPath, 'utf8').includes('icons/icon-512.png')) {
        throw new Error('[Yubao Asset Guard DT2-047] dist/manifest.webmanifest thiếu khai báo icons/icon-512.png.');
      }
      for (const reqIcon of ['og-yubao-lang.png', 'icon-512.png', 'icon-192.png', 'bao-icon.svg']) {
        if (!fs.existsSync(path.join(outDir, 'icons', reqIcon))) {
          throw new Error(`[Yubao Asset Guard DT2-047] Thiếu tệp tài sản trong dist/icons/: ${reqIcon}`);
        }
      }
      const swSha256 = crypto.createHash('sha256').update(swBody).digest('hex');
      const indexSha256 = crypto.createHash('sha256').update(indexBody).digest('hex');
      const shortSha = commitSha.slice(0, 7);
      const releaseId = `${SW_CACHE_NAME}:${shortSha}`;
      const builtAt = new Date().toISOString();

      // YL-118: Xuất `dist/release-manifest.json` gắn chặt nội dung (.ybc) + audio manifest + SW version + index
      // vào một bản phát hành nguyên tử có chữ ký SHA-256 (`bundleDigest`), chặn trạng thái nửa cũ nửa mới.
      const collectHashedEntries = (
        baseDir: string,
        predicate: (relPosix: string) => boolean,
      ): Record<string, { sha256: string; bytes: number }> => {
        const entries: Array<[string, { sha256: string; bytes: number }]> = [];
        const walk = (dir: string) => {
          if (!fs.existsSync(dir)) return;
          for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            const abs = path.join(dir, e.name);
            if (e.isDirectory()) {
              walk(abs);
            } else {
              const relPosix = path.relative(outDir, abs).replace(/\\/g, '/');
              if (predicate(relPosix)) {
                const raw = fs.readFileSync(abs);
                entries.push([
                  relPosix,
                  {
                    sha256: crypto.createHash('sha256').update(raw).digest('hex'),
                    bytes: raw.length,
                  },
                ]);
              }
            }
          }
        };
        walk(baseDir);
        entries.sort(([a], [b]) => a.localeCompare(b));
        return Object.fromEntries(entries);
      };

      const contentFiles = collectHashedEntries(targetContent, (rel) => rel.endsWith('.ybc'));
      const audioManifests = collectHashedEntries(
        path.join(outDir, 'audio'),
        (rel) => rel.endsWith('/manifest.json') || rel === 'audio/manifest.json',
      );
      const digestPayload = {
        releaseId,
        releaseNum: RELEASE_NUM,
        swCacheName: SW_CACHE_NAME,
        strokesCacheName: SW_STROKES_CACHE_NAME,
        audioCacheName: SW_AUDIO_CACHE_NAME,
        contentVaultVer: CONTENT_VAULT_VER,
        assets: {
          sw: { path: 'sw.js', sha256: swSha256 },
          index: { path: 'index.html', sha256: indexSha256 },
        },
        contentFiles,
        audioManifests,
      };
      const bundleDigest = crypto.createHash('sha256').update(JSON.stringify(digestPayload)).digest('hex');

      const releaseManifest = {
        schemaVersion: 1,
        commitSha,
        shortSha,
        builtAt,
        ...digestPayload,
        bundleDigest,
      };
      fs.writeFileSync(
        path.join(outDir, 'release-manifest.json'),
        `${JSON.stringify(releaseManifest, null, 2)}\n`,
        'utf8',
      );

      // Đợt 0 (Cloudflare R2 Audio Offload): loại bỏ 18.264 file .mp3 khỏi dist/audio/ (chỉ giữ manifest.json & f0-contours)
      // để kéo dist/ từ 19.993 xuống ~1.730 file (< 9% trần Cloudflare Pages Free).
      // Rollback khẩn về gói cục bộ chỉ cần đặt VITE_AUDIO_CDN_OFFLOAD=false & VITE_AUDIO_CDN_ORIGIN=local.
      const offloadAudioToR2 = process.env.VITE_AUDIO_CDN_OFFLOAD !== 'false';
      const audioCdnOrigin = offloadAudioToR2
        ? (process.env.VITE_AUDIO_CDN_ORIGIN || 'https://pub-f60deff3353b453b89413d9d226392b1.r2.dev').replace(/\/+$/, '')
        : '';
      let offloadedMp3Count = 0;
      if (offloadAudioToR2) {
        const stripMp3Recursive = (dir: string) => {
          if (!fs.existsSync(dir)) return;
          for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            const p = path.join(dir, e.name);
            if (e.isDirectory()) stripMp3Recursive(p);
            else if (e.name.endsWith('.mp3')) {
              fs.unlinkSync(p);
              offloadedMp3Count += 1;
            }
          }
        };
        stripMp3Recursive(path.join(outDir, 'audio'));
        console.log(
          `[Yubao R2 Audio Offload] Stripped ${offloadedMp3Count} .mp3 files from dist/audio/ -> served via ${audioCdnOrigin}`,
        );
      }

      const releaseMeta = {
        schemaVersion: 1,
        releaseId,
        bundleDigest,
        commitSha,
        shortSha,
        builtAt,
        releaseNum: RELEASE_NUM,
        swCacheName: SW_CACHE_NAME,
        strokesCacheName: SW_STROKES_CACHE_NAME,
        audioCacheName: SW_AUDIO_CACHE_NAME,
        contentVaultVer: CONTENT_VAULT_VER,
        swSha256,
        indexSha256,
        contentYbcCount: countFilesWithExt(targetContent, '.ybc'),
        strokeFilesCount: countFilesWithExt(distStrokes, '.json'),
        audioFilesCount: offloadAudioToR2 ? offloadedMp3Count : countFilesWithExt(path.join(outDir, 'audio'), '.mp3'),
        audioCdnOrigin: audioCdnOrigin || null,
        audioManifestCount: Object.keys(audioManifests).length,
      };
      fs.writeFileSync(path.join(outDir, 'release-meta.json'), `${JSON.stringify(releaseMeta, null, 2)}\n`, 'utf8');

      // YL-119 Cloudflare Pages Guard: trần cứng 20.000 tệp mỗi lần deploy Cloudflare Pages Free
      const countAllFiles = (dir: string): number => {
        if (!fs.existsSync(dir)) return 0;
        let total = 0;
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, e.name);
          if (e.isDirectory()) total += countAllFiles(p);
          else total += 1;
        }
        return total;
      };
      const totalDistFiles = countAllFiles(outDir);
      const CF_PAGES_MAX_FILES = 20000;
      if (totalDistFiles > CF_PAGES_MAX_FILES) {
        throw new Error(
          `[Yubao Cloudflare Pages Guard] dist/ có ${totalDistFiles} tệp, vượt trần ${CF_PAGES_MAX_FILES} tệp của Cloudflare Pages Free!`,
        );
      }
      console.log(`[Yubao Cloudflare Pages Guard] dist/ file count: ${totalDistFiles}/${CF_PAGES_MAX_FILES} (OK)`);
    },
  };
}

export default defineConfig(({ command }) => {
  const isPreview = process.argv.includes('preview');
  const base = command === 'build' || isPreview ? (process.env.VITE_BASE || '/') : '/';
  let pkgVersion = '1.0.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version?: string };
    if (pkg.version) pkgVersion = pkg.version;
  } catch {
    // ignore
  }
  return {
    base,
    define: {
      __YUBAO_APP_VERSION__: JSON.stringify(pkgVersion),
    },
    plugins: [contentStaticPlugin(base)],
    build: {
      outDir: 'dist',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            const norm = id.replace(/\\/g, '/');
            if (
              norm.includes('/node_modules/firebase/firestore') ||
              norm.includes('/node_modules/@firebase/firestore')
            ) {
              return 'vendor-firebase-firestore';
            }
            if (norm.includes('/node_modules/firebase/') || norm.includes('/node_modules/@firebase/')) {
              return 'vendor-firebase-auth';
            }
            if (norm.includes('/node_modules/pinyin-pro/')) {
              return 'vendor-pinyin';
            }
            if (
              norm.includes('/node_modules/hanzi-writer/') ||
              norm.includes('/src/utils/hanziWriterHelper')
            ) {
              return 'vendor-hanzi';
            }
            if (
              norm.includes('/src/data/lang/englishCourse') ||
              norm.includes('/src/data/lang/enSentence') ||
              norm.includes('/src/utils/langPhoneticLookup')
            ) {
              return 'lang-en-data';
            }
            if (
              norm.includes('/src/data/lang/japanese') ||
              norm.includes('/src/data/lang/jaSingle') ||
              norm.includes('/src/utils/japaneseFurigana')
            ) {
              return 'lang-ja-data';
            }
            // Tách rõ phần lõi khởi động nhỏ nhẹ (0 phụ thuộc vòng với shared-study / vendor-pinyin / lang-en / lang-ja).
            if (
              norm.includes('/src/config/') ||
              norm.includes('/src/router.ts') ||
              norm.includes('/src/services/db.ts') ||
              norm.includes('/src/services/srsEngine.ts') ||
              norm.includes('/src/services/storageGuard.ts') ||
              norm.includes('/src/services/trustedClock.ts') ||
              norm.includes('/src/services/authService.ts') ||
              norm.includes('/src/services/appBootstrap.ts') ||
              norm.includes('/src/services/cloudSyncQueue.ts') ||
              norm.includes('/src/services/cacheBudgetManager.ts') ||
              norm.includes('/src/services/audioPlayer.ts') ||
              norm.includes('/src/services/audioUnlock.ts') ||
              norm.includes('/src/services/recorder.ts') ||
              norm.includes('/src/services/swUpdateBanner.ts') ||
              norm.includes('/src/services/ageBandPolicy.ts') ||
              norm.includes('/src/services/progressBackup.ts') ||
              norm.includes('/src/services/langProgressStore.ts') ||
              norm.includes('/src/services/mistakeBank.ts') ||
              norm.includes('/src/services/childComplianceGuard.ts') ||
              norm.includes('/src/services/langSpeech.ts') ||
              norm.includes('/src/services/accessibilityPrefs.ts') ||
              norm.includes('/src/services/platformEnv.ts') ||
              norm.includes('/src/services/nativeShell.ts') ||
              norm.includes('/src/services/nativeUpdater.ts') ||
              norm.includes('/src/services/yubaoScore.ts') ||
              norm.includes('/src/services/yubaoBrain.ts') ||
              norm.includes('/src/services/learningEventIdempotency.ts') ||
              norm.includes('/src/services/yubaoLiveCallService.ts') ||
              norm.includes('/src/services/themeSync.ts') ||
              norm.includes('/src/services/streakDisplayService.ts') ||
              norm.includes('/src/services/safariItpGuard.ts') ||
              norm.includes('/src/services/cdnResilience.ts') ||
              norm.includes('/src/services/cjkFontPolicy.ts') ||
              norm.includes('/src/services/learningPenaltyPolicy.ts') ||
              norm.includes('/src/services/hintPreferenceStore.ts') ||
              norm.includes('/src/services/studyWellnessService.ts') ||
              norm.includes('/src/services/firebaseConfig.ts') ||
              norm.includes('/src/services/securityGuard.ts') ||
              norm.includes('/src/services/localDataCrypto.ts') ||
              norm.includes('/src/services/privacyConsent.ts') ||
              norm.includes('/src/services/fsrsOptimizer.ts') ||
              norm.includes('/src/services/attemptLogCompactor.ts') ||
              norm.includes('/src/services/screenProtection.ts') ||
              norm.includes('/src/services/chunkRecovery.ts') ||
              norm.includes('/src/services/stageUnlockPolicy') ||
              norm.includes('/src/services/parentProfileStore') ||
              norm.includes('/src/services/ageContentGate') ||
              norm.includes('/src/services/contentVault') ||
              norm.includes('/src/services/antiGuessingGuard') ||
              norm.includes('/src/services/weaknessProfile') ||
              norm.includes('/src/services/errorClassifier') ||
              norm.includes('/src/services/distractorDiagnostics') ||
              norm.includes('/src/services/translationGrader') ||
              norm.includes('/src/services/audioQualityAnalyzer') ||
              norm.includes('/src/services/toneF0Core') ||
              norm.includes('/src/services/sessionDraft') ||
              norm.includes('/src/services/studyPrefs') ||
              norm.includes('/src/services/geminiKeyPool') ||
              norm.includes('/src/components/AppShell.ts') ||
              norm.includes('/src/components/LangShell.ts') ||
              norm.includes('/src/components/AuthModal.ts') ||
              norm.includes('/src/components/BrandMark.ts') ||
              norm.includes('/src/components/CloudSyncIndicator.ts') ||
              norm.includes('/src/components/SchoolSwitcher.ts') ||
              norm.includes('/src/components/AppInstallPrompt.ts') ||
              norm.includes('/src/components/YubaoAssistiveCallButton.ts') ||
              norm.includes('/src/components/uiFlags.ts') ||
              norm.includes('/src/components/ParentGateModal') ||
              norm.includes('/src/components/WellnessBreakModal') ||
              norm.includes('/src/components/VoiceConsentModal') ||
              norm.includes('/src/utils/hanziScript') ||
              norm.includes('/src/utils/haptics.ts') ||
              norm.includes('/src/utils/uiIcons.ts') ||
              norm.includes('/src/utils/html.ts')
            ) {
              return 'app-boot';
            }
            // Tách rõ lõi học tập dùng chung khỏi các màn phụ để Path/Lesson KHÔNG kéo các màn phụ (Song/Mock/Profile/Labs)
            if (
              norm.includes('/src/components/WeaknessAdvisorCard') ||
              norm.includes('/src/components/ConfirmActionModal') ||
              norm.includes('/src/components/FreeProductionCard') ||
              norm.includes('/src/components/ListeningCycle4Step') ||
              norm.includes('/src/components/SpeakingMicPanel') ||
              norm.includes('/src/components/SentenceToneBreakdown') ||
              norm.includes('/src/components/SessionDiagnosticSummary') ||
              norm.includes('/src/components/ToneContourSvg') ||
              norm.includes('/src/utils/tileDiff') ||
              norm.includes('/src/utils/vietnameseSearch') ||
              norm.includes('/src/utils/pinyinLookup') ||
              norm.includes('/src/utils/shuffle') ||
              norm.includes('/src/utils/safeConfetti') ||
              norm.includes('/src/data/foundationCourse') ||
              norm.includes('/src/data/vocabConceptSvgs') ||
              norm.includes('/src/data/fluentEmojiIndex') ||
              norm.includes('/src/data/viUiAudioManifest') ||
              norm.includes('/src/data/zhTone3Catalog') ||
              norm.includes('/src/data/lang/englishIpaData') ||
              norm.includes('/src/services/contentLoader') ||
              norm.includes('/src/services/stageChunkLoader') ||
              norm.includes('/src/services/earlyLearnerAdapter') ||
              norm.includes('/src/services/fluentVisualLoader') ||
              norm.includes('/src/services/duoSessionGenerator') ||
              norm.includes('/src/services/langCourseEngine') ||
              norm.includes('/src/services/learningAdvisor') ||
              norm.includes('/src/services/skillBktEngine') ||
              norm.includes('/src/services/candidateRanker') ||
              norm.includes('/src/services/memorySchedulerAdapter') ||
              norm.includes('/src/services/prereqGraph') ||
              norm.includes('/src/services/distractorBalance') ||
              norm.includes('/src/services/sentenceCurriculumGate') ||
              norm.includes('/src/services/toneBreakdown') ||
              norm.includes('/src/services/hanziEngine') ||
              norm.includes('/src/services/nearSynonymEngine') ||
              norm.includes('/src/services/enConceptCrossRef') ||
              norm.includes('/src/services/readingCoverage') ||
              norm.includes('/src/services/retentionCheck14Day') ||
              norm.includes('/src/services/promptFirstFeedback') ||
              norm.includes('/src/services/attemptLogService') ||
              norm.includes('/src/services/childCopyAdapter') ||
              norm.includes('/src/services/foundationProgress') ||
              norm.includes('/src/services/sessionTimerService') ||
              norm.includes('/src/services/speechScore') ||
              norm.includes('/src/services/phoneticScoringEngine') ||
              norm.includes('/src/services/aiTutorService') ||
              norm.includes('/src/services/parentWorksheet') ||
              norm.includes('/src/services/pinyinEngine') ||
              norm.includes('/src/services/referencePeaksLoader') ||
              norm.includes('/src/services/extensiveListeningCoverage') ||
              norm.includes('/src/services/prebakedTraps')
            ) {
              return 'shared-study';
            }
            // Chia 3 nhóm màn phụ tải lười thuần UI (0 phụ thuộc vòng chéo, giữ dist/ < 20.000 file Cloudflare Pages Free)
            if (
              norm.includes('/src/screens/StoriesScreen') ||
              norm.includes('/src/screens/LangStoriesScreen') ||
              norm.includes('/src/screens/RadioScreen') ||
              norm.includes('/src/screens/LangRadioScreen') ||
              norm.includes('/src/screens/SongLabScreen') ||
              norm.includes('/src/data/songCatalog')
            ) {
              return 'screens-media';
            }
            if (
              norm.includes('/src/screens/HanziLabScreen') ||
              norm.includes('/src/screens/PinyinLabScreen') ||
              norm.includes('/src/screens/FoundationLessonScreen') ||
              norm.includes('/src/screens/MockTestScreen') ||
              norm.includes('/src/screens/AiTutorScreen') ||
              norm.includes('/src/screens/MatchMadnessScreen') ||
              norm.includes('/src/screens/LangMatchMadnessScreen') ||
              norm.includes('/src/screens/ReviewScreen') ||
              norm.includes('/src/services/mockExamGenerator')
            ) {
              return 'screens-labs';
            }
            if (
              norm.includes('/src/screens/PrivacyScreen') ||
              norm.includes('/src/screens/TermsScreen') ||
              norm.includes('/src/screens/ForParentsScreen') ||
              norm.includes('/src/screens/ParentAreaScreen') ||
              norm.includes('/src/screens/StatusScreen') ||
              norm.includes('/src/screens/DownloadAppScreen') ||
              norm.includes('/src/screens/NativeAuthBridgeScreen') ||
              norm.includes('/src/screens/LeaderboardScreen') ||
              norm.includes('/src/screens/ProfileScreen') ||
              norm.includes('/src/screens/OnboardingScreen')
            ) {
              return 'screens-account';
            }
            return undefined;
          },
        },
      },
    },
  };
});
