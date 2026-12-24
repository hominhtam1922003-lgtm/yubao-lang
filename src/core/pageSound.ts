// Multi-layer procedural cotton-paper foley & warm pentatonic woodblock chimes via Web Audio API
// Zero external audio assets; obeys mute toggle and prefers-reduced-motion.

let audioCtx: AudioContext | null = null;
let foleyOn = true;

export function setFoleyEnabled(enabled: boolean): void {
  foleyOn = enabled;
}

function shouldSuppressAudio(): boolean {
  if (!foleyOn) return true;
  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return true;
  }
  return false;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Synthesizes tactile 3-layer book foley:
 * 1) Pink-filtered cotton paper grain sweep (Paul Kellet filter -> bandpass)
 * 2) Brief crisp air-separation transient mid-turn (highpass)
 * 3) Soft low-frequency stack landing thud (sine 115Hz -> 44Hz)
 */
export function playPageFlipSound(kind: 'pick' | 'turn' | 'hover' = 'turn'): void {
  try {
    if (shouldSuppressAudio()) return;
    const ctx = getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const sampleRate = ctx.sampleRate;
    const dur = kind === 'hover' ? 0.065 : kind === 'pick' ? 0.19 : 0.28;
    const len = Math.floor(sampleRate * dur);
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);

    // Layer 1: Pink noise via Paul Kellet approximation (warm cotton-paper grain, not harsh static)
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      const pink = (b0 + b1 + b2 + white * 0.1848) * 0.18;
      const t = i / len;
      const env = Math.sin(t * Math.PI) * Math.pow(1 - t, 0.45);
      data[i] = pink * env * (kind === 'hover' ? 0.42 : 0.92);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(kind === 'pick' ? 680 : kind === 'hover' ? 1950 : 1520, now);
    filter.frequency.exponentialRampToValueAtTime(kind === 'pick' ? 290 : 580, now + dur);
    filter.Q.value = kind === 'hover' ? 2.4 : 1.35;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(kind === 'hover' ? 0.06 : kind === 'pick' ? 0.22 : 0.17, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    if (kind === 'turn') {
      // Layer 2: Crisp 32ms mid-turn air snap
      const snapLen = Math.floor(sampleRate * 0.032);
      const snapBuf = ctx.createBuffer(1, snapLen, sampleRate);
      const snapData = snapBuf.getChannelData(0);
      for (let i = 0; i < snapLen; i++) {
        const t = i / snapLen;
        snapData[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 1.8) * 0.35;
      }
      const snapSrc = ctx.createBufferSource();
      snapSrc.buffer = snapBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2400, now + 0.08);
      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.08, now + 0.08);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.112);
      snapSrc.connect(hp);
      hp.connect(snapGain);
      snapGain.connect(ctx.destination);
      snapSrc.start(now + 0.08);

      // Layer 3: Gentle paper-stack landing thud
      const osc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(112, now + 0.19);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.245);
      thudGain.gain.setValueAtTime(0.045, now + 0.19);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(thudGain);
      thudGain.connect(ctx.destination);
      osc.start(now + 0.19);
      osc.stop(now + 0.255);
    }
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

/**
 * Subtle warm pentatonic chime for locking a character ('lock') or sealing a completed lesson ('complete').
 */
export function playBookChime(kind: 'lock' | 'complete' = 'lock'): void {
  try {
    if (shouldSuppressAudio()) return;
    const ctx = getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = kind === 'complete' ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25];
    notes.forEach((freq, i) => {
      const start = now + i * (kind === 'complete' ? 0.07 : 0.055);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(kind === 'complete' ? 0.055 : 0.04, start + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0008, start + (kind === 'complete' ? 0.34 : 0.2));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + (kind === 'complete' ? 0.36 : 0.22));
    });
  } catch {
    // Ignore audio errors
  }
}
