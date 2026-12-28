import '@fontsource/lilita-one/400.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/900.css';
import './style.css';
import * as THREE from 'three';
import { muted, play, playTune, setMuted, unlockAudio } from './audio';
import { Game, type Level, type Result } from './engine';
import { loadHeads, PHOTOS } from './faces';
import { Input, touch } from './input';
import { LANGS, tr, translatePage, txt } from './lang';
import { canteen } from './levels/canteen';
import { harz } from './levels/harz';
import { lab } from './levels/lab';
import { oil } from './levels/oil';
import { snow } from './levels/snow';
import { company, vienna } from './levels/vienna';
import { wine } from './levels/wine';
import { HEROES } from './people';
import { btn, cheat, h } from './puzzles';
import { canSave, NAME, newPlayer, refresh, saved, saveLang, saveMute, saveSlot, type Player } from './save';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const LEVELS: Level[] = [lab, harz, canteen, snow, oil, wine, vienna];
/** Who is playing; until a slot is chosen, nobody's progress is touched */
let save: Player = newPlayer('Guest'), slot = -1;
const store = () => { if (slot >= 0) { save.last = Date.now(); saveSlot(slot, save); } };
translatePage(); setMuted(saved.mute); document.body.classList.toggle('touch', touch);

const input = new Input($('stage'), $('touch'), $('stick'), $('knob'), $('act'), $('jump'));
const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.1, 420); let ratio = Math.min(devicePixelRatio, 2);
input.onLayout = () => { renderer.setPixelRatio(ratio); renderer.setSize(input.w, input.h, false); camera.aspect = input.w / input.h; camera.fov = input.w / input.h < 1.5 ? 64 : 56; camera.updateProjectionMatrix(); };
let game: Game, mode: 'load' | 'title' | 'map' | 'play' | 'pause' | 'end' = 'load', current: Level = lab, picked = 0;
const setMode = (m: typeof mode) => { mode = m; document.body.dataset.mode = m; input.active = m === 'play'; input.reset(); };

// ---------- Travel map ----------
/** The canteen level came later, so nobody needs it to get to the levels they had already reached */
const unlocked = (i: number): boolean => save.open || i === 0 || !!save.stars[LEVELS[i].id] || !!save.stars[LEVELS[i - 1].id] || (LEVELS[i - 1] === canteen && unlocked(i - 1));
const NODES = [[244, 142], [276, 84], [340, 122], [398, 78], [590, 238], [664, 204], [690, 292]];
const starRow = (n: number) => '★★★'.split('').map((s, i) => `<i class="${i < n ? 'on' : ''}">${s}</i>`).join('');
function drawMap() {
  const el = $('map'); const L = LEVELS[picked], P = (a: number[][]) => a.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('');
  const tree = (x: number, y: number, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-26L11-6H5L14 10H-14L-5-6H-11z" fill="#2f7d52" stroke="#22142e" stroke-width="3" stroke-linejoin="round"/>`, hill = (x: number, y: number, s: number) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-44 20L-6-34L8-16L20-28L50 20z" fill="#8d8fc4" stroke="#22142e" stroke-width="3" stroke-linejoin="round"/><path transform="translate(${x} ${y}) scale(${s})" d="M-6-34L-17-18L-8-21L-2-14L8-16z" fill="#fff"/>`;
  el.innerHTML = `<svg viewBox="0 0 800 380" preserveAspectRatio="xMidYMid slice"><rect x="-400" y="-300" width="1600" height="1000" fill="#58bfe0"/><g stroke="#8fd9ee" stroke-width="4" fill="none" stroke-linecap="round"><path d="M40 60q12-10 24 0t24 0M60 330q12-10 24 0t24 0M20 210q12-10 24 0t24 0M560 40q12-10 24 0t24 0M430 356q12-10 24 0t24 0"/></g>
  <path d="M190 40C250 20 330 24 410 44C460 56 452 110 470 150C482 190 440 210 420 250C390 290 300 280 250 262C200 246 186 220 178 170C170 120 150 60 190 40z" fill="#a9d873" stroke="#22142e" stroke-width="6"/><path d="M470 214C530 190 590 178 650 164C720 150 762 190 752 246C746 300 716 334 650 332C590 332 560 300 510 292C450 288 430 236 470 214z" fill="#ffd98a" stroke="#22142e" stroke-width="6"/>
  <path d="M-30 250C10 236 70 250 92 282C104 320 80 380 60 400L-40 420z" fill="#f2b05e" stroke="#22142e" stroke-width="6"/><text x="26" y="318" class="land" font-size="17">Venezuela</text>
  ${tree(214, 80)}${tree(236, 66, .8)}${tree(404, 90)}${tree(424, 112, .8)}${tree(212, 186, .9)}${tree(280, 160, .7)}${hill(330, 66, .62)}${hill(520, 262, .8)}<text x="418" y="196" text-anchor="end" class="land" font-size="25">${tr('Germany')}</text><text x="568" y="292" class="land" font-size="25">Austria</text>
  <path d="M84 276C120 210 160 150 226 146" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="3 12" stroke-linecap="round"/><path d="${P(NODES.slice(0, 4))}" class="way"/><path d="M398 78C440 170 500 230 590 238" class="way"/><path d="${P(NODES.slice(4))}" class="way"/></svg>`;
  const s = el.firstElementChild as SVGSVGElement; NODES.forEach(([x, y], i) => { const o = unlocked(i), n = save.stars[LEVELS[i].id] ?? 0, g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', `node ${o ? 'open' : ''} ${i === picked ? 'on' : ''}`); g.setAttribute('transform', `translate(${x} ${y})`); g.setAttribute('role', 'button'); g.setAttribute('aria-label', txt`Level ${i + 1}: ${tr(LEVELS[i].title)}`); g.innerHTML = `<circle r="30" fill="transparent"/><circle r="21" class="dot"/><text y="8" text-anchor="middle" font-size="23">${o ? i + 1 : '🔒'}</text>${n ? `<text y="36" text-anchor="middle" font-size="14" class="st">${'★'.repeat(n)}</text>` : ''}`; g.addEventListener('click', () => { play('tap'); picked = i; drawMap(); }); s.append(g); });
  const open = unlocked(picked), card = h('div.card', h('small', txt`World ${L.world}: ${tr(L.world === 1 ? 'Germany' : 'Austria')}, level ${LEVELS.filter(l => l.world === L.world).indexOf(L) + 1}`), h('h2', L.title), h('p', L.intro)); const st = h('div.stars'); st.innerHTML = starRow(save.stars[L.id] ?? 0); const go = btn(open ? 'Play' : 'Locked', () => void start(picked), 'big'); go.disabled = !open; card.append(st, go);
  const bar = h('div.corner'), snd = btn(muted ? 'Sound: off' : 'Sound: on', () => { toggleSound(); drawMap(); }); bar.append(btn(txt`Player: ${save.name}`, players), snd); if (!save.open && LEVELS.some((_, i) => !unlocked(i))) bar.append(btn('Unlock all levels', () => { save.open = true; store(); drawMap(); })); bar.append(btn('Credits', credits), langPick(drawMap));
  el.append(card, bar);
}
function toggleSound() { setMuted(!muted); saveMute(muted); $('mute').textContent = tr(muted ? 'Sound: off' : 'Sound: on'); }
/** One button per language; the chosen one is highlighted */
function langPick(after: () => void) {
  const box = h('div.lang'); for (const [id, name] of LANGS) { const b = btn(name, () => { if (id === saved.lang) return; saveLang(id); pageTexts(); after(); }); b.lang = id; b.setAttribute('aria-pressed', String(id === saved.lang)); box.append(b); } return box;
}
function pageTexts() { translatePage(); $('mute').textContent = tr(muted ? 'Sound: off' : 'Sound: on'); if (mode !== 'load') $('start').textContent = tr('Start the adventure'); $('titlelang').replaceChildren(langPick(() => void titleScene())); }
function credits() { const e = $('endcard'); e.className = ''; e.replaceChildren(h('h1', 'Credits'), h('p', 'Starring Rafa, Alex and Joshua, with Jonas as the villain.'), h('p.fine', 'Sounds: Kenney “Impact Sounds” and CC0 collections from OpenGameArt. “Oculus Audio Pack 01” by Oculus VR, LLC, licensed under CC BY 4.0 (creativecommons.org/licenses/by/4.0), trimmed, pitched and mixed. Music composed for this game. 3D engine: three.js (MIT). Fonts: Lilita One, Nunito (OFL).'), btn('Back', toMap, 'big')); setMode('end'); }

// ---------- Players ----------
const OWN = { ...company };
function choose(i: number) { save = saved.players[i]!; slot = i; Object.assign(company, OWN, save.company); store(); picked = Math.max(0, LEVELS.findIndex(l => !save.stars[l.id])); void toMap(); }
/** List of the five slots; "sure" is the slot whose deletion is being confirmed */
function players(sure = -1) {
  refresh(); if (saved.players.every(p => !p)) return void newName(0);
  const e = $('endcard'), sum = (p: Player) => LEVELS.reduce((n, l) => n + (p.stars[l.id] ?? 0), 0), done = (p: Player) => LEVELS.filter(l => p.stars[l.id]).length; e.className = 'players';
  e.replaceChildren(h('h1', 'Who is playing?'), ...saved.players.map((p, i) => {
    if (!p) return h('div.slot.free', btn('+ New player', () => newName(i)));
    if (i === sure) return h('div.slot', h('b', txt`Delete ${p.name} and all stars?`), btn('Delete', () => { saveSlot(i, null); if (slot === i) { slot = -1; save = newPlayer('Guest'); } players(); }, 'danger'), btn('Keep', () => players()));
    const go = btn('', () => choose(i), 'go'); go.append(h('b', document.createTextNode(p.name)), h('span', done(p) === LEVELS.length ? 'Finished' : txt`${done(p)} of ${LEVELS.length} levels`), h('span', txt`★ ${sum(p)} of ${LEVELS.length * 3}`)); go.classList.toggle('on', i === slot);
    const del = btn('✕', () => players(i)); del.setAttribute('aria-label', txt`Delete ${p.name}`); return h('div.slot', go, del);
  }), h('p.fine', canSave ? 'Progress is saved in this browser after every finished level.' : 'This browser does not allow saving. Progress is lost when you close the page.')); setMode('end');
}
function newName(i: number) {
  const e = $('endcard'), name = h('input'); name.type = 'text'; name.maxLength = NAME; name.placeholder = tr('Your name'); name.autocomplete = 'off'; name.setAttribute('aria-label', tr('Your name'));
  const create = () => { const p = newPlayer(name.value); if (!p.name) return name.focus(); saveSlot(i, p); choose(i); }, ok = btn('Start', create, 'big'); ok.disabled = true;
  name.oninput = () => { ok.disabled = !name.value.trim(); }; name.onkeydown = k => { k.stopPropagation(); if (k.key === 'Enter') create(); };
  e.className = 'naming'; e.replaceChildren(h('h1', 'What’s your name?'), name, h('div.two', ...(saved.players.some(p => p) ? [btn('Back', () => players())] : []), ok), h('p.fine', 'Up to five players can save their progress here, each with their own stars and levels.')); setMode('end'); name.focus();
}
async function toMap() { setMode('map'); drawMap(); playTune('title'); }

// ---------- Playing ----------
let turnNo = 0;
async function start(i: number) {
  const me = ++turnNo; picked = i; current = LEVELS[i]; $('fade').classList.add('on'); await new Promise(r => setTimeout(r, 260)); if (me !== turnNo) return;
  await game.load(current); setMode('play'); playTune(current.tune); renderer.compile(scene, camera); $('fade').classList.remove('on'); game.shout(current.title, 2.2);
  try { const r = await game.play(current); if (me === turnNo) await finished(i, r); } catch (e) { if (!Game.quit(e)) throw e; }
}
async function finished(i: number, r: Result) {
  const L = LEVELS[i], clean = Math.round(r.mistakes) <= 3, n = 1 + (r.arepas === r.total ? 1 : 0) + (clean ? 1 : 0); save.stars[L.id] = Math.max(save.stars[L.id] ?? 0, n); if (L.id === 'vienna') save.company = { ...company }; store();
  if (L.id === 'snow') { await passport(); }
  const e = $('endcard'), st = h('div.stars.huge'); st.innerHTML = starRow(n); const last = i === LEVELS.length - 1, time = `${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')}`;
  const line = (ok: boolean, t: string) => h(ok ? 'p.yes' : 'p.no', `${ok ? '★' : '☆'} ${t}`);
  e.className = ''; e.replaceChildren(h('h1', last ? 'You made it!' : 'Level complete!'), st, h('div.lines', line(true, txt`${tr(L.title)} finished in ${time}`), line(r.arepas === r.total, txt`Arepas: ${r.arepas} of ${r.total}`), line(clean, clean ? tr('Hardly any mistakes') : txt`${Math.round(r.mistakes)} mistakes, 3 or fewer for a star`)), ...(last ? [h('p', txt`“${company.name}” is open for business. Thank you for playing!`)] : []), h('div.two', btn('Play again', () => void start(i)), last ? btn('To the map', toMap, 'big') : btn(LEVELS[i + 1].world !== L.world ? 'On to Austria' : 'Next level', () => { picked = i + 1; void toMap(); }, 'big')));
  setMode('end'); game.stop();
}
/** Ceremony after the exam: the passport opens and gets its stamp */
async function passport() {
  playTune('title'); const photo = h('i.photo'); photo.style.backgroundImage = `url("${PHOTOS.rafa}")`; photo.style.backgroundColor = HEROES.rafa.skin;
  await game.panel<void>((el, done) => {
    el.className = 'pass'; const page = h('div.page', photo, h('div.data', h('small', 'Name'), h('b', 'Rafael'), h('small', 'Born in'), h('b', 'Venezuela'), h('small', 'At home in'), h('b', 'Clausthal-Zellerfeld'), h('small', 'Special features'), h('b', 'Hits with every snowball')), h('div.seal', 'PASSED')), cover = h('div.cover', h('span', 'GERMANY'), h('b', '★'), h('span', 'PASSPORT'));
    const book = h('div.book', cover, page), text = h('p', 'Four levels, one exam, zero lost toes. Rafa is awarded the German passport!'); const ok = btn('Open it', () => { if (!book.classList.contains('open')) { book.classList.add('open'); play('win'); setTimeout(() => play('stamp'), 900); ok.textContent = tr('Off to Austria!'); text.textContent = tr('Alex and Joshua have already packed. Next stop: the oilfields of Austria.'); for (let i = 0; i < 3; i++) game.confetti(); } else done(); }, 'big');
    cheat.go = () => { ok.click(); ok.click(); }; el.append(h('div', h('h2', 'Congratulations, Rafa!'), text, ok), book);
  });
}

// ---------- Buttons ----------
$('pause').onclick = () => pause(); $('resume').onclick = () => { setMode('play'); }; $('redo').onclick = () => { setMode('play'); game.again(false); }; $('leave').onclick = () => { setMode('play'); game.again(true); }; $('restart').onclick = () => void start(LEVELS.indexOf(current)); $('quit').onclick = () => { turnNo++; game.stop(); void toMap(); }; $('mute').onclick = toggleSound; $('mute').textContent = tr(muted ? 'Sound: off' : 'Sound: on');
function pause() { if (mode !== 'play') return; setMode('pause'); const n = game.now; $('pausetask').textContent = n ? txt`Task: ${tr(n.title)}` : $('task').hidden ? '' : txt`Task: ${$('tasktext').textContent!}`; $('pausehow').textContent = tr(n?.how ?? ''); $('pausehow').hidden = $('pauseredo').hidden = !n; $('leave').hidden = !n?.canLeave; }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------- Main loop ----------
let last = 0, slow = 0, frames = 0;
function update(dt: number) { if (mode === 'pause' || mode === 'load' || mode === 'map' || mode === 'end') return; if (input.pause) { input.pause = false; pause(); return; } game.step(dt); }
function frame(now: number) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (stopped) return; update(Math.min(raw, 1 / 20)); if (mode !== 'load' && mode !== 'map') renderer.render(scene, camera);
  // Too slow? Lower the resolution until it runs smoothly.
  if (raw < 0.3 && mode === 'play') { slow += raw; if (++frames === 90) { if (slow / frames > 1 / 42 && ratio > 1) { ratio = Math.max(1, ratio - 0.35); input.onLayout(); } slow = frames = 0; } }
}
let stopped = false;
async function boot() {
  await Promise.all([Promise.race([document.fonts.load('40px "Lilita One"'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}), loadHeads({ rafa: HEROES.rafa.hair, alex: HEROES.alex.hair, joshua: HEROES.joshua.hair })]);
  game = new Game(scene, camera, input); game.onStop = pause; await titleScene();
  input.onLayout(); game.step(0.016); renderer.render(scene, camera); setMode('title'); $('pointer').hidden = true; pageTexts();
  const b = $<HTMLButtonElement>('start'); b.disabled = false; b.onclick = () => { unlockAudio(); play('good'); playTune('title'); game.film = null; game.stop(); void navigator.storage?.persist?.().catch(() => {}); players(); };
  if (import.meta.env.DEV) Object.assign(window, { rafa: { game, input, renderer, scene, camera, cheat, start, update, LEVELS, get save() { return save; }, setMode, toMap, get mode() { return mode; }, stop: () => { stopped = true; }, render: () => renderer.render(scene, camera) } });
  requestAnimationFrame(frame);
}
/** Title picture: the three friends in front of the town sign */
async function titleScene() {
  await game.load(lab);
  game.frozen = 1; game.friendsFollow = false; [game.alex, game.hero, game.joshua].forEach((p, i) => { p.pos.set(-1.5 + i * 1.55, 0, 33 + (i === 1 ? 0.5 : 0)); p.yaw = -0.1; }); game.joshua.pose = 'wave';
  game.film = cam => { const a = Math.sin(game.t * 0.22) * 0.1, wide = input.w / input.h; cam.position.set(-1.6 + a * 8, 1.95, 38.9 + Math.max(0, 1.7 - wide) * 3); cam.lookAt(-1.5 - Math.min(1, Math.max(0, wide - 1.2)) * 0.7 + a * 2, 1.8, 33); };
}
void boot();
