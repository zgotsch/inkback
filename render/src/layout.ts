import { createCanvas } from "@napi-rs/canvas";
import {
  DEFAULT_LAYOUT,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  type LayoutConfig,
} from "./constants";
import { cssFont, ensureFonts, FONT_FAMILY, type TextStyle } from "./fonts";
import type { Block, InlineRun } from "./markdown";

export type DrawnRun = {
  text: string;
  x: number;
  style: TextStyle;
  gray: number;
};

export type DrawnLine = {
  y: number; // baseline y
  runs: DrawnRun[];
};

export type DrawnRect = {
  x: number;
  y: number;
  w: number;
  h: number;
  fillGray?: number;
  strokeGray?: number;
  strokeWidth?: number;
};

export type DrawnPage = {
  index: number;
  lines: DrawnLine[];
  rects: DrawnRect[];
  pageNumber: string;
};

type MeasureCtx = {
  measure: (text: string, style: TextStyle) => number;
  layout: LayoutConfig;
};

function makeMeasure(layout: LayoutConfig): MeasureCtx {
  ensureFonts();
  const canvas = createCanvas(1, 1);
  const ctx = canvas.getContext("2d");
  const cache = new Map<string, number>();

  return {
    layout,
    measure(text, style) {
      if (!text) return 0;
      const key = `${style.family}|${style.size}|${style.weight}|${style.italic ? 1 : 0}|${text}`;
      const hit = cache.get(key);
      if (hit !== undefined) return hit;
      ctx.font = cssFont(style);
      const w = ctx.measureText(text).width;
      cache.set(key, w);
      return w;
    },
  };
}

function runStyle(run: InlineRun, size: number, layout: LayoutConfig): TextStyle {
  if (run.code) {
    return {
      family: FONT_FAMILY.mono,
      size: Math.round(size * 0.92),
      weight: 400,
      italic: false,
    };
  }
  return {
    family: FONT_FAMILY.serif,
    size,
    weight: run.bold ? 700 : 400,
    italic: run.italic,
  };
}

function headingSize(level: number, layout: LayoutConfig): number {
  switch (level) {
    case 1:
      return layout.h1Size;
    case 2:
      return layout.h2Size;
    case 3:
      return layout.h3Size;
    default:
      return layout.h4Size;
  }
}

type Frag = { text: string; style: TextStyle };

function runsToFrags(runs: InlineRun[], size: number, layout: LayoutConfig): Frag[] {
  const out: Frag[] = [];
  for (const run of runs) {
    // Split on hard line breaks inside runs.
    const parts = run.text.split("\n");
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) out.push({ text: "\n", style: runStyle(run, size, layout) });
      if (parts[i]) out.push({ text: parts[i], style: runStyle(run, size, layout) });
    }
  }
  return out;
}

/** Greedy wrap of styled fragments into lines of DrawnRun (x relative to content left). */
function wrapFrags(
  frags: Frag[],
  maxWidth: number,
  measure: MeasureCtx["measure"],
): DrawnRun[][] {
  const lines: DrawnRun[][] = [];
  let current: DrawnRun[] = [];
  let x = 0;

  const commit = () => {
    lines.push(current);
    current = [];
    x = 0;
  };

  const pushWord = (word: string, style: TextStyle) => {
    if (!word) return;
    const w = measure(word, style);
    if (x > 0 && x + w > maxWidth) {
      commit();
    }
    // If a single word is wider than maxWidth, still place it (may clip).
    current.push({ text: word, x, style, gray: -1 }); // gray filled later
    x += w;
  };

  for (const frag of frags) {
    if (frag.text === "\n") {
      commit();
      continue;
    }

    // Tokenize into words and spaces, preserving spaces as their own pieces.
    const tokens = frag.text.split(/(\s+)/);
    for (const tok of tokens) {
      if (!tok) continue;
      if (/^\s+$/.test(tok)) {
        if (x === 0) continue; // skip leading space on a line
        const w = measure(tok, frag.style);
        if (x + w > maxWidth) {
          commit();
          continue;
        }
        current.push({ text: tok, x, style: frag.style, gray: -1 });
        x += w;
      } else {
        pushWord(tok, frag.style);
      }
    }
  }

  if (current.length || lines.length === 0) commit();
  // Drop a trailing empty line if we accidentally created one from trailing \n only... keep simple.
  return lines.filter((ln, idx) => ln.length > 0 || idx === 0);
}

type Cursor = {
  pages: DrawnPage[];
  page: DrawnPage;
  y: number; // top of next content (not baseline)
  contentLeft: number;
  contentRight: number;
  contentBottom: number;
  contentWidth: number;
  layout: LayoutConfig;
  measure: MeasureCtx["measure"];
  ink: number;
};

function newPage(index: number): DrawnPage {
  return { index, lines: [], rects: [], pageNumber: "" };
}

function ensureSpace(cur: Cursor, needed: number): void {
  if (cur.y + needed <= cur.contentBottom) return;
  finishPage(cur);
  cur.page = newPage(cur.pages.length);
  cur.pages.push(cur.page);
  cur.y = cur.layout.marginTop;
}

function finishPage(cur: Cursor): void {
  cur.page.pageNumber = String(cur.page.index + 1);
}

function addTextBlock(
  cur: Cursor,
  runs: InlineRun[],
  size: number,
  lineHeight: number,
  spacingBefore: number,
  spacingAfter: number,
  indentLeft = 0,
  firstLineExtraIndent = 0,
): void {
  if (spacingBefore) {
    ensureSpace(cur, spacingBefore + size * lineHeight);
    cur.y += spacingBefore;
  }

  const width = cur.contentWidth - indentLeft;
  const frags = runsToFrags(runs, size, cur.layout);
  const lines =
    firstLineExtraIndent > 0
      ? wrapWithFirstIndent(frags, width, firstLineExtraIndent, cur.measure)
      : wrapFrags(frags, width, cur.measure);

  const lh = size * lineHeight;
  for (let i = 0; i < lines.length; i++) {
    ensureSpace(cur, lh);
    const baseline = cur.y + size * 0.8;
    const x0 = cur.contentLeft + indentLeft + (i === 0 ? firstLineExtraIndent : 0);
    cur.page.lines.push({
      y: baseline,
      runs: lines[i].map((r) => ({
        ...r,
        x: x0 + r.x,
        gray: cur.ink,
      })),
    });
    cur.y += lh;
  }

  cur.y += spacingAfter;
}

function wrapWithFirstIndent(
  frags: Frag[],
  fullWidth: number,
  firstIndent: number,
  measure: MeasureCtx["measure"],
): DrawnRun[][] {
  // First line max = fullWidth - firstIndent; subsequent = fullWidth.
  // Implement by wrapping into a stream with changing max.
  const lines: DrawnRun[][] = [];
  let current: DrawnRun[] = [];
  let x = 0;
  let lineIndex = 0;
  const maxFor = () => (lineIndex === 0 ? fullWidth - firstIndent : fullWidth);

  const commit = () => {
    lines.push(current);
    current = [];
    x = 0;
    lineIndex += 1;
  };

  for (const frag of frags) {
    if (frag.text === "\n") {
      commit();
      continue;
    }
    const tokens = frag.text.split(/(\s+)/);
    for (const tok of tokens) {
      if (!tok) continue;
      if (/^\s+$/.test(tok)) {
        if (x === 0) continue;
        const w = measure(tok, frag.style);
        if (x + w > maxFor()) {
          commit();
          continue;
        }
        current.push({ text: tok, x, style: frag.style, gray: -1 });
        x += w;
      } else {
        const w = measure(tok, frag.style);
        if (x > 0 && x + w > maxFor()) commit();
        current.push({ text: tok, x, style: frag.style, gray: -1 });
        x += w;
      }
    }
  }
  if (current.length) commit();
  return lines.filter((l) => l.length > 0);
}

/**
 * Soft-wrap a single source line to fit `maxWidth`. Prefers breaks at spaces;
 * otherwise splits mid-token so mono text never spills past the content column.
 */
function wrapCodeLine(
  line: string,
  maxWidth: number,
  style: TextStyle,
  measure: MeasureCtx["measure"],
): string[] {
  if (!line) return [""];
  if (measure(line, style) <= maxWidth) return [line];

  const out: string[] = [];
  let remaining = line;
  while (remaining.length > 0) {
    if (measure(remaining, style) <= maxWidth) {
      out.push(remaining);
      break;
    }

    // Prefer the last space that still fits.
    let bestSpace = -1;
    let lo = 1;
    let hi = remaining.length;
    // Binary search the longest prefix that fits, then walk back to a space.
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (measure(remaining.slice(0, mid), style) <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    const fitLen = Math.max(1, lo);
    const prefix = remaining.slice(0, fitLen);
    const spaceAt = prefix.lastIndexOf(" ");
    if (spaceAt > 0) bestSpace = spaceAt;

    const cut = bestSpace > 0 ? bestSpace + 1 : fitLen; // include trailing space on this row when breaking on space
    out.push(remaining.slice(0, cut).replace(/\s+$/, "") || remaining.slice(0, fitLen));
    remaining = remaining.slice(cut);
  }
  return out.length ? out : [""];
}

function layoutBlocks(cur: Cursor, blocks: Block[], indent = 0): void {
  const L = cur.layout;

  for (const block of blocks) {
    switch (block.type) {
      case "heading": {
        const size = headingSize(block.level, L);
        addTextBlock(
          cur,
          block.runs,
          size,
          L.headingLineHeight,
          L.headingSpacingBefore,
          L.headingSpacingAfter,
          indent,
        );
        break;
      }
      case "paragraph": {
        addTextBlock(
          cur,
          block.runs,
          L.bodySize,
          L.bodyLineHeight,
          0,
          L.paragraphSpacing,
          indent,
        );
        break;
      }
      case "hr": {
        const h = L.hrThickness + L.hrSpacing * 2;
        ensureSpace(cur, h);
        cur.y += L.hrSpacing;
        cur.page.rects.push({
          x: cur.contentLeft + indent,
          y: cur.y,
          w: cur.contentWidth - indent,
          h: L.hrThickness,
          fillGray: L.hrGray,
        });
        cur.y += L.hrThickness + L.hrSpacing;
        break;
      }
      case "code": {
        const size = L.codeSize;
        const lh = size * L.codeLineHeight;
        const pad = L.codePadding;
        const boxX = cur.contentLeft + indent;
        const boxW = cur.contentWidth - indent;
        const innerW = Math.max(1, boxW - pad * 2);
        const style: TextStyle = {
          family: FONT_FAMILY.mono,
          size,
          weight: 400,
          italic: false,
        };

        // Soft-wrap long source lines so they stay inside the narrower column.
        const wrappedLines: string[] = [];
        for (const raw of block.lines) {
          wrappedLines.push(...wrapCodeLine(raw, innerW, style, cur.measure));
        }

        let lineIdx = 0;
        while (lineIdx < wrappedLines.length) {
          const available = cur.contentBottom - cur.y;
          const minBox = pad * 2 + lh;
          if (available < minBox) {
            ensureSpace(cur, minBox);
          }
          const availInner = cur.contentBottom - cur.y - pad * 2;
          const linesFit = Math.max(1, Math.floor(availInner / lh));
          const chunk = wrappedLines.slice(lineIdx, lineIdx + linesFit);
          const boxH = chunk.length * lh + pad * 2;
          const boxY = cur.y;
          cur.page.rects.push({
            x: boxX,
            y: boxY,
            w: boxW,
            h: boxH,
            fillGray: L.codeBlockBg,
            strokeGray: L.codeBlockBorder,
            strokeWidth: 1,
          });
          let ty = boxY + pad;
          for (const line of chunk) {
            const baseline = ty + size * 0.8;
            // Clip paint to the padded code box so any edge case cannot bleed into the gutter.
            cur.page.lines.push({
              y: baseline,
              runs: [{ text: line, x: boxX + pad, style, gray: cur.ink }],
            });
            ty += lh;
          }
          cur.y = boxY + boxH;
          lineIdx += chunk.length;
          if (lineIdx < wrappedLines.length) {
            // Continue on next page without extra spacing between chunks.
            finishPage(cur);
            cur.page = newPage(cur.pages.length);
            cur.pages.push(cur.page);
            cur.y = cur.layout.marginTop;
          } else {
            cur.y += L.codeBlockSpacing;
          }
        }
        break;
      }
      case "list": {
        const size = L.bodySize;
        const lh = size * L.bodyLineHeight;
        block.items.forEach((itemRuns, idx) => {
          const marker = block.ordered ? `${block.start + idx}.` : "•";
          const markerStyle: TextStyle = {
            family: FONT_FAMILY.serif,
            size,
            weight: 400,
            italic: false,
          };
          const markerW = cur.measure(marker, markerStyle);
          const markerCol = L.listIndent;
          const textIndent = markerCol + markerW + L.listMarkerGap;

          const width = cur.contentWidth - indent - textIndent;
          const frags = runsToFrags(itemRuns, size, L);
          const wrapped = wrapFrags(frags, width, cur.measure);

          for (let li = 0; li < wrapped.length; li++) {
            ensureSpace(cur, lh);
            const baseline = cur.y + size * 0.8;
            const lineRuns: DrawnRun[] = [];
            if (li === 0) {
              lineRuns.push({
                text: marker,
                x: cur.contentLeft + indent + markerCol,
                style: markerStyle,
                gray: cur.ink,
              });
            }
            const x0 = cur.contentLeft + indent + textIndent;
            for (const r of wrapped[li]) {
              lineRuns.push({
                ...r,
                x: x0 + r.x,
                gray: cur.ink,
              });
            }
            cur.page.lines.push({ y: baseline, runs: lineRuns });
            cur.y += lh;
          }
          cur.y += L.listItemSpacing;
        });
        cur.y += L.paragraphSpacing / 2;
        break;
      }
      case "blockquote": {
        ensureSpace(cur, L.bodySize * L.bodyLineHeight);
        const barX = cur.contentLeft + indent;
        const childIndent = indent + L.blockquoteIndent + L.blockquoteBarWidth + 8;
        const pageBefore = cur.page;
        const yBefore = cur.y;
        layoutBlocks(cur, block.children, childIndent);
        if (cur.page === pageBefore) {
          cur.page.rects.push({
            x: barX,
            y: yBefore,
            w: L.blockquoteBarWidth,
            h: Math.max(L.blockquoteBarWidth, cur.y - yBefore - L.paragraphSpacing),
            fillGray: L.blockquoteBarGray,
          });
        } else {
          // Multi-page: bar on the starting page through its content bottom.
          pageBefore.rects.push({
            x: barX,
            y: yBefore,
            w: L.blockquoteBarWidth,
            h: Math.max(L.blockquoteBarWidth, cur.contentBottom - yBefore),
            fillGray: L.blockquoteBarGray,
          });
        }
        cur.y += L.blockquoteSpacing;
        break;
      }
      case "blank":
        cur.y += L.paragraphSpacing;
        break;
      default:
        break;
    }
  }
}

export function layoutDocument(
  blocks: Block[],
  layout: LayoutConfig = { ...DEFAULT_LAYOUT },
): DrawnPage[] {
  const m = makeMeasure(layout);
  const contentLeft = layout.marginLeft;
  const contentRight = PAGE_WIDTH - layout.marginRight;
  const contentBottom = PAGE_HEIGHT - layout.marginBottom;
  const contentWidth = contentRight - contentLeft;

  const first = newPage(0);
  const cur: Cursor = {
    pages: [first],
    page: first,
    y: layout.marginTop,
    contentLeft,
    contentRight,
    contentBottom,
    contentWidth,
    layout,
    measure: m.measure,
    ink: layout.inkGray,
  };

  if (blocks.length === 0) {
    // Still emit one blank page.
    finishPage(cur);
    return cur.pages;
  }

  layoutBlocks(cur, blocks);
  finishPage(cur);
  return cur.pages;
}
