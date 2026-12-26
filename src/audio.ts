// Steps, splashes and bangs are embedded recordings; signal sounds and music are synthesised live.
import { loop, type Tune } from './music';

const RECORDINGS: Record<string, string> = {};
for (const [path, url] of Object.entries(import.meta.glob<string>('./sounds/*.mp3', { eager: true, query: '?inline', import: 'default' }))) RECORDINGS[path.replace(/.*\/|\.mp3$/g, '')] = url;
const samples: Record<string, { buffer: AudioBuffer; start: number }> = {};
let ctx: AudioContext | null = null, out: GainNode, bus: AudioNode, noise: AudioBuffer | undefined;
export let muted = false;

const volume = () => (muted ? 0 : 0.5);
/** After coming back from the background, or when the audio clock stands still: rebuild on the next tap */
let stale = false, clock = -1, waiting = 0;
/** Tiny silent recording: an <audio> element in the same tap wakes the sound output on iPhone */
const silence = (() => {
  const n = 1600, b = new DataView(new ArrayBuffer(44 + n)), s = (o: number, t: string) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); b.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); s(36, 'data'); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return 'data:audio/wav;base64,' + btoa(String.fromCharCode(...new Uint8Array(b.buffer)));
})();

function create() {
  void ctx?.close().catch(() => {});
  ctx = new AudioContext(); stale = false; clock = -1; waiting = 0;
  const wake = new Audio(silence); wake.setAttribute('playsinline', ''); wake.play().catch(() => { /* not needed */ });
  out = ctx.createGain(); out.gain.value = volume(); bus = out;
  // Limiter, so many sounds at once do not distort
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.12; out.connect(limit).connect(ctx.destination);
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  for (const id of Object.keys(RECORDINGS)) if (!samples[id]) {
    const bytes = Uint8Array.from(atob(RECORDINGS[id].split(',')[1]), c => c.charCodeAt(0));
    ctx.decodeAudioData(bytes.buffer).then(buffer => {
      // MP3 starts with a little silence in some browsers: skip it
      const d = buffer.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.01) i++;
      samples[id] = { buffer, start: Math.max(0, i - 40) / buffer.sampleRate };
    }, () => { /* without this recording */ });
  }
}
let wantMusic: Tune | null = null, music: { source: AudioBufferSourceNode; gain: GainNode; ctx: AudioContext; tune: Tune } | null = null;
/** Switches the music, null fades it out */
export function playTune(t: Tune | null) { wantMusic = t; playMusic(); }
function playMusic() {
  if (music && (music.ctx !== ctx || music.tune !== wantMusic)) {
    const { source, gain, ctx: c } = music; music = null;
    if (c.state !== 'closed') { gain.gain.setTargetAtTime(0, c.currentTime, 0.15); source.stop(c.currentTime + 0.8); }
  }
  if (!wantMusic || music || !ctx) return;
  const tune = wantMusic;
  loop(tune).then(buffer => {
    if (wantMusic !== tune || music || !ctx || ctx.state === 'closed') return;
    const source = ctx.createBufferSource(), gain = ctx.createGain(); source.buffer = buffer; source.loop = true;
    gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(tune === 'title' ? 0.45 : 0.26, ctx.currentTime + 0.4);
    source.connect(gain).connect(out); source.start(); music = { source, gain, ctx, tune };
  }, () => { /* without music */ });
}
/** Must be called from a tap, otherwise the iPhone stays silent. */
export function unlockAudio() {
  try {
    if (!ctx || stale || (ctx.state as string) === 'closed') create();
    if (ctx!.state !== 'running') ctx!.resume().catch(() => { stale = true; });
    playMusic();
  } catch { /* play on without sound */ }
}
export function setMuted(m: boolean) { muted = m; if (ctx) out.gain.value = volume(); }

// iPhone: sound even with the mute switch on (there is a sound button in the menu and in the pause)
try { const session = (navigator as { audioSession?: { type: string } }).audioSession; if (session) session.type = 'playback'; } catch { /* fine */ }
for (const e of ['touchend', 'click', 'keydown']) document.addEventListener(e, unlockAudio, { capture: true, passive: true });
// Started from the Home Screen, iOS goes silent after the background although it reports "running".
// So release the sound when leaving and rebuild it on the next tap.
const release = () => { stale = true; void ctx?.suspend().catch(() => {}); };
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
addEventListener('pagehide', release);
setInterval(() => {
  if (!ctx || document.hidden) { clock = -1; return; }
  // If sound does not start after a tap, it is rebuilt on the next one
  if (ctx.state !== 'running') { clock = -1; if (++waiting > 1) stale = true; return; }
  waiting = 0;
  if (ctx.currentTime === clock) stale = true;
  clock = ctx.currentTime;
}, 700);

function env(vol: number, len: number, at: number) {
  const g = ctx!.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len); g.connect(bus); return g;
}
function tone(f0: number, f1: number, len: number, vol: number, type: OscillatorType = 'sine', delay = 0) {
  const at = ctx!.currentTime + delay, o = ctx!.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len);
  o.connect(env(vol, len, at)); o.start(at); o.stop(at + len);
}
function hiss(freq: number, len: number, vol: number, type: BiquadFilterType = 'bandpass', delay = 0) {
  const at = ctx!.currentTime + delay, s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter();
  s.buffer = noise!; f.type = type; f.frequency.value = freq; s.connect(f).connect(env(vol, len, at)); s.start(at, Math.random() * 0.5, len);
}
/** Plays a recording, with count > 0 a random one of several; bend varies the pitch slightly */
function rec(name: string, count: number, vol: number, bend: number) {
  const r = samples[count ? name + (1 + Math.floor(Math.random() * count)) : name]; if (!r) return;
  const s = ctx!.createBufferSource(), g = ctx!.createGain(); s.buffer = r.buffer; s.playbackRate.value = 1 + (Math.random() - 0.5) * 2 * bend; g.gain.value = vol;
  s.connect(g).connect(bus); s.start(0, r.start);
}
const notes = (f: number[], len: number, gap: number, vol = 0.28, type: OscillatorType = 'triangle') => f.forEach((x, i) => tone(x, x, len, vol, type, i * gap));
const SOUNDS = {
  grass: () => rec('gras', 4, 0.45, 0.08), stone: () => rec('stein', 4, 0.45, 0.08), sand: () => rec('sand', 4, 0.5, 0.08), wood: () => rec('holz', 4, 0.5, 0.08), steel: () => rec('stahl', 4, 0.45, 0.06),
  snow: () => { hiss(1500, 0.11, 0.3); hiss(3600, 0.07, 0.16, 'bandpass', 0.03); },
  splash: () => rec('platsch', 3, 0.8, 0.1), glass: () => rec('glas1', 0, 0.6, 0.08), thud: () => rec('treffer', 0, 0.8, 0.1), boom: () => rec('knall', 0, 0.9, 0.08), chain: () => rec('ketten', 0, 0.7, 0.08), clack: () => rec('laden', 0, 0.6, 0.05), jet: () => rec('strahl', 0, 0.7, 0.05),
  throw: () => { hiss(700, 0.2, 0.45); hiss(1500, 0.12, 0.25, 'bandpass', 0.04); },
  jump: () => { rec('gras', 4, 0.3, 0.1); hiss(500, 0.14, 0.12); },
  tap: () => tone(620, 700, 0.05, 0.16, 'triangle'),
  good: () => notes([659, 880], 0.13, 0.07), bad: () => { tone(240, 170, 0.22, 0.28, 'square'); },
  pick: () => notes([784, 1047, 1319], 0.1, 0.05, 0.22), arepa: () => notes([988, 1319, 1568, 1976], 0.12, 0.055, 0.22),
  step: () => notes([523, 659, 784], 0.16, 0.08), win: () => notes([523, 659, 784, 1047, 784, 1047, 1319], 0.26, 0.12, 0.3),
  shutter: () => { hiss(5000, 0.04, 0.5, 'highpass'); hiss(3000, 0.05, 0.4, 'bandpass', 0.09); }, stamp: () => { rec('holz', 4, 1, 0.02); tone(110, 60, 0.12, 0.5); },
  yell: () => { for (const f of [560, 430]) { tone(f, f * 1.25, 0.16, 0.13, 'sawtooth'); tone(f * 1.25, f * 0.7, 0.4, 0.13, 'sawtooth', 0.14); } hiss(1300, 0.45, 0.2); },
  alarm: () => { tone(880, 620, 0.25, 0.14, 'square'); }, bubble: () => tone(260 + Math.random() * 200, 620, 0.12, 0.25), bell: () => { tone(1568, 1560, 0.7, 0.2); tone(2350, 2340, 0.4, 0.08); }, bird: () => { for (const d of [0, 0.12, 0.2]) tone(2600 + Math.random() * 600, 3300, 0.07, 0.08, 'sine', d); },
};
/** Little speech blip, higher or lower for each person */
export function blip(pitch = 1) { if (!ctx || muted || ctx.state !== 'running') return; const f = 210 * pitch * (0.9 + Math.random() * 0.3); tone(f, f * 0.93, 0.055, 0.1, 'triangle'); }
export type Sound = keyof typeof SOUNDS;
const last: Record<string, number> = {};
/** side: -1 left to 1 right. With distance it gets quieter and duller. */
export function play(name: Sound, distance = 0, side = 0, loud = 1) {
  if (!ctx || muted || ctx.state !== 'running' || distance > 34) return;
  if (ctx.currentTime - (last[name] ?? -1) < 0.045) return;
  last[name] = ctx.currentTime;
  const g = ctx.createGain(), dull = ctx.createBiquadFilter(); g.gain.value = loud / (1 + (distance / 9) ** 1.4);
  dull.type = 'lowpass'; dull.frequency.value = Math.max(1400, 18000 / (1 + distance / 5)); g.connect(dull);
  if (ctx.createStereoPanner) { const pan = ctx.createStereoPanner(); pan.pan.value = Math.max(-1, Math.min(1, side)) * Math.min(0.75, distance / 6); dull.connect(pan).connect(out); } else dull.connect(out);
  bus = g; try { SOUNDS[name](); } finally { bus = out; }
}
