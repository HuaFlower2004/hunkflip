import { decorate } from '../src/decorate.js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { plan, render, snippets } from '../src/core.js';
import { compose, compileStory, renderStory } from '../src/story.js';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
mkdirSync('docs', { recursive: true });
// Inline the same modules the CLI tests. file:// needs neither imports nor a server.
const code = ['core', 'gif', 'story', 'app', 'board']
  .map((file) =>
    read('src/' + file + '.js')
      .replace(/^import .* from '\.\/(?:core|gif)\.js';$/gm, '')
      .replace(/^export /gm, ''),
  )
  .join('\n');
const html = read('src/page.html')
  .replace('/* css */', () => read('src/style.css'))
  .replace('/* js */', () => code.replace(/<\/script/gi, '<\\/script'));
writeFileSync('docs/index.html', decorate(html));
writeFileSync('examples/change.svg', render(plan(snippets[0])) + '\n');
const story = compose(snippets, { title: 'Three small refactors' });
story.scenes[0].caption = 'Start independent requests together';
story.scenes[1].caption = 'Build the list in one expression';
story.scenes[2].caption = 'Center grid items with one property';
writeFileSync('examples/story.json', JSON.stringify(story, null, 2) + '\n');
writeFileSync('examples/story.svg', renderStory(compileStory(story)) + '\n');
