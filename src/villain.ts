import * as THREE from 'three';
import { play } from './audio';
import { turn, type Game } from './engine';
import { Person, type Look } from './people';

const JONAS: Look = { name: 'Jonas', skin: '#e6b59a', hair: '#33262a', style: 'swept', shirt: '#2f3240', legs: '#2f3240', accent: '#9aa3b8', outfit: 'suit', pitch: 0.6, face: { brow: '#33262a', sly: true } };
const SMOKE = ['#6a6478', '#aaa4b8', '#3a3546'];

/** Jonas, the villain, a mean man in a suit: comes and goes in a cloud of smoke, plays tricks and runs off with things. */
export class Villain {
  p = new Person(JONAS);
  constructor(private g: Game) { this.p.root.visible = false; g.world.people.push(this.p); g.world.group.add(this.p.root); }
  private puff() { for (const c of SMOKE) this.g.burst(this.p.pos.clone().setY(this.p.pos.y + 1.1), c, 14, { up: 2.6, spread: 2.2, size: 0.38, g: 0.5, life: 1.1 }); play('throw'); }
  /** Steps out of the smoke at a free place in front of the player, or exactly at (x, y, z) */
  async appear(at?: THREE.Vector3) {
    const { g, p } = this, w = g.world, h = g.hero.pos;
    if (at) p.pos.copy(at);
    else for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const a = g.yaw + o, q = new THREE.Vector3(h.x + Math.sin(a) * 2.7, h.y, h.z + Math.cos(a) * 2.7), want = q.clone(), y = w.resolve(q, 0.5, 2.1);
      if (q.distanceTo(want) < 0.05 && Math.abs(y - h.y) < 0.9 && !w.people.some(o => o !== p && o.root.visible && (o.pos.distanceTo(q) < 1.6 || Math.abs(Math.atan2(Math.sin(a - Math.atan2(o.pos.x - h.x, o.pos.z - h.z)), Math.cos(a - Math.atan2(o.pos.x - h.x, o.pos.z - h.z)))) < 0.6 && o.pos.distanceTo(g.hero.pos) < 6))) { p.pos.set(q.x, y, q.z); break; }
      p.pos.set(h.x + 0.1, h.y, h.z + 1.3);
    }
    p.yaw = Math.atan2(h.x - p.pos.x, h.z - p.pos.z); p.pose = 'idle'; p.speed = 0; p.root.visible = true; this.puff(); await g.wait(0.5);
  }
  vanish() { this.puff(); this.p.root.visible = false; }
  /** He runs round the points until the player catches him. He slips away a few times (dodges) and turns round when cut off, but slowly gets tired, so everyone manages it. */
  chase(task: string, sub: string, path: [number, number][], taunts: string[], slips: number) {
    return this.g.attempt(task, 'Run after Jonas until you touch him. When you get close he slips away in a puff of smoke, but only a few times, and he gets tired. Cut him off instead of running behind him.', () => this.hunt(task, sub, path, taunts, slips));
  }
  private async hunt(task: string, sub: string, path: [number, number][], taunts: string[], dodges: number) {
    const { g, p } = this, w = g.world; let i = 0, dir = 1, sprint = 0, tired = 0, taunt = 3, said = 0, caught = false; const n = path.length;
    // Next point in the direction that leads away from the player
    const away = () => { const far = (k: number) => { const [x, z] = path[(i + k + n) % n], ax = x - p.pos.x, az = z - p.pos.z, bx = g.hero.pos.x - p.pos.x, bz = g.hero.pos.z - p.pos.z; return -(ax * bx + az * bz) / ((Math.hypot(ax, az) || 1) * (Math.hypot(bx, bz) || 1)); }; if (far(-dir) > far(dir) + 0.3) dir = -dir; i = (i + dir + n) % n; };
    g.task(task, sub); g.shout('Catch him!'); g.yaw = Math.atan2(p.pos.x - g.hero.pos.x, p.pos.z - g.hero.pos.z);
    const run = g.each(dt => {
      if (g.frozen || caught) { p.speed = 0; return; }
      const d = Math.hypot(p.pos.x - g.hero.pos.x, p.pos.z - g.hero.pos.z); const near = Math.abs(p.pos.y - g.hero.pos.y) < 2; sprint -= dt;
      if (d < 2.1 && near && dodges > 0 && sprint < -0.5) { dodges--; sprint = 1; away(); for (const c of SMOKE) g.burst(p.pos.clone().setY(p.pos.y + 0.5), c, 6, { up: 2, spread: 2, size: 0.3, g: 0.5, life: 0.8 }); play('throw'); g.shout('Slipped away!', 0.9); }
      else if (d < 1.5 && near && !dodges && sprint < 0) { caught = true; return; }
      tired += dt; if ((taunt -= dt) < 0) { taunt = 7; g.tip('Jonas', taunts[said++ % taunts.length], 3.5); }
      // Far ahead: he stops and waves
      if (d > 11) { p.speed = 0; p.pose = 'wave'; p.yaw = turn(p.yaw, Math.atan2(g.hero.pos.x - p.pos.x, g.hero.pos.z - p.pos.z), dt * 8); return; }
      p.pose = 'idle'; const v = sprint > 0 ? 11.5 : Math.max(4, 8.8 - tired * 0.19), [x, z] = path[i], dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz); if (l < 0.8) { away(); return; }
      p.pos.x += (dx / l) * v * dt; p.pos.z += (dz / l) * v * dt; p.speed = v; p.yaw = turn(p.yaw, Math.atan2(dx, dz), dt * 9); p.pos.y = w.resolve(p.pos, 0.4, 2.1);
    });
    try { await g.useAny([{ x: p.pos.x, z: p.pos.z, follow: p.root, label: '', r: -1 }], () => caught); } finally { run(); }
    p.speed = 0; p.pose = 'idle'; play('good'); g.shout('Got him!'); await g.wait(0.6);
  }
}
