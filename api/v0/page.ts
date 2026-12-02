import type { VercelRequest, VercelResponse } from "@vercel/node";
import fs from "node:fs";
import path from "node:path";
import { requireBearer } from "../_lib/auth";

/** Serve the in-repo grayscale fixture (1872×1404). Bearer required. */
export default function handler(
  req: VercelRequest,
  res: VercelResponse,
): void {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).json({ error: "method not allowed" });
    return;
  }

  if (!requireBearer(req, res)) {
    return;
  }

  const fixturePath = path.join(process.cwd(), "fixtures", "page.png");
  let png: Buffer;
  try {
    png = fs.readFileSync(fixturePath);
  } catch {
    res.status(500).json({ error: "fixture page.png missing" });
    return;
  }

  res.setHeader("Content-Type", "image/png");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "HEAD") {
    res.setHeader("Content-Length", String(png.length));
    res.status(200).end();
    return;
  }
  res.status(200).send(png);
}
