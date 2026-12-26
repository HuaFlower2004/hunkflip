import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { plan, render, snippets } from '../src/core.js';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
mkdirSync('docs', { recursive: true });
// Inline the same modules the CLI tests. file:// needs neither imports nor a server.
const code = ['core', 'gif', 'app']
  .map((file) => read('src/' + file + '.js').replace(/^export /gm, ''))
  .join('\n');
const html = read('src/page.html')
  .replace('/* css */', () => read('src/style.css'))
  .replace('/* js */', () => code.replace(/<\/script/gi, '<\\/script'));
writeFileSync('docs/index.html', html);
writeFileSync('examples/change.svg', render(plan(snippets[0])) + '\n');
