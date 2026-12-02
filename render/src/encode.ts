import { PNG } from "pngjs";

/**
 * Encode RGBA pixel buffer as an 8-bit grayscale PNG.
 * Fixed filter + deflate settings keep bytes deterministic across runs.
 */
export function encodeGrayscalePng(
  rgba: Buffer,
  width: number,
  height: number,
): Buffer {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0, p = 0; i < width * height; i++, p += 4) {
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    data[p] = y;
    data[p + 1] = y;
    data[p + 2] = y;
    data[p + 3] = 255;
  }

  return PNG.sync.write(
    { width, height, data } as PNG,
    {
      colorType: 0,
      bitDepth: 8,
      deflateLevel: 9,
      deflateStrategy: 3,
      filterType: 0,
    },
  );
}
