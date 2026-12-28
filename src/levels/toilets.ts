import * as THREE from 'three';
import { play } from '../audio';
import type { Game } from '../engine';
import { tr, txt } from '../lang';
import type { Person } from '../people';
import { Shapes } from '../shapes';
import { label } from '../world';

/** The bathroom inside the institute stands far outside the town and is only shown while somebody is in it */
const ROOM = { x: 0, z: -70 }, HALF = { x: 9, z: 6.5 }, STALLS = [-5, 0, 5], BACK = -5.45;
const BOTTLES = [
  { n: 'Bleach', c: '#3d7bea', z: -1, no: 'Bleach only makes limescale white. And never mix it with other cleaners, that makes toxic gas!' },
  { n: 'Citric acid', c: '#ffd23e', z: 1, no: '' },
  { n: 'Motor oil', c: '#4d4a57', z: 3, no: 'Motor oil? Then it is dirty AND slippery.' },
];

/** Frau Krüger's punishment: Rafa, Alex and Joshua clean one toilet each, and the player plays all three of them */
export async function toiletDuty(g: Game, boss: { p: Person; yell: (text: string) => void; calm: () => void; cross: () => void }) {
  const w = g.world, rafa = g.hero, alex = g.alex, joshua = g.joshua, crew = [rafa, alex, joshua], town = w.bounds, X = (x: number) => ROOM.x + x, Z = (z: number) => ROOM.z + z;
  const room = buildRoom(g), dirt = [grime, clog, limescale].map((b, i) => w.thing(b, X(STALLS[i]), 0, Z(BACK))), flies = STALLS.map(x => w.thing(s => { for (let i = 0; i < 4; i++) s.ball(0.05, '#22142e', Math.sin(i * 1.7) * (0.5 + i * 0.1), i * 0.17, Math.cos(i * 1.7) * (0.5 + i * 0.1)); }, X(x), 1.5, Z(BACK), 0, 0));
  const tie = w.thing(s => { s.box(0.16, 0.14, 0.08, '#9aa3b8', 0, 0.36, 0).box(0.18, 0.6, 0.06, '#9aa3b8', 0, 0, 0); for (const y of [-0.16, 0, 0.16]) s.box(0.19, 0.05, 0.07, '#e2452f', 0, y, 0, 0, 0, 0.4); }); tie.visible = false;
  const buzz = g.each(dt => { flies.forEach((f, i) => { f.rotation.y += dt * 4; f.position.y = 1.4 + Math.sin(g.t * 5 + i) * 0.15; if (f.visible && Math.random() < dt * 1.5) g.burst(f.position.clone().setY(0.9), '#9ad07a', 1, { up: 1.2, spread: 0.4, size: 0.16, g: -0.6, life: 1.2 }); }); });
  /** Hands the controls to one of the three; the others take over the places of his friends */
  const lead = (p: Person) => { if (p === g.alex) [g.hero, g.alex] = [g.alex, g.hero]; else if (p === g.joshua) [g.hero, g.joshua] = [g.joshua, g.hero]; for (const c of crew) c.root.visible = true; };
  const stand = (p: Person, x: number, z: number, yaw: number) => { p.pos.set(X(x), 0, Z(z)); p.yaw = yaw; p.speed = 0; };
  const meter = (text: string, cls = '') => { const bar = document.createElement('div'); bar.className = `meter ${cls}`; bar.innerHTML = `<span>${tr(text)}</span><i></i>`; document.getElementById('hud')!.append(bar); return { set: (v: number, low = false) => { (bar.lastElementChild as HTMLElement).style.setProperty('--v', String(Math.max(0, v))); bar.classList.toggle('low', low); }, off: () => bar.remove() }; };

  /** Puts the player next to toilet i, seen from the front, and lets Frau Krüger yell until body is done */
  const atWork = async (i: number, tool: THREE.Object3D, yells: string[], body: (at: THREE.Vector3) => Promise<void>) => {
    const h = g.hero, x = STALLS[i], at = new THREE.Vector3(X(x), 0.75, Z(BACK)), to = new THREE.Vector3(X(x + 0.25), 2.75, Z(-1.5)), eye = new THREE.Vector3(X(x + 0.15), 1.05, Z(BACK)); let next = 1.8, n = 0;
    stand(h, x - 1.12, BACK + 0.12, Math.PI / 2); stand(boss.p, x + 1.75, -5.3, -0.95); h.carry(tool); h.root.visible = true;
    g.drive = () => { h.speed = 0; h.yaw = Math.PI / 2; }; g.film = (cam, dt) => { cam.position.lerp(to, 1 - Math.exp(-dt * 6)); cam.lookAt(eye); };
    const off = g.each(dt => { if (!g.frozen && (next -= dt) < 0) { next = 4.2; boss.yell(yells[n++ % yells.length]); } });
    try { await body(at); } finally { off(); g.film = g.drive = null; g.tool = null; h.carry(null); }
  };
  /** Keep the button pressed to scrub; nobody can breathe in there, so let go in time */
  const scrub = async (i: number, at: THREE.Vector3, from = 1) => {
    const h = g.hero, bar = meter('🤢 Hold your breath!'), size = dirt[i].scale; let left = from, air = 1, cough = 0, rub = 0; g.tool = { label: 'Scrub', ready: () => cough <= 0, use: () => {} };
    try {
      await g.until(dt => {
        if (g.frozen) return false; cough -= dt; const on = g.input.act && cough <= 0;
        if (on) { h.pose = 'work'; air -= dt / 2.8; left -= dt / 4.4; if ((rub -= dt) < 0) { rub = 0.22; play('sand', 0, 0, 0.7); g.burst(at, '#eef7ff', 3, { up: 2.4, spread: 1.4, size: 0.1 }); } } else { h.pose = 'carry'; air = Math.min(1, air + dt / 1.4); }
        if (air <= 0) { air = 0.15; cough = 1.5; left = Math.min(from, left + 0.1); g.shout('Cough! Cough!', 1); play('bad'); g.burst(h.pos.clone().setY(1.9), '#9ad07a', 12, { up: 2, spread: 1.6, size: 0.14 }); }
        bar.set(air, air < 0.35); size.setScalar(Math.max(0.01, 0.35 + left * 0.65)); return left <= 0;
      });
    } finally { bar.off(); g.tool = null; h.pose = 'carry'; }
  };
  const flush = async (i: number, at: THREE.Vector3, text: string) => {
    let done = false; g.task('Flush!', 'Press the button'); g.tool = { label: 'Flush!', ready: () => !done, use: () => { done = true; } }; await g.until(() => done); g.tool = null;
    play('jet', 0, 0, 0.7); g.burst(at, '#8fe3ff', 26, { up: 5, spread: 1.6 }); await g.wait(0.6); play('splash'); dirt[i].visible = flies[i].visible = false; await g.wait(0.4);
    play('win'); g.shout(text); for (const c of ['#ffffff', '#ffe28a', '#8fe3ff']) g.burst(at.clone().setY(1.2), c, 9, { up: 3.5, spread: 2.4, size: 0.1, g: 4, life: 1.1 }); await g.wait(1.3);
  };
  /** One toilet for one of the three. Everything a restart has to put back is set up again in here */
  const duty = async (i: number, title: string, sub: string, how: string, body: () => Promise<void>) => {
    const p = crew[i], x = STALLS[i];
    await g.fade(() => {
      lead(p); g.place(X(x), Z(1.6), Math.PI); crew.forEach((c, k) => { c.carry(k > i ? brush() : null); if (k !== i) stand(c, STALLS[k] + (k < i ? -1 : 1) * 1.5, -1.6, 0); }); p.carry(brush()); stand(boss.p, x + 2.1, -1.4, -0.5);
    });
    g.shout(txt`${p.name}’s turn!`, 1.4);
    try { await g.attempt(title, how, async () => { dirt[i].visible = flies[i].visible = true; dirt[i].scale.setScalar(1); tie.visible = false; g.task(title, sub); await body(); }); } finally { lead(rafa); }
  };
  const toToilet = (i: number, label: string) => g.use({ x: X(STALLS[i]), z: Z(BACK + 1.2), label, r: 2.2 });

  try {
    // Through the door
    await g.fade(() => { w.bounds = { x0: X(-HALF.x + 0.4), x1: X(HALF.x - 0.4), z0: Z(-HALF.z + 0.3), z1: Z(HALF.z - 0.4) }; room.visible = true; g.place(X(0), Z(3.4), Math.PI); stand(boss.p, 0.6, 0.7, 0); play('clack'); });
    g.task('Listen to Frau Krüger', 'In the bathroom of the institute'); await g.wait(1.1);
    await g.say('Rafa: Ay, Dios mío. What happened in here?', 'Alex: You happened in here, Rafa. Five minutes ago.', 'Frau Krüger: THREE TOILETS! THREE OF YOU! ONE EACH!', 'Joshua: But I’m wearing a tie!', 'Frau Krüger: THEN KEEP IT OUT OF THE BOWL!');
    g.friendsFollow = false;

    await duty(0, 'Rafa cleans toilet 1', 'The one with the flies', 'Go to toilet 1. Keep the button pressed to scrub. Rafa holds his breath while he scrubs, so let go before the bar is empty.', async () => {
      await toToilet(0, 'Clean'); g.task('Scrub toilet 1', 'Keep pressing, let go to breathe');
      await atWork(0, brush(), ['UNDER THE RIM, TOO!', 'HARDER!', 'I CAN STILL SMELL IT!'], async at => { await scrub(0, at); await flush(0, at, 'Sparkling clean!'); });
    });

    await duty(1, 'Alex cleans toilet 2', 'It is blocked', 'Go to toilet 2. Something is stuck in the pipe. Press Plunge! when the white mark is in the green area, five times. If you miss, it splashes.', async () => {
      await toToilet(1, 'Clean'); g.task('Unblock toilet 2', 'Plunge when the mark is in the green');
      const pump = plunger();
      await atWork(1, pump, ['WITH FEELING!', 'NOT ON MY WALLS!', 'IS THAT ALL YOU CAN DO?'], async at => {
        const bar = meter(txt`🪠 ${0} of 5`, 'aim'), text = document.querySelector('.meter.aim span')!, h = g.hero; let phase = 0, hits = 0, down = 0;
        g.tool = { label: 'Plunge!', ready: () => down <= 0, use: () => {
          down = 0.45; if (Math.abs(Math.sin(phase)) < 0.36) { hits++; play('bubble'); play('thud', 0, 0, 0.5); g.burst(at, '#8fb0a0', 6, { up: 2, spread: 1 }); }
          else { hits = Math.max(0, hits - 1); play('splash'); g.shout('Splash!', 0.8); g.burst(at, '#7f8f4a', 22, { up: 5.5, spread: 1.8 }); } text.textContent = txt`🪠 ${hits} of 5`;
        } };
        try { await g.until(dt => { if (g.frozen) return false; down -= dt; phase += dt * (2.1 + hits * 0.22); bar.set(0.5 + Math.sin(phase) * 0.5); h.pose = down > 0 ? 'work' : 'carry'; pump.position.set(0, down > 0 ? 0.36 : 0.42, down > 0 ? -0.26 : 0); return hits >= 5 && down <= 0; }); } finally { bar.off(); g.tool = null; h.pose = 'carry'; }
        // Whatever was stuck shoots out
        play('boom'); g.shout('PLOP!', 1); g.burst(at, '#7f8f4a', 24, { up: 7, spread: 2 }); tie.visible = true; tie.scale.setScalar(1); let v = 6.4; tie.position.copy(at); await g.until(dt => { v -= 13 * dt; tie.position.y += v * dt; tie.position.z += dt * 1.1; tie.rotation.x += dt * 7; return v < 0 && tie.position.y < 0.25; }); tie.position.y = 0.12; tie.rotation.set(-Math.PI / 2, 0, 0.7); play('thud', 0, 0, 0.5);
        await flush(1, at, 'It flows again!');
      });
      await g.fade(() => {
        stand(rafa, -3, -0.2, 0.7); stand(alex, -1.5, -0.7, 0.4); stand(boss.p, 0.2, -1.2, 0); stand(joshua, 2, -0.6, -0.5); alex.pose = 'carry'; tie.position.set(X(-1.2), 0.98, Z(-0.08)); tie.rotation.set(0, 0.2, 0);
        const to = new THREE.Vector3(X(-0.4), 2.7, Z(4.6)), eye = new THREE.Vector3(X(-0.4), 1.15, Z(-0.6)); g.film = cam => { cam.position.copy(to); cam.lookAt(eye); };
      });
      await g.say('Alex: That was stuck in the pipe. It’s a tie. With a letter on it: J.', 'Frau Krüger: J?! WHO IS J?!', 'Joshua: Why is everybody looking at me? I’m still wearing mine!'); g.film = null;
    });

    await duty(2, 'Joshua cleans toilet 3', 'Covered in limescale', 'Get the bottle that dissolves limescale from the shelf on the right, pour it into toilet 3 and scrub.', async () => {
      const all = BOTTLES.map((_, i) => i), h = g.hero; g.task('Take the right bottle', 'What dissolves limescale?');
      for (;;) { const k = await g.useAny(all.map(i => ({ x: X(7.5), z: Z(BOTTLES[i].z), label: BOTTLES[i].n, r: 1.5 }))), b = BOTTLES[all[k]]; if (!b.no) break; all.splice(k, 1); g.oops('clack'); g.tip('Alex', b.no, 5); }
      play('good'); h.carry(bottle(BOTTLES[1].c)); g.tip('Alex', 'Acid dissolves limescale. We do the same with limestone reservoirs!', 5); g.task('Pour it into toilet 3', 'Citric acid'); await toToilet(2, 'Pour');
      await atWork(2, brush(), ['MORE FOAM!', 'I WANT TO SEE MY FACE IN IT!', 'THE TIE! WATCH THE TIE!'], async at => {
        for (let i = 0; i < 7; i++) { play('bubble'); g.burst(at, i % 2 ? '#ffffff' : '#ffe98a', 10, { up: 2.6, spread: 1.1, size: 0.17, g: 5 }); dirt[2].scale.setScalar(1 - i * 0.05); await g.wait(0.16); }
        g.task('Scrub toilet 3', 'Keep pressing, let go to breathe'); await scrub(2, at, 0.6); await flush(2, at, 'Shiny!');
      });
    });

    // Inspection
    g.friendsFollow = true; await g.fade(() => { g.place(X(0), Z(2.6), Math.PI); stand(boss.p, 0.4, 0.1, 0); }); g.task('Inspection', 'Frau Krüger checks everything'); boss.calm();
    await g.say('Frau Krüger: Hm. Three toilets. Spotless. In thirty years, nobody has ever cleaned them after the first yell.', 'Rafa: We were very motivated.', 'Joshua: And J is for Jonas, not for Joshua! He blocked the toilet with his tie!', 'Frau Krüger: That polite young man in the suit? He will hear from me. In my OUTDOOR voice.', 'Frau Krüger: You look pale, boy. Here, take this. It is the last roll of paper in the building. And eat something sensible!', 'Rafa: Thank you, Frau Krüger! I feel completely… ay, caramba. Not again!');
    boss.cross(); boss.yell('NOT IN MY CLEAN TOILETS!'); await g.wait(1.1); await g.say('Frau Krüger: OUT! ALL THREE OF YOU! OUT!', 'Alex: Third round! The bar Anno Tobak, down the road on the other side of the church!');
  } finally { lead(rafa); w.bounds = town; g.friendsFollow = true; buzz(); }
  for (const o of [room, tie, ...dirt, ...flies]) o.visible = false;
}

/** Tiled room with three stalls at the back, basins on the left and the shelf with cleaning agents on the right; z runs towards the entrance */
function buildRoom(g: Game): THREE.Group {
  const w = g.world, room = new THREE.Group(), H = 8; room.position.set(ROOM.x, 0, ROOM.z); room.visible = false; w.group.add(room);
  const part = (shadow: boolean, build: (s: Shapes) => void) => { const s = new Shapes(0.06); build(s); const m = s.mesh(); m.castShadow = shadow; room.add(m); };
  const solid = (x: number, z: number, hx: number, hz: number, h: number, y = 0) => w.solid(ROOM.x + x, ROOM.z + z, y, h, 0, hx, hz), sign = (t: string, sw: number, sh: number, bg: string, fg: string, x: number, y: number, z: number, ry = 0) => { const m = label(tr(t), sw, sh, bg, fg); m.position.set(x, y, z); m.rotation.y = ry; room.add(m); };
  // Floor and walls cast no shadow, so that the room stays bright
  part(false, s => {
    s.ink = false; for (let i = 0; i < 18; i++) for (let j = 0; j < 13; j++) s.box(1, 0.04, 1, (i + j) % 2 ? '#e9f2f4' : '#a9cfd2', i - 8.5, 0, j - 6);
    for (const [x, z, a, b] of [[0, -HALF.z - 0.2, 18.8, 0.4], [0, HALF.z + 0.2, 18.8, 0.4], [-HALF.x - 0.2, 0, 0.4, 13.4], [HALF.x + 0.2, 0, 0.4, 13.4]]) { s.box(a, 2.6, b, '#b4dcde', x, 1.3, z).box(a, H - 2.6, b, '#ffe3b0', x, 2.6 + (H - 2.6) / 2, z).box(a + 0.08, 0.22, b + 0.08, '#38808c', x, 0.11, z).box(a + 0.06, 0.2, b + 0.06, '#38808c', x, 2.62, z).box(a + 0.1, 0.25, b + 0.1, '#ffffff', x, H, z); solid(x, z, a / 2, b / 2, 40, -1); }
    for (let x = -8.5; x < 9; x++) for (const y of [0.7, 1.3, 1.9]) s.box(0.94, 0.54, 0.05, (x + y * 5) % 2 > 0.9 ? '#d6efef' : '#9fd0d3', x, y, -HALF.z + 0.01);
  });
  part(true, s => {
    // Stalls
    for (const x of [-7.5, -2.5, 2.5, 7.5]) { s.box(0.16, 2.2, 3.6, '#5fb0b8', x, 1.15, -4.7); solid(x, -4.7, 0.08, 1.8, 2.2); }
    for (const c of STALLS) for (const d of [-1, 1]) { s.box(0.9, 2.2, 0.16, '#5fb0b8', c + d * 2.05, 1.15, -2.9).box(0.16, 2.3, 0.22, '#38808c', c + d * 1.6, 1.15, -2.9); solid(c + d * 2.05, -2.9, 0.45, 0.08, 2.2); }
    for (const c of STALLS) {
      s.cyl(0.46, 0.3, 0.7, '#ffffff', c, 0.36, BACK, 0, 0, 0, 20).add(new THREE.TorusGeometry(0.4, 0.09, 8, 22).rotateX(Math.PI / 2), '#ffffff', c, 0.74, BACK).cyl(0.36, 0.36, 0.04, '#58c4ff', c, 0.72, BACK, 0, 0, 0, 20);
      s.cyl(0.44, 0.44, 0.08, '#f3f6fa', c, 1.16, BACK - 0.48, Math.PI / 2 - 0.15, 0, 0, 20).box(1.05, 0.72, 0.4, '#ffffff', c, 1.3, BACK - 0.78).box(1.15, 0.1, 0.48, '#f3f6fa', c, 1.7, BACK - 0.78).cyl(0.12, 0.12, 0.06, '#8d93ab', c, 1.78, BACK - 0.78);
      s.cyl(0.17, 0.17, 0.3, '#ffffff', c + 1.5, 1.3, -6.2, 0, 0, Math.PI / 2).box(0.5, 0.06, 0.1, '#8d93ab', c + 1.5, 1.5, -6.3); w.solid(ROOM.x + c, ROOM.z + BACK, 0, 1, 0.55);
    }
    // Basins with mirrors
    for (const z of [-0.6, 1.4, 3.4]) { s.box(0.9, 0.22, 1.2, '#ffffff', -8.5, 1, z).cyl(0.36, 0.3, 0.1, '#8fd0ee', -8.45, 1.1, z).cyl(0.13, 0.17, 0.9, '#ffffff', -8.6, 0.45, z).box(0.3, 0.08, 0.08, '#8d93ab', -8.75, 1.45, z).box(0.08, 0.34, 0.08, '#8d93ab', -8.88, 1.28, z).box(0.08, 1.35, 1.2, '#22142e', -8.95, 2.35, z).box(0.1, 1.2, 1.05, '#bfe9f7', -8.93, 2.35, z); solid(-8.5, z, 0.5, 0.6, 1.1); }
    // Shelf with bottles
    s.box(0.8, 0.12, 6, '#b9713a', 8.55, 1.1, 1).box(0.8, 0.12, 6, '#8a5a34', 8.55, 0.3, 1); for (const z of [-2, 4]) s.box(0.8, 1.2, 0.12, '#8a5a34', 8.55, 0.6, z); solid(8.55, 1, 0.45, 3, 1.2);
    for (const b of BOTTLES) s.cyl(0.24, 0.26, 0.62, b.c, 8.5, 1.48, b.z).cyl(0.09, 0.2, 0.2, b.c, 8.5, 1.88, b.z).cyl(0.1, 0.1, 0.14, '#ffffff', 8.5, 2.04, b.z); for (let i = 0; i < 6; i++) s.cyl(0.2, 0.2, 0.32, '#ffffff', 8.5, 0.54, -1.3 + i * 0.9);
    // Entrance, bucket with mop, warning sign and plant
    s.box(2.6, 3.4, 0.2, '#ffffff', 0, 1.7, 6.45).box(2.1, 3, 0.26, '#6b3f22', 0, 1.5, 6.42).ball(0.1, '#ffc22e', 0.75, 1.5, 6.24);
    s.cyl(0.38, 0.3, 0.6, '#e2452f', -5.4, 0.32, 5.4).cyl(0.05, 0.05, 2, '#b9713a', -5.2, 1.3, 5.5, 0.15, 0, -0.12).lump(0.26, '#ffffff', -5.35, 0.7, 5.4); for (const k of [-1, 1]) s.box(0.7, 1.1, 0.06, '#ffd23e', 4.6, 0.55, 5.2 + k * 0.2, k * 0.35);
    s.cyl(0.4, 0.3, 0.6, '#a5523c', 7.9, 0.3, 5.5).lump(0.55, '#4f9f4a', 7.9, 1.1, 5.5).lump(0.42, '#6fc25e', 7.7, 1.6, 5.4);
    s.ink = false; for (const x of STALLS) s.cyl(0.03, 0.03, 3, '#22142e', x, 6.6, 0).ball(0.42, '#fff6cf', x, 4.8, 0);
  });
  STALLS.forEach((c, i) => sign(String(i + 1), 0.66, 0.66, '#ffffff', '#22142e', c - 2.05, 1.6, -2.76));
  sign('PLEASE LEAVE THIS PLACE AS CLEAN\nAS YOU WOULD LIKE TO FIND IT', 6.4, 1.6, '#22142e', '#ffc22e', 0, 4, -HALF.z + 0.05); sign('NO RUNNING! NO SINGING! NO PLUMS!', 5, 0.7, '#ffe14a', '#c8492f', -HALF.x + 0.05, 3.7, 1.4, Math.PI / 2); sign('CLEANING AGENTS', 3.4, 0.7, '#ffffff', '#38808c', HALF.x - 0.05, 3.1, 1, -Math.PI / 2);
  for (const b of BOTTLES) sign(b.n.toUpperCase(), 1.5, 0.36, '#ffffff', '#22142e', 8.12, 0.82, b.z, -Math.PI / 2);
  return room;
}

const DIRT = ['#7f8f4a', '#8a6a3a', '#6b7a3a'];
/** Splashes round a toilet that stands at 0, 0 */
function grime(s: Shapes) {
  s.cyl(0.37, 0.37, 0.05, '#7f8f4a', 0, 0.73, 0, 0, 0, 0, 18); [[0.42, 0.5, 0.2], [-0.4, 0.42, 0.24], [0.1, 0.36, 0.42], [-0.18, 0.62, 0.44], [0.3, 0.78, 0.3], [-0.38, 0.78, 0.1], [0.36, 1.25, -0.52], [-0.3, 1.45, -0.52]].forEach(([x, y, z], i) => s.lump(0.1 + (i % 3) * 0.035, DIRT[i % 3], x, y, z, 1.1, 1, 0.7));
  [[0.8, 0.5], [-0.65, 0.75], [0.2, 0.95], [1.1, 0.1]].forEach(([x, z], i) => s.lump(0.2 + (i % 2) * 0.08, DIRT[i % 3], x, 0.03, z, 1.4, 0.18, 1.1));
}
/** Blocked: water up to the rim and paper everywhere */
function clog(s: Shapes) {
  s.cyl(0.4, 0.4, 0.1, '#8a7a4a', 0, 0.78, 0, 0, 0, 0, 18); [[0.12, 0.84, 0.1], [-0.15, 0.85, -0.05], [0.02, 0.88, -0.14], [0.45, 0.6, 0.2]].forEach(([x, y, z]) => s.lump(0.14, '#ffffff', x, y, z, 1.2, 0.6, 1));
  s.cyl(0.95, 1, 0.03, '#a59a62', 0.25, 0.03, 0.55, 0, 0, 0, 18); [[0.85, 0.7], [-0.5, 0.95], [0.4, 1.15]].forEach(([x, z], i) => s.lump(0.16, '#ffffff', x, 0.1, z, 1.3, 0.6, 1).cyl(0.13, 0.13, 0.2, '#ffffff', x + 0.4, 0.14, z - 0.2 * i, Math.PI / 2, i, 0));
}
/** Thick pale crust */
function limescale(s: Shapes) {
  for (let i = 0; i < 16; i++) { const a = i * 0.72, y = 0.2 + (i % 4) * 0.17; s.lump(0.1 + (i % 3) * 0.03, i % 2 ? '#d8cfae' : '#c4b88c', Math.sin(a) * (0.32 + y * 0.18), y, Math.cos(a) * (0.32 + y * 0.18)); }
  s.cyl(0.37, 0.37, 0.05, '#c9c08e', 0, 0.73, 0, 0, 0, 0, 18); for (const [x, y] of [[-0.35, 1.2], [0.1, 1.5], [0.4, 1.3], [-0.1, 1.15]]) s.lump(0.13, '#d8cfae', x, y, -0.55, 1.2, 1, 0.5);
}
const held = (build: (s: Shapes) => void) => { const o = new THREE.Group(), s = new Shapes(0.04); build(s); o.add(s.mesh()); return o; };
const brush = () => held(s => s.cyl(0.04, 0.04, 0.95, '#ffffff', 0, 0.05, 0.12, 0.6).lump(0.16, '#8fd0ee', 0, -0.36, -0.14 + 0.52, 1, 1.2, 1));
const plunger = () => held(s => s.cyl(0.045, 0.045, 1, '#b9713a', 0, 0.12, 0.46).cyl(0.1, 0.27, 0.24, '#c8492f', 0, -0.42, 0.46, 0, 0, 0, 16));
const bottle = (c: string) => held(s => s.cyl(0.2, 0.22, 0.5, c, 0, 0.1, 0).cyl(0.08, 0.17, 0.18, c, 0, 0.42, 0).cyl(0.09, 0.09, 0.12, '#ffffff', 0, 0.55, 0));
