#!/usr/bin/env node
"use strict";
// Strony menu (menu.html, en/menu.html, it/menu.html) z treści w content/menu/ i content/menu-info.json
// oraz szablonów template_*.html. Wywoływane przez `npm run build` (scripts/build/index.js).
const fs = require("fs");
const path = require("path");
const { loadMenu } = require("./menu-data");
const { menuParts } = require("./menu-render");

const REPO = path.join(__dirname, "..", "..");
const LANGUAGES = ["PL", "EN", "IT"];
const PLACEHOLDERS = ["menu", "menu-note", "menu-legend", "menu-allergens"];

const menuOutputPath = (outDir, language) =>
  language === "PL" ? path.join(outDir, "menu.html") : path.join(outDir, language.toLowerCase(), "menu.html");

function fillTemplate(template, parts, language) {
  PLACEHOLDERS.forEach((name) => {
    if (!template.includes(`{{${name}}}`)) throw new Error(`template_${language}.html: brak znacznika {{${name}}}.`);
  });
  // Jedno przejście: tekst wstawiony z treści nie jest ponownie przeszukiwany pod kątem znaczników.
  return template.replace(/\{\{(menu(?:-note|-legend|-allergens)?)\}\}/g, (_, name) => parts[name]);
}

/**
 * Generuje strony menu do outDir. Zwraca listę zapisanych plików.
 * Ostrzeżenia walidacji treści trafiają do `warn` (build się nie przerywa).
 */
const buildMenuPages = (outDir, { contentDir = path.join(REPO, "content"), warn = console.warn } = {}) => {
  const menu = loadMenu(contentDir, warn);
  return LANGUAGES.map((language) => {
    const template = fs.readFileSync(path.join(__dirname, `template_${language}.html`), "utf8");
    const outputHtml = fillTemplate(template, menuParts(menu, language.toLowerCase()), language);
    const outputPath = menuOutputPath(outDir, language);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, outputHtml, "utf8");
    return outputPath;
  });
};

module.exports = { buildMenuPages };

if (require.main === module) {
  const outDir = path.join(REPO, "dist");
  buildMenuPages(outDir, { warn: (text) => console.warn(`Ostrzeżenie: ${text}`) }).forEach((file) =>
    console.log(`Wygenerowano: ${file}`)
  );
  console.log("Uwaga: właściwą drogą budowania strony jest `npm run build`.");
}
