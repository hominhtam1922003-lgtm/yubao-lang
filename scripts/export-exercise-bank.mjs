/**
 * CLI Xuất Ngân Hàng Bài Tập Kèm Đáp Án & Nguồn Sinh (3 Ngôn Ngữ ZH / EN / JA)
 * phục vụ Vòng Kiểm Nội Dung Hậu Lượt 12 (`DAC-TA-KIEM-NOI-DUNG.md` Mảng (a)).
 *
 * Cách dùng:
 *   npm run audit:export-exercises
 *   node scripts/export-exercise-bank.mjs --out-dir docs/audit/exercise-bank-export --lang all --layer all --seed 20261209 --format both
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = {
    outDir: path.join(ROOT, 'docs', 'audit', 'exercise-bank-export'),
    lang: 'all',
    layer: 'all',
    seed: 20261209,
    format: 'both',
    dynamicLessonsPerTopic: 2,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out-dir' && argv[i + 1]) out.outDir = path.resolve(ROOT, argv[++i]);
    else if (a === '--lang' && argv[i + 1]) out.lang = argv[++i];
    else if (a === '--layer' && argv[i + 1]) out.layer = argv[++i];
    else if (a === '--seed' && argv[i + 1]) out.seed = Number(argv[++i]) || 20261209;
    else if (a === '--format' && argv[i + 1]) out.format = argv[++i];
    else if (a === '--dynamic-lessons' && argv[i + 1]) out.dynamicLessonsPerTopic = Math.max(1, Number(argv[++i]) || 2);
  }
  return out;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const langs = opts.lang === 'all' ? ['zh', 'en', 'ja'] : opts.lang.split(',').map((s) => s.trim()).filter(Boolean);
  const layers = opts.layer === 'all' ? ['static', 'dynamic'] : opts.layer.split(',').map((s) => s.trim()).filter(Boolean);

  const server = await createServer({
    root: ROOT,
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const mod = await server.ssrLoadModule('/src/services/exerciseBankExporter.ts');
    const bundle = mod.exportFullExerciseBank({
      repoRoot: ROOT,
      langs,
      layers,
      seed: opts.seed,
      dynamicLessonsPerTopic: opts.dynamicLessonsPerTopic,
    });

    fs.mkdirSync(opts.outDir, { recursive: true });

    const summary = {
      schemaVersion: bundle.schemaVersion,
      generatedAt: bundle.generatedAt,
      seed: bundle.seed,
      counts: bundle.counts,
      files: [],
    };

    for (const lang of langs) {
      const langItems = bundle.items.filter((i) => i.lang === lang);
      if (opts.format === 'json' || opts.format === 'both') {
        const jsonName = `exercise-bank-${lang}.json`;
        fs.writeFileSync(
          path.join(opts.outDir, jsonName),
          JSON.stringify(
            {
              schemaVersion: bundle.schemaVersion,
              generatedAt: bundle.generatedAt,
              seed: bundle.seed,
              lang,
              total: langItems.length,
              items: langItems,
            },
            null,
            2,
          ),
          'utf8',
        );
        summary.files.push(jsonName);
      }
      if (opts.format === 'md' || opts.format === 'both') {
        const mdName = `exercise-bank-${lang}.md`;
        const md = mod.renderExerciseBankMarkdown(bundle, { langFilter: lang });
        fs.writeFileSync(path.join(opts.outDir, mdName), md, 'utf8');
        summary.files.push(mdName);
      }
    }

    fs.writeFileSync(path.join(opts.outDir, 'exercise-bank-summary.json'), JSON.stringify(summary, null, 2), 'utf8');
    console.log(JSON.stringify({ outDir: path.relative(ROOT, opts.outDir), ...summary }, null, 2));
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error('[export-exercise-bank] Lỗi xuất ngân hàng bài tập:', err);
  process.exit(1);
});
