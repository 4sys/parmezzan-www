"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { buildSitemap } = require("./sitemap");

test("bez menu: trzy adresy", () => {
  const xml = buildSitemap({ includeMenu: false, date: "2026-01-02" });
  assert.match(xml, /xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  assert.deepStrictEqual(
    [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]),
    ["https://parmezzan.pl/", "https://parmezzan.pl/en/", "https://parmezzan.pl/it/"]
  );
  assert.match(xml, /<lastmod>2026-01-02<\/lastmod>/);
  assert.match(xml, /<changefreq>daily<\/changefreq>/);
  assert.match(xml, /<priority>1\.0<\/priority>/);
});

test("z menu: sześć adresów", () => {
  const xml = buildSitemap({ includeMenu: true, date: "2026-01-02" });
  assert.strictEqual((xml.match(/<loc>/g) || []).length, 6);
  assert.match(xml, /https:\/\/parmezzan\.pl\/en\/menu</);
});

test("zła data rzuca", () => {
  assert.throws(() => buildSitemap({ date: "jutro" }), /YYYY-MM-DD/);
});
