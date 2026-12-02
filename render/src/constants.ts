/** Paper Pure approved page size (4:3 portrait), 226ppi physical mapping. */
export const PAGE_WIDTH = 1404;
export const PAGE_HEIGHT = 1872;
export const DEVICE_PPI = 226;

/** Convert CSS/print points to device pixels at Paper Pure PPI. */
export function pt(points: number): number {
  return (points * DEVICE_PPI) / 72;
}

/**
 * Default layout — portrait reading column with a wide right handwriting gutter.
 * Taste-sensitive; listed in the PR for Zach to tune.
 */
export const DEFAULT_LAYOUT = {
  marginLeft: Math.round(pt(36)), // 0.5"
  marginRight: Math.round(pt(108)), // 1.5" handwriting gutter (~339px @ 226ppi)
  marginTop: Math.round(pt(36)), // 0.5"
  marginBottom: Math.round(pt(36)),

  bodySize: Math.round(pt(11)),
  bodyLineHeight: 1.45,
  paragraphSpacing: Math.round(pt(8)),

  h1Size: Math.round(pt(22)),
  h2Size: Math.round(pt(16)),
  h3Size: Math.round(pt(13)),
  h4Size: Math.round(pt(12)),
  headingLineHeight: 1.25,
  headingSpacingBefore: Math.round(pt(14)),
  headingSpacingAfter: Math.round(pt(8)),

  codeSize: Math.round(pt(9.5)),
  codeLineHeight: 1.35,
  codePadding: Math.round(pt(10)),
  codeBlockRadius: 0, // square for e-ink clarity
  codeBlockBg: 235, // light gray (0=black, 255=white)
  codeBlockBorder: 180,
  codeBlockSpacing: Math.round(pt(10)),

  listIndent: Math.round(pt(18)),
  listMarkerGap: Math.round(pt(8)),
  listItemSpacing: Math.round(pt(4)),

  blockquoteIndent: Math.round(pt(14)),
  blockquoteBarWidth: 4,
  blockquoteBarGray: 160,
  blockquoteSpacing: Math.round(pt(8)),

  hrThickness: 2,
  hrGray: 170,
  hrSpacing: Math.round(pt(12)),

  /** Near-black ink on white paper (e-ink friendly, not pure 0). */
  inkGray: 18,
  paperGray: 255,

  pageNumberSize: Math.round(pt(9)),
  pageNumberGray: 110,
} as const;

export type LayoutConfig = { [K in keyof typeof DEFAULT_LAYOUT]: number };
