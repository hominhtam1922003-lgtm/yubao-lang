// Account ownership is independent of the primary/child profile namespace.
// Legacy shared data stays untouched when its owner cannot be proven.
const OWNER_SCHEMA='moc-thu-owner-schema-v2';
const LEGACY_PROFILE='linhthu-book-profile-v1';
const LEGACY_VAULT='moc-thu-auth-vault-v1';
const LEGACY_SESSION='moc-thu-auth-active-v1';
let guestScope='legacy-guest';
let currentScope='legacy-guest';
let revision=0;
export function accountStorageScope(mode:string,id:string):string {
  return 'account:'+encodeURIComponent(mode)+':'+encodeURIComponent(id);
}
export function initializeStorageOwner():{quarantined:boolean}{
  // The guest also has a new namespace, so stale tabs using the pre-v2 app
  // cannot reintroduce account data via the old singleton key.
  guestScope='isolated-guest';
  let quarantined=true;
  try {
    const marker=localStorage.getItem(OWNER_SCHEMA);
    if(marker==='guest-copied')quarantined=false;
    else if(marker!=='legacy-quarantined'){
      const raw=localStorage.getItem(LEGACY_PROFILE);
      let suspect=localStorage.getItem(LEGACY_VAULT)!==null||localStorage.getItem(LEGACY_SESSION)!==null;
      if(raw){try{const profile=JSON.parse(raw);suspect ||= profile?.authMode==='account'||Boolean(profile?.email);}catch{suspect=true;}}
      if(!suspect){
        // Copy only recognized legacy learning/profile keys, never credentials.
        // Keep originals intact; if a write fails, roll back only newly-created keys.
        const keys:string[]=[];
        for(let i=0;i<localStorage.length;i++){
          const k=localStorage.key(i);
          if(k&&(/^(linhthu-book-profile-v1|moc-thu-family-profiles-v1)$/.test(k)
            ||/^(linhthu-worldtree-progress-v1|moc-thu-last-open-v1|moc-thu-study-draft-v1|moc-thu-study-phonetics-v1|moc-thu-topic-target-v1)(:|$)/.test(k)))keys.push(k);
        }
        const copied:string[]=[];
        try {
          for(const k of keys){
            const v=localStorage.getItem(k),target='moc-thu-scope-v2:'+guestScope+':'+k;
            if(v===null||localStorage.getItem(target)!==null)continue;
            copied.push(target);localStorage.setItem(target,v);
            if(localStorage.getItem(target)!==v)throw Error('guest migration');
          }
          localStorage.setItem(OWNER_SCHEMA,'guest-copied');
          if(localStorage.getItem(OWNER_SCHEMA)!=='guest-copied')throw Error('guest marker');
          quarantined=false;
        }catch{
          for(const k of copied)try{localStorage.removeItem(k);}catch{/* never remove original */}
        }
      }
      if(quarantined)localStorage.setItem(OWNER_SCHEMA,'legacy-quarantined');
    }
  }catch{/* inaccessible storage must not authorize a legacy owner */}
  setStorageOwner(null);
  return {quarantined};
}
export function setStorageOwner(identity:{mode:string;id:string}|null):void{
  const next=identity ? accountStorageScope(identity.mode,identity.id) : guestScope;
  if(next!==currentScope){currentScope=next;revision++;}
}
export function getStorageOwner(){return currentScope;}
export function getStorageOwnerRevision(){return revision;}
export function isGuestStorageOwner(){return currentScope===guestScope;}
export function ownerStorageKey(key:string):string{
  return currentScope==='legacy-guest'?key:'moc-thu-scope-v2:'+currentScope+':'+key;
}
