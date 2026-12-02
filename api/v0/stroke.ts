import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireBearer } from "../_lib/auth";

/**
 * Accept one stroke JSON body for the hello-world gate.
 *
 * Retention: request is logged to the function console and acknowledged with
 * 201. No Vercel Blob / KV / Redis — those need project storage resources we
 * are not creating in this slice. Durable persistence is deferred.
 */
export default function handler(
  req: VercelRequest,
  res: VercelResponse,
): void {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "method not allowed" });
    return;
  }

  if (!requireBearer(req, res)) {
    return;
  }

  const body = req.body;
  if (body === undefined || body === null || body === "") {
    res.status(400).json({ error: "expected JSON body" });
    return;
  }

  // Slice retention: log only (ephemeral). Do not enable Blob/KV here.
  console.log(
    JSON.stringify({
      type: "inkback.stroke",
      receivedAt: new Date().toISOString(),
      body,
    }),
  );

  res.status(201).json({ received: true });
}
