import type { VercelRequest, VercelResponse } from "@vercel/node";

/** Open probe for gate 2 (Wi-Fi HTTPS). No Bearer required. */
export default function handler(
  req: VercelRequest,
  res: VercelResponse,
): void {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).json({ error: "method not allowed" });
    return;
  }

  res.status(200).json({ ok: true });
}
