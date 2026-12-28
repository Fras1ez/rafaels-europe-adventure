import * as THREE from 'three';
import { Person, type Look, type Outfit } from './people';
import { gradient, ink, Shapes, toon } from './shapes';
import type { Sound } from './audio';
import { tr } from './lang';

export interface Solid { x: number; z: number; y0: number; y1: number; r: number; hx: number; hz: number; c: number; s: number; off?: boolean; /** Stops people but not the camera */ soft?: boolean }
export interface Mood { top: string; bottom: string; sun: string; power: number; ambient: number; ground: string; from: [number, number, number]; near?: number; far?: number; hills?: string | null; snowcaps?: boolean; fall?: 'snow' | null }
const STEP = 0.42, TAU = Math.PI * 2;
export const rnd = (seed: number) => { let q = (seed * 7919) % 2147483647 || 7; return () => ((q = (q * 16807) % 2147483647) / 2147483647); };

/** How far a circle must be pushed to leave an obstacle (null = no contact) */
function push(o: Solid, x: number, z: number, r: number): [number, number] | null {
  const dx = x - o.x, dz = z - o.z;
  if (o.r) { const d = Math.hypot(dx, dz), m = o.r + r - d; return m > 0 ? [(dx / (d || 1)) * m, (dz / (d || 1)) * m] : null; }
  const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, cx = Math.max(-o.hx, Math.min(o.hx, lx)), cz = Math.max(-o.hz, Math.min(o.hz, lz));
  let px = lx - cx, pz = lz - cz; const d = Math.hypot(px, pz);
  if (d >= r && d > 0) return null;
  if (d > 1e-6) { const k = (r - d) / d; px *= k; pz *= k; }
  else {
    if (Math.abs(lx) > o.hx + 1e-6 || Math.abs(lz) > o.hz + 1e-6) return null;
    const ex = o.hx - Math.abs(lx), ez = o.hz - Math.abs(lz);
    if (ex < ez) { px = (ex + r) * Math.sign(lx || 1); pz = 0; } else { pz = (ez + r) * Math.sign(lz || 1); px = 0; }
    if (r === 0) return [px || 1e-3, pz || 1e-3];
  }
  return [px * o.c + pz * o.s, -px * o.s + pz * o.c];
}

/** One level: its look, obstacles, extras and the terrain. Also the box of bricks the levels are built from. */
export class World {
  group = new THREE.Group(); solids: Solid[] = []; people: Person[] = []; ticks: ((dt: number, t: number) => void)[] = [];
  arepas: THREE.Vector3[] = []; start = { x: 0, z: 0, yaw: Math.PI }; S = new Shapes(0.07); angle = 0;
  bounds = { x0: -40, x1: 40, z0: -40, z1: 40 };
  /** Below this height the player has fallen into water */
  water = -Infinity; surface: (x: number, z: number, y: number) => Sound = () => 'grass';
  constructor(public mood: Mood) {}
  /** Closes the current block of shapes and hangs it into the level */
  flush() { if (!this.S.empty) { this.group.add(this.S.mesh()); this.S = new Shapes(0.07); this.S.base.copy(this.base0); } return this; }
  private base0 = new THREE.Matrix4();

  // ---- Terrain ----
  private grid: Float32Array | null = null; private gx = 0; private gz = 0; private gw = 0; private gh = 0; private gs = 1;
  height(x: number, z: number): number {
    const g = this.grid; if (!g) return 0;
    const u = Math.max(0, Math.min(this.gw - 1.001, (x - this.gx) / this.gs)), v = Math.max(0, Math.min(this.gh - 1.001, (z - this.gz) / this.gs)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * this.gw + i;
    // Same diagonal as the drawn triangles
    const h00 = g[o], h10 = g[o + 1], h01 = g[o + this.gw], h11 = g[o + this.gw + 1];
    return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  }
  /** Ground from a height function, painted from above with a canvas in world coordinates */
  terrain(x0: number, x1: number, z0: number, z1: number, step: number, h: ((x: number, z: number) => number) | null, paint: (g: CanvasRenderingContext2D) => void, px = 12) {
    const nx = h ? Math.round((x1 - x0) / step) : 1, nz = h ? Math.round((z1 - z0) / step) : 1, geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const scale = Math.min(px, 2048 / Math.max(x1 - x0, z1 - z0)), c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * scale); c.height = Math.round((z1 - z0) * scale);
    const g = c.getContext('2d')!; g.scale(scale, scale); g.translate(-x0, -z0); g.lineCap = g.lineJoin = 'round'; paint(g);
    if (h) { this.grid = new Float32Array((nx + 1) * (nz + 1)); this.gx = x0; this.gz = z0; this.gw = nx + 1; this.gh = nz + 1; this.gs = (x1 - x0) / nx; const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = h(p.getX(i), p.getZ(i)); this.grid[i] = y; p.setY(i, y); } geo.computeVertexNormals(); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map, gradientMap: gradient })); m.receiveShadow = true; this.group.add(m); return m;
  }
  pool(x: number, z: number, w: number, d: number, y: number, color = '#4fb3d9', round = false) {
    const m = new THREE.Mesh((round ? new THREE.CircleGeometry(w / 2, 40).scale(1, d / w, 1) : new THREE.PlaneGeometry(w, d)).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color, gradientMap: gradient, transparent: true, opacity: 0.86 }));
    m.position.set(x, y, z); this.group.add(m); this.ticks.push((_, t) => { m.position.y = y + Math.sin(t * 1.3) * 0.04; }); return m;
  }

  // ---- Collision ----
  resolve(p: THREE.Vector3, radius: number, tall: number): number {
    for (const o of this.solids) { if (o.off || p.y >= o.y1 - STEP || p.y + tall <= o.y0) continue; const v = push(o, p.x, p.z, radius); if (v) { p.x += v[0]; p.z += v[1]; } }
    const b = this.bounds; p.x = Math.max(b.x0, Math.min(b.x1, p.x)); p.z = Math.max(b.z0, Math.min(b.z1, p.z));
    return this.floor(p.x, p.y, p.z, radius * 0.5);
  }
  floor(x: number, y: number, z: number, r = 0): number {
    let g = this.height(x, z); for (const o of this.solids) if (!o.off && y >= o.y1 - STEP && o.y1 > g && push(o, x, z, r)) g = o.y1; return g;
  }
  blocked(x: number, y: number, z: number): boolean { if (y < this.height(x, z)) return true; for (const o of this.solids) if (!o.off && !o.soft && y > o.y0 && y < o.y1 && push(o, x, z, 0)) return true; return false; }
  free(from: THREE.Vector3, dir: THREE.Vector3, max: number, step = 0.3): number { for (let t = step; t < max; t += step) if (this.blocked(from.x + dir.x * t, from.y + dir.y * t, from.z + dir.z * t)) return t - step; return max; }

  // ---- Building ----
  /** Everything in fn is set up around (x, z), turned by ry and standing on the terrain */
  at(x: number, z: number, ry: number, fn: () => void, y?: number) {
    const keep = this.S.base.clone(), keep0 = this.base0.clone(), old = this.angle, p = this.spot(x, z);
    this.S.base.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y ?? this.height(p.x, p.z) - (old || keep.elements[13] ? keep.elements[13] : 0), z)); this.base0.copy(this.S.base); this.angle += ry;
    fn(); this.S.base.copy(keep); this.base0.copy(keep0); this.angle = old;
  }
  spot(x: number, z: number, y = 0) { return new THREE.Vector3(x, y, z).applyMatrix4(this.S.base); }
  solid(x: number, z: number, y0: number, y1: number, r: number, hx = 0, hz = 0, ry = 0): Solid {
    const p = this.spot(x, z), w = this.angle + ry, s = { x: p.x, z: p.z, y0: y0 + p.y, y1: y1 + p.y, r, hx, hz, c: Math.cos(w), s: Math.sin(w) }; this.solids.push(s); return s;
  }
  /** Box with collision; y is its lower edge */
  block(w: number, h: number, d: number, color: string, x: number, y: number, z: number, ry = 0) { this.S.box(w, h, d, color, x, y + h / 2, z, 0, ry); return this.solid(x, z, y, y + h, 0, w / 2, d / 2, ry); }
  drum(r: number, h: number, color: string, x: number, y: number, z: number, seg = 18) { this.S.cyl(r, r, h, color, x, y + h / 2, z, 0, 0, 0, seg); return this.solid(x, z, y, y + h, r); }
  stairs(x: number, z: number, ry: number, w: number, h: number, a: string, b: string) { this.at(x, z, ry, () => { const n = Math.ceil(h / 0.32); for (let i = 0; i < n - 1; i++) this.block(w, h - ((i + 1) * h) / n, 0.55, i % 2 ? a : b, 0, 0, (i + 0.5) * 0.55); }, 0); }
  /** Separate object (for things that move or disappear later) */
  thing(build: (s: Shapes) => void, x = 0, y = 0, z = 0, ry = 0, inkWidth = 0.06) { const s = new Shapes(inkWidth), g = new THREE.Group(); build(s); g.add(s.mesh()); g.position.set(x, y, z); g.rotation.y = ry; this.group.add(g); return g; }
  person(look: Look, x: number, z: number, yaw = 0, outfit?: Outfit) { const p = new Person(look, outfit); p.pos.set(x, this.floor(x, 99, z), z); p.yaw = yaw; this.people.push(p); this.group.add(p.root); this.solid(x, z, p.pos.y, p.pos.y + 2.2, 0.45); return p; }
  /** Many copies of the same thing in one go */
  scatter(build: (s: Shapes) => void, list: { x: number; z: number; s?: number; ry?: number; y?: number }[], radius = 0, tall = 4) {
    const s = new Shapes(0.09); build(s); const m = s.mesh(), line = m.children[0] as THREE.Mesh | undefined, mat = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), k = new THREE.Vector3();
    // Split into areas, so that those out of sight are not drawn
    const areas = new Map<string, typeof list>(); for (const p of list) { const key = `${Math.floor(p.x / 30)},${Math.floor(p.z / 30)}`; (areas.get(key) ?? areas.set(key, []).get(key)!).push(p); }
    for (const part of areas.values()) for (const [geo, material, shadow] of [[m.geometry, toon, true], ...(line ? [[line.geometry, ink, false]] : [])] as [THREE.BufferGeometry, THREE.Material, boolean][]) {
      const inst = new THREE.InstancedMesh(geo, material, part.length); inst.castShadow = shadow; inst.receiveShadow = shadow;
      part.forEach((p, i) => inst.setMatrixAt(i, mat.compose(v.set(p.x, p.y ?? this.height(p.x, p.z) - 0.05, p.z), q.setFromAxisAngle(up, p.ry ?? i * 1.7), k.setScalar(p.s ?? 1)))); inst.computeBoundingSphere(); this.group.add(inst);
    }
    if (radius) for (const p of list) { const y = p.y ?? this.height(p.x, p.z); this.solids.push({ x: p.x, z: p.z, y0: y, y1: y + tall * (p.s ?? 1), r: radius * (p.s ?? 1), hx: 0, hz: 0, c: 1, s: 0 }); }
  }
  /** Flat sign with text. post: height of the posts below it, 0 = hangs on a wall */
  sign(text: string, w: number, h: number, bg: string, fg: string, x: number, y: number, z: number, ry = 0, post = 0) {
    const m = label(tr(text), w, h, bg, fg), p = this.spot(x, z, y); m.position.copy(p); m.rotation.y = this.angle + ry; this.group.add(m);
    const n = [Math.sin(ry), Math.cos(ry)]; this.S.box(w + 0.16, h + 0.16, 0.1, '#22142e', x - n[0] * 0.07, y, z - n[1] * 0.07, 0, ry);
    if (post) for (const d of w > 1.6 ? [-1, 1] : [0]) { const px = x - n[0] * 0.1 + Math.cos(ry) * d * w * 0.4, pz = z - n[1] * 0.1 - Math.sin(ry) * d * w * 0.4; this.S.cyl(0.07, 0.07, y, '#8a5a34', px, y / 2, pz); this.solid(px, pz, 0, y, 0.1); }
    return m;
  }

  // ---- Props ----
  /** Half-timbered or plain house, front towards +z. snow puts a white cap on the roof. */
  house(x: number, z: number, ry: number, o: { w?: number; d?: number; h?: number; wall?: string; roof?: string; beam?: string | null; snow?: boolean; door?: string; floors?: number }) {
    const { w = 7, d = 6, h = 4.2, wall = '#fff3dc', roof = '#c8492f', beam = '#6b3f22', snow = false, door = '#3d6b46', floors = 2 } = o;
    this.at(x, z, ry, () => {
      const S = this.S; S.box(w, h, d, wall, 0, h / 2, 0); this.solid(0, 0, -1, h + 3, 0, w / 2, d / 2); S.box(w + 0.2, 0.5, d + 0.2, '#8d8798', 0, 0.2, 0);
      const rise = w * 0.42, shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
      S.add(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), wall, 0, h, -d / 2);
      const len = Math.hypot(w / 2, rise) + 0.55, a = Math.atan2(rise, w / 2);
      for (const k of [-1, 1]) { S.box(len, 0.22, d + 0.8, roof, k * (w / 4 + 0.14), h + rise / 2 - 0.02, 0, 0, 0, -k * a); if (snow) S.box(len - 0.1, 0.24, d + 0.7, '#ffffff', k * (w / 4 + 0.05), h + rise / 2 + 0.19, 0, 0, 0, -k * a); }
      S.box(0.8, 1.5, 0.8, '#a5523c', w * 0.22, h + rise * 0.85, -d * 0.2); if (snow) S.box(0.9, 0.2, 0.9, '#ffffff', w * 0.22, h + rise * 0.85 + 0.8, -d * 0.2);
      const f = d / 2 + 0.04, fh = h / floors;
      if (beam) { for (let i = 0; i <= floors; i++) S.box(w + 0.1, 0.17, 0.1, beam, 0, Math.min(h - 0.05, Math.max(0.5, i * fh)), f); for (const bx of [-w / 2 + 0.08, -w / 6, w / 6, w / 2 - 0.08]) S.box(0.17, h, 0.1, beam, bx, h / 2, f); for (const k of [-1, 1]) S.box(0.14, fh * 1.05, 0.08, beam, k * w * 0.335, h - fh / 2, f, 0, 0, k * 0.62); }
      const win = (wx: number, wy: number) => { S.box(0.98, 1.08, 0.12, '#ffffff', wx, wy, f + 0.03).box(0.78, 0.88, 0.14, snow ? '#ffd98a' : '#8fd0ee', wx, wy, f + 0.04).box(0.07, 0.88, 0.17, '#ffffff', wx, wy, f + 0.04); if (snow) S.box(1.1, 0.13, 0.26, '#ffffff', wx, wy - 0.58, f + 0.1); else S.box(1, 0.2, 0.26, '#a5523c', wx, wy - 0.62, f + 0.14).lump(0.17, '#e2455f', wx - 0.25, wy - 0.45, f + 0.15).lump(0.17, '#ff7a9a', wx + 0.2, wy - 0.45, f + 0.15); };
      for (let i = 1; i < floors; i++) for (const wx of [-w * 0.33, 0, w * 0.33]) win(wx, i * fh + fh * 0.55); for (const wx of [-w * 0.33, w * 0.33]) win(wx, fh * 0.62);
      S.box(1.25, 2.1, 0.16, '#ffffff', 0, 1.05, f).box(1, 1.95, 0.2, door, 0, 0.98, f + 0.02).ball(0.07, '#ffc22e', 0.34, 1, f + 0.15);
    });
  }
  lamp(x: number, z: number, color = '#22142e') { this.at(x, z, 0, () => { this.S.cyl(0.07, 0.11, 3.2, color, 0, 1.6, 0).box(0.42, 0.5, 0.42, '#ffe28a', 0, 3.4, 0).add(new THREE.ConeGeometry(0.42, 0.34, 4), color, 0, 3.8, 0, 0, Math.PI / 4); this.solid(0, 0, 0, 3.5, 0.14); }); }
  bench(x: number, z: number, ry: number) { this.at(x, z, ry, () => { this.S.box(2, 0.12, 0.55, '#b9713a', 0, 0.55, 0).box(2, 0.45, 0.1, '#b9713a', 0, 0.98, -0.26, -0.15); for (const d of [-0.8, 0.8]) this.S.box(0.12, 0.55, 0.5, '#4d4a57', d, 0.27, 0); this.solid(0, 0, 0, 0.6, 0, 1, 0.3); }); }
  barrel(x: number, z: number, color = '#b9713a') { this.at(x, z, 0, () => { this.S.cyl(0.42, 0.42, 1.1, color, 0, 0.55, 0).cyl(0.47, 0.47, 0.5, color, 0, 0.55, 0); for (const y of [0.22, 0.88]) this.S.cyl(0.46, 0.46, 0.08, '#4d4a57', 0, y, 0); this.solid(0, 0, 0, 1.1, 0.47); }); }
  table(x: number, z: number, ry: number, w: number, d = 1, top = '#d8a46a') { this.at(x, z, ry, () => { this.S.box(w, 0.12, d, top, 0, 1, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) this.S.box(0.12, 1, 0.12, '#8a5a34', a * (w / 2 - 0.15), 0.5, b * (d / 2 - 0.15)); this.solid(0, 0, 0, 1.06, 0, w / 2, d / 2); }); }
}

export function label(text: string, w: number, h: number, bg: string, fg: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.max(32, Math.round((512 * h) / w)); const g = c.getContext('2d')!, lines = text.split('\n');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(12, 12, c.width - 24, c.height - 24);
  let size = (c.height * (lines.length > 1 ? 0.76 : 0.62)) / lines.length; g.font = `${size}px "Lilita One"`;
  size *= Math.min(1, (c.width - 64) / Math.max(...lines.map(l => g.measureText(l).width))); g.font = `${size}px "Lilita One"`;
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.04));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

export const pine = (snow = false) => (s: Shapes) => { s.cyl(0.2, 0.28, 1, '#6b3f22', 0, 0.5, 0, 0, 0, 0, 7); [[1.5, 2, 1.7], [1.2, 1.8, 2.9], [0.8, 1.6, 4]].forEach(([r, h, y], i) => { s.add(new THREE.ConeGeometry(r, h, 9), ['#2f7d52', '#388c5c', '#43a06a'][i], 0, y, 0); if (snow) s.add(new THREE.ConeGeometry(r * 0.72, h * 0.62, 9), '#ffffff', 0, y + h * 0.24, 0); }); };
export const leafy = (a = '#58b04f', b = '#6fc25e') => (s: Shapes) => { s.cyl(0.18, 0.26, 1.7, '#7a4a2a', 0, 0.85, 0, 0, 0, 0, 7).lump(1.15, a, 0, 2.5, 0).lump(0.85, b, 0.6, 2.9, 0.3).lump(0.8, b, -0.6, 2.8, -0.2); };
export const rock = (c = '#9a94a8') => (s: Shapes) => { s.lump(0.8, c, 0, 0.35, 0, 1.2, 0.8, 1).lump(0.45, c, 0.75, 0.2, 0.3); };
export const bush = (c = '#4f9f4a') => (s: Shapes) => { s.lump(0.6, c, 0, 0.4, 0).lump(0.45, c, 0.5, 0.3, 0.15).lump(0.4, c, -0.45, 0.28, 0.1); };
export const flower = (c: string) => (s: Shapes) => { s.ink = false; for (const [x, z] of [[0, 0], [0.35, 0.2], [-0.25, 0.3]]) s.cyl(0.02, 0.02, 0.35, '#3d8a3f', x, 0.17, z, 0, 0, 0, 4).lump(0.1, c, x, 0.38, z, 1, 0.7, 1); };
/** Soft random blobs on the painted ground */
export function blobs(g: CanvasRenderingContext2D, r: () => number, n: number, x0: number, x1: number, z0: number, z1: number, colors: string[], size = 2.4) { for (let i = 0; i < n; i++) { g.fillStyle = colors[Math.floor(r() * colors.length)]; g.beginPath(); g.ellipse(x0 + r() * (x1 - x0), z0 + r() * (z1 - z0), size * (0.4 + r()), size * (0.25 + r() * 0.6), r() * TAU, 0, TAU); g.fill(); } }
export function trail(g: CanvasRenderingContext2D, pts: number[][], w: number, color: string, edge?: string) { const draw = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const m = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; g.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); } g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); g.stroke(); }; if (edge) { g.strokeStyle = edge; g.lineWidth = w + 0.5; draw(); } g.strokeStyle = color; g.lineWidth = w; draw(); }
export function tiles(g: CanvasRenderingContext2D, x0: number, x1: number, z0: number, z1: number, s: number, a: string, b: string, line: string) { for (let x = x0, i = 0; x < x1; x += s, i++) for (let z = z0, j = 0; z < z1; z += s, j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(x, z, Math.min(s, x1 - x), Math.min(s, z1 - z)); } g.strokeStyle = line; g.lineWidth = 0.05; for (let x = x0; x <= x1; x += s) { g.beginPath(); g.moveTo(x, z0); g.lineTo(x, z1); g.stroke(); } for (let z = z0; z <= z1; z += s) { g.beginPath(); g.moveTo(x0, z); g.lineTo(x1, z); g.stroke(); } }
