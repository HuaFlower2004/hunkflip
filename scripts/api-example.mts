import { compose, compileStory, renderStory, snippets } from 'hunkflip';
const model = compileStory(compose(snippets, { seconds: 3, theme: 'cove' }));
console.log(renderStory(model).length);
