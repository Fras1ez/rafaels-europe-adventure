import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Drawn, drawnFace, headTexture, type HeroId, PHOTOS } from './faces';
import { Shapes, toonHead, toonMap } from './shapes';

const INK = 0.05, UPPER = 0.2, R = 0.47;
export type Outfit = 'casual' | 'lab' | 'hike' | 'winter' | 'rig' | 'smart' | 'suit' | 'dirndl';
export type HairStyle = 'short' | 'swept' | 'crop' | 'bun' | 'long' | 'none';
export type Hat = 'beanie' | 'helmet' | 'goggles' | 'felt' | 'cap' | 'top';
export interface Look {
  name: string; hero?: HeroId; face?: Drawn; skin: string; hair: string; style: HairStyle; wide?: number;
  shirt: string; legs: string; shoe?: string; accent?: string; hat?: Hat; outfit?: Outfit; pitch?: number;
}
export const HEROES: Record<HeroId, Look> = {
  rafa: { name: 'Rafa', hero: 'rafa', skin: '#c08a5c', hair: '#1f1a1c', style: 'short', shirt: '#2a3568', legs: '#5a6b8c', shoe: '#ffffff', accent: '#ffc22e', pitch: 1 },
  alex: { name: 'Alex', hero: 'alex', skin: '#c68a70', hair: '#4a2f22', style: 'swept', wide: 1.12, shirt: '#2b2738', legs: '#6b5a48', shoe: '#5a3a26', accent: '#38b26a', pitch: 0.8 },
  joshua: { name: 'Joshua', hero: 'joshua', skin: '#c39a84', hair: '#4a3a30', style: 'crop', shirt: '#cfd6e6', legs: '#2c3450', shoe: '#22142e', accent: '#3d7bea', pitch: 0.9 },
};

export class Person {
  root = new THREE.Group(); body = new THREE.Group(); head = new THREE.Group();
  armL = new THREE.Group(); armR = new THREE.Group(); foreL = new THREE.Group(); foreR = new THREE.Group(); legL = new THREE.Group(); legR = new THREE.Group();
  /** Things held in both hands in front of the chest */
  tray = new THREE.Group();
  pos = this.root.position; yaw = 0; speed = 0; air = false;
  pose: 'idle' | 'carry' | 'cheer' | 'sit' | 'wave' | 'work' | 'eat' | 'drink' = 'idle'; /** spoonfuls per second */ pace = 0.5;
  throwing = 0; phase = Math.random() * 6; talk = 0; outfit: Outfit;
  /** Walks here by itself when set (friends and extras) */
  target: { x: number; z: number } | null = null;

  constructor(public look: Look, outfit: Outfit = look.outfit ?? 'casual') { this.outfit = outfit; this.root.add(this.body); this.dress(outfit); }
  get name() { return this.look.name; }

  dress(outfit: Outfit) {
    this.outfit = outfit; const L = this.look, k = L.wide ?? 1, accent = L.accent ?? '#ffc22e';
    this.root.clear(); this.body.clear(); for (const g of [this.head, this.armL, this.armR, this.foreL, this.foreR, this.legL, this.legR]) g.clear();
    this.root.add(this.body);
    const c = { shirt: L.shirt, legs: L.legs, shoe: L.shoe ?? '#22142e', sleeve: L.shirt, hand: L.skin, bare: false };
    if (outfit === 'casual' && L.hero === 'rafa') c.bare = true;
    if (outfit === 'lab') { c.shirt = c.sleeve = '#ffffff'; }
    if (outfit === 'hike') { c.shirt = c.sleeve = accent; c.legs = '#7a6a4c'; c.shoe = '#6b3f22'; }
    if (outfit === 'winter') { c.shirt = c.sleeve = L.hero ? { rafa: '#e2452f', alex: '#2f8f5b', joshua: '#2f62d0' }[L.hero] : L.shirt; c.legs = '#3a3f5c'; c.shoe = '#4a2c1e'; c.hand = '#22142e'; }
    if (outfit === 'rig') { c.shirt = c.sleeve = c.legs = L.hero ? '#dc2a20' : L.shirt; c.shoe = '#ffd23e'; c.hand = '#ffd23e'; }
    if (outfit === 'smart') { c.shirt = L.hero ? '#fff7e6' : L.shirt; c.sleeve = c.shirt; }
    if (outfit === 'suit') { c.shirt = c.sleeve = c.legs = L.hero ? { rafa: '#27315e', alex: '#3a3a46', joshua: '#4b5670' }[L.hero] : L.shirt; c.shoe = '#22142e'; }

    const part = (g: THREE.Group, x: number, y: number, parent: THREE.Object3D, build: (s: Shapes) => void) => { const s = new Shapes(INK); g.position.set(x, y, 0); build(s); g.add(s.mesh()); parent.add(g); };
    // Legs
    const leg = (s: Shapes) => { s.cyl(0.16 * k, 0.14, 0.5, c.legs, 0, -0.22).ball(0.2, c.shoe, 0, -0.47, 0.07, 0.95, 0.62, 1.45); if (outfit === 'rig') s.cyl(0.17 * k, 0.17, 0.08, '#fff27a', 0, -0.28); };
    part(this.legL, 0.19 * k, 0.6, this.root, leg); part(this.legR, -0.19 * k, 0.6, this.root, leg);
    // Torso
    const t = new Shapes(INK), front = 0.35 * k;
    if (outfit === 'dirndl') t.cyl(0.34, 0.62, 0.62, c.legs, 0, 0.62, 0, 0, 0, 0, 18).cyl(0.36, 0.5, 0.5, '#fff7e6', 0, 0.64, 0.12, 0, 0, 0, 18).add(new THREE.CapsuleGeometry(0.33, 0.22, 6, 14), c.shirt, 0, 1.08, 0).box(0.06, 0.34, 0.06, '#fff7e6', 0, 1.1, 0.32);
    else if (outfit === 'winter') { t.ball(0.44 * k, c.shirt, 0, 0.98, 0, 1, 1.08, 0.95); for (const y of [0.78, 0.98, 1.18]) t.add(new THREE.TorusGeometry(0.4 * k, 0.07, 8, 18).rotateX(Math.PI / 2), c.shirt, 0, y, 0, 0, 0, 0, [1, 1, 0.95]); t.add(new THREE.TorusGeometry(0.27, 0.11, 8, 16).rotateX(Math.PI / 2), accent, 0, 1.4, 0.02).box(0.17, 0.42, 0.09, accent, 0.16, 1.14, 0.42, -0.1, 0, 0.12); }
    else t.add(new THREE.CapsuleGeometry(0.36 * k, 0.33, 6, 14), c.shirt, 0, 0.98, 0);
    // Trousers reach up to the waist
    if (['casual', 'smart', 'hike', 'winter'].includes(outfit)) { const wr = outfit === 'winter' ? 0.42 : 0.375; t.add(new THREE.SphereGeometry(wr * k, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), c.legs, 0, outfit === 'winter' ? 0.74 : 0.79, 0); }
    if (outfit === 'casual' || outfit === 'smart') {
      if (outfit === 'casual' || !L.hero) t.cyl(0.4 * k, 0.4 * k, 0.12, '#22142e', 0, 0.76, 0, 0, 0, 0, 20);
      if (L.hero === 'joshua') { if (outfit === 'casual') for (const x of [-0.24, -0.16, 0.16, 0.24]) t.box(0.025, 0.5, 0.05, '#7d88a8', x, 1.02, front * (Math.abs(x) > 0.2 ? 0.78 : 0.9)); tie(t, '#1f3f9e', front); }
      if (L.hero === 'alex' && outfit === 'casual') collar(t, '#ffffff', front);
      if (outfit === 'smart' && L.hero) { t.cyl(0.38 * k, 0.4 * k, 0.5, { rafa: '#7a2f45', alex: '#38694a', joshua: '#33457c' }[L.hero], 0, 0.95, 0, 0, 0, 0, 16); collar(t, '#ffffff', front); for (const y of [0.82, 0.94, 1.06]) t.ball(0.035, '#ffc22e', 0, y, front + 0.06); }
      if (!L.hero && L.accent) t.box(0.5, 0.62, 0.08, L.accent, 0, 0.9, front, -0.05);
    } else if (outfit === 'lab') { t.cyl(0.38 * k, 0.47 * k, 0.5, '#ffffff', 0, 0.66, 0, 0, 0, 0, 16).box(0.17, 0.5, 0.06, L.hero ? L.shirt : L.accent ?? '#3d7bea', 0, 1.16, front - 0.02, -0.06).box(0.13, 0.11, 0.05, '#c9d3e6', 0.2, 1.12, front - 0.03).box(0.025, 0.14, 0.06, '#3d7bea', 0.22, 1.17, front - 0.02).box(0.03, 0.44, 0.05, '#aab4ca', 0, 0.68, 0.45 * k); }
    else if (outfit === 'hike') { t.cyl(0.4 * k, 0.4 * k, 0.12, '#22142e', 0, 0.76, 0, 0, 0, 0, 20).ball(0.36, '#d8703a', 0, 1.06, -0.46, 0.95, 1.2, 0.7).box(0.46, 0.2, 0.2, '#8a4a26', 0, 0.82, -0.62).cyl(0.13, 0.13, 0.66, '#5a78c8', 0, 1.52, -0.46, 0, 0, Math.PI / 2); for (const x of [-0.22, 0.22]) t.box(0.09, 0.56, 0.06, '#8a4a26', x, 1.1, front - 0.03, -0.1); }
    else if (outfit === 'rig') { t.cyl(0.39 * k, 0.39 * k, 0.1, '#fff27a', 0, 0.82, 0); for (const x of [-0.2, 0.2]) t.box(0.1, 0.5, 0.06, '#fff27a', x, 1.1, front, -0.1); }
    else if (outfit === 'suit') { t.cyl(0.37 * k, 0.41 * k, 0.26, c.shirt, 0, 0.74, 0).add(new THREE.ConeGeometry(0.19, 0.46, 3), '#ffffff', 0, 1.12, front - 0.05, Math.PI - 0.06, 0, 0, [1, 1, 0.3]); tie(t, L.hero ? { rafa: '#ffc22e', alex: '#38b26a', joshua: '#3d7bea' }[L.hero] : L.accent ?? '#c0392b', front + 0.05); }
    this.body.add(t.mesh());

    // Head
    const h = new Shapes(INK), photo = !!L.hero, w = photo ? 0.86 : 0.95;
    const hat: Hat | undefined = L.hat ?? (outfit === 'winter' ? 'beanie' : outfit === 'rig' ? 'helmet' : outfit === 'lab' ? 'goggles' : undefined);
    h.ball(R, L.skin, 0, 0, 0, w, 1.05, 0.98); for (const x of [-1, 1]) h.ball(0.11, L.skin, x * R * w, -0.03, 0, 0.6, 1, 0.8);
    const cap = hat && hat !== 'goggles';
    if (L.style !== 'none') {
      const shell = (r: number, open: number, tilt: number) => h.add(new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, open).scale(w, 1.05, 0.98), L.hair, 0, 0.012, -0.01, tilt);
      if (cap) shell(R * 1.05, 1.2, -0.62); else shell(R * 1.09, 1.24, -0.6);
      if (!cap) {
        if (L.style === 'short') for (let i = 0; i < 14; i++) { const a = (i / 13 - 0.5) * 2.3, row = i % 2; h.lump(0.085, L.hair, Math.sin(a) * (0.33 - row * 0.05), 0.385 + row * 0.055 - Math.abs(a) * 0.035, Math.cos(a) * 0.27 - row * 0.07, 1.25, 0.75, 1.1); }
        if (L.style === 'swept') for (let i = 0; i < 6; i++) h.add(new THREE.SphereGeometry(0.13, 12, 8), L.hair, -0.23 + i * 0.09, 0.4 + Math.sin(i * 0.6) * 0.045, 0.19 + Math.sin(i * 0.63) * 0.03, 0.1, 0.5, -0.25, [1.5, 0.5, 0.95]);
        if (L.style === 'crop') for (let i = 0; i < 7; i++) h.add(new THREE.ConeGeometry(0.08, 0.17, 5), L.hair, -0.24 + i * 0.08, 0.45 - Math.abs(i - 3) * 0.018, 0.2 - Math.abs(i - 3) * 0.015, 0.95, 0, -0.3);
        if (L.style === 'bun') h.ball(0.2, L.hair, 0, 0.5, -0.2);
      }
      if (L.style === 'long') h.ball(0.44, L.hair, 0, -0.16, -0.17, 1, 1.15, 0.72);
    }
    if (hat === 'beanie') { h.add(new THREE.SphereGeometry(0.5, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), accent, 0, 0.2, -0.03, -0.12, 0, 0, [0.95, 0.9, 1]).cyl(0.49, 0.5, 0.15, '#ffffff', 0, 0.24, -0.02, -0.12, 0, 0, 22).ball(0.13, '#ffffff', 0, 0.68, -0.1); }
    if (hat === 'helmet') { const col = L.hero ? '#ffffff' : '#ffd23e'; h.add(new THREE.SphereGeometry(0.52, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), col, 0, 0.25, 0, 0, 0, 0, [0.98, 0.98, 1.08]).cyl(0.535, 0.55, 0.07, col, 0, 0.26, 0, 0, 0, 0, 24).cyl(0.4, 0.42, 0.045, col, 0, 0.27, 0.32, 0.06, 0, 0, 24); }
    if (hat === 'goggles') { h.cyl(0.475 * w, 0.475 * w, 0.06, '#22142e', 0, 0.21, -0.02, -0.25, 0, 0, 22); for (const x of [-1, 1]) h.cyl(0.13, 0.13, 0.09, '#22142e', x * 0.14, 0.34, 0.37, Math.PI / 2 - 0.6, 0, 0, 14).cyl(0.1, 0.1, 0.1, '#8fe3ff', x * 0.14, 0.345, 0.38, Math.PI / 2 - 0.6, 0, 0, 14); }
    if (hat === 'felt') h.cyl(0.28, 0.38, 0.32, '#3d6b46', 0, 0.5, -0.02).cyl(0.6, 0.6, 0.06, '#3d6b46', 0, 0.33, -0.02).cyl(0.4, 0.4, 0.08, '#ffc22e', 0, 0.4, -0.02);
    if (hat === 'cap') h.add(new THREE.SphereGeometry(0.5, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2), accent, 0, 0.18, -0.02, 0, 0, 0, [0.95, 0.8, 1]).cyl(0.3, 0.32, 0.05, accent, 0, 0.24, 0.42, 0.12);
    if (hat === 'top') h.cyl(0.34, 0.32, 0.5, '#22142e', 0, 0.62, -0.02).cyl(0.54, 0.54, 0.05, '#22142e', 0, 0.38, -0.02).cyl(0.345, 0.345, 0.09, '#c0392b', 0, 0.46, -0.02);
    this.head.add(h.mesh());
    if (L.hero) {
      const parts = [new THREE.SphereGeometry(R * 1.012, 40, 28).scale(w, 1.05, 0.98)];
      for (const x of [-1, 1]) {
        const ear = new THREE.SphereGeometry(0.114, 14, 10).scale(0.6, 1, 0.8).translate(x * R * w, -0.03, 0), uv = ear.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.25 + (x * 1.2) / (Math.PI * 2), 1 - 1.85 / Math.PI);
        parts.push(ear);
      }
      const m = new THREE.Mesh(mergeGeometries(parts), toonHead(headTexture(L.hero))); this.head.add(m);
    } else {
      const tex = new THREE.CanvasTexture(drawnFace(L.face ?? { brow: L.hair })); tex.colorSpace = THREE.SRGBColorSpace;
      const f = new THREE.Mesh(new THREE.SphereGeometry(R * 1.015, 24, 16, Math.PI / 2 - 0.92, 1.84, Math.PI / 2 - 0.72, 1.64), toonMap(tex)); f.scale.set(w, 1.05, 0.98); this.head.add(f);
    }
    this.head.position.y = 1.82; this.body.add(this.head);

    // Arms: the shoulder ball sits half inside the torso
    const thick = 0.145, sx = 0.37 * k;
    const upper = (s: Shapes) => { s.ball(thick * 1.12, c.sleeve).cyl(thick, thick * 0.86, UPPER, c.sleeve, 0, -UPPER / 2).ball(thick * 0.86, c.bare ? L.skin : c.sleeve, 0, -UPPER, 0); };
    const fore = (d: number) => (s: Shapes) => { s.cyl(thick * 0.82, 0.11, 0.24, c.bare ? L.skin : c.sleeve, 0, -0.1).ball(0.125, c.hand, 0, -0.3, 0, 0.9, 1.05, 1).ball(0.055, c.hand, d * 0.06, -0.28, 0.11, 1, 1.4, 1); };
    part(this.armL, sx, 1.25, this.body, upper); part(this.armR, -sx, 1.25, this.body, upper);
    part(this.foreL, 0, -UPPER, this.armL, fore(-1)); part(this.foreR, 0, -UPPER, this.armR, fore(1));
    this.tray.position.set(0, 1.06, 0.62); this.body.add(this.tray);
  }

  /** Puts something into the hands; null empties them */
  carry(o: THREE.Object3D | null) { this.tray.clear(); if (o) this.tray.add(o); this.pose = o ? 'carry' : 'idle'; }

  animate(dt: number, t: number) {
    const v = this.speed, run = Math.min(v / 5, 1), air = this.air; this.phase += dt * (3 + v * 1.7);
    const swing = Math.sin(this.phase) * run, b = this.body, legs = this.legL.rotation, legr = this.legR.rotation;
    this.throwing = Math.max(0, this.throwing - dt * 3.2); this.talk = Math.max(0, this.talk - dt);
    legs.set(air ? -0.7 : swing * 0.95, 0, 0); legr.set(air ? 0.5 : -swing * 0.95, 0, 0); this.legL.position.y = this.legR.position.y = 0.6;
    b.position.set(0, Math.abs(Math.cos(this.phase)) * 0.09 * run + Math.sin(t * 2.6 + this.yaw) * 0.012, 0); b.rotation.set(run * 0.1, 0, Math.sin(this.phase) * 0.07 * run);
    this.head.scale.setScalar(1); const nod = this.talk > 0 ? Math.sin(t * 13) * 0.06 : 0;
    this.head.rotation.set(-run * 0.08 + nod, 0, Math.sin(this.phase * 0.5) * 0.05);
    this.armL.rotation.set(air ? -2.2 : -swing * 0.85 + run * 0.15, 0, air ? 0.45 : 0.16); this.foreL.rotation.set(air ? -0.35 : -0.25 - run * 0.95, 0, 0);
    this.armR.rotation.set(air ? -2.2 : swing * 0.85 + run * 0.15, 0, air ? -0.45 : -0.16); this.foreR.rotation.set(air ? -0.35 : -0.25 - run * 0.95, 0, 0);
    if (this.talk > 0 && this.pose === 'idle') { this.armR.rotation.set(-0.7 + Math.sin(t * 5) * 0.25, 0, -0.25); this.foreR.rotation.x = -1.1; }
    // Sits at a table; bite: 0 = spoon in the bowl, 1 = at the mouth
    if (this.pose === 'eat' || this.pose === 'drink') {
      const turn = t * this.pace * Math.PI * 2, bite = this.pose === 'drink' ? 1 : 0.5 - Math.cos(turn) * 0.5, chew = this.pose === 'eat' ? Math.sin(t * 17) * 0.035 * (1 - bite) : 0;
      legs.set(-1.45, 0, 0.12); legr.set(-1.45, 0, -0.12); this.legL.position.y = this.legR.position.y = 0.35; b.position.set(0, -0.25, 0); b.rotation.set(0.2 - bite * 0.16, 0, 0);
      this.armR.rotation.set(-0.7 - bite * 0.75, 0, 0.2 + bite * 0.3); this.foreR.rotation.set(-0.5 - bite * 0.75, 0, 0.1 + bite * 0.5); this.head.rotation.set(0.18 - bite * 0.2, 0, 0); this.head.scale.set(1 + chew, 1 - chew, 1 + chew);
      if (this.pose === 'drink') { this.armL.rotation.set(-1.45, 0, -0.35); this.foreL.rotation.set(-0.95, 0, -0.35); this.foreR.rotation.set(-0.95, 0, 0.35); this.armR.rotation.z = 0.35; this.head.rotation.x = -0.35; } else { this.armL.rotation.set(-0.85, 0, -0.05); this.foreL.rotation.set(-0.5, 0, -0.1); }
    }
    switch (this.pose) {
      case 'carry': this.armL.rotation.set(-0.72, 0, -0.12); this.armR.rotation.set(-0.72, 0, 0.12); this.foreL.rotation.set(-0.85, 0, 0); this.foreR.rotation.set(-0.85, 0, 0); break;
      case 'cheer': { const up = Math.abs(Math.sin(t * 7 + this.phase * 0)); b.position.y += up * 0.22; this.legL.position.y = this.legR.position.y = 0.6 + up * 0.22; this.armL.rotation.set(-2.9, 0, 0.35 + up * 0.2); this.armR.rotation.set(-2.9, 0, -0.35 - up * 0.2); this.foreL.rotation.x = this.foreR.rotation.x = -0.2; break; }
      case 'wave': this.armR.rotation.set(0, 0, -2.5); this.foreR.rotation.set(0, 0, Math.sin(t * 9) * 0.5); break;
      case 'work': this.armL.rotation.set(-1.1 + Math.sin(t * 11) * 0.35, 0, -0.1); this.armR.rotation.set(-1.1 - Math.sin(t * 11) * 0.35, 0, 0.1); this.foreL.rotation.x = this.foreR.rotation.x = -0.5; b.rotation.x = 0.3; break;
      case 'sit': legs.set(-1.45, 0, 0.12); legr.set(-1.45, 0, -0.12); this.legL.position.y = this.legR.position.y = 0.35; b.position.y -= 0.25; b.rotation.set(-0.12, 0, 0); this.armL.rotation.set(-0.9, 0, 0.1); this.armR.rotation.set(-0.9, 0, -0.1); this.foreL.rotation.x = this.foreR.rotation.x = -0.4; break;
    }
    if (this.throwing > 0) { this.armR.rotation.set(-0.6 - Math.sin(this.throwing * Math.PI * 0.6) * 2.6, 0, -0.18); this.foreR.rotation.x = -0.5; }
    this.root.rotation.y = this.yaw;
  }
}
const tie = (t: Shapes, col: string, z: number) => t.box(0.13, 0.1, 0.08, col, 0, 1.31, z - 0.06, -0.3).box(0.13, 0.42, 0.05, col, 0, 1.04, z + 0.015, -0.05);
const collar = (t: Shapes, col: string, z: number) => { for (const d of [-1, 1]) t.box(0.17, 0.12, 0.07, col, d * 0.1, 1.32, z - 0.09, -0.45, d * 0.35, d * 0.4); };

/** Small round portrait for dialogue */
const pics = new Map<string, string>();
export function portrait(look: Look): string {
  if (look.hero) return PHOTOS[look.hero];
  const key = look.name + (look.face?.cross ? '!' : ''); let p = pics.get(key); if (!p) pics.set(key, p = drawnFace(look.face ?? { brow: look.hair }).toDataURL()); return p;
}
