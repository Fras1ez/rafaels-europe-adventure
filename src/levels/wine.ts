import * as THREE from 'three';
import { play } from '../audio';
import type { Level } from '../engine';
import { tasting, type Wine } from '../puzzles';
import { tr, txt } from '../lang';
import { Shapes } from '../shapes';
import { Villain } from '../villain';
import { blobs, flower, leafy, rnd, trail, World } from '../world';

const WINES: Wine[] = [
  { name: 'Grüner Veltliner', color: '#e6eda0', look: 'Pale, with green glints.', nose: 'Green apple and a turn of the pepper mill.', taste: 'Fresh, dry and a little spicy.' },
  { name: 'Riesling', color: '#f3e28a', look: 'Light gold.', nose: 'Peach and apricot, a squeeze of lime.', taste: 'Lively acidity and stony at the end.' },
  { name: 'Gelber Muskateller', color: '#f0eaa8', look: 'Pale yellow.', nose: 'Elderflower and fresh grapes, almost like perfume.', taste: 'Light and very aromatic.' },
  { name: 'Zweigelt', color: '#b3203f', look: 'Bright ruby red.', nose: 'Sour cherries.', taste: 'Soft and juicy, easy to like.' },
  { name: 'Blaufränkisch', color: '#6d1436', look: 'Dark, deep red.', nose: 'Blackberries and spices.', taste: 'Firm tannins, it grips your tongue.' },
];
const HOST = { name: 'Resi', skin: '#eab596', hair: '#c08a3e', style: 'bun' as const, shirt: '#3d6b46', legs: '#b3203f', outfit: 'dirndl' as const, pitch: 1.35, face: { brow: '#a5742e', lips: true } };
const MAKERS = [
  { look: { name: 'Poldi', skin: '#dc9a76', hair: '#e8e6ee', style: 'none' as const, shirt: '#fff7e6', legs: '#5a4a3a', accent: '#3d6b46', hat: 'felt' as const, outfit: 'casual' as const, pitch: 0.7, face: { brow: '#cfcad8', beard: 'full' as const, old: true } }, x: -10, z: 6, line: 'Grüner Veltliner is the king here. Green apple, and always white pepper! If you have to sneeze, it’s Veltliner.' },
  { look: { name: 'Vroni', skin: '#e8b090', hair: '#7a3a1e', style: 'long' as const, shirt: '#8a5bd0', legs: '#4a3a6a', outfit: 'dirndl' as const, pitch: 1.3, face: { brow: '#7a3a1e', lips: true } }, x: 10, z: 1, line: 'My Riesling smells of peach and apricot. My Gelber Muskateller smells of elderflower and fresh grapes. Never mix them up!' },
  { look: { name: 'Hannes', skin: '#cf8d68', hair: '#2a2230', style: 'short' as const, shirt: '#ffffff', legs: '#22315f', accent: '#b3203f', outfit: 'casual' as const, pitch: 0.8, face: { brow: '#2a2230', beard: 'moustache' as const } }, x: -10, z: -8, line: 'Zweigelt is our friendly red: bright ruby, sour cherries, soft. Everybody’s darling.' },
  { look: { name: 'Mitzi', skin: '#e6ab8c', hair: '#b9b4c6', style: 'bun' as const, shirt: '#3d7bea', legs: '#22315f', outfit: 'dirndl' as const, pitch: 1.1, face: { brow: '#8d8798', glasses: true, lips: true, old: true } }, x: 10, z: -13, line: 'Blaufränkisch is dark and serious. Blackberries, spice, and tannins that pinch your tongue. Like my late husband.' },
];
/** Where Jonas hides the bottles */
const HIDDEN: [number, number][] = [[-4, -15], [4.2, -6], [-4, 4]];
const RED = '#6a2a86', GREEN = '#a9d05a';
const bunch = (c: string) => (s: Shapes) => { for (const [x, y, z] of [[0, 0, 0], [0.17, 0.12, 0], [-0.17, 0.12, 0.03], [0, 0.14, 0.16], [0, 0.15, -0.15], [0.2, 0.3, 0.1], [-0.2, 0.3, -0.05], [0.05, 0.32, -0.18], [0, 0.32, 0.2], [0, -0.17, 0.02]]) s.ball(0.14, c, x, y, z); s.cyl(0.03, 0.03, 0.25, '#6b3f22', 0, 0.5, 0).lump(0.17, '#4f9f4a', 0.12, 0.5, 0, 1.2, 0.4, 1); };

export const wine: Level = {
  id: 'wine', title: 'The Wine Tasting', place: 'Kellergasse, Weinviertel', world: 2, outfit: 'smart', tune: 'wien', intro: 'A cellar lane at sunset. Pick grapes, learn the aromas and beat Alex and Joshua in the blind tasting.',
  build() {
    const w = new World({ top: '#5a6fc8', bottom: '#ffc98f', sun: '#ffc27a', power: 2.7, ambient: 1.55, ground: '#d9a06a', from: [-32, 20, 14], hills: '#a37a86', near: 45, far: 170 }), S = w.S, r = rnd(17);
    w.bounds = { x0: -32, x1: 32, z0: -36, z1: 38 }; w.start = { x: 0, z: 31, yaw: Math.PI }; w.surface = (x, z) => (Math.abs(x) < 6.5 && z < 24 ? 'stone' : 'grass');
    const h = (x: number, z: number) => { const d = Math.max(0, Math.abs(x) - 15.5); return Math.min(9, d * d * 0.03 + d * 0.12) + Math.max(0, -z - 30) * 0.12; };
    w.terrain(-80, 80, -90, 70, 1.6, h, g => { g.fillStyle = '#9cc45a'; g.fillRect(-80, -90, 160, 160); blobs(g, r, 260, -80, 80, -90, 70, ['#8fb852', '#abd169', '#c2c25e'], 3); g.strokeStyle = 'rgba(110,80,40,.35)'; g.lineWidth = 0.7; for (const s of [-1, 1]) for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(s * (18 + i * 2.6), -80); g.lineTo(s * (18 + i * 2.6), 60); g.stroke(); } trail(g, [[0, 60], [0, 30], [0, -40]], 12, '#d9c3a0', '#b99f78'); for (let i = 0; i < 700; i++) { g.fillStyle = ['#c9b18c', '#e6d3b2', '#bfa67f'][i % 3]; g.beginPath(); g.ellipse(-5.6 + r() * 11.2, -40 + r() * 98, 0.32, 0.22, r() * 3, 0, 7); g.fill(); } }, 13);
    // Press houses along the lane
    const cols = ['#fff7e6', '#ffe3a8', '#fff7e6', '#f7c9a4', '#e6ecc8', '#fff7e6'], roofs = ['#c8492f', '#a5523c', '#b8562f'];
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = 15 - i * 8.6; w.at(s * 12.8, z, -s * Math.PI / 2, () => { const c = cols[(i + (s > 0 ? 2 : 0)) % 6]; w.block(6, 3.2, 5, c, 0, 0, 0); const tri = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(0, 2)]); S.add(new THREE.ExtrudeGeometry(tri, { depth: 5, bevelEnabled: false }), c, 0, 3.2, -2.5); for (const k of [-1, 1]) S.box(3.9, 0.24, 5.7, roofs[i % 3], k * 1.65, 4.25, 0, 0, 0, -k * 0.588);
        S.cyl(0.95, 0.95, 0.24, '#6b4a2e', 0, 1.75, 2.5, Math.PI / 2, 0, 0, 20).box(1.9, 1.75, 0.24, '#6b4a2e', 0, 0.88, 2.5).box(0.08, 2.5, 0.3, '#3a2a1c', 0, 1.3, 2.52).ball(0.08, '#ffc22e', 0.25, 1.2, 2.68); for (const x of [-2, 2]) S.box(0.75, 0.75, 0.16, '#3d6b46', x, 1.9, 2.5).box(0.5, 0.5, 0.2, '#ffd98a', x, 1.9, 2.5); S.cyl(0.3, 0.3, 0.14, '#5a3a86', 0, 4, 2.52, Math.PI / 2); }, 0); if (i % 2 === 0) w.barrel(s * 8.7, z + 3.4); }
    // Garlands with lanterns
    for (let i = 0; i < 6; i++) { const z = 17 - i * 9; for (const s of [-1, 1]) { S.cyl(0.07, 0.09, 4.4, '#6b3f22', s * 7.2, 2.2, z); w.solid(s * 7.2, z, 0, 4.4, 0.12); } S.ink = false; for (let k = 0; k <= 12; k++) { const x = -7.2 + k * 1.2, y = 4.3 - (1 - ((k - 6) / 6) ** 2) * 0.9; S.ball(0.14, ['#ffe28a', '#ff9a6a', '#ffd23e'][k % 3], x, y, z); if (k < 12) { const y2 = 4.3 - (1 - ((k - 5) / 6) ** 2) * 0.9; S.box(Math.hypot(1.2, y2 - y), 0.03, 0.03, '#22142e', x + 0.6, (y + y2) / 2 + 0.12, z, 0, 0, Math.atan2(y2 - y, 1.2)); } } S.ink = true; }
    // Vineyard on the right, stage at the end of the lane
    const vines: { x: number; z: number; ry: number }[] = []; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let k = 0; k < 24; k++) { const x = s * (18.6 + i * 2.6), z = 32 - k * 2.6; if (s > 0 && i < 5 && k < 11 && k % 5 === 4) continue; vines.push({ x, z, ry: Math.PI / 2 }); }
    w.scatter(s => { s.cyl(0.05, 0.06, 1.7, '#8a5a34', 0, 0.85, 0, 0, 0, 0, 5).lump(0.6, '#5f9f42', 0, 1.25, 0, 1.75, 0.8, 0.75).lump(0.4, '#7ab552', 0.5, 1.55, 0.1, 1.2, 0.7, 0.8); }, vines, 0); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = s * (18.6 + i * 2.6); if (Math.abs(x) < 34) for (const [a, b] of s > 0 && i < 5 ? [[-31, 7.3], [9.9, 20.3], [22.9, 33]] : [[-31, 33]]) w.solid(x, (a + b) / 2, -2, 12, 0, 0.28, (b - a) / 2).soft = true; }
    w.at(0, -29, 0, () => { w.block(15, 0.5, 7, '#b9713a', 0, 0, 0); for (let i = 0; i < 15; i++) S.box(0.06, 0.02, 7, '#8a5a34', -7 + i, 0.51, 0); for (const x of [-7, 7]) S.box(0.3, 5, 0.3, '#6b3f22', x, 2.9, -3).box(0.3, 5, 0.3, '#6b3f22', x, 2.9, 3); S.box(14.6, 0.3, 0.3, '#6b3f22', 0, 5.4, 3).box(14.6, 0.3, 0.3, '#6b3f22', 0, 5.4, -3); for (let i = 0; i < 12; i++) S.lump(0.6, i % 2 ? '#5f9f42' : '#7ab552', -6.6 + i * 1.2, 5.6, 3, 1.3, 0.7, 0.8); });
    w.sign('GRAND BLIND TASTING', 6.4, 1.1, '#6d1436', '#ffe28a', 0, 4.6, -25.8); S.box(8, 0.14, 1.3, '#ffffff', 0, 1.5, -28.4).box(7.8, 0.95, 1.1, '#f3e6d0', 0, 1, -28.4); w.solid(0, -28.4, 0, 1.6, 0, 4, 0.65); for (let i = 0; i < 5; i++) glassShape(S, -2.8 + i * 1.4, 1.57, -28.3, WINES[i].color);
    // Long tables, notice board
    for (const [x, z] of [[-4.2, 10], [4.2, -3], [-4.2, -17]]) { w.table(x, z, Math.PI / 2, 4, 1.1); w.bench(x + (x < 0 ? -1.2 : 1.2), z, x < 0 ? Math.PI / 2 : -Math.PI / 2); } w.sign('KELLERGASSE\nWINE FESTIVAL', 4.6, 1.7, '#3d6b46', '#ffe28a', -5.6, 2.5, 25, 0.35, 1);
    w.scatter(leafy('#7a9f42', '#94b552'), [[-9, 24], [9, 25], [-13, 30], [14, 31], [-15, -34], [15, -34], [-10, -35], [10, -36]].map(([x, z], i) => ({ x, z, s: 1.1 + (i % 2) * 0.3 })), 0.4); w.scatter(flower('#ff7ab8'), Array.from({ length: 36 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (7.4 + r()), z: -26 + r() * 48 })));
    w.person(HOST, 0, 19, 0); for (const m of MAKERS) w.person(m.look, m.x * 0.86, m.z, m.x < 0 ? Math.PI / 2 : -Math.PI / 2);
    w.person({ name: 'Franz', skin: '#dc9a76', hair: '#8a8494', style: 'short', shirt: '#fff7e6', legs: '#5a4a3a', accent: '#8a5a34', outfit: 'casual', pitch: 0.65, face: { brow: '#8a8494', beard: 'moustache', old: true } }, 5.6, 11, -1.4);
    w.arepas = [[-14, 27], [6.4, -21], [-6.6, 2.5], [16.9, -16], [-16.8, -14], [13, 24]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    return w;
  },
  async run(g) {
    const w = g.world, resi = w.people[0], jonas = new Villain(g);
    await g.wait(0.5);
    await g.say('Rafa: Little white houses, lanterns, a whole street full of wine cellars. Is this heaven?', 'Joshua: It’s a Kellergasse. Heaven has fewer mosquitoes.', 'Alex: Tonight I’m not your friend, Rafa. Tonight I’m your competitor.');
    g.task('Talk to Resi'); await g.use({ x: 0, z: 19, label: 'Talk', r: 2.8 }); resi.pose = 'wave';
    await g.say('Resi: Grüß Gott and welcome! Before anyone tastes, everyone helps with the harvest.', 'Resi: The vineyard is on the slope, behind the houses on your right. Bring me eight bunches of ripe grapes. The purple ones! Green ones are sour.', 'Rafa: Purple yes, green no. Like traffic lights for wizards.'); resi.pose = 'idle';
    // Harvest against the clock
    const ripe: [number, number][] = [[17.2, 26], [19.9, 21], [22.5, 27], [19.9, 11], [22.5, 14], [25.1, 22], [17.2, 14], [25.1, 9]], sour: [number, number][] = [[17.2, 20], [19.9, 16.5], [22.5, 21], [25.1, 15.5], [19.9, 27]];
    const place = (list: [number, number][], c: string) => list.map(([x, z]) => w.thing(bunch(c), x, w.height(x, z) + 1, z));
    await g.attempt('Pick 8 ripe bunches', 'Collect eight purple bunches in the vineyard on the slope before the time runs out. Walk into a bunch to pick it. Green ones are sour and cost you six seconds.', async () => { for (;;) {
      const good = place(ripe, RED), bad = place(sour, GREEN); let left = 80, late = false; g.task('Pick 8 ripe bunches', '0 of 8, purple only');
      const clock = g.each(dt => { left -= dt; g.timer(left, 15); if (left <= 0) late = true; for (const o of bad) if (o.visible && Math.hypot(o.position.x - g.hero.pos.x, o.position.z - g.hero.pos.z) < 1) { o.visible = false; left -= 6; g.oops(); g.shout('Sour! −6 s', 0.9); } });
      let count = 0; const finished = await g.collect(good.map(o => ({ o })), n => { count = n; g.task('Pick 8 ripe bunches', txt`${n} of 8, purple only`); }, 1.4, () => late); clock(); g.timer(null); bad.forEach(o => { o.visible = false; });
      if (finished) break; good.forEach(o => { o.visible = false; }); g.shout('Sunset! Too slow'); g.tip('Resi', txt`Only ${count} bunches. The sun is kind today, try once more!`); await g.wait(1.5);
    } });
    g.shout('Harvest done!'); g.task('Bring the grapes to Resi'); g.hero.carry(basket()); await g.use({ x: 0, z: 19, label: 'Hand over', r: 2.8 }); g.hero.carry(null);
    await g.say('Resi: Wonderful, not a single beetle. Now go and visit the winemakers along the lane. Listen well, their hints will win you the tasting.');
    g.task('Listen to the 4 winemakers', '0 of 4'); await g.attempt('Listen to the 4 winemakers', 'Visit all four winemakers along the lane and listen to them. Each one describes a wine, and you need these hints for the blind tasting.', () => g.useAll(MAKERS.map(m => ({ x: m.x * 0.86, z: m.z, label: 'Listen', r: 2.7 })), async i => { const m = MAKERS[i]; await g.say(`${m.look.name}: ${tr(m.line)}`); }, n => g.task('Listen to the 4 winemakers', txt`${n} of 4`)));
    // Tray without spilling
    g.task('Talk to Franz', 'He waits with a tray'); await g.use({ x: 5.6, z: 11, label: 'Talk', r: 2.7 });
    await g.say('Franz: Rafa! Can you carry these glasses to the stage? My knees, you know.', 'Franz: Walk gently. Every sudden turn and every sprint spills the good Veltliner.', 'Alex: He once dropped a sandwich, a phone and himself in one go. Good luck.');
    await g.attempt('Carry the glasses to the stage', 'Carry the tray to the stage without spilling. Push the stick only halfway, or hold Shift, and avoid sudden turns. The bar shows how much is left in the glasses.', async () => { for (;;) {
      let spill = 0, lastYaw = g.hero.yaw, lastV = 0; g.hero.carry(tray()); g.speedFactor = 0.8; const bar = document.createElement('div'); bar.className = 'meter'; bar.innerHTML = `<span>${tr('In the glasses')}</span><i></i>`; document.getElementById('hud')!.append(bar);
      const walk = g.each(dt => { if (g.frozen) return; const p = g.hero, dy = Math.abs(Math.atan2(Math.sin(p.yaw - lastYaw), Math.cos(p.yaw - lastYaw))) / dt, dv = Math.abs(p.speed - lastV) / dt; lastYaw = p.yaw; lastV = p.speed; const shake = Math.max(0, p.speed - 3.9) * 0.05 + Math.max(0, dy - 2.2) * 0.02 + Math.min(2, dv * 0.012); spill += shake * dt * 0.62; p.tray.rotation.z = Math.sin(g.t * 9) * Math.min(0.2, shake * 0.5); if (shake > 0.1 && Math.random() < 0.25) g.burst(p.tray.getWorldPosition(new THREE.Vector3()), '#e6eda0', 2, { up: 2, spread: 1, size: 0.07 }); (bar.lastElementChild as HTMLElement).style.setProperty('--v', String(Math.max(0, 1 - spill))); bar.classList.toggle('low', spill > 0.6); });
      g.task('Carry the glasses to the stage', 'Push the stick only halfway, or hold Shift'); let there = false;
      try { there = await g.useAny([{ x: 0, z: -24, label: 'Serve', r: 2.6 }], () => spill >= 1) === 0; } finally { walk(); bar.remove(); g.hero.carry(null); g.speedFactor = 1; }
      if (there) { if (spill > 0.5) g.mistakes++; break; } g.oops('glass'); g.burst(g.hero.pos.clone().setY(1.2), '#e6eda0', 40, { up: 5, spread: 4 }); g.shout('Splash!'); g.tip('Joshua', 'The cobblestones say thank you. Franz has more, back to him!'); g.task('Get a new tray from Franz'); await g.use({ x: 5.6, z: 11, label: 'New tray', r: 2.7 });
    } });
    play('bell'); g.shout('Served!'); await g.wait(0.8);
    await jonas.appear(); await g.say('Jonas: What a cheerful little party. I have hidden three of the mystery bottles along the lane. No bottles, no party.', 'Rafa: Jonas, why do you do these things?', 'Jonas: Because you are all having fun. And nobody invited me. Not that I care! Smoke bomb!'); jonas.vanish();
    const bottles = HIDDEN.map(([x, z]) => w.thing(s => { s.cyl(0.17, 0.17, 0.55, '#2f6b4f', 0, 0, 0).cyl(0.07, 0.15, 0.2, '#2f6b4f', 0, 0.36, 0).cyl(0.07, 0.07, 0.2, '#8a5bd0', 0, 0.54, 0).box(0.2, 0.26, 0.2, '#fff7e6', 0, 0, 0.08); }, x, w.height(x, z) + 0.9, z));
    g.task('Find the 3 mystery bottles', '0 of 3, along the lane'); await g.attempt('Find the 3 mystery bottles', 'Jonas hid three bottles along the lane. Follow the yellow arrows and walk into a bottle to pick it up.', () => { g.task('Find the 3 mystery bottles', '0 of 3, along the lane'); return g.collect(bottles.map(o => ({ o })), n => g.task('Find the 3 mystery bottles', txt`${n} of 3, along the lane`), 1.7); }); g.task('Join the competition', 'On the stage'); await g.go(0, -23.4, 3);
    await g.say('Resi: Five glasses, five grapes, no labels. And nobody drives home!', 'Alex: I have trained for this all year. With apple juice.', 'Rafa: I have the winemakers’ hints and my grandmother’s nose. Let’s go.');
    for (;;) { const s = await g.attempt('Win the blind tasting', 'Guess the grape in five glasses. You need at least 3 right and no fewer than Alex and Joshua. Pepper is Veltliner, peach is Riesling, elderflower is Muskateller, cherry is Zweigelt, blackberry is Blaufränkisch.', () => tasting(g, WINES, [0, 3, 2, 4, 1])); if (s.me >= 3 && s.me >= s.best) { await g.say(txt`Resi: ${s.me} of 5! The winner of the Grand Blind Tasting is… Rafael from Venezuela!`, 'Joshua: Beaten in Austria by a man who drank his first Veltliner on Tuesday.'); await jonas.appear(); await g.say('Jonas: I demand a recount! I took part as well, and my answer “grape” was correct five times!', 'Resi: That was… not wrong. You get a consolation pretzel.', 'Jonas: A pretzel? For me? …I hate you all a little less. Smoke bomb!'); jonas.vanish(); await g.say('Rafa: Friends, I have an idea. We know wells. We know numbers. And I know a name on every door in this lane.', 'Alex: You want to open a wine bar?', 'Rafa: Better. Our own oil company. In Vienna!'); break; } await g.say(txt`Resi: ${s.me} of 5. Not enough to win tonight, but the bottles aren’t empty.`, 'Alex: Revenge round! Remember: pepper is Veltliner, peach is Riesling, elderflower is Muskateller, cherry is Zweigelt, blackberry is Blaufränkisch.'); }
    g.hero.carry(cup()); await g.wait(0.2); g.hero.pose = 'idle'; await g.cheer(2.6); g.hero.carry(null);
  },
};
function glassShape(s: Shapes, x: number, y: number, z: number, c: string) { s.cyl(0.13, 0.13, 0.03, '#e8f4ff', x, y + 0.015, z).cyl(0.02, 0.02, 0.24, '#e8f4ff', x, y + 0.14, z).cyl(0.13, 0.08, 0.17, c, x, y + 0.34, z).cyl(0.12, 0.13, 0.12, '#eef7ff', x, y + 0.48, z); }
function held(build: (s: Shapes) => void) { const s = new Shapes(0.04), g = new THREE.Group(); build(s); g.add(s.mesh()); return g; }
const tray = () => held(s => { s.cyl(0.5, 0.46, 0.05, '#c9ced9', 0, 0, 0, 0, 0, 0, 22); for (const [x, z] of [[-0.24, 0.1], [0.24, 0.1], [0, -0.2], [0, 0.26]]) glassShape(s, x, 0.03, z, '#e6eda0'); });
const basket = () => held(s => { s.cyl(0.42, 0.32, 0.36, '#c9924f', 0, 0, 0); for (let i = 0; i < 12; i++) s.ball(0.13, RED, Math.sin(i * 2.4) * 0.24, 0.2 + (i % 3) * 0.05, Math.cos(i * 2.4) * 0.24); });
const cup = () => held(s => { s.cyl(0.3, 0.14, 0.42, '#ffc22e', 0, 0.4, 0).cyl(0.05, 0.05, 0.2, '#ffc22e', 0, 0.1, 0).cyl(0.2, 0.22, 0.12, '#6b3f22', 0, -0.05, 0); for (const x of [-1, 1]) s.add(new THREE.TorusGeometry(0.13, 0.035, 6, 12), '#ffc22e', x * 0.33, 0.42, 0); });
