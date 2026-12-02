"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadSettings, validateSettings, resolveMenuMode } = require("./settings");

const base = () => ({
  siteEnabled: true,
  maintenanceMessage: { pl: "a", it: "b", en: "c" },
  menuMode: "hidden",
});

test("poprawne ustawienia z domyślnymi opcjonalnymi", () => {
  const s = validateSettings(base());
  assert.strictEqual(s.menuPdf, "");
  assert.strictEqual(s.showOpeningHours, false);
  assert.ok(Object.isFrozen(s));
});

test("ignoruje nieznane klucze", () => {
  assert.strictEqual("extra" in validateSettings({ ...base(), extra: 1 }), false);
});

test("niepoprawne wartości rzucają błąd po polsku", () => {
  const bad = [
    { siteEnabled: "tak" },
    { showOpeningHours: 1 },
    { menuMode: "x" },
    { menuPdf: "/assets/menu/../x.pdf" },
    { menuPdf: "/inne/menu.pdf" },
    { menuPdf: "/assets/menu/a.txt" },
    { maintenanceMessage: { pl: "", it: "b", en: "c" } },
    { maintenanceMessage: { pl: "a", it: "b", en: "x".repeat(501) } },
    { maintenanceMessage: { pl: "a\u0007", it: "b", en: "c" } },
  ];
  for (const patch of bad) {
    assert.throws(() => validateSettings({ ...base(), ...patch }), /Ustawienie|Brak/, JSON.stringify(patch));
  }
});

test("dozwolone: nowa linia, pdf case-insensitive", () => {
  const s = validateSettings({ ...base(), menuPdf: "/assets/menu/Menu-1.PDF", maintenanceMessage: { pl: "a\nb", it: "b", en: "c" } });
  assert.strictEqual(s.menuPdf, "/assets/menu/Menu-1.PDF");
});

test("loadSettings: brak pliku i zły JSON", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "set-"));
  assert.throws(() => loadSettings(path.join(dir, "nie.json")), /Nie można odczytać/);
  fs.writeFileSync(path.join(dir, "z.json"), "{");
  assert.throws(() => loadSettings(path.join(dir, "z.json")), /JSON/);
  fs.writeFileSync(path.join(dir, "ok.json"), JSON.stringify(base()));
  assert.strictEqual(loadSettings(path.join(dir, "ok.json")).menuMode, "hidden");
});

test("resolveMenuMode: pdf bez pliku -> website + ostrzeżenie", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "menu-"));
  const s = validateSettings({ ...base(), menuMode: "pdf", menuPdf: "/assets/menu/a.pdf" });
  const r = resolveMenuMode(s, dir);
  assert.strictEqual(r.mode, "website");
  assert.strictEqual(r.pdfUrl, null);
  assert.strictEqual(r.warnings.length, 1);
  assert.strictEqual(resolveMenuMode(validateSettings({ ...base(), menuMode: "pdf" }), dir).mode, "website");
});

test("resolveMenuMode: pdf z plikiem, duży plik ostrzega", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "menu-"));
  fs.mkdirSync(path.join(dir, "assets", "menu"), { recursive: true });
  const file = path.join(dir, "assets", "menu", "a.pdf");
  fs.writeFileSync(file, "x");
  const s = validateSettings({ ...base(), menuMode: "pdf", menuPdf: "/assets/menu/a.pdf" });
  assert.deepStrictEqual(resolveMenuMode(s, dir), { mode: "pdf", pdfUrl: "/assets/menu/a.pdf", warnings: [] });
  fs.truncateSync(file, 10 * 1024 * 1024 + 1);
  const big = resolveMenuMode(s, dir);
  assert.strictEqual(big.mode, "pdf");
  assert.strictEqual(big.warnings.length, 1);
});

test("resolveMenuMode: hidden/website bez zmian", () => {
  assert.strictEqual(resolveMenuMode(validateSettings({ ...base(), menuMode: "website" }), "/x").mode, "website");
});

test("komunikat z CRLF jest normalizowany do LF", () => {
  const raw = base();
  const s = validateSettings({ ...raw, maintenanceMessage: { ...raw.maintenanceMessage, pl: "A\r\nB\rC" } });
  assert.strictEqual(s.maintenanceMessage.pl, "A\nB\nC");
});

test("menuPdf: dozwolony także globalny folder mediów panelu", () => {
  assert.strictEqual(validateSettings({ ...base(), menuPdf: "/assets/uploads/menu.pdf" }).menuPdf, "/assets/uploads/menu.pdf");
  assert.throws(() => validateSettings({ ...base(), menuPdf: "/assets/other/menu.pdf" }), /menuPdf/);
});
