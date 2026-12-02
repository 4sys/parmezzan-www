"use strict";

const HOST = "https://parmezzan.pl";
const BASE_PATHS = ["/", "/en/", "/it/"];
const MENU_PATHS = ["/menu", "/en/menu", "/it/menu"];

/** Generuje sitemap.xml (sitemaps.org 0.9). date: YYYY-MM-DD. */
function buildSitemap({ includeMenu = false, date }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) throw new Error("Sitemap: data musi mieć format YYYY-MM-DD.");
  const paths = includeMenu ? BASE_PATHS.concat(MENU_PATHS) : BASE_PATHS;
  const urls = paths.map(
    (p) =>
      `  <url>\n    <loc>${HOST}${p}</loc>\n    <lastmod>${date}</lastmod>\n` +
      "    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>"
  );
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.join("\n") +
    "\n</urlset>\n"
  );
}

module.exports = { buildSitemap };
