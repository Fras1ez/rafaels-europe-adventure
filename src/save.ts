/** Progress of up to five players, kept only in this browser */
export interface Player { name: string; stars: Record<string, number>; open: boolean; last: number; company?: { name: string; color: string; sign: string } }
export const SLOTS = 5, NAME = 14, KEY = 'rafael';
interface Data { players: (Player | null)[]; mute: boolean; lang: 'en' | 'es' }

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const tidy = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME);
export const newPlayer = (name: string): Player => ({ name: tidy(name), stars: {}, open: false, last: Date.now() });

/** Saved data can be old, damaged or from another version, so everything is checked */
function player(v: unknown): Player | null {
  const o = obj(v), p = newPlayer(tidy(o.name)); if (!p.name) return null;
  for (const [k, n] of Object.entries(obj(o.stars))) if (typeof n === 'number' && n >= 1 && n <= 3) p.stars[k] = Math.floor(n);
  p.open = o.open === true; p.last = typeof o.last === 'number' ? o.last : 0; const c = obj(o.company);
  if (typeof c.name === 'string' && c.name.trim() && typeof c.sign === 'string' && typeof c.color === 'string' && /^#[0-9a-f]{6}$/i.test(c.color)) p.company = { name: c.name.slice(0, 22), color: c.color, sign: c.sign.slice(0, 2) };
  return p;
}
function read(): Data {
  let o: Record<string, unknown> = {}; try { o = obj(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* private mode or damaged */ }
  const list = Array.isArray(o.players) ? o.players : [], players = Array.from({ length: SLOTS }, (_, i) => player(list[i]));
  // Versions before 0.3 knew one player without a name
  if (!Array.isArray(o.players)) { const old = player({ ...o, name: 'Player 1' }); if (old && (old.open || Object.keys(old.stars).length)) players[0] = old; }
  return { players, mute: o.mute === true, lang: o.lang === 'es' ? 'es' : 'en' };
}
const write = (d: Data) => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } };

export const saved = read();
/** False if this browser does not let the game save anything */
export const canSave = write(saved);
/** Saves one slot. The others are read again first, so a second open tab does not undo anyone's progress. */
export function saveSlot(i: number, p: Player | null) { saved.players[i] = p; if (canSave) { const now = read(); now.players[i] = p; now.mute = saved.mute; now.lang = saved.lang; saved.players = now.players; write(now); } }
export function saveMute(mute: boolean) { saved.mute = mute; if (canSave) write({ ...read(), mute }); }
export function saveLang(lang: Data['lang']) { saved.lang = lang; if (canSave) write({ ...read(), lang }); }
/** Brings in what another tab has saved */
export function refresh() { if (canSave) saved.players = read().players; }
