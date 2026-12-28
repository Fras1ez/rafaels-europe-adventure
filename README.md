# Rafael's Europe Adventure

A 3D adventure game for phone (landscape) and laptop, built with Three.js, TypeScript and Vite.
Rafa from Venezuela studies in Clausthal-Zellerfeld, earns the German passport and founds an oil company in Vienna, while Jonas, a mean man in a suit, tries to stop him.

- `npm ci`, then `npm run dev`: play locally
- `npm run check`: type check
- `npm run build`: build into `dist/`
- `npm run single`: pack the whole game into one HTML file

`src/levels/` holds one file per level, `src/puzzles.ts` the puzzles, `src/engine.ts` the story and movement, `src/villain.ts` Jonas, `src/world.ts` the building kit.
Up to five players can save their progress (`src/save.ts`), only in their own browser. There is no server code.

## Languages

The game is written in English. `src/es.ts` lists the Spanish text for every English one; texts that are missing there appear in English. `src/lang.ts` does the look-up: `tr('text')`, or txt`${n} of 4` for texts with values. Conversations, tasks, buttons and signs are looked up on their own, so a new text usually only needs a line in `src/es.ts`. If you change an English text, change its line there too. The language is chosen on the title screen or the map and saved in the browser.

## Deploy

GitHub Pages serves the branch `gh-pages`, which holds only the finished build. To update the game, commit to `main`, then run `npm run deploy`.
The address is https://fras1ez.github.io/rafaels-europe-adventure/. If it changes, update the `og:` links in `index.html`.

## Controls

- Phone: left thumb walks, dragging on the right looks around, the arrow jumps, the yellow button acts.
- Laptop: WASD or arrow keys, mouse drag, Space jumps, E acts, Shift walks slowly, P pauses.
