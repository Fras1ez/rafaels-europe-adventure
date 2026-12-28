import { play, type Sound } from './audio';
import type { Game } from './engine';
import { PHOTOS } from './faces';
import { num, tr, txt } from './lang';

/** Small builder: h('div.row', 'text', child …). Text is translated; names that players typed go in as text nodes */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K | `${K}.${string}`, ...kids: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const [t, ...cls] = (tag as string).split('.'), e = document.createElement(t); if (cls.length) e.className = cls.join(' '); e.append(...kids.filter(k => k !== null).map(k => (typeof k === 'string' ? tr(k) : k))); return e as HTMLElementTagNameMap[K];
}
export function btn(label: string, on: () => void, cls = ''): HTMLButtonElement { const b = h('button', label); b.className = cls; b.onclick = () => { play('tap'); on(); }; return b; }
const NS = 'http://www.w3.org/2000/svg';
export function svg(w: number, h: number, inner = ''): SVGSVGElement { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.innerHTML = inner; return s; }
/** Solution of the open puzzle, for the automatic play-through in development */
export const cheat: { go: (() => void) | null } = { go: null };

/** Slider that also works on a rotated phone */
export function slider(g: Game, label: string, min: number, max: number, start: number, show: (v: number) => string, on: (v: number) => void) {
  const knob = h('i'), out = h('b'), bar = h('div.bar', knob), el = h('div.slider', h('span', label, ' ', out), bar); let v = start;
  const set = (n: number) => { v = Math.max(min, Math.min(max, n)); knob.style.left = `${((v - min) / (max - min)) * 100}%`; out.textContent = show(v); on(v); };
  let drag = false; bar.addEventListener('pointerdown', e => { drag = true; try { bar.setPointerCapture(e.pointerId); } catch { /* fine */ } set(min + g.input.local(e, bar)[0] * (max - min)); });
  bar.addEventListener('pointermove', e => { if (drag) set(min + g.input.local(e, bar)[0] * (max - min)); }); for (const n of ['pointerup', 'pointercancel']) bar.addEventListener(n, () => { drag = false; });
  bar.tabIndex = 0; bar.addEventListener('keydown', e => { const s = (max - min) / 60; if (e.key === 'ArrowLeft') set(v - s); if (e.key === 'ArrowRight') set(v + s); });
  queueMicrotask(() => set(v)); return { el, set, get value() { return v; } };
}

export interface Question { q: string; a: string[]; ok: number; why: string; clue?: string }
/** One question at a time; wrong answers are explained and can be tried again. Returns the number of wrong tries. */
export async function quiz(g: Game, title: string, qs: Question[], art?: (i: number) => Node): Promise<number> {
  return g.panel<number>((el, done) => {
    let i = 0, wrong = 0; el.className = art ? 'split' : '';
    const draw = () => {
      const q = qs[i], note = h('p.note'), list = h('div.answers'); let locked = false;
      q.a.forEach((a, k) => { const b = btn(a, async () => { if (locked) return; if (k === q.ok) { locked = true; b.classList.add('right'); play('good'); note.textContent = tr(q.why); next.hidden = false; } else { b.classList.add('wrong'); b.disabled = true; wrong++; g.oops(); note.textContent = tr('Not quite. Try again.'); } }); list.append(b); });
      const next = btn(i + 1 < qs.length ? 'Next' : 'Done', () => { if (++i < qs.length) draw(); else done(wrong); }, 'big'); next.hidden = true;
      cheat.go = () => { (list.children[q.ok] as HTMLElement).click(); next.click(); };
      const main = h('div.col', h('p.q', q.q), list, note, next); el.replaceChildren(h('h2', title, h('small', qs.length > 1 ? txt` ${i + 1} of ${qs.length}` : '')), ...(art ? [h('div.art', art(i)), main] : [main]));
    };
    draw();
  });
}

/** Darcy's experiment: push water through a core at three pressures; the measured points form a straight line */
export async function coreFlow(g: Game): Promise<void> {
  await g.panel<void>((el, done) => {
    el.className = 'split wide'; const SAFE = 4, NEED = 3, TIME = 2.2, rate = (p: number) => 0.4 * p, points: number[] = []; let bar = 1, left = 0, leak = false;
    const pic = h('div.art'), note = h('p.note', 'Set a pressure and start the pump. Each test runs for 30 seconds.'), count = h('p.q');
    const X = (p: number) => 262 + p * 34, Y = (q: number) => 192 - q * 76;
    const draw = () => {
      const run = left > 0 ? 1 - left / TIME : 0, ml = left > 0 ? rate(bar) * 30 * run : points.length ? rate(points[points.length - 1]) * 30 : 0, lvl = ml * 1.15, on = left > 0, all = points.length >= NEED;
      const drops = on ? [0, 1, 2].map(i => { const k = (run * 9 + i / 3) % 1; return `<circle cx="42" cy="${112 + k * (78 - lvl)}" r="4" fill="#58c4ff"/>`; }).join('') : '', spray = on && leak ? Array.from({ length: 9 }, () => `<circle cx="${96 + Math.random() * 62}" cy="${36 + Math.random() * 30}" r="${3 + Math.random() * 3}" fill="#58c4ff"/>`).join('') : '';
      const fill = on ? `<rect x="${158 - 64 * Math.min(1, run * 2.2)}" y="78" width="${64 * Math.min(1, run * 2.2)}" height="28" fill="#58c4ff" opacity=".6"/>` : points.length ? '<rect x="94" y="78" width="64" height="28" fill="#58c4ff" opacity=".6"/>' : '';
      pic.replaceChildren(svg(450, 230, `<g stroke="#22142e" stroke-width="4" stroke-linejoin="round"><path d="M42 112V92H94M158 92H186" fill="none" stroke-width="7"/><rect x="180" y="62" width="44" height="60" rx="8" fill="#3d7bea"/><circle cx="202" cy="84" r="13" fill="#fff"/><path d="M202 84L${202 + Math.sin((bar - 2.5) * 0.9) * 10} ${84 - Math.cos((bar - 2.5) * 0.9) * 10}" stroke="#e2452f" stroke-width="3"/><rect x="90" y="74" width="72" height="36" rx="5" fill="#e2a94f"/></g>${fill}<g stroke="#22142e" stroke-width="4"><rect x="82" y="66" width="12" height="52" rx="4" fill="#8d93ab"/><rect x="158" y="66" width="12" height="52" rx="4" fill="#8d93ab"/></g>${spray}${drops}<path d="M18 ${194 - lvl}H66V194H18z" fill="#58c4ff"/><path d="M16 128V196H68V128" fill="none" stroke="#22142e" stroke-width="4" stroke-linejoin="round"/>${[20, 40].map(v => `<path d="M56 ${194 - v * 1.15}H66" stroke="#22142e" stroke-width="2"/>`).join('')}<text x="80" y="190" font-size="17" font-weight="900" fill="#22142e">${Math.round(ml)} ml</text><text x="126" y="136" text-anchor="middle" font-size="14" font-weight="700" fill="#22142e">${tr('core')}</text><text x="202" y="140" text-anchor="middle" font-size="14" font-weight="700" fill="#22142e">${tr('pump')}</text>
        <rect x="236" y="4" width="210" height="222" rx="12" fill="#22142e"/>${[0.5, 1, 1.5].map(q => `<path d="M262 ${Y(q)}H436" stroke="#4d4166" stroke-width="1.5"/><text x="257" y="${Y(q) + 4}" text-anchor="end" font-size="12" fill="#fff">${num(q)}</text>`).join('')}${[1, 2, 3, 4, 5].map(p => `<text x="${X(p)}" y="207" text-anchor="middle" font-size="12" fill="#fff">${p}</text>`).join('')}<rect x="${X(SAFE)}" y="42" width="${X(5.1) - X(SAFE)}" height="150" fill="#ff5a45" opacity=".25"/><path d="M262 42V192H436" fill="none" stroke="#fff" stroke-width="2.500"/>${all ? `<path d="M${X(0)} ${Y(0)}L${X(4.6)} ${Y(rate(4.6))}" stroke="#7fe05a" stroke-width="4"/>` : ''}${points.map(p => `<circle cx="${X(p)}" cy="${Y(rate(p))}" r="6" fill="#ffc22e"/>`).join('')}<text x="248" y="24" font-size="13" fill="#fff">${tr('flow in cm³ per second')}</text><text x="436" y="221" text-anchor="end" font-size="12" fill="#fff">${tr('pressure in bar')}</text>`));
      count.textContent = all ? tr('A straight line!') : txt`Test ${Math.min(NEED, points.length + 1)} of ${NEED}`;
    };
    const s = slider(g, 'Pressure', 0.5, 5, 1, v => `${num((Math.round(v * 2) / 2).toFixed(1))} bar`, v => { if (left <= 0) bar = Math.round(v * 2) / 2; draw(); });
    const go = btn('Start pump', () => {
      if (left > 0) return; if (points.includes(bar)) { note.textContent = txt`You already measured ${num(bar)} bar. Try another pressure.`; return; }
      left = TIME; leak = bar > SAFE; go.disabled = true; note.textContent = tr('The water is flowing …'); play('jet', 0, 0, 0.5);
    }, 'big');
    const off = g.each(dt => {
      if (left <= 0) return; left -= dt; if (leak && left < TIME * 0.45) { left = 0; bar = Math.round(s.value * 2) / 2; go.disabled = false; g.oops(); note.textContent = tr('Pssssh! Above 4 bar the rubber sleeve leaks. This test doesn’t count.'); leak = false; draw(); return; }
      if (left > 0) return draw();
      const test = bar; points.push(test); bar = Math.round(s.value * 2) / 2; go.disabled = false; play('good'); note.textContent = txt`${Math.round(rate(test) * 30)} ml in 30 seconds, so ${num(rate(test).toFixed(1))} cm³ per second.`; draw();
      if (points.length >= NEED) { off(); note.textContent = tr('Twice the pressure, twice the flow. Henry Darcy discovered this in 1856.'); s.el.hidden = true; go.replaceWith(btn('Work it out', done, 'big')); }
    });
    cheat.go = () => { if (left > 0) return; if (points.length >= NEED) { (el.querySelector('.big') as HTMLElement).click(); return; } s.set(points.length + 1); go.click(); };
    el.replaceChildren(h('h2', 'Flow through a rock core'), pic, h('div.col', count, s.el, note, go)); draw();
  });
}

/** Mix drilling mud until density and viscosity are both in the green */
export async function mudMixer(g: Game): Promise<void> {
  await g.panel<void>((el, done) => {
    let den = 1.05, vis = 30, tries = 14; el.className = 'split'; const tank = h('div.art'), info = h('p.note', 'Target: density 1.18 to 1.22 kg/L, viscosity 45 to 55 seconds.');
    const gauge = (name: string, v: number, lo: number, hi: number, a: number, b: number, text: string) => { const p = (x: number) => `${Math.max(0, Math.min(100, ((x - lo) / (hi - lo)) * 100))}%`; const zone = h('em'), pin = h('i'); zone.style.left = p(a); zone.style.width = `${((b - a) / (hi - lo)) * 100}%`; pin.style.left = p(v); return h('div.gauge', h('span', name, ' ', h('b', text)), h('div.bar', zone, pin)); };
    const g1 = h('div'), g2 = h('div'), left = h('p.note');
    const draw = () => {
      const level = 62 + (14 - tries) * 1.5, k = Math.max(0, Math.min(1, (den - 1) / 0.35)); tank.replaceChildren(svg(200, 190, `<rect x="30" y="20" width="140" height="150" rx="14" fill="#fff3dc" stroke="#22142e" stroke-width="6"/><path d="M36 ${166 - level} q17 -9 33 0 t33 0 t33 0 t29 0 V156 a10 10 0 0 1 -10 10 H46 a10 10 0 0 1 -10 -10z" fill="rgb(${170 - k * 60},${125 - k * 55},${80 - k * 40})"/><path d="M100 6V${190 - 60}M80 130h40" stroke="#22142e" stroke-width="7" stroke-linecap="round"/><path d="M78 122l22 9 22-9v18l-22-9-22 9z" fill="#ffc22e" stroke="#22142e" stroke-width="4"/>`));
      g1.replaceChildren(gauge('Density', den, 0.95, 1.35, 1.18, 1.22, `${num(den.toFixed(2))} kg/L`)); g2.replaceChildren(gauge('Viscosity', vis, 20, 75, 45, 55, `${Math.round(vis)} s`)); left.textContent = txt`${tries} scoops left`;
    };
    const add = (d: number, v: number) => { if (tries <= 0) return; den = Math.max(1, den + d); vis = Math.max(26, vis + v); tries--; play('bubble'); draw(); const ok = den > 1.175 && den < 1.225 && vis >= 44.5 && vis <= 55.5; if (ok) { tries = 0; info.textContent = tr('Perfect mud! Heavy enough to hold back the pressure, thick enough to carry the cuttings.'); play('good'); row.replaceWith(btn('Done', done, 'big')); } else if (!tries) { g.oops(); info.textContent = tr('The tank is full. The professor pours it out, start again.'); den = 1.05; vis = 30; tries = 14; draw(); } };
    const row = h('div.two', btn('Barite', () => add(0.03, 1)), btn('Bentonite', () => add(0.01, 5)), btn('Water', () => add(-0.02, -3)));
    cheat.go = () => { for (const i of [0, 0, 0, 0, 1, 1, 1]) (row.children[i] as HTMLElement).click(); (el.querySelector('.big') as HTMLElement)?.click(); };
    el.replaceChildren(h('h2', 'Mix the drilling mud'), tank, h('div.col', g1, g2, h('p.hint', 'Barite makes it heavy. Bentonite makes it thick. Water thins it out.'), info, row, left)); draw();
  });
}

/** Turn the channel pieces until water runs from left to right */
export async function channels(g: Game, title: string, hint: string, goal: string): Promise<void> {
  // Openings as bits: 1 up, 2 right, 4 down, 8 left
  const W = 5, H = 3, path = [[0, 1, 10], [1, 1, 9], [1, 0, 6], [2, 0, 12], [2, 1, 5], [2, 2, 3], [3, 2, 9], [3, 1, 6], [4, 1, 10]] as const, base: number[] = Array(W * H).fill(0);
  for (const [x, y, b] of path) base[y * W + x] = b; [3, 5, 12, 10, 6, 3].forEach((b, i) => { const k = base.indexOf(0); if (k >= 0) base[k] = b + i * 0; });
  const rot = (b: number) => ((b << 1) & 15) | (b >> 3), seed = [1, 2, 3, 1, 1, 1, 1, 2, 1, 1, 3, 2, 1, 1, 3];
  await g.panel<void>((el, done) => {
    const now = base.map((b, i) => { let v = b; for (let k = 0; k < seed[i]; k++) v = rot(v); return v; }), grid = h('div.pipes'), note = h('p.note', hint); let won = false;
    const wet = () => { const s = new Set<number>(); const visit = (x: number, y: number, from: number) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (!(now[i] & from) || s.has(i)) return; s.add(i); if (now[i] & 1) visit(x, y - 1, 4); if (now[i] & 2) visit(x + 1, y, 8); if (now[i] & 4) visit(x, y + 1, 1); if (now[i] & 8) visit(x - 1, y, 2); }; visit(0, 1, 8); return s; };
    const draw = () => {
      const s = wet(); grid.replaceChildren(h('b.in', '▶'), ...now.map((b, i) => { const c = s.has(i) ? '#38a8e0' : '#cfc3b2', arms = [[1, 'M30 30V0'], [2, 'M30 30H60'], [4, 'M30 30V60'], [8, 'M30 30H0']].filter(([k]) => b & (k as number)).map(([, d]) => d).join(''), t = h('button'); t.append(svg(60, 60, `<path d="${arms}" stroke="#22142e" stroke-width="25"/><circle cx="30" cy="30" r="12.500" fill="#22142e"/><path d="${arms}" stroke="${c}" stroke-width="15"/><circle cx="30" cy="30" r="7.500" fill="${c}"/>`)); t.setAttribute('aria-label', txt`Piece ${i + 1}`); t.onclick = () => { if (won) return; now[i] = rot(now[i]); play('clack'); draw(); }; return t; }), h('b.out', '⚙'));
      if (!won && s.has(1 * W + 4) && now[W + 4] & 2) { won = true; play('splash'); note.textContent = tr(goal); el.append(btn('Done', done, 'big')); }
    };
    cheat.go = () => { for (let i = 0; i < now.length; i++) now[i] = base[i]; draw(); (el.querySelector('.big') as HTMLElement).click(); };
    el.replaceChildren(h('h2', title), grid, note); draw();
  });
}

/** Stop the needle in the green, several times in a row */
export async function needle(g: Game, title: string, text: string, rounds: number, verb: string, sound: Sound): Promise<void> {
  await g.panel<void>((el, done) => {
    let n = 0, t = 0, over = false; const pin = h('i'), zone = h('em'), bar = h('div.bar.tall', zone, pin), dots = h('div.dots'), note = h('p.note', text); let a = 38, w = 24, v = 0;
    const draw = () => dots.replaceChildren(...Array.from({ length: rounds }, (_, i) => h(i < n ? 'i.on' : 'i')));
    const off = g.each(dt => { if (over) return; t += dt * (1.5 + n * 0.45); v = (Math.sin(t) + 1) * 50; pin.style.left = `${v}%`; });
    const place = () => { a = 15 + ((n * 37 + 20) % 55); w = 26 - n * 3; zone.style.left = `${a}%`; zone.style.width = `${w}%`; };
    const hit = btn(verb, () => { if (over) { off(); done(); return; } if (v >= a - 1 && v <= a + w + 1) { n++; play(sound); note.textContent = tr(n < rounds ? 'Good. Once more.' : 'That holds!'); if (n === rounds) { over = true; hit.textContent = tr('Done'); } } else { g.oops(); n = Math.max(0, n - 1); note.textContent = tr(v < a ? 'Too loose. Wait for the green.' : 'Too tight. Wait for the green.'); } place(); draw(); }, 'big');
    cheat.go = () => { for (let i = 0; i < rounds; i++) { v = a + 5; hit.click(); } hit.click(); };
    el.replaceChildren(h('h2', title), note, bar, dots, hit); place(); draw();
  });
}

/** Tighten six flange bolts, always the opposite one next */
export async function flange(g: Game): Promise<void> {
  await g.panel<void>((el, done) => {
    el.className = 'split'; let seq: number[] = []; const note = h('p.note', 'Start with any bolt.'), pic = h('div.art'), col = h('div.col', h('p', 'The gasket only seals if the flange is pulled on evenly: after each bolt, tighten the one directly opposite. Then move on to a new pair.'), note);
    const draw = () => { const s = svg(200, 200, `<circle cx="100" cy="100" r="92" fill="#8d93ab" stroke="#22142e" stroke-width="6"/><circle cx="100" cy="100" r="38" fill="#3a3550" stroke="#22142e" stroke-width="6"/>${seq.length < 6 ? `<path d="M100 100l${40 - seq.length * 6} ${50 - seq.length * 6}" stroke="#22142e" stroke-width="${16 - seq.length * 2}" stroke-linecap="round"/>` : ''}`);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 - Math.PI / 2, x = 100 + Math.cos(a) * 65, y = 100 + Math.sin(a) * 65, on = seq.includes(i), b = document.createElementNS(NS, 'g'); b.innerHTML = `<circle cx="${x}" cy="${y}" r="24" fill="transparent"/><path transform="translate(${x} ${y}) rotate(${on ? 30 : 0})" d="M17 0L8.500 14.700H-8.500L-17 0L-8.500 -14.700H8.500z" fill="${on ? '#7fe05a' : '#ffc22e'}" stroke="#22142e" stroke-width="5"/>`; b.addEventListener('click', () => tap(i)); b.style.cursor = 'pointer'; s.append(b); }
      pic.replaceChildren(s); };
    const tap = (i: number) => { if (seq.includes(i) || seq.length === 6) return; if (seq.length % 2 && i !== (seq[seq.length - 1] + 3) % 6) { g.oops(); seq = []; note.textContent = tr('It leaks on one side! Loosen all and start again.'); play('jet'); draw(); return; } seq.push(i); play('chain'); note.textContent = tr(seq.length === 6 ? 'Tight as a drum. No more leak.' : seq.length % 2 ? 'Now the opposite one.' : 'Pick a new pair.'); draw(); if (seq.length === 6) { play('good'); col.append(btn('Done', done, 'big')); } };
    cheat.go = () => { for (const i of [0, 3, 1, 4, 2, 5]) tap(i); (el.querySelector('.big') as HTMLElement).click(); };
    el.replaceChildren(h('h2', 'Seal the pipeline'), pic, col); draw();
  });
}

/** Connect wires of the same colour and sign */
export async function wires(g: Game): Promise<void> {
  const W = [['#e2452f', '▲'], ['#3d7bea', '●'], ['#ffc22e', '■'], ['#38b26a', '✚']], order = [2, 0, 3, 1];
  await g.panel<void>((el, done) => {
    let pick = -1; const joined = new Set<number>(), note = h('p.note', 'Tap a wire on the left, then its partner on the right.'), box = h('div.wires');
    const draw = () => { box.replaceChildren(svg(400, 200, W.map(([c], i) => joined.has(i) ? `<path d="M40 ${25 + i * 50}C200 ${25 + i * 50} 200 ${25 + order.indexOf(i) * 50} 360 ${25 + order.indexOf(i) * 50}" stroke="#22142e" stroke-width="15" fill="none"/><path d="M40 ${25 + i * 50}C200 ${25 + i * 50} 200 ${25 + order.indexOf(i) * 50} 360 ${25 + order.indexOf(i) * 50}" stroke="${c}" stroke-width="8" fill="none"/>` : '').join('')), ...[0, 1].map(side => h('div', ...[0, 1, 2, 3].map(r => { const i = side ? order[r] : r, b = h('button', W[i][1]); b.style.background = W[i][0]; b.classList.toggle('on', !side && pick === i); b.disabled = joined.has(i); b.onclick = () => tap(side, i); return b; })))); };
    const tap = (side: number, i: number) => { if (!side) { pick = i; play('tap'); draw(); return; } if (pick < 0) { note.textContent = tr('Start on the left side.'); return; } if (pick !== i) { g.oops(); note.textContent = tr('Bzzt! Those two do not belong together.'); pick = -1; draw(); return; } joined.add(i); pick = -1; play('good'); draw(); if (joined.size === 4) { note.textContent = tr('Power is back. The motor hums.'); el.append(btn('Switch on', done, 'big')); } };
    cheat.go = () => { for (let i = 0; i < 4; i++) { tap(0, i); tap(1, i); } (el.querySelector('.big') as HTMLElement).click(); };
    el.replaceChildren(h('h2', 'Repair the control panel'), note, box); draw();
  });
}

/** Pump speed against inflow: as fast as possible without the pump running half empty */
export async function pumpSpeed(g: Game): Promise<void> {
  await g.panel<void>((el, done) => {
    el.className = 'split'; const pic = h('div.art'), note = h('p.note', 'The pump hammers because it only half fills. Find the speed that gives the most oil while the pump stays at least 95% full.'); let spm = 11;
    const inflow = 63, per = 10.5, fill = () => Math.min(1, inflow / (spm * per)), oil = () => Math.min(inflow, spm * per);
    const draw = () => { const f = fill(), cut = 30 + (1 - f) * 120; pic.replaceChildren(svg(240, 170, `<rect x="4" y="4" width="232" height="162" rx="12" fill="#22142e"/><path d="M30 140V20M30 140H222" stroke="#8d93ab" stroke-width="3"/><path d="M42 118 L58 42 H204 L${204 - (f > 0.97 ? 0 : 6)} ${f > 0.97 ? 48 : 60} L${190 - (f > 0.97 ? 0 : cut * 0.75)} ${f > 0.97 ? 118 : 62} L${190 - (f > 0.97 ? 0 : cut * 0.9)} 118Z" fill="${f >= 0.95 ? 'rgba(127,224,90,.35)' : 'rgba(255,90,69,.35)'}" stroke="${f >= 0.95 ? '#7fe05a' : '#ff5a45'}" stroke-width="5" stroke-linejoin="round"/><text x="126" y="160" fill="#fff" font-size="13" text-anchor="middle">${tr('rod position')}</text><text x="20" y="80" fill="#fff" font-size="13" text-anchor="middle" transform="rotate(-90 20 80)">${tr('rod load')}</text>`)); read.textContent = txt`Pump ${Math.round(f * 100)}% full, ${Math.round(oil())} barrels a day`; };
    const read = h('p.q'), s = slider(g, 'Speed', 3, 12, 11, v => txt`${num(v.toFixed(1))} strokes/min`, v => { spm = v; draw(); });
    const ok = btn('Set speed', () => { if (fill() < 0.95) { g.oops(); note.textContent = tr('Still pounding: the pump is faster than the oil flows in. Slow it down.'); } else if (oil() < 57) { g.oops(); note.textContent = tr('Quiet, but you are leaving oil in the ground. A little faster.'); } else { play('good'); done(); } }, 'big');
    cheat.go = () => { s.set(5.9); ok.click(); };
    el.replaceChildren(h('h2', 'Stop the pounding pump'), pic, h('div.col', read, s.el, note, ok));
  });
}

/** Decline curve: fit two sliders to the measured data, then read off the future */
export async function decline(g: Game): Promise<void> {
  const Q = 820, D = 0.18, data = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6].map((t, i) => [t, Q * Math.exp(-D * t) * (1 + [0, .03, -.025, .02, -.03, .015, .03, -.02, -.01, .03, -.03, .01, 0][i])]);
  await g.panel<void>((el, done) => {
    el.className = 'split wide'; const W = 420, H = 230, X = (t: number) => 46 + (t / 16) * 360, Y = (q: number) => 200 - (q / 1000) * 180; let q = 500, d = 0.05, fitted = false; const pic = h('div.art'), note = h('p.note', 'The yellow dots are six years of measured production. Move the sliders until the curve runs through them.');
    const err = () => Math.sqrt(data.reduce((s, [t, v]) => s + (q * Math.exp(-d * t) - v) ** 2, 0) / data.length), good = () => err() < 26;
    const draw = () => { let p = ''; for (let t = 0; t <= 16; t += 0.4) p += `${t ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(Math.min(1000, q * Math.exp(-d * t))).toFixed(1)}`;
      pic.replaceChildren(svg(W, H, `<rect width="${W}" height="${H}" rx="12" fill="#22142e"/>${[0, 250, 500, 750, 1000].map(v => `<path d="M46 ${Y(v)}H406" stroke="#4d4166" stroke-width="1.500"/><text x="40" y="${Y(v) + 4}" text-anchor="end" fill="#fff" font-size="12">${v}</text>`).join('')}${[0, 4, 8, 12, 16].map(t => `<path d="M${X(t)} 20V200" stroke="#4d4166" stroke-width="1.500"/><text x="${t === 16 ? 414 : X(t)}" y="218" text-anchor="${t === 16 ? 'end' : 'middle'}" fill="#fff" font-size="12">${t ? txt`year ${t}` : tr('start')}</text>`).join('')}<rect x="${X(6)}" y="20" width="${X(16) - X(6)}" height="180" fill="#fff" opacity=".06"/><text x="${X(11)}" y="36" text-anchor="middle" fill="#fff" font-size="12">${tr('forecast')}</text>${fitted ? `<path d="M46 ${Y(100)}H406" stroke="#ff7a66" stroke-width="3" stroke-dasharray="7 5"/><text x="60" y="${Y(100) - 6}" fill="#ff9a8a" font-size="12">${tr('not worth it below 100')}</text>` : ''}<path d="${p}" fill="none" stroke="${good() ? '#7fe05a' : '#58c4ff'}" stroke-width="4"/>${data.map(([t, v]) => `<circle cx="${X(t)}" cy="${Y(v)}" r="4.500" fill="#ffc22e"/>`).join('')}<text x="52" y="14" fill="#fff" font-size="12">${tr('barrels a day')}</text>`)); match.textContent = txt`Match: ${Math.max(0, Math.round(100 - err() / 4))}%`; };
    const match = h('p.q'), a = slider(g, 'Start rate', 300, 1000, 500, v => txt`${Math.round(v)} barrels/day`, v => { q = v; draw(); }), b = slider(g, 'Decline', 0.02, 0.4, 0.05, v => txt`${Math.round(v * 100)}% a year`, v => { d = v; draw(); }), col = h('div.col', match, a.el, b.el, note);
    const ok = btn('This fits', () => { if (!good()) { g.oops(); const e0 = q - data[0][1]; note.textContent = tr(Math.abs(e0) > 45 ? (e0 < 0 ? 'Your curve starts too low.' : 'Your curve starts too high.') : d < D ? 'The start is right, but the wells decline faster.' : 'The start is right, but you let them decline too fast.'); return; }
      play('good'); fitted = true; draw(); const n2 = h('p.note'), list = h('div.answers', ...['About year 8', 'About year 12', 'About year 16'].map((s, i) => { const x = btn(s, () => { if (i === 1) { x.classList.add('right'); play('good'); n2.textContent = tr('820 × e^(−0.18 × 12) ≈ 95 barrels a day. That is a proper forecast.'); list.after(btn('Done', done, 'big')); for (const c of list.children) (c as HTMLButtonElement).disabled = true; } else { x.classList.add('wrong'); g.oops(); n2.textContent = tr('Follow the green curve to the dashed line.'); } }); return x; })); col.replaceChildren(h('p.q', 'When does the field drop below 100 barrels a day?'), list, n2); }, 'big');
    col.append(ok); cheat.go = () => { a.set(820); b.set(0.18); ok.click(); (col.querySelectorAll('.answers button')[1] as HTMLElement).click(); (col.querySelector('.big') as HTMLElement).click(); };
    el.replaceChildren(h('h2', 'Forecast the production'), pic, col);
  });
}

/** Sign with the finger */
export async function signature(g: Game, title: string, text: string): Promise<void> {
  await g.panel<void>((el, done) => {
    const c = h('canvas'); c.width = 900; c.height = 260; const x = c.getContext('2d')!; x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#1d2f8a'; let len = 0, last: number[] | null = null;
    const at = (e: PointerEvent) => { const [u, v] = g.input.local(e, c); return [u * 900, v * 260]; }, ok = btn('Sign it', () => { play('stamp'); done(); }, 'big'); ok.disabled = true;
    const line = (p: number[]) => { if (last) { x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(p[0], p[1]); x.stroke(); len += Math.hypot(p[0] - last[0], p[1] - last[1]); if (len > 500) ok.disabled = false; } last = p; };
    c.addEventListener('pointerdown', e => { try { c.setPointerCapture(e.pointerId); } catch { /* fine */ } last = at(e); }); c.addEventListener('pointermove', e => { if (last) line(at(e)); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { last = null; });
    cheat.go = () => { last = [100, 100]; for (let i = 0; i < 30; i++) line([100 + i * 24, 130 + Math.sin(i) * 60]); last = null; ok.click(); };
    el.replaceChildren(h('h2', title), h('p', text), c, h('div.two', btn('Clear', () => { x.clearRect(0, 0, 900, 260); len = 0; ok.disabled = true; }), ok));
  });
}

/** Written exam: all questions on paper, each friend helps once, marked at the end */
export async function exam(g: Game, qs: Question[], pass: number): Promise<{ right: number; grade: string }> {
  return g.panel((el, done) => {
    const mine: number[] = Array(qs.length).fill(-1), gone = new Map<number, number[]>(); let i = 0, alex = true, josh = true, clue = ''; el.className = 'paper'; const letters = 'ABCD';
    const draw = () => {
      const q = qs[i], out = gone.get(i) ?? [], open = mine.filter(m => m < 0).length;
      const list = h('div.answers', ...q.a.map((a, k) => { const b = btn(`${letters[k]}  ${tr(a)}`, () => { mine[i] = k; draw(); }); b.classList.toggle('mark', mine[i] === k); b.disabled = out.includes(k); return b; }));
      const nav = h('div.nav', ...qs.map((_, k) => { const b = btn(String(k + 1), () => { i = k; clue = ''; draw(); }); b.classList.toggle('on', k === i); b.classList.toggle('has', mine[k] >= 0); return b; }));
      const a = btn('Alex: rule out two', () => { alex = false; gone.set(i, q.a.map((_, k) => k).filter(k => k !== q.ok).slice(0, 2)); if (gone.get(i)!.includes(mine[i])) mine[i] = -1; draw(); }), j = btn('Joshua: a hint', () => { josh = false; clue = q.clue ?? q.why; draw(); }); a.disabled = !alex; j.disabled = !josh;
      const next = open === 0 ? btn('Hand in', result, 'big') : btn(mine[i] < 0 ? 'Skip' : 'Next', () => { do i = (i + 1) % qs.length; while (mine[i] >= 0); clue = ''; draw(); }, 'big');
      el.replaceChildren(h('h2', 'Petroleum Engineering, written exam'), nav, h('p.q', `${i + 1}. ${tr(q.q)}`), list, h('p.note', clue ? txt`Joshua remembers: ${tr(clue)}` : ''), h('div.two', a, j, next));
    };
    const result = () => {
      const right = mine.filter((m, k) => m === qs[k].ok).length, grade = right === qs.length ? '1.0' : right === qs.length - 1 ? '1.3' : right === qs.length - 2 ? '2.0' : right >= pass ? '3.0' : '5.0', ok = right >= pass; g.mistakes += qs.length - right; play(ok ? 'win' : 'bad');
      el.replaceChildren(h('h2', 'Result'), h('div.grade', h('b', num(grade)), h('span', txt`${right} of ${qs.length} correct. ${ok ? tr('Passed!') : txt`You need ${pass}. Read the notes and try again.`}`)), h('div.marks', ...qs.map((q, k) => h(mine[k] === q.ok ? 'p.yes' : 'p.no', `${k + 1}. ${mine[k] === q.ok ? '✓' : '✗'} ${tr(mine[k] === q.ok ? q.a[q.ok] : q.why)}`))), btn(ok ? 'Celebrate' : 'Continue', () => done({ right, grade }), 'big'));
    };
    cheat.go = () => { qs.forEach((q, k) => { mine[k] = q.ok; }); result(); (el.querySelector('.big') as HTMLElement).click(); }; draw();
  });
}

/** Blind tasting against Alex and Joshua */
export interface Wine { name: string; color: string; look: string; nose: string; taste: string }
export async function tasting(g: Game, wines: Wine[], order: number[]): Promise<{ me: number; best: number }> {
  return g.panel((el, done) => {
    const score = { rafa: 0, alex: 0, joshua: 0 }, plan = { alex: [1, 0, 1, 0, 1], joshua: [0, 1, 0, 1, 1] }; let i = 0; el.className = 'split wide';
    const board = () => h('div.board', ...(['rafa', 'alex', 'joshua'] as const).map(k => { const p = h('i'); p.style.backgroundImage = `url("${PHOTOS[k]}")`; return h('span', p, `${k[0].toUpperCase() + k.slice(1)} ${score[k]}`); }));
    const draw = () => {
      const w = wines[order[i]], note = h('p.note', 'Swirl, sniff, sip, spit. Which grape is it?'), list = h('div.answers.grid'); let said = false;
      wines.forEach((v, k) => list.append(Object.assign(btn(v.name, () => { if (said) return; said = true; const ok = k === order[i]; if (ok) { score.rafa++; play('good'); } else g.oops(); score.alex += plan.alex[i]; score.joshua += plan.joshua[i]; list.children[order[i]].classList.add('right'); if (!ok) list.children[k].classList.add('wrong'); note.textContent = `${ok ? tr('Correct!') : txt`It was ${w.name}.`} ${tr(plan.alex[i] ? 'Alex had it too.' : 'Alex guessed apple juice.')} ${tr(plan.joshua[i] ? 'Joshua got it.' : 'Joshua got it wrong.')}`; el.querySelector('.board')!.replaceWith(board()); col.append(btn(i + 1 < order.length ? 'Next glass' : 'Final score', () => { if (++i < order.length) draw(); else done({ me: score.rafa, best: Math.max(score.alex, score.joshua) }); }, 'big')); }), {})));
      const glass = svg(150, 200, `<path d="M32 14h86c6 62-10 98-43 98S26 76 32 14z" fill="#fff" opacity=".55"/><path d="M30.500 46c17-7 28 6 45 0s28-6 44 0c-2 42-16 64-44.500 64S32 88 30.500 46z" fill="${w.color}"/><path d="M32 14h86c6 62-10 98-43 98S26 76 32 14zM75 112v62M44 180c8-7 54-7 62 0z" fill="none" stroke="#22142e" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M44 26c-1 20 2 38 9 52" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>`);
      const col = h('div.col', h('p', h('b', 'Look: '), w.look), h('p', h('b', 'Nose: '), w.nose), h('p', h('b', 'Taste: '), w.taste), list, note);
      cheat.go = () => { (list.children[order[i]] as HTMLElement).click(); (col.querySelector('.big') as HTMLElement).click(); };
      el.replaceChildren(h('h2', 'Blind tasting', h('small', txt` glass ${i + 1} of ${order.length}`)), h('div.art', glass, board()), col);
    };
    draw();
  });
}

/** Choose projects within a budget, judged by chance × value − cost */
export interface Project { name: string; cost: number; chance: number; value: number }
export async function invest(g: Game, budget: number, need: number, list: Project[]): Promise<number> {
  return g.panel((el, done) => {
    const on = new Set<number>(), rows = h('div.projects'), left = h('p.q'), note = h('p.note', txt`The board wants an expected profit of at least ${need} million. For each project: chance × value − cost.`); let shown = false; const ev = (p: Project) => p.chance * p.value - p.cost, spent = () => [...on].reduce((s, i) => s + list[i].cost, 0);
    const draw = () => { rows.replaceChildren(...list.map((p, i) => { const b = btn('', () => { if (on.has(i)) on.delete(i); else if (spent() + p.cost > budget) { play('bad'); note.textContent = tr('Not enough money left for that.'); } else on.add(i); draw(); }); b.append(h('b', p.name), h('span', txt`costs ${p.cost}, ${Math.round(p.chance * 100)}% chance, worth ${p.value}`), h('em', shown ? `${ev(p) >= 0 ? '+' : '−'}${num(Math.abs(ev(p)).toFixed(1))}` : '')); b.setAttribute('aria-pressed', String(on.has(i))); return b; })); left.textContent = txt`${budget - spent()} of ${budget} million euros left`; };
    const ok = btn('Present to the board', () => { const sum = [...on].reduce((s, i) => s + ev(list[i]), 0); if (sum >= need) { play('good'); done(sum); } else { g.oops(); shown = true; note.textContent = txt`Expected profit ${num(sum.toFixed(1))} million, too little. Joshua worked out each project for you, now find the best mix.`; draw(); } }, 'big');
    cheat.go = () => { on.clear(); for (const i of [0, 2, 3]) on.add(i); ok.click(); };
    el.className = 'wide'; el.replaceChildren(h('h2', 'Invest ten million', ' '), left, rows, h('div.foot', note, ok)); draw();
  });
}
