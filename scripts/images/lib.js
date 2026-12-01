const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const IMAGES_DIR = path.join(ROOT, "src", "assets", "images");
const GALLERY_FILE = path.join(__dirname, "gallery.json");
const LOCK_FILE = path.join(__dirname, "gallery.lock.json");

// Szerokości wariantów. Zdjęcia są poziome (3:2), a slajd to pełny ekran z
// background-size: cover, więc wariant sm (telefony) musi mieć wysokość >= wysokości ekranu.
const VARIANTS = { sm: 1280, lg: 1600, xl: 2048 };
const LANGS = ["pl", "it", "en"];
const POSITIONS = ["left", "center", "right"];

function loadGallery() {
  const items = JSON.parse(fs.readFileSync(GALLERY_FILE, "utf8")).items;
  if (!Array.isArray(items) || items.length === 0) throw new Error("gallery.json: brak pozycji w 'items'");
  const names = new Set();
  for (const item of items) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(item.name || "")) throw new Error(`gallery.json: nieprawidłowa nazwa '${item.name}'`);
    if (names.has(item.name)) throw new Error(`gallery.json: zduplikowana nazwa '${item.name}'`);
    names.add(item.name);
    if (!item.source || item.source !== path.basename(item.source)) {
      throw new Error(`gallery.json: '${item.name}' — 'source' musi być samą nazwą pliku`);
    }
    if (item.mobilePosition !== undefined && !POSITIONS.includes(item.mobilePosition)) {
      throw new Error(`gallery.json: '${item.name}' — mobilePosition musi być jednym z: ${POSITIONS.join(", ")}`);
    }
    for (const lang of LANGS) {
      if (!item.alt || typeof item.alt[lang] !== "string" || !item.alt[lang].trim()) {
        throw new Error(`gallery.json: '${item.name}' — brak opisu alt (${lang})`);
      }
    }
  }
  return items;
}

module.exports = { ROOT, IMAGES_DIR, GALLERY_FILE, LOCK_FILE, VARIANTS, LANGS, loadGallery };
