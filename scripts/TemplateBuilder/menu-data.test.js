"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadMenu, normalizeInfo, normalizeSection } = require("./menu-data");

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
const section = (extra = {}) => ({
  order: 10,
  visible: true,
  title: tr("ZUPY", "ZUPPE", "SOUPS"),
  description: tr(""),
  dishes: [dish()],
  ...extra,
});

function collect(raw, file = "x.json") {
  const warnings = [];
  const result = normalizeSection(raw, file, (m) => warnings.push(m));
  return { result, warnings };
}

function withContent(files, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "menu-"));
  try {
    fs.mkdirSync(path.join(dir, "menu"));
    for (const [name, content] of Object.entries(files)) {
      const target = path.join(dir, name);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, typeof content === "string" ? content : JSON.stringify(content));
    }
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("ukryta sekcja i ukryte danie nie trafiają do wyniku i nie dają ostrzeżeń", () => {
  assert.deepStrictEqual(collect(section({ visible: false, title: tr("") })), { result: null, warnings: [] });
  const { result, warnings } = collect(
    section({ dishes: [dish({ name: tr("A") }), dish({ visible: false, name: tr(""), price: "" })] })
  );
  assert.deepStrictEqual(result.dishes.map((d) => d.name.pl), ["A"]);
  assert.deepStrictEqual(warnings, []);
});

test("sekcje sortowane wg Kolejność, potem wg nazwy pliku; brak liczby -> koniec + ostrzeżenie", () => {
  withContent(
    {
      "menu/b.json": section({ order: 20, title: tr("B") }),
      "menu/a.json": section({ order: 20, title: tr("A") }),
      "menu/c.json": section({ order: 5, title: tr("C") }),
      "menu/d.json": section({ order: undefined, title: tr("D") }),
      "menu-info.json": {},
    },
    (dir) => {
      const { sections, warnings } = loadMenu(dir);
      assert.deepStrictEqual(sections.map((s) => s.title.pl), ["C", "A", "B", "D"]);
      assert.ok(warnings.some((w) => /d\.json.*Kolejność/.test(w)));
    }
  );
});

test("sekcja bez dań albo z pustymi polami nie psuje buildu — tylko ostrzeżenie", () => {
  const emptySection = collect(section({ dishes: [] }));
  assert.deepStrictEqual(emptySection.result.dishes, []);
  assert.match(emptySection.warnings.join("\n"), /sam nagłówek/);
  const emptyDish = collect(section({ dishes: [dish({ name: tr(""), ingredients: tr(""), price: "" })] }));
  assert.deepStrictEqual(emptyDish.result.dishes, []);
  assert.match(emptyDish.warnings.join("\n"), /puste danie/);
  const untitled = collect(section({ title: tr(""), description: tr(""), dishes: [] }));
  assert.strictEqual(untitled.result, null);
  assert.match(untitled.warnings.join("\n"), /brak tytułu i widocznych dań/);
  const bare = collect({ visible: true, order: 1, dishes: [{}] });
  assert.strictEqual(bare.result, null);
});

test("brak tłumaczenia i ceny daje miękkie ostrzeżenia", () => {
  const { result, warnings } = collect(
    section({
      title: tr("ZUPY", "", "SOUPS"),
      description: tr("opis", "", ""),
      dishes: [dish({ name: tr("A", "", "A"), ingredients: tr("x", "x", ""), price: "" })],
    })
  );
  assert.ok(result);
  const text = warnings.join("\n");
  assert.match(text, /Tytuł.*IT/);
  assert.match(text, /Opis sekcji.*IT, EN/);
  assert.match(text, /Nazwa.*IT/);
  assert.match(text, /Opis \/ składniki.*EN/);
  assert.match(text, /brak ceny/);
});

test("danie z samymi wariantami nie ma własnego wiersza; wariant ma cenę", () => {
  const { result, warnings } = collect(
    section({
      dishes: [
        dish({ name: tr(""), ingredients: tr(""), price: "", variants: [dish({ name: tr(""), ingredients: tr("1 os."), price: "55,-" })] }),
      ],
    })
  );
  assert.strictEqual(result.dishes[0].hasRow, false);
  assert.strictEqual(result.dishes[0].variants.length, 1);
  assert.deepStrictEqual(warnings, []);
});

test("nieznane ikony i tagi są pomijane z ostrzeżeniem; zła struktura to błąd twardy", () => {
  const { result, warnings } = collect(section({ dishes: [dish({ icons: ["spicy", "nope"], tags: ["new", "x"] })] }));
  assert.deepStrictEqual(result.dishes[0].icons, ["spicy"]);
  assert.deepStrictEqual(result.dishes[0].tags, ["new"]);
  assert.strictEqual(warnings.length, 2);
  assert.throws(() => collect(section({ dishes: "oops" })), /dishes/);
  assert.throws(() => collect(section({ title: "tekst" })), /obiektu/);
  assert.throws(() => collect([]), /obiekt/);
  assert.throws(() => collect(section({ dishes: [dish({ price: { a: 1 } })] })), /tekstu/);
});

test("niepoprawny JSON w pliku sekcji to błąd z nazwą pliku", () => {
  withContent({ "menu/zla.json": "{ nie json", "menu-info.json": {} }, (dir) => {
    assert.throws(() => loadMenu(dir), /zla\.json.*niepoprawny JSON/);
  });
});

test("pliki inne niż .json w content/menu są ignorowane; brak katalogu to błąd", () => {
  withContent({ "menu/.gitkeep": "", "menu/notatka.txt": "x", "menu/a.json": section(), "menu-info.json": {} }, (dir) => {
    assert.strictEqual(loadMenu(dir).sections.length, 1);
  });
  assert.throws(() => loadMenu(path.join(os.tmpdir(), "nie-istnieje-menu")), /Brak katalogu/);
});

test("brak pliku menu-info.json -> ostrzeżenie i pusta informacja", () => {
  withContent({ "menu/a.json": section() }, (dir) => {
    const { info, warnings } = loadMenu(dir);
    assert.deepStrictEqual(info.glossary, []);
    assert.match(warnings.join("\n"), /menu-info\.json/);
  });
});

test("informacje: ukryte i niekompletne pozycje słownika, ostrzeżenia o tłumaczeniach", () => {
  const warnings = [];
  const info = normalizeInfo(
    {
      note: tr("nota", "", ""),
      allergenNote: tr(""),
      glossary: [
        { visible: true, term: "burrata", definition: tr("a", "b", "") },
        { visible: false, term: "ukryte", definition: tr("x") },
        { visible: true, term: "", definition: tr("bez terminu") },
        { visible: true, term: "bufala", definition: tr("", "", "") },
      ],
    },
    (m) => warnings.push(m)
  );
  assert.deepStrictEqual(info.glossary.map((g) => g.term), ["burrata"]);
  const text = warnings.join("\n");
  assert.match(text, /Tekst informacyjny.*IT, EN/);
  assert.match(text, /burrata.*Definicja.*EN/);
  assert.match(text, /brak terminu/);
  assert.match(text, /bufala.*brak definicji/);
  assert.throws(() => normalizeInfo({ glossary: {} }, () => {}), /glossary/);
});
