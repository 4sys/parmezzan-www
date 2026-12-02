"use strict";
// Godziny otwarcia z content/settings.json (pole openingHours, maks. 4 wiersze)
// renderowane do kolumny w stopce stron PL/IT/EN i stron menu.

const { escapeHtml } = require("./html");

const MAX_ROWS = 4;
const LANGS = ["pl", "it", "en"];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_DAYS = 60;
const HEADINGS = Object.freeze({ pl: "Godziny otwarcia", it: "Orari di apertura", en: "Opening hours" });
const CLOSED = Object.freeze({ pl: "Zamknięte", it: "Chiuso", en: "Closed" });

const text = (value) => (typeof value === "string" ? value.trim() : "");

function normalizeRow(row, index) {
  const label = `openingHours[${index + 1}]`;
  if (row === null || typeof row !== "object" || Array.isArray(row)) {
    throw new Error(`Ustawienie "${label}" musi być obiektem.`);
  }
  const days = row.days && typeof row.days === "object" ? row.days : {};
  const closed = row.closed === undefined ? false : row.closed;
  if (typeof closed !== "boolean") throw new Error(`Ustawienie "${label}.closed" musi być wartością true lub false.`);
  const normalized = {
    days: Object.freeze(Object.fromEntries(LANGS.map((l) => [l, text(days[l])]))),
    // Dzień zamknięty: godziny są ignorowane (nie są też walidowane).
    from: closed ? "" : text(row.from),
    to: closed ? "" : text(row.to),
    closed,
  };
  LANGS.forEach((l) => {
    if (normalized.days[l].length > MAX_DAYS) {
      throw new Error(`Ustawienie "${label}.days.${l}" jest za długie (max ${MAX_DAYS} znaków).`);
    }
  });
  ["from", "to"].forEach((key) => {
    if (normalized[key] && !TIME_RE.test(normalized[key])) {
      throw new Error(`Ustawienie "${label}.${key}" musi mieć format GG:MM (np. 09:00), jest "${normalized[key]}".`);
    }
  });
  return Object.freeze(normalized);
}

/** Waliduje pole openingHours (brak = pusta lista). Zwraca zamrożoną tablicę wierszy. */
function normalizeOpeningHours(raw) {
  if (raw === undefined) return Object.freeze([]);
  if (!Array.isArray(raw)) throw new Error('Ustawienie "openingHours" musi być listą.');
  if (raw.length > MAX_ROWS) {
    throw new Error(`Ustawienie "openingHours" może mieć najwyżej ${MAX_ROWS} wiersze (jest ${raw.length}).`);
  }
  return Object.freeze(raw.map(normalizeRow));
}

const isBlank = (row) => !row.closed && !row.from && !row.to && LANGS.every((l) => !row.days[l]);

/**
 * Wiersze do pokazania: wypełnione dni (PL) i obie godziny. Brak tłumaczenia dni → tekst PL.
 * Wiersz pusty jest pomijany po cichu, wiersz częściowo wypełniony — z ostrzeżeniem.
 */
function visibleRows(rows) {
  const warnings = [];
  const visible = [];
  rows.forEach((row, index) => {
    if (isBlank(row)) return;
    const n = index + 1;
    if (row.closed && !row.days.pl) {
      warnings.push(`Godziny otwarcia: wiersz ${n} jest oznaczony jako zamknięty, ale nie ma dni PL — pominięty.`);
      return;
    }
    if (!row.closed && (!row.days.pl || !row.from || !row.to)) {
      warnings.push(`Godziny otwarcia: wiersz ${n} jest niepełny (wymagane dni PL oraz godziny od i do) — pominięty.`);
      return;
    }
    const days = { ...row.days };
    ["it", "en"].forEach((l) => {
      if (!days[l]) {
        warnings.push(`Godziny otwarcia: wiersz ${n} nie ma dni w języku ${l.toUpperCase()} — użyto tekstu PL.`);
        days[l] = days.pl;
      }
    });
    visible.push(Object.freeze({ days: Object.freeze(days), from: row.from, to: row.to, closed: row.closed }));
  });
  return { rows: visible, warnings };
}

/** PL/IT: 11:00; EN: 11AM, 9:30PM (jak dotychczas na stronie angielskiej). */
function formatTime(value, lang) {
  if (lang !== "en") return value;
  const [h, m] = value.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  const suffix = h < 12 ? "AM" : "PM";
  return m === 0 ? `${hour}${suffix}` : `${hour}:${String(m).padStart(2, "0")}${suffix}`;
}

/** HTML kolumny (wnętrze bloku settings:opening-hours) w układzie jak w obecnej stopce. */
function renderOpeningHours(rows, lang, { indent = "", eol = "\n" } = {}) {
  if (!LANGS.includes(lang)) throw new Error(`Nieznany język godzin otwarcia: ${lang}`);
  const lines = [
    "<div>",
    `  <h4 class="font-semibold text-white text-2xl font-sansita">${HEADINGS[lang]}</h4>`,
    '  <div class="mt-3 grid space-y-3 text-white/70">',
    ...rows.flatMap((row) => [
      '    <div class="flex w-full justify-between gap-3">',
      `      <p>${escapeHtml(row.days[lang])}</p>`,
      `      <p>${row.closed ? CLOSED[lang] : `${formatTime(row.from, lang)} - ${formatTime(row.to, lang)}`}</p>`,
      "    </div>",
    ]),
    "  </div>",
    "</div>",
  ];
  return lines.map((line) => indent + line).join(eol) + eol;
}

/** Akcja dla applyBlock: zachowuje wcięcie i końce linii bloku ze strony źródłowej. */
function openingHoursAction(rows, lang) {
  return (content) => {
    const indent = (/^([ \t]*)\S/m.exec(content) || ["", ""])[1];
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    return renderOpeningHours(rows, lang, { indent, eol });
  };
}

module.exports = {
  normalizeOpeningHours,
  visibleRows,
  formatTime,
  renderOpeningHours,
  openingHoursAction,
  MAX_ROWS,
};
