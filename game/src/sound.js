// sound.js — tiny procedural WebAudio: footsteps, chimes, whooshes, win.
// No audio files; everything is oscillators and filtered noise, created
// lazily on the first user gesture so browsers never block us.

let audioCtx = null;
let muted = false;

export function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!audioCtx || muted) return;
  const t0 = audioCtx.currentTime + (delay || 0);
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain || 0.08, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(audioCtx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain, filterFreq) {
  if (!audioCtx || muted) return;
  const t0 = audioCtx.currentTime;
  const len = Math.floor(audioCtx.sampleRate * dur);
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = filterFreq || 800;
  const amp = audioCtx.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(audioCtx.destination);
  src.start(t0);
}

export function playFootstep() { noiseBurst(0.07, 0.035, 500); }
export function playFlaskChime() { tone(880, 0.18, 'sine', 0.09); tone(1318, 0.3, 'sine', 0.07, null, 0.07); }
export function playFlareWhoosh() { noiseBurst(0.45, 0.12, 1800); tone(220, 0.4, 'triangle', 0.05, 660); }
export function playGateChime() { tone(523, 0.5, 'triangle', 0.1); tone(784, 0.6, 'triangle', 0.09, null, 0.12); }
export function playWinArpeggio() {
  [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.55, 'triangle', 0.1, null, i * 0.13));
}
export function playLowOilWarning() { tone(196, 0.25, 'square', 0.03); }
