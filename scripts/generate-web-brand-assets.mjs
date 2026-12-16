/**
 * Sinh bộ nhận diện web chuẩn Google Search & PWA:
 * - `public/favicon.ico` (16x16, 32x32, 48x48 RGBA — Google Favicon Crawler ưu tiên bội số 48px)
 * - `public/icons/icon-48.png`, `public/icons/icon-96.png`
 * - `public/icons/og-yubao-lang.png` (1200x630 sắc nét với logo Y mới + mô tả mới)
 * Dùng Chrome headless `<canvas>` (0 phụ thuộc thư viện ảnh ngoài).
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
  throw new Error('Không tìm thấy Chrome/Edge để sinh favicon & OG image.');
}

function buildIcoFromPngFrames(frames) {
  const headerSize = 6 + frames.length * 16;
  const totalPayload = frames.reduce((s, f) => s + f.png.length, 0);
  const out = Buffer.alloc(headerSize + totalPayload);
  out.writeUInt16LE(0, 0);
  out.writeUInt16LE(1, 2);
  out.writeUInt16LE(frames.length, 4);

  let offset = headerSize;
  frames.forEach((f, idx) => {
    const entryOff = 6 + idx * 16;
    out[entryOff] = f.size >= 256 ? 0 : f.size;
    out[entryOff + 1] = f.size >= 256 ? 0 : f.size;
    out[entryOff + 2] = 0;
    out[entryOff + 3] = 0;
    out.writeUInt16LE(1, entryOff + 4);
    out.writeUInt16LE(32, entryOff + 6);
    out.writeUInt32LE(f.png.length, entryOff + 8);
    out.writeUInt32LE(offset, entryOff + 12);
    f.png.copy(out, offset);
    offset += f.png.length;
  });
  return out;
}

async function renderAssetsViaChrome(srcDataUrl) {
  const chromeBin = findChrome();
  const html = `<!doctype html><html><body><script>
    function roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    window.__renderBrandAssets = (src) => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const out = {};
        for (const sz of [16, 32, 48, 96]) {
          const c = document.createElement('canvas');
          c.width = sz;
          c.height = sz;
          const ctx = c.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, sz, sz);
          out['icon_' + sz] = c.toDataURL('image/png').split(',')[1];
        }

        // OG image 1200x630
        const og = document.createElement('canvas');
        og.width = 1200;
        og.height = 630;
        const g = og.getContext('2d');
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';

        const bgGrad = g.createLinearGradient(0, 0, 1200, 630);
        bgGrad.addColorStop(0, '#EBF3FF');
        bgGrad.addColorStop(0.5, '#F8FAFC');
        bgGrad.addColorStop(1, '#E6FBF3');
        g.fillStyle = bgGrad;
        g.fillRect(0, 0, 1200, 630);

        // Card container
        g.save();
        g.shadowColor = 'rgba(15, 23, 42, 0.08)';
        g.shadowBlur = 40;
        g.shadowOffsetY = 14;
        g.fillStyle = '#FFFFFF';
        roundRect(g, 48, 42, 1104, 546, 36);
        g.fill();
        g.restore();

        g.strokeStyle = 'rgba(15, 23, 42, 0.06)';
        g.lineWidth = 2;
        roundRect(g, 48, 42, 1104, 546, 36);
        g.stroke();

        // Brand Logo left (rounded clip so shadow follows squircle cleanly)
        g.save();
        g.shadowColor = 'rgba(14, 165, 233, 0.30)';
        g.shadowBlur = 28;
        g.shadowOffsetY = 12;
        roundRect(g, 102, 190, 246, 246, 56);
        g.fillStyle = '#0EA5E9';
        g.fill();
        g.restore();
        g.save();
        roundRect(g, 102, 190, 246, 246, 56);
        g.clip();
        g.drawImage(img, 102, 190, 246, 246);
        g.restore();

        // Top pill
        const pillGrad = g.createLinearGradient(396, 134, 796, 134);
        pillGrad.addColorStop(0, '#0F766E');
        pillGrad.addColorStop(1, '#0284C7');
        g.fillStyle = pillGrad;
        roundRect(g, 396, 126, 404, 38, 19);
        g.fill();
        g.fillStyle = '#FFFFFF';
        g.font = '800 16px "Segoe UI", system-ui, sans-serif';
        g.fillText('YUBAO LANG · HỌC NGOẠI NGỮ 4 KỸ NĂNG', 420, 151);

        // Title
        g.fillStyle = '#0F172A';
        g.font = '900 64px "Segoe UI", system-ui, sans-serif';
        g.fillText('Yubao Lang', 396, 244);

        // Subtitle
        g.fillStyle = '#0F766E';
        g.font = '800 24px "Segoe UI", system-ui, sans-serif';
        g.fillText('Học Tiếng Trung · Tiếng Anh · Tiếng Nhật cho người Việt', 396, 294);

        // Feature lines (updated copy - no legacy "4 chặng", YL-042 clean)
        g.fillStyle = '#334155';
        g.font = '600 21px "Segoe UI", system-ui, sans-serif';
        g.fillText('Lộ trình cá nhân hóa 4 kỹ năng · Chấm phát âm & Khẩu hình', 396, 344);
        g.fillText('Ôn tập FSRS · Viết nét Hán tự · 44 âm IPA · Kana & Kanji · SingLab', 396, 378);

        // Pills
        const pills = [
          { text: 'Tiếng Trung · Hán tự', bg: '#ECFDF5', border: '#10B981', fg: '#047857', x: 396, w: 222 },
          { text: 'Tiếng Anh · 44 IPA', bg: '#EFF6FF', border: '#3B82F6', fg: '#1D4ED8', x: 632, w: 204 },
          { text: 'Tiếng Nhật · Kana & Kanji', bg: '#FFF1F2', border: '#F43F5E', fg: '#BE123C', x: 850, w: 258 },
        ];
        for (const p of pills) {
          g.fillStyle = p.bg;
          roundRect(g, p.x, 412, p.w, 46, 23);
          g.fill();
          g.strokeStyle = p.border;
          g.lineWidth = 2;
          roundRect(g, p.x, 412, p.w, 46, 23);
          g.stroke();
          g.fillStyle = p.fg;
          g.font = '800 18px "Segoe UI", system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText(p.text, p.x + p.w / 2, 441);
          g.textAlign = 'left';
        }

        // Footer
        g.fillStyle = '#0F766E';
        g.font = '800 21px "Segoe UI", system-ui, sans-serif';
        g.fillText('yubao.online  •  Miễn phí  •  Không quảng cáo  •  An toàn cho trẻ em', 396, 514);

        out.og_png = og.toDataURL('image/png').split(',')[1];
        resolve(out);
      };
      img.onerror = () => reject(new Error('Không nạp được icon-512.png'));
      img.src = src;
    });
  </script></body></html>`;

  const prof = path.join(ROOT, '.tmp-chrome-brand');
  fs.rmSync(prof, { recursive: true, force: true });
  fs.mkdirSync(prof, { recursive: true });
  const cdpPort = 9510 + Math.floor(Math.random() * 80);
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
    if (!wsUrl) throw new Error('Chrome CDP không phản hồi khi sinh brand assets');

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
      const ready = await send('Runtime.evaluate', { expression: 'typeof window.__renderBrandAssets', returnByValue: true });
      if (ready.result?.value === 'function') break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const res = await send('Runtime.evaluate', {
      expression: `window.__renderBrandAssets(${JSON.stringify(srcDataUrl)})`,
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
  const srcDataUrl = 'data:image/png;base64,' + fs.readFileSync(SRC_ICON).toString('base64');
  const out = await renderAssetsViaChrome(srcDataUrl);

  const p16 = Buffer.from(out.icon_16, 'base64');
  const p32 = Buffer.from(out.icon_32, 'base64');
  const p48 = Buffer.from(out.icon_48, 'base64');
  const p96 = Buffer.from(out.icon_96, 'base64');
  const ogBuf = Buffer.from(out.og_png, 'base64');

  const icoBuf = buildIcoFromPngFrames([
    { size: 16, png: p16 },
    { size: 32, png: p32 },
    { size: 48, png: p48 },
  ]);

  fs.writeFileSync(path.join(ROOT, 'public/favicon.ico'), icoBuf);
  fs.writeFileSync(path.join(ROOT, 'public/icons/icon-48.png'), p48);
  fs.writeFileSync(path.join(ROOT, 'public/icons/icon-96.png'), p96);
  fs.writeFileSync(path.join(ROOT, 'public/icons/og-yubao-lang.png'), ogBuf);

  console.log(
    `OK: favicon.ico (${icoBuf.length}B), icon-48.png (${p48.length}B), icon-96.png (${p96.length}B), og-yubao-lang.png (${ogBuf.length}B)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
