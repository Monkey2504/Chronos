/**
 * Task captures: coffer-name watermark (Cerbère) + top product toggle (both worlds).
 * Build first, then:
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/shots-task.mjs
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
const PORT = 4613;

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
  { name: "switch-top-cerbere", w: 1280, h: 1000, q: "?demo=1&product=cerbere" },
  { name: "switch-top-cerbere-mobile", w: 390, h: 844, q: "?demo=1&product=cerbere" },
  { name: "switch-top-chronos", w: 1280, h: 1000, q: "?demo=1&product=chronos" },
  { name: "switch-top-chronos-mobile", w: 390, h: 844, q: "?demo=1&product=chronos" },
  { name: "coffre-filigrane", w: 1280, h: 1400, q: "?demo=1&product=cerbere" },
  { name: "coffre-filigrane-mobile", w: 390, h: 1400, q: "?demo=1&product=cerbere" },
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
    await page.goto(`http://localhost:${PORT}/${s.q}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 30, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const path = join(OUT, `${s.name}.png`);
    await page.screenshot({ path, fullPage: s.name.startsWith("coffre") });
    console.log("✓", path);
    await page.close();
  }
  await browser.close();
  server.close();
}
main();
