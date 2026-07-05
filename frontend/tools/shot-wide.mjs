/**
 * Capture the landing at 1920 / 1280 / 390 to prove the wide-screen fix and the
 * non-regression at normal/mobile widths. Plus the demo dashboard watermark.
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/shot-wide.mjs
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
  { name: "landing-wide-1920-fixed", width: 1920, height: 1080, path: "/", full: true },
  { name: "landing-1280-check", width: 1280, height: 900, path: "/", full: true },
  { name: "landing-390-check", width: 390, height: 844, path: "/", full: true },
  { name: "dash-watermark-check", width: 1280, height: 900, path: "/?demo=1", full: false },
];

async function main() {
  if (!existsSync(DIST)) { console.error("dist/ introuvable"); process.exit(1); }
  mkdirSync(OUT, { recursive: true });
  const server = serve();
  await new Promise((r) => server.listen(PORT, r));
  const browser = await chromium.launch({ headless: true });
  for (const s of SHOTS) {
    const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => console.log("  [pageerror]", String(e.message).split("\n")[0].slice(0, 160)));
    await page.goto(`http://localhost:${PORT}${s.path}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 30, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1600);
    const path = join(OUT, `${s.name}.png`);
    await page.screenshot({ path, fullPage: !!s.full });
    console.log("OK", path);
    await page.close();
  }
  await browser.close();
  server.close();
}
main();
