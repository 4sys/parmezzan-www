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
const MAX_ALT = 300;
const POSITIONS = ["left", "center", "right"];

// Zdjęcia z panelu: folder pola galerii (/assets/uploads/gallery) albo globalny folder mediów
// (/assets/uploads) — panel pozwala wybrać/wgrać plik także z biblioteki globalnej.
const UPLOAD_RE = /^\/assets\/uploads\/(gallery\/)?[A-Za-z0-9][A-Za-z0-9._-]*\.(webp|jpe?g|png)$/i;
const UPLOADS_DIR = path.join(ROOT, "src", "assets", "uploads");

// CMS może zapisywać puste stringi — traktujemy je jak brak wartości.
const present = (v) => v !== undefined && v !== null && v !== "";

function deriveName(image) {
  const base = path.posix.basename(image).replace(/\.[^.]+$/, "");
  const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
  return slug ? `u-${slug}` : "";
}

function validateImage(image, label) {
  if (typeof image !== "string" || !UPLOAD_RE.test(image) || image.includes("..")) {
    throw new Error(`gallery.json: ${label} — 'image' musi mieć postać /assets/uploads/gallery/<plik> lub /assets/uploads/<plik> (webp, jpg, jpeg, png)`);
  }
}

function validateGallery(items) {
  if (!Array.isArray(items) || items.length === 0) throw new Error("gallery.json: brak pozycji w 'items'");
  const names = new Map();
  return items.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error("gallery.json: pozycja musi być obiektem z polem 'name' lub 'image'");
    const hasImage = present(item.image);
    const hasSource = present(item.source);
    const hasName = present(item.name);
    const label = hasName ? `'${item.name}'` : hasImage ? `'${item.image}'` : `pozycja ${index + 1}`;
    if (!hasImage && !hasSource) throw new Error(`gallery.json: ${label} — wymagane pole 'image' (zdjęcie z panelu) albo 'source' (plik źródłowy)`);
    if (hasImage) validateImage(item.image, label);

    let name;
    if (hasName) {
      if (typeof item.name !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(item.name)) throw new Error(`gallery.json: nieprawidłowa nazwa '${item.name}'`);
      name = item.name;
    } else if (hasImage) {
      name = deriveName(item.image);
      if (!name) throw new Error(`gallery.json: ${label} — nie można wyprowadzić nazwy z pliku, zmień nazwę pliku (litery lub cyfry)`);
    } else {
      throw new Error("gallery.json: pozycja musi być obiektem z polem 'name'");
    }
    if (names.has(name)) {
      throw new Error(`gallery.json: zduplikowana nazwa '${name}' (${names.get(name)} i ${label}) — zmień nazwę pliku zdjęcia lub pole 'name'`);
    }
    names.set(name, label);

    if (!hasImage) {
      if (typeof item.source !== "string" || !/^[^\\/:*?"<>|]+\.(jpe?g|png|tiff?|webp|heic)$/i.test(item.source) || item.source.startsWith(".")) {
        throw new Error(`gallery.json: '${name}' — 'source' musi być samą nazwą pliku obrazu (jpg/png/tiff/webp/heic)`);
      }
    }
    if (item.mobilePosition !== undefined && !POSITIONS.includes(item.mobilePosition)) {
      throw new Error(`gallery.json: '${name}' — mobilePosition musi być jednym z: ${POSITIONS.join(", ")}`);
    }
    for (const lang of LANGS) {
      const alt = item.alt && item.alt[lang];
      if (typeof alt !== "string" || !alt.trim() || alt.length > MAX_ALT || /[\u0000-\u001f]/.test(alt)) {
        throw new Error(`gallery.json: '${name}' — brak lub nieprawidłowy opis alt (${lang}; maks. ${MAX_ALT} znaków, bez znaków sterujących)`);
      }
    }
    const alt = { pl: item.alt.pl, it: item.alt.it, en: item.alt.en };
    const mobilePosition = item.mobilePosition || "center";
    return hasImage
      ? { name, kind: "upload", image: item.image, mobilePosition, alt }
      : { name, kind: "source", source: item.source, mobilePosition, alt };
  });
}

function loadGallery() {
  return validateGallery(JSON.parse(fs.readFileSync(GALLERY_FILE, "utf8")).items);
}

module.exports = { ROOT, UPLOADS_DIR, IMAGES_DIR, GALLERY_FILE, LOCK_FILE, VARIANTS, LANGS, validateGallery, deriveName, loadGallery };
