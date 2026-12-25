import {useEffect,useRef,useState} from 'react';
import type {CompiledCorpus,LangId} from '../core/types';
import {getCorpusMeta} from '../core/types';
import type {ProgressSnapshot} from '../core/worldStore';
import {stopHanziAudio} from '../core/audio';
import {answerTopicRecall,beginTopicTarget,cancelTopicTarget,resumeTopicSecondRecall,startTopicRecall,type TopicSessionHandle,type TopicSessionView} from '../core/topicTargetRuntime';
import { BookOpen, CheckCircle2, ArrowRight, Lock } from 'lucide-react';

interface Props {
 corpus:CompiledCorpus;anchorKey:string;profileId:string;lang:LangId;
 onProgress:(progress:ProgressSnapshot)=>void;onClose:()=>void;
}
export function TopicTargetPanel({corpus,anchorKey,profileId,lang,onProgress,onClose}:Props){
 const handle=useRef<TopicSessionHandle|null>(null),composition=useRef(false);
 const [view,setView]=useState<TopicSessionView>({phase:'blocked',cue:'',message:'Đang kiểm tra điều kiện…',readyAt:0});
 const [input,setInput]=useState(''),[pauseReady,setPauseReady]=useState(false);
 const doneSent=useRef(false);
 useEffect(()=>{
   stopHanziAudio();doneSent.current=false;composition.current=false;setInput('');
   const result=beginTopicTarget(corpus,anchorKey,profileId,lang);
   if('reason' in result){handle.current=null;setView({phase:'blocked',cue:'',message:result.reason,readyAt:0});return;}
   const h=result.handle;handle.current=h;setView(result.view);
   return()=>{cancelTopicTarget(h);if(handle.current===h)handle.current=null;stopHanziAudio();};
 },[corpus,anchorKey,profileId,lang]);
 useEffect(()=>{
   if(view.phase!=='pause'){setPauseReady(false);return;}
   const until=Math.max(0,view.readyAt-Date.now());
   const timer=window.setTimeout(()=>setPauseReady(true),until+10);
   return()=>window.clearTimeout(timer);
 },[view.phase,view.readyAt]);
 const apply=(v:TopicSessionView)=>{
   setInput('');setView(v);
   if(v.phase==='done'&&v.progress&&!doneSent.current){doneSent.current=true;onProgress(v.progress);}
 };
 const submit=(e:React.FormEvent)=>{
   e.preventDefault();if(!handle.current||composition.current||!input.trim()||!(view.phase==='recall1'||view.phase==='recall2'))return;
   apply(answerTopicRecall(corpus,handle.current,profileId,lang,input));
 };
 return <section className="bk-setting-group bk-topic-target-panel" data-testid="topic-target-panel" data-phase={view.phase}>
   <div className="bk-section-kicker"><BookOpen size={14}/> HỌC MỘT TỪ THEO CHỦ ĐỀ · THỬ NGHIỆM</div>
   <p className="bk-setting-note">Chỉ luyện chữ và nghĩa của một mục đã đối chiếu nguồn. Không chấm phát âm, không hoàn thành bài chuẩn, không cộng XP hoặc lịch ôn.</p>
   {view.phase==='study'&&<>
     <div className="bk-word-stage" data-testid="topic-target-study">
       <div className="bk-hanzi-glyph is-latin-quiz" lang={getCorpusMeta(corpus).bcp47} data-testid="topic-target-word">{view.target}</div>
       <strong className="bk-quiz-vi-prompt" lang="vi">{view.cue}</strong>
     </div>
     {view.message&&<p role="status" data-testid="topic-target-message">{view.message}</p>}
     <button type="button" className="bk-primary-cta" data-testid="btn-topic-start-recall" onClick={()=>{if(handle.current)apply(startTopicRecall(corpus,handle.current,profileId,lang));}}>Bắt đầu tự nhớ từ <ArrowRight size={15}/></button>
   </>}
   {(view.phase==='recall1'||view.phase==='recall2')&&<>
     <h3 data-testid="topic-recall-round">Lượt truy hồi {view.phase==='recall1'?'1':'2'}/2</h3>
     <div className="bk-quiz-vi-prompt" lang="vi">{view.cue}</div>
     <p>Gõ chính xác từ đã học, không có lựa chọn hay đáp án gợi ý.</p>
     <form className="bk-typing-form" onSubmit={submit}>
       <input data-testid="topic-recall-input" className="bk-typing-input" type="text" value={input}
         lang={getCorpusMeta(corpus).bcp47} aria-label="Gõ đúng từ đã học" placeholder="Từ đã học…" autoComplete="off" autoCapitalize="off" spellCheck={false}
         onCompositionStart={()=>{composition.current=true;}} onCompositionEnd={()=>{composition.current=false;}} onKeyDown={e=>{if(e.nativeEvent.isComposing||e.keyCode===229)e.stopPropagation();}}
         onChange={e=>setInput(e.target.value)}/>
       <button type="submit" className="bk-mini-btn is-accent" data-testid="btn-topic-recall-submit" disabled={!input.trim()}>Kiểm tra</button>
     </form>
     {view.message&&<p role="status" data-testid="topic-target-message">{view.message}</p>}
   </>}
   {view.phase==='pause'&&<div className="bk-quiz-veil" data-testid="topic-recall-pause">
     <strong>Lượt 1 đúng</strong><p>{view.message}</p>
     <button type="button" className="bk-mini-btn is-accent" disabled={!pauseReady} data-testid="btn-topic-second-recall" onClick={()=>{if(handle.current)apply(resumeTopicSecondRecall(corpus,handle.current,profileId,lang));}}>Lượt truy hồi thứ hai</button>
   </div>}
   {view.phase==='done'&&<div className="bk-done-banner" role="status" data-testid="topic-target-done">
     <CheckCircle2 size={18}/><strong lang={getCorpusMeta(corpus).bcp47}>{view.target}</strong><span>{view.message}</span>
   </div>}
   {view.phase==='blocked'&&<div className="bk-lock-banner" role="status" data-testid="topic-target-blocked"><Lock size={18}/>{view.message}</div>}
   <button type="button" className="bk-mini-btn" data-testid="btn-topic-back" onClick={onClose}>{view.phase==='done'?'Quay lại chủ đề':'Tạm dừng, quay lại chủ đề'}</button>
 </section>;
}
