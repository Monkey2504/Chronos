/**
 * Render the exported web app and screenshot key screens — so we stop designing
 * blind. Serves ./dist over a tiny static server (SPA fallback) and captures the
 * landing at mobile + desktop widths.
 *
 * Usage: build first (`yarn expo export --platform web`), then:
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/screenshot.mjs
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
const PORT = 4599;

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
      if (!existsSync(file) || url === "/") file = join(DIST, "index.html"); // SPA fallback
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
  { name: "landing-desktop", width: 1280, height: 900, path: "/" },
  { name: "landing-mobile", width: 390, height: 844, path: "/" },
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
    page.on("console", (m) => { if (m.type() === "error") console.log("  [console.error]", m.text().slice(0, 200)); });
    page.on("pageerror", (e) => console.log("  [pageerror]", String(e.message).split("\n")[0].slice(0, 200)));
    await page.goto(`http://localhost:${PORT}${s.path || "/"}`, { waitUntil: "domcontentloaded" });
    // The app renders null until fonts load; wait for real content to appear.
    await page
      .waitForFunction(() => document.body && document.body.innerText.trim().length > 30, { timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(1200); // settle layout
    const path = join(OUT, `${s.name}.png`);
    await page.screenshot({ path, fullPage: true });
    console.log("✓", path);
    await page.close();
  }
  await browser.close();
  server.close();
}

main();
