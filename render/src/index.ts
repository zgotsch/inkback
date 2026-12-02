import {
  DEFAULT_LAYOUT,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  type LayoutConfig,
} from "./constants";
import { layoutDocument } from "./layout";
import { parseMarkdown } from "./markdown";
import { paintPage } from "./paint";

export {
  DEFAULT_LAYOUT,
  DEVICE_PPI,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  pt,
  type LayoutConfig,
} from "./constants";
export type { Block, InlineRun } from "./markdown";
export { parseMarkdown } from "./markdown";

export type RenderOptions = {
  /** Override individual layout fields; unspecified keys keep defaults. */
  layout?: Partial<LayoutConfig>;
};

export type RenderedPage = {
  /** 0-based page index. */
  index: number;
  width: number;
  height: number;
  /** 8-bit grayscale PNG. */
  png: Buffer;
};

/**
 * Render markdown to paginated Paper Pure page PNGs (1404×1872, 8-bit gray).
 * Deterministic for a given markdown string + layout on the same platform.
 */
export function renderMarkdownToPages(
  markdown: string,
  options: RenderOptions = {},
): RenderedPage[] {
  const layout: LayoutConfig = { ...DEFAULT_LAYOUT, ...options.layout };
  const blocks = parseMarkdown(markdown);
  const pages = layoutDocument(blocks, layout);
  return pages.map((page) => ({
    index: page.index,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    png: paintPage(page, layout),
  }));
}
