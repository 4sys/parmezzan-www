"use strict";

const PANEL_CSP =
  "default-src 'self'; script-src 'self' https://unpkg.com 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; " +
  "font-src 'self' https://cdn.jsdelivr.net; img-src 'self' blob: data: https://*.githubusercontent.com; " +
  "media-src 'self' blob:; frame-src blob:; " +
  "connect-src 'self' blob: data: https://unpkg.com https://api.github.com https://www.githubstatus.com; " +
  "manifest-src blob:; worker-src blob:; object-src 'none'; base-uri 'self'; form-action 'self'; " +
  "frame-ancestors 'none'";

const GLOBAL_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Strict-Transport-Security": "max-age=31536000",
  "Content-Security-Policy": "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
};

const MENU_ROUTES = [
  ["/menu", "/"],
  ["/menu.html", "/"],
  ["/en/menu", "/en/"],
  ["/en/menu.html", "/en/"],
  ["/it/menu", "/it/"],
  ["/it/menu.html", "/it/"],
];

function baseRoutes() {
  return [
    {
      route: "/zarzadzanie*",
      headers: {
        "Content-Security-Policy": PANEL_CSP,
        "X-Frame-Options": "DENY",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "no-cache",
      },
    },
    { route: "/api/*" },
  ];
}

const MAINTENANCE_HEADERS = Object.freeze({ "X-Robots-Tag": "noindex", "Cache-Control": "no-store" });

function maintenanceRoutes() {
  return [
    { route: "/assets/*" },
    { route: "/css/*" },
    { route: "/robots.txt" },
    // trailingSlash "auto" przekierowuje /maintenance.html -> /maintenance, więc wyjątek obejmuje
    // obie postacie, a cel przekierowania to postać kanoniczna (bez pętli przekierowań).
    { route: "/maintenance", headers: MAINTENANCE_HEADERS },
    { route: "/maintenance.html", headers: MAINTENANCE_HEADERS },
    { route: "/*", redirect: "/maintenance", statusCode: 302 },
  ];
}

function liveRoutes(menuMode, pdfUrl) {
  const routes = [
    { route: "/maintenance", redirect: "/", statusCode: 302 },
    { route: "/maintenance.html", redirect: "/", statusCode: 302 },
    { route: "/index.html", redirect: "/", statusCode: 301 },
  ];
  if (menuMode === "website") return routes;
  return routes.concat(
    MENU_ROUTES.map(([route, home]) => ({
      route,
      redirect: menuMode === "pdf" ? pdfUrl : home,
      statusCode: 302,
    }))
  );
}

function buildSwaConfig({ siteEnabled, menuMode, pdfUrl }) {
  if (siteEnabled && menuMode === "pdf" && !pdfUrl) {
    throw new Error('Tryb menu "pdf" wymaga adresu pliku PDF.');
  }
  return {
    trailingSlash: "auto",
    // Przy wyłączonej stronie brakujący plik pod wyjątkami (/assets/*, /zarzadzanie* …) nie może pokazać strony głównej.
    responseOverrides: { 404: { rewrite: siteEnabled ? "/index.html" : "/maintenance.html", statusCode: 404 } },
    platform: { apiRuntime: "node:22" },
    globalHeaders: { ...GLOBAL_HEADERS },
    routes: baseRoutes().concat(siteEnabled ? liveRoutes(menuMode, pdfUrl) : maintenanceRoutes()),
  };
}

module.exports = { buildSwaConfig, PANEL_CSP };
