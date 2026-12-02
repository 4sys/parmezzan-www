"use strict";
// Renderowanie HTML menu (sekcje, dania, legenda, słownik) dla jednego języka ("pl" | "it" | "en").
// Dane pochodzą z menu-data.js; ukryte i puste elementy są już odfiltrowane.
const { TAGS } = require("./menu-data");

// Treść wpisuje klient w panelu: znaczniki HTML są wyłączone (< i >), encje (&amp;) działają.
const esc = (value) => value.replace(/</g, "&lt;").replace(/>/g, "&gt;");
const isBlank = (value) => value.trim() === "";

const ICON_CLASS = { vegetarian: "bg-vegetarian", spicy: "bg-spicy" };

// Legenda ikon i myślnik w słowniku zostają w kodzie (powiązane z ikonami).
const LEGEND = {
  pl: { vegetarian: "danie wegetariańskie ", spicy: "danie pikantne ", dash: "-" },
  it: { vegetarian: "piatto vegetariano ", spicy: "piatto piccante ", dash: "–" },
  en: { vegetarian: "vegetarian dish ", spicy: "spicy dish ", dash: "–" },
};

const iconHtml = (icon) =>
  `<span class="block size-6 ${ICON_CLASS[icon]} bg-contain bg-no-repeat"></span>`;

const tagHtml = (tag, lang) => `<span class="text-primary whitespace-nowrap">${TAGS[tag][lang]}</span>`;

/** Tekst w języku; brak tłumaczenia -> pierwsza dostępna (pl, it, en). Dotyczy nazw dań i tytułów sekcji. */
const withFallback = (tr, lang) => [lang, "pl", "it", "en"].map((l) => tr[l]).find((n) => !isBlank(n)) || "";

const dishHtml = (dish, lang, isSubDish = false) => {
  const name = withFallback(dish.name, lang);
  const ingredients = esc(dish.ingredients[lang]);
  const icons = dish.icons.map(iconHtml).join("");
  const tags = dish.tags.map((tag) => tagHtml(tag, lang)).join("");
  const price = esc(dish.price);
  const variants = dish.variants.map((variant) => dishHtml(variant, lang, true)).join("");
  const margin = isSubDish ? "6" : "10";
  const indent = isSubDish ? "pl-6" : "";
  if (!dish.hasRow) return variants;
  if (isBlank(name)) {
    return `
    <div class="flex flex-col gap-8 menu-item mt-${margin}" style="opacity: 0;">
      <div class="flex justify-between w-full gap-10 ${indent}">
        <div class="flex flex-col text-base gap-0 leading-tight">
          <div class="font-medium flex gap-1">
            <p class="font-light">${ingredients}</p>${icons}${tags}
          </div>
        </div>
        <p class="font-semibold whitespace-nowrap">${price}</p>
      </div>
    </div>
    ${variants}
  `;
  }
  return `
    <div class="flex flex-col gap-8 menu-item mt-${margin}" style="opacity: 0;">
      <div class="flex justify-between w-full gap-10 ${indent}">
        <div class="flex flex-col gap-0 leading-tight">
          <div class="flex gap-1">
            <p class="font-medium">${esc(name)}</p>${icons}${tags}
          </div>
          <p class="font-light">${ingredients}</p>
        </div>
        <p class="font-semibold whitespace-nowrap">${price}</p>
      </div>
    </div>
    ${variants}
  `;
};

const sectionHtml = (section, lang, sectionCount) => {
  const description = section.description[lang];
  return `
    <div class="hs-accordion active mt-12" id="hs-heading-${sectionCount}">
      <button class="menu-section hs-accordion-toggle group w-full transition relative pr-8" aria-expanded="true" aria-controls="hs-collapse-${sectionCount}" style="opacity: 0;">
        <p class="text-primary/90 font-normal text-2xl italic text-left transition-colors ease-in-out duration-500 font-sansita flex items-center gap-2">${esc(withFallback(section.title, lang))}</p>
        ${isBlank(description) ? "" : `<p class="text-primary/70 text-left">${esc(description)}</p>`}
        <svg class="hs-accordion-active:hidden block shrink-0 size-5 text-primary absolute right-0 top-1/2 -translate-y-1/2" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        <svg class="hs-accordion-active:block hidden shrink-0 size-5 text-primary absolute right-0 top-1/2 -translate-y-1/2" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6" /></svg>
      </button>
      <div id="hs-collapse-${sectionCount}" class="grid 2xl:grid-cols-2 grid-cols-1 gap-x-16 hs-accordion-content w-full overflow-hidden transition-[height] duration-500 ease-in-out " role="region" aria-labelledby="hs-heading-${sectionCount}">
        ${section.dishes.map((dish) => dishHtml(dish, lang)).join("")}
      </div>
    </div>
  `;
};

const menuHtml = (sections, lang) =>
  sections.map((section, index) => sectionHtml(section, lang, index + 1)).join("");

// Wcięcia i łamania wierszy jak w dotychczasowych szablonach (HTML identyczny z wersją ręczną).
const legendHtml = (info, lang) => {
  const legend = LEGEND[lang];
  const items = info.glossary
    .filter((item) => !isBlank(item.definition[lang]))
    .map((item) => `<span class="text-primary">${esc(item.term)}</span> ${legend.dash} ${esc(item.definition[lang])}`);
  const icons = [
    `<span class="inline-block size-6 relative top-1 bg-vegetarian bg-contain bg-no-repeat"></span> <span\n        class="text-primary">${legend.vegetarian}</span>`,
    `<span class="inline-block size-6 relative top-1 bg-spicy bg-contain bg-no-repeat"></span> <span\n        class="text-primary">${legend.spicy}</span>`,
  ].join("\n      ");
  return items.length === 0 ? icons : `${icons} |\n      ${items.join(" |\n      ")}`;
};

const noteHtml = (value, className) => (isBlank(value) ? "" : `<p class="${className}">${esc(value)}</p>`);

/** Fragmenty podstawiane w szablonie: {{menu}}, {{menu-note}}, {{menu-legend}}, {{menu-allergens}}. */
const menuParts = ({ sections, info }, lang) => ({
  menu: menuHtml(sections, lang),
  "menu-note": noteHtml(info.note[lang], "menu-section opacity-0"),
  "menu-legend": legendHtml(info, lang),
  "menu-allergens": noteHtml(info.allergenNote[lang], "menu-section mt-12 opacity-0"),
});

module.exports = { menuParts, dishHtml, sectionHtml, legendHtml };
