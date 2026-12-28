import * as THREE from 'three';
import { play } from '../audio';
import type { Level } from '../engine';
import { channels } from '../puzzles';
import { tr, txt } from '../lang';
import type { Shapes } from '../shapes';
import { Villain } from '../villain';
import { blobs, bush, flower, pine, rnd, rock, trail, World } from '../world';

/** The trail: x, z, height */
const PATH: [number, number, number][] = [[0, 56, 3], [-8, 46, 3], [-12, 36, 3], [-3, 27, 2.6], [6, 19, 2.6], [6, 12, 2.6], [6, 2, 3], [12, -7, 4.2], [18, -16, 5.4], [8, -25, 7], [-6, -30, 8.5], [-18, -37, 10], [-16, -48, 12], [-2, -54, 14.5], [10, -61, 17], [10, -71, 19.5], [0, -79, 22], [-2, -88, 23]];
const CREEK = 8;
const dense: [number, number, number][] = []; for (let i = 0; i + 1 < PATH.length; i++) for (let k = 0; k < 6; k++) { const a = PATH[i], b = PATH[i + 1], t = k / 6; dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } dense.push(PATH[PATH.length - 1]);
const LAKE = { x: 25, z: 38, r: 13 };
const bump = (x: number, z: number) => Math.sin(x * 0.21 + 1) * Math.cos(z * 0.17) * 1.6 + Math.sin(x * 0.09 - z * 0.12) * 2.2;
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function hill(x: number, z: number) {
  let s = 0, y = 0, d = 1e9; for (const p of dense) { const q = (p[0] - x) ** 2 + (p[1] - z) ** 2, k = 1 / (q + 2) ** 2; s += k; y += k * p[2]; if (q < d) d = q; } d = Math.sqrt(d); let h = y / s + smooth(4, 15, d) * (bump(x, z) + 1.8) + smooth(15, 40, d) * 5 * (z < 0 ? 0.4 : 1);
  if (z < -74) h = 23 + (h - 23) * smooth(9, 17, Math.hypot(x + 2, z + 85)); // summit plateau
  const l = Math.hypot(x - LAKE.x, z - LAKE.z); h = l < LAKE.r + 7 ? h + (1.6 - h) * smooth(LAKE.r + 7, LAKE.r + 1, l) - smooth(LAKE.r + 1, LAKE.r - 4, l) * 2.6 : h;
  const c = Math.abs(z - CREEK - Math.sin(x * 0.15) * 0.8); return c < 4 ? Math.min(h, h + (-1.4 - h) * smooth(3.6, 1.7, c)) : h;
}
const PLANKS = [[-14, 41], [11, 33], [-9, 21], [15, 21]], WHEEL = { x: 23, z: -17 };
const RANGER = { name: 'Ranger Heike', skin: '#e3aa8c', hair: '#8a4a2a', style: 'long' as const, shirt: '#4d7a45', legs: '#6b5a3a', outfit: 'casual' as const, hat: 'felt' as const, pitch: 1.2, face: { brow: '#8a4a2a', lips: true } };

const deer = (s: Shapes) => { s.ball(0.5, '#a8643a', 0, 1.15, 0, 0.8, 0.85, 1.5).ball(0.28, '#a8643a', 0, 1.95, 0.85, 0.85, 1, 1.2).cyl(0.17, 0.24, 0.75, '#a8643a', 0, 1.6, 0.62, 0.5).ball(0.1, '#22142e', 0, 1.9, 1.17).ball(0.16, '#ffffff', 0, 1.3, -0.72); for (const x of [-0.22, 0.22]) { for (const z of [-0.45, 0.45]) s.cyl(0.08, 0.07, 0.95, '#8a4a2a', x, 0.45, z); s.cyl(0.035, 0.05, 0.7, '#e8dcc8', x, 2.45, 0.75, -0.2, 0, x * -1.6).cyl(0.03, 0.03, 0.35, '#e8dcc8', x * 1.7, 2.55, 0.9, 0.9).ball(0.05, '#22142e', x * 0.9, 2.03, 1.02); } };
const lynx = (s: Shapes) => { s.ball(0.42, '#d89a5c', 0, 0.85, 0, 0.8, 0.85, 1.45).ball(0.33, '#d89a5c', 0, 1.3, 0.68).ball(0.17, '#fff3dc', 0, 1.2, 0.93, 1.2, 0.8, 0.8).ball(0.06, '#22142e', 0, 1.26, 1.07).ball(0.13, '#22142e', 0, 1, -0.68); for (const x of [-0.2, 0.2]) { s.add(new THREE.ConeGeometry(0.12, 0.34, 5), '#d89a5c', x, 1.65, 0.6).add(new THREE.ConeGeometry(0.035, 0.2, 5), '#22142e', x, 1.88, 0.6).ball(0.055, '#ffe28a', x * 0.65, 1.38, 0.96).ball(0.13, '#fff3dc', x * 1.4, 1.12, 0.75, 0.6, 1.3, 0.7); for (const z of [-0.38, 0.4]) s.cyl(0.1, 0.11, 0.65, '#d89a5c', x, 0.33, z); } for (let i = 0; i < 7; i++) s.ball(0.06, '#6b3f22', (i % 2 ? 1 : -1) * 0.3, 1 + (i % 3) * 0.08, -0.45 + i * 0.13); };
const boar = (s: Shapes) => { s.ball(0.55, '#5a4236', 0, 0.8, 0, 0.85, 0.9, 1.4).ball(0.36, '#5a4236', 0, 0.85, 0.75).cyl(0.13, 0.2, 0.4, '#8a6a58', 0, 0.75, 1.1, Math.PI / 2).box(0.12, 0.25, 1.2, '#2e211c', 0, 1.32, -0.05); for (const x of [-0.2, 0.2]) { s.add(new THREE.ConeGeometry(0.1, 0.24, 5), '#5a4236', x, 1.22, 0.65).ball(0.05, '#ffffff', x * 0.8, 0.98, 1.05).add(new THREE.ConeGeometry(0.04, 0.2, 5), '#ffffff', x * 0.75, 0.78, 1.2); for (const z of [-0.45, 0.4]) s.cyl(0.09, 0.08, 0.45, '#2e211c', x * 1.2, 0.22, z); } };
const ANIMALS = [{ name: 'the red deer', build: deer, x: -8, z: -41, away: [-24, -30] }, { name: 'the lynx', build: lynx, x: -27, z: -46, away: [-8, -46] }, { name: 'the wild boar', build: boar, x: 3, z: -47, away: [12, -52] }];

export const harz: Level = {
  id: 'harz', title: 'The Harz Hike', place: 'Harz mountains', world: 1, outfit: 'hike', tune: 'harz', intro: 'Up to the summit with Alex and Joshua. The bridge is broken, the water wheel stands still and the lynx is shy.',
  build() {
    const w = new World({ top: '#3f9fe6', bottom: '#dff3f2', sun: '#fff0c8', power: 2.6, ambient: 1.7, ground: '#9cc08a', from: [26, 34, 16], hills: '#5f9c86', near: 45, far: 170 }), S = w.S, r = rnd(11);
    w.bounds = { x0: -40, x1: 42, z0: -96, z1: 62 }; w.water = 0.35; w.start = { x: 0, z: 56, yaw: Math.PI + 0.5 };
    w.surface = (x, z, y) => (Math.abs(z - CREEK) < 5 && y > 2 && Math.abs(x - 6) < 2 ? 'wood' : dense.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.8) ? 'sand' : 'grass');
    w.terrain(-56, 58, -110, 74, 1, hill, g => {
      g.fillStyle = '#74bf5e'; g.fillRect(-56, -110, 114, 184); blobs(g, r, 420, -56, 58, -110, 74, ['#69b255', '#82cc69', '#5fa850'], 3); blobs(g, r, 160, -56, 58, -110, -50, ['#9a9f8a', '#8aa878', '#a8ab98'], 2.4);
      g.fillStyle = '#e6cf94'; g.beginPath(); g.arc(LAKE.x, LAKE.z, LAKE.r + 1.6, 0, 7); g.fill(); g.fillStyle = '#3d8fb8'; g.beginPath(); g.arc(LAKE.x, LAKE.z, LAKE.r - 1, 0, 7); g.fill();
      trail(g, Array.from({ length: 40 }, (_, i) => [-60 + i * 3.1, CREEK + Math.sin((-60 + i * 3.1) * 0.15) * 0.8]), 5, '#8f8a7a'); trail(g, PATH.map(p => [p[0], p[1]]), 2.9, '#e2bd7c', '#b98f55'); trail(g, [[18, -16], [21, -16]], 2.4, '#e2bd7c'); g.fillStyle = '#c9c0ae'; g.beginPath(); g.arc(-2, -86, 8.5, 0, 7); g.fill(); blobs(g, r, 60, -10, 6, -94, -78, ['#b5ad9e', '#d8d0c0'], 0.8);
    }, 14);
    w.pool(LAKE.x, LAKE.z, LAKE.r * 2 + 1, LAKE.r * 2 + 1, 0.75, '#4fb3d9', true); w.pool(0, CREEK, 120, 9, 0.2, '#5fc0e6');
    // Forest, away from trail and water
    const trees: { x: number; z: number; s: number }[] = []; for (let i = 0; i < 1500 && trees.length < 330; i++) { const x = -52 + r() * 106, z = -88 + r() * 156; if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 4 || Math.abs(z - CREEK) < 6 || Math.hypot(x - WHEEL.x, z - WHEEL.z) < 9 || Math.hypot(x + 2, z + 85) < 15) continue; if (dense.some(p => Math.hypot(p[0] - x, p[1] - z) < 5) || trees.some(t => Math.hypot(t.x - x, t.z - z) < 2.6)) continue; if (z < -62 && r() < 0.5) continue; if (ANIMALS.some(a => Math.hypot(a.x - x, a.z - z) < 4.5) || PLANKS.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.5)) continue; trees.push({ x, z, s: (z < -60 ? 0.6 : 0.9) + r() * 0.5 }); }
    w.scatter(pine(), trees, 0.4, 5);
    const free = (n: number, min: number) => { const l: { x: number; z: number; s: number }[] = []; for (let i = 0; i < 900 && l.length < n; i++) { const x = -42 + r() * 86, z = -92 + r() * 152; if (Math.abs(z - CREEK) < 5 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2 || dense.some(p => Math.hypot(p[0] - x, p[1] - z) < min) || Math.hypot(x - WHEEL.x, z - WHEEL.z) < 7) continue; l.push({ x, z, s: 0.7 + r() * 0.8 }); } return l; };
    w.scatter(rock(), free(48, 3.4), 0.85, 0.9); w.scatter(bush(), free(70, 2.8)); w.scatter(flower('#c06ae0'), free(80, 2)); w.scatter(flower('#ffe14a'), free(60, 2)); w.scatter(s => { s.cyl(0.1, 0.13, 0.35, '#fff3dc', 0, 0.17, 0).ball(0.26, '#e2452f', 0, 0.4, 0, 1, 0.6, 1).ball(0.05, '#ffffff', 0.12, 0.52, 0.08).ball(0.05, '#ffffff', -0.1, 0.52, 0.12); }, free(30, 2.2));
    // Signs, benches, bridge heads
    w.at(-3.4, 50, 0.5, () => { w.sign('SUMMIT 1141 m', 3, 0.8, '#ffd83a', '#22142e', 0, 2.2, 0, 0, 1); }); w.at(9.6, 15.5, -0.3, () => { w.sign('BRIDGE', 2.2, 0.7, '#ffd83a', '#22142e', 0, 1.9, 0, 0, 1); }); w.at(13.5, -13, 0.6, () => { w.sign('WATER WHEEL', 2.8, 0.7, '#ffd83a', '#22142e', 0, 1.9, 0, 0, 1); }); w.at(-13, -33.5, 0.7, () => { w.sign('LYNX\nFOREST', 2.2, 1.2, '#ffd83a', '#22142e', 0, 2, 0, 0, 1); });
    w.at(14.5, 33.5, -1.9, () => w.bench(0, 0, 0)); w.at(-2, -26.5, 0.3, () => w.bench(0, 0, 0));
    for (const z of [12.1, 4]) for (const x of [4.4, 7.6]) w.at(x, z, 0, () => { S.cyl(0.18, 0.2, 2, '#8a5a34', 0, 0.8, 0); w.solid(0, 0, 0, 1.8, 0.22); }, 2.6);
    // Mine wheel house
    w.at(WHEEL.x + 3.5, WHEEL.z - 2.5, -Math.PI / 2 - 0.2, () => { w.block(5, 3.4, 4, '#7a4a2a', 0, 0, 0); for (const y of [0.6, 1.3, 2, 2.7]) S.box(5.1, 0.08, 4.1, '#5a3420', 0, y, 0); for (const k of [-1, 1]) S.box(3.4, 0.2, 5, '#4a5568', k * 1.35, 4.3, 0, 0, 0, -k * 0.65); S.box(1.2, 2, 0.2, '#3d6b46', 0, 1, 2.05); w.block(0.6, 0.6, 9, '#8a5a34', -3.4, 3.4, 0); });
    // Summit: weather mast, cairn, witches' dance
    w.at(-7.5, -88, 0.5, () => { w.block(5, 3.4, 4, '#d9d4c8', 0, 0, 0); S.box(5.4, 0.3, 4.4, '#4a5568', 0, 3.5, 0).box(1.1, 2, 0.1, '#3d6b46', 0, 1, 2.04).cyl(0.16, 0.3, 12, '#ffffff', 1.4, 9, 0).cyl(0.32, 0.32, 1.4, '#e2452f', 1.4, 7, 0).cyl(0.26, 0.26, 1.4, '#e2452f', 1.4, 11, 0).ball(0.3, '#e2452f', 1.4, 15.1, 0); });
    w.at(1.5, -91, 0, () => { S.lump(1.9, '#9a94a8', 0, 0.8, 0, 1.2, 1, 1).lump(1, '#8a849a', 1.7, 0.5, 0.6).lump(0.9, '#a8a2b6', -1.6, 0.4, 0.5); w.solid(0, 0, 0, 2.4, 1.9); w.sign('SUMMIT', 2.2, 0.7, '#ffffff', '#c8492f', 0, 1.7, 2.02, 0, 0); });
    w.at(6.5, -84, -0.8, () => { S.cyl(0.03, 0.05, 2.6, '#8a5a34', 0, 1.3, 0.1, 0.9).add(new THREE.ConeGeometry(0.5, 1.2, 8), '#5a3a86', 0, 1.6, 0).ball(0.28, '#9ad07a', 0, 2.35, 0).cyl(0.55, 0.55, 0.05, '#22142e', 0, 2.55, 0).add(new THREE.ConeGeometry(0.28, 0.75, 8), '#22142e', 0, 2.9, 0).add(new THREE.ConeGeometry(0.09, 0.35, 6), '#9ad07a', 0, 2.3, 0.35, Math.PI / 2).cyl(0.4, 0.5, 0.7, '#9a94a8', 0, 0.35, 0); w.solid(0, 0, 0, 2.5, 0.5); });
    // Stamp boxes
    for (const [x, z] of [[3.6, 0], [15.5, -20], [-5.2, -82]]) w.at(x, z, x > 10 ? 0.8 : 0.4, () => { S.cyl(0.08, 0.08, 1.2, '#8a5a34', 0, 0.6, 0).box(0.6, 0.5, 0.4, '#3d6b46', 0, 1.35, 0).box(0.7, 0.1, 0.5, '#22142e', 0, 1.64, 0).box(0.3, 0.3, 0.03, '#ffffff', 0, 1.35, 0.21); w.solid(0, 0, 0, 1.6, 0.25); });
    // Rock steps to a lookout with an arepa
    [[17, -66, 1.2], [19.2, -67.6, 2.2], [21.2, -69.8, 3.2]].forEach(([x, z, y]) => { const b = w.height(x, z); w.S.cyl(1.25, 1.5, y + 1.5, '#9a94a8', x, b + y / 2 - 0.75, z, 0, 0, 0, 9); w.solid(x, z, b - 1, b + y, 1.25); w.solids[w.solids.length - 1].y1 = b + y; w.solids[w.solids.length - 1].y0 = b - 1; });
    w.person(RANGER, -10.6, 44.5, 0.9);
    w.arepas = [new THREE.Vector3(-22, 0, 48), new THREE.Vector3(12, 0, 46), new THREE.Vector3(29, 0, 2), new THREE.Vector3(-20, 0, -28), new THREE.Vector3(21.2, w.height(21.2, -69.8) + 3.2, -69.8), new THREE.Vector3(-13, 0, -84)];
    return w;
  },
  async run(g) {
    const w = g.world, heike = w.people[0], jonas = new Villain(g); let stamps = 0; const wheel = new THREE.Group();
    const spokes = w.thing(s => { for (const x of [-0.5, 0.5]) s.add(new THREE.TorusGeometry(2.3, 0.16, 8, 26).rotateY(Math.PI / 2), '#8a5a34', x, 0, 0); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s.box(1.2, 0.12, 0.75, '#b9713a', 0, Math.sin(a) * 2.2, Math.cos(a) * 2.2, -a); if (i < 6) s.box(0.14, 4.4, 0.16, '#6b3f22', 0.5, 0, 0, a).box(0.14, 4.4, 0.16, '#6b3f22', -0.5, 0, 0, a); } s.cyl(0.22, 0.22, 3.4, '#4d4a57', 0, 0, 0, 0, 0, Math.PI / 2); }, WHEEL.x + 0.2, w.height(WHEEL.x, WHEEL.z) + 2.3, WHEEL.z - 1.2, 0.2); wheel.add(spokes); w.group.add(wheel); w.solid(WHEEL.x + 0.2, WHEEL.z - 1.2, w.height(WHEEL.x, WHEEL.z), w.height(WHEEL.x, WHEEL.z) + 4, 0, 0.8, 2.4);
    let turning = 0; g.each(dt => { if (turning) { spokes.rotation.x += dt * turning; if (Math.random() < 0.5) g.burst(new THREE.Vector3(WHEEL.x, w.height(WHEEL.x, WHEEL.z) + 4.4, WHEEL.z + 0.5), '#8fe3ff', 1, { up: 1, spread: 1 }); } if (Math.random() < dt * 0.35) play('bird', 8 + Math.random() * 12, Math.random() * 2 - 1); });
    const stamp = async (x: number, z: number) => { await g.use({ x, z, label: 'Stamp', r: 2 }); stamps++; play('stamp'); g.shout(txt`Stamp ${stamps} of 3`); };
    await g.wait(0.5);
    await g.say('Alex: Fresh air, forest, and only twenty kilometres. A gentle start!', 'Rafa: Alex, my grandmother says “gentle” when she means “short”.', 'Joshua: You get a hiking book, Rafa. Collect three stamps up to the summit and you’re an honorary Harz local.');
    g.task('Talk to Ranger Heike', 'Follow the trail'); await g.use({ x: -10.6, z: 44.5, label: 'Talk', r: 2.8 }); heike.pose = 'wave';
    await g.say('Ranger Heike: Morning! The storm took the footbridge. Its four planks are lying around the pond somewhere.', 'Ranger Heike: And stay out of the water. It is meltwater, it wakes you up better than coffee.');
    const planks = PLANKS.map(([x, z], i) => w.thing(s => { s.box(2.6, 0.18, 0.6, '#d8a46a').box(2.4, 0.04, 0.06, '#8a5a34', 0, 0.1, 0.1); }, x, w.height(x, z) + 0.75, z, i));
    g.task('Find the 4 planks', '0 of 4'); await g.attempt('Find the 4 planks', 'The storm scattered four planks around the pond. Follow the yellow arrows and walk into a plank to pick it up. You need them to rebuild the bridge.', () => { g.task('Find the 4 planks', '0 of 4'); return g.collect(planks.map(o => ({ o })), n => g.task('Find the 4 planks', txt`${n} of 4`), 1.8); });
    const spot = { x: 6, z: 13.2 }; g.task('Rebuild the bridge', 'Keep the button pressed'); await g.use({ ...spot, label: 'Build', hold: 2.4, r: 2.8 });
    await g.fade(() => { w.thing(s => { for (let i = 0; i < 15; i++) s.box(2.9, 0.16, 0.6, i % 2 ? '#d8a46a' : '#c9924f', 0, 0, -4.4 + i * 0.63); for (const x of [-1.45, 1.45]) { s.box(0.14, 0.12, 9, '#8a5a34', x, 0.95, 0).box(0.2, 0.3, 9, '#6b3f22', x * 0.8, -0.2, 0); for (const z of [-3, 0, 3]) s.box(0.14, 1, 0.14, '#8a5a34', x, 0.45, z); } }, 6, 2.62, 8.1); w.solid(6, 8.1, 2.2, 2.7, 0, 1.5, 4.7); for (const x of [-1.6, 1.6]) w.solid(6 + x, 8.1, 1.5, 4.4, 0, 0.12, 4.4); });
    g.tip('Alex', 'German engineering, built by a Venezuelan. It holds!'); g.task('Cross the bridge'); await g.go(6, 1.5, 2.2);
    g.task('Collect a stamp', '0 of 3 in the hiking book'); await stamp(3.6, 1);
    g.task('Go to the water wheel', 'Follow the trail uphill'); await g.go(19, -15.5, 3.2);
    await g.say('Joshua: For centuries, water wheels like this one drove the pumps in the Harz silver mines.', 'Rafa: Pumps, deep holes in the ground… so you were practising for oil!', 'Alex: But somebody has twisted all the channels.'); await jonas.appear();
    await g.say('Jonas: That was me. No water, no wheel. No wheel, no stamp. And without stamps you will never belong here.', 'Rafa: You climbed all the way up here for that?', 'Jonas: In a suit and leather shoes. That is how much I dislike you. Smoke bomb!'); jonas.vanish(); g.tip('Alex', 'Can you lead the water back to the wheel, Rafa?');
    await g.use({ x: 20.6, z: -14.6, label: 'Channels', r: 2.6 }); await g.attempt('Lead the water to the wheel', 'Tap a channel piece to turn it. Connect the pieces so that the water runs from the left side to the wheel on the right.', () => channels(g, 'Lead the water to the wheel', 'Tap a piece to turn it. The water comes in on the left, the wheel is on the right.', 'The old wheel is turning again!')); turning = 1.3; play('jet');
    await g.wait(1.4); g.task('Collect a stamp', '1 of 3 in the hiking book'); await stamp(15.5, -19);
    g.task('Walk to the lynx forest'); await g.go(-16, -36, 4);
    await g.say('Ranger Heike: Psst, it’s me again, over the radio. We need photos of three animals for the national park.', 'Joshua: Go slowly. If you get too close, they run away.', 'Rafa: I grew up with parrots. They pose for money.');
    await g.attempt('Photograph 3 animals', 'Take a photo of three different animals. Walk slowly towards one until the Photo button appears. If you get too close it runs away, and while it runs the photo is blurry.', async () => {
    const herd = ANIMALS.map(a => { const o = w.thing(a.build, a.x, w.height(a.x, a.z), a.z, Math.random() * 6); return { ...a, o, home: [a.x, a.z], seen: false, flee: 0, face: o.rotation.y }; });
    const off = g.each(dt => { for (const a of herd) { const d = Math.hypot(a.o.position.x - g.hero.pos.x, a.o.position.z - g.hero.pos.z); if (!a.seen && d < 4.4 && !a.flee) { a.flee = 1; play('bird', 3); const name = tr(a.name); g.tip('Alex', txt`Too close! ${name[0].toUpperCase() + name.slice(1)} is running away.`); const [hx, hz] = a.home; a.home = [a.away[0], a.away[1]]; a.away = [hx, hz]; } if (a.flee) { const [tx, tz] = a.home, dx = tx - a.o.position.x, dz = tz - a.o.position.z, l = Math.hypot(dx, dz); if (l < 0.4) a.flee = 0; else { a.o.position.x += (dx / l) * 11 * dt; a.o.position.z += (dz / l) * 11 * dt; a.o.rotation.y = Math.atan2(dx, dz); a.o.position.y = w.height(a.o.position.x, a.o.position.z) + Math.abs(Math.sin(g.t * 12)) * 0.4; } } else a.o.position.y = w.height(a.o.position.x, a.o.position.z) + Math.sin(g.t * 2) * 0.02; } });
    let n = 0; const rest = [...herd]; const sub = () => g.task('Photograph 3 animals', txt`${n} of 3, keep your distance`); sub();
    while (rest.length) { const k = await g.useAny(rest.map(a => ({ x: 0, z: 0, follow: a.o, label: 'Photo', r: 10 }))), a = rest[k]; if (a.flee) { g.tip('Joshua', 'Blurry. Wait until it stands still.'); continue; } g.hero.yaw = Math.atan2(a.o.position.x - g.hero.pos.x, a.o.position.z - g.hero.pos.z); g.flash(); a.seen = true; rest.splice(k, 1); n++; g.shout(txt`Got ${tr(a.name)}!`); sub(); }
    off();
    });
    g.task('Climb to the summit', 'Follow the trail'); g.tip('Rafa', 'One lynx, one deer, one very grumpy pig.'); await g.go(-1.5, -83, 3.5);
    await jonas.appear(); await g.say('Jonas: Looking for the last stamp? It is in my jacket. Rules are rules: no stamp, no summit!', 'Joshua: He climbed a mountain in leather shoes. He won’t run for long. Go, Rafa!');
    await jonas.chase('Catch Jonas', 'He has the summit stamp', [[2, -79], [9, -80], [9.5, -87], [4, -87.5], [-1.5, -86.5], [-4, -79.5]], ['Too slow! My grandmother hikes faster!', 'Running is forbidden up here! Except for me!', 'I could do this all day! *pant*', 'Time out! My shoes are killing me!'], 2);
    await g.say('Jonas: Take your ridiculous stamp. I will write a complaint. Three pages.', 'Rafa: Do you want to be in the group photo?', 'Jonas: …With you? Never. Is my tie straight? NEVER! Smoke bomb!'); jonas.vanish();
    g.task('Collect the last stamp', '2 of 3 in the hiking book'); await stamp(-5.2, -81);
    await g.say('Rafa: Up here you can see everything. And nothing. Is that fog or Lower Saxony?', 'Alex: Both. The summit is foggy on most days of the year, so today you’re lucky.', 'Joshua: Group photo! Everybody say “Käsekuchen”!');
    // Group photo
    g.frozen++; const cx = -1, cz = -86.5, y = w.height(cx, cz); g.friendsFollow = false; [g.alex, g.hero, g.joshua].forEach((p, i) => { p.pos.set(cx + (i - 1) * 1.35, w.floor(cx + (i - 1) * 1.35, 99, cz), cz); p.yaw = 0; p.speed = 0; p.pose = 'cheer'; });
    g.film = cam => { cam.position.set(cx + Math.sin(g.t * 0.3) * 0.7, y + 1.9, cz + 6.6); cam.lookAt(cx, y + 1.6, cz); }; await g.wait(1.6); g.flash(); await g.wait(1.2); g.flash(); await g.wait(1.4); g.film = null; g.frozen--; g.friendsFollow = true; [g.alex, g.hero, g.joshua].forEach(p => { p.pose = 'idle'; });
    await g.cheer(1.8);
  },
};
