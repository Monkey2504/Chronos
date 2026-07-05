/**
 * Amount-moment proof shots — captures the create sheet (box + stream) at the
 * amount-entry moment, desktop + mobile, so we can compare before/after.
 * Build first (`npx expo export --platform web`), then:
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/amt-shots.mjs <suffix>
 * e.g. `node tools/amt-shots.mjs before` → amt-*-before.png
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
const SUFFIX = process.argv[2] || "after";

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
  { name: "box-desktop", w: 1280, h: 1100, q: "?product=cerbere&demo=1&modal=create" },
  { name: "box-mobile", w: 390, h: 1100, q: "?product=cerbere&demo=1&modal=create" },
  { name: "stream-desktop", w: 1280, h: 1100, q: "?product=chronos&demo=1&modal=create" },
  { name: "stream-mobile", w: 390, h: 1100, q: "?product=chronos&demo=1&modal=create" },
];

// Type an amount into the focused amount field so we capture the live-formatted
// figure + quick-chips + hints — the actual "amount moment".
async function fillAmount(page) {
  try {
    const input = page.getByTestId("amount-input").or(page.getByTestId("stream-amount-input"));
    await input.first().click({ timeout: 2000 });
    await input.first().fill("1250");
  } catch { /* best effort */ }
}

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
    await page.waitForTimeout(1600);
    await fillAmount(page);
    await page.waitForTimeout(600);
    const path = join(OUT, `amt-${s.name}-${SUFFIX}.png`);
    await page.screenshot({ path, fullPage: false });
    console.log("✓", path);
    await page.close();
  }
  await browser.close();
  server.close();
}
main();
