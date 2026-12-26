import * as THREE from 'three';
import alex from './faces/alex.webp';
import joshua from './faces/joshua.webp';
import rafa from './faces/rafa.webp';

/** The three friends. To swap a face, replace the picture: square, cut out, transparent around the face. */
export const PHOTOS = { rafa, alex, joshua };
export type HeroId = keyof typeof PHOTOS;

/** Part of the head sphere that the photo covers: half width, top edge and height in radians */
const PATCH = { half: 1.23, top: Math.PI / 2 - 0.92, height: 1.98 };
const W = 2048, H = 1024;

/** Paints the whole head to match the photo: the skin colour at its edge runs on outwards, so no seam shows. The face itself stays as it is. */
function headFrom(img: HTMLImageElement, hair: string): HTMLCanvasElement {
  const w = 256, h = 128, n = w * h;
  const x = ((Math.PI / 2 - PATCH.half) / (Math.PI * 2)) * W, y = (PATCH.top / Math.PI) * H, pw = (PATCH.half / Math.PI) * W, ph = (PATCH.height / Math.PI) * H;
  const canvas = (cw: number, ch: number) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d', { willReadFrequently: cw === w })!; g.imageSmoothingQuality = 'high'; return [c, g] as const; };
  const [small, sg] = canvas(w, h); sg.drawImage(img, (x * w) / W, (y * h) / H, (pw * w) / W, (ph * h) / H);
  const d = sg.getImageData(0, 0, w, h), px = d.data;

  // Safe pixels: opaque and away from the edge, where hair or background shines through
  let safe = new Uint8Array(n); for (let i = 0; i < n; i++) safe[i] = px[i * 4 + 3] > 250 ? 1 : 0;
  for (let k = 0; k < 2; k++) safe = safe.map((v, i) => v && safe[i - 1] && safe[i + 1] && safe[i - w] && safe[i + w] ? 1 : 0);
  // Mean skin tone without beard, eyes and highlights
  const light = (i: number) => px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2], sorted = [...safe.keys()].filter(i => safe[i]).map(light).sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.5)] ?? 0, hi = sorted[Math.floor(sorted.length * 0.9)] ?? 765;
  const skin = [0, 0, 0], col = new Float32Array(n * 3); let count = 0;
  for (let i = 0; i < n; i++) if (safe[i] && light(i) >= lo && light(i) <= hi) { count++; for (let c = 0; c < 3; c++) skin[c] += px[i * 4 + c]; }
  for (let c = 0; c < 3; c++) skin[c] /= count || 1;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) col[i * 3 + c] = safe[i] ? px[i * 4 + c] : skin[c];
  for (let k = 0; k < 90; k++) for (let j = 1; j < h - 1; j++) for (let i = 0; i < w; i++) {
    const o = j * w + i; if (safe[o]) continue;
    const l = (j * w + ((i + w - 1) % w)) * 3, r = (j * w + ((i + 1) % w)) * 3;
    for (let c = 0; c < 3; c++) { const v = (col[l + c] + col[r + c] + col[(o - w) * 3 + c] + col[(o + w) * 3 + c]) * 0.2494 + skin[c] * 0.0024; col[o * 3 + c] += (v - col[o * 3 + c]) * 1.6; }
  }
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) px[i * 4 + c] = col[i * 3 + c]; px[i * 4 + 3] = 255; }
  const [out, og] = canvas(W, H); sg.putImageData(d, 0, 0); og.drawImage(small, 0, 0, W, H);

  // Photo with a soft edge on top
  let soft = Float32Array.from(safe);
  for (let k = 0; k < 3; k++) soft = soft.map((v, i) => (v + (soft[i - 1] ?? 0) + (soft[i + 1] ?? 0) + (soft[i - w] ?? 0) + (soft[i + w] ?? 0)) / 5);
  for (let i = 0; i < n; i++) px[i * 4 + 3] = Math.max(0, Math.min(1, soft[i] * 1.6 - 0.6)) * 255;
  sg.putImageData(d, 0, 0);
  const [face, fg] = canvas(W, H); fg.drawImage(img, x, y, pw, ph); fg.globalCompositeOperation = 'destination-in'; fg.drawImage(small, 0, 0, W, H);
  og.drawImage(face, 0, 0);

  // Hair: temples, sideburns and back of the head
  const at = (a: number, t: number) => [((Math.PI / 2 + a) / (Math.PI * 2)) * W, (t / Math.PI) * H] as const;
  og.fillStyle = hair;
  for (const s of [-1, 1]) for (const turn of [0, W]) {
    og.beginPath(); let first = true;
    for (const [a, t] of [[0.98, 0.6], [1.04, 1.2], [1.2, 1.42], [1.2, 1.72], [1.36, 1.74], [1.42, 1.5], [1.72, 1.5], [1.8, 1.95], [2.1, 2.12], [3.2, 2.16], [3.2, 0], [0.98, 0]]) { const [u, v] = at(s * a, t); if (first) og.moveTo(u + turn, v); else og.lineTo(u + turn, v); first = false; }
    og.fill();
  }
  return out;
}

const heads: Partial<Record<HeroId, THREE.Texture>> = {};
/** Texture for the whole head of a friend; loadHeads must have finished */
export const headTexture = (id: HeroId) => heads[id]!;
export async function loadHeads(hair: Record<HeroId, string>) {
  for (const id of Object.keys(PHOTOS) as HeroId[]) {
    const img = new Image(); img.src = PHOTOS[id]; await img.decode();
    const t = new THREE.CanvasTexture(headFrom(img, hair[id])); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; heads[id] = t;
  }
}

/** Drawn cartoon face for everyone else */
export interface Drawn { /** slanted brows and a sneer */ sly?: boolean; /** slanted brows and a wide open, shouting mouth */ cross?: boolean; brow: string; beard?: 'full' | 'moustache'; glasses?: boolean; lips?: boolean; old?: boolean }
const S = 256;
export function drawnFace(o: Drawn): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!;
  const dot = (x: number, y: number, rx: number, ry: number, col: string) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const line = (w: number, col: string, ...p: number[]) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); };
  const ink = '#22142e';
  for (const d of [-1, 1]) {
    dot(128 + d * 42, 108, 25, 30, ink); dot(128 + d * 42, 108, 20, 25, '#fff'); dot(128 + d * 37, 112, 11, 14, ink); dot(128 + d * 37 - 4, 106, 4, 5, '#fff');
    dot(128 + d * 72, 152, 18, 12, 'rgba(255,90,80,.35)'); if (o.sly) { dot(128 + d * 42, 82, 27, 13, 'rgba(90,50,110,.55)'); line(14, o.brow, 128 + d * 72, 50, 128 + d * 46, 58, 128 + d * 16, 84); } else if (o.cross) line(15, o.brow, 128 + d * 72, 52, 128 + d * 46, 60, 128 + d * 14, 86); else line(11, o.brow, 128 + d * 66, 72, 128 + d * 44, 56, 128 + d * 20, 70);
    if (o.lips) for (const k of [0, 1]) line(5, ink, 128 + d * (60 + k * 5), 92 + k * 9, 128 + d * (68 + k * 5), 86 + k * 9, 128 + d * (74 + k * 5), 84 + k * 10);
    if (o.old) line(4, 'rgba(34,20,46,.35)', 128 + d * 34, 150, 128 + d * 48, 156, 128 + d * 58, 150);
    if (o.glasses) { g.strokeStyle = ink; g.lineWidth = 8; g.beginPath(); g.arc(128 + d * 42, 110, 35, 0, 7); g.stroke(); line(8, ink, 128 + d * 77, 106, 128 + d * 100, 100, 128 + d * 118, 100); }
  }
  if (o.glasses) line(8, ink, 121, 106, 128, 102, 135, 106);
  if (o.beard === 'full') { g.fillStyle = o.brow; g.beginPath(); g.moveTo(38, 140); g.quadraticCurveTo(60, 176, 128, 158); g.quadraticCurveTo(196, 176, 218, 140); g.quadraticCurveTo(226, 250, 128, 254); g.quadraticCurveTo(30, 250, 38, 140); g.fill(); }
  if (o.cross) { dot(128, 200, 38, 32, '#d8455a'); dot(128, 200, 31, 25, ink); dot(128, 214, 18, 9, '#ff8a8a'); g.fillStyle = '#fff'; g.fillRect(108, 179, 40, 8); } else if (o.lips) { dot(128, 192, 22, 10, '#d8455a'); line(4, ink, 108, 191, 128, 199, 148, 191); } else if (o.sly) { line(10, ink, 94, 198, 122, 180, 164, 188); line(6, ink, 158, 180, 168, 184, 170, 194); } else { g.fillStyle = ink; g.beginPath(); g.arc(128, 180, 28, 0.1, Math.PI - 0.1); g.fill(); g.fillStyle = '#fff'; g.fillRect(106, 183, 44, 9); }
  if (o.beard === 'moustache') { line(22, o.brow, 126, 168, 100, 160, 72, 180); line(22, o.brow, 130, 168, 156, 160, 184, 180); }
  dot(128, 146, 14, 13, 'rgba(200,90,60,.55)');
  return c;
}
