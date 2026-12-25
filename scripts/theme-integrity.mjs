/** Conservative topic metadata: invalid/missing labels are not the first theme.
 * A source-backed label is not the same as verified meaning or learner mastery. */
export const THEME_REVIEW_PENDING='needs-theme-verification';
export function normalizeThemeTags(tags,valid,flag){
 if(flag===THEME_REVIEW_PENDING)return {th:[],themeReview:THEME_REVIEW_PENDING};
 const th=[...new Set(Array.isArray(tags)?tags.filter(t=>typeof t==='string'&&valid.has(t)):[])];
 return th.length?{th}:{th:[],themeReview:THEME_REVIEW_PENDING};
}
/** Imported dictionary/headword records have no automatically invented semantic theme. */
export function unreviewedThemeTags(){return {th:[],themeReview:THEME_REVIEW_PENDING};}
export function sharedThemeIds(atoms){
 if(!atoms.length)return [];
 const tags=a=>a?.themeReview?[]:[...new Set(a?.th??[])];
 return tags(atoms[0]).filter(t=>atoms.every(a=>tags(a).includes(t)));
}
export function summarizeTopicCatalog(d){
 const valid=new Set(d.themes.map(t=>t.id)),w=Object.fromEntries(d.themes.map(t=>[t.id,0])),l=Object.fromEntries(d.themes.map(t=>[t.id,0]));
 let classified=0,pending=0,full=0,mixed=0,falsePrimary=0;
 for(const a of Object.values(d.atoms)){
  const tags=a.themeReview?[]:[...new Set((a.th??[]).filter(t=>valid.has(t)))];
  if(tags.length)classified++;if(a.themeReview)pending++;for(const t of tags)w[t]++;
 }
 for(const row of d.lessons){const shared=sharedThemeIds(row.w.map(id=>d.atoms[id])).filter(t=>valid.has(t));if(shared.length)full++;else mixed++;if(row.th&&!shared.includes(row.th))falsePrimary++;for(const t of shared)l[t]++;}
 return {classified,pending,unclassified:Object.keys(d.atoms).length-classified,full,mixed,falsePrimary,perTheme:Object.fromEntries(d.themes.map(t=>[t.id,{words:w[t.id],fullLessons:l[t.id]}]))};
}
export function validateTopicCatalog(d){
 const valid=new Set(d.themes.map(t=>t.id)),summary=summarizeTopicCatalog(d);
 if(valid.size!==d.themes.length)throw Error(d.lang+' duplicate theme IDs');
 for(const [id,a] of Object.entries(d.atoms)){
  if(!Array.isArray(a.th)||new Set(a.th).size!==a.th.length||a.th.some(t=>!valid.has(t))||(a.themeReview&&a.th.length))throw Error(d.lang+' invalid topic metadata '+id);
  if(a.themeReview&&a.themeReview!==THEME_REVIEW_PENDING)throw Error(d.lang+' unknown topic review status '+id);
 }
 if(summary.falsePrimary)throw Error(d.lang+' false themed lesson primary');
 for(const t of d.themes){const n=summary.perTheme[t.id];if(t.wordCount!==n.words||t.lessonCount!==n.fullLessons)throw Error(d.lang+' stale theme counts '+t.id);}
 return summary;
}
