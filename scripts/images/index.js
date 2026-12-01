// npm run images [-- --src <katalog>] [--force]: konwersja zdjęć + odświeżenie HTML galerii.
const { run: convert } = require("./convert");
const { run: render } = require("./render-gallery");

convert(process.argv.slice(2))
  .then(() => render([]))
  .catch((err) => {
    console.error(`Błąd: ${err.message}`);
    process.exit(1);
  });
