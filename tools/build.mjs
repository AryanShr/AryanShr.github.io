// Bundles src/ into assets/. --serve watches and serves on http://localhost:4173
import * as esbuild from 'esbuild';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), nm = path.join(root, 'node_modules'), f = path.join(root, 'assets/fonts');
fs.mkdirSync(f, { recursive: true });
for (const [a, b] of [['@fontsource/yatra-one/files/yatra-one-latin-400-normal.woff2', 'yatra.woff2'], ['@fontsource-variable/anek-latin/files/anek-latin-latin-wght-normal.woff2', 'anek.woff2']]) fs.copyFileSync(path.join(nm, a), path.join(f, b));
// one version for every asset, so a deploy never mixes old and new files
function stamp() { const h = crypto.createHash('sha1'), dirs = ['assets/world', 'assets/data', 'assets/game']; for (const d of dirs) for (const x of fs.readdirSync(path.join(root, d)).sort()) h.update(fs.readFileSync(path.join(root, d, x))); return h.digest('hex').slice(0, 8); }
const opts = { absWorkingDir: root, entryPoints: { app: 'src/app.js', style: 'src/app.css', resume: 'src/resume.css' }, bundle: true, minify: true, format: 'esm', target: ['es2022', 'safari16.4'], outdir: 'assets', external: ['*.woff2', 'contours.svg'], logLevel: 'info', legalComments: 'none', define: { VERSION: JSON.stringify(process.argv.includes('--serve') ? '' : stamp()) } };
if (process.argv.includes('--serve')) { const c = await esbuild.context({ ...opts, sourcemap: 'inline', minify: false }); await c.watch(); const s = await c.serve({ servedir: root, port: 4173 }); console.log('http://localhost:' + s.port); }
else {
  await esbuild.build(opts);
  // stamp the pages, so returning visitors never pair new words with an old script
  const tag = (x) => crypto.createHash('sha1').update(fs.readFileSync(path.join(root, x))).digest('hex').slice(0, 8);
  for (const page of ['index.html', 'resume.html']) { const p = path.join(root, page); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/(?<!\.io\/)(assets\/(?:app\.js|style\.css|resume\.css|pair\.webp|(?:video|thumbs|stills)\/[\w-]+\.(?:mp4|webp)))(\?v=\w+)?/g, (_, f) => `${f}?v=${tag(f)}`).replace(/(assets\/world\/[\w-]+\.(?:bin|webp))(\?v=\w+)?/g, (_, f) => `${f}?v=${stamp()}`)); }
}
