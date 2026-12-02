// Generuje sekcję galerii (slajdy z tłem na pełny ekran) w src/index.html, src/en/index.html i src/it/index.html
// z listy w gallery.json. Podmienia treść między znacznikami <!-- gallery:start --> i <!-- gallery:end -->.
// Użycie: node scripts/images/render-gallery.js [--check]  (--check: nic nie zapisuje, kończy się kodem 1, gdy HTML jest nieaktualny)
const fs = require("fs");
const path = require("path");
const { ROOT, VARIANTS, loadGallery } = require("./lib");

const pagesFor = (root) => [
  { lang: "pl", file: path.join(root, "index.html"), prefix: "" },
  { lang: "en", file: path.join(root, "en", "index.html"), prefix: "../" },
  { lang: "it", file: path.join(root, "it", "index.html"), prefix: "../" },
];
const DEFAULT_ROOT = path.join(ROOT, "src");
const START = "<!-- gallery:start (generowane: npm run images — nie edytuj ręcznie, zmieniaj scripts/images/gallery.json) -->";
const END = "<!-- gallery:end -->";
// Uwaga: komentarz startowy nie może zawierać znaku '>' (patrz [^>]* poniżej).
const MARKERS = /[ \t]*<!-- gallery:start[^>]*-->[\s\S]*?<!-- gallery:end -->/;

const WAVE =
  `    <div\n` +
  `      class="absolute bottom-0 left-0 bg-wave bg-repeat-x h-[105px] rotate-180 w-full [background-size:1440px_105px] [background-position-y:top] [background-position-x:28%] sm:[background-position-x:center] pointer-events-none">\n` +
  `    </div>\n`;

const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function renderSlides(items, { lang, prefix }) {
  const slides = items.map((item, i) => {
    const position = item.mobilePosition || "center";
    const mobilePos = position === "center" ? "bg-center" : `bg-${position} md:bg-center`;
    const url = (variant) => `${prefix}assets/images/${variant}/${item.name}.webp`;
    // Tło CSS nie ma atrybutu alt — opis przekazujemy przez role="img" + aria-label.
    return (
      `  <div class="flex w-dvw h-svh relative overflow-hidden slide">\n` +
      `    <div\n` +
      `      class="background lazy-bg ${mobilePos} flex items-center justify-center absolute left-0 top-0 w-dvw h-lvh bg-cover will-change-transform"\n` +
      `      role="img" aria-label="${escapeHtml(item.alt[lang])}"\n` +
      `      data-bg-sm="${url("sm")}" data-bg-md="${url("lg")}"\n` +
      `      data-bg-xl="${url("xl")}"></div>\n` +
      (i === items.length - 1 ? WAVE : "") +
      `  </div>\n`
    );
  });
  return `  ${START}\n${slides.join("")}  ${END}`;
}

function renderGallery({ root = DEFAULT_ROOT, check = false } = {}) {
  const items = loadGallery();
  const imagesDir = path.join(root, "assets", "images");
  for (const item of items) {
    for (const variant of Object.keys(VARIANTS)) {
      const file = path.join(imagesDir, variant, `${item.name}.webp`);
      if (!fs.existsSync(file)) throw new Error(`Brak pliku ${path.relative(ROOT, file)} — uruchom najpierw konwersję (npm run images)`);
    }
  }
  const changed = [];
  for (const page of pagesFor(root)) {
    const html = fs.readFileSync(page.file, "utf8");
    const markerCount = (html.match(/<!-- gallery:start/g) || []).length;
    if (markerCount !== 1 || !MARKERS.test(html)) throw new Error(`${path.relative(ROOT, page.file)}: wymagana dokładnie jedna para znaczników gallery:start/gallery:end`);
    const eol = html.includes("\r\n") ? "\r\n" : "\n"; // zachowaj zakończenia linii pliku (Windows/autocrlf)
    const next = html.replace(MARKERS, () => renderSlides(items, page).replace(/\n/g, eol));
    if (next !== html) {
      changed.push(page.file);
      if (!check) fs.writeFileSync(page.file, next);
      console.log(`${check ? "nieaktualny" : "zaktualizowano"}: ${path.relative(ROOT, page.file)}`);
    } else {
      console.log(`bez zmian: ${path.relative(ROOT, page.file)}`);
    }
  }
  return { changed };
}

function run(argv) {
  const check = argv.includes("--check");
  const { changed } = renderGallery({ check });
  if (check && changed.length) process.exit(1);
}

module.exports = { run, renderGallery };

if (require.main === module) {
  try {
    run(process.argv.slice(2));
  } catch (err) {
    console.error(`Błąd: ${err.message}`);
    process.exit(1);
  }
}
