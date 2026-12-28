import config from './config.mjs';
import {configured,recoverOriginalBackup,describeFailure} from './core.mjs';
const el=id=>document.getElementById(id);
const fields=el('fields'),form=el('form'),email=el('email'),password=el('password'),status=el('status'),
  result=el('result'),updated=el('updated'),download=el('download');
let backup=null,objectURL=null,active=null,generation=0;
const message=text=>{status.textContent=text;};
function erase(){
  generation++;
  active?.abort();active=null;
  backup=null;
  if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}
  email.value=''; password.value=''; updated.textContent='';result.hidden=true;download.disabled=true;
  fields.disabled=!configured(config);
}
fields.disabled=!configured(config);
message(fields.disabled?'Tính năng khôi phục chưa được cấu hình. Không gửi thông tin đăng nhập.':'Chỉ dùng tài khoản cũ có email và mật khẩu.');
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(fields.disabled||active)return;
  backup=null;result.hidden=true;download.disabled=true;updated.textContent='';
  if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}
  const ownerEmail=email.value,ownerPassword=password.value;
  password.value='';email.value='';
  fields.disabled=true;const my=++generation;active=new AbortController();
  message('Đang đăng nhập và đọc bản sao lưu. Vui lòng đợi…');
  const controller=active;
  const timeout=setTimeout(()=>controller.abort(),30000);
  try{
    const read=await recoverOriginalBackup({config,email:ownerEmail,password:ownerPassword,signal:controller.signal});
    if(my!==generation||controller.signal.aborted)return;
    backup=read.original;
    updated.textContent=read.updatedAt?'Thời gian sao lưu: '+new Date(read.updatedAt).toLocaleString('vi-VN'):'Máy chủ không ghi thời gian sao lưu.';
    result.hidden=false;download.disabled=false;
    message('Đã đọc bản sao lưu. Không có dữ liệu nào bị sửa.');
  }catch(err){if(my===generation)message(describeFailure(err));}
  finally{
    clearTimeout(timeout);
    if(my===generation){active=null;fields.disabled=!configured(config);}
  }
});
download.addEventListener('click',()=>{
  if(backup===null)return;
  if(objectURL)URL.revokeObjectURL(objectURL);
  objectURL=URL.createObjectURL(new Blob([backup],{type:'application/json;charset=utf-8'}));
  const a=document.createElement('a');a.href=objectURL;a.download='moc-thu-sao-luu-goc.json';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
});
el('clear').addEventListener('click',()=>{erase();message('Đã xóa bản sao lưu khỏi trang này. Tệp bạn đã tải xuống vẫn còn trên thiết bị.');});
window.addEventListener('pagehide',erase);
