// The official website domain is allowed only in these five inert, reviewed
// index.html metadata lines, at most once each. All other brand/bucket hits
// remain subject to the original audit. CSP independently checks JSON-LD,
// canonical origin, script/network directives and other executable content.
const APPROVED_METADATA_LINES = new Set([
  '    <link rel="canonical" href="https://yubao.online/" />',
  '    <meta property="og:url" content="https://yubao.online/" />',
  '    <meta property="og:image" content="https://yubao.online/images/cover-zh.jpg" />',
  '    <meta name="twitter:image" content="https://yubao.online/images/cover-zh.jpg" />',
  '        "url": "https://yubao.online/",',
]);
export function stripReviewedIndexMetadata(source) {
  const seen = new Set();
  return source.split(/\r?\n/).map(line => {
    if (!APPROVED_METADATA_LINES.has(line) || seen.has(line)) return line;
    seen.add(line);
    return '';
  }).join('\n');
}

// Exactly these literals, in exactly src/core/legacyRecovery.ts only, are
// required for the approved old owner's document path and trusted origin.
const APPROVED_LEGACY_RECOVERY_LINES = new Set([
  "const APPROVED_ORIGIN = 'https://yubao.online';",
  "const BACKUP_COLLECTION = 'yubao_lang';",
]);
export function stripReviewedLegacyRecoveryLiterals(source) {
  const seen=new Set();
  return source.split(/\r?\n/).map(line=>{
    if(!APPROVED_LEGACY_RECOVERY_LINES.has(line)||seen.has(line))return line;
    seen.add(line);return '';
  }).join('\n');
}
