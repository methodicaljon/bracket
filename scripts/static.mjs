// Produce the public local-only build. Never ship server configuration or credentials.
import { mkdir, copyFile, writeFile, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist');
await mkdir(join(output,'readers'),{recursive:true});
await mkdir(join(output,'artwork'),{recursive:true});
for (const file of [
  'studio.css','studio.js','manrope.woff2','Manrope-LICENSE.txt','manifest.webmanifest','sw.js',
  'icon-192.png','icon-512.png','icon-maskable-512.png',
  'artwork/raise.png','artwork/week.png','artwork/target.png','artwork/offer.png'
]) await copyFile(join(root,file),join(output,file));

for (const file of [
  'pdfjs-dist/legacy/build/pdf.min.mjs','pdfjs-dist/legacy/build/pdf.worker.min.mjs',
  'tesseract.js/dist/tesseract.min.js','tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js','@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'
]) await copyFile(join(root,'node_modules',file),join(output,'readers',basename(file)));

const html = await readFile(join(root,'index.html'),'utf8');
await writeFile(join(output,'index.html'),html.replace('<head>','<head>\n<meta name="robots" content="noindex,nofollow">'));
await writeFile(join(output,'config.js'),'window.BRACKET_CONFIG = {};\n');
