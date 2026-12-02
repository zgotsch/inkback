# inkback render

Standalone markdown → Paper Pure page renderer.

**Not wired** into the Vercel stub, tablet app, agent CLI, Done flow, or return path.

## Output

- Paginated **1872×1404** PNGs
- **8-bit grayscale** (PNG color type 0)
- Type/margins sized for **10.3in / 226ppi**
- Deterministic for a fixed input + layout on the same platform

## API

```ts
import { renderMarkdownToPages } from "./src/index";

const pages = renderMarkdownToPages(markdown);
// pages[i].png — Buffer of grayscale PNG
```

## Tests

From the repo root:

```bash
npm run test:render
```

Refresh golden PNGs after intentional layout changes:

```bash
UPDATE_GOLDENS=1 npm run test:render
```

## Layout defaults

See `src/constants.ts` (`DEFAULT_LAYOUT`). Fonts are vendored under `fonts/` (Noto Serif + JetBrains Mono, OFL).
