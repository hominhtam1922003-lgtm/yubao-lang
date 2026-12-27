import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app=fs.readFileSync('src/App.tsx','utf8');
const toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8');
const lesson=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
const css=fs.readFileSync('src/styles.css','utf8');
const shelf=fs.readFileSync('src/book/mocThuExperience.css','utf8');

test('Book route focus is a focusable labelled region and does not steal focus on same route',()=>{
  assert.match(app,/lastFocusedBookRoute = useRef<string \| null>\(null\)/);
  assert.match(app,/previous !== null && previous !== routeFocusKey\) node\.focus\(\)/);
  assert.match(app,/id="main-book-content"[^>]*ref=\{focusBookRoute\}[^>]*tabIndex=\{-1\}[^>]*aria-label=\{routeFocusLabel\}/);
  assert.match(app,/href="#main-book-content"/);
});
test('TOC only offers replay to returning readers, labels filters and announces pagination',()=>{
  assert.match(toc,/totalDone > 0 \|\| Boolean\(savedResume\.lesson \|\| resumeNotice \|\| profile\.lastLessonId\)[\s\S]{0,160}data-testid="btn-study-from-beginning"/);
  assert.match(toc,/aria-label="Tra cứu từ vựng"/);
  assert.match(toc,/role="group" aria-label="Lọc theo tầng bài học"/);
  assert.match(toc,/aria-pressed=\{active\}\s+data-testid=\{`tier-tab-/);
  assert.match(toc,/rightPageRef\.current\?\.focus\(\{ preventScroll: true \}\)/);
  assert.match(toc,/className="bk-page bk-page-right" tabIndex=\{-1\}/);
  assert.match(toc,/aria-live="polite" aria-atomic="true">\s*Mục/);
});
test('One common lesson exit and a truthful disabled fast-track keep the exact learning gate',()=>{
  assert.equal((lesson.match(/data-testid="btn-back-toc"/g)||[]).length,1);
  assert.match(lesson,/className="bk-lesson-tools"[\s\S]{0,300}data-testid="btn-back-toc"/);
  assert.match(app,/sideTabs\.filter\(\(t\) => view !== 'lesson' \|\| t\.id !== 'chapters'\)/);
  assert.match(lesson,/const canFastTrack = lesson\.w\.every\(\(id\) => lockedWords\[id\] \|\| mastered\.has\(id\)\)/);
  assert.match(lesson,/disabled=\{!canFastTrack\}/);
  assert.match(lesson,/aria-describedby=\{!canFastTrack \? 'bk-fasttrack-locked-reason'/);
  assert.match(lesson,/id="bk-fasttrack-locked-reason"/);
});
test('44px primary touch controls and visible focus styling are declared',()=>{
  assert.match(css,/\.bk-app-main:focus-visible/);
  assert.match(css,/\.bk-app \.bk-ring-pill,[\s\S]{0,500}min-height: 44px/);
  assert.match(css,/\.bk-app \.bk-learn-fasttrack \.bk-more-toggle:disabled[\s\S]{0,150}text-decoration: none/);
  assert.match(shelf,/\.mt-library \.mt-tool,[\s\S]{0,150}width: 44px/);
});

test('Public introduction reflects actual local-only website and three-part self-check; email examples are neutral',()=>{
 const readme=fs.readFileSync('README.md','utf8'),cover=fs.readFileSync('src/book/BookCover.tsx','utf8');
 const manifest=JSON.parse(fs.readFileSync('public/data/library-manifest.json','utf8'));
 const exam=fs.readFileSync('src/book/ExamCertPanel.tsx','utf8');
 assert.ok(readme.includes(manifest.totalAtoms.toLocaleString('vi-VN'))&&readme.includes(manifest.totalLessons.toLocaleString('vi-VN')));
 assert.match(readme,/12 câu, chia thành ba nhóm/);assert.match(exam,/12 câu trắc nghiệm, mỗi nhóm 4 câu/);
 assert.match(readme,/không phải đề thi quốc tế hoặc chứng nhận năng lực/);
 assert.match(readme,/không đồng bộ giữa các thiết bị/);assert.match(readme,/không phải tính năng đang hoạt động trên website tĩnh hiện tại/);
 assert.doesNotMatch(readme,/0,00%|4 kỹ năng|Chứng nhận nội bộ|tương tác chính thức/);
 for(const view of [cover,toc]) {assert.match(view,/placeholder="tenban@example\.com"/);assert.doesNotMatch(view,/placeholder="tenban@mocthu\.vn"/);}
 assert.match(toc,/audit: 'Thống kê kho học liệu'/);
});
