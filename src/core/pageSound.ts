// Original, low-volume bookbinding / reading UI foley. No speech or external audio assets.
// The shared bus is muted immediately while the language pronunciation player is active.
import { subscribeAudioState } from './audio';
type PageKind = 'pick' | 'turn' | 'close' | 'select' | 'hover';
type FeedbackKind = 'lock' | 'incorrect' | 'complete';

let audioCtx: AudioContext | null = null;
let volumeBus: GainNode | null = null;
let foleyOn = true;
let speechPlaying = false;
let queued: { kind: FeedbackKind; at: number } | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
let lastPageKind: PageKind | null = null;
let lastPageAt = 0;
const MASTER_LEVEL = 0.62;
const noiseBufCache = new Map<string, AudioBuffer>();

function reduceMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}
function shouldSuppressAudio() { return !foleyOn || reduceMotion(); }
function refreshBus() {
  if (!audioCtx || !volumeBus) return;
  const now = audioCtx.currentTime;
  try {
    volumeBus.gain.cancelScheduledValues(now);
    // Word audio has priority. A 5ms ramp avoids clicks while preventing audible overlap.
    volumeBus.gain.setTargetAtTime(shouldSuppressAudio() || speechPlaying ? 0 : MASTER_LEVEL, now, .005);
  } catch { /* web audio lifetime */ }
}
function clearQueued() {
  queued = null;
  if (pendingTimer !== null) clearTimeout(pendingTimer);
  pendingTimer = null;
}
export function setFoleyEnabled(enabled: boolean): void {
  foleyOn = enabled;
  if (!enabled) clearQueued();
  refreshBus();
}
function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || shouldSuppressAudio()) return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  // Browser user activation is mandatory when the API exposes it. No autoplay at mount.
  if (typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
    volumeBus = audioCtx.createGain();
    volumeBus.gain.value = speechPlaying ? 0 : MASTER_LEVEL;
    volumeBus.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
  return audioCtx;
}
function filteredPaper(ctx: AudioContext, duration: number, start: number, hz: number, endHz: number, amp: number, label: string) {
  if (!volumeBus) return;
  const sr = ctx.sampleRate, key = `${label}:${sr}`;
  let buf = noiseBufCache.get(key);
  if (!buf) {
    const len = Math.floor(sr * duration);
    buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i=0;i<len;i++) {
      const w = Math.random()*2-1, t=i/len;
      b0=.99765*b0+w*.099046; b1=.963*b1+w*.2965164; b2=.57*b2+w*1.0526913;
      d[i]=(b0+b1+b2+w*.1848)*.14*Math.sin(Math.PI*t)*Math.pow(1-t,.5);
    }
    noiseBufCache.set(key,buf);
  }
  const src=ctx.createBufferSource();src.buffer=buf;
  const f=ctx.createBiquadFilter();f.type='bandpass';f.Q.value=1.2;
  f.frequency.setValueAtTime(hz,start);f.frequency.exponentialRampToValueAtTime(endHz,start+duration);
  const gain=ctx.createGain();gain.gain.setValueAtTime(amp,start);gain.gain.exponentialRampToValueAtTime(.0004,start+duration);
  src.connect(f);f.connect(gain);gain.connect(volumeBus);src.start(start);
  src.onended=()=>{src.disconnect();f.disconnect();gain.disconnect();};
}
function tap(ctx: AudioContext, start: number, hz: number, endHz: number, duration: number, amp: number, type: OscillatorType = 'sine') {
  if (!volumeBus) return;
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;
  o.frequency.setValueAtTime(hz,start);o.frequency.exponentialRampToValueAtTime(endHz,start+duration);
  g.gain.setValueAtTime(.0001,start);g.gain.linearRampToValueAtTime(amp,start+.007);g.gain.exponentialRampToValueAtTime(.0001,start+duration);
  o.connect(g);g.connect(volumeBus);o.start(start);o.stop(start+duration+.006);
  o.onended=()=>{o.disconnect();g.disconnect();};
}
export function playPageFlipSound(kind: PageKind = 'turn'): void {
  try {
    if (shouldSuppressAudio() || speechPlaying) return;
    if (kind === 'hover' && (!audioCtx || audioCtx.state !== 'running')) return;
    const nowMs=Date.now();
    // The App and shelf can both emit the same pick/turn while one transition finishes.
    if (lastPageKind===kind && nowMs-lastPageAt<(kind==='pick'?500:kind==='turn'?300:95)) return;
    const ctx=getCtx();if(!ctx)return;
    lastPageKind=kind;lastPageAt=nowMs;
    const t=ctx.currentTime+.004;
    if(kind==='select'||kind==='hover'){
      tap(ctx,t,225,135,.075,kind==='hover'?.026:.052,'sine');
      filteredPaper(ctx,.065,t,1120,640,.05,'selection');
    } else if(kind==='pick'){
      filteredPaper(ctx,.172,t,680,340,.16,'cloth-lift');
      tap(ctx,t+.015,150,75,.10,.039);
    } else if(kind==='close'){
      filteredPaper(ctx,.15,t,950,310,.13,'cloth-close');
      tap(ctx,t+.10,116,49,.14,.055);
    } else {
      filteredPaper(ctx,.255,t,1510,540,.13,'paper-turn');
      filteredPaper(ctx,.048,t+.08,2600,1600,.055,'page-edge');
      tap(ctx,t+.16,105,46,.10,.038);
    }
  } catch { /* no disruption when Web Audio is unavailable */ }
}
function renderFeedback(kind: FeedbackKind) {
  const ctx=audioCtx;
  if (!ctx || ctx.state !== 'running' || shouldSuppressAudio() || speechPlaying) return;
  const t=ctx.currentTime+.004;
  // Tactile, non-musical acknowledgement. Incorrect has a soft muffled low tap,
  // never a punitive buzzer; correctness is provided only after validation.
  if (kind==='incorrect') {
    tap(ctx,t,208,112,.095,.044,'sine');
    filteredPaper(ctx,.09,t,690,420,.028,'try-again');
  } else if (kind==='complete') {
    tap(ctx,t,525,500,.12,.042,'triangle');
    tap(ctx,t+.085,745,710,.15,.037,'triangle');
    filteredPaper(ctx,.12,t+.10,1500,880,.035,'completion');
  } else {
    tap(ctx,t,520,480,.10,.043,'triangle');
    tap(ctx,t+.055,710,675,.12,.031,'triangle');
  }
}
function flushFeedback() {
  pendingTimer=null;
  if (!queued || speechPlaying || shouldSuppressAudio()) return;
  const item=queued;queued=null;
  if(Date.now()-item.at>2100) return; // don't play stale feedback after a long pronunciation clip
  renderFeedback(item.kind);
}
function planFeedback() {
  if(pendingTimer!==null) clearTimeout(pendingTimer);
  // A synchronous answer handler may immediately begin word pronunciation.
  pendingTimer=setTimeout(flushFeedback,55);
}
export function playBookChime(kind: FeedbackKind = 'lock') {
  try {
    if(shouldSuppressAudio() || !getCtx()) return;
    queued={kind,at:Date.now()};
    planFeedback();
  } catch { /* silent fallback */ }
}
subscribeAudioState((state) => {
  speechPlaying=state==='playing';
  refreshBus();
  if(!speechPlaying && queued) planFeedback();
});
