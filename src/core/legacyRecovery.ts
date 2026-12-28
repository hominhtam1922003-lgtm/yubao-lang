// Read-only Firebase client. Browser Web API config identifies the project;
// never use Admin SDK/service credentials or persist authentication tokens.
export const PROJECT = 'baobao-b23ad';
const APPROVED_ORIGIN = 'https://yubao.online';
const BACKUP_COLLECTION = 'yubao_lang';
const API = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword';
const FIRESTORE = 'https://firestore.googleapis.com/v1/projects/';
export const MAX_BACKUP_CHARACTERS=900_000;
const MAX_BACKUP_BYTES=4*MAX_BACKUP_CHARACTERS;
type PublicConfig={projectId?:unknown;apiKey?:unknown};
type RecoveryOptions={config:PublicConfig|undefined;origin:string;email:string;password:string;fetcher?:typeof fetch;signal?:AbortSignal;now?:()=>number};
type RecordValue=Record<string,unknown>;
const object=(v:unknown):v is RecordValue=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function configured(config:PublicConfig|undefined,origin:string):config is {projectId:typeof PROJECT;apiKey:string}{
  return origin===APPROVED_ORIGIN&&config?.projectId===PROJECT&&typeof config?.apiKey==='string'&&/^AIza[A-Za-z0-9_-]{35}$/.test(config.apiKey);
}
class RecoveryFailure extends Error {
  constructor(readonly code:string){super(code);this.name='RecoveryFailure';}
}
const fail=(code:string):never=>{throw new RecoveryFailure(code);};
const uidOK=(uid:unknown):uid is string=>typeof uid==='string'&&uid.length>=1&&uid.length<=128&&uid!=='.'&&uid!=='..'&&!/[\/\u0000-\u001f\u007f]/.test(uid);
const ownDoc=(uid:string)=>`projects/${PROJECT}/databases/(default)/documents/users/${uid}/${BACKUP_COLLECTION}/backup_v3`;
const fetchInit=(signal?:AbortSignal):RequestInit=>({credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'strict-origin-when-cross-origin',signal});
async function readJson(response:Response):Promise<unknown>{
  if(!response.ok)return fail('response');
  try{return await response.json();}catch{return fail('invalid-response');}
}
function readJwtClaims(token:string):unknown{
  try{
    if(token.length>16384)return fail('invalid-auth');
    const parts=token.split('.');
    if(parts.length!==3||!parts.every(s=>/^[A-Za-z0-9_-]+$/.test(s)))return fail('invalid-auth');
    const value=parts[1].replace(/-/g,'+').replace(/_/g,'/');
    const bytes=Uint8Array.from(atob(value.padEnd(value.length+(4-value.length%4)%4,'=')),c=>c.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  }catch{return fail('invalid-auth');}
}
function validateClaims(token:string,uid:string,now:number){
  // Identity Toolkit HTTPS response supplies the token. Firestore validates the
  // signature/rules; these checks reject a mismatched project/owner beforehand.
  const claims=readJwtClaims(token);
  if(!object(claims)||claims.aud!==PROJECT||claims.iss!==`https://securetoken.google.com/${PROJECT}`||
    claims.sub!==uid||typeof claims.exp!=='number'||!Number.isFinite(claims.exp)||claims.exp<=now||claims.exp>now+7200||
    (claims.user_id!==undefined&&claims.user_id!==uid)||!object(claims.firebase)||claims.firebase.sign_in_provider!=='password')fail('invalid-auth');
}
function validatePayload(doc:unknown,uid:string):{original:string;updatedAt:string|null}{
  if(!object(doc)||doc.name!==ownDoc(uid)||!object(doc.fields)||!object(doc.fields.json))return fail('invalid-backup');
  const original=doc.fields.json.stringValue;
  // Match the live rule ceiling in Unicode code points, allowing up to 4 UTF-8
  // bytes per character. Never slice, normalize, reserialize or truncate.
  if(typeof original!=='string'||!original.length||original.length>2*MAX_BACKUP_CHARACTERS||
    new TextEncoder().encode(original).byteLength>MAX_BACKUP_BYTES)return fail('invalid-backup');
  let chars=0;for(const _ of original){if(++chars>MAX_BACKUP_CHARACTERS)return fail('invalid-backup');}
  try{if(!object(JSON.parse(original)))return fail('invalid-backup');}catch{return fail('invalid-backup');}
  const field=doc.fields.updatedAt;
  const updated=object(field)?(field.timestampValue??field.stringValue):null;
  return {original,updatedAt:typeof updated==='string'&&updated.length<=40&&Number.isFinite(Date.parse(updated))?updated:null};
}
export async function recoverOriginalBackup({config,origin,email,password,fetcher=globalThis.fetch,signal,now=()=>Date.now()/1000}:RecoveryOptions){
  if(!configured(config,origin))return fail('configuration');
  if(typeof email!=='string'||!email.trim()||email.length>320||typeof password!=='string'||!password||password.length>4096)return fail('credentials');
  let token:string|undefined;
  try{
    let authResp:Response;
    try{authResp=await fetcher(API+'?key='+encodeURIComponent(config.apiKey),{...fetchInit(signal),method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),password,returnSecureToken:true})});}
    catch{return fail('network');}
    if(!authResp.ok){if(authResp.status===429)return fail('rate-limit');if(authResp.status>=500)return fail('network');return fail('sign-in');}
    const auth=await readJson(authResp);
    if(!object(auth)||!uidOK(auth.localId)||typeof auth.idToken!=='string')return fail('invalid-auth');
    token=auth.idToken;const uid=auth.localId;validateClaims(token,uid,now());
    const url=FIRESTORE+PROJECT+'/databases/(default)/documents/users/'+encodeURIComponent(uid)+'/'+BACKUP_COLLECTION+'/backup_v3';
    let response:Response;
    try{response=await fetcher(url,{...fetchInit(signal),method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'}});}
    catch{return fail('network');}
    if(response.status===404)return fail('not-found');if(response.status===401||response.status===403)return fail('denied');if(response.status===429)return fail('rate-limit');if(!response.ok)return fail('network');
    return validatePayload(await readJson(response),uid);
  }finally{token=undefined;}
}
export function describeFailure(err:unknown){
  switch(err instanceof RecoveryFailure?err.code:'network'){
  case 'configuration':return 'Chưa thể khôi phục từ địa chỉ này hoặc cấu hình chưa sẵn sàng. Không nhập thông tin đăng nhập.';
  case 'credentials':return 'Vui lòng nhập email và mật khẩu của tài khoản cũ.';
  case 'sign-in':return 'Không đăng nhập được tài khoản cũ. Kiểm tra email và mật khẩu hoặc phương thức đăng nhập ban đầu.';
  case 'invalid-auth':return 'Không thể xác nhận đúng tài khoản hoặc dự án cũ. Đã dừng an toàn.';
  case 'not-found':return 'Không tìm thấy bản sao lưu của tài khoản này. Không có tiến độ nào bị sửa.';
  case 'denied':return 'Máy chủ cũ từ chối quyền đọc bản sao lưu. Không có tiến độ nào bị sửa.';
  case 'invalid-backup':return 'Bản sao lưu không đúng định dạng hoặc không thuộc tài khoản này. Đã dừng an toàn.';
  case 'rate-limit':return 'Có quá nhiều yêu cầu. Vui lòng thử lại sau.';
  default:return 'Không đọc được bản sao lưu lúc này. Kiểm tra kết nối rồi thử lại.';
  }
}
