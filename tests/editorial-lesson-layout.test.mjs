import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const toc=read('src/book/TableOfContentsSpread.tsx'),lesson=read('src/book/LessonSpread.tsx'),css=read('src/book/mocThuExperience.css');
test('Editorial TOC uses one number and saved-resume evidence, never leaks hidden lesson words',()=>{
 const section=toc.slice(toc.indexOf('visibleLessons.map((lesson)'),toc.indexOf('<div className="bk-pager">',toc.indexOf('visibleLessons.map((lesson)')));
 assert.match(section,/savedResume\.lesson\?\.id === lesson\.id/);
 assert.match(section,/isActive \|\| \(isAvailable && hasSavedResume\)/);
 assert.match(section,/hasSavedResume \? <><BookMarked size=\{14\} \/> Tiếp tục<\/> : <><Play size=\{14\} \/> Bắt đầu/);
 assert.match(section,/lesson\.w\.every\(id => learned\.has\(id\)\) && \(lockKind === 'available'\|\|isDone&&curriculumStatus\.donorIssue\(lesson\)\)/);
 // Evaluate the actual merged visibility predicate, preserving donor's
 // grandfathered learned history without exposing any unlearned vocabulary.
 const expression=section.match(/const exposeVocabulary = ([^;]+);/)?.[1];assert(expression);
 const visible=new Function('lesson','learned','lockKind','isDone','curriculumStatus','return Boolean('+expression+');');
 for(const fullyLearned of [false,true])for(const kind of ['available','prerequisite','review-required','upcoming'])for(const done of [false,true])for(const donorIssue of [false,true]){
   const actual=visible({w:['a','b']},new Set(fullyLearned?['a','b']:['a']),kind,done,{donorIssue:()=>donorIssue});
   assert.equal(actual,fullyLearned&&(kind==='available'||done&&donorIssue),JSON.stringify({fullyLearned,kind,done,donorIssue}));
 }
 assert.match(section,/hasHiddenReason = lockKind === 'review-required' \|\| lockKind === 'prerequisite'/);
 assert.match(section,/curriculumStatus\.donorIssue\(lesson\) \? 'Cần thêm từ liên quan đã học'/);
 assert.match(section,/exposeVocabulary \? lesson\.w\.join\(' · '\) :/);
 assert.doesNotMatch(section,/Mở bài để bắt đầu học|từ · Bài #/);
 assert.match(section,/data-status=\{st\}/);assert.match(section,/onClick=\{\(\) => handleLessonRowClick\(lesson\)\}/);
});
test('Locked tabs and fasttrack retain existing action gates, with distinct visible status',()=>{
 const tabs=lesson.slice(lesson.indexOf('className="bk-word-tabs"'),lesson.indexOf('data-testid="requested-word-gated"'));
 assert.match(tabs,/const locked = !canSelectStudyWord\(idx\)/);
 assert.match(tabs,/disabled=\{locked\}/);
 assert.match(tabs,/Chờ lượt/);assert.match(tabs,/exposureSet\.has\(id\) \? id :/);
 assert.match(lesson,/if \(canFastTrack\) setPhase\('ready'\)/);
 assert.match(lesson,/disabled=\{!canFastTrack\}/);
 assert.match(lesson,/aria-describedby=\{!canFastTrack \? 'bk-fasttrack-locked-reason'/);
 assert.match(lesson,/Xem bảng tổng hợp · chưa mở/);
});
test('Scoped CSS preserves book art, mobile targets, overflow wrap and reduced motion',()=>{
 const block=css.slice(css.indexOf('/* Editorial reading spread'));
 assert.ok(block.startsWith('/* Editorial reading spread'));
 assert.match(block,/grid-template-columns:minmax\(36px,max-content\) minmax\(0,1fr\) max-content/);
 assert.match(block,/overflow-wrap:anywhere/);assert.match(block,/min-height:44px/);assert.match(block,/min-height:52px/);
 assert.match(block,/justify-content:safe center/);assert.match(block,/@media \(min-width:1101px\)/);
 assert.match(block,/@media \(max-width:650px\)/);assert.match(block,/@media \(prefers-reduced-motion:reduce\)/);
 assert.doesNotMatch(block,/\.mt-tome|\.bk-tome-cover|pointer-events:none|display:none/);
});
test('Route disclosure visible once in both learning routes and per-clip assessment status retained',()=>{
 assert.equal((toc.match(/<CatalogAudioNotice \/>/g)||[]).length,1);
 assert.equal((lesson.match(/<CatalogAudioNotice microphone \/>/g)||[]).length,1);
 assert.match(read('src/book/CatalogAudioNotice.tsx'),/Giọng mẫu do AI tổng hợp \(TTS\), không phải bản thu người thật/);
 assert.match(read('src/book/CatalogAudioNotice.tsx'),/Ghi âm micro là giọng của bạn/);
 assert.match(lesson,/data-testid="audio-machine-reviewed"/);
 assert.match(lesson,/data-testid="tts-restored-learning-only"/);
 assert.match(lesson,/Chỉ dùng để nghe học, chưa chấm nghe\/nói/);
});
test('Locked TOC rows preserve readable status and reason on all three paper tones',()=>{
 const block=css.slice(css.indexOf('/* Locked TOC rows remain clickable'));
 assert.ok(block.startsWith('/* Locked TOC rows remain clickable'));
 assert.match(block,/\.bk-app \.bk-spread:not\(\.is-lesson\) \.bk-lesson-row\.is-locked \{\s*opacity:1;background:var\(--pg-base\)/);
 assert.match(block,/\.bk-lesson-row\.is-locked:hover \{\s*background:var\(--pg-mid\)/);
 assert.match(block,/\.bk-lesson-row\.is-locked \.bk-lesson-gloss \{\s*color:var\(--bk-ink-muted\)/);
 assert.match(block,/\.bk-lesson-row\.is-locked \.bk-lesson-status \{\s*color:var\(--bk-ink-soft\)/);
 const palette=read('src/styles.css').slice(read('src/styles.css').indexOf('/* OPHTHALMIC')>=0?read('src/styles.css').indexOf('/* OPHTHALMIC'):read('src/styles.css').indexOf('OPHTHALMIC EYE-COMFORT'));
 const toneBlocks=[/\.bk-app \{([^}]*--pg-base:[^}]*)\}/,/\.bk-app\[data-paper='sage'\] \{([^}]*)\}/,/\.bk-app\[data-paper='night'\] \{([^}]*)\}/].map(re=>{const m=palette.match(re);assert(m);return m[1];});
 const rgb=h=>h.match(/[\da-f]{2}/ig).map(x=>parseInt(x,16)/255);
 const lum=h=>rgb(h).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
 const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 for(const [i,block] of toneBlocks.entries()){
  const get=token=>{const m=block.match(new RegExp('--'+token+':\\s*(#[\\da-fA-F]{6})'));assert(m,token+':'+i);return m[1];};
  for(const bg of ['pg-base','pg-mid'])for(const fg of ['bk-ink-muted','bk-ink-soft'])assert(ratio(get(bg),get(fg))>=4.5,`contrast ${i} ${bg} ${fg}`);
 }
 // The original functional gate and locked-row explanatory status remain.
 assert.match(toc,/data-lock-kind=\{lockKind\}/);
 assert.match(toc,/Lock size=\{13\}/);
 assert.match(toc,/hasHiddenReason/);
});
