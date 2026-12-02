"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { buildMenuPages } = require("./build");
const { menuParts, legendHtml, sectionHtml } = require("./menu-render");

const REAL_CONTENT = path.join(__dirname, "..", "..", "content");
const tr = (pl, it = pl, en = pl) => ({ pl, it, en });
const dish = (extra = {}) => ({
  visible: true,
  name: tr("PIZZA"),
  ingredients: tr("ser", "formaggio", "cheese"),
  price: "10,-",
  icons: [],
  tags: [],
  variants: [],
  ...extra,
});
const sectionRaw = (extra = {}) => ({
  order: 10,
  visible: true,
  title: tr("ZUPY", "ZUPPE", "SOUPS"),
  description: tr(""),
  dishes: [dish()],
  ...extra,
});

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "menu-build-"));
const rm = (dir) => fs.rmSync(dir, { recursive: true, force: true });
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");

/** Buduje menu z podanych plików sekcji; zwraca { html: {pl,it,en}, warnings }. */
function buildWith(sections, info = {}) {
  const content = tmp();
  const out = tmp();
  try {
    fs.mkdirSync(path.join(content, "menu"));
    for (const [name, data] of Object.entries(sections)) {
      fs.writeFileSync(path.join(content, "menu", name), JSON.stringify(data));
    }
    fs.writeFileSync(path.join(content, "menu-info.json"), JSON.stringify(info));
    const warnings = [];
    buildMenuPages(out, { contentDir: content, warn: (m) => warnings.push(m) });
    return {
      html: { pl: read(out, "menu.html"), en: read(out, "en/menu.html"), it: read(out, "it/menu.html") },
      warnings,
    };
  } finally {
    rm(content);
    rm(out);
  }
}

const parts = (sections, info, lang) =>
  menuParts({ sections, info: { note: tr(""), allergenNote: tr(""), glossary: [], ...info } }, lang);

test("nowy plik sekcji pojawia się w menu we wszystkich językach (bez zmian w kodzie)", () => {
  const { html } = buildWith({
    "a-zupy.json": sectionRaw({ order: 20 }),
    "szef-kuchni.json": sectionRaw({
      order: 10,
      title: tr("SZEF KUCHNI POLECA", "LO CHEF CONSIGLIA", "CHEF'S RECOMMENDATIONS"),
      dishes: [dish({ name: tr("RISOTTO", "RISOTTO", "RISOTTO") })],
    }),
  });
  assert.match(html.pl, /SZEF KUCHNI POLECA/);
  assert.match(html.it, /LO CHEF CONSIGLIA/);
  assert.match(html.en, /CHEF'S RECOMMENDATIONS/);
  for (const lang of ["pl", "it", "en"]) {
    // Kolejność: szef kuchni (10) przed zupami (20); numeracja identyfikatorów od 1.
    assert.ok(html[lang].indexOf("RISOTTO") < html[lang].indexOf("PIZZA"));
    assert.match(html[lang], /id="hs-heading-1"/);
    assert.match(html[lang], /id="hs-heading-2"/);
    assert.doesNotMatch(html[lang], /id="hs-heading-3"/);
  }
});

test("ukryta sekcja nie zmienia HTML (także numeracji), pusta sekcja nie psuje buildu", () => {
  const base = buildWith({ "a.json": sectionRaw() });
  const withHidden = buildWith({
    "a.json": sectionRaw(),
    "b.json": sectionRaw({ order: 1, visible: false, title: tr("UKRYTA"), dishes: [dish({ name: tr("UKRYTE") })] }),
    "c.json": sectionRaw({ order: 2, title: tr(""), description: tr(""), dishes: [] }),
  });
  assert.deepStrictEqual(withHidden.html, base.html);
  assert.ok(withHidden.warnings.some((w) => /brak tytułu i widocznych dań/.test(w)));
});

test("widoczna sekcja bez dań pokazuje sam nagłówek", () => {
  const { html, warnings } = buildWith({ "a.json": sectionRaw({ title: tr("SZEF POLECA"), dishes: [] }) });
  for (const lang of Object.keys(html)) assert.match(html[lang], /SZEF POLECA/);
  assert.ok(warnings.some((w) => /sam nagłówek/.test(w)));
});

test("opis sekcji: pusty, same spacje i brak w jednym języku nie dają elementu <p>", () => {
  const section = {
    title: tr("T"),
    description: { pl: "opis", it: "   \n ", en: "" },
    dishes: [],
  };
  assert.match(sectionHtml(section, "pl", 1), /<p class="text-primary\/70 text-left">opis<\/p>/);
  assert.doesNotMatch(sectionHtml(section, "it", 1), /text-primary\/70/);
  assert.doesNotMatch(sectionHtml(section, "en", 1), /text-primary\/70/);
});

test("ostrzeżenie o brakującym tłumaczeniu opisu sekcji trafia do logu buildu", () => {
  const { warnings } = buildWith({ "a.json": sectionRaw({ description: tr("opis", "", "opis") }) });
  assert.ok(warnings.some((w) => /Opis sekcji.*IT/.test(w)));
});

test("tagi (tłumaczenia w kodzie) i ikony; treść jest escapowana", () => {
  const { html } = buildWith({
    "a.json": sectionRaw({
      dishes: [dish({ name: tr("<b>X</b> & Y"), icons: ["spicy", "vegetarian"], tags: ["new", "gluten-free"] })],
    }),
  });
  assert.match(html.pl, /<span class="text-primary whitespace-nowrap">NOWOŚĆ<\/span><span class="text-primary whitespace-nowrap">BEZ GLUTENU<\/span>/);
  assert.match(html.it, />NOVITÀ</);
  assert.match(html.en, />GLUTEN FREE</);
  assert.match(html.pl, /bg-spicy[^>]*><\/span><span class="block size-6 bg-vegetarian/);
  assert.match(html.pl, /&lt;b&gt;X&lt;\/b&gt; & Y/);
  assert.doesNotMatch(html.pl, /<b>X/);
});

test("brak tłumaczenia nazwy: użyta nazwa z innego języka; brak nazwy w ogóle: układ dopisku", () => {
  const { html } = buildWith({
    "a.json": sectionRaw({
      dishes: [
        dish({ name: tr("TYLKO PL", "", "") }),
        dish({ name: tr(""), ingredients: tr("dopisek"), price: "5,-" }),
      ],
    }),
  });
  assert.match(html.en, /<p class="font-medium">TYLKO PL<\/p>/);
  assert.match(html.pl, /<p class="font-light">dopisek<\/p>/);
  assert.match(html.pl, /<div class="font-medium flex gap-1">/);
});

test("brak tłumaczenia tytułu sekcji: tytuł z innego języka zamiast pustego nagłówka", () => {
  const { html, warnings } = buildWith({ "a.json": sectionRaw({ title: tr("TYLKO PL", "", "") }) });
  assert.match(html.en, /gap-2">TYLKO PL<\/p>/);
  assert.ok(warnings.some((w) => /Tytuł.*IT, EN/.test(w)));
});

test("legenda ikon: pusty słownik = sama legenda, bez separatora; z pozycjami — separator „|”", () => {
  const legend = { glossary: [] };
  assert.doesNotMatch(legendHtml(legend, "pl"), /\|/);
  assert.match(legendHtml(legend, "pl"), /danie pikantne <\/span>$/);
  const info = {
    glossary: [
      { term: "burrata", definition: tr("świeża", "fresca", "fresh") },
      { term: "bufala", definition: tr("bawola", "", "buffalo") },
    ],
  };
  assert.strictEqual(
    legendHtml(info, "pl").split("danie pikantne </span>")[1],
    ' |\n      <span class="text-primary">burrata</span> - świeża |\n      <span class="text-primary">bufala</span> - bawola'
  );
  // Włoski: pozycja bez definicji w tym języku jest pomijana, separator to „–”.
  assert.match(legendHtml(info, "it"), /burrata<\/span> – fresca$/);
  assert.doesNotMatch(legendHtml(info, "it"), /bufala/);
});

test("uwaga i uwaga o alergenach: pusty tekst (lub same spacje) = brak <p>", () => {
  const empty = parts([], { note: tr("  "), allergenNote: { pl: "", it: "x", en: "" } }, "pl");
  assert.strictEqual(empty["menu-note"], "");
  assert.strictEqual(empty["menu-allergens"], "");
  const it = parts([], { note: tr("nota"), allergenNote: { pl: "", it: "- allergeni -", en: "" } }, "it");
  assert.strictEqual(it["menu-note"], '<p class="menu-section opacity-0">nota</p>');
  assert.strictEqual(it["menu-allergens"], '<p class="menu-section mt-12 opacity-0">- allergeni -</p>');
});

test("tekst wpisany w polach nie jest podstawiany jako znacznik szablonu", () => {
  const { html } = buildWith({ "a.json": sectionRaw({ title: tr("{{menu-note}}") }) });
  assert.match(html.pl, /\{\{menu-note\}\}/);
});

test("rzeczywista treść: 12 widocznych sekcji, szef kuchni ukryty, brak ostrzeżeń", () => {
  const out = tmp();
  try {
    const warnings = [];
    buildMenuPages(out, { contentDir: REAL_CONTENT, warn: (m) => warnings.push(m) });
    assert.deepStrictEqual(warnings, []);
    for (const rel of ["menu.html", "en/menu.html", "it/menu.html"]) {
      const html = read(out, rel);
      assert.strictEqual((html.match(/class="hs-accordion /g) || []).length, 12);
      assert.doesNotMatch(html, /\{\{/);
      assert.doesNotMatch(html, /SZEF KUCHNI|CHEF'S|CHEF CONSIGLIA/);
    }
    assert.match(read(out, "menu.html"), /San Daniele<\/span> - długodojrzewająca/);
    assert.match(read(out, "en/menu.html"), /San Daniele<\/span> – long-aged/);
  } finally {
    rm(out);
  }
});

test("pliki w content/menu mają format zapisu Sveltii (JSON, 2 spacje, końcowy LF)", () => {
  const dir = path.join(REAL_CONTENT, "menu");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => path.join(dir, f));
  files.push(path.join(REAL_CONTENT, "menu-info.json"));
  for (const file of files) {
    const raw = fs.readFileSync(file, "utf8");
    assert.strictEqual(JSON.stringify(JSON.parse(raw), null, 2) + "\n", raw, file);
  }
});
