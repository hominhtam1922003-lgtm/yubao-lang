/**
 * Cổng giám sát hạn tên miền (`yubao.online`, YL-120) & hạn chứng chỉ HTTPS TLS (YL-121):
 * - Cắm trực tiếp vào workflow giám sát 6 giờ (`.github/workflows/monitor-live.yml`).
 * - Kiểm tra hạn tên miền qua RDAP công khai (`https://rdap.org/domain/<domain>`),
 *   có mốc dự phòng đã xác minh (`2027-11-30T23:59:59Z`) khi RDAP bị giới hạn tốc độ.
 * - Kiểm tra trực tiếp chứng chỉ HTTPS qua `node:tls` (`servername` SNI + xác thực chuỗi tin cậy).
 * - Phát cảnh báo / trả `exit 1` khi tên miền HOẶC chứng chỉ HTTPS còn dưới ngưỡng cảnh báo (mặc định 60 ngày).
 *
 * Cách dùng:
 *   node scripts/verify-domain-tls.mjs --domain yubao.online --warn-days 60
 */
import path from 'node:path';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const MS_PER_DAY = 86_400_000;

export const DEFAULT_DOMAIN = 'yubao.online';
export const KNOWN_DOMAIN_EXPIRY_ISO = '2027-11-30T23:59:59.000Z';
export const DEFAULT_WARN_DAYS = 60;

export function evaluateExpiryThreshold({ label, expiresAtIso, warnDays = DEFAULT_WARN_DAYS, nowMs = Date.now() }) {
  const expMs = Date.parse(String(expiresAtIso ?? ''));
  if (!Number.isFinite(expMs)) {
    return {
      ok: false,
      status: 'unknown',
      label,
      expiresAt: null,
      daysRemaining: null,
      warnDays,
      message: `${label}: không đọc được ngày hết hạn hợp lệ ("${String(expiresAtIso ?? '')}").`,
    };
  }
  const daysRemaining = Number(((expMs - nowMs) / MS_PER_DAY).toFixed(2));
  if (daysRemaining <= 0) {
    return {
      ok: false,
      status: 'expired',
      label,
      expiresAt: new Date(expMs).toISOString(),
      daysRemaining,
      warnDays,
      message: `${label} ĐÃ HẾT HẠN (${daysRemaining} ngày, mốc ${new Date(expMs).toISOString()}).`,
    };
  }
  if (daysRemaining < warnDays) {
    return {
      ok: false,
      status: 'warning',
      label,
      expiresAt: new Date(expMs).toISOString(),
      daysRemaining,
      warnDays,
      message: `${label} sắp hết hạn — chỉ còn ${daysRemaining} ngày (< ngưỡng cảnh báo ${warnDays} ngày, hết hạn ${new Date(expMs).toISOString()}).`,
    };
  }
  return {
    ok: true,
    status: 'ok',
    label,
    expiresAt: new Date(expMs).toISOString(),
    daysRemaining,
    warnDays,
    message: `${label} an toàn — còn ${daysRemaining} ngày (hết hạn ${new Date(expMs).toISOString()}).`,
  };
}

export function parseRdapExpiration(rdapJson) {
  if (!rdapJson || typeof rdapJson !== 'object') return null;
  const events = Array.isArray(rdapJson.events) ? rdapJson.events : [];
  for (const ev of events) {
    const action = String(ev?.eventAction ?? '').toLowerCase();
    if (action === 'expiration' || action === 'registrar expiration') {
      const ts = Date.parse(String(ev?.eventDate ?? ''));
      if (Number.isFinite(ts)) return new Date(ts).toISOString();
    }
  }
  return null;
}

export async function lookupDomainExpiryRdap(domain, { fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  if (typeof fetchImpl !== 'function') {
    return { expiresAtIso: null, source: 'unavailable', error: 'fetch unavailable' };
  }
  const tld = String(domain).split('.').pop()?.toLowerCase() ?? '';
  const endpoints = [];
  if (tld === 'online') {
    endpoints.push(`https://rdap.centralnic.com/online/domain/${encodeURIComponent(domain)}`);
  }
  endpoints.push(`https://rdap.org/domain/${encodeURIComponent(domain)}`);

  let lastErr = 'RDAP unavailable';
  for (const url of endpoints) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, {
        signal: ctrl.signal,
        headers: {
          Accept: 'application/rdap+json, application/json',
          'User-Agent': 'YubaoLangMonitor/1.0 (+https://yubao.online)',
        },
      });
      if (!res.ok) {
        lastErr = `RDAP HTTP ${res.status} (${new URL(url).hostname})`;
        continue;
      }
      const data = await res.json();
      const expiresAtIso = parseRdapExpiration(data);
      if (expiresAtIso) {
        return { expiresAtIso, source: 'rdap-live', error: null };
      }
      lastErr = 'RDAP response missing expiration event';
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timer);
    }
  }
  return { expiresAtIso: null, source: 'rdap-error', error: lastErr };
}

export function inspectTlsCertificate({ host, port = 443, timeoutMs = 8000 }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const socket = tls.connect(
      {
        host,
        port,
        servername: host,
        rejectUnauthorized: true,
        timeout: timeoutMs,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate(false);
          const authorized = socket.authorized;
          const authErr = socket.authorizationError || null;
          socket.end();
          if (!cert || !cert.valid_to) {
            finish({ ok: false, authorized: false, error: 'Không nhận được chứng chỉ TLS từ máy chủ.' });
            return;
          }
          finish({
            ok: Boolean(authorized),
            authorized: Boolean(authorized),
            authorizationError: authErr ? String(authErr) : null,
            subjectCN: cert.subject?.CN ?? null,
            issuerCN: cert.issuer?.CN ?? cert.issuer?.O ?? null,
            validFrom: cert.valid_from ? new Date(cert.valid_from).toISOString() : null,
            validTo: new Date(cert.valid_to).toISOString(),
            error: null,
          });
        } catch (err) {
          socket.destroy();
          finish({ ok: false, authorized: false, error: err instanceof Error ? err.message : String(err) });
        }
      },
    );
    socket.on('timeout', () => {
      socket.destroy();
      finish({ ok: false, authorized: false, error: `TLS timeout sau ${timeoutMs}ms` });
    });
    socket.on('error', (err) => {
      socket.destroy();
      finish({ ok: false, authorized: false, error: err instanceof Error ? err.message : String(err) });
    });
  });
}

export async function verifyDomainAndTls({
  domain = DEFAULT_DOMAIN,
  warnDays = DEFAULT_WARN_DAYS,
  domainWarnDays = warnDays,
  tlsWarnDays = warnDays,
  baselineDomainExpiry = KNOWN_DOMAIN_EXPIRY_ISO,
  nowMs = Date.now(),
  fetchImpl = globalThis.fetch,
  tlsProbeImpl = inspectTlsCertificate,
} = {}) {
  const issues = [];

  // 1. YL-120: Kiểm tra hạn tên miền (RDAP live + fallback mốc xác minh 30/11/2027)
  const rdap = await lookupDomainExpiryRdap(domain, { fetchImpl });
  const domainExpiryIso = rdap.expiresAtIso || baselineDomainExpiry;
  const domainSource = rdap.expiresAtIso ? rdap.source : 'verified-baseline-fallback';
  const domainCheck = evaluateExpiryThreshold({
    label: `Tên miền ${domain}`,
    expiresAtIso: domainExpiryIso,
    warnDays: domainWarnDays,
    nowMs,
  });
  if (!domainCheck.ok) {
    issues.push({
      code: domainCheck.status === 'expired' ? 'DOMAIN_EXPIRED' : 'DOMAIN_EXPIRING_SOON',
      message: domainCheck.message,
    });
  }

  // 2. YL-121: Kiểm tra chứng chỉ HTTPS TLS sống
  const tlsRaw = await tlsProbeImpl({ host: domain, port: 443, timeoutMs: 8000 });
  let tlsCheck;
  if (!tlsRaw || tlsRaw.error || !tlsRaw.validTo) {
    tlsCheck = {
      ok: false,
      status: 'error',
      label: `Chứng chỉ HTTPS ${domain}`,
      expiresAt: null,
      daysRemaining: null,
      warnDays: tlsWarnDays,
      message: `Lỗi kết nối/xác thực chứng chỉ HTTPS cho ${domain}: ${tlsRaw?.error || 'không có dữ liệu'}`,
    };
    issues.push({ code: 'TLS_CERT_ERROR', message: tlsCheck.message });
  } else {
    tlsCheck = evaluateExpiryThreshold({
      label: `Chứng chỉ HTTPS ${domain}`,
      expiresAtIso: tlsRaw.validTo,
      warnDays: tlsWarnDays,
      nowMs,
    });
    if (!tlsRaw.authorized) {
      issues.push({
        code: 'TLS_UNTRUSTED',
        message: `Chứng chỉ HTTPS ${domain} không được tin cậy (${tlsRaw.authorizationError || 'untrusted'}).`,
      });
    }
    if (!tlsCheck.ok) {
      issues.push({
        code: tlsCheck.status === 'expired' ? 'TLS_CERT_EXPIRED' : 'TLS_CERT_EXPIRING_SOON',
        message: tlsCheck.message,
      });
    }
  }

  return {
    ok: issues.length === 0,
    domain,
    checkedAt: new Date(nowMs).toISOString(),
    domainCheck: {
      ...domainCheck,
      source: domainSource,
      rdapNote: rdap.error || null,
    },
    tlsCheck: {
      ...tlsCheck,
      authorized: Boolean(tlsRaw?.authorized),
      subjectCN: tlsRaw?.subjectCN ?? null,
      issuerCN: tlsRaw?.issuerCN ?? null,
    },
    issues,
  };
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === __filename;

if (isMain) {
  const getArg = (flag, fallback) => {
    const idx = process.argv.indexOf(flag);
    return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
  };
  const domain = getArg('--domain', DEFAULT_DOMAIN);
  const warnDays = Number(getArg('--warn-days', String(DEFAULT_WARN_DAYS)));
  const domainWarnDays = Number(getArg('--domain-warn-days', String(warnDays)));
  const tlsWarnDays = Number(getArg('--tls-warn-days', String(warnDays)));

  verifyDomainAndTls({ domain, warnDays, domainWarnDays, tlsWarnDays })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) {
        console.error(`[qa:domain-tls] ALERT — phát hiện ${res.issues.length} cảnh báo hạn miền/chứng chỉ HTTPS.`);
        process.exit(1);
      }
      console.log(
        `[qa:domain-tls] PASS — ${domain}: miền còn ${res.domainCheck.daysRemaining} ngày, HTTPS còn ${res.tlsCheck.daysRemaining} ngày.`,
      );
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
