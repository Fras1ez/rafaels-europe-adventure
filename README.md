# Rafael's Europe Adventure

A 3D adventure game for phone (landscape) and laptop, built with Three.js, TypeScript and Vite.
Rafa from Venezuela studies in Clausthal-Zellerfeld, earns the German passport and founds an oil company in Vienna, while Jonas, a mean man in a suit, tries to stop him.

- `npm ci`, then `npm run dev`: play locally
- `npm run check`: type check
- `npm run build`: build into `dist/`
- `npm run single`: pack the whole game into one HTML file

`src/levels/` holds one file per level, `src/puzzles.ts` the puzzles, `src/engine.ts` the story and movement, `src/villain.ts` Jonas, `src/world.ts` the building kit.
Up to five players can save their progress (`src/save.ts`), only in their own browser. There is no server code.

## Deploy

GitHub Pages serves the branch `gh-pages`, which holds only the finished build. To update the game, commit to `main`, then run `npm run deploy`.
The address is https://fras1ez.github.io/rafaels-europe-adventure/. If it changes, update the `og:` links in `index.html`.

## Controls

- Phone: left thumb walks, dragging on the right looks around, the arrow jumps, the yellow button acts.
- Laptop: WASD or arrow keys, mouse drag, Space jumps, E acts, Shift walks slowly, P pauses.
