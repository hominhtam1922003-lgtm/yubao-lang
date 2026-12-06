import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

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
    configureServer(server) {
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

      // Kiểm định tự động chống rò rỉ Gemini API key / endpoint Google trực tiếp vào bundle client
      const assetsDir = path.join(outDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        const PUBLIC_FIREBASE_WEB_KEY = 'AIzaSyB4NaZJcWGGJuLAa5AizJieIzZ4E7wZqic';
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
            if (k !== PUBLIC_FIREBASE_WEB_KEY) {
              throw new Error(`[Yubao Zero-Key Guard] Phát hiện API key không được phép trong bundle client: ${f}`);
            }
          }
        }
      }
    },
  };
}

export default defineConfig(({ command }) => {
  const isPreview = process.argv.includes('preview');
  const base = command === 'build' || isPreview ? (process.env.VITE_BASE || '/') : '/';
  return {
    base,
    plugins: [contentStaticPlugin(base)],
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
  };
});
