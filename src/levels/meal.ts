import * as THREE from 'three';
import { play } from '../audio';
import type { Game } from '../engine';
import type { Person } from '../people';
import { Shapes } from '../shapes';

/** The table where the three have lunch, the table next to it, and the bush where somebody watches them */
const TABLE = { x: 8, z: 25.72, y: 1.07 }, SEATS = [6.9, 8, 9.1], BENCH = 24.72, NEXT = new THREE.Vector3(8.9, 1.07, 30.9);
export const BUSH = { x: 12.2, z: 20.3 };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const thing = (build: (s: Shapes) => void) => { const o = new THREE.Group(), s = new Shapes(0.04); build(s); o.add(s.mesh()); return o; };
const tray = (s: Shapes) => s.box(0.95, 0.06, 0.6, '#c9824a', 0, 0, 0).cyl(0.09, 0.08, 0.22, '#8fd0ee', 0.34, 0.14, -0.05);
const RIM = [[0, 0], [0.18, 0], [0.31, 0.24], [0.27, 0.24], [0.16, 0.03], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x, y));
const bowl = (s: Shapes) => { s.add(new THREE.TorusGeometry(0.29, 0.025, 6, 20).rotateX(Math.PI / 2), '#e2452f', 0, 0.24, 0); s.ink = false; s.add(new THREE.LatheGeometry(RIM, 20), '#ffffff'); };
const FULL = 0.2, fill = (f: THREE.Object3D, y: number) => { f.position.y = Math.max(0.05, y); const k = (0.16 + (f.position.y - 0.03) * 0.52) / 0.25; f.scale.set(k, 1, k); };
const stew = (s: Shapes) => { s.cyl(0.25, 0.25, 0.03, '#8a4a2a', 0, 0, 0, 0, 0, 0, 18); for (const [x, z, c] of [[0.1, 0.05, '#5a2a6a'], [-0.1, 0.08, '#c98a4a'], [0, -0.12, '#5a2a6a'], [-0.12, -0.05, '#c98a4a'], [0.13, -0.08, '#c98a4a']] as const) s.ball(0.055, c, x, 0.02, z); };
/** Tray with a full bowl, to be carried */
export function lunchTray() { const o = thing(tray), b = thing(bowl), f = thing(stew); fill(f, FULL); b.add(f); b.position.set(-0.08, 0.03, 0); o.add(b); return o; }

/** Lunch as a little film: everybody eats in his own way, Alex gets rid of his bowl, and Rafa finishes his to the last drop. Returns Alex's bowl on the next table */
export async function lunch(g: Game, spy: Person): Promise<THREE.Object3D> {
  const w = g.world, rafa = g.hero, crew = [g.alex, rafa, g.joshua], put = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); w.group.add(o); return o; };
  const trays = SEATS.map(x => put(thing(tray), x, TABLE.y + 0.03, TABLE.z)), bowls = SEATS.map(x => put(thing(bowl), x - 0.06, TABLE.y + 0.06, TABLE.z)), food = bowls.map(b => { const f = thing(stew); fill(f, FULL); b.add(f); return f; });
  const spoons = crew.map(() => thing(s => { s.ink = false; s.cyl(0.022, 0.022, 0.3, '#c9d3e6', 0, -0.42, 0.04).ball(0.075, '#c9d3e6', 0, -0.6, 0.04, 1, 1.3, 0.5); }));
  /** Camera position and target; it glides from the first to the second position */
  let cam = { a: V(8, 2.7, 29.6), b: V(8, 2.35, 28.1), eye: V(8, 1.4, 24.7), s: 4.4 }, since = 0, steam = 0, peek = 0, belly = 0;
  const shot = (a: THREE.Vector3, b: THREE.Vector3, eye: THREE.Vector3, s: number) => { cam = { a, b, eye, s }; since = 0; }, front = () => shot(V(8, 2.4, 28.9), V(8, 2.25, 28.3), V(8, 1.4, 24.7), 5);
  const pose = (p: Person, how: Person['pose'], pace = 0.5) => { p.pose = how; p.pace = pace; p.yaw = 0; };
  const film = g.each(dt => {
    since += dt; if ((steam -= dt) < 0) { steam = 0.16; const i = Math.floor(Math.random() * 3); if (food[i].visible) g.burst(bowls[i].getWorldPosition(V(0, 0, 0)).setY(bowls[i].position.y + 0.3), '#ffffff', 1, { up: 0.9, spread: 0.12, size: 0.05, g: -0.5, life: 1 }); }
    // Splashes from the spoon, and the bowls get emptier
    crew.forEach((p, i) => { if (p.pose !== 'eat') return; fill(food[i], food[i].position.y - dt * p.pace * 0.014); if (Math.random() < dt * p.pace * 3) g.burst(V(SEATS[i], 1.75, BENCH + 0.75), '#8a4a2a', 1, { up: 1.6, spread: 0.7, size: 0.05 }); });
    // Somebody in a suit looks out of the bush now and then
    if (spy.root.visible) { peek += dt; spy.pos.y = -1.95 + Math.max(0, Math.sin(peek * 1.7 - 1.2)) * 1.9; }
    if (belly > 0) { belly -= dt; const k = Math.max(0, belly) * Math.sin(g.t * 26) * 0.07; rafa.body.scale.set(1 + k, 1 - k * 0.6, 1 + k); }
  });
  try {
    await g.fade(() => {
      g.frozen++; document.body.classList.add('busy'); g.friendsFollow = false; g.drive = () => {}; g.film = c => { const k = Math.min(1, since / cam.s); c.position.lerpVectors(cam.a, cam.b, k * k * (3 - 2 * k)); c.lookAt(cam.eye); };
      crew.forEach((p, i) => { p.carry(null); p.pos.set(SEATS[i], 0.42, BENCH); p.speed = 0; p.foreR.add(spoons[i]); p.root.visible = true; pose(p, 'eat', [0.4, 0.95, 0.55][i]); });
      spy.pos.set(BUSH.x, -1.95, BUSH.z); spy.yaw = Math.atan2(TABLE.x - BUSH.x, TABLE.z - BUSH.z); spy.pose = 'idle'; spy.speed = 0; spy.root.visible = true; since = 0; play('clack');
    });
    g.shout('Guten Appetit!', 1.6); await g.wait(3.4);
    // Rafa shovels
    shot(V(8.8, 2.3, 27.5), V(8.4, 2.15, 26.9), V(8.05, 1.6, 24.8), 2.6); pose(rafa, 'eat', 2.1); g.shout('Nom! Nom! Nom!', 1.8); let nom = 0; const munch = g.each(dt => { if ((nom -= dt) < 0) { nom = 0.24; play('sand', 0, 0, 0.5); } }); try { await g.wait(2.5); } finally { munch(); }
    // Alex's bowl flies to the next table
    front(); pose(rafa, 'eat', 0.95); pose(crew[0], 'sit'); await g.say('Alex: Hm. Mine tastes odd. Away with it.');
    shot(V(3.4, 3, 28.6), V(3.6, 2.9, 28.6), V(8, 1.2, 27.8), 2); crew.forEach(p => { p.yaw = 0; }); await g.wait(0.35); crew[0].throwing = 1; play('throw'); food[0].visible = false;
    let k = 0; const from = bowls[0].position.clone(); await g.until(dt => { k = Math.min(1, k + dt / 0.9); bowls[0].position.lerpVectors(from, NEXT, k).y += Math.sin(k * Math.PI) * 1.9; bowls[0].rotation.set(0, k * 9, Math.sin(k * 14) * 0.25 * (1 - k)); if (Math.random() < 0.4) g.burst(bowls[0].position, '#8a4a2a', 1, { up: 1.5, spread: 0.5, size: 0.06 }); return k >= 1; });
    bowls[0].rotation.set(0, 0, 0); food[0].visible = true; play('clack'); g.burst(NEXT.clone().setY(1.3), '#8a4a2a', 8, { up: 2.4, spread: 1, size: 0.07 }); await g.wait(0.7);
    // Rafa drinks the rest
    front(); pose(crew[2], 'sit'); spoons[1].removeFromParent(); pose(rafa, 'drink'); const home = bowls[1].position.clone(), mouth = V(8, 1.72, BENCH + 0.72); k = 0; let gulp = 0;
    await g.until(dt => { k += dt; const up = Math.min(1, k / 0.35) * Math.min(1, Math.max(0, (2.3 - k) / 0.3)); bowls[1].position.lerpVectors(home, mouth, up); bowls[1].rotation.x = -up * 0.95; food[1].visible = k < 0.5; if (k > 0.5 && k < 1.9 && (gulp -= dt) < 0) { gulp = 0.3; play('bubble'); } if (k > 2) rafa.pose = 'sit'; return k >= 2.3; }); bowls[1].rotation.x = 0; play('clack');
    await g.say('Rafa: Delicious! A bit… fruity.');
    // The plums arrive
    crew.forEach(p => { p.yaw = 0; }); shot(V(8, 2.1, 28.2), V(8, 1.9, 27.5), V(8, 1.5, 24.7), 1.6); belly = 1.7; g.shout('Grrrumble!', 1.4); play('bubble'); play('thud', 0, 0, 0.6); g.burst(V(8, 1.2, BENCH + 0.6), '#9ad07a', 12, { up: 2, spread: 1.2, size: 0.12 }); await g.wait(0.5); crew[0].yaw = 0.8; crew[2].yaw = -0.8; play('bubble'); await g.wait(1.3);
    await g.say('Joshua: What was that?', 'Rafa: Friends… my stomach is speaking. In German.');
    await g.fade(() => { g.film = g.drive = null; tidy(); g.friendsFollow = true; g.place(4.4, 28, -Math.PI / 2); });
  } finally { tidy(); g.frozen--; if (!g.frozen) document.body.classList.remove('busy'); }
  function tidy() { film(); g.film = g.drive = null; g.friendsFollow = true; rafa.body.scale.setScalar(1); spoons.forEach(s => s.removeFromParent()); crew.forEach(p => { p.pose = 'idle'; p.pos.y = 0; }); spy.pos.y = 0; spy.root.visible = false; for (const o of [...trays, bowls[1], bowls[2]]) o.visible = false; }
  return bowls[0];
}
