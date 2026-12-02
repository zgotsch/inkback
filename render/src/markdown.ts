import MarkdownIt from "markdown-it";
import type { Token } from "markdown-it";

export type InlineRun = {
  text: string;
  bold: boolean;
  italic: boolean;
  code: boolean;
};

export type Block =
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; runs: InlineRun[] }
  | { type: "paragraph"; runs: InlineRun[] }
  | { type: "code"; lang: string; lines: string[] }
  | { type: "list"; ordered: boolean; start: number; items: InlineRun[][] }
  | { type: "blockquote"; children: Block[] }
  | { type: "hr" }
  | { type: "blank" };

const md = new MarkdownIt({
  html: false,
  linkify: false,
  typographer: false, // keep deterministic ASCII punctuation
  breaks: false,
});

function inlineRuns(tokens: Token[] | null | undefined): InlineRun[] {
  if (!tokens || tokens.length === 0) return [];

  const runs: InlineRun[] = [];
  let bold = false;
  let italic = false;
  let code = false;

  const push = (text: string) => {
    if (!text) return;
    const last = runs[runs.length - 1];
    if (
      last &&
      last.bold === bold &&
      last.italic === italic &&
      last.code === code
    ) {
      last.text += text;
      return;
    }
    runs.push({ text, bold, italic, code });
  };

  for (const t of tokens) {
    switch (t.type) {
      case "text":
        push(t.content);
        break;
      case "code_inline":
        runs.push({ text: t.content, bold: false, italic: false, code: true });
        break;
      case "softbreak":
        push(" ");
        break;
      case "hardbreak":
        push("\n");
        break;
      case "strong_open":
        bold = true;
        break;
      case "strong_close":
        bold = false;
        break;
      case "em_open":
        italic = true;
        break;
      case "em_close":
        italic = false;
        break;
      case "link_open":
      case "link_close":
      case "image":
        // Links: render label text only (no URL chrome for e-ink pages).
        break;
      default:
        if (t.children) {
          for (const run of inlineRuns(t.children)) {
            push(run.text);
          }
        } else if (t.content) {
          push(t.content);
        }
        break;
    }
  }

  return runs;
}

function parseBlocks(tokens: Token[], start = 0, end = tokens.length): { blocks: Block[]; next: number } {
  const blocks: Block[] = [];
  let i = start;

  while (i < end) {
    const t = tokens[i];

    if (t.type === "heading_open") {
      const level = Number(t.tag.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6;
      const inline = tokens[i + 1];
      blocks.push({
        type: "heading",
        level,
        runs: inlineRuns(inline?.children ?? null),
      });
      i += 3; // open, inline, close
      continue;
    }

    if (t.type === "paragraph_open") {
      const inline = tokens[i + 1];
      blocks.push({
        type: "paragraph",
        runs: inlineRuns(inline?.children ?? null),
      });
      i += 3;
      continue;
    }

    if (t.type === "fence" || t.type === "code_block") {
      const raw = t.content.replace(/\n$/, "");
      blocks.push({
        type: "code",
        lang: (t.info || "").trim().split(/\s+/)[0] || "",
        lines: raw.length === 0 ? [""] : raw.split("\n"),
      });
      i += 1;
      continue;
    }

    if (t.type === "hr") {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    if (t.type === "blockquote_open") {
      let depth = 1;
      let j = i + 1;
      while (j < end && depth > 0) {
        if (tokens[j].type === "blockquote_open") depth += 1;
        if (tokens[j].type === "blockquote_close") depth -= 1;
        j += 1;
      }
      const inner = parseBlocks(tokens, i + 1, j - 1);
      blocks.push({ type: "blockquote", children: inner.blocks });
      i = j;
      continue;
    }

    if (t.type === "bullet_list_open" || t.type === "ordered_list_open") {
      const ordered = t.type === "ordered_list_open";
      const startNum = ordered ? Number(t.attrGet("start") || "1") : 1;
      const items: InlineRun[][] = [];
      let depth = 1;
      let j = i + 1;
      while (j < end && depth > 0) {
        const cur = tokens[j];
        if (cur.type === "bullet_list_open" || cur.type === "ordered_list_open") {
          depth += 1;
          j += 1;
          continue;
        }
        if (cur.type === "bullet_list_close" || cur.type === "ordered_list_close") {
          depth -= 1;
          j += 1;
          continue;
        }
        if (cur.type === "list_item_open" && depth === 1) {
          // Collect inline content of this top-level item (flatten nested for v1).
          let k = j + 1;
          let itemDepth = 1;
          const itemTokens: Token[] = [];
          while (k < end && itemDepth > 0) {
            if (tokens[k].type === "list_item_open") itemDepth += 1;
            if (tokens[k].type === "list_item_close") {
              itemDepth -= 1;
              if (itemDepth === 0) break;
            }
            itemTokens.push(tokens[k]);
            k += 1;
          }
          const runs: InlineRun[] = [];
          for (let m = 0; m < itemTokens.length; m++) {
            const it = itemTokens[m];
            if (it.type === "paragraph_open") {
              const inline = itemTokens[m + 1];
              runs.push(...inlineRuns(inline?.children ?? null));
            } else if (it.type === "inline") {
              // already handled via paragraph
            } else if (it.type === "fence" || it.type === "code_block") {
              if (runs.length) runs.push({ text: " ", bold: false, italic: false, code: false });
              runs.push({
                text: it.content.replace(/\n$/, ""),
                bold: false,
                italic: false,
                code: true,
              });
            }
          }
          items.push(runs.length ? runs : [{ text: "", bold: false, italic: false, code: false }]);
          j = k + 1;
          continue;
        }
        j += 1;
      }
      blocks.push({ type: "list", ordered, start: startNum, items });
      i = j;
      continue;
    }

    // Skip unknown / structural closers.
    i += 1;
  }

  return { blocks, next: i };
}

/** Parse markdown into a flat-ish block tree for layout. */
export function parseMarkdown(source: string): Block[] {
  const tokens = md.parse(source.replace(/^\uFEFF/, ""), {});
  return parseBlocks(tokens).blocks;
}
