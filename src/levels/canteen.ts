import * as THREE from 'three';
import { play } from '../audio';
import type { Level, Spot } from '../engine';
import { Person, type Look } from '../people';
import { quiz } from '../puzzles';
import { Shapes } from '../shapes';
import { Villain } from '../villain';
import { blobs, flower, leafy, rnd, tiles, trail, World } from '../world';
import { church } from './snow';

const face = (brow: string, more = {}) => ({ brow, ...more });
const COOK: Look = { name: 'Frau Krause', skin: '#e8b699', hair: '#d9b27a', style: 'long', shirt: '#ffffff', legs: '#6b7690', accent: '#e2452f', outfit: 'casual', pitch: 1.2, face: face('#a5803e', { lips: true }) };
const CLERK: Look = { name: 'Herr Behrens', skin: '#e3ab8c', hair: '#8a8494', style: 'short', shirt: '#5a7a68', legs: '#3a3f5c', accent: '#ffc22e', outfit: 'casual', pitch: 0.75, face: face('#6a6478', { glasses: true, old: true }) };
const PROF: Look = { name: 'Prof. Ganzer', skin: '#e0a58a', hair: '#d9d6e2', style: 'short', shirt: '#ffffff', legs: '#4a4568', accent: '#38808c', outfit: 'lab', pitch: 0.85, face: face('#b9b4c6', { glasses: true, old: true }) };
const BARKEEP: Look = { name: 'Henning', skin: '#dc9a76', hair: '#6b3f22', style: 'none', shirt: '#22142e', legs: '#4a3a5c', accent: '#ffc22e', outfit: 'casual', pitch: 0.65, face: face('#6b3f22', { beard: 'moustache' }) };
const HOST: Look = { name: 'Frau Wille', skin: '#e8b699', hair: '#b0522c', style: 'long', shirt: '#2f6b4f', legs: '#3a3f5c', accent: '#ffe28a', outfit: 'casual', pitch: 1.15, face: face('#8a3f22', { lips: true }) };

/** Secretary of the institute: loud, strict and secretly kind. CROSS is her face while she yells */
const CALM = face('#8a8494', { glasses: true, lips: true }), CROSS = { ...CALM, cross: true };
const SECRETARY: Look = { name: 'Frau Krüger', skin: '#e8b699', hair: '#a9a3b5', style: 'bun', shirt: '#8a2f5c', legs: '#3a3f5c', outfit: 'casual', pitch: 1.4, face: CROSS };

/** Places in town. Buildings and people are invented, only the names are real. */
const HALL = { x: -33, z: 6 }, UNI = { x: 33, z: -12 }, BAR = { x: -21, z: -36 }, INN = { x: 33, z: 24 };
const DOORS = [-7.5, -2.5, 2.5, 7.5], RIGHT = 2;
const WRONG = ['A lecture hall! Two hundred students turn round and wave.', 'A broom cupboard. Hello, broom.', '', 'The boiler room. Warm, but no.'];
const COINS: [number, number][] = [[-29, -25], [-15, -22], [-8, -29], [-24, -17], [-12, -14]];
/** Poop emojis that Jonas leaves all over town, and those in front of the main building */
const POOPS: [number, number][] = [[-9, 20], [-18, 12.5], [-23, 10], [5, 21], [-13, 5], [11, 11], [19, -7], [-10, -23], [-24, -21], [2, -21], [13, -24], [20, 21], [12, 24], [-28, 14]];
const MESS: [number, number][] = [[26, -15.5], [21, -19], [17.5, -12.5], [21.5, -4.5], [26, -2]];
/** Jonas's way from the bar to the restaurant, round the church */
const RACE: [number, number][] = [[-14, -18], [-12.5, 3], [-4, 13], [14, 19], [25.5, 24]];

export const canteen: Level = {
  id: 'canteen', title: 'The Canteen Prank', place: 'Clausthal-Zellerfeld', world: 1, outfit: 'casual', tune: 'harz', intro: 'Lunch at the canteen, and Jonas has been near the pot. Rafa needs a bathroom. Then another one. Run!',
  build() {
    const w = new World({ top: '#48a4ea', bottom: '#e2f3fb', sun: '#fff2d2', power: 2.5, ambient: 1.8, ground: '#b9c9a0', from: [20, 34, 22], hills: '#6fa58c' }), S = w.S, r = rnd(23);
    w.bounds = { x0: -42, x1: 42, z0: -34, z1: 36 }; w.start = { x: 0, z: 20, yaw: 0 }; w.surface = (x, z) => (Math.abs(x) > 38 || (Math.abs(x) < 9 && Math.abs(z + 4) < 9) ? 'grass' : 'stone');
    w.terrain(-90, 90, -90, 90, 1, null, g => {
      g.fillStyle = '#8ccf6a'; g.fillRect(-90, -90, 180, 180); blobs(g, r, 260, -90, 90, -90, 90, ['#7fc25f', '#9bdb77'], 3);
      tiles(g, -30, 30, -32, 34, 1.5, '#ddd2c0', '#d3c7b3', '#bcae98'); g.fillStyle = '#93d472'; g.beginPath(); g.ellipse(0, -4, 11, 9.5, 0, 0, 7); g.fill();
      trail(g, [[-90, -26], [90, -26]], 6, '#6a6780', '#585570'); trail(g, [[-90, 15], [90, 15]], 5.5, '#6a6780', '#585570'); g.fillStyle = '#ffffff'; for (let x = -88; x < 90; x += 4) { g.fillRect(x, -26.12, 2, 0.24); g.fillRect(x, 14.88, 2, 0.24); }
    }, 14);
    church(w, 0, -5);
    // A public building: long front, hipped roof, rows of windows. Doors at the given places
    const front = (o: { w: number; h: number; d: number; wall: string; trim: string; roof: string; doors: number[]; door: string }) => {
      w.block(o.w, o.h, o.d, o.wall, 0, 0, 0); S.box(o.w + 0.3, 0.8, o.d + 0.3, '#8d8798', 0, 0.3, 0).box(o.w + 0.7, 0.4, o.d + 0.7, o.trim, 0, o.h, 0); for (const k of [-1, 1]) S.box(o.w + 0.9, 0.3, o.d * 0.66, o.roof, 0, o.h + o.d * 0.19, k * o.d * 0.27, k * 0.62);
      const f = o.d / 2, n = Math.floor(o.w / 2.5); for (let y = 2; y < o.h - 1; y += 2.9) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 2.5; if (y < 3 && o.doors.some(q => Math.abs(q - x) < 1.7)) continue; S.box(1.25, 1.7, 0.14, o.trim, x, y, f + 0.03).box(0.95, 1.4, 0.18, '#8fd0ee', x, y, f + 0.04).box(0.08, 1.4, 0.2, o.trim, x, y, f + 0.05); }
      for (const x of o.doors) S.box(1.9, 2.8, 0.2, o.trim, x, 1.4, f + 0.05).box(1.5, 2.5, 0.26, o.door, x, 1.25, f + 0.06).ball(0.09, '#ffc22e', x + 0.5, 1.25, f + 0.24);
    };
    w.at(0, 40, Math.PI, () => { // canteen with its serving hatch
      w.block(22, 5, 8, '#f3ead9', 0, 0, 0); S.box(22.6, 0.4, 9.4, '#e2452f', 0, 5.1, 0.4).box(8, 2, 0.3, '#22142e', 0, 2.2, 4).box(8.4, 0.2, 0.9, '#ffffff', 0, 1.15, 4.4); for (const x of [-8, 8]) S.box(4, 2.4, 0.14, '#ffffff', x, 2.2, 4.03).box(3.7, 2.1, 0.18, '#8fd0ee', x, 2.2, 4.04); for (let i = 0; i < 8; i++) S.box(1, 0.16, 1.3, i % 2 ? '#ffffff' : '#e2452f', -3.5 + i, 3.6, 4.6, 0.35); w.sign('CANTEEN', 6, 1.1, '#22142e', '#ffc22e', 0, 4.35, 4.12);
      S.cyl(0.55, 0.5, 0.6, '#8d93ab', -2.6, 1.55, 4.3).cyl(0.48, 0.48, 0.08, '#8a5a34', -2.6, 1.86, 4.3);
    });
    for (const [x, z] of [[-8, 26], [8, 26], [-8, 31], [8, 31]]) { w.table(x, z, 0, 3.4, 1.1); w.bench(x, z - 1.3, 0); }
    w.at(HALL.x, HALL.z, Math.PI / 2, () => {
      front({ w: 15, h: 6.4, d: 8, wall: '#ffd98a', trim: '#ffffff', roof: '#a5523c', doors: [0], door: '#3d6b46' });
      S.box(3.6, 3, 3.6, '#ffd98a', 0, 9, 0).cyl(0.8, 0.8, 0.14, '#ffffff', 0, 9.3, 1.85, Math.PI / 2, 0, 0, 20).box(0.1, 0.6, 0.1, '#22142e', 0, 9.5, 1.95).box(0.4, 0.1, 0.1, '#22142e', 0.18, 9.3, 1.95).add(new THREE.ConeGeometry(2.9, 2.6, 4), '#4a5568', 0, 11.7, 0, 0, Math.PI / 4).ball(0.22, '#ffc22e', 0, 13.2, 0);
      for (const x of [-1.6, 1.6]) { S.cyl(0.2, 0.24, 3.4, '#ffffff', x, 1.7, 5.3); w.solid(x, 5.3, 0, 3.4, 0.25); } S.box(4.2, 0.35, 1.9, '#ffffff', 0, 3.5, 4.8); w.sign('RATHAUS', 4.6, 0.95, '#22142e', '#ffe28a', 0, 4.25, 4.2);
    });
    w.at(UNI.x, UNI.z, -Math.PI / 2, () => {
      front({ w: 22, h: 9, d: 8, wall: '#c9785a', trim: '#f3e6d0', roof: '#4a5568', doors: DOORS, door: '#6b3f22' }); S.box(6, 1.6, 0.6, '#f3e6d0', 0, 9.7, 3.9); w.sign('UNIVERSITY MAIN BUILDING', 9, 1, '#22142e', '#ffc22e', 0, 7.2, 4.24);
      DOORS.forEach((x, i) => { w.sign(String(i + 1), 0.8, 0.8, '#ffffff', '#22142e', x, 3.3, 4.32); w.sign('OUT OF ORDER', 1.35, 0.5, '#ffe14a', '#c8492f', x, 1.75, 4.36, 0); });
    });
    w.at(BAR.x, BAR.z, 0, () => {
      w.house(0, 0, 0, { w: 9, d: 7, h: 4.8, wall: '#e8b36a', roof: '#4a3a3a', beam: '#3a2a1c', door: '#6d1436' }); w.sign('ANNO TOBAK', 4.8, 0.95, '#22142e', '#ffc22e', 0, 2.75, 3.82); for (const x of [-3.4, 3.4]) w.barrel(x, 4.4); S.cyl(0.05, 0.05, 1.2, '#22142e', 4.3, 3.6, 4, Math.PI / 2).cyl(0.3, 0.26, 0.6, '#ffc22e', 4.3, 3, 4.5).lump(0.3, '#ffffff', 4.3, 3.35, 4.5, 1, 0.5, 1);
    });
    w.at(INN.x, INN.z, -Math.PI / 2, () => {
      w.house(0, 0, 0, { w: 11, d: 8, h: 5, wall: '#fff3dc', roof: '#2f6b4f', beam: '#3d6b46', door: '#2f6b4f' }); w.sign('RESTAURANT GLÜCK AUF', 7, 0.95, '#2f6b4f', '#ffe28a', 0, 2.8, 4.32); for (const k of [-1, 1]) S.cyl(0.07, 0.07, 1.6, '#8a5a34', 0, 5.9, 4.4, 0, 0, k * 0.8).box(0.7, 0.26, 0.24, '#8d93ab', -k * 0.55, 6.45, 4.42, 0, 0, k * 0.8); for (const x of [-4, 4]) S.lump(0.6, '#4f9f4a', x, 0.9, 4.9).cyl(0.4, 0.32, 0.6, '#a5523c', x, 0.3, 4.9);
    });
    ([[-16, 40, 2.9], [17, 40, -2.9], [-34, 27, 1.8], [-34, -10, 1.57], [-35, -22, 1.4], [-34, -37, 0.4], [-8, -37, 0], [3, -37, 0], [14, -37, 0], [25, -36, -0.3], [36, -30, -1.2], [35, 7, -1.57], [34, 38, -2.4], [-29, 38, 2.4]] as const).forEach(([x, z, a], i) => w.house(x, z, a, { wall: ['#cfe6d2', '#f7c9b4', '#fff3dc', '#d9d4ee', '#ffd9a8'][i % 5], roof: i % 2 ? '#4a5568' : '#c8492f', beam: i % 3 ? '#6b3f22' : null, w: 7 + (i % 2), h: 4.6 }));
    for (const [x, z] of [[-14, 10], [14, 10], [-14, -20], [14, -20], [-23, 20], [23, 14], [24, -26 + 3.5]]) w.lamp(x, z); w.bench(-12.5, -6, Math.PI / 2); w.bench(12.5, -6, -Math.PI / 2);
    // Market stalls to run round
    for (const [x, z, a, c] of [[-19, 0, 0.3, '#e2452f'], [18, 2, -0.4, '#3d7bea'], [-20, -10, -0.2, '#38b26a'], [6, 9, 0.1, '#ffc22e'], [18, -30, 0, '#8a5bd0']] as const) w.at(x, z, a, () => { w.block(3, 1.1, 1.3, '#b9713a', 0, 0, 0); for (const k of [-1.4, 1.4]) S.cyl(0.06, 0.06, 2.6, '#6b3f22', k, 1.3, 0.6).cyl(0.06, 0.06, 2.6, '#6b3f22', k, 1.3, -0.6); for (let i = 0; i < 6; i++) S.box(0.56, 0.12, 2, i % 2 ? '#ffffff' : c, -1.4 + i * 0.56, 2.7, 0, 0.18); for (let i = 0; i < 5; i++) S.ball(0.2, ['#e2452f', '#ff9a3c', '#8fc46a'][i % 3], -1.1 + i * 0.55, 1.25, 0.1); });
    w.scatter(leafy(), [[-29.5, 18], [29, 5], [-29.5, -13], [30.5, -25], [-25, 32], [27, 34], [-13.5, 33], [13.5, 33]].map(([x, z], i) => ({ x, z, s: 0.9 + (i % 3) * 0.15 })), 0.35); w.scatter(flower('#ff7ab8'), Array.from({ length: 34 }, () => { const a = r() * 6.3, d = 0.86 + r() * 0.1; return { x: Math.cos(a) * 11 * d, z: -4 + Math.sin(a) * 9.5 * d }; }));
    w.person(COOK, 0, 34.6, Math.PI); w.person(CLERK, -26.6, 9.4, Math.PI / 2); w.person(PROF, 25, -8, -Math.PI / 2 - 0.3); w.person(BARKEEP, -18.2, -30.6, 0); w.person(HOST, 27, 27.2, -Math.PI / 2);
    w.arepas = [[-26, 24], [26, 32], [0, -15.5], [-28, -31], [27, -31], [-28, -4]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    return w;
  },
  async run(g) {
    const w = g.world, [cook, clerk, prof, henning, host] = w.people, jonas = new Villain(g), krueger = new Person(SECRETARY), HOLD = ' When his stomach rumbles, press Hold it! quickly.';
    krueger.root.visible = false; w.people.push(krueger); w.group.add(krueger.root);
    // Poop emojis all over town: they look at Rafa, and hop and squelch when he runs into them
    const poops = POOPS.map(([x, z]) => { const o = w.thing(poop, x, 0, z); o.visible = false; return { o, hop: 0 }; }), sign = w.thing(poop); sign.visible = false; sign.scale.setScalar(0.6);
    const lookAt = (o: THREE.Object3D) => { o.rotation.y = Math.atan2(g.hero.pos.x - o.position.x, g.hero.pos.z - o.position.z); };
    g.each(dt => { for (const [i, p] of poops.entries()) {
      if (!p.o.visible) continue; lookAt(p.o); p.hop = Math.max(0, p.hop - dt * 1.6); const near = Math.hypot(g.hero.pos.x - p.o.position.x, g.hero.pos.z - p.o.position.z) < 1.1;
      if (near && !p.hop && !g.frozen) { p.hop = 1; play('bubble'); g.burst(p.o.position.clone().setY(0.5), '#8a5230', 7, { up: 3, spread: 2 }); }
      const squash = Math.sin(g.t * 4 + i) * 0.06; p.o.position.y = Math.sin(p.hop * Math.PI) * 1.8; p.o.scale.set(1 - squash, 1 + squash, 1 - squash);
    } });
    /** Emojis shoot up out of the bathroom and tumble down again */
    const fountain = async (x: number, z: number) => {
      const all = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2, o = w.thing(poop, x, 1, z); o.scale.setScalar(0.55); return { o, vx: Math.sin(a) * 2.6, vz: Math.cos(a) * 2.6, vy: 7 + (i % 3) }; });
      const off = g.each(dt => { for (const q of all) { q.vy -= 14 * dt; q.o.position.x += q.vx * dt; q.o.position.z += q.vz * dt; q.o.position.y += q.vy * dt; q.o.rotation.y += dt * 5; q.o.visible = q.o.position.y > 0; } });
      try { await g.wait(1.3); } finally { off(); all.forEach(q => q.o.removeFromParent()); }
    };
    /** Frau Krüger yells: headline, noise and a shaking picture */
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const yell = (text: string) => {
      let left = 0.6; g.shout(text, 1.5); play('yell'); krueger.pose = 'cheer'; g.burst(krueger.pos.clone().setY(krueger.pos.y + 2.1), '#ffffff', 10, { up: 2, spread: 3, size: 0.1, g: 2 });
      const off = g.each(dt => { if ((left -= dt) <= 0) { off(); krueger.pose = 'idle'; return; } if (!still) { g.camera.position.x += (Math.random() - 0.5) * left * 0.5; g.camera.position.y += (Math.random() - 0.5) * left * 0.4; } });
    };
    const mood = (f: typeof CALM) => { krueger.look = { ...SECRETARY, face: f }; krueger.dress(krueger.outfit); };
    /** Frau Krüger walks up to Rafa; true once she stands in front of him */
    const approach = (dt: number, near: number, v: number) => {
      const p = krueger, dx = g.hero.pos.x - p.pos.x, dz = g.hero.pos.z - p.pos.z, d = Math.hypot(dx, dz); p.yaw = Math.atan2(dx, dz); if (d < near) { p.speed = 0; return true; }
      p.pos.x += (dx / d) * v * dt; p.pos.z += (dz / d) * v * dt; p.speed = v; p.pos.y = w.resolve(p.pos, 0.4, 2.1); return false;
    };
    /** Strength runs out while Rafa runs; every few seconds a cramp has to be held back */
    const rush = (seconds: number) => {
      let left = 1, next = 3.2, cramp = 0; const bar = document.createElement('div'); bar.className = 'meter'; bar.innerHTML = '<span>💩 Hold on, Rafa! 💩</span><i></i>'; document.getElementById('hud')!.append(bar);
      const calm = () => { cramp = 0; sign.visible = false; next = 3.4 + Math.random() * 2; g.tool = null; g.speedFactor = 1; };
      const off = g.each(dt => {
        if (g.frozen) return; left -= dt / seconds;
        if (cramp > 0) { sign.position.copy(g.hero.pos).setY(g.hero.pos.y + 2.75 + Math.abs(Math.sin(g.t * 9)) * 0.3); sign.rotation.y = g.yaw + Math.PI; if ((cramp -= dt) <= 0) { left -= 0.12; g.shout('Uuuuh!', 0.7); calm(); } }
        else if ((next -= dt) <= 0) { cramp = 1.5; sign.visible = true; g.speedFactor = 0.4; g.shout('Grrrumble!', 0.9); play('bubble'); play('thud', 0, 0, 0.5); g.burst(g.hero.pos.clone().setY(g.hero.pos.y + 1.3), '#9ad07a', 8, { up: 2, spread: 1.5, size: 0.11 }); g.tool = { label: 'Hold it!', ready: () => cramp > 0, use: () => { play('good'); calm(); } }; }
        (bar.lastElementChild as HTMLElement).style.setProperty('--v', String(Math.max(0, left))); bar.classList.toggle('low', left < 0.35);
      });
      return { empty: () => left <= 0, lose: (n: number) => { left -= n; }, stop: () => { off(); bar.remove(); calm(); } };
    };
    type Rush = ReturnType<typeof rush>; const JOKES = ['Joshua: Good thing I always pack spare trousers. Never ask why.', 'Alex: Nobody saw anything. Well, the whole market saw it. Again!', 'Joshua: That was the bush of the mayor, Rafa. Once more!'];
    /** One stretch of running; too slow means back to its beginning */
    const leg = (title: string, sub: string, how: string, seconds: number, body: (r: Rush) => Promise<boolean>) => g.attempt(title, how + HOLD, async () => {
      const { x, z } = g.hero.pos, yaw = g.yaw;
      for (let n = 0; ; n++) {
        g.task(title, sub); const r = rush(seconds); let ok = false; try { ok = await body(r); } finally { r.stop(); }
        if (ok) return; g.oops(); g.shout('Too late!'); await g.wait(0.9); await g.fade(() => g.place(x, z, yaw)); await g.say(JOKES[n % JOKES.length]);
      }
    });
    const reach = async (r: Rush, s: Spot) => (await g.useAny([s], r.empty)) === 0;
    const relief = async (text: string) => { g.frozen++; await g.fade(() => { g.hero.root.visible = false; }); play('jet', 0, 0, 0.6); await g.wait(1.3); play('splash'); await g.wait(0.9); g.hero.root.visible = true; g.frozen--; play('win'); g.shout(text); g.burst(g.hero.pos.clone().setY(1.6), '#8fe3ff', 20, { up: 4 }); await fountain(g.hero.pos.x, g.hero.pos.z); };

    await g.wait(0.5);
    await g.say('Alex: We survived the summit. Now we have to survive the canteen.', 'Rafa: I ate street food in Caracas for twenty years. What could possibly happen?', 'Joshua: Remember that sentence, Alex. We’ll need it later.');
    g.task('Get your lunch', 'At the canteen hatch'); await g.use({ x: 0, z: 33.4, label: 'Order', r: 2.8 }); cook.pose = 'wave';
    await g.say('Frau Krause: Today we have bean stew with plums. A new kitchen helper made it. Very polite young man, in a suit.', 'Rafa: In a suit? In the kitchen?', 'Frau Krause: He insisted on adding the sauce himself.'); cook.pose = 'idle';
    g.hero.carry(stew()); g.task('Sit down and eat', 'At the table on the left'); await g.use({ x: 7.6, z: 28.1, label: 'Eat', r: 2.6 }); g.hero.carry(null);
    await g.fade(() => play('clack')); await g.say('Rafa: Delicious! A bit… fruity.', 'Alex: Mine tasted odd, so I put it on the next table.', 'Rafa: Friends… my stomach is speaking. In German.'); play('bubble'); await jonas.appear();
    await g.say('Jonas: Did it taste good? Two litres of prune juice, Rafael. In every single portion of yours.', 'Joshua: Jonas! That’s low, even for you!', 'Jonas: Clausthal has very few public bathrooms. Have a nice run. And I have decorated the town for you. Smoke bomb!'); jonas.vanish();
    for (const p of poops) { p.o.visible = true; p.hop = 1; } play('bubble'); g.shout('Poop emojis everywhere!');
    await g.say('Rafa: Where is the nearest bathroom? WHERE?', 'Alex: The Rathaus! That’s the town hall, the yellow building with the clock tower!');
    // 1. Town hall
    await leg('Run to the Rathaus', 'The yellow town hall', 'Rafa needs a bathroom. Run to the Rathaus before his strength runs out.', 20, r => reach(r, { x: -26.2, z: 6, label: 'Bathroom!', r: 2.4 }));
    await g.say('Herr Behrens: Good day. For the bathroom, please draw a number. You are number 84. We are now serving number 12.', 'Rafa: I will be number two in about ten seconds!', 'Herr Behrens: Oh. OH. Down the corridor, quickly! But the doors are labelled in German.');
    await g.attempt('Find the right door', 'Rafa has to understand the German signs in the town hall. Read each question and pick the right meaning. Wrong answers can be tried again.', () => quiz(g, 'Bathroom German', [
      { q: 'Two doors: one says DAMEN, the other HERREN. Which one is the men’s room?', a: ['DAMEN', 'HERREN', 'Neither, those are names'], ok: 1, why: 'Herren means gentlemen, Damen means ladies. Never guess by the first letters!' },
      { q: 'The little window on the first cabin says BESETZT. What now?', a: ['Come in, it’s free', 'It’s occupied, take the next one', 'It’s being cleaned'], ok: 1, why: 'Besetzt means occupied. You want the one that says FREI.' },
      { q: 'The cabin that is FREI has a sign on its door: ZIEHEN. What do you do?', a: ['Pull', 'Push', 'Knock three times'], ok: 0, why: 'Ziehen means pull and drücken means push. Half of all visitors get this wrong.' },
    ])); clerk.pose = 'wave';
    await relief('Aaaaah!'); await g.say('Rafa: I am a new man! I love this town hall!', 'Joshua: That was quick. Are you sure that was all?', 'Rafa: Of course I’m… oh no. The plums are back.', 'Alex: The university main building! Behind the church, the big red one!'); clerk.pose = 'idle';
    // 2. University main building
    let clue = false; const ask = async () => { await g.say('Prof. Ganzer: Rafael! Why so pale? The bathroom? Somebody has put “out of order” on every door. Someone in a suit.', 'Prof. Ganzer: But I know the building. Door 1 is my lecture hall. The bathroom is not next to it, and it is not at the end of the row.'); clue = true; };
    await leg('Run to the main building', 'Ask Prof. Ganzer', 'Run to the red main building and ask Prof. Ganzer. One of four doors is the bathroom. It is not next to door 1 and not at the end of the row.', 26, async r => {
      if (!clue) { if (!await reach(r, { x: 25, z: -8, label: 'Ask', r: 2.8 })) return false; await ask(); }
      g.task('Find the bathroom door', 'Not beside 1, not at the end'); const open = [0, 1, 2, 3];
      for (;;) { const k = await g.useAny(open.map(i => ({ x: 27.6, z: UNI.z + DOORS[i], label: `Door ${i + 1}`, r: 1.9 })), r.empty); if (k < 0) return false; const i = open[k]; if (i === RIGHT) return true; open.splice(k, 1); r.lose(0.12); g.oops('clack'); g.tip('Joshua', WRONG[i]); }
    });
    prof.pose = 'wave'; await relief('Saved again!'); await g.say('Rafa: Beautiful tiles. Built for eternity.', 'Prof. Ganzer: You may write your thesis about them. But… do you hear those footsteps? That is Frau Krüger, our institute secretary. Rafael, I was never here.'); prof.pose = 'idle';
    // Frau Krüger
    krueger.pos.set(27, 0, UNI.z + DOORS[0]); krueger.root.visible = true; await g.fade(() => g.place(21, -15, Math.atan2(6, -4.5))); g.task('Face Frau Krüger', 'The institute secretary'); play('clack'); yell('RAFAEL!!!');
    g.frozen++; try { let left = 3; await g.until(dt => approach(dt, 2.2, 5) || (left -= dt) <= 0); } finally { g.frozen--; krueger.speed = 0; }
    await g.say('Frau Krüger: RAFAEL! IT IS QUIET HOUR! NOBODY MAKES NOISE IN FRONT OF MY INSTITUTE!', 'Rafa: But… you are the one who is yelling.', 'Frau Krüger: I AM NOT YELLING! THIS IS MY INDOOR VOICE!');
    yell('AND WHAT IS THAT?!'); await g.wait(0.8);
    await g.say('Frau Krüger: FIVE poop emojis in front of MY door! With a note: “Greetings from Rafael”!', 'Joshua: That’s Jonas’s handwriting.', 'Frau Krüger: I DON’T CARE WHOSE HANDWRITING IT IS! TIDY! THEM! UP!');
    await g.attempt('Tidy up for Frau Krüger', 'Jonas put five poop emojis in front of the main building. Walk into them to tidy them up. Frau Krüger follows you and yells, but she does not bite.', async () => {
      const mess = MESS.map(([x, z]) => w.thing(poop, x, 0.15, z)), YELLS = ['FASTER!', 'NOT WITH YOUR HANDS!', 'I SEE EVERYTHING!', 'THIS IS AN INSTITUTE!', 'IN 30 YEARS! NEVER!']; let next = 2.5, n = 0; g.task('Tidy up for Frau Krüger', '0 of 5 poop emojis');
      const off = g.each(dt => { if (g.frozen) { krueger.speed = 0; return; } approach(dt, 2.8, 5.2); if ((next -= dt) < 0) { next = 3.6; yell(YELLS[n++ % YELLS.length]); } });
      try { await g.collect(mess.map(o => ({ o })), k => { play('bubble'); g.task('Tidy up for Frau Krüger', `${k} of 5 poop emojis`); }, 1.5); } finally { off(); krueger.speed = 0; mess.forEach(o => o.removeFromParent()); }
    });
    g.frozen++; try { let left = 3; await g.until(dt => approach(dt, 2.4, 6) || (left -= dt) <= 0); } finally { g.frozen--; krueger.speed = 0; krueger.pose = 'idle'; }
    mood(CALM); await g.say('Frau Krüger: Hm. Spotless. In thirty years, nobody has ever tidied up after the first yell.', 'Rafa: I was very motivated.', 'Frau Krüger: You look pale, boy. Here, take this. It is the last roll of paper in the building. And eat something sensible!', 'Rafa: Thank you, Frau Krüger! I feel completely… ay, caramba. Not again!', 'Alex: Third round! The bar Anno Tobak, down the road on the other side of the church!');
    mood(CROSS); yell('AND NO RUNNING!');
    // 3. The bar
    await leg('Run to Anno Tobak', 'The old bar down the road', 'Run to the bar Anno Tobak and talk to Henning, the barkeeper.', 19, r => reach(r, { x: -18.2, z: -29.4, label: 'Please!', r: 2.7 }));
    await g.say('Henning: Moin. Bathroom? Costs fifty cents, if you’re not drinking.', 'Rafa: Alex! Money! Fast!', 'Alex: I had five coins… my pocket has a hole. They must be lying around here on the street!');
    await leg('Find 50 cents', '0 of 5 coins', 'Alex lost five coins on the street near the bar. Walk into them to pick them up, then go back to Henning.', 28, async r => {
      const coins = COINS.map(([x, z]) => w.thing(s => { s.cyl(0.42, 0.42, 0.12, '#ffc22e', 0, 0, 0, Math.PI / 2, 0, 0, 18).cyl(0.28, 0.28, 0.14, '#ffe28a', 0, 0, 0, Math.PI / 2, 0, 0, 18); }, x, 0.9, z));
      try { if (!await g.collect(coins.map(o => ({ o })), n => g.task('Find 50 cents', `${n} of 5 coins`), 1.6, r.empty)) return false; } finally { coins.forEach(o => o.removeFromParent()); }
      g.task('Pay Henning', 'Quickly!'); return reach(r, { x: -18.2, z: -29.4, label: 'Pay', r: 2.7 });
    }); henning.pose = 'wave';
    await relief('Best 50 cents ever!'); await g.say('Rafa: Three bathrooms in one lunch break. That must be a record.', 'Henning: The record is five. Also bean stew.'); henning.pose = 'idle'; await jonas.appear();
    await g.say('Jonas: Still standing? Impossible. I enjoyed my own lunch very much, by the way. It was on the next table, and it was free.', 'Alex: On the next table? Jonas… that was MY plate. With YOUR sauce.', 'Jonas: …What was that noise?', 'Joshua: That was you.', 'Jonas: The restaurant Glück Auf! They have the last free bathroom in town! OUT OF MY WAY!', 'Rafa: Oh no. Mine is starting again, too!');
    // 4. Race against Jonas
    await leg('Beat Jonas to Glück Auf', 'The restaurant, green roof', 'Get to the last free bathroom, in the restaurant Glück Auf behind the church, before Jonas does. He has cramps too and stops now and then.', 29, async r => {
      const p = jonas.p, from = p.pos.clone(); let i = 0, stop = 3, late = false; p.root.visible = true; p.pose = 'idle'; g.shout('Run!');
      const run = g.each(dt => {
        if (g.frozen || late) { p.speed = 0; return; } if ((stop -= dt) < 0) { p.speed = 0; if (stop < -0.9) { stop = 3.2; g.tip('Jonas', ['Not now, stomach!', 'This suit is new!', 'Who invented plums?!', 'I am regretting everything!'][i % 4], 2.5); } return; }
        const [x, z] = RACE[i], dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz); if (l < 0.6) { if (++i >= RACE.length) { late = true; i = RACE.length - 1; } return; }
        p.pos.x += (dx / l) * 6.3 * dt; p.pos.z += (dz / l) * 6.3 * dt; p.speed = 6.3; p.yaw = Math.atan2(dx, dz); p.pos.y = w.resolve(p.pos, 0.4, 2.1);
      });
      try { const ok = await reach({ ...r, empty: () => late || r.empty() }, { x: 26.6, z: 24, label: 'Bathroom!', r: 2.2 }); if (!ok) { if (late) g.tip('Jonas', 'Occupied! BESETZT! Ha ha… ohhh.'); p.pos.copy(from); } return ok; } finally { run(); p.speed = 0; }
    });
    jonas.p.pos.set(23.6, 0, 21.4); jonas.p.yaw = Math.PI / 2; host.pose = 'wave';
    await relief('Finished. Forever!');
    await g.say('Jonas: Open the door! Please! I never say please! PLEASE!', 'Rafa: It’s free, Jonas. And here, take this. It’s Frau Krüger’s last roll of paper.', 'Jonas: You… you give it to me? After all that?', 'Rafa: My grandmother says: never leave anybody without paper.'); jonas.vanish(); await g.wait(0.4); play('jet', 0, 0, 0.5);
    await g.say('Frau Wille: You poor boys. Camomile tea and potato soup for everyone, on the house!', 'Rafa: The Rathaus, the main building, Anno Tobak and Glück Auf. The best city tour I ever had.', 'Joshua: What could possibly happen, he said.', 'Alex: Early to bed now. Tomorrow is the big exam. Three hours, and nobody may leave the room.', 'Rafa: …Nobody?');
    await g.cheer();
  },
};
function stew() { const o = new THREE.Group(), s = new Shapes(0.04); s.box(0.95, 0.06, 0.6, '#c9824a', 0, 0, 0).cyl(0.26, 0.18, 0.18, '#ffffff', -0.12, 0.12, 0).cyl(0.22, 0.22, 0.04, '#8a4a2a', -0.12, 0.21, 0).cyl(0.09, 0.08, 0.22, '#8fd0ee', 0.32, 0.14, 0.05); o.add(s.mesh()); return o; }
/** The emoji as a little figure: three swirls, big eyes and a smile */
function poop(s: Shapes) {
  s.ball(0.5, '#8a5230', 0, 0.24, 0, 1, 0.5, 1).ball(0.38, '#97593a', 0, 0.52, 0, 1, 0.56, 1).ball(0.25, '#a56543', 0, 0.78, 0, 1, 0.62, 1).add(new THREE.ConeGeometry(0.12, 0.26, 10), '#a56543', 0.03, 0.98, 0, 0, 0, -0.3); s.ink = false;
  for (const d of [-1, 1]) s.ball(0.12, '#ffffff', d * 0.15, 0.6, 0.33, 1, 1.25, 0.6).ball(0.06, '#22142e', d * 0.14, 0.6, 0.395, 1, 1.2, 0.6);
  s.add(new THREE.TorusGeometry(0.17, 0.045, 6, 14, Math.PI), '#ffffff', 0, 0.36, 0.45, 0, 0, Math.PI);
}
