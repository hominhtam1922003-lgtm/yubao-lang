import { useEffect, useRef, useState } from 'react';
import type { AuthSessionState } from '../core/authClient';
import type { LangId } from '../core/types';
import { ALL_LANG_IDS, FOREST_LANGUAGES } from '../core/types';
import { getStorageOwnerRevision } from '../core/storageOwner';
import { inspectLocalRecovery, localRecoveryContextCurrent } from '../core/localRecovery';
import { MAX_PROGRESS_BACKUP_BYTES } from '../core/backupImport';

export function LocalRecoveryPanel({session,profileId,lang}:{session:AuthSessionState;profileId:string;lang:LangId}){
  const [opened,setOpened]=useState(false), [selected,setSelected]=useState<LangId>(lang), [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false), [error,setError]=useState('');
  const [result,setResult]=useState<Awaited<ReturnType<typeof inspectLocalRecovery>>|null>(null);
  const request=useRef(0);
  const ownerRevision=getStorageOwnerRevision();
  const selection=useRef({selected,profileId,ownerRevision});selection.current={selected,profileId,ownerRevision};
  useEffect(()=>()=>{request.current++;},[]);
  useEffect(()=>{request.current++;setResult(null);setPassword('');setError('');setBusy(false);},[selected,profileId,ownerRevision]);
  if(session.mode!=='local-pbkdf2'||!session.user||profileId!=='default')return null;
  const inspect=async()=>{
    if(busy||!password)return;
    const id=++request.current, entered=password, requested=selected;
    const stillSelected=()=>id===request.current&&selection.current.selected===requested&&selection.current.profileId===profileId&&selection.current.ownerRevision===ownerRevision;
    setPassword('');setResult(null);setError('');setBusy(true);
    const response=await inspectLocalRecovery(session,profileId,requested,entered,stillSelected);
    if(stillSelected()){
      setResult(response);setBusy(false);
      if(!response.ok)setError(response.reason);
    }
  };
  const download=(source:'primary'|'vault')=>{
    if(!result?.ok||result.lang!==selected||!localRecoveryContextCurrent(session,profileId,result.ownerRevision))return;
    const backup=result[source].backup;if(!backup)return;
    try{
      const data=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
      if(data.size>MAX_PROGRESS_BACKUP_BYTES){setError('Tệp vượt quá giới hạn 32 MiB. Không thay đổi tiến độ.');return;}
      const url=URL.createObjectURL(data), a=document.createElement('a');
      a.href=url;a.download='mocthu-phuc-hoi-'+source+'-'+selected+'.json';
      document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
    }catch{setError('Không thể tải bản sao. Không thay đổi tiến độ.');}
  };
  const summary=(entry:{state:string;xp:number|null;lessons:number|null})=>entry.state==='available'
    ? (entry.lessons+' bài · '+entry.xp+' XP')
    : entry.state==='missing'?'Không tìm thấy bản sao':'Không đọc được bản sao an toàn';
  return <section className="bk-setting-group" data-testid="local-recovery-panel">
    <button type="button" className="bk-mini-btn" aria-expanded={opened} onClick={()=>{
      if(opened){request.current++;setPassword('');setResult(null);setError('');setBusy(false);}
      setOpened(v=>!v);
    }}>Tìm lại tiến độ đã lưu trên máy</button>
    {opened&&<>
      <p className="bk-privacy-note">Chỉ kiểm tra bản sao của tài khoản chính trên đúng trình duyệt này. Không ghép dữ liệu tài khoản khác hoặc dữ liệu cũ chưa rõ chủ sở hữu. Không tự ghi đè tiến độ.</p>
      <label className="bk-field-paper"><span>Chọn sách cần tìm</span><select data-testid="recovery-language" value={selected} disabled={busy} onChange={e=>setSelected(e.target.value as LangId)}>
        {ALL_LANG_IDS.map(id=><option key={id} value={id}>{FOREST_LANGUAGES.find(x=>x.id===id)?.nameVi??id}</option>)}
      </select></label>
      <label className="bk-field-paper"><span>Xác nhận mật khẩu tài khoản hiện tại</span><input type="password" autoComplete="current-password" maxLength={128} value={password} data-testid="recovery-password" onChange={e=>setPassword(e.target.value)}/></label>
      <button type="button" className="bk-mini-btn is-accent" data-testid="btn-inspect-recovery" disabled={busy||!password} onClick={()=>void inspect()}>{busy?'Đang kiểm tra…':'Kiểm tra bản sao'}</button>
      {error&&<p className="bk-privacy-note" role="alert">{error}</p>}
      {result?.ok&&<div data-testid="recovery-diagnostics" role="status" aria-live="polite">
        <p>Tiến độ hiện tại: {summary(result.primary)}</p>
        <p>Bản sao của tài khoản: {summary(result.vault)}</p>
        <p className="bk-privacy-note">Chỉ tải tệp JSON để giữ bản sao. Bản sao cũ có thể đã được đặt lại hoặc thấp hơn tiến độ hiện tại. Khi nhập tệp, ứng dụng yêu cầu xác nhận riêng; kiểm tra số bài và XP trước khi chọn.</p>
        {result.primary.backup&&<button type="button" className="bk-mini-btn" data-testid="btn-recovery-primary" onClick={()=>download('primary')}>Tải bản sao hiện tại</button>}
        {result.vault.backup&&<button type="button" className="bk-mini-btn" data-testid="btn-recovery-vault" onClick={()=>download('vault')}>Tải bản sao tài khoản</button>}
      </div>}
    </>}
  </section>;
}
