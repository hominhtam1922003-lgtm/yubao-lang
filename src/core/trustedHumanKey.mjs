/**
 * Separate strict admission from broad path recognition for fail-closed fallback denial.
 * Accept canonical relative path or runtime current same-origin exact base prefix.
 * Do not accept arbitrary host, protocol-relative URL, credentials, query additions,
 * fragment, encoded/traversal path or arbitrary prefix.
 */
export function trustedHumanKey(value,origin='https://local.invalid',appBase='/'){
 if(typeof value!=='string'||!value||value.includes('\\')||value.includes('%')||value.startsWith('//')||/(?:^|\/)\.\.?\//.test(value))return '';
 try{
  const u=new URL(value,origin),base=new URL(origin);
  if(u.origin!==base.origin||u.username||u.password||u.hash||!['https:','http:'].includes(u.protocol))return '';
  const canonical=/^\/audio\/v1\/(zh|en|en-AU|ja|ko|th|de|fr)\/words\/[0-9a-f]{20}\.mp3$/;
  const prefix=appBase==='/'?'':appBase.replace(/\/$/,'');
  const p=canonical.test(u.pathname)?u.pathname:prefix&&u.pathname.startsWith(prefix+'/audio/')?u.pathname.slice(prefix.length):'';
  if(!canonical.test(p)||!/^\?v=human-[0-9a-f]{12}$/.test(u.search))return '';
  const h=p.split('/').at(-1).slice(0,20);if(u.search!==('?v=human-'+h.slice(0,12)))return '';
  return p+u.search;
 }catch{return ''}
}