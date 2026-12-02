"use strict";
const fs = require("fs");
const { normalizeOpeningHours } = require("./opening-hours");
const path = require("path");

const MENU_MODES = ["hidden", "website", "pdf"];
const LANGS = ["pl", "it", "en"];
const MAX_MESSAGE = 500;
// Folder pola PDF (/assets/menu) albo globalny folder mediów panelu (/assets/uploads).
const PDF_RE = /^\/assets\/(menu|uploads)\/[A-Za-z0-9][A-Za-z0-9._-]*\.pdf$/i;
const PDF_WARN_BYTES = 10 * 1024 * 1024;

function checkBoolean(value, name) {
  if (typeof value !== "boolean") throw new Error(`Ustawienie "${name}" musi być wartością true lub false.`);
}

function checkMessage(value, lang) {
  const name = `maintenanceMessage.${lang}`;
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Ustawienie "${name}" musi być niepustym tekstem.`);
  }
  if (value.length > MAX_MESSAGE) {
    throw new Error(`Ustawienie "${name}" jest za długie (max ${MAX_MESSAGE} znaków, jest ${value.length}).`);
  }
  if (/[\u0000-\u0008\u000b-\u001f\u007f]/.test(value)) {
    throw new Error(`Ustawienie "${name}" zawiera niedozwolone znaki sterujące.`);
  }
}

function checkMenuPdf(value) {
  if (typeof value !== "string") throw new Error('Ustawienie "menuPdf" musi być tekstem.');
  if (value === "") return;
  if (value.includes("..") || !PDF_RE.test(value)) {
    throw new Error('Ustawienie "menuPdf" musi mieć postać /assets/menu/nazwa.pdf lub /assets/uploads/nazwa.pdf (litery, cyfry, ., _, -).');
  }
}

function validateSettings(raw) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Plik ustawień musi zawierać obiekt JSON.");
  }
  checkBoolean(raw.siteEnabled, "siteEnabled");
  const showOpeningHours = raw.showOpeningHours === undefined ? false : raw.showOpeningHours;
  checkBoolean(showOpeningHours, "showOpeningHours");
  const msg = raw.maintenanceMessage;
  if (msg === null || typeof msg !== "object") {
    throw new Error('Brak ustawienia "maintenanceMessage" (wymagane pl, it, en).');
  }
  // CMS/edytory mogą zapisać CRLF — normalizujemy do LF przed walidacją.
  const message = Object.fromEntries(
    LANGS.map((l) => [l, typeof msg[l] === "string" ? msg[l].replace(/\r\n?/g, "\n") : msg[l]])
  );
  LANGS.forEach((l) => checkMessage(message[l], l));
  if (!MENU_MODES.includes(raw.menuMode)) {
    throw new Error(`Ustawienie "menuMode" musi mieć jedną z wartości: ${MENU_MODES.join(", ")}.`);
  }
  const menuPdf = raw.menuPdf === undefined ? "" : raw.menuPdf;
  checkMenuPdf(menuPdf);
  return Object.freeze({
    siteEnabled: raw.siteEnabled,
    maintenanceMessage: Object.freeze({ pl: message.pl, it: message.it, en: message.en }),
    menuMode: raw.menuMode,
    menuPdf,
    showOpeningHours,
    openingHours: normalizeOpeningHours(raw.openingHours),
  });
}

function loadSettings(file) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (e) {
    throw new Error(`Nie można odczytać pliku ustawień ${file}: ${e.message}`);
  }
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new Error(`Plik ustawień ${file} nie jest poprawnym JSON-em: ${e.message}`);
  }
  return validateSettings(raw);
}

function resolveMenuMode(settings, srcDir) {
  if (settings.menuMode !== "pdf") return { mode: settings.menuMode, pdfUrl: null, warnings: [] };
  const fallback = (why) => ({
    mode: "website",
    pdfUrl: null,
    warnings: [`Tryb menu "pdf" niedostępny (${why}) - używam trybu "website".`],
  });
  if (!settings.menuPdf) return fallback('puste "menuPdf"');
  const file = path.join(srcDir, settings.menuPdf);
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return fallback(`brak pliku ${settings.menuPdf}`);
  }
  if (!stat.isFile()) return fallback(`brak pliku ${settings.menuPdf}`);
  const warnings = stat.size > PDF_WARN_BYTES
    ? [`Plik ${settings.menuPdf} ma ${(stat.size / 1048576).toFixed(1)} MB (zalecane do 10 MB).`]
    : [];
  return { mode: "pdf", pdfUrl: settings.menuPdf, warnings };
}

module.exports = { loadSettings, validateSettings, resolveMenuMode };
