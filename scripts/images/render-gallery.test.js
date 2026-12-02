const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { renderGallery } = require("./render-gallery");
const { loadGallery, VARIANTS } = require("./lib");

const page = "<main>\n  <!-- gallery:start (x) -->\n  <!-- gallery:end -->\n</main>\n";

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gallery-"));
  for (const p of ["index.html", "en/index.html", "it/index.html"]) {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
    fs.writeFileSync(path.join(root, p), page);
  }
  for (const v of Object.keys(VARIANTS)) {
    fs.mkdirSync(path.join(root, "assets", "images", v), { recursive: true });
    for (const i of loadGallery()) fs.writeFileSync(path.join(root, "assets", "images", v, `${i.name}.webp`), "");
  }
  return root;
}

test("renderGallery: check nie zapisuje, zapis aktualizuje, potem czysto", () => {
  const root = makeRoot();
  try {
    assert.strictEqual(renderGallery({ root, check: true }).changed.length, 3);
    assert.strictEqual(fs.readFileSync(path.join(root, "index.html"), "utf8"), page);
    assert.strictEqual(renderGallery({ root }).changed.length, 3);
    const first = loadGallery()[0].name; // nie zakładaj stałej nazwy — panel pozwala usunąć dowolne zdjęcie
    assert.ok(fs.readFileSync(path.join(root, "en", "index.html"), "utf8").includes(`../assets/images/sm/${first}.webp`));
    assert.strictEqual(renderGallery({ root, check: true }).changed.length, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("renderGallery: brak WebP -> błąd", () => {
  const root = makeRoot();
  try {
    fs.unlinkSync(path.join(root, "assets", "images", "xl", `${loadGallery()[0].name}.webp`));
    assert.throws(() => renderGallery({ root }), /Brak pliku/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
