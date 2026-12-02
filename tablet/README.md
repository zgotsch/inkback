# inkback tablet (first slice)

Qt Quick app for reMarkable **Paper Pure** (`tatsu`), pinned to software **3.29.1.0**.

Slice scope only: `GET /health`, Bearer `GET /v0/page`, capture one stroke (best-effort), Bearer `POST /v0/stroke`. No Done/CLI/return path.

## SDK pin

| Item | Value |
| --- | --- |
| Device software | **3.29.1.0** |
| Product code name | `tatsu` (Paper Pure) |
| Toolchain | `remarkable-production-image-6.0.112-tatsu-public-x86_64-toolchain.sh` |
| Install path (cloud env) | `/opt/cursor/sdk/tatsu-3.29.1.0` |
| Env setup | `source …/environment-setup-cortexa55-remarkable-linux` |
| Target arch | `aarch64` / `cortexa55` |

## Configure URL + Bearer

Resolution order (later overrides earlier when set):

1. CMake defaults (`-DINKBACK_DEFAULT_BASE_URL=…`, `-DINKBACK_DEFAULT_BEARER_TOKEN=…`) — optional; prefer empty for device secrets.
2. Config file: `INKBACK_CONFIG` path, else `/home/root/inkback.conf`, else `./inkback.conf`  
   Keys: `base_url=…` and `bearer_token=…` (see `inkback.conf.example`).
3. Environment (wins): `INKBACK_BASE_URL`, `INKBACK_BEARER_TOKEN`.

Example on device:

```bash
export INKBACK_BASE_URL=https://YOUR_DEPLOYMENT.vercel.app
export INKBACK_BEARER_TOKEN='the-same-secret-as-vercel'
```

Or write `/home/root/inkback.conf` from the example file.

## Download aarch64 binary (Mac / no local SDK)

The `tatsu` SDK is Linux **x86_64** only. CI builds the device binary for you:

1. Open **[Build tablet](https://github.com/zgotsch/inkback/actions/workflows/tablet.yml)** → latest successful run (green check).  
   Or: **Actions** → **Build tablet** → pick a green run. You can also run **workflow_dispatch** (“Run workflow”) from that page.
2. At the bottom of the run page, download the **`inkback_tablet-aarch64`** artifact (zip).  
   Pattern: `https://github.com/zgotsch/inkback/actions/runs/<run_id>#artifacts` (Artifacts section on that run).
3. Unzip. You should have `inkback_tablet` and `inkback.conf.example`.

Artifacts are retained **90 days**. Re-run the workflow if the zip expired.

## Install + test on Paper Pure (Zach)

USB deploy only from your machine — agents do not SSH to the device.

1. **Connect USB** and confirm SSH: `ssh root@10.11.99.1`  
   (Password/key from Help → About → Copyrights and Licenses after developer mode.)
2. **Optional Wi-Fi SSH:** on device, `rm-ssh-over-wlan on` (still use Wi-Fi for HTTPS proofs; USB is fine for copy/run).
3. **Copy binary + config** (from the unzipped artifact directory):

   ```bash
   scp inkback_tablet root@10.11.99.1:/home/root/
   scp inkback.conf.example root@10.11.99.1:/home/root/inkback.conf
   # edit inkback.conf on device: base_url + bearer_token
   ssh root@10.11.99.1 'chmod +x /home/root/inkback_tablet'
   ```

4. **Stop the stock UI** (required so epaper QPA can own the display):

   ```bash
   ssh root@10.11.99.1
   systemctl stop xochitl
   ```

5. **Run** (from the device shell):

   ```bash
   cd /home/root
   # if not using inkback.conf:
   # export INKBACK_BASE_URL=https://YOUR_DEPLOYMENT.vercel.app
   # export INKBACK_BEARER_TOKEN='…'
   QT_QUICK_BACKEND=epaper ./inkback_tablet -platform epaper
   ```

6. **On device UI:**
   - **Health** → expect `{"ok":true}` (needs stub deployed / reachable over Wi-Fi).
   - **Fetch** → page PNG appears.
   - Draw **one** stroke with pen or finger on the page.
   - **Send** → expect `Stroke accepted (201)`.
   - Confirm the Vercel function log shows `inkback.stroke`.

7. **When done:** Ctrl-C the app, then `systemctl start xochitl`.

### Pen / pressure note

Public SDK docs: touch works out of the box; marker handling is “more involved” and not shown in the official Qt Quick example. The CSL `csl::marker::Manager` headers expose marker battery/firmware only, not tip samples. This slice captures strokes via Qt `MouseArea` pointer events (finger; stylus if the epaper QPA surfaces it) with `p: 1.0` when pressure is unavailable. Coordinates are window pixels over the fitted page image.

## Build locally (cloud / Linux x86_64 host)

Optional — only if you have the SDK on an x86_64 Linux host (not Mac):

```bash
# SDK already installed at /opt/cursor/sdk/tatsu-3.29.1.0 in the inkback cloud env
./tablet/build.sh
# binary: tablet/build/inkback_tablet
```

## Out of scope here

Vercel deploy, device SSH from agents, multi-page queue, Done/return path, agent CLI, markdown pipeline wiring.
