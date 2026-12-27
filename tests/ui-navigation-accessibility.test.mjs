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

// Real server-render of catalog notice in the actual playback surfaces,
// with genuine compiled corpus and empty learner fixture; no playback/network.
test('catalog synthetic disclosure is visible and described on actual lesson tools, TOC panels and podcast',async()=>{
  const {build}=await import('esbuild'),{createRequire}=await import('node:module');
  const {createElement}=await import('react'),{renderToStaticMarkup}=await import('react-dom/server');
  const bundle=await build({stdin:{contents:"export * from './src/book/CatalogAudioNotice';export * from './src/book/LessonSpread';export * from './src/book/TableOfContentsSpread';export * from './src/book/StudyAudioPlayer';export * from './src/core/worldStore';export * from './src/core/profileStore';",resolveDir:process.cwd()},bundle:true,write:false,format:'cjs',platform:'node',jsx:'automatic',external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty'},define:{'import.meta.env.BASE_URL':'"/"'},logLevel:'silent'});
  const module={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),module,module.exports);
  const m=module.exports,corpus=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8')),profile={...m.createDefaultProfile(),lang:'zh'},progress=m.decodeProgressSnapshot({}),evalState=m.evaluateLessons(corpus,progress,profile.lockMode);
  const noop=()=>{},check=html=>{assert.equal((html.match(/\sid="catalog-audio-disclosure"/g)??[]).length,1);assert.match(html,/Giọng mẫu do AI tổng hợp \(TTS\), không phải bản thu người thật/);assert.match(html,/href="\/audio-credits.html"/);assert.match(html,/aria-describedby="catalog-audio-disclosure"/);};
  const notice=renderToStaticMarkup(createElement(m.CatalogAudioNotice,{microphone:true}));assert.match(notice,/Ghi âm micro là giọng của bạn/);
  const first=evalState.nextActiveLesson;assert.ok(first);
  const lessonHtml=renderToStaticMarkup(createElement(m.LessonSpread,{corpus,lesson:first,lessonStatus:'active',progress,profile,prevLesson:null,nextLesson:null,nextLessonUnlocked:false,replayMode:false,forceTeaching:false,requestedWordId:null,onRestartLesson:noop,onComplete:()=>false,onToggleBookmark:noop,onBackToToc:noop,onSelectPaperTone:noop,onTurnToLesson:noop}));
  check(lessonHtml);assert.match(lessonHtml,/Ghi âm micro là giọng của bạn/);assert.match(lessonHtml,/bk-lesson-tools[^>]*aria-describedby="catalog-audio-disclosure"/);
  const props={corpus,evalState,progress,profile,familyProfiles:[],authSession:{user:null,mode:'local-pbkdf2'},boardGradient:'none',onSelectPanel:noop,onUpdateProfile:noop,onSwitchFamilyProfile:noop,onAddFamilyProfile:noop,onImportBackup:noop,onCaptureBackup:()=>null,onRepairAnswer:()=>false,onRecordConfusion:noop,onAuthSuccess:noop,onLogout:async()=>{},onOpenLesson:noop,onOpenPathwayLesson:noop,onStartFromBeginning:noop,onReviewGrade:()=>false,onTopicProgress:noop,onResetProgress:noop,onEraseAllData:noop,onCloseBook:noop,onReturnToShelf:noop,onToggleFoley:noop,onToggleAmbiance:noop,onSelectPaperTone:noop,onNotify:noop};
  for(const activePanel of ['chapters','themes','search','review','exam','blitz','atlas']){
    const html=renderToStaticMarkup(createElement(m.TableOfContentsSpread,{...props,activePanel}));check(html);
    assert.doesNotMatch(html,/Ghi âm micro là giọng của bạn/);
  }
  // All currently active Speechify paths have the already-existing per-atom
  // machine review warning; podcast must use explicit AI/nonhuman wording too.
  const atom=corpus.atoms['什么时候'];assert.match(atom.a,/v=sp-/);assert.equal(atom.audioVerification,'machine-text-verified-needs-human-review');
  const player=renderToStaticMarkup(createElement(m.StudyAudioPlayer,{title:'Synthetic sample',tracks:[{id:'什么时候',atom}],audioBaseUrl:corpus.audioBaseUrl,bcp47:'zh-CN',audioRate:.7}));
  assert.match(player,/Giọng AI \(TTS\), không phải bản thu người thật/);assert.match(player,/aria-describedby="catalog-audio-disclosure"/);
  assert.match(toc,/aria-label=\{\x60Nghe phát âm \$\{atomId\}\x60\}\s+aria-describedby="catalog-audio-disclosure"/);
  assert.equal((toc.match(/aria-label=\{\x60Nghe phát âm \$\{atomId\}\x60\}\s+aria-describedby="catalog-audio-disclosure"/g)??[]).length,2);
});

test('synthetic playback disclosure remains visible on screen but is omitted from the audio-free printed certificate',()=>{
  const from=css.indexOf('@media print {');assert.ok(from>=0);
  const print=css.slice(from,css.indexOf('/* Family profile slot',from));
  assert.match(print,/\.bk-audio-source-note,\s*\.bk-toast,[\s\S]*?display: none !important;/);
  assert.equal((css.match(/\.bk-audio-source-note,/g)??[]).length,1);
  assert.match(css,/\.bk-audio-source-note \{[\s\S]*?font-size: 13px;/);
});
