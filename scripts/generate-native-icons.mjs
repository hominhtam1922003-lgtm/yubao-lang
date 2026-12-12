/**
 * Sinh bộ icon chuẩn xác cho Windows EXE (`src-tauri/icons/`) & Android APK (`android/app/src/main/res/mipmap-*`)
 * từ ảnh gốc `public/icons/icon-512.png` bằng Chrome headless `<canvas>` (0 phụ thuộc thư viện ảnh nặng).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SRC_ICON = path.join(ROOT, 'public/icons/icon-512.png');

function findChrome() {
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
  throw new Error('Không tìm thấy Chrome/Edge để resize icon RGBA.');
}

function buildIcoFromPngFrames(frames) {
  // ICONDIR (6 bytes) + N * ICONDIRENTRY (16 bytes) + PNG payloads
  const headerSize = 6 + frames.length * 16;
  const totalPayload = frames.reduce((s, f) => s + f.png.length, 0);
  const out = Buffer.alloc(headerSize + totalPayload);
  out.writeUInt16LE(0, 0); // reserved
  out.writeUInt16LE(1, 2); // type 1 = ICO
  out.writeUInt16LE(frames.length, 4);

  let offset = headerSize;
  frames.forEach((f, idx) => {
    const entryOff = 6 + idx * 16;
    out[entryOff] = f.size >= 256 ? 0 : f.size;
    out[entryOff + 1] = f.size >= 256 ? 0 : f.size;
    out[entryOff + 2] = 0; // color palette
    out[entryOff + 3] = 0;
    out.writeUInt16LE(1, entryOff + 4); // planes
    out.writeUInt16LE(32, entryOff + 6); // bpp
    out.writeUInt32LE(f.png.length, entryOff + 8);
    out.writeUInt32LE(offset, entryOff + 12);
    f.png.copy(out, offset);
    offset += f.png.length;
  });
  return out;
}

async function renderPngSizesViaChrome(srcDataUrl, specs) {
  const chromeBin = findChrome();
  const html = `<!doctype html><html><body><script>
    window.__resizeAll = (src, specs) => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const out = {};
        for (const sp of specs) {
          const c = document.createElement('canvas');
          c.width = sp.size;
          c.height = sp.size;
          const ctx = c.getContext('2d');
          ctx.clearRect(0, 0, sp.size, sp.size);
          if (sp.circle) {
            ctx.beginPath();
            ctx.arc(sp.size / 2, sp.size / 2, sp.size / 2, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
          }
          const pad = sp.padRatio ? Math.round(sp.size * sp.padRatio) : 0;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, pad, pad, sp.size - pad * 2, sp.size - pad * 2);
          out[sp.key] = c.toDataURL('image/png').split(',')[1];
        }
        resolve(out);
      };
      img.onerror = () => reject(new Error('Không nạp được icon-512.png'));
      img.src = src;
    });
  </script></body></html>`;

  const prof = path.join(ROOT, '.tmp-chrome-icons');
  fs.rmSync(prof, { recursive: true, force: true });
  fs.mkdirSync(prof, { recursive: true });
  const cdpPort = 9480 + Math.floor(Math.random() * 100);
  const proc = spawn(
    chromeBin,
    ['--headless=new', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${prof}`, `data:text/html;charset=utf-8,${encodeURIComponent(html)}`],
    { stdio: 'ignore' },
  );

  try {
    let wsUrl = '';
    for (let i = 0; i < 40; i++) {
      try {
        const list = await fetch(`http://127.0.0.1:${cdpPort}/json/list`).then((r) => r.json());
        const p = list.find((t) => t.type === 'page');
        if (p?.webSocketDebuggerUrl) {
          wsUrl = p.webSocketDebuggerUrl;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 150));
    }
    if (!wsUrl) throw new Error('Chrome CDP không phản hồi khi tạo icon');

    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', rej, { once: true });
    });
    let seq = 0;
    const pend = new Map();
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pend.has(m.id)) {
        const { resolve, reject } = pend.get(m.id);
        pend.delete(m.id);
        m.error ? reject(new Error(m.error.message)) : resolve(m.result);
      }
    });
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++seq;
        pend.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    await send('Runtime.enable');
    for (let i = 0; i < 30; i++) {
      const ready = await send('Runtime.evaluate', { expression: 'typeof window.__resizeAll', returnByValue: true });
      if (ready.result?.value === 'function') break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const res = await send('Runtime.evaluate', {
      expression: `window.__resizeAll(${JSON.stringify(srcDataUrl)}, ${JSON.stringify(specs)})`,
      awaitPromise: true,
      returnByValue: true,
    });
    ws.close();
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result.value;
  } finally {
    proc.kill();
    await new Promise((r) => setTimeout(r, 250));
    try {
      fs.rmSync(prof, { recursive: true, force: true });
    } catch {}
  }
}

async function main() {
  if (!fs.existsSync(SRC_ICON)) throw new Error('Thiếu public/icons/icon-512.png');
  const srcB64 = fs.readFileSync(SRC_ICON).toString('base64');
  const dataUrl = `data:image/png;base64,${srcB64}`;

  const specs = [
    { key: 't32', size: 32 },
    { key: 't48', size: 48 },
    { key: 't128', size: 128 },
    { key: 't256', size: 256 },
    { key: 't512', size: 512 },
    { key: 'mdpi', size: 48 },
    { key: 'hdpi', size: 72 },
    { key: 'xhdpi', size: 96 },
    { key: 'xxhdpi', size: 144 },
    { key: 'xxxhdpi', size: 192 },
    { key: 'mdpi_r', size: 48, circle: true },
    { key: 'hdpi_r', size: 72, circle: true },
    { key: 'xhdpi_r', size: 96, circle: true },
    { key: 'xxhdpi_r', size: 144, circle: true },
    { key: 'xxxhdpi_r', size: 192, circle: true },
    { key: 'mdpi_fg', size: 108, padRatio: 0.16 },
    { key: 'hdpi_fg', size: 162, padRatio: 0.16 },
    { key: 'xhdpi_fg', size: 216, padRatio: 0.16 },
    { key: 'xxhdpi_fg', size: 324, padRatio: 0.16 },
    { key: 'xxxhdpi_fg', size: 432, padRatio: 0.16 },
  ];

  const b64Map = await renderPngSizesViaChrome(dataUrl, specs);
  const buf = (k) => Buffer.from(b64Map[k], 'base64');

  const tauriIconsDir = path.join(ROOT, 'src-tauri/icons');
  fs.mkdirSync(tauriIconsDir, { recursive: true });
  fs.writeFileSync(path.join(tauriIconsDir, '32x32.png'), buf('t32'));
  fs.writeFileSync(path.join(tauriIconsDir, '128x128.png'), buf('t128'));
  fs.writeFileSync(path.join(tauriIconsDir, '128x128@2x.png'), buf('t256'));
  fs.writeFileSync(path.join(tauriIconsDir, 'icon.png'), buf('t512'));
  fs.writeFileSync(
    path.join(tauriIconsDir, 'icon.ico'),
    buildIcoFromPngFrames([
      { size: 32, png: buf('t32') },
      { size: 48, png: buf('t48') },
      { size: 256, png: buf('t256') },
    ]),
  );

  const androidResDir = path.join(ROOT, 'android/app/src/main/res');
  if (fs.existsSync(androidResDir)) {
    for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
      const dir = path.join(androidResDir, `mipmap-${d}`);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'ic_launcher.png'), buf(d));
      fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), buf(`${d}_r`));
      fs.writeFileSync(path.join(dir, 'ic_launcher_foreground.png'), buf(`${d}_fg`));
    }
  }

  console.log(
    JSON.stringify({
      ok: true,
      tauriIcons: ['32x32.png', '128x128.png', '128x128@2x.png', 'icon.png', 'icon.ico'],
      androidMipmapsUpdated: fs.existsSync(androidResDir),
    }),
  );
}

main().catch((err) => {
  console.error('[native:icons] FAIL:', err);
  process.exit(1);
});
