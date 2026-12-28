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
 assert.match(cover,/placeholder="tenban@example\.com"/);
 for(const view of [cover,toc])assert.doesNotMatch(view,/placeholder="tenban@mocthu\.vn"/);
 assert.doesNotMatch(toc,/profile-input-email|Email \(tùy chọn\)/);
 assert.match(toc,/profile-account-email/);
 assert.match(toc,/\{authSession\.user\.email\}/);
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


// Execute the actual LessonSpread window-keydown closure with controlled event
// and callback boundaries. No audio, quiz persistence, or learner data.
test('lesson shortcut help isolates underlying lesson actions and disabled next navigation',async()=>{
 const {createRequire}=await import('node:module');
 const ts=createRequire(import.meta.url)('typescript');
function actualCode(text,b) {
 const js=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.None,target:ts.ScriptTarget.ES2022}}).outputText;
 return new Function(...Object.keys(b),js)(...Object.values(b));
}
function keyboardFixture(source,overrides={}) {
 const events=[];let handler;
 class El{constructor(){this.isConnected=true;this.isContentEditable=false;}focus(){events.push('focus');}}
 class Input extends El{};class Textarea extends El{};class Select extends El{};class Button extends El{};
 const q={kind:'hz-to-vi',atomId:'一',atom:{a:'/safe.mp3'},options:[{value:'một',correct:true},{value:'hai',correct:false}]};
 const on=(name)=>(...args)=>events.push([name,...args]);
 const b={phase:'quiz',picked:null,qIdx:0,quizQueue:[q],wrongAttempts:[],lockedWords:{},learnLockOptions:[],selectedIdx:0,lesson:{w:['一']},curAtom:q.atom,curWordId:'一',prevLesson:{id:'prior'},nextLesson:{id:'next'},nextLessonUnlocked:false,justCompleted:false,profile:{audioRate:.7},showKbdSheet:true,
  kbdCloseRef:{current:{focus:on('focusClose')}},window:{addEventListener:(name,f)=>{assert.equal(name,'keydown');handler=f},removeEventListener:()=>{}},useEffect:f=>f(),HTMLElement:El,HTMLInputElement:Input,HTMLTextAreaElement:Textarea,HTMLSelectElement:Select,HTMLButtonElement:Button,
  setShowKbdSheet:on('sheet'),speak:on('speak'),stopPlayAll:on('stopAll'),setSelectedIdx:on('selectedIdx'),setLockWrong:on('lockWrong'),setShowStroke:on('stroke'),corpus:{atoms:{'一':q.atom}},startPractice:on('practice'),setLockedWords:on('lock'),playBookChime:on('chime'),onTurnToLesson:on('turn'),handleSelectQuizOption:on('answer'),advanceQuestion:on('advance'),normalAudioKey:'normal',listeningKey:null,playQuizListening:on('strictListening'),...overrides};
 const pos=source.indexOf('  // Keyboard shortcuts for effortless book navigation'),end=source.indexOf('  const canTurnNext',pos);
 assert(pos>=0&&end>pos);actualCode(source.slice(pos,end),b);assert.equal(typeof handler,'function');
 return {events,Input,Button,close:b.kbdCloseRef.current,press:(key,extra={})=>{let prevented=false;handler({key,target:new El,preventDefault:()=>{prevented=true},...extra});return prevented}};
}

 const cases=[
 ['modal quiz answer',{},'1'],['modal answered quiz advance',{picked:'một'},'Enter'],
 ['modal audio shortcut',{},'r'],['modal lesson navigation',{phase:'learn'},'ArrowLeft'],
 ['locked done Enter',{phase:'done',showKbdSheet:false},'Enter']];
 for(const [name,opts,key] of cases){const f=keyboardFixture(lesson,opts);f.press(key);assert.deepEqual(f.events,[],name);}
 for(const [key,opts,event,expected] of [
 ['1',{showKbdSheet:false},{},'answer'],['Enter',{showKbdSheet:false,picked:'một'},{},'advance'],
 ['r',{showKbdSheet:false},{},'speak'],['ArrowLeft',{showKbdSheet:false,phase:'learn'},{},'turn'],
 ['Enter',{showKbdSheet:false,phase:'done',nextLessonUnlocked:true},{},'turn'],
 ['Escape',{}, {},'sheet'],['?',{}, {},'sheet'],['Tab',{}, {},'focusClose'],['Tab',{}, {shiftKey:true},'focusClose'],['Tab',{}, {repeat:true,shiftKey:true},'focusClose']]){
 const f=keyboardFixture(lesson,opts);f.press(key,event);assert.equal(f.events[0]?.[0],expected,key);
 }
 for(const flags of [{repeat:true},{ctrlKey:true},{metaKey:true},{altKey:true},{isComposing:true},{keyCode:229},{defaultPrevented:true}]){
 const f=keyboardFixture(lesson,{showKbdSheet:false});f.press('1',flags);assert.deepEqual(f.events,[]);
 }
 for(const key of ['1','2','3','4','Enter',' ','r','ArrowLeft','ArrowRight']){
 const f=keyboardFixture(lesson,{showKbdSheet:true,nextLessonUnlocked:true});f.press(key);assert.deepEqual(f.events,[]);
 }
 // Modified native browser chords and composition events must not be captured
 // even by the modal Tab/Escape branches; ordinary and Shift+Tab remain trapped.
 for(const key of ['Tab','Escape','1','ArrowRight','r'])for(const flags of [{ctrlKey:true},{metaKey:true},{altKey:true},{isComposing:true},{keyCode:229},{defaultPrevented:true}]){
   const f=keyboardFixture(lesson);assert.equal(f.press(key,flags),false,key);assert.deepEqual(f.events,[],key);
 }
 // The strict listening helper shares the same modal and native focus guard.
 const listeningQuestion={kind:'listen-to-hz',atomId:'一',atom:{a:'/safe.mp3'},options:[{value:'一',correct:true}]};
 for(const key of ['r',' ']) {
   const f=keyboardFixture(lesson,{quizQueue:[listeningQuestion],listeningKey:'strict-current'});f.press(key);assert.deepEqual(f.events,[]);
   const g=keyboardFixture(lesson,{quizQueue:[listeningQuestion],listeningKey:'strict-current',showKbdSheet:false});g.press(key);assert.deepEqual(g.events,[['strictListening']]);
 }
 const outside=keyboardFixture(lesson);assert.equal(outside.press('Enter',{target:new outside.Button}),true);assert.equal(outside.press(' ',{target:new outside.Button}),true);assert.equal(outside.press('Enter',{target:outside.close}),false);assert.equal(outside.press(' ',{target:outside.close}),false);assert.deepEqual(outside.events,[]);
 const noinput=keyboardFixture(lesson,{showKbdSheet:false});noinput.press('1',{target:new noinput.Input});assert.deepEqual(noinput.events,[]);
 const native=keyboardFixture(lesson,{showKbdSheet:false,phase:'done',nextLessonUnlocked:true});native.press('Enter',{target:new native.Button});assert.deepEqual(native.events,[]);
});

test('shortcut help focus effect focuses close, restores connected invoker, and avoids disconnected route focus',async()=>{
 const {createRequire}=await import('node:module');
 const ts=createRequire(import.meta.url)('typescript');
 const a=lesson.indexOf('  useEffect(() => {\n    if (!showKbdSheet) return;'),z=lesson.indexOf('  const [justCompleted',a);assert.ok(a>=0&&z>a);
 const js=ts.transpileModule(lesson.slice(a,z),{compilerOptions:{module:ts.ModuleKind.None,target:ts.ScriptTarget.ES2022}}).outputText;
 const calls=[];let focusin=null;const doc={activeElement:null,body:{children:[]},addEventListener:(type,f)=>{assert.equal(type,'focusin');focusin=f},removeEventListener:(type,f)=>{assert.equal(type,'focusin');assert.equal(f,focusin);focusin=null}};class El{constructor(name){this.name=name;this.isConnected=true;this.inert=false;this.children=[];this.parentElement=null;}focus(){calls.push(this.name);doc.activeElement=this;focusin?.({target:this})}}
 const link=(parent,...children)=>{parent.children=children;for(const child of children)child.parentElement=parent;};
 const close=new El('close'),previous=new El('invoker'),dialog=new El('dialog'),lessonRoot=new El('lesson'),outerRoot=new El('outer'),external=new El('external'),alreadyInert=new El('already-inert');
 alreadyInert.inert=true;link(dialog,close);link(lessonRoot,previous,alreadyInert,dialog);link(outerRoot,lessonRoot);link(doc.body,outerRoot,external);
 doc.activeElement=previous;let cleanup;
 new Function('useEffect','showKbdSheet','document','kbdCloseRef','kbdDialogRef','HTMLElement',js)(f=>cleanup=f(),true,doc,{current:close},{current:dialog},El);
 assert.equal(previous.inert,true);assert.equal(external.inert,true);assert.equal(alreadyInert.inert,true);assert.equal(dialog.inert,false);assert.equal(close.inert,false);assert.equal(lessonRoot.inert,false);assert.equal(outerRoot.inert,false);
 assert.deepEqual(calls,['close']);assert.equal(doc.activeElement,close);const bg=new El('background');bg.focus();assert.equal(doc.activeElement,close);assert.deepEqual(calls,['close','background','close']);cleanup();assert.equal(focusin,null);assert.deepEqual(calls,['close','background','close','invoker']);assert.equal(previous.inert,false);assert.equal(external.inert,false);assert.equal(alreadyInert.inert,true);
 doc.activeElement=previous;previous.isConnected=false;new Function('useEffect','showKbdSheet','document','kbdCloseRef','kbdDialogRef','HTMLElement',js)(f=>cleanup=f(),true,doc,{current:close},{current:dialog},El);cleanup();assert.deepEqual(calls,['close','background','close','invoker','close']);
 assert.match(lesson,/role="dialog"\s+aria-modal="true"[\s\S]*?ref=\{kbdDialogRef\}[\s\S]*?aria-label="Đóng bảng phím tắt"\s+ref=\{kbdCloseRef\}/);
});


// Actual contextual pane handler: CSS-stacked 641–900 pages both stay visible.
test('contextual study/practice jumps focus and scroll only in the stacked mobile breakpoints',async()=>{
 const {createRequire}=await import('node:module');
 const ts=createRequire(import.meta.url)('typescript');
 const source=lesson;
 const begin=source.indexOf('  const jumpToMobilePane ='),end=source.indexOf('  const [playingAudioKey',begin);
 assert(begin>=0&&end>begin);
 const body=ts.transpileModule(source.slice(begin,end),{compilerOptions:{module:ts.ModuleKind.None,target:ts.ScriptTarget.ES2022}}).outputText;
 const fixture=(width,missingTarget=false,missingMedia=false)=>{
  const calls=[];
  const el=name=>({focus:options=>calls.push(['focus',name,options]),scrollIntoView:options=>calls.push(['scroll',name,options])});
  const window=missingMedia?{}:{matchMedia:s=>({matches:width<=Number(s.match(/max-width: (\d+)/)[1])})};
  const jump=new Function('setMobilePane','window','studyPageRef','practicePageRef',body+'\nreturn jumpToMobilePane;')(
   pane=>calls.push(['pane',pane]),window,{current:missingTarget?null:el('study')},{current:missingTarget?null:el('practice')});
  return{calls,jump};
 };
 for(const width of [320,375,390,430,640,901,1024,1440])for(const pane of ['study','practice']){
  const f=fixture(width);f.jump(pane);assert.deepEqual(f.calls,[['pane',pane]],String(width));
 }
 for(const width of [640.5,641,667,768,844,900])for(const pane of ['study','practice']){
  const f=fixture(width);f.jump(pane);assert.deepEqual(f.calls,[['pane',pane],['focus',pane,{preventScroll:true}],['scroll',pane,{block:'start',inline:'nearest',behavior:'auto'}]],String(width));
 }
 for(const f of [fixture(768,true),fixture(768,false,true)]){f.jump('study');assert.deepEqual(f.calls,[['pane','study']]);}
 assert.match(source,/ref=\{studyPageRef\} tabIndex=\{-1\}/);
 assert.match(source,/ref=\{practicePageRef\} tabIndex=\{-1\}/);
 assert.match(source,/onClick=\{\(\)=>jumpToMobilePane\('practice'\)\}>Sang trang luyện tập/);
 assert.match(source,/data-testid="btn-jump-practice-pane"\s+onClick=\{\(\) => jumpToMobilePane\('practice'\)\}/);
 assert.match(source,/data-testid="btn-jump-study-pane"\s+onClick=\{\(\) => jumpToMobilePane\('study'\)\}/);
 assert.match(source,/data-testid="mobile-tab-study"[\s\S]*?onClick=\{\(\) => setMobilePane\('study'\)\}/);
 assert.match(source,/data-testid="mobile-tab-practice"[\s\S]*?onClick=\{\(\) => setMobilePane\('practice'\)\}/);
});
