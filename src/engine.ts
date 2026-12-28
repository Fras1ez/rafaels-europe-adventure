import * as THREE from 'three';
import { blip, play, type Sound } from './audio';
import type { HeroId } from './faces';
import type { Input } from './input';
import { tr, txt } from './lang';
import { HEROES, Person, portrait, type Look, type Outfit } from './people';
import { rnd, type Mood, type World } from './world';
import { Shapes } from './shapes';

const QUIT = Symbol('quit'), AGAIN = Symbol('again'), $ = (id: string) => document.getElementById(id)!;
const RUN = 7.4, JUMP = 8.6, GRAVITY = 23;
export interface Spot { x: number; z: number; y?: number; label: string; r?: number; /** seconds to keep pressing */ hold?: number; follow?: THREE.Object3D; hidden?: boolean; name?: string }
interface Live extends Spot { pos: THREE.Vector3; mark: THREE.Object3D; used: boolean; progress: number }
export interface Level { id: string; title: string; place: string; world: 1 | 2; outfit: Outfit; tune: 'harz' | 'wien'; intro: string; build(): World; run(g: Game): Promise<void> }
/** A question or task that can be stopped and started again on its own */
export interface Attempt { title: string; how: string; /** The player may walk away and come back */ canLeave: boolean }
export interface Result { mistakes: number; arepas: number; total: number; seconds: number }

/** Runs one level: movement, friends, conversations, tasks and effects. Levels are written as a story with await. */
export class Game {
  hero = new Person(HEROES.rafa); alex = new Person(HEROES.alex); joshua = new Person(HEROES.joshua);
  world!: World; t = 0; yaw = Math.PI; pitch = -0.2; mistakes = 0; arepas = 0; seconds = 0; running = false;
  /** > 0: player stands still (conversation, puzzle, film) */ frozen = 0; speedFactor = 1; drive: ((dt: number, x: number, y: number) => void) | null = null;
  /** Replaces the follow camera, e.g. for the sledge or a group photo */ film: ((cam: THREE.PerspectiveCamera, dt: number) => void) | null = null;
  tool: { label: string; use: () => void; ready: () => boolean } | null = null;
  /** The question or task that is running, and what its Stop button does */ now: Attempt | null = null; onStop = () => {}; private leaving = false; private older = new Set<unknown>();
  friendsFollow = true; safe = new THREE.Vector3();
  private vy = 0; private ground = true; private coyote = 0; private stepT = 0; private idleLook = 9; private camDist = 6; private talkers: Person[] = []; private still = 0;
  private waits = new Set<{ check: (dt: number) => boolean; ok: () => void; no: (e: unknown) => void }>(); private spots = new Set<Live>(); private each_ = new Set<(dt: number) => void>();
  private items: { o: THREE.Object3D; pos: THREE.Vector3 }[] = []; private bits: { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number; g: number }[] = []; private bitMesh: THREE.InstancedMesh;
  private sun = new THREE.DirectionalLight(); private hemi = new THREE.HemisphereLight(); private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>; private far = new THREE.Group(); private flakes: THREE.Points; private lastFlash = 0;

  constructor(public scene: THREE.Scene, public camera: THREE.PerspectiveCamera, public input: Input) {
    this.bitMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), 220); this.bitMesh.frustumCulled = false; this.bitMesh.count = 0; this.bitMesh.setColorAt(0, new THREE.Color('#fff')); scene.add(this.bitMesh);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(230, 20, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b;varying float h;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.02,.45,h)),1.);\n#include <colorspace_fragment>\n}' }));
    this.sky.frustumCulled = false; scene.add(this.sky, this.far, this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0012; this.sun.shadow.normalBias = 0.09; const c = this.sun.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 120;
    const n = 1100, a = new Float32Array(n * 3), r = rnd(5); for (let i = 0; i < n * 3; i++) a[i] = (r() - 0.5) * 44;
    this.flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)), new THREE.PointsMaterial({ color: '#ffffff', size: 0.17, transparent: true, opacity: 0.95, map: dotTexture(), depthWrite: false })); this.flakes.frustumCulled = false; this.flakes.visible = false; scene.add(this.flakes);
    for (const p of [this.hero, this.alex, this.joshua]) scene.add(p.root);
    $('talk').addEventListener('pointerdown', () => { this.input.tap = true; });
  }
  setMood(m: Mood) {
    this.sky.material.uniforms.a.value.set(m.top); this.sky.material.uniforms.b.value.set(m.bottom); this.scene.fog = new THREE.Fog(m.bottom, m.near ?? 60, m.far ?? 210);
    this.sun.color.set(m.sun); this.sun.intensity = m.power; this.sun.userData.from = new THREE.Vector3(...m.from).normalize().multiplyScalar(60); this.hemi.color.set('#e6f2ff'); this.hemi.groundColor.set(m.ground); this.hemi.intensity = m.ambient; this.flakes.visible = m.fall === 'snow';
    this.far.clear(); const s = new Shapes(0), r = rnd(3);
    if (m.hills !== null) for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + r() * 0.2, d = 150 + r() * 30, h = 26 + r() * 34; if (m.snowcaps) s.add(new THREE.ConeGeometry(30 + r() * 14, h, 6), m.hills ?? '#8d8fc4', Math.sin(a) * d, h / 2 - 8, Math.cos(a) * d).add(new THREE.ConeGeometry(10, h * 0.31, 6), '#ffffff', Math.sin(a) * d, h * 0.85 - 7.5, Math.cos(a) * d); else s.lump(34 + r() * 18, m.hills ?? '#7fa6b8', Math.sin(a) * d, -10, Math.cos(a) * d, 1.4, 0.62 + r() * 0.3, 1); }
    for (let i = 0; i < 16; i++) { const a = r() * 6.3, d = 90 + r() * 60, y = 48 + r() * 26, k = 3 + r() * 4; for (let j = 0; j < 4; j++) s.lump(k * (0.7 + r() * 0.5), '#ffffff', Math.sin(a) * d + (j - 1.5) * k * 1.1, y + (j % 2) * k * 0.3, Math.cos(a) * d, 1.2, 0.6, 1); }
    const mesh = s.mesh(); mesh.castShadow = mesh.receiveShadow = false; (mesh.material as THREE.Material) = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#ffffff', emissiveIntensity: 0.12 }); this.far.add(mesh);
  }

  // ---------- Life of a level ----------
  async load(level: Level) {
    this.stop(); await new Promise(r => setTimeout(r)); // let cancelled story lines tidy up first
    this.world = level.build(); const w = this.world.flush(); this.scene.add(w.group); this.setMood(w.mood);
    this.mistakes = this.arepas = this.seconds = 0; this.speedFactor = 1; this.friendsFollow = true; this.frozen = 0; this.pitch = -0.2; this.drive = this.film = null; this.tool = null; this.now = null;
    for (const p of [this.hero, this.alex, this.joshua]) { p.carry(null); p.dress(level.outfit); p.pose = 'idle'; p.root.visible = true; p.root.scale.setScalar(1); p.root.rotation.set(0, 0, 0); p.throwing = 0; }
    this.place(w.start.x, w.start.z, w.start.yaw);
    this.items = w.arepas.map(p => { const o = arepa(); o.position.copy(p); o.position.y = (p.y ? w.floor(p.x, p.y, p.z) : w.height(p.x, p.z)) + 0.75; w.group.add(o); return { o, pos: o.position }; });
    this.hud(); $('task').hidden = true;
  }
  async play(level: Level): Promise<Result> {
    this.running = true;
    try { await level.run(this); return { mistakes: this.mistakes, arepas: this.arepas, total: this.world.arepas.length, seconds: Math.round(this.seconds) }; } finally { this.running = false; }
  }
  stop() {
    for (const w of [...this.waits]) w.no(QUIT); this.waits.clear(); this.each_.clear(); for (const s of this.spots) s.mark.removeFromParent(); this.spots.clear(); this.bits.length = 0; this.talkers = [];
    if (this.world) { this.world.group.removeFromParent(); this.world.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mat = m.material as THREE.MeshBasicMaterial | undefined; if (mat && !Array.isArray(mat) && mat.map) { mat.map.dispose(); mat.dispose(); } }); }
    $('talk').hidden = $('panel').hidden = $('tip').hidden = $('task').hidden = $('timer').hidden = true; $('panel').replaceChildren(); document.body.classList.remove('busy', 'filming');
  }
  static quit = (e: unknown) => e === QUIT;
  place(x: number, z: number, yaw: number, y?: number) {
    const w = this.world, h = this.hero; h.pos.set(x, y ?? w.floor(x, 99, z), z); h.yaw = this.yaw = yaw; this.vy = 0; this.safe.copy(h.pos); this.idleLook = 9; let i = 0;
    for (const f of [this.alex, this.joshua]) { const d = i++ ? 1 : -1, fx = x - Math.sin(yaw) * 1.6 - Math.cos(yaw) * d * 1.5, fz = z - Math.cos(yaw) * 1.6 + Math.sin(yaw) * d * 1.5; f.pos.set(fx, w.floor(fx, h.pos.y + 1, fz), fz); f.yaw = yaw; f.target = null; }
    this.camera.position.set(x - Math.sin(yaw) * 6, h.pos.y + 3, z - Math.cos(yaw) * 6);
  }

  // ---------- Story tools ----------
  until(check: (dt: number) => boolean): Promise<void> { return new Promise((ok, no) => this.waits.add({ check, ok, no })); }
  wait(s: number) { return this.until(dt => (s -= dt) <= 0); }
  /** Runs a question or task that can be started again without losing the rest of the level; body must set up everything it changes, apart from what remember() covers */
  async attempt<T>(title: string, how: string, body: () => Promise<T>, canLeave = true): Promise<T> {
    const restore = this.remember(), older = new Set<unknown>(this.waits);
    try {
      for (;;) {
        this.now = { title, how, canLeave }; this.older = older;
        try { return await body(); } catch (e) { if (e !== AGAIN) throw e; }
        restore(); this.now = null; const p = this.hero.pos;
        if (this.leaving) { this.task(title, 'Stopped. Come back when you are ready'); await this.use({ x: p.x, z: p.z, y: p.y, label: 'Start again', r: 2.6 }); restore(); }
        await this.say(txt`Alex: Once more from the start! ${tr(how)}`);
      }
    } finally { this.now = null; }
  }
  /** Stops the running attempt; it starts again at once, or when the player comes back to it */
  again(leave: boolean) { if (!this.now) return; this.leaving = leave && this.now.canLeave; for (const w of [...this.waits]) if (!this.older.has(w)) { this.waits.delete(w); w.no(AGAIN); } }
  /** Notes how everything stands and returns a function that puts it back. Mistakes and arepas found stay. */
  private remember() {
    const w = this.world, cast = [this.hero, this.alex, this.joshua, ...w.people].map(p => ({ p, pos: p.pos.clone(), yaw: p.yaw, pose: p.pose })), things = new Map(w.group.children.map(o => [o, o.visible])), solids = w.solids.map(s => ({ s, was: { ...s } })), each = new Set(this.each_);
    const { frozen, speedFactor, drive, film, tool, friendsFollow, yaw, pitch } = this, cam = this.camera.position.clone(), held = [...this.hero.tray.children], text = $('tasktext').textContent!, sub = $('tasksub').textContent!;
    return () => {
      Object.assign(this, { frozen, speedFactor, drive, film, tool, friendsFollow, yaw, pitch }); this.camera.position.copy(cam); this.vy = 0; this.hero.carry(null); if (held.length) this.hero.tray.add(...held);
      for (const c of cast) { c.p.pos.copy(c.pos); c.p.yaw = c.yaw; c.p.pose = c.pose; c.p.speed = 0; } this.safe.copy(this.hero.pos);
      for (const o of [...w.group.children]) if (things.has(o)) o.visible = things.get(o)!; else o.removeFromParent();
      w.solids.length = solids.length; solids.forEach(({ s, was }, i) => { w.solids[i] = Object.assign(s, { off: undefined }, was); });
      for (const f of this.each_) if (!each.has(f)) this.each_.delete(f);
      this.timer(null); $('tip').hidden = true; this.task(text, sub); document.body.classList.toggle('busy', this.frozen > 0); this.input.reset();
    };
  }
  each(fn: (dt: number) => void) { this.each_.add(fn); return () => { this.each_.delete(fn); }; }
  private who(name: string): { look: Look; person?: Person } { const p = [this.hero, this.alex, this.joshua, ...this.world.people].find(q => q.name === name); if (!p) throw new Error(`Nobody called ${name}`); return { look: p.look, person: p }; }
  /** Conversation; every line starts with the speaker: "Alex: Hello!" */
  async say(...lines: string[]) {
    lines = lines.map(tr); this.frozen++; this.input.tap = false; const box = $('talk'), text = $('talktext'), cast = [...new Set(lines.map(l => l.slice(0, l.indexOf(':'))))].map(n => this.who(n).person!).filter(Boolean);
    const guest = cast.find(c => ![this.hero, this.alex, this.joshua].includes(c)); this.guest = guest && guest.pos.distanceTo(this.hero.pos) < 6 ? guest : null;
    // A friend who got stuck somewhere joins the group
    if (this.friendsFollow) for (const f of [this.alex, this.joshua]) if (f.pos.distanceTo(this.hero.pos) > 7) { f.pos.copy(this.hero.pos).add(new THREE.Vector3(-Math.sin(this.yaw) * 1.4, 0, -Math.cos(this.yaw) * 1.4)); f.pos.y = this.world.resolve(f.pos, 0.4, 2.1); }
    // Look for a side from which nothing stands between camera and speakers
    const G = this.guest, H = this.hero.pos, mid = new THREE.Vector3(H.x, H.y + 1.6, H.z); if (G) { mid.x = (H.x + G.pos.x) / 2; mid.z = (H.z + G.pos.z) / 2; }
    // Something between the camera and the guest?
    const hides = (y: number) => { const to = new THREE.Vector3(mid.x - Math.sin(y) * 4.4, mid.y + 0.2, mid.z - Math.cos(y) * 4.4), from = G!.pos.clone().setY(G!.pos.y + 1.7), far = to.distanceTo(from); return this.world.free(from.addScaledVector(to.clone().sub(from).normalize(), 0.7), to.clone().sub(from).normalize(), far - 0.7) < far - 1.1; };
    const dirTo = G ? Math.atan2(G.pos.x - H.x, G.pos.z - H.z) : this.yaw, rate = (y: number) => Math.abs(angle(y - this.yaw)) * 0.6 + Math.max(0, 5.2 - this.world.free(mid, new THREE.Vector3(-Math.sin(y), 0.06, -Math.cos(y)), 5.2)) * 1.6 + (G && hides(y) ? 2.5 : 0);
    this.yawTo = (G ? [-1.4, 1.4, -1.15, 1.15, -1.7, 1.7, -0.8, 0.8, -2.2, 2.2] : [0, -0.8, 0.8, -1.6, 1.6, 2.4, -2.4, Math.PI]).map(o => dirTo + o).sort((p, q) => rate(p) - rate(q))[0];
    this.talkers = [this.hero, this.alex, this.joshua, ...(this.guest ? [this.guest] : [])]; document.body.classList.add('busy');
    try {
      for (const l of lines) {
        const k = l.indexOf(':'), { look, person } = this.who(l.slice(0, k)), full = l.slice(k + 1).trim(); let n = 0, done = false, said = 0;
        $('talkname').textContent = tr(look.name); $('talkpic').style.backgroundImage = `url("${portrait(look)}")`; $('talkpic').style.backgroundColor = look.skin; text.textContent = ''; box.hidden = false; box.classList.remove('done');
        await this.until(dt => {
          if (person) person.talk = n < full.length ? 0.2 : 0;
          if (n < full.length) { n = Math.min(full.length, n + dt * 48); if (this.input.tap) { n = full.length; this.input.tap = false; } text.textContent = full.slice(0, Math.floor(n)); if (n - said > 3) { said = n; blip(look.pitch ?? 1); } if (n >= full.length) box.classList.add('done'); }
          else if (this.input.tap) { this.input.tap = false; done = true; play('tap'); }
          return done;
        });
      }
    } finally { this.frozen--; box.hidden = true; this.talkers = []; this.guest = null; this.yawTo = null; if (!this.frozen) document.body.classList.remove('busy'); this.input.reset(); }
  }
  private guest: Person | null = null; private yawTo: number | null = null;
  /** Short remark from a friend while the game goes on */
  tip(who: string, text: string, s = 4.5) { const { look, person } = this.who(who), box = $('tip'); box.hidden = false; box.replaceChildren(Object.assign(document.createElement('b'), { textContent: tr(look.name) }), ' ' + tr(text)); if (person) person.talk = 1; blip(look.pitch ?? 1); this.tipLeft = s; }
  private tipLeft = 0;
  task(text: string, sub = '') { text = tr(text); const b = $('task'), fresh = $('tasktext').textContent !== text; b.hidden = false; $('tasktext').textContent = text; $('tasksub').textContent = tr(sub); if (fresh) { b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); play('step'); } }
  timer(s: number | null, low = 10) { const b = $('timer'); b.hidden = s === null; if (s !== null) { b.textContent = `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`; b.classList.toggle('low', s < low); } }
  private add(s: Spot): Live { const pos = new THREE.Vector3(s.x, s.y ?? this.world.height(s.x, s.z), s.z), l: Live = { ...s, pos, mark: marker(), used: false, progress: 0 }; l.mark.visible = !s.hidden; this.world.group.add(l.mark); this.spots.add(l); return l; }
  private drop(l: Live) { this.spots.delete(l); l.mark.removeFromParent(); }
  /** Waits until one of the spots is used and returns its index; -1 if giveUp became true first */
  async useAny(list: Spot[], giveUp = () => false): Promise<number> { const live = list.map(s => this.add(s)); try { await this.until(() => live.some(l => l.used) || giveUp()); return live.findIndex(l => l.used); } finally { live.forEach(l => this.drop(l)); } }
  async use(s: Spot) { await this.useAny([s]); }
  /** All spots, in any order */
  async useAll(list: Spot[], done: (i: number) => void | Promise<void>, progress?: (n: number) => void) { const left = list.map((s, i) => ({ s, i })); progress?.(0); while (left.length) { const k = await this.useAny(left.map(l => l.s)), [hit] = left.splice(k, 1); await done(hit.i); progress?.(list.length - left.length); } }
  /** Waits until the player gets there */
  async go(x: number, z: number, r = 2.5) { const l = this.add({ x, z, label: '', r: -1 }); try { await this.until(() => Math.hypot(this.hero.pos.x - x, this.hero.pos.z - z) < r); play('good'); } finally { this.drop(l); } }
  /** Picks up things by walking into them; false if giveUp became true before all were found */
  async collect(things: { o: THREE.Object3D; mark?: boolean; y?: number }[], each: (n: number, i: number) => void, r = 1.3, giveUp = () => false): Promise<boolean> {
    const left = things.map((q, i) => ({ ...q, i, y0: q.o.position.y, l: q.mark === false ? null : this.add({ x: q.o.position.x, z: q.o.position.z, y: q.o.position.y - 0.6, label: '', r: -1 }) })); let n = 0;
    const off = this.each(() => { for (const q of left) { q.o.rotation.y += 0.03; q.o.position.y = q.y0 + Math.sin(this.t * 3 + q.i) * 0.1; } });
    try { await this.until(() => { for (let i = left.length - 1; i >= 0; i--) { const q = left[i], p = q.o.position, h = this.hero.pos; if (Math.hypot(p.x - h.x, p.z - h.z) < r && Math.abs(p.y - h.y - 0.8) < 1.9) { left.splice(i, 1); if (q.l) this.drop(q.l); q.o.visible = false; play('pick'); this.burst(p, '#ffc22e', 8); each(++n, q.i); } } return !left.length || giveUp(); }); return !left.length; }
    finally { off(); left.forEach(q => { q.o.position.y = q.y0; if (q.l) this.drop(q.l); }); }
  }
  /** Opens a sheet over the game; build fills it and calls done with the result */
  async panel<T>(build: (el: HTMLElement, done: (v: T) => void) => void): Promise<T> {
    const el = $('panel'); let out: { v: T } | null = null; this.frozen++; document.body.classList.add('busy'); el.replaceChildren(); el.hidden = false; el.className = ''; this.input.reset();
    const stop = document.createElement('button'); stop.className = 'leave'; stop.textContent = tr('Stop'); stop.onclick = () => this.onStop(); const keep = () => { if (this.now && stop.parentNode !== el) el.append(stop); };
    try { build(el, v => { out ??= { v }; }); keep(); await this.until(() => { keep(); return !!out; }); return out!.v; } finally { this.frozen--; el.hidden = true; el.replaceChildren(); el.className = ''; if (!this.frozen) document.body.classList.remove('busy'); this.input.reset(); }
  }
  async fade(mid: () => void | Promise<void>) { const f = $('fade'); f.classList.add('on'); this.frozen++; try { await this.wait(0.45); await mid(); await this.wait(0.2); } finally { this.frozen--; f.classList.remove('on'); } }
  /** Headline across the picture */
  shout(text: string, s = 1.6) { const b = $('banner'); b.textContent = tr(text); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); this.bannerLeft = s; }
  private bannerLeft = 0;
  oops(sound: Sound = 'bad') { this.mistakes++; play(sound); }
  burst(at: THREE.Vector3, color: string, n = 12, o: { up?: number; spread?: number; size?: number; life?: number; g?: number } = {}) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) { if (this.bits.length >= 220) this.bits.shift(); const s = o.spread ?? 3, life = (o.life ?? 0.7) * (0.6 + Math.random() * 0.6); const b = { p: at.clone(), v: new THREE.Vector3((Math.random() - 0.5) * s * 2, (o.up ?? 3.5) * (0.5 + Math.random()), (Math.random() - 0.5) * s * 2), life, max: life, size: (o.size ?? 0.13) * (0.6 + Math.random() * 0.8), g: o.g ?? 11, c }; this.bits.push(b); }
  }
  confetti(at = this.hero.pos) { for (const c of ['#ffc22e', '#e2452f', '#3d7bea', '#38d6c4', '#ff7ab8']) this.burst(new THREE.Vector3(at.x + (Math.random() - 0.5) * 5, at.y + 3.2, at.z + (Math.random() - 0.5) * 5), c, 9, { up: 5, spread: 3.5, life: 1.5, g: 7, size: 0.12 }); }
  /** All three jump for joy */
  async cheer(s = 2.2) { const all = [this.hero, this.alex, this.joshua]; this.frozen++; all.forEach(p => p.pose = 'cheer'); play('win'); let k = 0; const off = this.each(dt => { if ((k -= dt) < 0) { k = 0.45; this.confetti(); } }); this.talkers = all; try { await this.wait(s); } finally { off(); all.forEach(p => p.pose = 'idle'); this.frozen--; this.talkers = []; } }
  flash() { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); play('shutter'); this.lastFlash = this.t; }
  hud() { $('arepas').textContent = `${this.arepas}/${this.world.arepas.length}`; }

  // ---------- Frame ----------
  step(dt: number) {
    this.t += dt; if (this.running && !this.frozen) this.seconds += dt; const w = this.world, h = this.hero;
    this.playerMove(dt); this.friendsMove(dt); for (const f of w.ticks) f(dt, this.t); for (const f of [...this.each_]) f(dt);
    for (const p of [h, this.alex, this.joshua, ...w.people]) p.animate(dt, this.t);
    for (let i = this.items.length - 1; i >= 0; i--) { const { o, pos } = this.items[i]; o.rotation.y = this.t * 2 + i; if (Math.hypot(pos.x - h.pos.x, pos.z - h.pos.z) < 1.25 && Math.abs(pos.y - h.pos.y - 0.8) < 1.8 && this.running) { this.items.splice(i, 1); o.removeFromParent(); this.arepas++; play('arepa'); this.burst(pos, '#ffe28a', 12); this.hud(); if (this.arepas === w.arepas.length) this.tip('Joshua', 'You found every arepa! Lunch is on you.'); } }
    this.spotsStep(dt);
    for (const q of [...this.waits]) if (q.check(dt)) { this.waits.delete(q); q.ok(); }
    this.bitsStep(dt); this.moveCamera(dt); this.pointer();
    if (this.tipLeft > 0 && (this.tipLeft -= dt) <= 0) $('tip').hidden = true;
    if (this.bannerLeft > 0 && (this.bannerLeft -= dt) <= 0) $('banner').textContent = '';
    this.input.jump = false; if (!this.frozen) this.input.tap = false;
    const cam = this.camera.position; this.sky.position.copy(cam); this.far.position.set(cam.x, 0, cam.z);
    if (this.flakes.visible) { const a = this.flakes.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (2.2 + (i % 7) * 0.25); if (y < -22) y += 44; a.setY(i, y); } a.needsUpdate = true; this.flakes.position.set(Math.round(cam.x / 4) * 4 + Math.sin(this.t * 0.5), Math.round(cam.y / 4) * 4, Math.round(cam.z / 4) * 4); }
    this.sun.target.position.copy(h.pos); this.sun.position.copy(h.pos).add(this.sun.userData.from as THREE.Vector3); 
  }
  private playerMove(dt: number) {
    const h = this.hero, w = this.world, inp = this.input;
    if (this.frozen) { h.speed = 0; inp.lookX = inp.lookY = 0; if (!this.drive) { h.pos.y = Math.max(w.floor(h.pos.x, h.pos.y, h.pos.z), h.pos.y - dt * 9); h.air = false; } this.turnTalkers(dt); return; }
    const [x, y] = inp.axes();
    if (this.drive) { this.drive(dt, x, y); return; }
    if (inp.lookX || inp.lookY) { this.yaw -= inp.lookX; this.pitch = Math.max(-0.95, Math.min(0.42, this.pitch - inp.lookY)); inp.lookX = inp.lookY = 0; this.idleLook = 0; } else this.idleLook += dt;
    const l = Math.hypot(x, y);
    // The camera swings round by itself while walking sideways, so one thumb is enough
    if (l > 0.2 && this.idleLook > 0.5) { this.yaw -= x * 1.5 * dt; this.pitch += (-0.2 - this.pitch) * dt * 0.8; }
    const v = RUN * this.speedFactor, fx = Math.sin(this.yaw) * y - Math.cos(this.yaw) * x, fz = Math.cos(this.yaw) * y + Math.sin(this.yaw) * x, px = h.pos.x, pz = h.pos.z, py = h.pos.y;
    h.pos.x += fx * v * dt; h.pos.z += fz * v * dt; h.speed = l * v; if (l > 0.05) h.yaw = turn(h.yaw, Math.atan2(fx, fz), dt * 13);
    // Too steep to walk up
    const rise = w.height(h.pos.x, h.pos.z) - w.height(px, pz), run = Math.hypot(h.pos.x - px, h.pos.z - pz); if (this.ground && run > 0.001 && rise > run * 1.7 && h.pos.y - w.height(px, pz) < 0.3) { h.pos.x = px; h.pos.z = pz; }
    this.vy -= GRAVITY * dt; h.pos.y += this.vy * dt; const floor = w.resolve(h.pos, 0.42, 2.1);
    this.coyote = this.ground ? 0.12 : this.coyote - dt;
    if (h.pos.y <= floor + 0.02 || (this.ground && this.vy <= 0 && h.pos.y - floor < 0.5)) { if (!this.ground && this.vy < -7) { play(w.surface(h.pos.x, h.pos.z, h.pos.y), 0, 0, 1.3); this.burst(h.pos, '#e8dcc8', 5, { up: 1.2, spread: 1.6, life: 0.4 }); } h.pos.y = floor; this.vy = 0; this.ground = true; } else this.ground = false;
    if (inp.jump && this.coyote > 0 && h.pose !== 'carry') { this.vy = JUMP; this.ground = false; this.coyote = 0; play('jump'); }
    h.air = !this.ground && h.pos.y - floor > 0.25;
    if (this.ground && h.speed > 1) { this.stepT -= dt * h.speed; if (this.stepT < 0) { this.stepT = 2.7; play(w.surface(h.pos.x, h.pos.z, h.pos.y), 0, 0, 0.7); } }
    if (h.pos.y < w.water) { play('splash'); this.burst(h.pos, '#8fe3ff', 26, { up: 6, spread: 3 }); this.place(this.safe.x, this.safe.z, this.yaw, this.safe.y); this.flashWet(); }
    else if (this.ground && py > w.water + 0.5 && (this.still += dt) > 0.6) { this.still = 0; if (w.height(h.pos.x, h.pos.z) > w.water + 0.7) this.safe.copy(h.pos); }
  }
  private flashWet() { this.tip(['Alex', 'Joshua'][Math.floor(Math.random() * 2)], ['Refreshing? That water is about eight degrees.', 'Swimming is next semester, Rafa.', 'Did you pack a second pair of socks?'][Math.floor(Math.random() * 3)]); }
  /** In a conversation everyone turns half to each other and half to the camera */
  private turnTalkers(dt: number) { const c = this.camera.position; for (const p of this.talkers) { if (p.speed > 0.1) continue; const tc = Math.atan2(c.x - p.pos.x, c.z - p.pos.z); let mx = 0, mz = 0, n = 0; for (const q of this.talkers) if (q !== p) { mx += q.pos.x; mz += q.pos.z; n++; } const to = n && p.pose !== 'cheer' ? Math.atan2(mx / n - p.pos.x, mz / n - p.pos.z) : tc, d = Math.atan2(Math.sin(to - tc), Math.cos(to - tc)); p.yaw = turn(p.yaw, tc + Math.max(-0.75, Math.min(0.75, d * 0.5)), dt * 7); } }
  private friendsMove(dt: number) {
    const h = this.hero, w = this.world; [this.alex, this.joshua].forEach((f, i) => {
      const d = i ? 1 : -1; let tx: number, tz: number, near = 0.9;
      if (f.target) { tx = f.target.x; tz = f.target.z; near = 0.35; }
      else if (!this.friendsFollow) { f.speed = 0; return; }
      else if (this.guest) { const a = Math.atan2(this.guest.pos.x - h.pos.x, this.guest.pos.z - h.pos.z), back = i ? -1 : 1.5, away = i ? 1.3 : 0, side = Math.sign(angle((this.yawTo ?? this.yaw) - a)) || 1; tx = h.pos.x - Math.sin(a) * back + Math.cos(a) * side * away; tz = h.pos.z - Math.cos(a) * back - Math.sin(a) * side * away; near = 0.3; }
      else if (this.talkers.length) { const c = this.camera.position, a = Math.atan2(h.pos.x - c.x, h.pos.z - c.z); tx = h.pos.x - Math.cos(a) * d * 1.5 - Math.sin(a) * 0.1; tz = h.pos.z + Math.sin(a) * d * 1.5 - Math.cos(a) * 0.1; near = 0.4; }
      else { tx = h.pos.x - Math.sin(h.yaw) * 0.8 - Math.cos(h.yaw) * d * 2.1; tz = h.pos.z - Math.cos(h.yaw) * 0.8 + Math.sin(h.yaw) * d * 2.1; near = f.speed ? 0.7 : 1.7; }
      const dx = tx - f.pos.x, dz = tz - f.pos.z, dist = Math.hypot(dx, dz);
      if (!f.target && (dist > 15 || Math.abs(f.pos.y - h.pos.y) > 5)) { const bx = h.pos.x - Math.sin(this.yaw) * 5, bz = h.pos.z - Math.cos(this.yaw) * 5; f.pos.set(bx, 0, bz); f.pos.y = h.pos.y; f.pos.y = w.floor(bx, h.pos.y + 0.5, bz); if (f.pos.y < w.water + 0.4) f.pos.copy(h.pos); return; }
      if (dist > near) { const v = Math.min(dist > 4 ? RUN * 1.25 : Math.max(2.6, h.speed || 4.5), dist / dt); f.pos.x += (dx / dist) * v * dt; f.pos.z += (dz / dist) * v * dt; f.speed = v; f.yaw = turn(f.yaw, Math.atan2(dx, dz), dt * 9); } else { f.speed = 0; if (!this.talkers.length && !f.target) f.yaw = turn(f.yaw, Math.atan2(h.pos.x - f.pos.x, h.pos.z - f.pos.z), dt * 3); }
      const o = i ? this.alex : h; for (const q of [o, h]) { const ax = f.pos.x - q.pos.x, az = f.pos.z - q.pos.z, a = Math.hypot(ax, az); if (a < 0.95 && a > 0.001) { f.pos.x += (ax / a) * (0.95 - a); f.pos.z += (az / a) * (0.95 - a); } }
      const floor = w.resolve(f.pos, 0.4, 2.1); f.pos.y = f.pos.y > floor + 0.05 ? Math.max(floor, f.pos.y - dt * 9) : floor; f.air = f.pos.y > floor + 0.6;
    });
  }
  private spotsStep(dt: number) {
    const h = this.hero.pos, btn = $('act'); let best: Live | null = null, bd = 1e9;
    for (const s of this.spots) { if (s.follow) s.follow.getWorldPosition(s.pos); s.mark.position.set(s.pos.x, s.pos.y + 2.9 + Math.sin(this.t * 3.4) * 0.16, s.pos.z); s.mark.rotation.y = this.t * 2; const d = Math.hypot(s.pos.x - h.x, s.pos.z - h.z); if (d < (s.r ?? 2.4) && d < bd && Math.abs(s.pos.y - h.y) < 2.6) { bd = d; best = s; } }
    if (this.frozen || !this.running) { btn.hidden = true; return; }
    for (const s of this.spots) if (s !== best) s.progress = Math.max(0, s.progress - dt);
    if (best) {
      btn.hidden = false; $('actlabel').textContent = tr(best.label); let done = false;
      if (best.hold) { if (this.input.act) { best.progress += dt; this.hero.pose = 'work'; this.hero.yaw = turn(this.hero.yaw, Math.atan2(best.pos.x - h.x, best.pos.z - h.z), dt * 9); } else { best.progress = Math.max(0, best.progress - dt); if (this.hero.pose === 'work') this.hero.pose = 'idle'; } done = best.progress >= best.hold; btn.style.setProperty('--p', String(best.progress / best.hold)); }
      else { btn.style.setProperty('--p', '0'); done = this.input.tap; }
      if (done) { best.used = true; this.input.tap = this.input.act = false; if (this.hero.pose === 'work') this.hero.pose = 'idle'; play('tap'); btn.style.setProperty('--p', '0'); }
    } else {
      if (this.hero.pose === 'work') this.hero.pose = 'idle'; btn.style.setProperty('--p', '0'); btn.hidden = !this.tool;
      if (this.tool) { $('actlabel').textContent = tr(this.tool.label); btn.classList.toggle('wait', !this.tool.ready()); if (this.input.tap && this.tool.ready()) this.tool.use(); }
    }
    if (best) btn.classList.remove('wait');
  }
  private bitsStep(dt: number) {
    const m = this.bitMesh, mat = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let n = 0;
    for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i]; if ((b.life -= dt) <= 0) this.bits.splice(i, 1); else { b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); } }
    for (const b of this.bits) { mat.compose(b.p, q, s.setScalar(b.size * Math.min(1, (b.life / b.max) * 1.6))); m.setMatrixAt(n, mat); m.setColorAt(n++, (b as unknown as { c: THREE.Color }).c); }
    m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  private look = new THREE.Vector3(); private pivot = new THREE.Vector3(); private dir = new THREE.Vector3();
  private moveCamera(dt: number) {
    const cam = this.camera, h = this.hero, w = this.world;
    if (this.film) { this.film(cam, dt); cam.updateMatrixWorld(); return; }
    let want = 6.4, up = 2.3, pitch = this.pitch; if (this.yawTo !== null) this.yaw = turn(this.yaw, this.yawTo, dt * 5);
    if (this.talkers.length) { want = 5; up = 1.35; pitch = -0.06; }
    else if (this.frozen) { want = 5; }
    this.dir.set(Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.yaw) * Math.cos(pitch));
    this.pivot.set(h.pos.x, h.pos.y + up, h.pos.z);
    if (this.talkers.length > 1) { let mx = 0, mz = 0; for (const p of this.talkers) { mx += p.pos.x; mz += p.pos.z; } const k = this.talkers.length; const dx = mx / k - h.pos.x, dz = mz / k - h.pos.z; if (Math.hypot(dx, dz) < 3 && !this.world.blocked(h.pos.x + dx, h.pos.y + 1.8, h.pos.z + dz)) { this.pivot.x += dx * 0.8; this.pivot.z += dz * 0.8; } }
    const back = this.look.copy(this.dir).negate(), free = Math.max(1.2, w.free(this.pivot, back, want, 0.2) - 0.2); this.camDist = free < this.camDist ? free : Math.min(free, this.camDist + dt * 7);
    const to = this.pivot.clone().addScaledVector(back, this.camDist); to.y = Math.max(to.y, w.height(to.x, to.z) + 0.4);
    // Follow quickly but softly
    const k = this.talkers.length || this.frozen ? 1 - Math.exp(-dt * 5) : 1 - Math.exp(-dt * 22); cam.position.lerp(to, k); cam.lookAt(cam.position.x + this.dir.x, cam.position.y + this.dir.y - (this.talkers.length ? 0.16 : 0), cam.position.z + this.dir.z); cam.updateMatrixWorld();
    h.root.visible = this.camDist > 1.6 || this.talkers.length > 0;
  }
  private pointer() {
    const el = $('pointer'), h = this.hero.pos; let best: Live | null = null, bd = 1e9; if (this.running && !this.frozen) for (const s of this.spots) if (!s.hidden) { const d = s.pos.distanceTo(h); if (d < bd) { bd = d; best = s; } }
    if (!best || bd < 6) { el.hidden = true; return; }
    const v = this.look.set(best.pos.x, best.pos.y + 3.6, best.pos.z).project(this.camera), W = this.input.w, H = this.input.h, behind = v.z > 1; let x = v.x * (behind ? -1 : 1), y = v.y * (behind ? -1 : 1); const off = behind || Math.abs(x) > 0.86 || Math.abs(y) > 0.7;
    if (off) { const m = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.62, 0.001); x /= m; y /= m; }
    el.hidden = false; el.style.transform = `translate(${((x + 1) / 2) * W}px,${((1 - y) / 2) * H}px)`; el.classList.toggle('off', off); el.style.setProperty('--a', `${Math.atan2(-y * H, x * W)}rad`); $('dist').textContent = `${Math.round(bd)} m`;
  }
  friend(id: HeroId) { return { rafa: this.hero, alex: this.alex, joshua: this.joshua }[id]; }
}

const angle = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));
export function turn(a: number, b: number, k: number) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k); }
let markGeo: THREE.Mesh | null = null;
function marker() { if (!markGeo) { const s = new Shapes(0.1); s.add(new THREE.ConeGeometry(0.34, 0.6, 4), '#ffc22e', 0, 0, 0, Math.PI).box(0.24, 0.42, 0.24, '#ffc22e', 0, 0.46, 0, 0, Math.PI / 4); markGeo = s.mesh(); markGeo.castShadow = false; } return markGeo.clone(); }
function arepa() { const s = new Shapes(0.06), g = new THREE.Group(); s.cyl(0.36, 0.32, 0.13, '#ffe2a0', 0, 0.14, 0, 0, 0, 0, 16).cyl(0.32, 0.36, 0.13, '#ffe2a0', 0, -0.14, 0, 0, 0, 0, 16).cyl(0.37, 0.37, 0.09, '#ffb01f', 0, 0.02, 0, 0, 0, 0, 12).cyl(0.39, 0.39, 0.06, '#5fbf4a', 0, -0.05, 0, 0, 0, 0, 9); s.ink = false; for (const [x, z] of [[0.1, 0.1], [-0.14, 0.05], [0.02, -0.15]]) s.cyl(0.07, 0.07, 0.03, '#c07a34', x, 0.2, z); const m = s.mesh(); m.rotation.x = 0.5; g.add(m); return g; }
function dotTexture() { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!; const r = g.createRadialGradient(16, 16, 2, 16, 16, 15); r.addColorStop(0, '#fff'); r.addColorStop(0.6, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }
