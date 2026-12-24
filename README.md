# aryanshr.github.io

**Inside Job**: a résumé you break into. Scrolling lowers a burglar down a cutaway bank, one floor per system I have built, and each floor tries to catch you. Live at https://aryanshr.github.io/

- The plain version is [resume.html](https://aryanshr.github.io/resume.html), and it prints well.
- The bank is fictional and its demos are toys built for the page. The jobs, numbers and awards are real. Client names are left out on purpose.

## How it works

| Part | Where |
|---|---|
| Words | `index.html`, `resume.html` |
| Scroll, camera, page colour | `src/app.js`, `src/view.js` |
| What moves on each floor | `src/floors.js`, `src/burglar.js` |
| Demos: device check, one-payout button, anomaly score, lookup, push check | `src/demos.js`, `src/lib/` |
| Renderer (WebGL2, no 3D library) | `src/engine.js` |
| Models and their light | `tools/rooms.mjs`, `tools/parts.mjs`, `tools/bake.mjs`, `tools/trace.mjs` |

The rooms are modelled in code. A small path tracer works out the light at every vertex twice, once with the lamps on and once with them off, and the page blends the two. That is why the torch works and why a whole floor is a single draw call.

The anomaly score is a real Isolation Forest. It trains in the tab on how the visitor moves and scrolls. Nothing is stored or sent.

## Working on it

```
npm install
node tools/build.mjs --serve     # http://localhost:4173, rebuilds on save
node tools/bake.mjs --spp 200    # only after changing tools/rooms.mjs or tools/parts.mjs
node tools/build.mjs             # production build into assets/
node tools/check.mjs             # clicks through every demo, keyboard, phone and fallback (needs Edge)
```

Without WebGL, or with JavaScript off, the page shows the same words beside still pictures. Those come from `node tools/stills.mjs` while the dev server is running.

Fonts: Rozha One by Indian Type Foundry and Anek Latin by Ek Type, both under the SIL Open Font License.
