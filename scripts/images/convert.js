// Konwersja zdjęć galerii: EXIF -> obrót, sRGB, bez metadanych (w tym GPS),
// warianty sm/lg/xl w WebP. Idempotentny (skrót SHA-256 źródła + ustawień w gallery.lock.json).
//
// Użycie: node scripts/images/convert.js [--src <katalog ze źródłami>] [--force]
// Katalog źródłowy: --src, zmienna IMAGES_SRC albo src/assets/resources/gallery (poza gitem).
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { ROOT, UPLOADS_DIR, IMAGES_DIR, LOCK_FILE, VARIANTS, loadGallery } = require("./lib");

const QUALITY = 78;
const SETTINGS = JSON.stringify({ VARIANTS, QUALITY, format: "webp", v: 1 });

const defaultSrc = () => (process.env.IMAGES_SRC ? path.resolve(process.env.IMAGES_SRC) : path.join(ROOT, "src", "assets", "resources", "gallery"));

function parseArgs(argv) {
  const args = { force: false, src: defaultSrc() };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--force") args.force = true;
    else if (argv[i] === "--src") {
      if (!argv[i + 1]) throw new Error("--src wymaga ścieżki do katalogu ze źródłami");
      args.src = path.resolve(argv[++i]);
    }
    else throw new Error(`Nieznany argument: ${argv[i]}`);
  }
  return args;
}

const sha256 = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const outPath = (variant, name) => path.join(IMAGES_DIR, variant, `${name}.webp`);
const outputsExist = (name) => Object.keys(VARIANTS).every((v) => fs.existsSync(outPath(v, name)));

function readLock() {
  try {
    return JSON.parse(fs.readFileSync(LOCK_FILE, "utf8")).items || {};
  } catch {
    return {};
  }
}

function writeLock(items) {
  fs.writeFileSync(LOCK_FILE, JSON.stringify({ items }, null, 2) + "\n");
}

async function convertOne(item, srcFile, sourceSha256) {
  const outputs = {};
  for (const [variant, width] of Object.entries(VARIANTS)) {
    fs.mkdirSync(path.join(IMAGES_DIR, variant), { recursive: true });
    // sharp domyślnie odrzuca EXIF/XMP/IPTC/ICC i zapisuje w sRGB; rotate() stosuje orientację EXIF.
    const target = outPath(variant, item.name);
    const tmp = `${target}.tmp`; // zapis atomowy: nieudana konwersja nie zostawia uszkodzonego pliku docelowego
    const info = await sharp(srcFile)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .toColorspace("srgb")
      .webp({ quality: QUALITY })
      .toFile(tmp);
    fs.renameSync(tmp, target);
    outputs[variant] = { width: info.width, height: info.height, bytes: info.size };
  }
  return { source: item.source, sourceSha256, settings: SETTINGS, outputs };
}

function pruneStale(names) {
  let removed = 0;
  for (const variant of Object.keys(VARIANTS)) {
    const dir = path.join(IMAGES_DIR, variant);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (/^(gallery|u)-[a-z0-9-]*\.webp$/.test(file) && !names.has(file.slice(0, -5))) {
        fs.unlinkSync(path.join(dir, file));
        console.log(`  usunięto nieużywany plik: ${variant}/${file}`);
        removed++;
      }
    }
  }
  return removed;
}

// Ścieżka pliku wgranego przez CMS; musi leżeć w src/assets/uploads (lub jego podkatalogu gallery).
function uploadFile(item) {
  const file = path.resolve(ROOT, "src", `.${item.image}`);
  if (!file.startsWith(UPLOADS_DIR + path.sep)) throw new Error(`'${item.name}': ścieżka poza src/assets/uploads (${item.image})`);
  return file;
}

// Pamięć podręczna konwersji zdjęć z panelu (poza gitem): nazwa -> { image, sourceSha256, settings }.
// W CI jej nie ma, więc zdjęcia z panelu są zawsze konwertowane od nowa.
const UPLOADS_CACHE = path.join(__dirname, ".uploads-cache.json");

function readUploadsCache() {
  try {
    const data = JSON.parse(fs.readFileSync(UPLOADS_CACHE, "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

const uploadStamp = (item, srcFile) => ({ image: item.image, sourceSha256: sha256(srcFile), settings: SETTINGS });

const uploadUpToDate = (item, stamp, cache) => {
  const prev = cache[item.name];
  return Boolean(prev) && prev.image === stamp.image && prev.sourceSha256 === stamp.sourceSha256 &&
    prev.settings === stamp.settings && outputsExist(item.name);
};

async function convertGallery({ src = defaultSrc(), force = false } = {}) {
  const items = loadGallery();
  const prevLock = readLock();
  const names = new Set(items.map((i) => i.name));
  // Start od poprzednich wpisów (dla nazw nadal w galerii), żeby błąd w połowie nie gubił nieprzetworzonych.
  const nextLock = Object.fromEntries(Object.entries(prevLock).filter(([name]) => names.has(name)));
  const prevCache = readUploadsCache();
  // Jak przy locku: błąd w połowie listy nie gubi wpisów zdjęć jeszcze nieprzetworzonych.
  const nextCache = Object.fromEntries(Object.entries(prevCache).filter(([name]) => names.has(name)));
  const converted = [];
  const skipped = [];

  try {
    for (const item of items) {
      if (item.kind === "upload") {
        const srcFile = uploadFile(item);
        if (!fs.existsSync(srcFile)) throw new Error(`Brak pliku zdjęcia ${srcFile} (pole 'image': ${item.image})`);
        const stamp = uploadStamp(item, srcFile);
        if (!force && uploadUpToDate(item, stamp, prevCache)) {
          nextCache[item.name] = stamp;
          skipped.push(item.name);
          console.log(`= ${item.name}: bez zmian`);
          continue;
        }
        await convertOne(item, srcFile, null);
        nextCache[item.name] = stamp;
        converted.push(item.name);
        console.log(`+ ${item.name} <- ${item.image}`);
        continue;
      }
      const srcFile = path.join(src, item.source);
      const prev = prevLock[item.name];
      if (!fs.existsSync(srcFile)) {
        if (!force && prev && prev.source === item.source && prev.settings === SETTINGS && outputsExist(item.name)) {
          nextLock[item.name] = prev;
          skipped.push(item.name);
          console.log(`= ${item.name}: brak źródła (${item.source}), pliki wynikowe aktualne`);
          continue;
        }
        throw new Error(`Brak pliku źródłowego ${srcFile} (katalog źródeł: --src / IMAGES_SRC)`);
      }
      const sourceSha256 = sha256(srcFile);
      const upToDate = prev && prev.sourceSha256 === sourceSha256 && prev.settings === SETTINGS && outputsExist(item.name);
      if (upToDate && !force) {
        nextLock[item.name] = prev;
        skipped.push(item.name);
        console.log(`= ${item.name}: bez zmian`);
        continue;
      }
      nextLock[item.name] = await convertOne(item, srcFile, sourceSha256);
      converted.push(item.name);
      const sizes = Object.entries(nextLock[item.name].outputs).map(([v, o]) => `${v} ${o.width}x${o.height} ${Math.round(o.bytes / 1024)} KB`);
      console.log(`+ ${item.name} <- ${item.source}: ${sizes.join(", ")}`);
    }
  } finally {
    // Zapisz lock także po błędzie, żeby kolejny przebieg nie konwertował od nowa już gotowych zdjęć.
    // Pozycje 'upload' nie trafiają do locka (commitowanego) — tylko do lokalnej pamięci podręcznej.
    fs.writeFileSync(UPLOADS_CACHE, JSON.stringify(nextCache, null, 2) + "\n");
    writeLock(Object.fromEntries(items.filter((i) => i.kind === "source" && nextLock[i.name]).map((i) => [i.name, nextLock[i.name]])));
  }

  const removed = pruneStale(names);
  console.log(`Gotowe: przetworzono ${converted.length}, pominięto ${skipped.length}, usunięto ${removed}.`);
  return { converted, skipped };
}

async function run(argv) {
  return convertGallery(parseArgs(argv));
}

module.exports = { run, convertGallery };

if (require.main === module) {
  run(process.argv.slice(2)).catch((err) => {
    console.error(`Błąd: ${err.message}`);
    process.exit(1);
  });
}
