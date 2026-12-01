## Jak utworzyć menu

Otwórz Terminal i wykonaj:

```bash
cd scripts/TemplateBuilder && node build.js
```

Skrypt utworzy menu w wersji polskiej, angielskiej i włoskiej.

## Jak przekonwertować zdjęcia

Otwórz Terminal i wykonaj:

```bash
cd scripts && .\image-convert.ps1
```

Skrypt przekonwertuje pliki w folderze `assets/resources/convert` .jpg na .webp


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
