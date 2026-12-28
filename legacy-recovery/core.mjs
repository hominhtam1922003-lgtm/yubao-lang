// Standalone recovery client. The Firebase Web API key is a public project
// identifier; no Admin SDK, service credential, token persistence or writes.
export const PROJECT = 'baobao-b23ad';
const API = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword';
const FIRESTORE = 'https://firestore.googleapis.com/v1/projects/';
const MAX_JSON_BYTES = 2 * 1024 * 1024; // firestore document itself has a 1 MiB cap
const configOK = (c) => c?.projectId===PROJECT && typeof c?.apiKey==='string' &&
  /^AIza[A-Za-z0-9_-]{35}$/.test(c.apiKey);
export function configured(config){return configOK(config);}
class RecoveryFailure extends Error{
  constructor(code){super(code);this.name='RecoveryFailure';this.code=code;}
}
const fail = code => {throw new RecoveryFailure(code);};
const uidOK = uid => typeof uid==='string' && uid.length>=1 && uid.length<=128 &&
  uid!=='..' && uid!=='.' && !/[\/\u0000-\u001f\u007f]/.test(uid);
const ownDoc = uid => `projects/${PROJECT}/databases/(default)/documents/users/${uid}/yubao_lang/backup_v3`;
const fetchInit = signal => ({
  credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal,
});
async function readJson(response){
  if (!response?.ok) fail('response');
  try{return await response.json();}catch{fail('invalid-response');}
}
function readJwtClaims(token){
  // Identity Toolkit is the authenticated HTTPS issuer; Firestore verifies the
  // signature and applies server-side rules. Here we further reject mismatched
  // project/owner claims before ever transmitting this token to Firestore.
  try{
    if(typeof token!=='string'||token.length>16384)fail('invalid-auth');
    const parts=token.split('.');
    if(parts.length!==3||!parts.every(s=>/^[A-Za-z0-9_-]+$/.test(s)))fail('invalid-auth');
    const value=parts[1].replace(/-/g,'+').replace(/_/g,'/');
    const bytes=Uint8Array.from(atob(value.padEnd(value.length+(4-value.length%4)%4,'=')),c=>c.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  }catch{fail('invalid-auth');}
}
function validateClaims(token,uid,now){
  const claims=readJwtClaims(token);
  if(!claims || claims.aud!==PROJECT || claims.iss!==`https://securetoken.google.com/${PROJECT}` ||
    claims.sub!==uid || !Number.isFinite(claims.exp) || claims.exp<=now ||
    claims.exp>now+7200 || (claims.user_id!==undefined&&claims.user_id!==uid) ||
    claims.firebase?.sign_in_provider!=='password') fail('invalid-auth');
}
const jsonObject = value => value && typeof value==='object'&&!Array.isArray(value);
function validatePayload(doc,uid){
  if(!jsonObject(doc)||doc.name!==ownDoc(uid)||!jsonObject(doc.fields))fail('invalid-backup');
  const original=doc.fields.json?.stringValue;
  if(typeof original!=='string'||original.length===0||new TextEncoder().encode(original).byteLength>MAX_JSON_BYTES)fail('invalid-backup');
  // Never reconstruct, rewrite, merge, or migrate the stored JSON. Only check
  // that it is a JSON object before allowing the exact original bytes to download.
  try{if(!jsonObject(JSON.parse(original)))fail('invalid-backup');}catch{fail('invalid-backup');}
  const updated=doc.fields.updatedAt?.stringValue ?? doc.fields.updatedAt?.timestampValue;
  return {original,updatedAt:typeof updated==='string'&&Number.isFinite(Date.parse(updated))?updated:null};
}
/**
 * Existing email/password sign-in, then exactly one authenticated owner-doc
 * GET. The callable doesn't accept an owner argument. No persistence, no
 * retry/refresh, no list, no signup, no Firestore writes.
 */
export async function recoverOriginalBackup({config,email,password,fetcher=globalThis.fetch,signal,now=()=>Date.now()/1000}){
  if(!configOK(config))fail('configuration');
  if(typeof email!=='string'||!email.trim()||email.length>320||typeof password!=='string'||!password||password.length>4096)fail('credentials');
  let token;
  try{
    let authResp;
    try{
      authResp=await fetcher(API+'?key='+encodeURIComponent(config.apiKey),{
        ...fetchInit(signal),method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:email.trim(),password,returnSecureToken:true}),
      });
    }catch{fail('network');}
    if(!authResp?.ok){
      if(authResp?.status===429)fail('rate-limit');
      if(authResp?.status>=500)fail('network');
      fail('sign-in');
    }
    const auth=await readJson(authResp);
    if(!jsonObject(auth)||!uidOK(auth.localId)||typeof auth.idToken!=='string')fail('invalid-auth');
    // Drop refreshToken and all other response data. Never store it.
    token=auth.idToken; const uid=auth.localId;
    validateClaims(token,uid,now());
    const url=FIRESTORE+PROJECT+'/databases/(default)/documents/users/'+encodeURIComponent(uid)+'/yubao_lang/backup_v3';
    let response;
    try{response=await fetcher(url,{...fetchInit(signal),method:'GET',headers:{'Authorization':'Bearer '+token,'Accept':'application/json'}});}catch{fail('network');}
    if(response?.status===404)fail('not-found');
    if(response?.status===401||response?.status===403)fail('denied');
    if(response?.status===429)fail('rate-limit');
    if(!response?.ok)fail('network');
    return validatePayload(await readJson(response),uid);
  }finally{token=undefined;}
}
export function describeFailure(err){
  switch(err?.code){
  case 'configuration': return 'Tính năng khôi phục chưa được cấu hình. Không gửi thông tin đăng nhập.';
  case 'credentials': return 'Vui lòng nhập email và mật khẩu của tài khoản cũ.';
  case 'sign-in': return 'Không đăng nhập được tài khoản cũ. Kiểm tra email và mật khẩu hoặc phương thức đăng nhập ban đầu.';
  case 'invalid-auth': return 'Không thể xác nhận đúng tài khoản hoặc dự án cũ. Đã dừng an toàn.';
  case 'not-found': return 'Không tìm thấy bản sao lưu của tài khoản này. Không có dữ liệu nào bị sửa.';
  case 'denied': return 'Máy chủ cũ từ chối quyền đọc bản sao lưu. Không có dữ liệu nào bị sửa.';
  case 'invalid-backup': return 'Bản sao lưu không đúng định dạng hoặc không thuộc tài khoản này. Đã dừng an toàn.';
  case 'rate-limit': return 'Có quá nhiều yêu cầu. Vui lòng thử lại sau.';
  default:return 'Không đọc được bản sao lưu lúc này. Kiểm tra kết nối rồi thử lại.';
  }
}
