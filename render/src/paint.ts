import { createCanvas } from "@napi-rs/canvas";
import { PAGE_HEIGHT, PAGE_WIDTH, type LayoutConfig } from "./constants";
import { cssFont, ensureFonts, FONT_FAMILY } from "./fonts";
import type { DrawnPage } from "./layout";
import { encodeGrayscalePng } from "./encode";

/** Rasterize a laid-out page to an 8-bit grayscale PNG buffer. */
export function paintPage(page: DrawnPage, layout: LayoutConfig): Buffer {
  ensureFonts();
  const canvas = createCanvas(PAGE_WIDTH, PAGE_HEIGHT);
  const ctx = canvas.getContext("2d");

  // Paper
  ctx.fillStyle = gray(layout.paperGray);
  ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

  // Rects (code backgrounds, hr, blockquote bars)
  for (const r of page.rects) {
    if (r.fillGray !== undefined) {
      ctx.fillStyle = gray(r.fillGray);
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    if (r.strokeGray !== undefined) {
      ctx.strokeStyle = gray(r.strokeGray);
      ctx.lineWidth = r.strokeWidth ?? 1;
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    }
  }

  // Text
  ctx.textBaseline = "alphabetic";
  for (const line of page.lines) {
    for (const run of line.runs) {
      ctx.font = cssFont(run.style);
      ctx.fillStyle = gray(run.gray >= 0 ? run.gray : layout.inkGray);
      ctx.fillText(run.text, run.x, line.y);
    }
  }

  // Page number centered in bottom margin
  if (page.pageNumber) {
    const style = {
      family: FONT_FAMILY.serif,
      size: layout.pageNumberSize,
      weight: 400 as const,
      italic: false,
    };
    ctx.font = cssFont(style);
    ctx.fillStyle = gray(layout.pageNumberGray);
    ctx.textAlign = "center";
    const y = PAGE_HEIGHT - layout.marginBottom / 2 + layout.pageNumberSize * 0.35;
    ctx.fillText(page.pageNumber, PAGE_WIDTH / 2, y);
    ctx.textAlign = "left";
  }

  const rgba = Buffer.from(ctx.getImageData(0, 0, PAGE_WIDTH, PAGE_HEIGHT).data);
  return encodeGrayscalePng(rgba, PAGE_WIDTH, PAGE_HEIGHT);
}

function gray(v: number): string {
  const g = Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${g},${g},${g})`;
}
