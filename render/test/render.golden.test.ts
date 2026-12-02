import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { PAGE_HEIGHT, PAGE_WIDTH, renderMarkdownToPages } from "../src/index";

const FIXTURES = path.join(__dirname, "fixtures");
const GOLDENS = path.join(__dirname, "goldens");
const UPDATE = process.env.UPDATE_GOLDENS === "1";

const DOCS = ["headings", "lists", "code-blocks", "rfc-style"] as const;

function pngMeta(buf: Buffer): { width: number; height: number; colorType: number; bitDepth: number } {
  assert.equal(buf.subarray(0, 8).toString("binary"), "\x89PNG\r\n\x1a\n");
  // IHDR is the first chunk.
  const ihdrLen = buf.readUInt32BE(8);
  assert.equal(ihdrLen, 13);
  assert.equal(buf.subarray(12, 16).toString("ascii"), "IHDR");
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25];
  return { width, height, bitDepth, colorType };
}

function goldenDir(name: string): string {
  return path.join(GOLDENS, name);
}

function writeGoldens(name: string, pages: Buffer[]): void {
  const dir = goldenDir(name);
  fs.mkdirSync(dir, { recursive: true });
  for (const existing of fs.readdirSync(dir)) {
    if (existing.endsWith(".png")) fs.unlinkSync(path.join(dir, existing));
  }
  pages.forEach((png, i) => {
    const file = path.join(dir, `page-${String(i + 1).padStart(3, "0")}.png`);
    fs.writeFileSync(file, png);
  });
  fs.writeFileSync(
    path.join(dir, "meta.json"),
    `${JSON.stringify({ pages: pages.length, width: PAGE_WIDTH, height: PAGE_HEIGHT }, null, 2)}\n`,
  );
}

describe("markdown → page golden suite", () => {
  for (const name of DOCS) {
    it(`${name}: paginated 8-bit grayscale PNGs match goldens`, () => {
      const md = fs.readFileSync(path.join(FIXTURES, `${name}.md`), "utf8");
      const pages = renderMarkdownToPages(md);
      assert.ok(pages.length >= 1, "expected at least one page");

      for (const page of pages) {
        assert.equal(page.width, PAGE_WIDTH);
        assert.equal(page.height, PAGE_HEIGHT);
        const meta = pngMeta(page.png);
        assert.equal(meta.width, PAGE_WIDTH);
        assert.equal(meta.height, PAGE_HEIGHT);
        assert.equal(meta.bitDepth, 8);
        assert.equal(meta.colorType, 0, "PNG must be 8-bit grayscale (color type 0)");
      }

      if (name === "rfc-style") {
        assert.ok(pages.length >= 2, "rfc-style fixture should paginate across multiple pages");
      }

      if (UPDATE) {
        writeGoldens(
          name,
          pages.map((p) => p.png),
        );
        return;
      }

      const dir = goldenDir(name);
      assert.ok(fs.existsSync(dir), `missing goldens for ${name}; run UPDATE_GOLDENS=1`);
      const expectedFiles = fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".png"))
        .sort();
      assert.equal(
        pages.length,
        expectedFiles.length,
        `page count mismatch for ${name}: got ${pages.length}, goldens ${expectedFiles.length}`,
      );

      pages.forEach((page, i) => {
        const expected = fs.readFileSync(path.join(dir, expectedFiles[i]));
        assert.ok(
          page.png.equals(expected),
          `pixel/bytes mismatch: ${name}/${expectedFiles[i]} (set UPDATE_GOLDENS=1 to refresh)`,
        );
      });
    });
  }

  it("is deterministic across two consecutive renders", () => {
    const md = fs.readFileSync(path.join(FIXTURES, "headings.md"), "utf8");
    const a = renderMarkdownToPages(md);
    const b = renderMarkdownToPages(md);
    assert.equal(a.length, b.length);
    for (let i = 0; i < a.length; i++) {
      assert.ok(a[i].png.equals(b[i].png), `page ${i} differed across runs`);
    }
  });
});
