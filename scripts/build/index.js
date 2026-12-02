#!/usr/bin/env node
"use strict";
const fs = require("fs");
const path = require("path");
const { loadSettings, resolveMenuMode } = require("./settings");
const { visibleRows, openingHoursAction } = require("./opening-hours");
const { applyBlock, assertNoMarkers, menuLinkAction, renderMaintenanceMessage } = require("./html");
const { buildSwaConfig } = require("./swa-config");
const { buildSitemap } = require("./sitemap");
const { buildMenuPages } = require("../TemplateBuilder/build");

const REPO = path.join(__dirname, "..", "..");
const INDEX_PAGES = ["index.html", "en/index.html", "it/index.html"];
const MENU_PAGES = ["menu.html", "en/menu.html", "it/menu.html"];

function warn(text) {
  if (process.env.GITHUB_ACTIONS === "true") console.log(`::warning::${text}`);
  else console.warn(`Ostrzeżenie: ${text}`);
}

function prepareDist(root) {
  const dist = path.join(root, "dist");
  if (!path.isAbsolute(root) || !fs.existsSync(path.join(root, "package.json"))) {
    throw new Error("Niebezpieczna ścieżka dist (root musi być katalogiem projektu z package.json).");
  }
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });
  return dist;
}

// Źródła zdjęć galerii (src/assets/uploads/**/*.webp|jpg|png) nie trafiają na produkcję —
// strona używa wariantów sm/lg/xl. Inne pliki z uploads (np. PDF menu) są kopiowane.
const UPLOAD_IMAGE_RE = /\.(webp|jpe?g|png)$/i;

function copySrc(srcDir, dist) {
  const skipDir = path.join(srcDir, "assets", "resources");
  const uploadsDir = path.join(srcDir, "assets", "uploads") + path.sep;
  fs.cpSync(srcDir, dist, {
    recursive: true,
    filter: (from) =>
      from !== skipDir &&
      path.basename(from) !== ".DS_Store" &&
      !(from.startsWith(uploadsDir) && UPLOAD_IMAGE_RE.test(from)),
  });
}

function countFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).reduce(
    (n, e) => n + (e.isDirectory() ? countFiles(path.join(dir, e.name)) : 1),
    0
  );
}

function transform(dist, rel, fn) {
  const file = path.join(dist, rel);
  let html;
  try {
    html = fs.readFileSync(file, "utf8");
  } catch (e) {
    throw new Error(`Nie można odczytać ${rel}: ${e.message}`);
  }
  try {
    const out = fn(html);
    assertNoMarkers(out, rel);
    fs.writeFileSync(file, out, "utf8");
  } catch (e) {
    throw new Error(`${rel}: ${e.message}`);
  }
}

const pageLang = (rel) => (rel.startsWith("en/") ? "en" : rel.startsWith("it/") ? "it" : "pl");

/** Akcja bloku godzin dla strony: usunięcie (wyłączone / brak wierszy) albo render wierszy. */
function hoursActionFor(settings) {
  if (!settings.showOpeningHours) return () => "remove";
  const { rows, warnings } = visibleRows(settings.openingHours);
  warnings.forEach(warn);
  if (rows.length === 0) {
    warn("Godziny otwarcia są włączone, ale żaden wiersz nie jest wypełniony — kolumna ukryta.");
    return () => "remove";
  }
  return (rel) => openingHoursAction(rows, pageLang(rel));
}

function processPages(dist, settings, menu) {
  const hoursFor = hoursActionFor(settings);
  const link = menuLinkAction(menu.mode, menu.pdfUrl);
  INDEX_PAGES.forEach((rel) =>
    transform(dist, rel, (h) => {
      let out = applyBlock(h, "menu-link", link, { required: true });
      out = applyBlock(out, "menu-button", link, { required: true });
      return applyBlock(out, "opening-hours", hoursFor(rel), { required: true });
    })
  );
  MENU_PAGES.forEach((rel) =>
    transform(dist, rel, (h) => applyBlock(h, "opening-hours", hoursFor(rel), { required: true }))
  );
  transform(dist, "maintenance.html", (h) =>
    applyBlock(h, "maintenance-message", () => renderMaintenanceMessage(settings.maintenanceMessage), {
      required: true,
    })
  );
}

async function build({ root = REPO, skipImages = false } = {}) {
  const srcDir = path.join(root, "src");
  const settings = loadSettings(path.join(root, "content", "settings.json"));
  const menu = resolveMenuMode(settings, srcDir);
  menu.warnings.forEach(warn);
  if (!skipImages) await require("../images/convert.js").convertGallery({});
  const dist = prepareDist(root);
  copySrc(srcDir, dist);
  buildMenuPages(dist, { contentDir: path.join(root, "content"), warn });
  require("../images/render-gallery.js").renderGallery({ root: dist });
  processPages(dist, settings, menu);
  const swa = buildSwaConfig({ siteEnabled: settings.siteEnabled, menuMode: menu.mode, pdfUrl: menu.pdfUrl });
  fs.writeFileSync(path.join(dist, "staticwebapp.config.json"), JSON.stringify(swa, null, 2) + "\n");
  const date = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(
    path.join(dist, "sitemap.xml"),
    buildSitemap({ includeMenu: menu.mode === "website", date })
  );
  return { dist, mode: menu.mode, siteEnabled: settings.siteEnabled, files: countFiles(dist) };
}

if (require.main === module) {
  build({ skipImages: process.argv.includes("--skip-images") })
    .then((r) => {
      console.log(`Zbudowano ${r.dist}`);
      console.log(`Strona: ${r.siteEnabled ? "włączona" : "WYŁĄCZONA (prace techniczne)"}; menu: ${r.mode}; plików: ${r.files}`);
    })
    .catch((e) => {
      console.error(`Błąd: ${e.message}`);
      process.exit(1);
    });
}

module.exports = { build };
