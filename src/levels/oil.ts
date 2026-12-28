import * as THREE from 'three';
import { play } from '../audio';
import type { Level } from '../engine';
import { decline, flange, needle, pumpSpeed, wires } from '../puzzles';
import { txt } from '../lang';
import { Villain } from '../villain';
import { blobs, bush, flower, leafy, rnd, trail, World } from '../world';

const BOSS = { name: 'Frau Huber', skin: '#e0a07e', hair: '#5a3424', style: 'long' as const, shirt: '#3d7bea', legs: '#3d7bea', outfit: 'rig' as const, pitch: 1.2, face: { brow: '#5a3424', lips: true } };
const MECH = { name: 'Franz', skin: '#dc9a76', hair: '#8a8494', style: 'short' as const, shirt: '#3d7bea', legs: '#3d7bea', outfit: 'rig' as const, pitch: 0.65, face: { brow: '#8a8494', beard: 'moustache' as const, old: true } };
const WELLS = [{ x: -24, z: 2, ry: 0.5, c: '#38b26a' }, { x: 23, z: 6, ry: -0.6, c: '#3d7bea' }, { x: -17, z: -25, ry: 0.3, c: '#ff8a3c' }, { x: 18, z: -23, ry: -0.4, c: '#8a5bd0' }];

export const oil: Level = {
  id: 'oil', title: 'The Oilfield', place: 'Weinviertel, Austria', world: 2, outfit: 'rig', tune: 'wien', intro: 'First job in Austria: four wells are down. Repair them, then forecast how much oil the field will give.',
  build() {
    const w = new World({ top: '#3f9be8', bottom: '#f6eccb', sun: '#ffeebb', power: 2.7, ambient: 1.7, ground: '#d9c987', from: [-24, 34, 20], hills: '#9db86a' }), S = w.S, r = rnd(21);
    w.bounds = { x0: -38, x1: 38, z0: -38, z1: 40 }; w.start = { x: 0, z: 34, yaw: Math.PI }; w.surface = (x, z) => (Math.hypot(x, z - 4) < 11 || WELLS.some(q => Math.hypot(q.x - x, q.z - z) < 6) ? 'stone' : 'sand');
    w.terrain(-110, 110, -110, 110, 2.2, (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)); return d < 44 ? 0 : (Math.min(1, (d - 44) / 26) ** 2) * (5 + Math.sin(x * 0.06) * 3 + Math.cos(z * 0.07) * 3); }, g => {
      g.fillStyle = '#e8c860'; g.fillRect(-110, -110, 220, 220); const f = ['#e8c860', '#a9cf62', '#d9b04a', '#8fbf58', '#efd98a']; for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { g.fillStyle = f[(i * 3 + j * 7) % 5]; g.fillRect(-110 + i * 22, -110 + j * 22, 22, 22); g.strokeStyle = 'rgba(120,80,20,.16)'; g.lineWidth = 0.35; for (let k = 1; k < 11; k++) { g.beginPath(); if ((i + j) % 2) { g.moveTo(-110 + i * 22 + k * 2, -110 + j * 22); g.lineTo(-110 + i * 22 + k * 2, -88 + j * 22); } else { g.moveTo(-110 + i * 22, -110 + j * 22 + k * 2); g.lineTo(-88 + i * 22, -110 + j * 22 + k * 2); } g.stroke(); } }
      g.fillStyle = '#b8d873'; g.fillRect(-40, -40, 80, 82); blobs(g, r, 200, -40, 40, -40, 42, ['#a9cc64', '#c6e385'], 2.2);
      trail(g, [[0, 60], [0, 40], [0, 4]], 6, '#dcc9a0', '#bda677'); for (const q of WELLS) { trail(g, [[0, 4], [q.x * 0.5, 4 + (q.z - 4) * 0.35], [q.x, q.z]], 4, '#dcc9a0', '#bda677'); } for (const q of [...WELLS, { x: 0, z: 4 }]) { const R = q.x ? 6.5 : 12; g.fillStyle = '#cfc4b2'; g.beginPath(); g.arc(q.x, q.z, R, 0, 7); g.fill(); g.strokeStyle = '#a89c8a'; g.lineWidth = 0.3; g.stroke(); } blobs(g, r, 26, -9, 9, -5, 13, ['rgba(60,40,60,.2)'], 1);
    }, 11);
    for (const q of WELLS) w.at(q.x, q.z, q.ry, () => { // fixed parts of a pump jack; the beam is added in run()
      w.block(2.4, 0.35, 7.4, '#8d8798', 0, 0, -0.4); for (const x of [-0.7, 0.7]) S.box(0.24, 4.4, 0.24, q.c, x, 2.3, 0.55, -0.24, 0, x > 0 ? 0.14 : -0.14).box(0.24, 4.4, 0.24, q.c, x, 2.3, -0.55, 0.24, 0, x > 0 ? 0.14 : -0.14); w.solid(0, 0, 0, 4, 0, 0.9, 1);
      S.box(1.5, 1.3, 1.8, '#4d4a66', 0, 1, -2.9).cyl(0.3, 0.3, 1.9, '#22142e', 0, 1.4, -2.7, 0, 0, Math.PI / 2); w.solid(0, -2.9, 0, 2, 0, 0.9, 1.1); S.cyl(0.35, 0.45, 1.3, '#e2452f', 0, 0.65, 3.5).cyl(0.55, 0.55, 0.14, '#4d4a57', 0, 1.3, 3.5).cyl(0.14, 0.14, 0.8, '#8d93ab', 0, 1.7, 3.5).box(1.6, 0.24, 0.24, '#e2452f', 0.6, 0.9, 3.5); w.solid(0, 3.5, 0, 2, 0.6);
      for (const [a, b, l, t] of [[0, 5, 5.4, 0], [0, -5, 5.4, 0], [3, 0, 10, 1], [-3, 0, 10, 1]] as const) { const cnt = Math.round(l / 1.8); for (let i = 0; i <= cnt; i++) { const o = -l / 2 + (i * l) / cnt; if (!t && b > 0) continue; S.box(0.12, 1, 0.12, '#ffc22e', t ? a : o, 0.5, t ? o : b); } if (t || b < 0) S.box(t ? 0.08 : l, 0.1, t ? l : 0.08, '#ffc22e', a, 0.95, b); }
    });
    WELLS.forEach((q, i) => { const dx = Math.sin(q.ry), dz = Math.cos(q.ry); w.sign(txt`WELL ${i + 1}`, 2.2, 0.8, q.c, '#ffffff', q.x + dx * 5.6 - dz * 3.9, 2, q.z + dz * 5.6 + dx * 3.9, q.ry, 1); });
    // Gathering station in the middle
    for (const [x, z] of [[-5, 0], [-5, 5.5]]) { w.drum(2.1, 4, '#ffffff', x, 0, z, 26); S.cyl(2.2, 2.2, 0.25, '#38808c', x, 4.05, z, 0, 0, 0, 26).cyl(2.12, 2.12, 0.6, '#38808c', x, 2.4, z, 0, 0, 0, 26); }
    w.block(5.6, 3, 3.4, '#f3ead9', 5.6, 0, 1.6); S.box(6, 0.25, 3.8, '#e2452f', 5.6, 3.1, 1.6).box(1.1, 2.1, 0.12, '#3d6b46', 4.4, 1.05, 3.34).box(1.8, 1, 0.12, '#8fd0ee', 6.8, 1.8, 3.34); w.sign('FIELD OFFICE', 3.2, 0.7, '#22142e', '#ffc22e', 5.6, 3.65, 3.2);
    w.at(6.2, 10.6, -0.5, () => { w.block(4.6, 2.6, 2.6, '#e8862f', 0, 0, 0); for (let i = 0; i < 9; i++) S.box(0.12, 2.5, 0.1, '#c96f1f', -2 + i * 0.5, 1.3, 1.3); w.sign('WORKSHOP', 2.6, 0.6, '#ffffff', '#c8492f', 0, 3, 1.1); });
    for (const q of WELLS) { const l = Math.hypot(q.x * 0.6, (q.z - 2) * 0.6), a = Math.atan2(q.x, q.z - 2), cx = Math.sin(a) * (l / 2 + 5.5), cz = 2 + Math.cos(a) * (l / 2 + 5.5); S.cyl(0.14, 0.14, l, '#ffc22e', cx, 0.24, cz, Math.PI / 2, a, 0, 10); }
    w.block(3.2, 1.3, 1.9, '#3d7bea', -12.5, 0.45, 15, 0.4); S.box(1.7, 1.1, 1.8, '#3d7bea', -13, 2.2, 15.2, 0, 0.4).box(1.74, 0.7, 1.5, '#bfe6f5', -13, 2.3, 15.2, 0, 0.4); for (const [a, b] of [[-1.1, 0.95], [1.1, 0.95], [-1.1, -0.95], [1.1, -0.95]]) S.cyl(0.45, 0.45, 0.3, '#22142e', -12.5 + a * Math.cos(0.4) + b * Math.sin(0.4), 0.45, 15 - a * Math.sin(0.4) + b * Math.cos(0.4), Math.PI / 2, 0.4, 0, 14);
    for (const [x, z] of [[10, 7.5], [10.9, 8.2], [10.3, 8.9], [-9.5, 9], [-9, 9.9]]) w.barrel(x, z, x > 0 ? '#3d7bea' : '#e2452f');
    // Vineyard rows and trees round the edge, wind turbines on the hills
    w.scatter(s => { s.cyl(0.05, 0.05, 1.4, '#8a5a34', 0, 0.7, 0, 0, 0, 0, 5).lump(0.55, '#5aa84a', 0, 1.1, 0, 1.5, 0.8, 0.8).ball(0.14, '#6a3a86', 0.2, 0.8, 0.35, 1, 1.4, 1); }, Array.from({ length: 96 }, (_, i) => ({ x: -36 + (i % 16) * 1.7, z: 22 + Math.floor(i / 16) * 2.6, ry: 0 })).filter(p => p.x < -7.5 || p.x > 9), 0.3, 1.6);
    w.scatter(leafy('#6fae4a', '#86c25a'), [[12, 26], [18, 31], [27, 27], [33, 20], [34, -4], [35, -18], [30, -34], [4, -34], [-4, -30], [-32, -33], [-35, -12], [-34, 12], [12, 20], [-28, -14], [8, -15], [-8, -14]].map(([x, z], i) => ({ x, z, s: 1 + (i % 3) * 0.25 })), 0.4);
    w.scatter(bush(), Array.from({ length: 24 }, () => ({ x: -36 + r() * 72, z: -36 + r() * 24 })).filter(p => WELLS.every(q => Math.hypot(q.x - p.x, q.z - p.z) > 8))); w.scatter(flower('#e2452f'), Array.from({ length: 60 }, () => ({ x: (r() < 0.5 ? -1 : 1) * (6 + r() * 30), z: -34 + r() * 70 })).filter(p => WELLS.every(q => Math.hypot(q.x - p.x, q.z - p.z) > 7) && Math.hypot(p.x, p.z - 4) > 13));
    for (const [x, z, t] of [[-60, -66, 0], [-20, -78, 1], [28, -72, 2], [70, -50, 3]]) { const y = w.height(x, z); S.cyl(0.4, 0.8, 24, '#ffffff', x, y + 12, z); const rot = w.thing(s => { s.ball(0.8, '#ffffff', 0, 0, 0); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; s.box(0.8, 11, 0.2, '#ffffff', Math.sin(a) * 5.6, Math.cos(a) * 5.6, 0, 0, 0, -a); } }, x, y + 24, z + 1); w.ticks.push(dt => { rot.rotation.z -= dt * (0.7 + t * 0.1); }); }
    w.at(-46, -60, 0.4, () => { w.house(0, 0, 0, { wall: '#ffd98a', roof: '#c8492f', beam: null }); S.box(3, 9, 3, '#fff3dc', 9, 4.5, 0).ball(1.7, '#38808c', 9, 9.6, 0).cyl(0.1, 0.1, 2, '#ffc22e', 9, 12, 0); }); w.house(-34, -64, 0.2, { wall: '#fff3dc', beam: null });
    w.sign('WEINVIERTEL OIL FIELD', 5, 1, '#22142e', '#ffc22e', -6, 2.4, 29, 0.2, 1);
    w.person(BOSS, 3.6, 7.2, -0.2); w.person(MECH, 3, 12.6, -1.2, 'rig');
    w.arepas = [[-30, 14], [31, 12], [0, -20], [-26, -32], [30, -30], [16, 33]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    return w;
  },
  async run(g) {
    const w = g.world, [huber, franz] = w.people, jonas = new Villain(g); const running = [0, 0, 0, 0]; let barrels = 0;
    const beams = WELLS.map((q, i) => { const o = new THREE.Group(); o.position.set(q.x, 0, q.z); o.rotation.y = q.ry; w.group.add(o); const beam = w.thing(s => { s.box(0.42, 0.55, 6.4, q.c, 0, 0, 0.1).box(0.5, 1.9, 0.75, q.c, 0, 0.1, 3.4).box(0.52, 1.5, 0.3, q.c, 0, 0.05, 3.75).cyl(0.2, 0.2, 1.9, '#22142e', 0, -0.1, 0, 0, 0, Math.PI / 2); }, 0, 4.7, 0), crank = w.thing(s => { for (const x of [-0.95, 0.95]) s.box(0.24, 1.9, 0.5, '#4d4a57', x, -0.5, 0).box(0.34, 0.8, 1.5, '#4d4a66', x, -1.35, 0); }, 0, 1.75, -2.7), rod = w.thing(s => s.cyl(0.05, 0.05, 3, '#e8eaf2', 0, 0, 0), 0, 2.9, 3.62); o.add(beam, crank, rod);
      let a = i * 1.3; const pose = () => { beam.rotation.x = Math.sin(a) * 0.24; crank.rotation.x = a + Math.PI / 2; rod.position.y = 2.9 - Math.sin(a) * 0.75; }; pose(); g.each(dt => { a += dt * 1.9 * running[i]; pose(); }); return o; });
    void beams; const at = (i: number, x: number, y: number, z: number) => { const q = WELLS[i]; return new THREE.Vector3(q.x + x * Math.cos(q.ry) + z * Math.sin(q.ry), y, q.z - x * Math.sin(q.ry) + z * Math.cos(q.ry)); };
    let k = 0; g.each(dt => { if ((k -= dt) > 0) return; k = 0.12; if (!running[1]) g.burst(at(1, 1.6, 0.9, 3.5), '#2b1a22', 3, { up: 5, spread: 1.6, size: 0.16 }); if (!running[2]) { if (Math.random() < 0.3) g.burst(at(2, 0, 1.8, -2.6), '#ffe14a', 6, { up: 4, spread: 2.5, size: 0.08, life: 0.4 }); g.burst(at(2, 0, 1.9, -2.6), '#6a6478', 1, { up: 2.4, spread: 0.6, size: 0.4, g: -1, life: 1.4 }); } if (!running[0]) g.burst(at(0, 0, 2, -2.7), '#c9c4d6', 1, { up: 1.6, spread: 0.7, size: 0.3, g: -1, life: 1.1 }); });
    const flow = [240, 210, 190, 180], counter = document.createElement('div'); counter.className = 'counter'; document.getElementById('hud')!.append(counter); const show = () => { counter.textContent = txt`${Math.round(barrels)} barrels a day`; }; show();
    const rise = g.each(dt => { const goal = flow.reduce((s, f, i) => s + (running[i] ? f : 0), 0); if (Math.abs(goal - barrels) > 0.5) { barrels += (goal - barrels) * Math.min(1, dt * 2.5); show(); } });
    try {
      await g.wait(0.5);
      await g.say('Rafa: Pump jacks between vineyards! It smells of oil and grapes.', 'Joshua: Welcome to the Weinviertel. Oil has been produced here since the 1930s.', 'Alex: And our first contract as engineers. Hard hats on, let’s find the field manager.');
      g.task('Talk to Frau Huber', 'At the field office'); await g.use({ x: 3.6, z: 7.2, label: 'Talk', r: 2.8 }); huber.pose = 'wave';
      await g.say('Frau Huber: Servus! You must be the new engineers. Good timing: last night’s storm took out all four wells.', 'Rafa: All four? On our first day?', 'Frau Huber: Each one has a different problem. Repair them in any order you like. Franz has spare parts in the workshop.'); huber.pose = 'idle';
      let belt = false, asked = false, fixed = 0; const left = [0, 1, 2, 3], sub = () => g.task('Repair the 4 wells', txt`${fixed} of 4 are pumping`); sub();
      const beltMesh = () => { const o = new THREE.Group(); const m = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 20), new THREE.MeshToonMaterial({ color: '#3a3550' })); m.rotation.x = 1.1; o.add(m); return o; };
      while (left.length) {
        const list = left.map(i => { const p = at(i, 0, 0, i === 1 ? 5 : i === 0 || i === 2 ? -4.9 : 5); const side = i === 0 || i === 2 ? at(i, 2.1, 0, -2.9) : p; return { x: side.x, z: side.z, y: 0, label: i === 0 && !belt ? 'Inspect' : 'Repair', r: 2.5, hidden: i === 0 && asked && !belt }; }); if (asked && !belt) list.push({ x: 3, z: 12.6, y: 0, label: 'Get belt', r: 2.7, hidden: false });
        const n = await g.useAny(list); if (n >= left.length) { belt = true; franz.pose = 'wave'; g.hero.carry(beltMesh()); await g.say('Franz: One drive belt, size “huge”. Put it on tight, but not too tight.', 'Rafa: How tight is that?', 'Franz: You hear it when it’s wrong.'); g.hero.carry(beltMesh()); g.task('Bring the belt to well 1', txt`${fixed} of 4 are pumping`); franz.pose = 'idle'; continue; }
        const i = left[n];
        if (i === 0) { if (!belt) { asked = true; await g.say('Rafa: The drive belt is torn. The motor turns, but nothing moves.', 'Alex: Franz in the workshop must have a new one.'); g.task('Get a belt from Franz', 'At the orange workshop'); continue; } g.hero.carry(null); await g.attempt('Tension the drive belt', 'Press Tighten while the needle is in the green zone. You need three hits, and a miss takes one away.', () => needle(g, 'Tension the drive belt', 'Press when the needle is in the green, three times.', 3, 'Tighten', 'chain')); }
        if (i === 1) { await g.say('Joshua: The flange at the wellhead is leaking. Close it before the flowers turn black!'); await g.attempt('Seal the pipeline', 'Tighten all six bolts. After each bolt, tighten the one directly opposite, then pick a new pair. In the wrong order the flange leaks and you start over.', () => flange(g)); }
        if (i === 2) { await g.say('Alex: Sparks and smoke. But this was no storm. Somebody has plugged every wire into the wrong socket.', 'Rafa: And left a business card. “Jonas. Better than you.” Of course.', 'Joshua: Power off first. Then we sort the wires.'); await g.attempt('Repair the control panel', 'Tap a wire on the left, then the one on the right with the same colour and sign. Join all four pairs, then switch the power on.', () => wires(g)); }
        if (i === 3) { await g.say('Rafa: Hear that? Bang… bang… The pump is running faster than the oil can flow in.', 'Joshua: That’s called fluid pound. It breaks the rods if nobody stops it.'); await g.attempt('Stop the pounding pump', 'Find the pump speed that gives the most oil while the pump stays at least 95% full. Too fast and it pounds, too slow and oil stays in the ground.', () => pumpSpeed(g)); }
        running[i] = 1; left.splice(n, 1); fixed++; play('win'); g.shout(txt`Well ${i + 1} is pumping!`); g.burst(at(i, 0, 5, 0), '#ffc22e', 24, { up: 6 }); if (g.hero.pose === 'carry') g.task('Bring the belt to well 1', txt`${fixed} of 4 are pumping`); else sub(); await g.wait(0.8);
      }
      g.task('Report to Frau Huber', 'At the field office'); await g.use({ x: 3.6, z: 7.2, label: 'Talk', r: 2.8 });
      await g.say('Frau Huber: All four are nodding again. Beautiful! Now the hard part: Vienna wants a forecast.', 'Frau Huber: How much oil will we produce in the next ten years? You have six years of data.', 'Rafa: The pressure falls, so the rate falls. We need the decline curve. Joshua, your laptop!'); await jonas.appear();
      await g.say('Jonas: Six years of data? Mine now. Without it your forecast is just guessing, and you are out of a job.', 'Frau Huber: That’s the consultant who promised me oil forever!', 'Rafa: Jonas! Give back the folder!');
      await jonas.chase('Catch Jonas', 'He has the production data', [[0, 13.5], [-6, 13], [-12, 7.5], [-10.5, 0], [-6, -6], [3, -6], [11, -4], [13, 3], [13, 15], [2, 17]], ['My forecast: you won’t catch me!', 'I will send you an invoice for this!', 'This suit… *pant* …is dry-clean only!', 'Can we talk about this? Over there? Sitting down?'], 2);
      await g.say('Jonas: Fine, take it. You will read it wrong anyway.', 'Rafa: You could stay and help us read it.', 'Jonas: Help? I don’t know that word. Smoke bomb!'); jonas.vanish(); await g.wait(0.4);
      await g.attempt('Forecast the production', 'Move both sliders until the curve runs through the yellow dots and press This fits. Then read off when the curve falls below 100 barrels a day.', () => decline(g));
      await g.say('Frau Huber: Twelve years. Honest numbers, I like that. The man in the suit promised me forever.', 'Rafa: Nothing lasts forever. Except paperwork.', 'Frau Huber: Ha! You three are coming to the wine tasting tonight. That’s an order.');
      await g.cheer();
    } finally { rise(); counter.remove(); }
  },
};
