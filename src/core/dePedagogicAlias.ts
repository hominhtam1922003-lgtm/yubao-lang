/** Exact one reviewed DE pedagogic alias; old raw records must not certify a new sense. */
export const DE_OLD_ID='die Mitglied',DE_NEW_ID='das Mitglied';
export function germanAliasStatePresence(progress:unknown):{old:boolean;current:boolean}{
 const p=(progress??{}) as Record<string,unknown>,ids=new Set<string>();
 for(const key of ['verifiedAtoms','provisionalAtoms','demotedAtoms','bookmarkedAtoms']){
  const v=p[key];if(Array.isArray(v))for(const id of v)if(typeof id==='string')ids.add(id);
 }
 for(const key of ['fsrsDueByAtom','fsrsCardsByAtom','confusionPairs']){
  const v=p[key];if(v&&typeof v==='object'&&!Array.isArray(v))for(const [id,row]of Object.entries(v)){
   ids.add(id);
   if(key==='confusionPairs'&&row&&typeof row==='object'&&!Array.isArray(row))for(const to of Object.keys(row))ids.add(to);
  }
 }
 return {old:ids.has(DE_OLD_ID),current:ids.has(DE_NEW_ID)};
}
