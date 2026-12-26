# Contributing to Hunkflip

The smallest useful change usually starts with a failing example. Good areas for contributions include patch parsing, syntax highlighting, animation, GIF encoding.

## Local loop

Use Node.js 20 or newer and Git. No dependency install is required.

```sh
npm test
npm run build
git diff --check
```

- Work in `src/`, `cli.js` and `test/`. Keep generated `docs/index.html` in sync with the sources. Include changes to generated examples in the same pull request.
- Keep the offline experience intact. Open the built file directly in a browser, try a narrow viewport, and check English and Chinese labels.
- For rendering changes, include a tiny synthetic before/after pair and the affected export format. Compare the same instant in the SVG and canvas renderers. Verify GIF exports in a separate viewer.
- Use synthetic examples. Avoid personal paths, repository secrets and raw production data in issues, tests and screenshots.
- For style-only changes, follow `.prettierrc.json`. Explain any new runtime dependency before introducing it.

For pull requests, install the pinned development tools with `npm ci --ignore-scripts`. Run `npm run test:types`, then `npm run test:browser` with Chrome installed. The browser checks use local fixtures and include automated axe scans. They do not replace a manual keyboard or assistive technology review.

Contributions are distributed under the [MIT license](LICENSE).
