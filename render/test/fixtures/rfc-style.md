# RFC 0000: Inkback Page Render Protocol

```
Network Working Group                                        Z. Gotsch
Request for Comments: 0000                               Independent
Category: Experimental                                   December 2026
```

## Status of This Memo

This document specifies an experimental protocol for the Inkback
system, and requests discussion and suggestions for improvements.
Distribution of this memo is unlimited.

## Abstract

This memo describes a deterministic markdown-to-page rendering
pipeline for a 10.3-inch 226ppi grayscale display. Input is UTF-8
markdown. Output is an ordered sequence of 1872 by 1404 8-bit
grayscale PNG images suitable for epaper presentation.

## 1. Introduction

Agents produce documents in markdown. Human reviewers annotate those
documents on a tablet. Between those two worlds sits a renderer that
must paginate prose, lists, and code without depending on a browser
engine or a network font service.

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT",
"SHOULD", "SHOULD NOT", "RECOMMENDED", "MAY", and "OPTIONAL" in this
document are to be interpreted as described in RFC 2119.

## 2. Terminology

**Page** — a single raster image with a fixed pixel geometry of 1872
pixels in width and 1404 pixels in height.

**Run** — a contiguous span of characters sharing one text style
(family, size, weight, slant).

**Block** — a structural unit derived from markdown (heading,
paragraph, list, fenced code, rule, or quotation).

## 3. Geometry

### 3.1. Physical Mapping

At 226 pixels per inch, the logical page maps to approximately 8.28
by 6.21 inches. Margins, type sizes, and line heights SHOULD be chosen
so that a body size near eleven print points remains readable at
arm's length on the target device.

### 3.2. Coordinate System

The origin is the top-left corner of the page. The positive x axis
extends right; the positive y axis extends down. Text baselines are
expressed in the same coordinate system.

## 4. Rendering Requirements

1. Rendering MUST be deterministic for a fixed markdown input and
   layout configuration on a given platform architecture.
2. Output PNGs MUST be 8-bit grayscale (not RGB or RGBA).
3. Vendored fonts MUST be used; system fonts MUST NOT be required at
   runtime for the golden paths covered by this suite.
4. HTML embedded in markdown MUST be ignored or treated as plain text;
   raw HTML is out of scope for this revision.

## 5. Markdown Subset

The renderer supports CommonMark-oriented constructs used in agent
docs:

- ATX headings levels 1 through 4 (deeper levels share level-4 style)
- Paragraphs with emphasis, strong emphasis, and inline code
- Bullet and ordered lists
- Fenced code blocks
- Thematic breaks
- Block quotations

Nested lists beyond one level MAY be flattened. Tables, footnotes,
and raw HTML are deferred.

## 6. Code Example

A minimal TypeScript sketch of the public surface:

```ts
import { renderMarkdownToPages } from "./index";

const pages = renderMarkdownToPages("# Hello\n\nWorld");
for (const page of pages) {
  // page.png is an 8-bit grayscale PNG Buffer
  console.log(page.index, page.width, page.height, page.png.byteLength);
}
```

## 7. Pagination Algorithm

Blocks are laid out top to bottom inside the content box defined by
the margins. When the next block (or the next line within a block)
would cross the bottom content edge, the renderer advances to a new
page and continues. Fenced code blocks that exceed one page are split
across pages with continuing background panels.

Widow and orphan control is OPTIONAL in this revision. Soft
hyphenation is not performed; wrapping occurs at whitespace.

## 8. Security Considerations

Markdown is treated as untrusted text. The renderer MUST NOT execute
embedded scripts, fetch remote images, or interpret HTML. Link URLs
are not drawn; only link labels (when present as text) appear.

## 9. IANA Considerations

This document has no IANA actions.

## 10. References

### 10.1. Normative References

**RFC 2119** Bradner, S., "Key words for use in RFCs to Indicate
Requirement Levels", BCP 14, RFC 2119, March 1997.

**CommonMark** CommonMark Spec, latest stable.

### 10.2. Informative References

**Paper Pure** reMarkable Paper Pure device documentation (developer
mode / Qt Quick), proprietary.

## Appendix A. Long Paragraph Stress

This appendix exists to force additional page breaks so golden tests
exercise multi-page output. The following paragraph is deliberately
verbose. Lorem-free prose describes the same ideas repeatedly so that
line wrapping stays realistic for technical English without relying on
placeholder Latin. Deterministic pagination means that inserting or
removing a single word near the top of this section can shift every
subsequent page break; golden images therefore pin both content and
geometry. Reviewers annotating on device will see one physical page at
a time, so page numbers in the bottom margin provide orientation when
a document spans many screens. The renderer keeps page numbering
simple: Arabic numerals centered in the bottom margin, drawn in a
lighter gray than body ink so they remain secondary to the prose.
Further sentences continue the cadence until the layout crosses at
least one additional page boundary beyond the main sections above,
which is enough for the golden suite to assert that page indices are
stable and that grayscale encoding remains eight-bit throughout the
stack from canvas pixels through PNG filter bytes. End of appendix.
