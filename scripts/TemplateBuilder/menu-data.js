"use strict";
// Wczytanie i normalizacja treści menu z content/menu/*.json (po jednym pliku na sekcję)
// oraz content/menu-info.json (informacje pod menu). Walidacja jest „miękka”: braki dają
// ostrzeżenia (lista zwracana w `warnings`), błąd rzucany jest tylko dla danych, których nie da się
// wyrenderować (niepoprawny JSON, zły typ pola).
const fs = require("fs");
const path = require("path");

const LANGS = ["pl", "it", "en"];

// Stała lista ikon i tagów wybieranych w panelu; tłumaczenia tagów są w kodzie.
const ICONS = ["vegetarian", "spicy"];
const TAGS = {
  new: { pl: "NOWOŚĆ", it: "NOVITÀ", en: "NEW" },
  recommended: { pl: "POLECANE", it: "CONSIGLIATO", en: "RECOMMENDED" },
  "gluten-free": { pl: "BEZ GLUTENU", it: "SENZA GLUTINE", en: "GLUTEN FREE" },
  seasonal: { pl: "SEZONOWE", it: "STAGIONALE", en: "SEASONAL" },
  "meat-free": { pl: "BEZ MIĘSA", it: "SENZA CARNE", en: "MEAT FREE" },
};

const isBlank = (value) => value.trim() === "";
const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** Tekst z danych: brak -> "", liczba -> tekst, inny typ -> błąd twardy. */
function text(value, where) {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  throw new Error(`${where}: oczekiwano tekstu.`);
}

/** Obiekt {pl, it, en} z tekstami (brakujące języki -> ""). */
function translations(value, where) {
  if (value === undefined || value === null) return Object.fromEntries(LANGS.map((l) => [l, ""]));
  if (!isPlainObject(value)) throw new Error(`${where}: oczekiwano obiektu z polami pl, it, en.`);
  return Object.fromEntries(LANGS.map((l) => [l, text(value[l], `${where}.${l}`)]));
}

const filledLangs = (tr) => LANGS.filter((l) => !isBlank(tr[l]));
const missingLangs = (tr) => LANGS.filter((l) => isBlank(tr[l]));
const hasAny = (tr) => filledLangs(tr).length > 0;

/** Ostrzeżenie, gdy pole jest wypełnione tylko w części języków. */
function warnPartial(tr, label, where, warn) {
  const missing = missingLangs(tr);
  if (hasAny(tr) && missing.length > 0) {
    warn(`Menu: ${where}: brak tłumaczenia pola „${label}” (${missing.map((l) => l.toUpperCase()).join(", ")}).`);
  }
}

/** Przełącznik „Widoczne”: tylko `false` ukrywa; inna niż logiczna wartość daje ostrzeżenie. */
function isVisible(raw, where, warn) {
  if (raw.visible !== undefined && typeof raw.visible !== "boolean") {
    warn(`Menu: ${where}: pole „Widoczne” ma nieprawidłową wartość — traktuję jako włączone.`);
    return true;
  }
  return raw.visible !== false;
}

function knownValues(list, known, label, where, warn) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list)) throw new Error(`${where}: pole „${label}” musi być listą.`);
  return list.filter((id) => {
    if (known.includes(id)) return true;
    warn(`Menu: ${where}: nieznana wartość „${id}” w polu „${label}” — pominięta.`);
    return false;
  });
}

/** Zwraca znormalizowane danie albo null (ukryte / puste). `variants` tylko na poziomie głównym. */
function normalizeDish(raw, where, warn, allowVariants) {
  if (!isPlainObject(raw)) throw new Error(`${where}: danie musi być obiektem.`);
  if (!isVisible(raw, where, warn)) return null;
  const dish = {
    name: translations(raw.name, `${where}.name`),
    ingredients: translations(raw.ingredients, `${where}.ingredients`),
    price: text(raw.price, `${where}.price`),
    icons: knownValues(raw.icons, ICONS, "Ikony", where, warn),
    tags: knownValues(raw.tags, Object.keys(TAGS), "Tagi", where, warn),
    variants: [],
  };
  if (allowVariants && raw.variants !== undefined && raw.variants !== null) {
    if (!Array.isArray(raw.variants)) throw new Error(`${where}: pole „variants” musi być listą.`);
    dish.variants = raw.variants
      .map((v, i) => normalizeDish(v, `${where}, wariant nr ${i + 1}`, warn, false))
      .filter(Boolean);
  } else if (!allowVariants && Array.isArray(raw.variants) && raw.variants.length > 0) {
    warn(`Menu: ${where}: warianty wariantu nie są obsługiwane — pominięte.`);
  }
  dish.hasRow = hasAny(dish.name) || hasAny(dish.ingredients) || !isBlank(dish.price);
  if (!dish.hasRow && dish.variants.length === 0) {
    warn(`Menu: ${where}: puste danie (bez nazwy, opisu i ceny) — pominięte.`);
    return null;
  }
  if (dish.hasRow) {
    warnPartial(dish.name, "Nazwa", where, warn);
    warnPartial(dish.ingredients, "Opis / składniki", where, warn);
    if (isBlank(dish.price) && dish.variants.length === 0) warn(`Menu: ${where}: brak ceny.`);
  }
  return dish;
}

function normalizeSection(raw, file, warn) {
  const where = `sekcja „${file}”`;
  if (!isPlainObject(raw)) throw new Error(`${file}: plik sekcji musi zawierać obiekt JSON.`);
  if (!isVisible(raw, where, warn)) return null;
  if (raw.dishes !== undefined && raw.dishes !== null && !Array.isArray(raw.dishes)) {
    throw new Error(`${file}: pole „dishes” musi być listą.`);
  }
  const hasOrder = typeof raw.order === "number" && Number.isFinite(raw.order);
  if (!hasOrder) warn(`Menu: ${where}: brak liczby w polu „Kolejność” — sekcja trafia na koniec.`);
  const section = {
    file,
    order: hasOrder ? raw.order : Infinity,
    title: translations(raw.title, `${file}: title`),
    description: translations(raw.description, `${file}: description`),
    dishes: (raw.dishes || [])
      .map((d, i) => normalizeDish(d, `${where}, danie nr ${i + 1}`, warn, true))
      .filter(Boolean),
  };
  if (!hasAny(section.title)) warn(`Menu: ${where}: brak tytułu sekcji.`);
  warnPartial(section.title, "Tytuł", where, warn);
  warnPartial(section.description, "Opis sekcji", where, warn);
  if (section.dishes.length === 0) {
    if (!hasAny(section.title) && !hasAny(section.description)) {
      warn(`Menu: ${where}: brak tytułu i widocznych dań — sekcja pominięta.`);
      return null;
    }
    warn(`Menu: ${where}: brak widocznych dań — wyświetlany sam nagłówek sekcji.`);
  }
  return section;
}

/** Sekcje menu z folderu (pliki *.json), posortowane wg „Kolejność”, potem wg nazwy pliku. */
function loadSections(dir, warn) {
  if (!fs.existsSync(dir)) throw new Error(`Brak katalogu z treścią menu: ${dir}`);
  const files = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".json"))
    .map((e) => e.name)
    .sort();
  const sections = files
    .map((file) => {
      let raw;
      try {
        raw = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      } catch (e) {
        throw new Error(`content/menu/${file}: niepoprawny JSON (${e.message}).`);
      }
      return normalizeSection(raw, file, warn);
    })
    .filter(Boolean);
  if (sections.length === 0) warn("Menu: żadna sekcja nie jest widoczna — strona menu będzie pusta.");
  return sections.sort((a, b) => a.order - b.order || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}

/** Informacje pod menu: opis, słownik pojęć i uwaga o alergenach. */
function normalizeInfo(raw, warn) {
  if (!isPlainObject(raw)) throw new Error("content/menu-info.json musi zawierać obiekt JSON.");
  if (raw.glossary !== undefined && raw.glossary !== null && !Array.isArray(raw.glossary)) {
    throw new Error("content/menu-info.json: pole „glossary” musi być listą.");
  }
  const info = {
    note: translations(raw.note, "menu-info: note"),
    allergenNote: translations(raw.allergenNote, "menu-info: allergenNote"),
    glossary: [],
  };
  warnPartial(info.note, "Tekst informacyjny", "informacje pod menu", warn);
  warnPartial(info.allergenNote, "Uwaga o alergenach", "informacje pod menu", warn);
  (raw.glossary || []).forEach((item, i) => {
    const where = `informacje pod menu, słownik, pozycja nr ${i + 1}`;
    if (!isPlainObject(item)) throw new Error(`${where}: pozycja musi być obiektem.`);
    if (!isVisible(item, where, warn)) return;
    const term = text(item.term, `${where}.term`);
    const definition = translations(item.definition, `${where}.definition`);
    if (isBlank(term)) {
      if (hasAny(definition)) warn(`Menu: ${where}: brak terminu — pozycja pominięta.`);
      return;
    }
    if (!hasAny(definition)) {
      warn(`Menu: ${where} („${term.trim()}”): brak definicji — pozycja pominięta.`);
      return;
    }
    warnPartial(definition, "Definicja", `${where} („${term.trim()}”)`, warn);
    info.glossary.push({ term, definition });
  });
  return info;
}

function loadInfo(file, warn) {
  if (!fs.existsSync(file)) {
    warn("Menu: brak pliku content/menu-info.json — pokazuję tylko legendę ikon.");
    return normalizeInfo({}, warn);
  }
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`content/menu-info.json: niepoprawny JSON (${e.message}).`);
  }
  return normalizeInfo(raw, warn);
}

/** Całość treści menu: `{ sections, info, warnings }`. Ostrzeżenia trafiają też do `onWarn`. */
function loadMenu(contentDir, onWarn = () => {}) {
  const warnings = [];
  const warn = (message) => {
    warnings.push(message);
    onWarn(message);
  };
  const sections = loadSections(path.join(contentDir, "menu"), warn);
  const info = loadInfo(path.join(contentDir, "menu-info.json"), warn);
  return { sections, info, warnings };
}

module.exports = { loadMenu, normalizeInfo, normalizeSection, normalizeDish, LANGS, ICONS, TAGS };
