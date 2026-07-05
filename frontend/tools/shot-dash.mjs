/**
 * Dashboard screenshots — drives the demo dashboard (?demo=1) for both products
 * (?product=cerbere|chronos) at desktop + mobile widths, and opens a create modal.
 *
 * Usage: build first (`yarn expo export --platform web`), then:
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/shot-dash.mjs
 */
import { createServer } from "http";
import { readFile } from "fs/promises";
import { existsSync, mkdirSync } from "fs";
import { extname, join } from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const DIST = join(process.cwd(), process.env.DIST_DIR || "dist");
const OUT = join(process.cwd(), process.env.OUT_DIR || "screenshots");
const PORT = 4601;

const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".ttf": "font/ttf",
  ".woff": "font/woff", ".woff2": "font/woff2", ".map": "application/json",
};

function serve() {
  return createServer(async (req, res) => {
    try {
      const url = decodeURIComponent((req.url || "/").split("?")[0]);
      let file = join(DIST, url);
      if (!existsSync(file) || url === "/") file = join(DIST, "index.html");
      if (!existsSync(file)) file = join(DIST, "index.html");
      const body = await readFile(file);
      res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
      res.end(body);
    } catch (e) {
      res.writeHead(500); res.end(String(e));
    }
  });
}

const SHOTS = [
  { name: "dash-cerbere-desktop", width: 1280, height: 1000, query: "?demo=1&product=cerbere" },
  { name: "dash-cerbere-mobile", width: 390, height: 844, query: "?demo=1&product=cerbere" },
  { name: "dash-chronos-desktop", width: 1280, height: 1000, query: "?demo=1&product=chronos" },
  { name: "dash-chronos-mobile", width: 390, height: 844, query: "?demo=1&product=chronos" },
  { name: "dash-create-modal", width: 390, height: 900, query: "?demo=1&product=cerbere&modal=create", modal: true },
  { name: "dash-create-modal-chronos", width: 390, height: 900, query: "?demo=1&product=chronos&modal=create", modal: true },
];

async function main() {
  if (!existsSync(DIST)) {
    console.error("dist/ introuvable — lance d'abord `yarn expo export --platform web`.");
    process.exit(1);
  }
  mkdirSync(OUT, { recursive: true });
  const server = serve();
  await new Promise((r) => server.listen(PORT, r));

  const browser = await chromium.launch({ headless: true });
  for (const s of SHOTS) {
    const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => console.log("  [pageerror]", String(e.message).split("\n")[0].slice(0, 200)));
    await page.goto(`http://localhost:${PORT}/${s.query}`, { waitUntil: "domcontentloaded" });
    await page
      .waitForFunction(() => document.body && document.body.innerText.trim().length > 30, { timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(1400);

    if (s.modal) {
      // The `?modal=create` flag opens the create sheet on mount — let it settle.
      await page.waitForTimeout(900);
    }

    const path = join(OUT, `${s.name}.png`);
    await page.screenshot({ path, fullPage: !s.modal });
    console.log("✓", path);
    await page.close();
  }
  await browser.close();
  server.close();
}

main();
