"use strict";

const ANY_MARKER_RE = /settings:[a-z-]*:(start|end)/;

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Znajduje pary markerów o danej nazwie; rzuca przy niesparowanych/zagnieżdżonych. */
function findBlocks(html, name) {
  const re = new RegExp(`<!--\\s*settings:${escapeRegExp(name)}:(start|end)\\s*-->`, "g");
  const blocks = [];
  let open = null;
  let m;
  while ((m = re.exec(html)) !== null) {
    const token = { index: m.index, end: m.index + m[0].length };
    if (m[1] === "start") {
      if (open) throw new Error(`Blok "${name}": zagnieżdżony marker start.`);
      open = token;
    } else {
      if (!open) throw new Error(`Blok "${name}": marker end bez startu.`);
      blocks.push({ start: open, end: token });
      open = null;
    }
  }
  if (open) throw new Error(`Blok "${name}": marker start bez końca.`);
  return blocks;
}

/** Rozszerza zakres [from,to) o całą linię, gdy po obu stronach jest tylko białe tło. */
function lineBounds(html, from, to) {
  const lineStart = html.lastIndexOf("\n", from - 1) + 1;
  const nl = html.indexOf("\n", to);
  const lineEnd = nl === -1 ? html.length : nl + 1;
  const before = html.slice(lineStart, from);
  const after = html.slice(to, nl === -1 ? html.length : nl);
  if (/^[ \t]*$/.test(before) && /^[ \t\r]*$/.test(after)) return [lineStart, lineEnd];
  return [from, to];
}

function replaceBlock(html, block, action) {
  const { start, end } = block;
  if (action === "remove") {
    const [a] = lineBounds(html, start.index, start.end);
    const [, b] = lineBounds(html, end.index, end.end);
    return html.slice(0, a) + html.slice(b);
  }
  const [sa, sb] = lineBounds(html, start.index, start.end);
  const [ea, eb] = lineBounds(html, end.index, end.end);
  const inner = html.slice(sb, ea);
  return html.slice(0, sa) + (action === "keep" ? inner : action(inner)) + html.slice(eb);
}

/**
 * action: 'keep' | 'remove' | (content) => content.
 * Przetwarza wszystkie pary o nazwie `name` (od końca, by indeksy się nie przesuwały).
 */
function applyBlock(html, name, action, { required = false } = {}) {
  if (action !== "keep" && action !== "remove" && typeof action !== "function") {
    throw new Error(`Blok "${name}": nieznana akcja.`);
  }
  const blocks = findBlocks(html, name);
  if (required && blocks.length !== 1) {
    throw new Error(`Blok "${name}": oczekiwano 1 pary markerów, znaleziono ${blocks.length}.`);
  }
  return blocks.reduceRight((acc, block) => replaceBlock(acc, block, action), html);
}

function assertNoMarkers(html, label) {
  if (ANY_MARKER_RE.test(html)) {
    throw new Error(`${label}: po przetworzeniu pozostał marker "settings:".`);
  }
}

function menuLinkAction(mode, pdfUrl) {
  if (mode === "hidden") return "remove";
  if (mode === "website") return "keep";
  return (content) =>
    content.replace(/href="[^"]*menu\.html"/g, () => `href="${pdfUrl}" target="_blank" rel="noopener"`);
}

function renderMaintenanceMessage(message) {
  return ["pl", "it", "en"]
    .map((l) => `<p lang="${l}">${escapeHtml(message[l]).replace(/\r?\n/g, "<br>")}</p>`)
    .join("\n");
}

module.exports = {
  applyBlock,
  assertNoMarkers,
  escapeHtml,
  menuLinkAction,
  renderMaintenanceMessage,
};
