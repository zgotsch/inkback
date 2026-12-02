import { GlobalFonts } from "@napi-rs/canvas";
import path from "node:path";

const FONT_DIR = path.join(__dirname, "..", "fonts");

/**
 * Distinct family names per face.
 * @napi-rs/canvas does not reliably select weight/style within one family name
 * when multiple files are registered under the same family.
 */
export const FONT_FACE = {
  serifRegular: "InkbackSerifRegular",
  serifBold: "InkbackSerifBold",
  serifItalic: "InkbackSerifItalic",
  serifBoldItalic: "InkbackSerifBoldItalic",
  monoRegular: "InkbackMonoRegular",
  monoBold: "InkbackMonoBold",
} as const;

let registered = false;

/** Register vendored fonts once. Deterministic paths — no system font fallback. */
export function ensureFonts(): void {
  if (registered) return;

  const faces: Array<{ file: string; name: string }> = [
    { file: "NotoSerif-Regular.ttf", name: FONT_FACE.serifRegular },
    { file: "NotoSerif-Bold.ttf", name: FONT_FACE.serifBold },
    { file: "NotoSerif-Italic.ttf", name: FONT_FACE.serifItalic },
    { file: "NotoSerif-BoldItalic.ttf", name: FONT_FACE.serifBoldItalic },
    { file: "JetBrainsMono-Regular.ttf", name: FONT_FACE.monoRegular },
    { file: "JetBrainsMono-Bold.ttf", name: FONT_FACE.monoBold },
  ];

  for (const face of faces) {
    const ok = GlobalFonts.registerFromPath(path.join(FONT_DIR, face.file), face.name);
    if (!ok) {
      throw new Error(`Failed to register font: ${face.file}`);
    }
  }

  registered = true;
}

export type TextStyle = {
  family: string;
  size: number;
  weight: 400 | 700;
  italic: boolean;
};

export function resolveFamily(style: Pick<TextStyle, "family" | "weight" | "italic">): string {
  // `family` is a logical role: serif | mono
  if (style.family === "mono") {
    return style.weight === 700 ? FONT_FACE.monoBold : FONT_FACE.monoRegular;
  }
  if (style.italic && style.weight === 700) return FONT_FACE.serifBoldItalic;
  if (style.italic) return FONT_FACE.serifItalic;
  if (style.weight === 700) return FONT_FACE.serifBold;
  return FONT_FACE.serifRegular;
}

export function cssFont(style: TextStyle): string {
  // Weight/italic already baked into the registered face name.
  return `${style.size}px "${resolveFamily(style)}"`;
}

export const FONT_FAMILY = {
  serif: "serif",
  mono: "mono",
} as const;
