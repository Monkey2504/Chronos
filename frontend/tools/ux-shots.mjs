/**
 * UX-review proof shots — captures the screens touched by the audit fixes.
 * Build first (`npx expo export --platform web`), then:
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/ux-shots.mjs
 */
import { createServer } from "http";
import { readFile } from "fs/promises";
import { existsSync, mkdirSync } from "fs";
import { extname, join } from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const DIST = join(process.cwd(), "dist");
const OUT = join(process.cwd(), "screenshots");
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
    } catch (e) { res.writeHead(500); res.end(String(e)); }
  });
}

// product=cerbere/chronos via querystring; demo + modal flags too.
const SHOTS = [
  { name: "ux-landing-desktop", w: 1280, h: 1000, q: "?product=cerbere", full: true },
  { name: "ux-landing-mobile", w: 390, h: 844, q: "?product=cerbere", full: true },
  { name: "ux-demo-cerbere-desktop", w: 1280, h: 1000, q: "?product=cerbere&demo=1", full: true },
  { name: "ux-demo-cerbere-mobile", w: 390, h: 844, q: "?product=cerbere&demo=1", full: true },
  { name: "ux-demo-chronos-mobile", w: 390, h: 844, q: "?product=chronos&demo=1", full: true },
  { name: "ux-demo-chronos-desktop", w: 1280, h: 1000, q: "?product=chronos&demo=1", full: true },
  { name: "ux-modal-box-demo", w: 390, h: 1000, q: "?product=cerbere&demo=1&modal=create", full: false, settle: 1600 },
  { name: "ux-modal-stream-demo", w: 390, h: 1000, q: "?product=chronos&demo=1&modal=create", full: false, settle: 1600 },
];

async function main() {
  if (!existsSync(DIST)) { console.error("dist/ introuvable"); process.exit(1); }
  mkdirSync(OUT, { recursive: true });
  const server = serve();
  await new Promise((r) => server.listen(PORT, r));
  const browser = await chromium.launch({ headless: true });
  for (const s of SHOTS) {
    const page = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => console.log("  [pageerror]", String(e.message).split("\n")[0].slice(0, 160)));
    await page.goto(`http://localhost:${PORT}/${s.q || ""}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 30, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(s.settle || 1200);
    const path = join(OUT, `${s.name}.png`);
    await page.screenshot({ path, fullPage: !!s.full });
    console.log("✓", path);
    await page.close();
  }
  await browser.close();
  server.close();
}
main();
