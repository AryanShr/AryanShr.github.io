# aryanshr.github.io

My portfolio, live at https://aryanshr.github.io/. One page: home, about, a journey through eleven projects, skills, achievements and contact.

The journey is called **Here be robots**. It is one long sheet of map paper that unrolls as you scroll. Each of its eleven places is a project: the hurdle, what I did about it and what it taught me, and each one gives my robot a new part. I started out shooting robots in a college game. Now I build them.

- The plain résumé is [resume.html](https://aryanshr.github.io/resume.html), and it prints well.
- The places are made of paper. The projects, jobs, numbers and awards are real. The films of the five college projects show the real programs; the six of my work are illustrations with made-up data, because those systems are private. Client names are left out on purpose.
- RoboSlayer, my C game from 2022, can be played on the page. It is the original `main.c`, compiled with Emscripten.

## How it works

| Part | Where |
|---|---|
| Words | `index.html`, `resume.html` |
| Places on the map, their colours and the size of the sheet | `src/map.js` |
| Scroll, the walk, the unrolling | `src/app.js`, `src/view.js` |
| What moves in each chapter | `src/life.js`, `src/cast.js` |
| Demos: assembler, recommender, payments, questions, push check, anomaly score, drawing | `src/demos.js`, `src/lib/` |
| Renderer (WebGL2, no 3D library) | `src/engine.js` |
| Landscapes and models | `tools/world.mjs`, `tools/land.mjs`, `tools/cast.mjs` |
| Their light | `tools/bake.mjs`, `tools/trace.mjs` |

Every landscape starts as a function that gives a height for each point. It is cut into contour layers, the way a topographic map is, and each layer becomes a sheet of coloured card. A small path tracer then works out the light once in the mood of the chapter and once in plain daylight. Blank paper uses the second one, so the land can rise in white first and take on colour as the walk reaches it.

The small demos are real, if tiny: a two-pass SIC assembler, the genre recommender from my college project over the 2,400 best-known titles I scraped, and an Isolation Forest that trains in the tab on how the visitor moves. Nothing is stored or sent.

## Working on it

```
npm install
node tools/build.mjs --serve              # http://localhost:4173, rebuilds on save
node tools/bake.mjs --spp 24 --res 340    # quick light after changing a model
node tools/bake.mjs --spp 72 --res 896    # final light, about 20 minutes, cached per chapter
node tools/build.mjs                      # production build into assets/
node tools/extras.mjs                     # contour lines, overview pictures and the portrait
node tools/check.mjs                      # clicks through every demo, keyboard, phone and fallback (needs Edge)
```

Without WebGL, or with JavaScript off, the page shows the same words beside still pictures. Those come from `node tools/stills.mjs` while the dev server is running.

Earlier versions are kept as tags: `robots-only` (the journey as the whole site), `inside-job-v3` and `agent-swarm`.

Fonts: Yatra One by Catherine Leigh Schmidt, drawn from the signs on Mumbai's local trains, and Anek Latin by Ek Type, both under the SIL Open Font License.
