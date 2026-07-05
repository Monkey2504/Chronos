/**
 * Captures « tirelire à objectif » (Cerbère).
 *   (a) un objectif qui a GROSSI (total cumulé + date + progression cible)
 *   (b) le CALENDRIER / date précise dans la création
 *   (c) le flux « + Ajouter » pré-rempli (nom + date figés)
 *
 * Build first (`npx expo export --platform web`), then:
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/obj-shots.mjs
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
const PORT = 4631;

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

const BASE = `?product=cerbere&demo=1`;

async function settle(page) {
  await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 30, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1400);
}

async function main() {
  if (!existsSync(DIST)) { console.error("dist/ introuvable"); process.exit(1); }
  mkdirSync(OUT, { recursive: true });
  const server = serve();
  await new Promise((r) => server.listen(PORT, r));
  const browser = await chromium.launch({ headless: true });

  // (a) Liste : l'objectif Noël déjà grossi (total cumulé + date).
  for (const [name, w, h] of [["obj-grown-desktop", 1280, 1500], ["obj-grown-mobile", 390, 1600]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => console.log("  [pageerror]", String(e.message).split("\n")[0].slice(0, 160)));
    await page.goto(`http://localhost:${PORT}/${BASE}`, { waitUntil: "domcontentloaded" });
    await settle(page);
    await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: true });
    console.log("✓", name);
    await page.close();
  }

  // (b) Création — bascule en mode « Date précise » pour montrer le calendrier.
  for (const [name, w, h] of [["obj-date-desktop", 1280, 1300], ["obj-date-mobile", 390, 1300]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => console.log("  [pageerror]", String(e.message).split("\n")[0].slice(0, 160)));
    await page.goto(`http://localhost:${PORT}/${BASE}&modal=create`, { waitUntil: "domcontentloaded" });
    await settle(page);
    await page.getByTestId("date-mode-toggle").click({ timeout: 4000 }).catch((e) => console.log("  date-mode click:", String(e).slice(0, 80)));
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: true });
    console.log("✓", name);
    await page.close();
  }

  // (c) « + Ajouter » — clique le bouton Ajouter de l'objectif Noël → modale
  //     pré-remplie et verrouillée (nom + date figés).
  for (const [name, w, h] of [["obj-add-desktop", 1280, 1300], ["obj-add-mobile", 390, 1400]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => console.log("  [pageerror]", String(e.message).split("\n")[0].slice(0, 160)));
    await page.goto(`http://localhost:${PORT}/${BASE}`, { waitUntil: "domcontentloaded" });
    await settle(page);
    await page.getByTestId("objectif-add").first().click({ timeout: 4000 }).catch((e) => console.log("  add click:", String(e).slice(0, 80)));
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: true });
    console.log("✓", name);
    await page.close();
  }

  await browser.close();
  server.close();
}
main();
