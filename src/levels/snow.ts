import * as THREE from 'three';
import { play } from '../audio';
import { turn, type Level } from '../engine';
import type { Person } from '../people';
import { exam, type Question } from '../puzzles';
import { num, txt } from '../lang';
import type { Shapes } from '../shapes';
import { Villain } from '../villain';
import { blobs, pine, rnd, tiles, World } from '../world';

/** Every attempt draws 8 of these, with the answers in a new order */
const QUESTIONS: Question[] = [
  { q: 'A reservoir has 1,000,000 m³ of rock with 20% porosity. 70% of the pore space is filled with oil. How much oil is that?', a: ['60,000 m³', '140,000 m³', '200,000 m³', '700,000 m³'], ok: 1, why: '1,000,000 × 0.2 × 0.7 = 140,000 m³.', clue: 'First work out the pores, then take only the part with oil in it.' },
  { q: 'A dry core weighs 120 g, full of water 132 g. Its volume is 60 cm³. Porosity? (1 cm³ of water weighs 1 g)', a: ['10%', '12%', '20%', '50%'], ok: 2, why: '12 g of water fill 12 cm³ of pores, and 12 ÷ 60 = 20%.', clue: 'The extra weight is the water in the pores. Compare it with the volume, not with the weight.' },
  { q: 'At 3 bar, 0.6 cm³ of water per second flow through a core. How much at 5 bar?', a: ['0.8 cm³/s', '1.0 cm³/s', '1.5 cm³/s', '3.0 cm³/s'], ok: 1, why: 'Flow grows in step with pressure: 0.6 ÷ 3 × 5 = 1.0 cm³/s.', clue: 'Our experiment in the lab gave a straight line through zero.' },
  { q: 'You double the pressure on a core, but use a liquid that is twice as viscous. The flow rate …', a: ['doubles', 'is cut in half', 'stays the same', 'is four times as high'], ok: 2, why: 'Darcy: twice the pressure doubles the flow, twice the viscosity halves it again.', clue: 'One change helps, the other one hurts.' },
  { q: 'The reservoir at 3000 m has 350 bar. Which is the lightest mud that holds it back? (0.0981 × density × depth)', a: ['1.10 kg/L', '1.15 kg/L', '1.20 kg/L', '1.30 kg/L'], ok: 2, why: '0.0981 × 1.20 × 3000 ≈ 353 bar. 1.15 kg/L gives only 338 bar.', clue: 'Without the density you get 294 bar. What is missing to reach 350?' },
  { q: 'While drilling, more mud comes out of the well than you pump in. What is happening?', a: ['The bit is worn out', 'Mud is leaking into the rock', 'The mud is drying out', 'Gas or oil is entering the well'], ok: 3, why: 'That is a kick: fluid from the rock pushes the mud out. Close the blowout preventer!', clue: 'Something must be pushing the extra mud out from below.' },
  { q: 'A well makes 1000 barrels a day and loses 20% every year. After how many years is it below 500 for the first time?', a: ['2 years', '3 years', '4 years', '5 years'], ok: 2, why: '800, 640, 512, 410: below 500 after 4 years.', clue: 'Always take the 20% off the new, smaller number.' },
  { q: 'A field holds 50 million barrels, and 15 million are produced. Water injection raises the total recovery to 45%. How much more oil is that?', a: ['7.5 million barrels', '15 million barrels', '22.5 million barrels', '27.5 million barrels'], ok: 0, why: '45% of 50 is 22.5 million, minus the 15 million already produced = 7.5 million.', clue: 'The 45% include what has already been produced.' },
  { q: 'Which order, from bottom to top, makes an oil field?', a: ['Seal, reservoir rock, source rock', 'Source rock, reservoir rock, seal', 'Reservoir rock, seal, source rock', 'Source rock, seal, reservoir rock'], ok: 1, why: 'Oil forms in the source rock, rises into the reservoir and is stopped by the seal.', clue: 'Oil is lighter than water, so it moves up until something stops it.' },
  { q: 'A rock has 30% porosity, but hardly anything flows through it. Which rock is it?', a: ['Clean sandstone', 'Gravel', 'Claystone', 'Limestone with wide cracks'], ok: 2, why: 'Claystone has many pores, but they are tiny and badly connected.', clue: 'Many parking spaces, but no roads between them.' },
  { q: 'A tank holds 318 m³ of oil. How many barrels is that? (1 barrel = 159 litres)', a: ['200', '2000', '5000', '20,000'], ok: 1, why: '318 m³ are 318,000 litres, and 318,000 ÷ 159 = 2000.', clue: 'One cubic metre is a thousand litres.' },
  { q: 'You add barite to the drilling mud. What is the main effect?', a: ['The mud cools the bit better', 'The mud gets thinner', 'The pressure at the bottom falls', 'The pressure at the bottom rises'], ok: 3, why: 'Barite makes the mud heavier, so its column presses harder on the bottom.', clue: 'Remember Uwe’s tank: what did barite change?' },
];
const mix = <T>(list: T[]) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
const paper = (): Question[] => mix(QUESTIONS).slice(0, 8).map(q => { const order = mix([0, 1, 2, 3]); return { ...q, a: order.map(k => q.a[k]), ok: order.indexOf(q.ok) }; });
const X0 = 300, LEN = 330; // sledge run beside the town
const centre = (z: number) => X0 + Math.sin(z * 0.032) * 11 + Math.sin(z * 0.013 + 1) * 7;
const slope = (z: number) => (60 - z) * 0.17 + Math.sin(z * 0.075) * 0.9; // z runs from 60 (top) up to 60+LEN; height falls
const run = (x: number, z: number) => { const d = Math.abs(x - centre(z)); return 58 + slope(z) + Math.max(0, d - 8) ** 1.25 * 0.42; };
const RIVALS = [{ name: 'Mara', x: -9, z: -13, c: '#8a5bd0', hair: '#7a3a1e' }, { name: 'Ole', x: 0, z: -17, c: '#ff8a3c', hair: '#e2c27a' }, { name: 'Tim', x: 9, z: -13, c: '#38b2a8', hair: '#2a2230' }];
const PILES = [[0, 25.5, 1.2], [-1.6, 21.5, 1.35], [1.4, 18, 1.4], [0, 14.5, 1.3]];
const TREES: { x: number; z: number; s: number }[] = [], OBST: { x: number; z: number; r: number; man?: boolean }[] = [], NOTES: { x: number; z: number }[] = [], RAMPS: { x: number; z: number }[] = [];
{ const r = rnd(8); for (let i = 0; i < 240; i++) { const z = 55 + r() * (LEN + 10), s = r() < 0.5 ? -1 : 1; TREES.push({ x: centre(z) + s * (10.5 + r() * 16), z, s: 0.9 + r() * 0.6 }); } for (let i = 0; i < 15; i++) { const z = 100 + i * 18, o = Math.sin(i * 2.4) * 5.6; OBST.push({ x: centre(z) + o, z, r: 0.75, man: i % 3 === 1 }); NOTES.push({ x: centre(z + 9) + Math.sin(i * 1.7 + 1) * 4.6, z: z + 9 }); } for (const z of [150, 235, 310]) RAMPS.push({ x: centre(z), z }); }
const snowman = (s: Shapes) => { s.ball(0.75, '#ffffff', 0, 0.6, 0).ball(0.55, '#ffffff', 0, 1.55, 0).ball(0.4, '#ffffff', 0, 2.3, 0).add(new THREE.ConeGeometry(0.09, 0.45, 6), '#ff8a3c', 0, 2.28, 0.55, Math.PI / 2).cyl(0.42, 0.42, 0.05, '#22142e', 0, 2.6, 0).cyl(0.27, 0.27, 0.4, '#22142e', 0, 2.8, 0); for (const d of [-1, 1]) s.ball(0.05, '#22142e', d * 0.14, 2.4, 0.36).cyl(0.03, 0.03, 0.8, '#6b3f22', d * 0.75, 1.75, 0, 0, 0, d * -1.1); };

/** Wooden market church with its onion dome */
export function church(w: World, x: number, z: number, snow = false) {
  const S = w.S, white = snow ? '#ffffff' : '#5a6880';
  w.at(x, z, 0, () => {
    w.block(13, 7, 9, '#5f8fb0', 0, 0, 0); for (let i = -6; i <= 6; i += 1) S.box(0.1, 7, 0.1, '#4d7996', i, 3.5, 4.55); for (const k of [-1, 1]) S.box(8.2, 0.3, 9.8, '#4a5568', k * 3.4, 8.6, 0, 0, 0, -k * 0.5).box(8, 0.3, 9.6, white, k * 3.3, 8.88, 0, 0, 0, -k * 0.5);
    w.block(4.4, 12, 4.4, '#5f8fb0', 0, 0, 3.4); S.box(4.8, 0.4, 4.8, white, 0, 12, 3.4).cyl(1.9, 2.4, 2.4, '#4a5568', 0, 13.4, 3.4, 0, 0, 0, 8).ball(2, '#4a5568', 0, 15.2, 3.4, 1, 0.75, 1).cyl(0.5, 0.7, 1.8, '#5f8fb0', 0, 17, 3.4, 0, 0, 0, 8).add(new THREE.ConeGeometry(0.8, 2.6, 8), '#4a5568', 0, 19, 3.4).ball(0.28, '#ffc22e', 0, 20.5, 3.4);
    S.box(2, 3, 0.2, '#6b3f22', 0, 1.5, 5.65).box(2.4, 3.4, 0.14, '#ffffff', 0, 1.7, 5.6).cyl(0.95, 0.95, 0.12, '#ffffff', 0, 9.4, 5.62, Math.PI / 2, 0, 0, 20).box(0.12, 0.75, 0.1, '#22142e', 0, 9.65, 5.72).box(0.5, 0.12, 0.1, '#22142e', 0.2, 9.4, 5.72); for (const x of [-4.4, 4.4]) S.box(1.4, 3, 0.16, '#ffffff', x, 3.6, 4.58).box(1.1, 2.7, 0.2, '#ffd98a', x, 3.6, 4.6);
  });
}
export const snow: Level = {
  id: 'snow', title: 'Snow and the Big Exam', place: 'Clausthal-Zellerfeld', world: 1, outfit: 'winter', tune: 'harz', intro: 'Exam day, and half a metre of snow. Dig yourself out, win the snowball fight and sledge to the university.',
  build() {
    const w = new World({ top: '#6fa9d8', bottom: '#e9f1fa', sun: '#fff1dc', power: 2, ambient: 1.9, ground: '#c9d6ec', from: [24, 30, 18], hills: '#a9bfd8', snowcaps: false, near: 40, far: 150, fall: 'snow' }), S = w.S, r = rnd(6);
    w.bounds = { x0: -29, x1: 29, z0: -30, z1: 34 }; w.start = { x: 0, z: 30, yaw: Math.PI }; w.surface = () => 'snow';
    w.terrain(-70, 70, -70, 70, 1, null, g => { g.fillStyle = '#f4f8ff'; g.fillRect(-70, -70, 140, 140); blobs(g, r, 260, -70, 70, -70, 70, ['#e6eefb', '#ffffff', '#dfe9f8'], 3); g.fillStyle = '#d6deee'; g.beginPath(); g.arc(0, -8, 15, 0, 7); g.fill(); g.fillRect(-2.6, 0, 5.2, 34); tiles(g, -4, 4, -12, -4, 1, '#cfd8ea', '#dbe3f1', '#b9c5dc'); }, 14);
    // Wooden church
    church(w, 0, -25, true);
    const cols = ['#e8b36a', '#c96f5a', '#7fa9c9', '#8fb58a', '#d9c27a', '#b98ab0'];
    [[-14, 29, Math.PI / 2 + 0.4], [14, 29, -Math.PI / 2 - 0.4], [-21, 18, Math.PI / 2], [21, 18, -Math.PI / 2], [-25, 7, Math.PI / 2], [25, 7, -Math.PI / 2], [-26, -5, Math.PI / 2], [26, -5, -Math.PI / 2], [-22, -18, 0.9], [22, -18, -0.9], [-14, -27, 0.4], [14, -27, -0.4]].forEach(([x, z, a], i) => w.house(x, z, a, { wall: cols[i % 6], roof: '#4a5568', beam: i % 3 ? null : '#5a3420', snow: true, w: 7 + (i % 2), h: 4.6 }));
    w.house(0, 42, Math.PI, { w: 11, d: 7, h: 6, wall: '#d9c27a', roof: '#4a5568', beam: null, snow: true, floors: 3, door: '#c8492f' }); w.sign('STUDENT DORM', 3.4, 0.8, '#ffffff', '#c8492f', 0, 2.85, 38.35, Math.PI, 0);
    for (const x of [-1, 1]) { w.block(0.9, 1.1, 25, '#ffffff', x * 3.6, 0, 24.5); S.lump(0.7, '#ffffff', x * 3.6, 1.1, 14, 1, 0.6, 1.6).lump(0.7, '#ffffff', x * 3.6, 1.1, 20, 1, 0.6, 2).lump(0.7, '#ffffff', x * 3.6, 1.1, 27, 1, 0.6, 2); }
    for (const [x, z] of [[-6, 7], [6, 7], [-14, -4], [14, -4]]) w.lamp(x, z);
    for (const f of RIVALS) w.at(f.x, f.z + 1.7, 0, () => { w.block(3.4, 0.95, 0.8, '#ffffff', 0, 0, 0); for (let i = 0; i < 4; i++) S.box(0.7, 0.32, 0.84, '#e6eefb', -1.28 + i * 0.86, 1.05, 0); });
    w.scatter(pine(true), [[-17, 9], [17, 9], [-19, 0], [19, 1], [-17, -12], [17, -12], [-8, 11], [9, 12], [-33, 0], [33, 2], [-34, 20], [34, 20], [-33, -22], [33, -22], [-8, -34], [9, -34]].map(([x, z], i) => ({ x, z, s: 1 + (i % 3) * 0.2 })), 0.5, 5);
    w.at(-12, 4, 0.7, () => { snowman(S); w.solid(0, 0, 0, 2.6, 0.7); }); w.at(12, 4, -0.7, () => { snowman(S); w.solid(0, 0, 0, 2.6, 0.7); });
    w.arepas = [[-15, 1, 13], [15, 1, 13], [-19, 1, -10], [19, 1, -8.5], [8, 1, -21], [-22, 1, 12]].map(([x, y, z]) => new THREE.Vector3(x, y, z)); w.arepas.forEach(p => { p.y = 0; });
    w.flush();
    // Sledge run: far off to the side, reached by a fade
    const hill = new World(w.mood); hill.terrain(X0 - 45, X0 + 45, 40, 60 + LEN + 55, 1.5, (x, z) => (z > 60 + LEN - 12 ? run(centre(60 + LEN - 12), 60 + LEN - 12) + Math.max(0, Math.abs(x - centre(60 + LEN - 12)) - 14) * 0.3 : run(x, z)), g => { g.fillStyle = '#f7faff'; g.fillRect(X0 - 45, 40, 90, LEN + 75); blobs(g, r, 300, X0 - 45, X0 + 45, 40, LEN + 115, ['#e9f0fb', '#ffffff', '#e0e9f7'], 3.4); g.strokeStyle = '#dbe5f6'; g.lineWidth = 15; g.beginPath(); for (let z = 40; z < 60 + LEN; z += 4) g.lineTo(centre(z), z); g.stroke(); }, 6);
    hill.scatter(pine(true), TREES, 0, 5); hill.scatter(pine(true), OBST.filter(o => !o.man).map(o => ({ x: o.x, z: o.z, s: 0.62 }))); hill.scatter(snowman, OBST.filter(o => o.man).map(o => ({ x: o.x, z: o.z, ry: Math.PI })));
    for (const q of RAMPS) hill.at(q.x, q.z, 0, () => hill.S.box(4.4, 0.35, 4, '#bfd8f5', 0, 0.75, 0, -0.42).box(4.4, 0.36, 0.5, '#e2452f', 0, 1.5, 1.7, -0.42));
    const ex = centre(60 + LEN - 12), ez = 60 + LEN + 26; hill.at(ex, ez, Math.PI, () => { const H = hill.S; H.box(26, 9, 8, '#e9dfcc', 0, 4.5, 0).box(27, 0.7, 9, '#ffffff', 0, 9.3, 0).box(6.5, 11, 9.2, '#d9c9ac', 0, 5.5, 0).box(7, 0.7, 10, '#ffffff', 0, 11.3, 0); for (let i = 0; i < 8; i++) for (const y of [2.6, 6]) { const x = (i < 4 ? -11.6 : 4.4) + (i % 4) * 2.4; H.box(1.5, 2.2, 0.2, '#ffffff', x, y, 4).box(1.2, 1.9, 0.24, '#ffd98a', x, y, 4.02); } H.box(2.6, 3.4, 0.3, '#6b3f22', 0, 1.7, 4.65); for (const x of [-2.4, 2.4]) H.cyl(0.3, 0.34, 5, '#ffffff', x, 2.5, 5.4); H.box(6.6, 0.8, 2, '#ffffff', 0, 5.3, 5.2); hill.sign('UNIVERSITY', 5.4, 1.1, '#22142e', '#ffc22e', 0, 7.2, 4.72); });
    hill.flush(); w.group.add(hill.group); w.group.userData.hill = hill;
    RIVALS.forEach(f => w.person({ name: f.name, skin: '#e3ab8c', hair: f.hair, style: 'long', shirt: f.c, legs: '#3a3f5c', accent: '#ffffff', outfit: 'winter', pitch: f.name === 'Mara' ? 1.35 : 1, face: { brow: f.hair, lips: f.name === 'Mara' } }, f.x, f.z, 0));
    return w;
  },
  async run(g) {
    const w = g.world, rivals = [...w.people], jonas = new Villain(g), hill = w.group.userData.hill as World, ballGeo = new THREE.SphereGeometry(0.17, 10, 8), ballMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8899bb', emissiveIntensity: 0.3 });
    const piles = PILES.map(([x, z, s]) => { const o = w.thing(q => { q.lump(1.2, '#ffffff', 0, 0.35, 0, 1.5, 0.85, 1).lump(0.9, '#ffffff', 1.4, 0.3, 0.2, 1.3, 0.8, 1).lump(0.9, '#ffffff', -1.4, 0.3, -0.2, 1.3, 0.8, 1).lump(0.7, '#eef4ff', 0.4, 0.95, 0); }, x * 0.4, 0, z); o.scale.setScalar(s); return { o, s, solid: w.solid(0, z, 0, 2.4, 0, 3.4, 0.9) }; });
    await g.wait(0.6);
    await g.say('Rafa: It snowed. Overnight. Up to the windows!', 'Joshua: That? That’s “a light dusting”. My grandfather would have gone out in sandals.', 'Alex: Rafa, the petroleum engineering exam is TODAY. And the bus isn’t running.', 'Rafa: Then we dig. Give me a shovel!');
    g.friendsFollow = true; let n = 0; g.task('Shovel the way free', '0 of 4, keep the button pressed');
    for (const p of piles) { await g.use({ x: 0, z: p.o.position.z + 1.4, label: 'Shovel', hold: 1.3, r: 2.4 }); p.solid.off = true; g.burst(new THREE.Vector3(0, 1, p.o.position.z), '#ffffff', 34, { up: 5, spread: 4, size: 0.24 }); play('snow', 0, 0, 2); let t = 0; const off = g.each(dt => { t += dt; p.o.scale.setScalar(p.s * Math.max(0.01, 1 - t * 3)); if (t > 0.33) { p.o.visible = false; off(); } }); g.task('Shovel the way free', txt`${++n} of 4, keep the button pressed`); }
    g.task('Go to the church square'); await g.go(0, 5, 3);
    await g.say('Mara: Halt! Nobody crosses this square without a snowball fight. Old Clausthal tradition!', 'Rafa: Since when?', 'Ole: Since about five minutes ago.', 'Alex: Three hits each and they give up. Watch out, they throw back!');
    // Snowball fight
    await g.attempt('Win the snowball fight', 'Hit Mara, Ole and their friend three times each. Turn towards someone and press Throw. Keep moving, because their snowballs slow you down.', async () => {
    type Ball = { m: THREE.Mesh; v: THREE.Vector3; mine: boolean; life: number }; const balls: Ball[] = [], hits = [0, 0, 0], cool = [1.2, 2, 2.8]; let reload = 0, stun = 0; const total = 9;
    rivals.forEach(p => { p.root.userData.home = p.pos.x; });
    const toss = (from: Person, to: THREE.Vector3, mine: boolean, spread: number) => { const m = new THREE.Mesh(ballGeo, ballMat); m.castShadow = true; m.position.set(from.pos.x + Math.sin(from.yaw) * 0.4, from.pos.y + 1.9, from.pos.z + Math.cos(from.yaw) * 0.4); const d = to.clone().sub(m.position), flat = Math.hypot(d.x, d.z), t = Math.max(0.3, flat / (mine ? 21 : 13)); const v = new THREE.Vector3(d.x / t + (Math.random() - 0.5) * spread, d.y / t + 0.5 * 12 * t, d.z / t + (Math.random() - 0.5) * spread); w.group.add(m); balls.push({ m, v, mine, life: 3 }); from.throwing = 1; play('throw'); };
    g.tool = { label: 'Throw', ready: () => reload <= 0 && stun <= 0, use: () => {
      reload = 0.42; const h = g.hero, dir = Math.abs(g.input.axes()[0]) + Math.abs(g.input.axes()[1]) > 0.2 ? h.yaw : g.yaw; let best: THREE.Vector3 | null = null, bd = 0.5;
      rivals.forEach((p, i) => { if (hits[i] >= 3) return; const a = Math.atan2(p.pos.x - h.pos.x, p.pos.z - h.pos.z); for (const look of [dir, g.yaw]) { const off = Math.abs(Math.atan2(Math.sin(a - look), Math.cos(a - look))); if (off < bd) { bd = off; best = p.pos.clone().setY(p.pos.y + 1.5); } } });
      if (!best) best = new THREE.Vector3(h.pos.x + Math.sin(g.yaw) * 16, 1, h.pos.z + Math.cos(g.yaw) * 16); h.yaw = Math.atan2(best.x - h.pos.x, best.z - h.pos.z); toss(h, best, true, 0.5);
    } };
    const info = () => g.task('Win the snowball fight', txt`${hits.reduce((a, b) => a + b, 0)} of ${total} hits, turn and press Throw`); info();
    const fight = g.each(dt => {
      reload -= dt; stun -= dt; g.speedFactor = stun > 0 ? 0.35 : 1;
      rivals.forEach((p, i) => { if (hits[i] >= 3) { p.pose = 'cheer'; return; } const home = p.root.userData.home as number, solid = w.solids.find(s => s.r === 0.45 && Math.abs(s.z - RIVALS[i].z) < 0.01 && Math.abs(s.x - p.pos.x) < 0.6); p.pos.x = home + Math.sin(g.t * (0.9 + i * 0.25) + i * 2) * 1.8; if (solid) solid.x = p.pos.x; p.speed = 2; p.yaw = turn(p.yaw, Math.atan2(g.hero.pos.x - p.pos.x, g.hero.pos.z - p.pos.z), dt * 6); if (g.frozen) return; if ((cool[i] -= dt) < 0) { cool[i] = 1.9 + Math.random() * 1.4; const at = Math.random() < 0.7 ? g.hero : Math.random() < 0.5 ? g.alex : g.joshua; toss(p, at.pos.clone().setY(1.4), false, 2.6); } });
      for (const [k, f] of [g.alex, g.joshua].entries()) if (!g.frozen && Math.random() < dt * 0.35) { const open = rivals.map((_, i) => i).filter(i => hits[i] < 3); if (open.length) { const p = rivals[open[(k + Math.floor(g.t)) % open.length]]; f.yaw = Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z); toss(f, p.pos.clone().setY(1.2), true, 7); } }
      for (let i = balls.length - 1; i >= 0; i--) { const b = balls[i]; b.v.y -= 12 * dt; b.m.position.addScaledVector(b.v, dt); const p = b.m.position; let gone = (b.life -= dt) < 0 || p.y < 0.05 || w.blocked(p.x, p.y, p.z) && !rivals.some(q => Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < 0.8);
        if (b.mine) rivals.forEach((q, j) => { if (!gone && Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < 0.85 && p.y < 2.7) { gone = true; if (hits[j] < 3) { hits[j]++; play('thud'); g.shout(hits[j] === 3 ? txt`${q.name} gives up!` : 'Hit!', 0.8); info(); } } });
        else if (Math.hypot(g.hero.pos.x - p.x, g.hero.pos.z - p.z) < 0.7 && p.y < g.hero.pos.y + 2.3 && p.y > g.hero.pos.y) { gone = true; stun = 0.9; g.mistakes += 0.25; play('thud'); g.shout('Brrr!', 0.7); }
        if (gone) { g.burst(p, '#ffffff', 9, { up: 2.4, spread: 2 }); b.m.removeFromParent(); balls.splice(i, 1); } }
    });
    await g.until(() => hits.every(h => h >= 3)); g.tool = null; g.speedFactor = 1; await g.wait(0.8); fight(); g.speedFactor = 1; balls.forEach(b => b.m.removeFromParent()); rivals.forEach(p => { p.pose = 'wave'; p.speed = 0; });
    });
    await g.say('Ole: Mercy! We surrender! Who taught you to throw like that?', 'Rafa: Baseball. In Venezuela that comes before walking.', 'Mara: Respect. Here, take our sledge. It’s the fastest way to the university.'); await jonas.appear();
    await g.say('Jonas: The fastest way to a 5.0. I have thrown your exam notes all over the sledge run.', 'Alex: Those took us three weeks!', 'Jonas: Three weeks? How sad. I also put snowmen on the track. Drive carefully. Or don’t. Smoke bomb!'); jonas.vanish();
    g.task('Get on the sledge', 'In front of the church'); const sled = w.thing(sledge, 0, 0, -8, 0); await g.use({ x: 0, z: -8, label: 'Sledge!', r: 2.6 });
    // Sledge run
    const need = 8;
    await g.attempt('Sledge to the university', 'Steer left and right and collect at least 8 of your exam notes on the way down. Avoid the trees and snowmen, they slow you down. The blue ramps make you jump.', async () => {
    let got = 0; for (const p of (w.group.userData.papers ?? []) as { o: THREE.Group }[]) p.o.removeFromParent();
    await g.fade(() => { hill.group.add(sled); });
    for (;;) {
      got = 0; const papers = NOTES.map(p => { const o = new THREE.Group(), s = hillPaper(); o.add(s); o.position.set(p.x, hill.height(p.x, p.z) + 1.2, p.z); hill.group.add(o); return { o, ...p, on: true }; });
      w.group.userData.papers = papers;
      let z = 62, x = centre(62), y = hill.height(x, z), vy = 0, side = 0, v = 0, bump = 0, done = false; const crew = [g.hero, g.alex, g.joshua]; g.frozen++; g.friendsFollow = false; g.input.reset(); crew.forEach(p => { p.pose = 'sit'; p.speed = 0; });
      g.task('Sledge to the university', txt`Exam notes: 0, you need ${need}`); g.shout('Steer left and right!', 2.4); let last = 0;
      const ride = g.each(dt => {
        const [ax] = g.input.axes(); g.input.lookX = g.input.lookY = 0; side += (ax * 13 - side) * Math.min(1, dt * 7); bump -= dt; const top = bump > 0 ? 7 : 19; v += (top - v) * dt * (bump > 0 ? 5 : 0.9); if (z > 60 + LEN - 10) v *= 1 - Math.min(1, dt * 1.6);
        x -= side * dt; z += v * dt; const c = centre(Math.min(z, 60 + LEN - 12)), lim = 8.4; if (x > c + lim) x = c + lim; if (x < c - lim) x = c - lim; const floor = hill.height(x, z); vy -= 24 * dt; y += vy * dt; if (y <= floor) { if (vy < -7 && y < floor) { play('thud', 0, 0, 0.6); g.burst(new THREE.Vector3(x, floor, z), '#ffffff', 14, { up: 3, spread: 3 }); } y = floor; vy = (hill.height(x, z + 0.5) - floor) * 2 * v * 0.9; }
        for (const q of RAMPS) if (Math.abs(x - q.x) < 2.4 && Math.abs(z - q.z) < 1.7 && y < floor + 0.6) { vy = 9; y = floor + 0.7; play('jump'); g.shout('Wooohoo!', 0.9); }
        for (const o of OBST) if (bump < -0.6 && Math.hypot(x - o.x, z - o.z) < o.r + 0.8 && y < floor + 1.6) { bump = 0.8; v = 4; side = (x > o.x ? -1 : 1) * 6; g.mistakes += 0.34; play('thud'); g.burst(new THREE.Vector3(o.x, floor + 1.4, o.z), '#ffffff', 34, { up: 5, spread: 4, size: 0.2 }); g.shout(o.man ? 'Sorry, snowman!' : 'Ouch!', 0.8); }
        for (const p of papers) { p.o.rotation.y += dt * 3; if (p.on && Math.hypot(x - p.x, z - p.z) < 1.7 && y < p.o.position.y + 1.5) { p.on = false; p.o.visible = false; got++; play('pick'); g.burst(p.o.position, '#ffc22e', 8); g.task('Sledge to the university', txt`Exam notes: ${got}, you need ${need}`); } }
        if ((last -= dt) < 0) { last = 0.12; if (y <= floor + 0.05) { g.burst(new THREE.Vector3(x + (Math.random() - 0.5), y + 0.1, z - 1), '#ffffff', 2, { up: 1.5, spread: 1 }); play('snow', 0, 0, 0.45); } }
        const pitch = Math.atan2(floor - hill.height(x, z + 1), 1), heading = Math.atan2(-side, Math.max(4, v)); sled.position.set(x, y + 0.02, z); sled.rotation.set(y > floor + 0.2 ? -0.15 : pitch, heading, -side * 0.02, 'YXZ');
        crew.forEach((p, i) => { const back = 0.55 - i * 0.75; p.pos.set(x + Math.sin(heading) * back, y + 0.22 - Math.sin(pitch) * back, z + Math.cos(heading) * back); p.yaw = heading; }); if (z > 60 + LEN + 6 || (z > 60 + LEN - 8 && v < 1.2)) done = true;
      });
      g.drive = () => {}; g.film = (cam, dt) => { const k = 1 - Math.exp(-dt * 6), cy = Math.max(y + 3.9, hill.height(x, z - 7.5) + 2.4); if (cam.position.distanceTo(sled.position) > 30) cam.position.set(x, cy, z - 7.5); cam.position.x += (x + side * 0.08 - cam.position.x) * k; cam.position.y += (cy - cam.position.y) * k; cam.position.z = z - 7.5; cam.lookAt(x * 0.5 + cam.position.x * 0.5, y + 0.6, z + 6); };
      await g.until(() => done); ride(); papers.forEach(p => { p.o.visible = false; });
      const end = () => { g.frozen--; g.drive = null; };
      if (got >= need) { g.shout(txt`${got} notes collected!`); await g.wait(1); g.frozen--; break; }
      play('bad'); g.shout('Too few notes!'); await g.wait(1.2); g.tip('Joshua', txt`Only ${got} notes. Without them the exam gets tough. Once more from the top!`); g.mistakes++; await g.fade(end);
    }
    }, false);
    // Exam
    g.frozen++; const ex = centre(60 + LEN - 12); g.film = cam => { const y0 = hill.height(ex, 60 + LEN + 2); cam.position.set(ex + 2, y0 + 1.9, 60 + LEN - 5.5); cam.lookAt(ex, y0 + 1.1, 60 + LEN + 2); }; [g.hero, g.alex, g.joshua].forEach((p, i) => { p.pose = 'idle'; p.pos.set(ex + (1 - i) * 1.4, hill.height(ex, 60 + LEN + 2), 60 + LEN + 2); p.yaw = Math.PI - 0.5; });
    g.task('Take the written exam', 'At least 5 of 8 correct'); await g.wait(1); await g.say('Alex: Made it. Two minutes to go!', 'Joshua: Breathe, Rafa. Each of us can help you exactly once.', 'Rafa: Snowballs, sledge, exam. In that order. I love this country.');
    for (;;) { const res = await g.attempt('Take the written exam', 'Answer 8 questions, at least 5 must be right. Tap a number to jump to a question. Alex can rule out two answers once and Joshua can give one hint. Starting again gives you a new exam.', () => exam(g, paper(), 5), false); if (res.right >= 5) { await g.say(txt`Rafa: A ${num(res.grade)}! Is that good? In Venezuela, twenty is good!`, 'Alex: In Germany 1.0 is the best and 5.0 means see you next year. You passed!');
      const seat = new THREE.Vector3(ex - 3, hill.height(ex - 3, 60 + LEN + 2.4), 60 + LEN + 2.4); await jonas.appear(seat); jonas.p.yaw = Math.PI - 0.2; await g.say('Jonas: A 5.0? Me? Impossible! I copied every single answer from the man next to me!', 'Joshua: Jonas, that was the caretaker.', 'Jonas: Enjoy your passport, Rafael. I am going to Austria too, and I will make your life very, very complicated. Smoke bomb!'); jonas.vanish(); break; } await g.say('Joshua: Don’t worry. In Clausthal everyone has failed once. Look at the notes again. And careful, the professor mixes new questions every time.'); }
    [g.alex, g.joshua, g.hero].forEach(p => { p.pose = 'cheer'; }); play('win'); for (let i = 0; i < 4; i++) { g.confetti(); await g.wait(0.5); } g.film = null; g.drive = null; g.frozen--;
  },
};
const sledge = (s: Shapes) => { for (const x of [-0.42, 0.42]) s.box(0.1, 0.1, 2.9, '#8a5a34', x, 0.06, -0.1).box(0.1, 0.5, 0.1, '#8a5a34', x, 0.28, 0.9).box(0.1, 0.5, 0.1, '#8a5a34', x, 0.28, -1.1).add(new THREE.TorusGeometry(0.3, 0.05, 6, 10, Math.PI / 2).rotateY(-Math.PI / 2), '#8a5a34', x, 0.36, 1.34, 0, 0, 0); for (let i = 0; i < 5; i++) s.box(0.16, 0.08, 2.6, i % 2 ? '#e2452f' : '#ff6a4a', -0.36 + i * 0.18, 0.55, -0.1); };
function hillPaper() { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1, 0.06), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35 })), e = new THREE.Mesh(new THREE.BoxGeometry(0.87, 1.12, 0.04), new THREE.MeshBasicMaterial({ color: '#22142e' })); g.add(m, e); for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.08), new THREE.MeshBasicMaterial({ color: i ? '#3d7bea' : '#e2452f' })); l.position.y = 0.3 - i * 0.19; g.add(l); } return g; }
