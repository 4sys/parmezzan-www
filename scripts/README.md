## Jak utworzyć menu (strony menu PL/EN/IT)

Strony menu (`menu.html`, `en/menu.html`, `it/menu.html`) powstają z `scripts/TemplateBuilder` przy każdym buildzie strony: dania i sekcje z `content/menu/*.json` (jeden plik na sekcję), informacje pod menu (tekst, słownik, alergeny) z `content/menu-info.json`, układ z szablonów `template_*.html` (znaczniki `{{menu}}`, `{{menu-note}}`, `{{menu-legend}}`, `{{menu-allergens}}`). Dane edytuje klient w panelu (kolekcje „Menu – sekcje i dania” i „Menu – informacje pod menu”), a nowa sekcja to nowy plik w `content/menu/` bez zmian w kodzie. Zmień dane lub szablon i wykonaj w katalogu głównym repozytorium:

```bash
npm ci            # tylko za pierwszym razem
npm run build     # wynik w dist/ (dodaj -- --skip-images, aby pominąć konwersję zdjęć)
npm run serve     # podgląd: http://localhost:8080
```

### Format `content/menu/*.json`

```json
{
  "order": 10,
  "visible": true,
  "title": { "pl": "", "it": "", "en": "" },
  "description": { "pl": "", "it": "", "en": "" },
  "dishes": [
    {
      "visible": true,
      "name": { "pl": "", "it": "", "en": "" },
      "ingredients": { "pl": "", "it": "", "en": "" },
      "price": "12,- | 100g",
      "icons": ["vegetarian", "spicy"],
      "tags": ["new", "recommended", "gluten-free", "seasonal", "meat-free"],
      "variants": [ { "...": "te same pola co danie, bez kolejnych wariantów" } ]
    }
  ]
}
```

- Sekcje są sortowane rosnąco wg `order` (potem wg nazwy pliku). `visible: false` (sekcja, danie, wariant) pomija element w HTML, dane zostają.
- Walidacja jest miękka: build się nie przerywa, a braki (tłumaczenie tytułu, opisu, nazwy, składników, definicji, cena, sekcja bez widocznych dań, nieznana ikona lub tag, brak `order`) kończą się ostrzeżeniem w logu (w GitHub Actions jako `::warning::`). Błąd twardy tylko dla niepoprawnego JSON-a lub złego typu pola. Opis sekcji pusty (lub same spacje) w danym języku nie daje elementu `<p>`. Brak nazwy dania w jednym języku → nazwa z innego języka (pl, it, en); brak nazwy w ogóle → wiersz „dopisek” (opis i cena).
- Teksty są escapowane (`<`, `>`); encje (`&amp;`) działają, goły `&` zostaje bez zmian.
- Tłumaczenia tagów i ikon (legenda pod menu) są w kodzie: `scripts/TemplateBuilder/menu-data.js` (tagi) i `menu-render.js` (legenda). Nowy tag: dopisz go tam oraz w opcjach pola `tags` w `src/zarzadzanie/config.yml`.

Wyniku nie trzeba commitować: `dist/` jest w `.gitignore`, a wdrożenie buduje stronę w CI. Czy menu jest widoczne na stronie, zależy od ustawienia `menuMode` w `content/settings.json` (zob. [README](../README.md)).

## Zdjęcia galerii (sekcja ze slajdami pod filmem)

Lista zdjęć jest w `scripts/images/gallery.json` i edytuje ją panel CMS (kolekcja „Galeria”). Każda pozycja ma `image` (plik w repo, np. `/assets/uploads/gallery/dsc00523.webp`), opisy `alt` PL/IT/EN, `mobilePosition` (`left`/`center`/`right`) i opcjonalnie `name` (nazwa plików wynikowych; pierwsze zdjęcia mają `gallery-01`…`gallery-05`, nowe z panelu dostają nazwę z pliku, np. `u-pizza`). Kolejność slajdów = kolejność na liście; ostatni slajd ma na dole falę dekoracyjną.

Zdjęcia źródłowe (WebP, maks. 2048–2560 px, bez metadanych) leżą w repozytorium w `src/assets/uploads/gallery/` (build akceptuje też globalny folder panelu `src/assets/uploads/`). `npm run build` (oraz CI) robi z nich warianty WebP jakości 78, bez powiększania: `src/assets/images/sm/` (1280 px), `lg/` (1600 px), `xl/` (2048 px) jako `<name>.webp`. Warianty nie są commitowane (`.gitignore`), lokalnie konwersję pomija pamięć podręczna `scripts/images/.uploads-cache.json` (skrót SHA-256 źródła + ustawienia). Pliki wariantów, których nie ma już na liście, są usuwane. Same źródła z `src/assets/uploads/` nie są kopiowane do `dist/` (na produkcję idą tylko warianty). `gallery.lock.json` jest pusty celowo — dotyczy tylko starych pozycji z `source`.

`npm run images` robi to samo i dodatkowo odświeża HTML galerii w `src/index.html`, `src/en/index.html`, `src/it/index.html` (między `<!-- gallery:start -->` i `<!-- gallery:end -->`); build renderuje galerię do `dist/` niezależnie od tego. `--force` wymusza ponowną konwersję. Wymagany Node >= 20.9 i `npm ci` (biblioteka `sharp`).

Ręczne dodanie zdjęcia (bez panelu): wrzuć plik do `src/assets/uploads/gallery/`, dopisz pozycję z `image` i `alt` w `gallery.json`, uruchom `npm run build`.

Zgodność wstecz: kod nadal obsługuje pozycje z `source` (oryginał poza repo, `--src` / `IMAGES_SRC`, lock w `scripts/images/gallery.lock.json`), ale dane galerii używają już wyłącznie `image`.

Uwagi:

- Slajdy to tła CSS (`background-size: cover`) na pełnym ekranie o stałej wysokości (`h-svh`), więc nie powodują przesunięć układu; opis `alt` trafia do `aria-label` z `role="img"`.
- Zdjęcia są poziome 3:2; wariant `sm` ma 1280 px szerokości, bo na telefonie tło jest skalowane do wysokości ekranu.


## Jak podmienić film w sekcji hero

Film w hero jest odtwarzany przez hls.js z plików w `src/assets/videos/` (nazwy plików są zaszyte w HTML, więc zostają bez zmian):

- poziomy (desktop): `parmezzan.m3u8` + segmenty `parmezzan000.ts…`
- pionowy (mobile): `parmezzan-v.m3u8` + segmenty `parmezzan-v000.ts…`
- klatki startowe (poster): `first-frame.jpg`, `first-frame-v.jpg`

Wymagany jest `ffmpeg` (macOS: `brew install ffmpeg`). Plik źródłowy (np. 4K, 16:9) trzymamy poza repozytorium. Poniższe polecenia wykonaj z katalogu `src/assets/videos` po usunięciu starych plików `parmezzan*.ts`, `parmezzan*.m3u8` i `first-frame*.jpg` (liczba segmentów zależy od długości filmu):

```bash
SRC="/ścieżka/do/filmu.mp4"

# wersja pozioma 1920x1080, ok. 3 Mb/s, segmenty po 6 s
ffmpeg -i "$SRC" -vf "scale=1920:1080:flags=lanczos" \
  -c:v libx264 -profile:v high -level 4.0 -pix_fmt yuv420p -preset slow \
  -crf 23 -maxrate 3500k -bufsize 7000k -g 50 -keyint_min 50 -sc_threshold 0 -r 25 \
  -c:a aac -b:a 128k -ar 44100 -ac 2 \
  -f hls -hls_time 6 -hls_list_size 0 -hls_playlist_type vod \
  -hls_segment_filename "parmezzan%03d.ts" parmezzan.m3u8

# wersja pionowa 608x1080 (środek kadru 9:16), ok. 1,5 Mb/s
ffmpeg -i "$SRC" -vf "crop=ih*9/16:ih:(iw-ih*9/16)/2:0,scale=608:1080:flags=lanczos,setsar=1" \
  -c:v libx264 -profile:v high -level 4.0 -pix_fmt yuv420p -preset slow \
  -crf 24 -maxrate 1800k -bufsize 3600k -g 50 -keyint_min 50 -sc_threshold 0 -r 25 \
  -c:a aac -b:a 128k -ar 44100 -ac 2 \
  -f hls -hls_time 6 -hls_list_size 0 -hls_playlist_type vod \
  -hls_segment_filename "parmezzan-v%03d.ts" parmezzan-v.m3u8

# klatki startowe (pierwsza klatka każdej wersji)
ffmpeg -ss 0 -i parmezzan000.ts   -frames:v 1 -q:v 3 first-frame.jpg
ffmpeg -ss 0 -i parmezzan-v000.ts -frames:v 1 -q:v 3 first-frame-v.jpg
```

Uwagi:

- Kadr pionowy to wyśrodkowane wycięcie 9:16 – po konwersji obejrzyj film mobilnie i sprawdź, czy kluczowe ujęcia nie są ucięte (przy potrzebie przesuń wycięcie parametrem `x` w `crop=`).
- Cały katalog `src/` musi się mieścić w limicie Azure Static Web Apps Free (250 MB); sprawdź `du -sh src`.
- Po konwersji sprawdź w przeglądarce (desktop i widok mobilny), czy film się odtwarza i czy w konsoli nie ma błędów 404.
