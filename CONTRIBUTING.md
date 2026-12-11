# Contributing

## Setup

```bash
npm install
npm test
npm run dist
```

`npm run dist` builds `publish/io.github.ivanagyro.joplin-plugin-pangu.jpl`; install it via Settings → Plugins → gear icon → Install from file. Every push and PR also builds a `.jpl`: open the run under **Actions** and download the artifact.

## Layout

- `src/index.ts`: settings, command, toolbar button, confirmation dialog
- `src/contentScripts/markdownIt.ts`: viewer (CSS or pangu.js)
- `src/contentScripts/codeMirror.ts`: editor read/write (one undoable transaction) and editor spacing
- `src/lib/editorAutospace.ts`: editor gaps from the Markdown syntax tree
- `src/lib/markdownSpacing.ts`: Markdown-aware writing
- `src/lib/tokenSpacing.ts`: viewer logic, including the `replace` emulation
- `src/lib/eastAsianSpacing*.ts`: UTR #59 character classes (same as Chromium)
- `src/lib/spacingCore.ts`, `src/lib/textDiff.ts`: shared helpers, minimal diff (keeps the cursor)
- `test/`: tests; `test/remarkOracle.test.ts` is described below

## Design notes

- **Where Chromium adds a gap**: [UTR #59](https://www.unicode.org/reports/tr59/) classes W (CJK), N (letters, digits), C (`\ @ % & ! # , . : ; ?`) and O (others). A gap goes between W and N. C counts as N only if the block's `lang` is Chinese. The viewer is an iframe without `lang`, so the plugin sets the same `lang` as Joplin's UI to match the editor.
- **`replace` emulation**: Chromium only supports `normal`, so the viewer removes the space where Chromium would add a gap and outputs `text-autospace: normal`.
- **Editor gaps are computed by the plugin**: Joplin hides Markdown marks with decorations, and CodeMirror puts an `<img>` next to them, which blocks Chromium's autospace (and visible marks such as `*` are not N). The plugin looks through marks in the syntax tree and adds margins outside them. Chromium's own autospace is turned off in the editor to avoid doubling.
- **Writing**: pangu doesn't know Markdown, so `markdownSpacing.ts` parses it and gives only plain text to pangu. Each line is re-parsed afterwards; if the structure changed, it falls back to a more conservative result, and finally leaves the line unchanged.

## Parser tests

`test/remarkOracle.test.ts` parses Markdown before and after processing with unified + remark-parse (remark-gfm, remark-math, remark-frontmatter) and checks that the structure is unchanged, spaces are complete, and the result is idempotent, on hand-written and random documents. More documents or another seed:

```bash
ORACLE_DOCS=20000 ORACLE_SEED=7 npm test
```

## Releasing (maintainers)

Bump `version` in `package.json` and `src/manifest.json` (`npm run updateVersion` adds 1 to the last digit) and merge to `main`. CI publishes to npm and creates a GitHub release when the version is new.
