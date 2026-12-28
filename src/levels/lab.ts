import * as THREE from 'three';
import { play } from '../audio';
import type { Level } from '../engine';
import { coreFlow, mudMixer, quiz } from '../puzzles';
import { tr, txt } from '../lang';
import { Villain } from '../villain';
import { flower, leafy, rnd, tiles, World } from '../world';

const PROF = { name: 'Prof. Ganzer', skin: '#e0a58a', hair: '#d9d6e2', style: 'short' as const, shirt: '#ffffff', legs: '#4a4568', accent: '#38808c', outfit: 'lab' as const, pitch: 0.85, face: { brow: '#b9b4c6', glasses: true, old: true } };
const TECH = { name: 'Uwe', skin: '#d99a78', hair: '#b06a34', style: 'none' as const, shirt: '#3d7bea', legs: '#2f4a8c', outfit: 'casual' as const, hat: 'cap' as const, accent: '#3d7bea', pitch: 0.7, face: { brow: '#b06a34', beard: 'moustache' as const } };
/** Core stands: sandstone, limestone, loose sand */
const CORES = [{ x: -16.5, z: -9.5, c: '#e2a94f' }, { x: 15, z: -13.4, y: 2.6, c: '#c9c4d6' }, { x: 5.5, z: 7.5, c: '#d8703a' }];
const VALVES = [{ x: 9, z: -8.2, c: '#e2452f', n: 'red' }, { x: 3, z: -14.4, y: 2.6, c: '#ffc22e', n: 'yellow' }, { x: -9, z: -8.2, c: '#3d7bea', n: 'blue' }];

/** Bench of the flow experiment */
const FLOW = { x: -13, z: 10.6 };

export const lab: Level = {
  id: 'lab', title: 'The Laboratory', place: 'Clausthal-Zellerfeld', world: 1, outfit: 'casual', tune: 'harz', intro: 'First day at the university. Help Prof. Ganzer, and watch out for a certain Jonas.',
  build() {
    const w = new World({ top: '#4aa8ea', bottom: '#d9f1ff', sun: '#fff3d6', power: 2.5, ambient: 1.8, ground: '#b9d0a0', from: [22, 34, 20], hills: '#6fa58c' }), S = w.S, r = rnd(4);
    w.bounds = { x0: -27, x1: 27, z0: -18.5, z1: 46 }; w.surface = (x, z, y) => (y > 1 ? 'steel' : z < 14 ? 'stone' : Math.abs(x) < 4 || z > 38 ? 'stone' : 'grass'); w.start = { x: 0, z: 42, yaw: Math.PI };
    w.terrain(-60, 60, -50, 70, 1, null, g => {
      g.fillStyle = '#8ccf6a'; g.fillRect(-60, -50, 120, 120); for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? '#7fc25f' : '#9bdb77'; g.beginPath(); g.ellipse(-60 + r() * 120, -50 + r() * 120, 1 + r() * 2, 0.6 + r(), r() * 3, 0, 7); g.fill(); }
      g.fillStyle = '#5c5a72'; g.fillRect(-60, 39, 120, 9); g.fillStyle = '#ffffff'; for (let x = -60; x < 60; x += 4) g.fillRect(x, 43.3, 2, 0.3); g.fillStyle = '#d9cfc4'; g.fillRect(-60, 37.6, 120, 1.4); g.fillRect(-3.5, 14, 7, 24); g.beginPath(); g.arc(0, 27, 7.5, 0, 7); g.fill();
      tiles(g, -21, 21, -17, 14, 2, '#eef3f7', '#d6e3ec', '#b7c9d6'); g.fillStyle = '#ffd98a'; for (const x of [-12, 12]) g.fillRect(x - 4.5, -7.5, 9, 6);
      g.strokeStyle = '#ffc22e'; g.lineWidth = 0.35; g.strokeRect(-6, -13.5, 12, 4);
    }, 17);
    // Building, open at the top like a doll's house
    const wall = (x: number, z: number, l: number, turn = false) => { const [a, b] = turn ? [0.5, l] : [l, 0.5]; w.block(a, 4.6, b, '#f3ead9', x, 0, z); S.box(a + 0.2, 0.3, b + 0.2, '#38808c', x, 4.7, z).box(a + 0.06, 0.9, b + 0.06, '#5fb0b8', x, 0.45, z); };
    wall(0, -17, 42); wall(-21, -1.5, 31, true); wall(21, -1.5, 31, true); wall(-12, 14, 18.5); wall(12, 14, 18.5);
    for (const x of [-15, -9, 9, 15]) S.box(3.4, 1.9, 0.6, '#ffffff', x, 2.7, 14).box(3, 1.5, 0.7, '#8fd0ee', x, 2.7, 14).box(0.12, 1.5, 0.76, '#ffffff', x, 2.7, 14);
    w.block(0.7, 4.9, 0.8, '#38808c', -3, 0, 14); w.block(0.7, 4.9, 0.8, '#38808c', 3, 0, 14); S.box(6.8, 1.1, 1, '#38808c', 0, 5.2, 14); w.solids.push({ x: 0, z: 14, y0: 4.6, y1: 5.7, r: 0, hx: 3.4, hz: 0.5, c: 1, s: 0 });
    w.sign('INSTITUTE OF PETROLEUM ENGINEERING', 9, 1, '#22142e', '#ffc22e', 0, 5.75, 14.6); w.sign('SAFETY GOGGLES, PLEASE!', 4.4, 0.8, '#ffc22e', '#22142e', -13.5, 3.4, -16.7); w.sign('MUD LAB', 3, 0.8, '#ffffff', '#38808c', 20.7, 3.2, -4, -Math.PI / 2); w.sign('CORE LAB', 3, 0.8, '#ffffff', '#38808c', -20.7, 3.2, -4, Math.PI / 2);
    // Lockers and shelves
    for (let i = 0; i < 5; i++) { w.block(1.1, 2.5, 0.8, ['#3d7bea', '#38b26a', '#e2452f', '#ffc22e', '#8a5bd0'][i], -19.9 + 0, 0, 5 + i * 1.2, Math.PI / 2); S.box(0.06, 0.3, 0.1, '#22142e', -19.45, 1.3, 5.35 + i * 1.2); }
    const shelf = (x: number, z: number, ry: number) => w.at(x, z, ry, () => { for (const y of [0.1, 1, 1.9]) S.box(4, 0.12, 0.9, '#b9713a', 0, y, 0); for (const d of [-1.95, 1.95]) S.box(0.12, 2.3, 0.9, '#8a5a34', d, 1.15, 0); for (let i = 0; i < 9; i++) S.cyl(0.14, 0.14, 0.6, ['#e2a94f', '#c9c4d6', '#d8703a', '#8a7a9a'][i % 4], -1.6 + i * 0.4, 1.4 - (i % 2) * 0.9 + (i % 3 ? 0 : 0.9), 0, 0, 0, 0, 10); w.solid(0, 0, 0, 2.4, 0, 2, 0.5); });
    shelf(-19.8, -0.5, Math.PI / 2); shelf(-9, 4, 0); shelf(9, 4.5, 0); shelf(18.8, 9, Math.PI / 2); shelf(-14, -15.8, 0);
    // Core bench and porosimeter
    w.table(-12, -4.5, 0, 6, 1.4, '#ffffff'); w.at(-12, -4.5, 0, () => { S.box(1.6, 1.1, 0.9, '#38808c', -1.6, 1.6, 0).cyl(0.28, 0.28, 0.9, '#8fe3ff', 0.2, 1.5, 0).cyl(0.34, 0.34, 0.14, '#4d4a57', 0.2, 2, 0).box(0.8, 0.5, 0.1, '#22142e', -1.6, 1.7, 0.48).box(0.5, 0.12, 0.12, '#7fe05a', -1.6, 1.7, 0.5).cyl(0.16, 0.05, 0.4, '#e2452f', 1.6, 1.3, 0.2).cyl(0.2, 0.2, 0.5, '#ffc22e', 2.2, 1.3, -0.2); });
    // Flow experiment: pump, core holder and beaker
    w.table(FLOW.x, FLOW.z, 0, 4.4, 1.3, '#ffffff'); w.at(FLOW.x, FLOW.z, 0, () => {
      S.box(0.8, 0.7, 0.8, '#3d7bea', 1.6, 1.41, 0).cyl(0.2, 0.2, 0.08, '#ffffff', 1.6, 1.5, -0.42, Math.PI / 2).cyl(0.06, 0.06, 0.8, '#4d4a57', 1, 1.5, 0, 0, 0, Math.PI / 2).cyl(0.27, 0.27, 1.1, '#8d93ab', 0.1, 1.5, 0, 0, 0, Math.PI / 2);
      for (const x of [-0.45, 0.65]) S.cyl(0.34, 0.34, 0.14, '#e2452f', x, 1.5, 0, 0, 0, Math.PI / 2).box(0.14, 0.4, 0.5, '#4d4a57', x, 1.22, 0);
      S.cyl(0.06, 0.06, 0.8, '#4d4a57', -0.9, 1.5, 0, 0, 0, Math.PI / 2).cyl(0.06, 0.06, 0.2, '#4d4a57', -1.3, 1.42, 0).cyl(0.26, 0.26, 0.3, '#5fc0e6', -1.3, 1.2, 0).cyl(0.24, 0.24, 0.12, '#eef7ff', -1.3, 1.38, 0);
    });
    w.sign('FLOW LAB', 2.6, 0.7, '#ffffff', '#38808c', FLOW.x, 3.9, 13.7, Math.PI);
    // Mud tanks
    for (const [x, z] of [[14.5, -5], [10.5, -4]]) { w.drum(1.5, 1.9, '#8d93ab', x, 0, z, 22); S.cyl(1.38, 1.38, 0.1, '#8a5a34', x, 1.92, z, 0, 0, 0, 22).cyl(0.07, 0.07, 1.8, '#22142e', x, 2.6, z).box(0.6, 0.5, 0.6, '#ffc22e', x, 3.6, z); }
    for (const [x, z, c] of [[17.6, -1, '#c9b48a'], [18.6, -1.3, '#c9b48a'], [18, -1.1, '#b59f78']] as const) S.box(0.95, 0.4, 0.6, c, x, c === '#b59f78' ? 0.6 : 0.2, z);
    // Gallery along the back wall with the flow loop
    w.block(41.6, 0.3, 4.2, '#8d93ab', 0, 2.3, -14.6); for (let x = -18; x <= 18; x += 6) S.box(0.25, 2.3, 0.25, '#4d4a57', x, 1.15, -12.8); w.stairs(19.2, -12.4, 0, 2.6, 2.6, '#aab4ca', '#8d93ab'); w.stairs(-19.2, -12.4, 0, 2.6, 2.6, '#aab4ca', '#8d93ab');
    for (const y of [3, 3.55]) S.box(35.4, 0.08, 0.08, '#ffc22e', 0, y, -12.6); for (let x = -17.7; x <= 17.8; x += 2.95) S.box(0.08, 1, 0.08, '#ffc22e', x, 3.1, -12.6); w.solid(0, -12.6, 2.6, 3.7, 0, 17.7, 0.08);
    for (const v of VALVES) { const y = v.y ?? 0; S.cyl(0.16, 0.16, 1.1, '#8d93ab', v.x, y + 0.55, v.z).cyl(0.3, 0.3, 0.5, '#4d4a57', v.x, y + 1.05, v.z); w.solid(v.x, v.z, y, y + 1.5, 0.35); }
    const pipe = (x: number, y: number, z: number, l: number, axis: 'x' | 'y' | 'z', c = '#8d93ab') => S.cyl(0.15, 0.15, l, c, x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0, 10);
    pipe(0, 0.35, -8.2, 18, 'x'); pipe(9, 0.35, -9.4, 2.6, 'z'); pipe(-9, 0.35, -9.4, 2.6, 'z'); pipe(3, 1.4, -10.7, 2.6, 'y'); pipe(3, 2.8, -12.4, 3.8, 'z');
    w.drum(1.1, 2.2, '#e8eaf2', 0, 0, -9.6, 20); S.ball(1.1, '#e8eaf2', 0, 2.2, -9.6, 1, 0.5, 1).cyl(0.3, 0.3, 0.12, '#ffffff', 0, 1.5, -8.48, Math.PI / 2);
    // Study corner
    w.table(4, 9.5, 0, 3, 1.3); w.at(4, 9.5, 0, () => S.box(0.7, 0.06, 0.5, '#ffffff', -0.8, 1.1, 0).box(0.6, 0.18, 0.45, '#e2452f', 0.7, 1.15, 0, 0, 0.3).cyl(0.13, 0.1, 0.26, '#3d7bea', 0, 1.2, 0.3));
    // Core stands
    for (const c of CORES) { S.cyl(0.4, 0.5, 0.7, '#ffffff', c.x, (c.y ?? 0) + 0.35, c.z); w.solid(c.x, c.z, c.y ?? 0, (c.y ?? 0) + 0.3, 0.3); }
    // Campus outside
    w.sign('CLAUSTHAL-\nZELLERFELD', 3.4, 1.9, '#ffd83a', '#22142e', 7, 2.3, 36.8, 0.15, 1);
    w.house(-17, 31, 0.5, { wall: '#fff3dc', roof: '#4a5568' }); w.house(17, 31, -0.5, { wall: '#ffd9a8', roof: '#c8492f', beam: '#5a3420' }); w.house(-18, 21, 1.3, { wall: '#cfe6d2', roof: '#a5523c', w: 6 }); w.house(18.5, 21, -1.3, { wall: '#f7c9b4', roof: '#4a5568', w: 6 });
    for (const [x, z] of [[-40, 34], [-31, 33], [31, 34], [40, 33], [-35, 14], [36, 12], [-34, 0], [35, -4]]) w.house(x, z, Math.atan2(-x, 30 - z), { wall: ['#fff3dc', '#ffd9a8', '#cfe6d2', '#d9d4ee'][Math.abs(x) % 4], roof: x % 2 ? '#4a5568' : '#c8492f', w: 8, h: 5 });
    w.drum(2.2, 0.6, '#c9bfb4', 0, 0, 27, 24); S.cyl(1.95, 1.95, 0.1, '#4fb3d9', 0, 0.62, 27, 0, 0, 0, 24); w.drum(0.4, 1.8, '#c9bfb4', 0, 0, 27); S.cyl(0.9, 0.3, 0.3, '#c9bfb4', 0, 1.9, 27); w.ticks.push(() => { if (Math.random() < 0.12) w.group.userData.fountain = true; });
    w.lamp(-4.5, 35); w.lamp(4.5, 35); w.lamp(-4.5, 18); w.lamp(4.5, 18); w.bench(-8.5, 27, Math.PI / 2); w.bench(8.5, 27, -Math.PI / 2);
    // Bus stop
    w.at(-9, 37, Math.PI, () => { S.box(4.6, 0.16, 2, '#38808c', 0, 3, 0).box(4.4, 2.4, 0.1, '#bfe6f5', 0, 1.7, -0.9); for (const x of [-2.1, 2.1]) S.cyl(0.08, 0.08, 3, '#22142e', x, 1.5, 0.8); S.box(3.4, 0.14, 0.6, '#b9713a', 0, 0.7, -0.4); w.solid(0, -0.9, 0, 3, 0, 2.2, 0.15); });
    w.scatter(leafy(), [[-10, 33], [10, 33], [-9, 21], [9, 21], [-25, 26], [25, 26], [-26, 38], [26, 38], [-24, 12], [24.5, 13], [-24.5, 0], [24.5, -2], [-24, -13], [24.5, -14]].map(([x, z], i) => ({ x, z, s: 0.95 + (i % 3) * 0.18 })), 0.35);
    w.scatter(flower('#ff7ab8'), Array.from({ length: 26 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (5 + r() * 14), z: 16 + r() * 20 }))); w.scatter(flower('#ffffff'), Array.from({ length: 26 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (5 + r() * 14), z: 16 + r() * 20 })));
    w.person(PROF, 0, 3.5, 0); w.person(TECH, 15.5, -1.6, -0.9);
    w.arepas = [[-12, 0, 29.5], [16, 0, 26.5], [-19.3, 0, -8], [0, 2.6, -15.4], [17.5, 0, 12], [-18, 2.6, -15]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    return w;
  },
  async run(g) {
    const w = g.world, [prof, uwe] = w.people, jonas = new Villain(g);
    const wheels = VALVES.map(v => { const o = w.thing(s => { s.add(new THREE.TorusGeometry(0.42, 0.09, 8, 18), v.c); for (const a of [0, Math.PI / 2]) s.box(0.8, 0.09, 0.07, v.c, 0, 0, 0, 0, 0, a); }, v.x, (v.y ?? 0) + 1.15, v.z + 0.42); return o; });
    const cores = CORES.map(c => { const o = w.thing(s => { s.cyl(0.24, 0.24, 0.75, c.c, 0, 0, 0, 0, 0, 0, 14); for (const y of [-0.2, 0.05, 0.25]) s.cyl(0.25, 0.25, 0.04, '#8a5a34', 0, y, 0, 0, 0, 0, 14); }, c.x, (c.y ?? 0) + 1.3, c.z); return o; });
    g.each(() => { if (Math.random() < 0.2) g.burst(new THREE.Vector3(0, 2.2, 27), '#bfe9ff', 1, { up: 4, spread: 0.8, size: 0.09 }); });
    await g.wait(0.6);
    await g.say('Rafa: Fourteen hours by plane, three by train, one by bus. So this is Clausthal!', 'Alex: Rafa! Welcome to the Harz. I’m Alex, that’s Joshua. We study petroleum engineering too.', 'Joshua: One tip for life in Clausthal: always carry a jacket. Even in July.', 'Rafa: In Venezuela I needed a jacket exactly once. It was a costume party.', 'Alex: The professor is waiting in the institute, straight ahead past the fountain.');
    g.task('Walk to the institute', 'Go through the big door'); await g.go(0, 11, 3);
    g.task('Put on a lab coat', 'At the lockers on the left'); await g.use({ x: -18.6, z: 7.4, label: 'Get dressed', r: 2.6 });
    await g.fade(() => { for (const p of [g.hero, g.alex, g.joshua]) p.dress('lab'); }); g.tip('Joshua', 'Suits you! You look like you already failed two exams.');
    g.task('Talk to Prof. Ganzer'); await g.use({ x: 0, z: 3.5, label: 'Talk', r: 2.8 });
    await g.say('Prof. Ganzer: Ah, our new student! Rafael, right? I have a problem, so now you have one too.', 'Prof. Ganzer: Three rock cores went missing in my own lab. Find them and bring them to the core bench.', 'Rafa: Three rocks in a room full of rocks. No problem.', 'Alex: One is up on the gallery, I think. The stairs are in the back corners.');
    g.task('Find the 3 rock cores', '0 of 3'); await g.attempt('Find the 3 rock cores', 'Three rock cores are hidden in the laboratory. Follow the yellow arrows and walk into a core to pick it up. One is up on the gallery, with stairs in the back corners.', () => { g.task('Find the 3 rock cores', '0 of 3'); return g.collect(cores.map(o => ({ o })), n => g.task('Find the 3 rock cores', txt`${n} of 3`), 1.7); });
    g.task('Measure the porosity', 'At the core bench'); await g.use({ x: -12, z: -3, label: 'Measure', r: 2.4 });
    const pic = (c: string, holes: number) => { const s = document.createElement('div'); let dots = ''; const r = rnd(holes + 3); for (let i = 0; i < holes; i++) dots += `<circle cx="${52 + r() * 96}" cy="${40 + r() * 130}" r="${3 + r() * 4}" fill="#22142e" opacity=".75"/>`; s.innerHTML = `<svg viewBox="0 0 200 200"><path d="M40 34v132c0 12 27 22 60 22s60-10 60-22V34z" fill="${c}" stroke="#22142e" stroke-width="6"/>${dots}<ellipse cx="100" cy="34" rx="60" ry="20" fill="${c}" stroke="#22142e" stroke-width="6"/></svg>`; return s.firstElementChild!; };
    await g.attempt('Measure the porosity', 'Porosity is the share of a rock that is empty space. Divide the pore volume by the total volume. Wrong answers can be tried again.', () => quiz(g, 'Core lab', [
      { q: 'Porosity = pore volume ÷ total volume. The sandstone core has 50 cm³ in total and 10 cm³ of pores. Porosity?', a: ['5%', '20%', '40%'], ok: 1, why: '10 ÷ 50 = 0.2, so 20%. A good reservoir rock.' },
      { q: 'The limestone core: 40 cm³ in total, only 2 cm³ of pores.', a: ['5%', '20%', '80%'], ok: 0, why: '2 ÷ 40 = 0.05, so 5%. Quite tight.' },
      { q: 'Which core could hold the most oil in every cubic metre?', a: ['Loose sand with 30%', 'Limestone with 5%', 'Sandstone with 20%'], ok: 0, why: 'More pore space means more room for oil, gas or water.' },
    ], i => pic(['#e2a94f', '#c9c4d6', '#d8703a'][i], [22, 5, 40][i])));
    await g.say('Rafa: The pores are the parking spaces, and the oil is the cars.', 'Joshua: Write that in the exam. Please.', 'Alex: But can the cars get out? That’s called permeability. There’s an experiment for it, next to the lockers.');
    g.task('Run the flow experiment', 'At the bench near the lockers'); await g.use({ x: FLOW.x, z: FLOW.z - 1.5, label: 'Experiment', r: 2.4 });
    await g.say('Alex: We push water through the core and measure how much comes out. Three different pressures, please.', 'Joshua: And stay below 4 bar. The rubber sleeve is older than the three of us together.'); await g.attempt('Run the flow experiment', 'Set the pump pressure and press Start pump. You need three tests at different pressures. Stay at 4 bar or below, otherwise the rubber sleeve leaks and the test doesn’t count.', () => coreFlow(g));
    await g.attempt('Work out the permeability', 'Permeability tells how easily a rock lets fluids through. Multiply flow, viscosity and length, then divide by area times pressure.', () => quiz(g, 'What does it mean?', [
      { q: 'At 2 bar you measured 0.8 cm³/s. Permeability = flow × viscosity × length ÷ (area × pressure). Viscosity 1, length 5 cm, area 10 cm².', a: ['0.02 darcy', '0.2 darcy', '2 darcy'], ok: 1, why: '0.8 × 1 × 5 ÷ (10 × 2) = 0.2 darcy. A good reservoir rock.' },
      { q: 'Now thick oil instead of water: ten times as viscous, same pressure. How much flows?', a: ['Ten times as much', 'The same', 'A tenth'], ok: 2, why: 'Viscosity slows the flow down. That’s why heavy oil is hard to produce.' },
    ]));
    await g.say('Rafa: So porosity is the parking spaces, and permeability is the roads.', 'Joshua: Now you sound like an engineer.');
    g.task('Mix drilling mud for Uwe', 'At the tanks on the right'); await g.use({ x: 15.5, z: -1.6, label: 'Talk', r: 2.6 });
    await g.say('Uwe: Glück auf! My mud is thin as soup. If the mud is too light, the well kicks. Too heavy, and the rock cracks.', 'Rafa: So it has to be exactly right. Like the dough for arepas.', 'Uwe: Like the what?'); await g.attempt('Mix drilling mud for Uwe', 'Bring density and viscosity into the green. Barite makes the mud heavy, bentonite makes it thick, water thins it out. You have 14 scoops per tank.', () => mudMixer(g)); uwe.pose = 'wave';
    await jonas.appear(); await g.say('Jonas: So you are the new one. I am Jonas. Best grades, best suit, no friends. I don’t need any.', 'Rafa: Did you hide the rock cores?', 'Jonas: Naturally. And now I have turned up the flow loop. All the way. You will be on the next bus home.', 'Joshua: Jonas, you study here too. You’ll have to mop as well.', 'Jonas: In this suit? Certainly not. Smoke bomb!'); jonas.vanish(); await g.wait(0.5);
    // Alarm
    const hiss = g.each(dt => { if (Math.random() < 14 * dt) g.burst(new THREE.Vector3(0, 2.5, -9.6), '#ffffff', 2, { up: 5, spread: 1.2, size: 0.22, g: 1, life: 1 }); if (Math.random() < 1.3 * dt) play('alarm'); });
    await g.say('Prof. Ganzer: The flow loop! The pressure is rising! Close the valves in the order of the flow!', 'Alex: Red first, then yellow up on the gallery, then blue!', 'Joshua: And hurry, or we all get a mud shower.');
    let lost = false;
    await g.attempt('Close the three valves', 'Close the valves in the order of the flow before the time runs out: red, then yellow up on the gallery, then blue. Walk to a valve and keep the button pressed. The stairs are in the back corners.', async () => {
    let left = 75, next = 0; g.speedFactor = 1.15;
    const clock = g.each(dt => { if (g.frozen) return; left -= dt; g.timer(left, 15); if (left <= 0) { left = 75; lost = true; g.oops('boom'); g.burst(new THREE.Vector3(0, 3, -9.6), '#8a5a34', 90, { up: 9, spread: 7, size: 0.25, life: 1.4 }); g.shout('Mud shower!'); g.tip('Joshua', 'I washed this shirt yesterday. The pump starts again, one more try!'); } });
    const names = ['Close the RED valve', 'Close the YELLOW valve', 'Close the BLUE valve'];
    while (next < 3) {
      g.task(names[next], next === 1 ? 'Up on the gallery, stairs in the corners' : 'Keep the button pressed'); const k = await g.useAny(VALVES.map((v, i) => ({ x: v.x, z: v.z + 0.9, y: v.y ?? 0, label: txt`Close ${tr(v.n)}`, hold: 1.1, r: 1.9, hidden: i !== next })));
      if (k !== next) { g.oops(); g.tip('Alex', txt`Wrong one! ${tr(VALVES[next].n)} is next.`); left -= 5; continue; }
      play('chain'); let a = 0; const spin = wheels[k]; const off = g.each(dt => { a += dt; spin.rotation.z += dt * 9; if (a > 1) off(); }); next++;
    }
    clock(); g.timer(null); g.speedFactor = 1;
    });
    hiss(); play('good'); g.shout('Pressure is down!'); await g.wait(1);
    g.task('Report to Prof. Ganzer'); await g.use({ x: 0, z: 3.5, label: 'Talk', r: 2.8 }); prof.pose = 'wave';
    await g.say(lost ? 'Prof. Ganzer: A little messy, but the lab still stands. Well done!' : 'Prof. Ganzer: Not a drop spilled! I have seen professors do worse.', 'Prof. Ganzer: So it was Jonas. Clever, but he puts all his talent into nonsense. Keep an eye on him.', 'Prof. Ganzer: Here is your lab certificate. Now get some fresh air, all three of you. The Harz is waiting.', 'Alex: Hiking tomorrow, six in the morning!', 'Rafa: Six? In the morning? On purpose?');
    await g.cheer();
  },
};
