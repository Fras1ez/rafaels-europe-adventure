import { es } from './es';
import { saved } from './save';

export type Lang = 'en' | 'es';
/** The game is written in English; every other language is a list from the English text to its own (src/es.ts) */
const LISTS: Record<Lang, Record<string, string> | null> = { en: null, es };
export const LANGS: [Lang, string][] = [['en', 'English'], ['es', 'Español']];

/** Text in the chosen language. Anything that is not in the list, such as names and texts already translated, stays as it is */
export const tr = (text: string): string => LISTS[saved.lang]?.[text] ?? text;
/** The same for texts with values in them: txt`${n} of 4 planks` is listed as "{0} of 4 planks" */
export const txt = (parts: TemplateStringsArray, ...values: (string | number)[]): string =>
  tr(parts.reduce((s, p, i) => `${s}{${i - 1}}${p}`)).replace(/\{(\d)\}/g, (_, i) => String(values[+i]));
/** Number as the language writes it: 1.5 or 1,5 */
export const num = (n: number | string): string => (saved.lang === 'es' ? String(n).replace('.', ',') : String(n));
/** Fixed texts of the page itself */
export function translatePage() {
  document.documentElement.lang = saved.lang; document.title = tr('Rafael’s Europe Adventure');
  for (const e of document.querySelectorAll<HTMLElement>('[data-tr]')) e.textContent = tr(e.dataset.tr!);
  for (const e of document.querySelectorAll<HTMLElement>('[data-tr-label]')) e.setAttribute('aria-label', tr(e.dataset.trLabel!));
}
