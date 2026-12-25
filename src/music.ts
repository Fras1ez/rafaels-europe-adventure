/** Three small original loops, calculated once: a joropo-like tune for the title, a walking song for Clausthal, a waltz for Austria. */
export type Tune = 'title' | 'harz' | 'wien';
type Note = [number, number]; // pitch (0 = rest), length in beats
interface Song { bpm: number; bar: number; swing: 'joropo' | 'walk' | 'waltz'; lead: OscillatorType; cutoff: number; melody: Note[]; chords: number[][] }
const Am = [45, 52, 57, 60, 64], Dm = [38, 45, 57, 62, 65], E7 = [40, 47, 56, 62, 64], G = [43, 50, 59, 62, 67], C = [36, 43, 60, 64, 67], F = [41, 48, 57, 60, 65], D = [38, 45, 57, 62, 66], Em = [40, 47, 59, 64, 67], G7 = [43, 50, 59, 62, 65], A7 = [45, 52, 57, 61, 67];
const SONGS: Record<Tune, Song> = {
  title: { bpm: 188, bar: 3, swing: 'joropo', lead: 'triangle', cutoff: 5200, chords: [Am, Am, E7, E7, E7, E7, Am, Am, A7, A7, Dm, Dm, Am, E7, Am, Am],
    melody: [[69, .5], [72, .5], [76, .5], [72, .5], [76, 1], [76, .5], [74, .5], [72, .5], [71, .5], [72, 1], [71, .5], [74, .5], [77, .5], [74, .5], [77, 1], [76, .5], [74, .5], [71, .5], [68, .5], [71, 1], [68, .5], [71, .5], [76, .5], [71, .5], [76, 1], [74, .5], [72, .5], [71, .5], [69, .5], [68, 1], [69, .5], [72, .5], [76, .5], [81, .5], [81, 1], [81, 2], [0, 1],
      [79, .5], [76, .5], [73, .5], [76, .5], [79, 1], [81, .5], [79, .5], [76, .5], [73, .5], [76, 1], [77, .5], [74, .5], [69, .5], [74, .5], [77, 1], [77, .5], [76, .5], [74, .5], [72, .5], [74, 1], [76, .5], [72, .5], [69, .5], [72, .5], [76, 1], [74, .5], [71, .5], [68, .5], [71, .5], [74, 1], [72, .5], [71, .5], [69, 1], [64, 1], [69, 2], [0, 1]] },
  harz: { bpm: 104, bar: 4, swing: 'walk', lead: 'sine', cutoff: 3000, chords: [G, Em, C, D, G, Em, C, G, C, G, Em, D, C, G, D, G],
    melody: [[67, 1], [71, .5], [74, .5], [74, 1], [71, 1], [76, 1.5], [74, .5], [71, 2], [72, 1], [76, .5], [74, .5], [72, 1], [71, 1], [69, 3], [0, 1], [67, 1], [71, .5], [74, .5], [79, 1], [74, 1], [76, 1.5], [74, .5], [71, 2], [72, 1], [71, .5], [69, .5], [71, 1], [69, 1], [67, 3], [0, 1],
      [76, 1], [79, 1], [76, 1], [72, 1], [74, 1.5], [71, .5], [67, 2], [71, 1], [74, 1], [76, 1], [71, 1], [69, 3], [0, 1], [76, 1], [79, 1], [76, .5], [74, .5], [72, 1], [71, 1.5], [74, .5], [74, 2], [72, .5], [71, .5], [69, 1], [66, 1], [69, 1], [67, 3], [0, 1]] },
  wien: { bpm: 160, bar: 3, swing: 'waltz', lead: 'sawtooth', cutoff: 1700, chords: [C, C, C, G7, G7, G7, G7, C, C, A7, Dm, Dm, F, C, G7, C],
    melody: [[60, 1], [64, 1], [67, 1], [67, 2], [79, 1], [79, 2], [76, 1], [76, 2], [0, 1], [59, 1], [62, 1], [67, 1], [67, 2], [77, 1], [77, 2], [74, 1], [76, 2], [0, 1], [72, 1], [76, 1], [79, 1], [81, 2], [79, 1], [77, 2], [76, 1], [74, 2], [69, 1], [72, 1], [74, 1], [77, 1], [76, 2], [72, 1], [71, 1], [74, 1], [71, 1], [72, 2], [0, 1]] },
};
const RATE = 32000, hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

async function render(song: Song): Promise<AudioBuffer> {
  const beatLen = 60 / song.bpm, beats = song.chords.length * song.bar, length = Math.round(beats * beatLen * RATE), c = new OfflineAudioContext(1, length + RATE, RATE);
  const mix = c.createDynamicsCompressor(); mix.threshold.value = -14; mix.ratio.value = 4; mix.connect(c.destination);
  const noise = c.createBuffer(1, RATE, RATE), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const note = (n: number, beat: number, len: number, vol: number, type: OscillatorType, cutoff: number, detune = 0, pluck = false) => {
    const at = beat * beatLen, end = at + len * beatLen, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = type; o.frequency.value = hz(n); o.detune.value = detune; f.type = 'lowpass'; f.frequency.value = cutoff;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + (pluck ? 0.004 : 0.03));
    if (pluck) g.gain.exponentialRampToValueAtTime(0.001, at + Math.max(0.25, len * beatLen * 1.6)); else { g.gain.setTargetAtTime(vol * 0.7, at + 0.05, 0.15); g.gain.setTargetAtTime(0, end - 0.04, 0.03); }
    o.connect(f).connect(g).connect(mix); o.start(at); o.stop(end + 0.7);
  };
  const shake = (beat: number, vol: number, len: number, freq: number) => { const at = beat * beatLen, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len); s.connect(f).connect(g).connect(mix); s.start(at, 0.1, len); };
  let beat = 0;
  for (const [n, len] of song.melody) {
    if (n) {
      if (song.swing === 'joropo') { note(n, beat, len, 0.34, 'triangle', song.cutoff, 0, true); note(n + 12, beat, len, 0.09, 'triangle', 7000, 4, true); }
      else if (song.swing === 'walk') { note(n + 12, beat, len * 0.95, 0.2, 'sine', 5000); note(n, beat, len * 0.95, 0.12, 'triangle', 2200, 5); }
      else for (const t of [-8, 8]) { note(n + (n < 66 ? 12 : 0), beat, len * 0.97, 0.1, 'sawtooth', song.cutoff, t); note(n + 12, beat, len * 0.97, 0.04, 'triangle', 4000, t); }
    }
    beat += len;
  }
  song.chords.forEach(([low, alt, ...chord], i) => {
    const b = i * song.bar;
    if (song.swing === 'joropo') {
      note(low, b, 1, 0.45, 'triangle', 700, 0, true); note(alt, b + 2, 0.8, 0.35, 'triangle', 700, 0, true);
      for (const [o, v] of [[0.5, .05], [1, .09], [1.5, .05], [2, .05], [2.5, .09]]) chord.forEach((n, j) => note(n, b + o + j * 0.03, 0.35, v, 'triangle', 3800, 0, true)); // cuatro
      for (let k = 0; k < 6; k++) shake(b + k / 2, k % 3 === 0 ? 0.1 : 0.05, 0.05, 6000); // maracas
    } else if (song.swing === 'walk') {
      note(low, b, 1.4, 0.36, 'triangle', 600, 0, true); note(alt, b + 2, 1.4, 0.3, 'triangle', 600, 0, true);
      for (let k = 0; k < 8; k++) note(chord[[0, 1, 2, 1, 0, 1, 2, 1][k]] + 0, b + k / 2, 0.5, 0.1, 'triangle', 2600, 0, true); // guitar
      for (const o of [1, 3]) shake(b + o, 0.04, 0.05, 5000);
    } else { note(low, b, 0.9, 0.42, 'triangle', 600, 0, true); for (const o of [1, 2]) for (const n of chord) note(n, b + o, 0.5, 0.05, 'sawtooth', 1500); }
  });
  const raw = (await c.startRendering()).getChannelData(0), loopBuffer = c.createBuffer(1, length, RATE), o = loopBuffer.getChannelData(0);
  for (let i = 0; i < length; i++) o[i] = raw[i] + (i < RATE ? raw[length + i] : 0);
  return loopBuffer;
}
const done: Partial<Record<Tune, Promise<AudioBuffer>>> = {};
export const loop = (t: Tune) => (done[t] ??= render(SONGS[t]));
