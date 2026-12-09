/**
 * Trình sinh báo cáo bất thường nội dung & Cổng cứng chống tái định danh k-anonymity (`YL-137` / `YL-146`, `SPEC-BOT-LOI.md` §3.3):
 * - Luật cứng chống tái định danh (`YL-137`):
 *   1. Mọi `itemId` có `< 10` người học phân biệt (`distinctLearners < 10`) hoặc `< 30` lượt (`totalAttempts < 30`)
 *      bị LOẠI BỎ HOÀN TOÀN trước khi xuất báo cáo (không bao giờ in `itemId` hay số liệu mẫu nhỏ ra JSON/Markdown).
 *   2. CẤM tuyệt đối mọi bản ghi thuộc hồ sơ trẻ em (`isChildAgeBand === true` hoặc `ageBand` thuộc `4-6`/`7-11`/`12+`)
 *      hoặc chưa bật opt-in riêng (`optIn === false`).
 *   3. CẤM tuyệt đối mọi trường định danh cá nhân / đáp án gõ tự do (`uid`, `email`, `phone`, `learnerName`, `ip`, `freeTextAnswer`...).
 * - Phát hiện câu hỏi hỏng (`D-06` / `YL-146`):
 *   + Gắn cờ đỏ (`RED_FLAG`) khi `observedErrorRate > expectedErrorRate + 0.15` VÀ kiểm định nhị thức một phía `p < 0.01`.
 *
 * Cách dùng:
 *   node scripts/generate-content-anomaly-report.mjs --verify-gate              # chạy trong CI (qa:anonymity)
 *   node scripts/generate-content-anomaly-report.mjs --input <file.json> --out-prefix docs/audit/content-anomaly-YYYY-MM-DD
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

export const MIN_DISTINCT_LEARNERS = 10;
export const MIN_TOTAL_ATTEMPTS = 30;
export const ANOMALY_ERROR_DELTA = 0.15;
export const ANOMALY_P_THRESHOLD = 0.01;

export const FORBIDDEN_PII_FIELDS = new Set([
  'uid',
  'userid',
  'user_id',
  'email',
  'phone',
  'phonenumber',
  'phone_number',
  'learnername',
  'displayname',
  'ip',
  'ipaddress',
  'ip_address',
  'freetextanswer',
  'typedanswer',
  'rawchosentext',
  'audioblob',
]);

const CHILD_AGE_BANDS = new Set(['4-6', '7-11', '12+']);

function findForbiddenKeys(obj, prefix = '', out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => findForbiddenKeys(v, `${prefix}[${i}]`, out));
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    const low = k.toLowerCase();
    const pathKey = prefix ? `${prefix}.${k}` : k;
    if (FORBIDDEN_PII_FIELDS.has(low)) {
      out.push(pathKey);
    }
    if (v && typeof v === 'object') findForbiddenKeys(v, pathKey, out);
  }
  return out;
}

/**
 * Kiểm định 1 bản ghi thống kê ẩn danh trước khi nạp vào bộ tổng hợp (`YL-137` / `DT2-001` / `D-02`).
 */
export function validateAnonymousTelemetryRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { ok: false, reason: 'INVALID_RECORD' };
  }
  if (record.optIn === false) {
    return { ok: false, reason: 'OPT_OUT_REJECTED' };
  }
  if (record.isChildAgeBand === true || CHILD_AGE_BANDS.has(String(record.ageBand ?? ''))) {
    return { ok: false, reason: 'CHILD_PROFILE_BLOCKED' };
  }
  const piiHits = findForbiddenKeys(record);
  if (piiHits.length > 0) {
    return { ok: false, reason: `PII_FIELD_FORBIDDEN:${piiHits.join(',')}` };
  }
  const itemId = String(record.itemId ?? '').trim();
  const cohortHash = String(record.cohortHash ?? '').trim();
  const attempts = Number(record.attempts);
  const wrong = Number(record.wrong);
  const predictedPSum = Number(record.predictedPSum);
  if (!itemId || !cohortHash || !Number.isFinite(attempts) || attempts <= 0) {
    return { ok: false, reason: 'MISSING_REQUIRED_FIELDS' };
  }
  if (!Number.isFinite(wrong) || wrong < 0 || wrong > attempts) {
    return { ok: false, reason: 'INVALID_WRONG_COUNT' };
  }
  if (!Number.isFinite(predictedPSum) || predictedPSum < 0 || predictedPSum > attempts + 1e-6) {
    return { ok: false, reason: 'INVALID_PREDICTED_P_SUM' };
  }
  return { ok: true, reason: null };
}

function logGamma(z) {
  // Lanczos approximation (đủ chính xác ~1e-12 cho kiểm định nhị thức)
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) x += p[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

function erfcApprox(x) {
  // Abramowitz & Stegun 7.1.26 (sai số tối đa 1.5e-7)
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const poly =
    t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erfcPos = poly * Math.exp(-ax * ax);
  return sign < 0 ? 2 - erfcPos : erfcPos;
}

/**
 * Tính p-value một phía P(X >= wrong | X ~ Binomial(n, expectedErrorRate)).
 */
export function computeOneSidedBinomialPValue(wrong, n, expectedErrorRate) {
  const p0 = Math.max(1e-6, Math.min(1 - 1e-6, Number(expectedErrorRate)));
  const k = Math.max(0, Math.min(n, Math.round(wrong)));
  if (n <= 0 || k === 0) return 1;
  if (n <= 200) {
    const logFactN = logGamma(n + 1);
    const logP = Math.log(p0);
    const logQ = Math.log(1 - p0);
    let sum = 0;
    for (let i = k; i <= n; i++) {
      const logTerm = logFactN - logGamma(i + 1) - logGamma(n - i + 1) + i * logP + (n - i) * logQ;
      sum += Math.exp(logTerm);
    }
    return Math.min(1, Math.max(0, sum));
  }
  const mean = n * p0;
  const sd = Math.sqrt(n * p0 * (1 - p0));
  if (sd <= 0) return k > mean ? 0 : 1;
  const z = (k - 0.5 - mean) / sd;
  return Math.min(1, Math.max(0, 0.5 * erfcApprox(z / Math.SQRT2)));
}

/**
 * Xây dựng báo cáo bất thường nội dung có khoá cứng k-anonymity >= 10 người học phân biệt (YL-137).
 */
export function buildContentAnomalyReport(records, options = {}) {
  const minLearners = Math.max(MIN_DISTINCT_LEARNERS, Number(options.minDistinctLearners ?? MIN_DISTINCT_LEARNERS));
  const minAttempts = Math.max(MIN_TOTAL_ATTEMPTS, Number(options.minTotalAttempts ?? MIN_TOTAL_ATTEMPTS));
  const errorDelta = Number(options.errorDelta ?? ANOMALY_ERROR_DELTA);
  const pThreshold = Number(options.pThreshold ?? ANOMALY_P_THRESHOLD);

  let acceptedRecords = 0;
  let rejectedChildOrOptOutCount = 0;
  let rejectedPiiCount = 0;
  let rejectedMalformedCount = 0;

  const grouped = new Map();

  for (const rec of Array.isArray(records) ? records : []) {
    const check = validateAnonymousTelemetryRecord(rec);
    if (!check.ok) {
      if (check.reason === 'CHILD_PROFILE_BLOCKED' || check.reason === 'OPT_OUT_REJECTED') {
        rejectedChildOrOptOutCount += 1;
      } else if (String(check.reason).startsWith('PII_FIELD_FORBIDDEN')) {
        rejectedPiiCount += 1;
      } else {
        rejectedMalformedCount += 1;
      }
      continue;
    }
    acceptedRecords += 1;
    const itemId = String(rec.itemId).trim();
    const cur = grouped.get(itemId) || {
      itemId,
      lang: String(rec.lang ?? 'zh'),
      kind: String(rec.kind ?? 'unknown'),
      learners: new Set(),
      totalAttempts: 0,
      totalWrong: 0,
      predictedPSum: 0,
      diagTagCounts: {},
    };
    cur.learners.add(String(rec.cohortHash).trim());
    cur.totalAttempts += Number(rec.attempts);
    cur.totalWrong += Number(rec.wrong);
    cur.predictedPSum += Number(rec.predictedPSum);
    if (rec.diagTagCounts && typeof rec.diagTagCounts === 'object') {
      for (const [tag, cnt] of Object.entries(rec.diagTagCounts)) {
        const n = Number(cnt);
        if (Number.isFinite(n) && n > 0) {
          cur.diagTagCounts[tag] = (cur.diagTagCounts[tag] || 0) + Math.round(n);
        }
      }
    }
    grouped.set(itemId, cur);
  }

  let suppressedSmallCohortItemsCount = 0;
  let suppressedLowAttemptItemsCount = 0;
  const items = [];

  for (const g of grouped.values()) {
    const distinctLearners = g.learners.size;
    // CỔNG CỨNG YL-137: loại bỏ 100% mục có < 10 người học phân biệt trước khi xuất báo cáo
    if (distinctLearners < minLearners) {
      suppressedSmallCohortItemsCount += 1;
      continue;
    }
    if (g.totalAttempts < minAttempts) {
      suppressedLowAttemptItemsCount += 1;
      continue;
    }

    const observedErrorRate = g.totalWrong / g.totalAttempts;
    const expectedErrorRate = Math.max(0.01, Math.min(0.99, 1 - g.predictedPSum / g.totalAttempts));
    const delta = observedErrorRate - expectedErrorRate;
    const pValue = computeOneSidedBinomialPValue(g.totalWrong, g.totalAttempts, expectedErrorRate);
    const redFlag = delta > errorDelta && pValue < pThreshold;

    items.push({
      itemId: g.itemId,
      lang: g.lang,
      kind: g.kind,
      distinctLearners,
      totalAttempts: g.totalAttempts,
      totalWrong: g.totalWrong,
      observedErrorRate: Number(observedErrorRate.toFixed(4)),
      expectedErrorRate: Number(expectedErrorRate.toFixed(4)),
      errorDelta: Number(delta.toFixed(4)),
      pValue: Number(pValue.toExponential(3)),
      redFlag,
      diagTagCounts: g.diagTagCounts,
    });
  }

  items.sort((a, b) => Number(b.redFlag) - Number(a.redFlag) || b.errorDelta - a.errorDelta || a.itemId.localeCompare(b.itemId));
  const redFlags = items.filter((x) => x.redFlag);

  return {
    schemaVersion: 1,
    generatedAt: options.generatedAt || new Date().toISOString(),
    kAnonymityPolicy: {
      minDistinctLearners: minLearners,
      minTotalAttempts: minAttempts,
      childProfilesAllowed: false,
      freeTextAnswersAllowed: false,
    },
    summary: {
      acceptedRecords,
      rejectedChildOrOptOutCount,
      rejectedPiiCount,
      rejectedMalformedCount,
      suppressedSmallCohortItemsCount,
      suppressedLowAttemptItemsCount,
      eligibleItemsCount: items.length,
      redFlagsCount: redFlags.length,
    },
    flaggedItemIds: redFlags.map((x) => x.itemId),
    items,
  };
}

export function formatContentAnomalyMarkdown(report) {
  const lines = [
    '# Báo cáo Bất thường Nội dung Ẩn danh (YL-137 / YL-146)',
    '',
    `- **Chính sách k-anonymity:** tối thiểu **${report.kAnonymityPolicy.minDistinctLearners} người học phân biệt** & **${report.kAnonymityPolicy.minTotalAttempts} lượt/mục** (0 hồ sơ trẻ em, 0 chuỗi gõ tự do).`,
    `- **Số mục bị loại do mẫu nhỏ (< ${report.kAnonymityPolicy.minDistinctLearners} người):** ${report.summary.suppressedSmallCohortItemsCount}`,
    `- **Số bản ghi bị chặn (trẻ em/chưa opt-in):** ${report.summary.rejectedChildOrOptOutCount} · **Chặn PII:** ${report.summary.rejectedPiiCount}`,
    `- **Số mục đủ ngưỡng phân tích:** ${report.summary.eligibleItemsCount} · **Cờ đỏ nội dung hỏng:** ${report.summary.redFlagsCount}`,
    '',
    '| itemId | Lang | Người học | Lượt | Tỉ lệ sai | Kỳ vọng IRT | Chênh | p-value | Trạng thái |',
    '|---|---|---:|---:|---:|---:|---:|---:|---|',
  ];
  for (const item of report.items) {
    lines.push(
      `| ${item.itemId} | ${item.lang} | ${item.distinctLearners} | ${item.totalAttempts} | ${(item.observedErrorRate * 100).toFixed(1)}% | ${(item.expectedErrorRate * 100).toFixed(1)}% | +${(item.errorDelta * 100).toFixed(1)}% | ${item.pValue} | ${item.redFlag ? 'RED_FLAG' : 'OK'} |`,
    );
  }
  return `${lines.join('\n')}\n`;
}

/**
 * Cổng CI (`npm run qa:anonymity`):
 * 1. Quét mọi file báo cáo `docs/audit/content-anomaly-*.json` hiện có -> bắt lỗi ngay nếu có mục `< 10` người học hoặc chứa trường PII.
 * 2. Tự kiểm chứng gieo lỗi (1 mục hỏng 15 người, 1 mục mẫu nhỏ 6 người, 1 bản ghi trẻ em, 1 bản ghi lộ PII).
 */
export function verifyAnonymityGate({ root = ROOT } = {}) {
  const auditDir = path.resolve(root, 'docs', 'audit');
  const issues = [];
  let reportsAudited = 0;

  if (fs.existsSync(auditDir)) {
    for (const name of fs.readdirSync(auditDir)) {
      if (!/^content-anomaly-.*\.json$/i.test(name)) continue;
      reportsAudited += 1;
      const full = path.join(auditDir, name);
      try {
        const rep = JSON.parse(fs.readFileSync(full, 'utf8'));
        const piiHits = findForbiddenKeys(rep);
        if (piiHits.length > 0) {
          issues.push({ code: 'REPORT_PII_LEAK', file: name, message: `Báo cáo chứa trường PII bị cấm: ${piiHits.join(', ')}` });
        }
        for (const item of rep?.items ?? []) {
          if (Number(item?.distinctLearners) < MIN_DISTINCT_LEARNERS) {
            issues.push({
              code: 'K_ANONYMITY_VIOLATION',
              file: name,
              itemId: item?.itemId,
              message: `Báo cáo rò rỉ mục mẫu nhỏ (${item?.distinctLearners} < ${MIN_DISTINCT_LEARNERS} người học): ${item?.itemId}`,
            });
          }
        }
      } catch (err) {
        issues.push({ code: 'REPORT_INVALID_JSON', file: name, message: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  // Tự kiểm gieo ca chuẩn từ SPEC-BOT-LOI.md Mục 6 GĐ2.3
  const seeded = [];
  // Item hỏng 15 người / 40 lượt / 85% sai vs 20% kỳ vọng -> PHẢI RED_FLAG
  for (let i = 0; i < 15; i++) {
    const attempts = i < 10 ? 3 : 2;
    const wrong = i < 12 ? attempts : Math.max(0, attempts - 2);
    seeded.push({
      itemId: 'item-broken-15',
      lang: 'zh',
      kind: 'listen-meaning',
      cohortHash: `cohort-adult-${i}`,
      attempts,
      wrong,
      predictedPSum: attempts * 0.8,
      optIn: true,
      isChildAgeBand: false,
      diagTagCounts: { homophone: wrong },
    });
  }
  // Item mẫu nhỏ 6 người / 42 lượt / 95% sai -> PHẢI BỊ LOẠI 100%
  for (let i = 0; i < 6; i++) {
    seeded.push({
      itemId: 'item-small-6',
      lang: 'zh',
      kind: 'meaning-choice',
      cohortHash: `cohort-small-${i}`,
      attempts: 7,
      wrong: 7,
      predictedPSum: 7 * 0.8,
      optIn: true,
      isChildAgeBand: false,
    });
  }
  // Bản ghi trẻ em & bản ghi rò PII -> PHẢI BỊ CHẶN
  seeded.push({
    itemId: 'item-broken-15',
    lang: 'zh',
    cohortHash: 'child-1',
    attempts: 5,
    wrong: 5,
    predictedPSum: 4,
    ageBand: '7-11',
    isChildAgeBand: true,
    optIn: true,
  });
  seeded.push({
    itemId: 'item-broken-15',
    lang: 'zh',
    cohortHash: 'pii-1',
    attempts: 5,
    wrong: 5,
    predictedPSum: 4,
    email: 'leak@example.com',
    optIn: true,
  });

  const selfReport = buildContentAnomalyReport(seeded);
  const md = formatContentAnomalyMarkdown(selfReport);
  if (!selfReport.flaggedItemIds.includes('item-broken-15')) {
    issues.push({ code: 'SELFTEST_MISSED_RED_FLAG', message: 'Self-test không gắn cờ đỏ cho item hỏng 15 người.' });
  }
  if (selfReport.items.some((x) => x.itemId === 'item-small-6') || md.includes('item-small-6')) {
    issues.push({ code: 'SELFTEST_SMALL_COHORT_LEAK', message: 'Self-test để lọt item mẫu nhỏ (6 người) vào báo cáo.' });
  }
  if (selfReport.summary.rejectedChildOrOptOutCount < 1 || selfReport.summary.rejectedPiiCount < 1) {
    issues.push({ code: 'SELFTEST_PRIVACY_FILTER_FAIL', message: 'Self-test không chặn bản ghi trẻ em hoặc PII.' });
  }

  return {
    ok: issues.length === 0,
    reportsAudited,
    selfTestSummary: selfReport.summary,
    issues,
  };
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === __filename;

if (isMain) {
  if (process.argv.includes('--verify-gate')) {
    const res = verifyAnonymityGate({ root: ROOT });
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) {
      console.error(`[qa:anonymity] FAIL — phát hiện ${res.issues.length} vi phạm k-anonymity/PII.`);
      process.exit(1);
    }
    console.log(`[qa:anonymity] PASS — k-anonymity >= ${MIN_DISTINCT_LEARNERS} người học, 0 rò rỉ PII/mẫu nhỏ.`);
    process.exit(0);
  }

  const getArg = (flag) => {
    const idx = process.argv.indexOf(flag);
    return idx >= 0 ? process.argv[idx + 1] : null;
  };
  const inputPath = getArg('--input');
  if (!inputPath) {
    console.error('Cần truyền --verify-gate hoặc --input <path.json> [--out-prefix <prefix>]');
    process.exit(1);
  }
  const records = JSON.parse(fs.readFileSync(path.resolve(inputPath), 'utf8'));
  const report = buildContentAnomalyReport(records);
  const outPrefix = getArg('--out-prefix');
  if (outPrefix) {
    const absPrefix = path.resolve(outPrefix);
    fs.mkdirSync(path.dirname(absPrefix), { recursive: true });
    fs.writeFileSync(`${absPrefix}.json`, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    fs.writeFileSync(`${absPrefix}.md`, formatContentAnomalyMarkdown(report), 'utf8');
    console.log(`[anomaly-report] Đã xuất ${absPrefix}.json & .md (${report.summary.redFlagsCount} cờ đỏ).`);
  } else {
    console.log(JSON.stringify(report, null, 2));
  }
}
