import type { VercelRequest, VercelResponse } from "@vercel/node";

/**
 * Require `Authorization: Bearer <INKBACK_BEARER_TOKEN>` on /v0/* routes.
 * Returns true when the request may proceed; otherwise writes the error response.
 */
export function requireBearer(
  req: VercelRequest,
  res: VercelResponse,
): boolean {
  const expected = process.env.INKBACK_BEARER_TOKEN;
  if (!expected) {
    res.status(500).json({
      error: "server misconfigured: INKBACK_BEARER_TOKEN unset",
    });
    return false;
  }

  const header = req.headers.authorization;
  if (typeof header !== "string") {
    res.status(401).json({ error: "unauthorized" });
    return false;
  }

  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match || match[1] !== expected) {
    res.status(401).json({ error: "unauthorized" });
    return false;
  }

  return true;
}
