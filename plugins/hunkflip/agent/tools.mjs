import { tool, str, pick, bool } from './schema.mjs';
import { plan, parsePatch, render } from '../src/core.js';
import { paginate } from '../src/story.js';
export const tools = [
  tool(
    'inspect_patch',
    'List changed paths, hunk offsets, line counts and scene feasibility from a unified diff. Does not edit files or execute patch content.',
    { patch: str('A Git unified text diff.', 800000) },
    ['patch'],
    ({ patch }) => {
      const hunks = parsePatch(patch, { recordOps: true });
      return {
        total: hunks.length,
        hunks: hunks.slice(0, 100).map((h, i) => {
          const counts = {
            index: i + 1,
            name: h.name,
            from: h.from,
            to: h.to,
            additions: h.ops.filter((x) => x[0] === '+').length,
            deletions: h.ops.filter((x) => x[0] === '-').length,
          };
          try {
            const pages = paginate(h);
            pages.forEach((page) => plan(page));
            return { ...counts, scenes: pages.length };
          } catch {
            return { ...counts, needsEditing: true };
          }
        }),
      };
    },
  ),
  tool(
    'plan_animation',
    'Plan a code transition, returning dimensions and change counts. Optional SVG contains both original code versions.',
    {
      before: str('Original code.', 10000, 0),
      after: str('Edited code.', 10000, 0),
      name: str('Display filename.', 120),
      theme: pick(['iris', 'cove', 'ember', 'ink'], 'Palette.'),
      includeSvg: bool('Explicitly include SVG source with both code versions.'),
    },
    ['before', 'after'],
    ({ before, after, name, theme, includeSvg }) => {
      const p = plan({ before, after, name });
      return {
        width: p.width,
        height: p.height,
        added: p.added,
        removed: p.removed,
        tracks: p.tracks.length,
        ...(includeSvg ? { svg: render(p, { theme }) } : {}),
      };
    },
    'Select a smaller change, at most 26 lines and 110 display columns per side.',
  ),
];
