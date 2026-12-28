import {useEffect,useRef,useState,type FormEvent} from 'react';
import {configured,recoverOriginalBackup,describeFailure} from '../core/legacyRecovery';
import './legacyRecovery.css';

const env=(import.meta as unknown as {env?:Record<string,unknown>}).env;
const config={apiKey:env?.VITE_FIREBASE_API_KEY,projectId:env?.VITE_FIREBASE_PROJECT_ID};
const disabledText='Chưa thể khôi phục từ địa chỉ này hoặc cấu hình chưa sẵn sàng. Không nhập thông tin đăng nhập.';
export function LegacyRecoveryPage(){
  const origin=window.location.origin;
  const enabled=configured(config,origin);
  const [status,setStatus]=useState(enabled?'Chỉ dùng tài khoản cũ đã đăng ký email và mật khẩu.':disabledText);
  const [busy,setBusy]=useState(false);
  const [hasBackup,setHasBackup]=useState(false);
  const [updatedAt,setUpdatedAt]=useState<string|null>(null);
  const email=useRef<HTMLInputElement>(null),password=useRef<HTMLInputElement>(null);
  const backup=useRef<string|null>(null),objectURL=useRef<string|null>(null);
  const active=useRef<AbortController|null>(null),generation=useRef(0);
  const wipe=()=>{
    generation.current++;active.current?.abort();active.current=null;backup.current=null;
    if(objectURL.current){URL.revokeObjectURL(objectURL.current);objectURL.current=null;}
    if(email.current)email.current.value='';if(password.current)password.current.value='';
  };
  useEffect(()=>{
    const pageHide=()=>{wipe();setHasBackup(false);setUpdatedAt(null);setBusy(false);setStatus(enabled?'Đã xóa dữ liệu khỏi trang này.':disabledText);};
    window.addEventListener('pagehide',pageHide);
    return()=>{window.removeEventListener('pagehide',pageHide);wipe();};
  },[enabled]);
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(!enabled||active.current)return;
    const ownerEmail=email.current?.value??'',ownerPassword=password.current?.value??'';
    wipe();const ticket=++generation.current,controller=new AbortController();active.current=controller;
    setHasBackup(false);setUpdatedAt(null);setBusy(true);setStatus('Đang đăng nhập và đọc bản sao lưu…');
    const timeout=window.setTimeout(()=>controller.abort(),30000);
    try{
      const read=await recoverOriginalBackup({config,origin,email:ownerEmail,password:ownerPassword,signal:controller.signal});
      if(ticket!==generation.current)return;
      if(controller.signal.aborted){setStatus('Yêu cầu đã hết thời gian. Vui lòng thử lại.');return;}
      backup.current=read.original;setHasBackup(true);setUpdatedAt(read.updatedAt);
      setStatus('Đã đọc bản sao lưu. Không có tiến độ nào bị sửa. Hãy tải tệp gốc và giữ riêng.');
    }catch(err){if(ticket===generation.current)setStatus(describeFailure(err));}
    finally{window.clearTimeout(timeout);if(ticket===generation.current){active.current=null;setBusy(false);}}
  };
  const download=()=>{
    if(backup.current===null)return;
    if(objectURL.current)URL.revokeObjectURL(objectURL.current);
    objectURL.current=URL.createObjectURL(new Blob([backup.current],{type:'application/json;charset=utf-8'}));
    const a=document.createElement('a');a.href=objectURL.current;a.download='moc-thu-sao-luu-goc.json';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
  };
  return <main className="mt-legacy-recovery" data-testid="legacy-recovery-page">
    <div className="mt-legacy-recovery-inner">
      <h1>Khôi phục bản sao lưu cũ</h1>
      <p>Chỉ đọc bản sao lưu của chính tài khoản cũ. Không tạo tài khoản mới, không sửa, xóa hoặc ghi đè tiến độ.</p>
      <p>Nếu trước đây chỉ đăng nhập bằng Google, cách khôi phục này chưa hỗ trợ. Không nhập mật khẩu Google vào biểu mẫu.</p>
      <form onSubmit={submit} method="post" noValidate>
        <fieldset disabled={!enabled||busy}>
          <label>Email cũ<input ref={email} type="email" autoComplete="username" required maxLength={320} data-testid="legacy-recovery-email"/></label>
          <label>Mật khẩu cũ<input ref={password} type="password" autoComplete="current-password" required maxLength={4096} data-testid="legacy-recovery-password"/></label>
          <button type="submit" data-testid="legacy-recovery-submit">{busy?'Đang đọc…':'Đăng nhập và đọc bản sao lưu'}</button>
        </fieldset>
      </form>
      <p role="status" aria-live="polite" data-testid="legacy-recovery-status">{status}</p>
      {hasBackup&&<section data-testid="legacy-recovery-result">
        <h2>Bản sao lưu đã đọc</h2>
        <p>{updatedAt?'Thời gian sao lưu: '+new Date(updatedAt).toLocaleString('vi-VN'):'Máy chủ không ghi thời gian sao lưu.'}</p>
        <button type="button" onClick={download} data-testid="legacy-recovery-download">Tải JSON gốc</button>
        <button type="button" onClick={()=>{wipe();setHasBackup(false);setUpdatedAt(null);setStatus('Đã xóa dữ liệu khỏi trang này. Tệp đã tải xuống vẫn còn trên thiết bị.');}}>Xóa dữ liệu khỏi trang này</button>
        <p>Tệp có thể chứa thông tin cá nhân và tiến độ. Chỉ lưu trên thiết bị riêng. Trang không tự nhập hay chuyển đổi dữ liệu; phiên bản cũ có thể cần bước chuyển đổi riêng.</p>
      </section>}
      <a href="#thu-vien">Về thư viện Mộc Thư</a>
    </div>
  </main>;
}
