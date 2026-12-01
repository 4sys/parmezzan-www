// Konwersja zdjęć galerii: EXIF -> obrót, sRGB, bez metadanych (w tym GPS),
// warianty sm/lg/xl w WebP. Idempotentny (skrót SHA-256 źródła + ustawień w gallery.lock.json).
//
// Użycie: node scripts/images/convert.js [--src <katalog ze źródłami>] [--force]
// Katalog źródłowy: --src, zmienna IMAGES_SRC albo src/assets/resources/gallery (poza gitem).
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { ROOT, IMAGES_DIR, LOCK_FILE, VARIANTS, loadGallery } = require("./lib");

const QUALITY = 78;
const SETTINGS = JSON.stringify({ VARIANTS, QUALITY, format: "webp", v: 1 });

function parseArgs(argv) {
  const args = { force: false, src: process.env.IMAGES_SRC ? path.resolve(process.env.IMAGES_SRC) : path.join(ROOT, "src", "assets", "resources", "gallery") };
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
      if (/^gallery-[a-z0-9-]*\.webp$/.test(file) && !names.has(file.slice(0, -5))) {
        fs.unlinkSync(path.join(dir, file));
        console.log(`  usunięto nieużywany plik: ${variant}/${file}`);
        removed++;
      }
    }
  }
  return removed;
}

async function run(argv) {
  const args = parseArgs(argv);
  const items = loadGallery();
  const lock = readLock();
  const nextLock = {};
  let converted = 0;
  let skipped = 0;

  try {
    for (const item of items) {
      const srcFile = path.join(args.src, item.source);
      const prev = lock[item.name];
      if (!fs.existsSync(srcFile)) {
        if (!args.force && prev && prev.source === item.source && prev.settings === SETTINGS && outputsExist(item.name)) {
          nextLock[item.name] = prev;
          skipped++;
          console.log(`= ${item.name}: brak źródła (${item.source}), pliki wynikowe aktualne`);
          continue;
        }
        throw new Error(`Brak pliku źródłowego ${srcFile} (katalog źródeł: --src / IMAGES_SRC)`);
      }
      const sourceSha256 = sha256(srcFile);
      const upToDate = prev && prev.sourceSha256 === sourceSha256 && prev.settings === SETTINGS && outputsExist(item.name);
      if (upToDate && !args.force) {
        nextLock[item.name] = prev;
        skipped++;
        console.log(`= ${item.name}: bez zmian`);
        continue;
      }
      nextLock[item.name] = await convertOne(item, srcFile, sourceSha256);
      converted++;
      const sizes = Object.entries(nextLock[item.name].outputs).map(([v, o]) => `${v} ${o.width}x${o.height} ${Math.round(o.bytes / 1024)} KB`);
      console.log(`+ ${item.name} <- ${item.source}: ${sizes.join(", ")}`);
    }
  } finally {
    // Zapisz lock także po błędzie, żeby kolejny przebieg nie konwertował od nowa już gotowych zdjęć.
    writeLock(nextLock);
  }

  const removed = pruneStale(new Set(items.map((i) => i.name)));
  console.log(`Gotowe: przetworzono ${converted}, pominięto ${skipped}, usunięto ${removed}.`);
}

module.exports = { run };

if (require.main === module) {
  run(process.argv.slice(2)).catch((err) => {
    console.error(`Błąd: ${err.message}`);
    process.exit(1);
  });
}
