const test = require("node:test");
const assert = require("node:assert");
const { validateGallery, deriveName } = require("./lib");

const alt = { pl: "a", it: "b", en: "c" };
const up = (file, extra = {}) => ({ image: `/assets/uploads/gallery/${file}`, alt, ...extra });

test("pozycja legacy jest poprawna", () => {
  const [r] = validateGallery([{ name: "gallery-01", source: "a.jpg", alt }]);
  assert.deepStrictEqual(r, { name: "gallery-01", kind: "source", source: "a.jpg", mobilePosition: "center", alt });
});

test("upload z wyprowadzoną nazwą", () => {
  const [r] = validateGallery([up("Pizza_Margherita-2.webp")]);
  assert.strictEqual(r.name, "u-pizza-margherita-2");
  assert.strictEqual(r.kind, "upload");
  assert.strictEqual(r.image, "/assets/uploads/gallery/Pizza_Margherita-2.webp");
});

test("puste stringi to brak; image wygrywa z source", () => {
  const [r] = validateGallery([up("a.JPG", { name: "", source: "x.jpg" })]);
  assert.strictEqual(r.kind, "upload");
  assert.strictEqual(r.name, "u-a");
  const [l] = validateGallery([{ name: "g-1", source: "x.jpg", image: "", alt }]);
  assert.strictEqual(l.kind, "source");
});

test("jawna nazwa przy upload", () => {
  assert.strictEqual(validateGallery([up("a.png", { name: "gallery-09" })])[0].name, "gallery-09");
});

test("błędy", () => {
  assert.throws(() => validateGallery([{ name: "", source: "", image: "", alt }]), /image.*source/);
  assert.throws(() => validateGallery([{ source: "x.jpg", alt }]), /name/);
  assert.throws(() => validateGallery([]), /brak pozycji/);
  for (const bad of ["/assets/uploads/other/a.webp", "/assets/a.webp", "/assets/uploads/gallery/sub/x/a.webp", "/assets/uploads/gallery/../a.webp", "/assets/uploads/gallery/a..b/../c.webp", "/assets/uploads/gallery/a.gif", "/assets/uploads/gallery/Moja Pizza.webp", "/assets/uploads/gallery/sub/a.webp"]) {
    assert.throws(() => validateGallery([{ image: bad, alt }]), /image/, bad);
  }
  assert.throws(() => validateGallery([up("a.webp", { mobilePosition: "up" })]), /mobilePosition/);
  assert.throws(() => validateGallery([{ image: "/assets/uploads/gallery/a.webp", alt: { pl: "a" } }]), /alt/);
});

test("kolizja nazw pochodnych", () => {
  assert.throws(() => validateGallery([up("Pizza 1.webp".replace(" ", "_")), up("pizza-1.png")]), /zduplikowana.*zmień nazwę/);
});

test("nazwa pochodna maks. 60 znaków i bez myślnika na końcu", () => {
  const n = deriveName(`/assets/uploads/gallery/${"a".repeat(57)}-bbb.webp`);
  assert.ok(n.length <= 62 && !n.endsWith("-"));
  assert.ok(deriveName("/x/" + "a".repeat(100) + ".webp").length === 62);
});

test("wejście nie jest mutowane", () => {
  const input = [up("A.webp", { name: "" })];
  const copy = JSON.parse(JSON.stringify(input));
  const out = validateGallery(input);
  assert.deepStrictEqual(input, copy);
  assert.notStrictEqual(out[0].alt, input[0].alt);
});

test("gallery.json zapisany przez panel (image: \"\" w starych pozycjach, inna kolejność kluczy, plik w globalnym folderze)", () => {
  const saved = require("./fixtures/gallery-saved-by-cms.json");
  const items = validateGallery(saved.items);
  assert.deepStrictEqual(items.slice(0, 5).map((i) => [i.kind, i.name]),
    [1, 2, 3, 4, 5].map((n) => ["source", `gallery-0${n}`]));
  assert.ok(items.slice(0, 5).every((i) => !("image" in i)));
  const last = items[items.length - 1];
  assert.deepStrictEqual([last.kind, last.name, last.image], ["upload", "u-dsc02248", "/assets/uploads/dsc02248.webp"]);
});

test("image w folderze pola i w globalnym folderze mediów", () => {
  assert.strictEqual(validateGallery([{ image: "/assets/uploads/a.webp", alt }])[0].name, "u-a");
  assert.strictEqual(validateGallery([up("b.webp")])[0].name, "u-b");
  assert.throws(() => validateGallery([{ image: "/assets/uploads/a.webp", alt }, up("a.webp")]), /a/);
});

test("gallery.json w repo: wszystkie pozycje mają image, a pliki źródłowe istnieją", () => {
  const fs = require("fs");
  const path = require("path");
  const { loadGallery, ROOT } = require("./lib");
  const items = loadGallery();
  assert.ok(items.length >= 1);
  for (const item of items) {
    assert.strictEqual(item.kind, "upload", `${item.name}: oczekiwano pola image`);
    assert.ok(fs.existsSync(path.join(ROOT, "src", item.image)), `brak pliku ${item.image}`);
  }
});
