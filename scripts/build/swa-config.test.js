"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { buildSwaConfig, PANEL_CSP } = require("./swa-config");

const routes = (o) => buildSwaConfig(o).routes.map((r) => r.route);

test("stałe części konfiguracji", () => {
  const c = buildSwaConfig({ siteEnabled: true, menuMode: "website" });
  assert.strictEqual(c.trailingSlash, "auto");
  assert.strictEqual(c.platform.apiRuntime, "node:22");
  assert.strictEqual(c.responseOverrides["404"].statusCode, 404);
  assert.strictEqual(c.globalHeaders["X-Frame-Options"], "SAMEORIGIN");
});

test("CSP panelu pozwala na WebAssembly (dekodowanie HEIC), ale nie na 'unsafe-eval'", () => {
  assert.match(PANEL_CSP, /script-src[^;]*'wasm-unsafe-eval'/);
  assert.doesNotMatch(PANEL_CSP, /'unsafe-eval'/);
});

test("/zarzadzanie* pierwszy, potem /api/*", () => {
  for (const siteEnabled of [true, false]) {
    const c = buildSwaConfig({ siteEnabled, menuMode: "website" });
    assert.strictEqual(c.routes[0].route, "/zarzadzanie*");
    assert.strictEqual(c.routes[0].headers["Content-Security-Policy"], PANEL_CSP);
    assert.strictEqual(c.routes[1].route, "/api/*");
  }
});

test("menu website: brak tras menu", () => {
  assert.deepStrictEqual(routes({ siteEnabled: true, menuMode: "website" }), [
    "/zarzadzanie*", "/api/*", "/maintenance", "/maintenance.html", "/index.html",
  ]);
});

test("menu hidden: przekierowania do stron głównych", () => {
  const r = buildSwaConfig({ siteEnabled: true, menuMode: "hidden" }).routes;
  const find = (p) => r.find((x) => x.route === p);
  assert.strictEqual(r.length, 11);
  assert.strictEqual(find("/menu").redirect, "/");
  assert.strictEqual(find("/en/menu.html").redirect, "/en/");
  assert.strictEqual(find("/it/menu").redirect, "/it/");
  assert.strictEqual(find("/it/menu").statusCode, 302);
});

test("menu pdf: sześć tras na pdfUrl", () => {
  const r = buildSwaConfig({ siteEnabled: true, menuMode: "pdf", pdfUrl: "/assets/menu/a.pdf" }).routes;
  const menu = r.filter((x) => /menu/.test(x.route) && !/maintenance/.test(x.route));
  assert.strictEqual(menu.length, 6);
  assert.ok(menu.every((x) => x.redirect === "/assets/menu/a.pdf" && x.statusCode === 302));
  assert.throws(() => buildSwaConfig({ siteEnabled: true, menuMode: "pdf" }), /PDF/);
});

test("siteEnabled=false: kolejność i catch-all na końcu", () => {
  const c = buildSwaConfig({ siteEnabled: false, menuMode: "hidden" });
  assert.deepStrictEqual(c.routes.map((r) => r.route), [
    "/zarzadzanie*", "/api/*", "/assets/*", "/css/*", "/robots.txt", "/maintenance", "/maintenance.html", "/*",
  ]);
  const last = c.routes[c.routes.length - 1];
  assert.deepStrictEqual(last, { route: "/*", redirect: "/maintenance", statusCode: 302 });
  assert.strictEqual(c.routes[5].headers["Cache-Control"], "no-store");
});

test("404 przy wyłączonej stronie pokazuje stronę prac technicznych, nie stronę główną", () => {
  const off = buildSwaConfig({ siteEnabled: false, menuMode: "hidden", pdfUrl: null });
  assert.strictEqual(off.responseOverrides["404"].rewrite, "/maintenance.html");
  const on = buildSwaConfig({ siteEnabled: true, menuMode: "hidden", pdfUrl: null });
  assert.strictEqual(on.responseOverrides["404"].rewrite, "/index.html");
});
