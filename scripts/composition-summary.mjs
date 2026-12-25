/** Pure mirror of the runtime's exactComponents + lesson structural check.
 * CI parity test compares every real corpus with lessonIntegrity.ts. Missing
 * declarations are visible review work, not a passing mastery signal. */
export function compositionSummary(corpus){
 const atoms=corpus.atoms??{},lang=corpus.lang??'zh',pending=new Set(),incomplete=new Set(),invalidDeclared=new Set(),partsById=new Map();
 for(const [id,a] of Object.entries(atoms)){
  if(a.t===1){partsById.set(id,[]);continue}
  const parts=a.parts?.length?a.parts:lang==='zh'&&/^\p{Script=Han}+$/u.test(id)?Array.from(id):[];
  if(parts.length<2){pending.add(id);incomplete.add(id);continue}
  if(parts.includes(id)||parts.some(p=>!atoms[p]||atoms[p].t>=a.t)){pending.add(id);invalidDeclared.add(id);continue}
  partsById.set(id,parts);
 }
 const lessons=corpus.lessons??[],invalidLessons=new Set(),graphDone=new Set(),learned=new Set();
 const badLesson=l=>!l.w?.length||l.w.some(id=>!atoms[id]||atoms[id].t!==l.t||!partsById.has(id));
 for(const l of lessons)if(badLesson(l))invalidLessons.add(l.id);
 let changed=true;
 while(changed){changed=false;for(const l of lessons){
  if(graphDone.has(l.id)||invalidLessons.has(l.id))continue;
  if(l.w.some(id=>partsById.get(id).some(p=>!learned.has(p))))continue;
  l.w.forEach(id=>learned.add(id));graphDone.add(l.id);changed=true;
 }}
 return {
  pendingAtoms:pending.size,
  missingDeclaredAtoms:incomplete.size,
  invalidDeclaredAtoms:invalidDeclared.size,
  pendingLessons:invalidLessons.size,
  graphReachableLessons:graphDone.size,
  graphReachableAtoms:learned.size,
  note:'Pending means no complete verified component declaration for the strict runtime gate; graph reachability excludes global tier/ring policy and is not actual mastery or semantic certification.'
 };
}
