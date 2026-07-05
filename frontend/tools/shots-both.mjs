/**
 * Capture BOTH worlds (Cerbère + Chronos), landing + dashboard, mobile width.
 * Usage: build first, then:
 *   OUT_DIR=screenshots/<tag> NODE_PATH=/opt/node22/lib/node_modules node tools/shots-both.mjs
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
const PORT = 4607;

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

const SHOTS = [
  { name: "cerbere-landing", w: 390, h: 844, path: "/?product=cerbere" },
  { name: "cerbere-dashboard", w: 390, h: 844, path: "/?product=cerbere&demo=1" },
  { name: "chronos-landing", w: 390, h: 844, path: "/?product=chronos" },
  { name: "chronos-dashboard", w: 390, h: 844, path: "/?product=chronos&demo=1" },
];

async function main() {
  if (!existsSync(DIST)) { console.error("dist/ introuvable"); process.exit(1); }
  mkdirSync(OUT, { recursive: true });
  const server = serve();
  await new Promise((r) => server.listen(PORT, r));
  const browser = await chromium.launch({ headless: true });
  for (const s of SHOTS) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.log("  [pageerror]", String(e.message).split("\n")[0].slice(0, 160)));
    await page.goto(`http://localhost:${PORT}${s.path}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 30, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1400);
    const path = join(OUT, `${s.name}.png`);
    await page.screenshot({ path, fullPage: true });
    console.log("✓", path);
    await ctx.close();
  }
  await browser.close();
  server.close();
}
main();
