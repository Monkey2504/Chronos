/**
 * Audit screenshots — render a single surface per invocation to stay light on memory.
 *
 * Usage: build first, then:
 *   OUT_DIR=screenshots/before SHOT=cerbere-home \
 *     NODE_PATH=/opt/node22/lib/node_modules node tools/audit-shots.mjs
 *
 * SHOT one of: cerbere-home cerbere-create cerbere-manage chronos-home chronos-create
 */
import { createServer } from "http";
import { readFile } from "fs/promises";
import { existsSync, mkdirSync } from "fs";
import { extname, join } from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const DIST = join(process.cwd(), "dist");
const OUT = join(process.cwd(), process.env.OUT_DIR || "screenshots/audit");
const SHOT = process.env.SHOT || "cerbere-home";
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

const W = 390, H = 844;

async function ready(page) {
  await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 30, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1400);
}
async function clickText(page, text) {
  const el = page.locator(`text=${text}`).first();
  await el.click({ timeout: 4000 }).catch((e) => console.log("  [miss]", text, String(e.message).slice(0, 60)));
  await page.waitForTimeout(1000);
}

async function main() {
  if (!existsSync(DIST)) { console.error("dist/ introuvable"); process.exit(1); }
  mkdirSync(OUT, { recursive: true });
  const server = serve();
  await new Promise((r) => server.listen(PORT, r));
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => console.log("  [pageerror]", String(e.message).split("\n")[0].slice(0, 140)));

  const [product, kind] = SHOT.split("-");
  await page.goto(`http://localhost:${PORT}/?demo=1&product=${product}`, { waitUntil: "domcontentloaded" });
  await ready(page);

  if (kind === "create") {
    await clickText(page, product === "cerbere" ? "Sceller un nouveau coffre" : "Lancer un nouveau flux");
  } else if (kind === "manage") {
    await clickText(page, "Apport studio");
  }

  const path = join(OUT, `${SHOT}.png`);
  await page.screenshot({ path, fullPage: true });
  console.log("✓", path);

  await browser.close();
  server.close();
}
main();
