# inkback

Agent → reMarkable Paper Pure over Wi-Fi (no reMarkable cloud).

This repo holds the **first-slice Vercel stub**, a **standalone markdown→page renderer** (`render/`), and the **first-slice Qt Quick tablet app** (`tablet/`, Paper Pure / `tatsu` SDK **3.29.1.0**). The renderer is not wired into the stub or tablet path yet.

## First-slice stub

Serverless routes (HTTPS once deployed on Zach’s personal Vercel — **not deployed from this PR**):

| Method | Path | Auth | Behavior |
| --- | --- | --- | --- |
| `GET` | `/health` | none | `{"ok":true}` — Wi-Fi HTTPS probe |
| `GET` | `/v0/page` | Bearer | grayscale PNG fixture `1872×1404` |
| `POST` | `/v0/stroke` | Bearer | log stroke JSON → `201 {"received":true}` |

Bearer header: `Authorization: Bearer <token>`  
Env var: `INKBACK_BEARER_TOKEN` (see `.env.example`).

### Stroke retention

**Log-only for this slice.** Function `console.log` is the retention. We are **not** enabling Vercel Blob or KV/Redis here (no storage resources created; no spend). Hobby Blob has a free included quota, but wiring it requires creating a Blob store — deferred until Zach explicitly opts in.

### Local run

```bash
cp .env.example .env.local   # set INKBACK_BEARER_TOKEN
npm install
npx vercel dev
```

Then:

```bash
curl -sS http://localhost:3000/health
curl -sS -H "Authorization: Bearer $INKBACK_BEARER_TOKEN" -o page.png http://localhost:3000/v0/page
curl -sS -X POST -H "Authorization: Bearer $INKBACK_BEARER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"pageId":"fixture-1","tDeviceMs":0,"points":[{"x":10,"y":20,"p":0.5,"t":0}]}' \
  http://localhost:3000/v0/stroke
```

`vercel dev` may prompt to link a Vercel project — that is local-only; this PR does not deploy or create paid resources.

### Fixture

`fixtures/page.png` — plain 8-bit grayscale placeholder, **1872×1404**.

## Markdown → page renderer

Standalone module under [`render/`](./render/). Renders markdown to paginated **1404×1872** portrait **8-bit grayscale** PNGs (Paper Pure geometry; ~1.5in right handwriting gutter). Not connected to `/v0/page` or the tablet path.

```bash
npm install
npm run test:render
# intentional layout changes:
UPDATE_GOLDENS=1 npm run test:render
```

## Tablet app (first slice)

See [`tablet/README.md`](./tablet/README.md). Download the aarch64 binary from the **[Build tablet](https://github.com/zgotsch/inkback/actions/workflows/tablet.yml)** Actions artifact (`inkback_tablet-aarch64`) — no local SDK needed on Mac. Copy over USB SSH, stop `xochitl`, run with `QT_QUICK_BACKEND=epaper ./inkback_tablet -platform epaper`. Configure `INKBACK_BASE_URL` + `INKBACK_BEARER_TOKEN` (env or `/home/root/inkback.conf`).

## Out of scope (still)

Agent CLI, Done/return wiring, durable stroke store, production host after the gate. Vercel deploy remains Zach-operated.
