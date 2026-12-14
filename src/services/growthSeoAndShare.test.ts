/**
 * Kiểm định hạ tầng SEO tĩnh (8 trang Landing Hub + sitemap.xml + robots.txt cho Google & AI Search)
 * và công cụ chia sẻ lan truyền 0 đồng (`shareCardGenerator.ts`, chân trang `parentHomeWorksheet.ts`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderPrintableWorksheetHtml } from './parentHomeWorksheet';
import { buildReferralInviteLink, buildReferralShareText } from './shareCardGenerator';

const REPO_ROOT = process.cwd();
const EXPECTED_SLUGS = [
  'hoc-tieng-trung-mien-phi',
  'bang-pinyin-tieng-trung',
  'luyen-viet-han-tu',
  'hoc-tieng-anh-ipa',
  'bang-chu-cai-tieng-nhat',
  'hoc-ngoai-ngu-qua-bai-hat',
  'cham-phat-am-ai-mien-phi',
  'hoc-ngoai-ngu-cho-tre-em',
] as const;

describe('Growth SEO Hubs, AI Search Robots & Free Viral Share Engine', () => {
  it('Đủ 8 trang SEO tĩnh trong public/<slug>/index.html kèm canonical, Course + FAQPage JSON-LD và xuất hiện đầy đủ trong sitemap.xml', () => {
    const sitemap = fs.readFileSync(path.join(REPO_ROOT, 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://yubao.online/</loc>');

    for (const slug of EXPECTED_SLUGS) {
      const filePath = path.join(REPO_ROOT, 'public', slug, 'index.html');
      expect(fs.existsSync(filePath), `Thiếu file SEO tĩnh: ${filePath}`).toBe(true);
      const html = fs.readFileSync(filePath, 'utf8');
      expect(html).toContain(`<link rel="canonical" href="https://yubao.online/${slug}/" />`);
      expect(html).toContain('"@type":"Course"');
      expect(html).toContain('"@type":"FAQPage"');
      expect(html).toContain('"@type":"BreadcrumbList"');
      expect(html).toContain('https://yubao.online/icons/og-yubao-lang.png');
      expect(sitemap).toContain(`<loc>https://yubao.online/${slug}/</loc>`);
    }
  });

  it('robots.txt mở quyền cho AI Search bots đọc trang công khai nhưng vẫn khóa /content/, /audio/, /strokes/', () => {
    const robots = fs.readFileSync(path.join(REPO_ROOT, 'public', 'robots.txt'), 'utf8');
    expect(robots).toContain('User-agent: OAI-SearchBot');
    expect(robots).toContain('User-agent: PerplexityBot');
    expect(robots).toContain('User-agent: ChatGPT-User');
    expect(robots).toContain('Disallow: /content/');
    expect(robots).toContain('Disallow: /audio/');
    expect(robots).toContain('Disallow: /strokes/');
    expect(robots).toContain('Sitemap: https://yubao.online/sitemap.xml');
  });

  it('index.html gắn FAQPage, alternateName và liên kết nội bộ tới 8 chuyên mục học trong <noscript>', () => {
    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    expect(indexHtml).toContain('"@type": "FAQPage"');
    expect(indexHtml).toContain('"alternateName"');
    for (const slug of EXPECTED_SLUGS) {
      expect(indexHtml).toContain(`href="/${slug}/"`);
    }
  });

  it('Link mời bạn & phiếu ôn phụ huynh in giấy gắn nhận diện thương hiệu yubao.online miễn phí', () => {
    expect(buildReferralInviteLink('abc_123')).toBe('https://yubao.online/?ref=abc_123');
    const invite = buildReferralShareText({ learnerName: 'Tâm', streakDays: 7, refCode: 'tam91' });
    expect(invite.url).toBe('https://yubao.online/?ref=tam91');
    expect(invite.text).toContain('miễn phí 100%');
    expect(invite.text).toContain('7 ngày');

    const html = renderPrintableWorksheetHtml({
      profileId: 'p1',
      profileName: 'Bé Minh',
      ageBand: '7-11',
      generatedAtIso: '2026-12-14T00:00:00Z',
      dateLabelVi: '14/12/2026',
      isEmpty: false,
      items: [
        {
          id: 'w1',
          lang: 'zh',
          term: '你好',
          readingOrPhonetic: 'nǐ hǎo',
          meaningVi: 'xin chào',
          source: 'mistake-bank',
          misses: 1,
          promptForChildVi: 'xin chào',
          answerForParentVi: '你好 (nǐ hǎo)',
        },
      ],
      homeActivities: [],
      sourceSummary: { fromMistakeBank: 1, fromFsrsDue: 0, overlapBoth: 0 },
    });
    expect(html).toContain('Yubao Lang (https://yubao.online)');
  });
});
