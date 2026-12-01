"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { applyBlock, assertNoMarkers, menuLinkAction, renderMaintenanceMessage } = require("./html");

const S = (n) => `<!-- settings:${n}:start -->`;
const E = (n) => `<!-- settings:${n}:end -->`;
const page = `<div>\n  ${S("a")}\n  <a href="menu.html">M</a>\n  ${E("a")}\n</div>\n`;

test("keep usuwa tylko linie markerów", () => {
  assert.strictEqual(applyBlock(page, "a", "keep"), `<div>\n  <a href="menu.html">M</a>\n</div>\n`);
});

test("remove usuwa blok z liniami markerów", () => {
  assert.strictEqual(applyBlock(page, "a", "remove"), "<div>\n</div>\n");
});

test("funkcja przekształca zawartość", () => {
  const out = applyBlock(page, "a", menuLinkAction("pdf", "/assets/menu/x.pdf"));
  assert.match(out, /href="\/assets\/menu\/x\.pdf" target="_blank" rel="noopener"/);
  assert.doesNotMatch(out, /settings:/);
});

test("zachowuje CRLF", () => {
  const crlf = page.replace(/\n/g, "\r\n");
  assert.strictEqual(applyBlock(crlf, "a", "remove"), "<div>\r\n</div>\r\n");
  assert.strictEqual(applyBlock(crlf, "a", "keep"), `<div>\r\n  <a href="menu.html">M</a>\r\n</div>\r\n`);
});

test("markery inline (w jednej linii)", () => {
  assert.strictEqual(applyBlock(`x ${S("a")}y${E("a")} z`, "a", (c) => c.toUpperCase()), "x Y z");
  assert.strictEqual(applyBlock(`x ${S("a")}y${E("a")} z`, "a", "remove"), "x  z");
});

test("wiele par obsługiwane, required wymaga dokładnie jednej", () => {
  const two = page + page;
  assert.strictEqual(applyBlock(two, "a", "remove"), "<div>\n</div>\n<div>\n</div>\n");
  assert.throws(() => applyBlock(two, "a", "keep", { required: true }), /"a"/);
  assert.throws(() => applyBlock("nic", "a", "keep", { required: true }), /"a"/);
  assert.strictEqual(applyBlock("nic", "a", "keep"), "nic");
});

test("niesparowane i zagnieżdżone rzucają", () => {
  assert.throws(() => applyBlock(S("a"), "a", "keep"), /"a"/);
  assert.throws(() => applyBlock(E("a"), "a", "keep"), /"a"/);
  assert.throws(() => applyBlock(`${S("a")}${S("a")}${E("a")}${E("a")}`, "a", "keep"), /"a"/);
});

test("menuLinkAction hidden/website", () => {
  assert.strictEqual(menuLinkAction("hidden"), "remove");
  assert.strictEqual(menuLinkAction("website"), "keep");
});

test("assertNoMarkers", () => {
  assert.throws(() => assertNoMarkers(S("b"), "x.html"), /x\.html/);
  assert.doesNotThrow(() => assertNoMarkers("<p></p>", "x"));
});

test("komunikat prac technicznych jest escapowany", () => {
  const out = renderMaintenanceMessage({
    pl: "<script>alert(1)</script> & \"'",
    it: "a\nb",
    en: "c",
  });
  assert.doesNotMatch(out, /<script>/);
  assert.match(out, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;&#39;/);
  assert.match(out, /<p lang="it">a<br>b<\/p>/);
  assert.strictEqual(out.split("\n").length, 3);
});
