import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/progressionPresentation';export * from './src/core/resumeStore';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const snap=(extra={})=>({verifiedAtoms:[],provisionalAtoms:[],demotedAtoms:[],bookmarkedAtoms:[],completedLessonIds:[],reassessedSenseKeys:[],blitzRings:[],fsrsDueByAtom:{},fsrsCardsByAtom:{},xp:123,activeDates:[],todayDate:'',todayLessons:0,todayCompletedIds:[],...extra});
const atom=(t,v,extra={})=>({t,r:1,v,p:v,...extra});
const lesson=(id,t,w,u)=>({id,r:1,t,w,u,tu:u,br:[]});
const a=lesson('unrelated',1,['a'],1),b=lesson('necessary',1,['b','c'],2),target=lesson('saved',2,['bc'],3),broken=lesson('broken',2,['bad'],4);
const d={lang:'en',atoms:{a:atom(1,'a'),b:atom(1,'b'),c:atom(1,'c'),bc:atom(2,'bc',{parts:['b','c']}),bad:atom(2,'bad',{parts:['b','missing']})},lessons:[a,b,target,broken]};
const state=(c,p)=>m.evaluateLessons(c,p,'ring-wave');
const describe=(c,p)=>m.describeCurriculumStatus(c,p,state(c,p),'ring-wave');
test('Saved blocked lesson routes only to actual available constituent lesson, never an earlier unrelated recommendation',()=>{
 const p=snap(),s=describe(d,p),before=JSON.stringify(p);assert.equal(s.nextSafe.id,a.id);
 const saved=m.resolveLastOpenLesson(d,p,state(d,p),target.id);
 assert.equal(saved.blocked.id,target.id);assert.equal(saved.lesson,null);
 const n=s.resumeNotice(saved.blocked);assert.equal(n.kind,'prerequisite');assert.equal(n.foundation.id,b.id);assert.ok(n.route.includes('#2'));assert.ok(!n.route.includes('#1'));
 assert.equal(JSON.stringify(p),before);
 const p2=snap({completedLessonIds:[b.id],verifiedAtoms:['b','c']});
 assert.equal(m.resolveLastOpenLesson(d,p2,state(d,p2),target.id).lesson.id,target.id);assert.equal(describe(d,p2).resumeNotice(target),null);
});
test('Structural uncertainty or unavailable foundation has no invented route; old marker and progress unchanged',()=>{
 const p=snap(),s=describe(d,p),n=s.resumeNotice(broken);assert.equal(n.kind,'review-required');assert.equal(n.foundation,null);assert.match(n.route,/Chưa có đường học đã xác minh/);
 const blockedBase={...d,atoms:{...d.atoms,amb:atom(1,'amb',{senseReview:'needs-character-sense-verification'})},lessons:[a,{...b,w:['b','c','amb']},target,broken]};
 const x=describe(blockedBase,p).resumeNotice(target);assert.equal(x.kind,'prerequisite');assert.equal(x.foundation,null);assert.match(x.route,/Chưa có bài nền tảng/);assert.ok(!x.route.includes('#1'));
 assert.equal(p.xp,123);assert.deepEqual(p.verifiedAtoms,[]);
});
test('Real current ZH data: blocked saved composite points to a genuine constituent, not an unrelated #1',()=>{
 const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));const p=snap(),s=describe(c,p);
 const first=new Set(s.nextSafe.w),l=c.lessons.find(l=>l.t===2&&!m.lessonStructuralIssue(c,l)&&l.w.flatMap(id=>m.exactComponents(c,id)).every(id=>!first.has(id)));
 assert.ok(l);const n=s.resumeNotice(l);assert.ok(n.foundation);assert.notEqual(n.foundation.id,s.nextSafe.id);assert.ok(l.w.flatMap(id=>m.exactComponents(c,id)).some(id=>n.foundation.w.includes(id)));
});
test('History of raw IDs/FSRS/certificate-like records never earns current competencies; verified roots and durable cards counted exactly',()=>{
 const ids=Array.from({length:60},(_,i)=>'w'+i),atoms=Object.fromEntries(ids.map(id=>[id,atom(1,id)]));
 const lessons=Array.from({length:20},(_,i)=>lesson('r'+i,1,ids.slice(i*3,i*3+3),i+1));
 const corpus={lang:'en',atoms,lessons},cards=Object.fromEntries(ids.map(id=>[id,{stability:20}]));
 const forged=snap({verifiedAtoms:ids,completedLessonIds:['fake'],fsrsCardsByAtom:cards});
 const map=Object.fromEntries(m.computeHonestBadges(forged,2,corpus).map(x=>[x.id,x]));
 for(const id of ['first-page','roots-50','durable-20']){assert.equal(map[id].earned,false);assert.equal(map[id].kind,'verified');}
 assert.equal(map['polyglot-2'].kind,'history');assert.equal(map['polyglot-2'].earned,true);assert.match(map['polyglot-2'].descVi,/không phải chứng nhận/);
 const genuine=snap({verifiedAtoms:ids,completedLessonIds:lessons.map(l=>l.id),fsrsCardsByAtom:cards,demotedAtoms:ids.slice(0,12),provisionalAtoms:['w12']});const before=JSON.stringify(genuine);
 const good=Object.fromEntries(m.computeHonestBadges(genuine,2,corpus).map(x=>[x.id,x]));assert.equal(good['first-page'].earned,true);assert.equal(good['roots-50'].earned,false);assert.equal(good['roots-50'].progressLabel,'47/50 từ');assert.equal(good['durable-20'].earned,true);
 const revalidated={...genuine,demotedAtoms:[],provisionalAtoms:[]};assert.equal(m.computeHonestBadges(revalidated,2,corpus).find(x=>x.id==='roots-50').earned,true);
 assert.equal(m.computeHonestBadges(revalidated,2).find(x=>x.id==='roots-50').earned,false);
 assert.equal(JSON.stringify(genuine),before);
});
test('Actual eight books: old claimed IDs without canonical current completion cannot earn verified badges; saved history remains untouched',()=>{
 for(const lang of ['zh','en','en-AU','ja','ko','th','de','fr']){
  const c=JSON.parse(fs.readFileSync('public/data/'+lang+'-world-compiled.json','utf8')),ids=Object.keys(c.atoms).slice(0,60),p=snap({verifiedAtoms:ids,completedLessonIds:['legacy-fake'],fsrsCardsByAtom:Object.fromEntries(ids.map(id=>[id,{stability:40}]))}),before=JSON.stringify(p);
  assert.ok(m.computeHonestBadges(p,2,c).filter(b=>b.kind==='verified').every(b=>!b.earned),lang);assert.equal(JSON.stringify(p),before);
 }
 const ui=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8'),badges=fs.readFileSync('src/book/ErrorRepairAndFamily.tsx','utf8');
 assert.match(ui,/resumeNotice\?\.foundation \?\? curriculumStatus\.nextSafe/);assert.match(ui,/data-kind=\{resumeNotice.kind\}/);assert.match(badges,/data-badge-kind=\{b.kind\}/);assert.match(badges,/computeHonestBadges\(progress, startedBooksCount, corpus\)/);
});

test('Public introduction and collection metadata use one real origin, plain learner-facing wording, and factual counts',()=>{
 const html=fs.readFileSync('index.html','utf8'),pwa=JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8'));
 const robots=fs.readFileSync('public/robots.txt','utf8'),sitemap=fs.readFileSync('public/sitemap.xml','utf8');
 const base='https://yubao.online/',hero=base+'images/cover-zh.jpg';
 assert.ok(html.includes('<link rel="canonical" href="'+base+'" />'));
 assert.ok(html.includes('property="og:url" content="'+base+'"'));
 assert.ok(html.includes('property="og:image" content="'+hero+'"'));
 assert.ok(html.includes('name="twitter:image" content="'+hero+'"'));
 assert.ok(fs.statSync('public/images/cover-zh.jpg').size>0);
 assert.ok(!/\son[a-z]+\s*=/i.test(html),'index.html contains no inline on*= handlers');
 assert.ok(!/FSRS|Đóng Kín/i.test(fs.readFileSync('public/manifest.webmanifest','utf8')),'manifest must not leak internal jargon');
 assert.equal(pwa.name,'Tủ Sách Mộc Thư · Học 8 ngôn ngữ');
 assert.match(robots,/^Disallow: \/api\/$/m);
 assert.ok(robots.includes('Sitemap: '+base+'sitemap.xml'));
 assert.ok(sitemap.includes('<loc>'+base+'</loc>'));
 for(const value of ['30.459','10.196']) {assert.ok(html.includes(value));assert.ok(pwa.description.includes(value));}
 assert.doesNotMatch(html+pwa.description,/FSRS-5|DSR thực thụ|đóng kín|tương tác chính thức|mocthu\.vn|moc-thu\.pages\.dev/i);
 const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(schema.url,base);assert.equal(schema['@type'],'WebApplication');assert.equal(schema.offers.price,'0');
 const toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8'),shelf=fs.readFileSync('src/book/LibraryBookshelfIntro.tsx','utf8');
 assert.doesNotMatch(toc,/Đủ gốc 100%|0% trên toàn bộ sách/);
 assert.match(toc,/coverage\.classified\.toLocaleString/);assert.match(toc,/coverage\.unclassified\.toLocaleString/);
 assert.match(shelf,/Khung tham khảo/);assert.match(shelf,/không phải chương trình hay chứng chỉ chính thức/);
});
