import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const sources = ['ragdoll-overhaul.js', 'backyard-scene.js', 'backyard-mode.js'];
const source = (await Promise.all(sources.map(name => readFile(path.join(root, 'scripts', name), 'utf8')))).join('\n');
const files = ['index.html', 'blacktop-knuckles.html'];
const begin = '/* BACKYARD_MODE_BEGIN */';
const end = '/* BACKYARD_MODE_END */';

for (const file of files) {
  const htmlPath = path.join(root, file);
  const html = await readFile(htmlPath, 'utf8');
  const match = html.match(/var _b="([A-Za-z0-9+/=]+)";/);
  if (!match) throw new Error(`Could not find encoded runtime in ${file}`);

  let runtime = Buffer.from(match[1], 'base64').toString('utf8');
  const oldStart = runtime.indexOf(begin);
  if (oldStart !== -1) {
    const oldEnd = runtime.indexOf(end, oldStart);
    if (oldEnd === -1) throw new Error(`Incomplete backyard-mode marker in ${file}`);
    const blockStart = oldStart > 0 && runtime[oldStart - 1] === '\n' ? oldStart - 1 : oldStart;
    let blockEnd = oldEnd + end.length;
    if (runtime[blockEnd] === '\n') blockEnd++;
    runtime = runtime.slice(0, blockStart) + '\n' + runtime.slice(blockEnd);
  }

  const anchor = /applyLang\(\);\s*\nrd\.setAnimationLoop\(loop\)/;
  if (!anchor.test(runtime)) throw new Error(`Could not find runtime injection point in ${file}`);
  const block = `${begin}\n${source}\n${end}\n`;
  runtime = runtime.replace(anchor, `applyLang();\n${block}rd.setAnimationLoop(loop)`);
  const encoded = Buffer.from(runtime, 'utf8').toString('base64');
  await writeFile(htmlPath, html.replace(match[1], encoded));
  console.log(`Embedded backyard mode in ${file}`);
}
