## Jak utworzyć menu (strony menu PL/EN/IT)

Strony menu (`menu.html`, `en/menu.html`, `it/menu.html`) powstają z `scripts/TemplateBuilder` (dane w `data.json`, szablony `template_*.html`) przy każdym buildzie strony. Zmień dane lub szablon i wykonaj w katalogu głównym repozytorium:

```bash
npm ci            # tylko za pierwszym razem
npm run build     # wynik w dist/ (dodaj -- --skip-images, aby pominąć konwersję zdjęć)
npm run serve     # podgląd: http://localhost:8080
```

Wyniku nie trzeba commitować: `dist/` jest w `.gitignore`, a wdrożenie buduje stronę w CI. Czy menu jest widoczne na stronie, zależy od ustawienia `menuMode` w `content/settings.json` (zob. [README](../README.md)).

## Zdjęcia galerii (sekcja ze slajdami pod filmem)

Lista zdjęć jest w `scripts/images/gallery.json` (nazwa pliku wynikowego, plik źródłowy, opisy `alt` PL/IT/EN, opcjonalnie `mobilePosition`: `left`/`center`/`right`). Z niej generowane są pliki WebP i HTML galerii w `src/index.html`, `src/en/index.html` i `src/it/index.html` (między znacznikami `<!-- gallery:start -->` i `<!-- gallery:end -->` — nie edytuj ich ręcznie).

Wymagany Node >= 20.9 (macOS/Windows/Linux) i `npm install` (biblioteka `sharp`). Oryginały (JPG) trzymamy poza repozytorium; katalog wskaż parametrem `--src`, zmienną `IMAGES_SRC` albo skopiuj je do `src/assets/resources/gallery` (ten katalog jest w `.gitignore`):

```bash
npm run images -- --src "/ścieżka/do/zdjęć"
```

Co robi skrypt:

- stosuje obrót wg EXIF, konwertuje do sRGB i usuwa wszystkie metadane (EXIF, w tym GPS, XMP, IPTC, profil ICC),
- zapisuje trzy warianty WebP (jakość 78, bez powiększania): `src/assets/images/sm/` (1280 px), `lg/` (1600 px), `xl/` (2048 px) jako `<name>.webp`,
- jest idempotentny: przetwarza tylko nowe/zmienione źródła (skrót SHA-256 + ustawienia w `scripts/images/gallery.lock.json`, który commitujemy); przy braku źródła, a aktualnych plikach wynikowych, pomija zdjęcie; `--force` wymusza ponowną konwersję,
- usuwa z `sm/lg/xl` pliki `gallery-*.webp`, których nie ma już w `gallery.json`,
- odświeża HTML galerii (osobno: `npm run images:html`; `node scripts/images/render-gallery.js --check` tylko sprawdza, czy HTML jest aktualny).

Dodanie/podmiana zdjęcia: dopisz pozycję w `gallery.json` (unikalna `name`, np. `gallery-06`, trzy opisy `alt`), wrzuć plik do katalogu źródłowego i uruchom `npm run images`. Kolejność slajdów = kolejność w pliku; ostatni slajd ma na dole falę dekoracyjną.

Zdjęcia z panelu CMS (pole `image`, np. `/assets/uploads/gallery/Pizza.webp`): pliki trafiają do `src/assets/uploads/gallery` (już WebP); build akceptuje też globalny folder panelu `src/assets/uploads` (`/assets/uploads/<plik>`). Pozycja może mieć `image` albo `source` (gdy są oba, wygrywa `image`); bez `name` nazwa jest wyprowadzana z nazwy pliku (`u-pizza`). Warianty `u-*.webp` w `src/assets/images/` generuje CI / `npm run build` (nie są commitowane, nie trafiają do `gallery.lock.json`).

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
