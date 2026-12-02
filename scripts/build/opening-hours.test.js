"use strict";
const test = require("node:test");
const assert = require("node:assert");
const {
  normalizeOpeningHours,
  visibleRows,
  formatTime,
  renderOpeningHours,
  openingHoursAction,
} = require("./opening-hours");
const { applyBlock } = require("./html");

const row = (pl, it, en, from, to) => ({ days: { pl, it, en }, from, to });
const EMPTY = row("", "", "", "", "");
const DEFAULT = [
  row("Poniedziałek - Środa", "Lunedì - Mercoledì", "Monday - Wednesday", "11:00", "19:00"),
  row("Czwartek - Sobota", "Giovedì - Sabato", "Thursday - Saturday", "11:00", "22:00"),
  row("Niedziela", "Domenica", "Sunday", "12:00", "21:30"),
  EMPTY,
];

const rendered = (raw, lang) => renderOpeningHours(visibleRows(normalizeOpeningHours(raw)).rows, lang);
const countRows = (html) => (html.match(/justify-between/g) || []).length;

test("normalizeOpeningHours: brak pola = pusta lista, maks. 4 wiersze", () => {
  assert.deepStrictEqual(normalizeOpeningHours(undefined), []);
  assert.strictEqual(normalizeOpeningHours(DEFAULT).length, 4);
  assert.throws(() => normalizeOpeningHours([...DEFAULT, EMPTY]), /najwyżej 4/);
  assert.throws(() => normalizeOpeningHours({}), /listą/);
  assert.throws(() => normalizeOpeningHours([null]), /obiektem/);
});

test("normalizeOpeningHours: niepoprawny format godziny → błąd", () => {
  for (const bad of ["9:00", "24:00", "11.00", "11:60", "abc"]) {
    assert.throws(() => normalizeOpeningHours([row("Pon", "Lun", "Mon", bad, "19:00")]), /GG:MM/, bad);
  }
  assert.throws(() => normalizeOpeningHours([row("Pon", "Lun", "Mon", "11:00", "7pm")]), /\.to/);
});

test("render: 0–4 wierszy, pusty wiersz pomijany bez ostrzeżenia", () => {
  assert.strictEqual(countRows(rendered([], "pl")), 0);
  assert.strictEqual(countRows(rendered([EMPTY, EMPTY, EMPTY, EMPTY], "pl")), 0);
  assert.strictEqual(countRows(rendered(DEFAULT.slice(0, 1), "pl")), 1);
  assert.strictEqual(countRows(rendered(DEFAULT, "pl")), 3);
  const four = [...DEFAULT.slice(0, 3), row("Święta", "Festivi", "Holidays", "12:00", "18:00")];
  assert.strictEqual(countRows(rendered(four, "pl")), 4);
  assert.deepStrictEqual(visibleRows(normalizeOpeningHours(DEFAULT)).warnings, []);
});

test("render: wiersz niepełny pomijany z ostrzeżeniem", () => {
  const { rows, warnings } = visibleRows(normalizeOpeningHours([row("Pon", "Lun", "Mon", "11:00", ""), DEFAULT[0]]));
  assert.strictEqual(rows.length, 1);
  assert.match(warnings[0], /wiersz 1 jest niepełny/);
});

test("render: brak tłumaczenia dni → tekst PL z ostrzeżeniem", () => {
  const { rows, warnings } = visibleRows(normalizeOpeningHours([row("Niedziela", "", "Sunday", "12:00", "21:30")]));
  assert.strictEqual(rows[0].days.it, "Niedziela");
  assert.strictEqual(warnings.length, 1);
});

test("formatTime: PL/IT bez zmian, EN jak dotychczas na stronie (11AM, 9:30PM)", () => {
  assert.strictEqual(formatTime("19:00", "pl"), "19:00");
  assert.strictEqual(formatTime("11:00", "en"), "11AM");
  assert.strictEqual(formatTime("19:00", "en"), "7PM");
  assert.strictEqual(formatTime("12:00", "en"), "12PM");
  assert.strictEqual(formatTime("21:30", "en"), "9:30PM");
  assert.strictEqual(formatTime("00:15", "en"), "12:15AM");
});

test("render: treść zgodna z dotychczasową stopką (PL, IT, EN)", () => {
  const pl = rendered(DEFAULT, "pl");
  assert.match(pl, /<h4 class="font-semibold text-white text-2xl font-sansita">Godziny otwarcia<\/h4>/);
  assert.match(pl, /<p>Poniedziałek - Środa<\/p>\n\s*<p>11:00 - 19:00<\/p>/);
  assert.match(rendered(DEFAULT, "it"), /Orari di apertura[\s\S]*<p>Domenica<\/p>\n\s*<p>12:00 - 21:30<\/p>/);
  assert.match(rendered(DEFAULT, "en"), /Opening hours[\s\S]*<p>Sunday<\/p>\n\s*<p>12PM - 9:30PM<\/p>/);
});

test("render: tekst dni jest escapowany", () => {
  const html = rendered([row("<b>Pon</b>", "x", "y", "11:00", "12:00")], "pl");
  assert.ok(html.includes("&lt;b&gt;Pon&lt;/b&gt;"));
  assert.ok(!html.includes("<b>"));
});

test("openingHoursAction: zachowuje wcięcie i CRLF bloku", () => {
  const page = "<footer>\r\n        <!-- settings:opening-hours:start -->\r\n        <div>stare</div>\r\n" +
    "        <!-- settings:opening-hours:end -->\r\n</footer>\r\n";
  const rows = visibleRows(normalizeOpeningHours(DEFAULT.slice(0, 1))).rows;
  const out = applyBlock(page, "opening-hours", openingHoursAction(rows, "pl"), { required: true });
  assert.ok(!out.includes("stare"));
  assert.ok(out.includes("\r\n        <div>\r\n          <h4"));
  assert.ok(!/[^\r]\n/.test(out));
});

const closedRow = (from, to, pl = "Poniedziałek") => ({ ...row(pl, "Lunedì", "Monday", from, to), closed: true });

test("closed: z pustymi godzinami → „Zamknięte” / „Chiuso” / „Closed”", () => {
  const raw = [closedRow("", "")];
  assert.match(rendered(raw, "pl"), /<p>Poniedziałek<\/p>\n\s*<p>Zamknięte<\/p>/);
  assert.match(rendered(raw, "it"), /<p>Lunedì<\/p>\n\s*<p>Chiuso<\/p>/);
  assert.match(rendered(raw, "en"), /<p>Monday<\/p>\n\s*<p>Closed<\/p>/);
  assert.deepStrictEqual(visibleRows(normalizeOpeningHours(raw)).warnings, []);
});

test("closed: wpisane (nawet błędne) godziny są ignorowane", () => {
  const html = rendered([closedRow("11:00", "19:00"), closedRow("9:00", "abc", "Wtorek")], "pl");
  assert.strictEqual(countRows(html), 2);
  assert.ok(!html.includes("11:00") && !html.includes("abc"));
});

test("closed bez dni → pominięty z ostrzeżeniem", () => {
  const { rows, warnings } = visibleRows(normalizeOpeningHours([closedRow("", "", ""), DEFAULT[0]]));
  assert.strictEqual(rows.length, 1);
  assert.match(warnings[0], /wiersz 1 .*zamknięty.*pominięty/);
});

test("closed: musi być wartością logiczną; closed=false działa jak dotąd", () => {
  assert.throws(() => normalizeOpeningHours([{ ...DEFAULT[0], closed: "tak" }]), /closed/);
  const withFalse = DEFAULT.map((r) => ({ ...r, closed: false }));
  assert.strictEqual(rendered(withFalse, "pl"), rendered(DEFAULT, "pl"));
  assert.throws(() => normalizeOpeningHours([{ ...DEFAULT[0], from: "9:00", closed: false }]), /GG:MM/);
});
