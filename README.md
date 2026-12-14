# parmezzan-www

Strona restauracji Parmezzan (https://parmezzan.pl) w trzech językach (PL, IT, EN). Statyczny HTML + Tailwind, hostowana w Azure Static Web Apps, z panelem CMS dla klienta pod `/zarzadzanie/`.

Dokumentacja: [instrukcja dla klienta](docs/panel-klienta.md) | [skrypty: menu, galeria, film](scripts/README.md)

## Struktura

| Katalog | Zawartość |
|---|---|
| `src/` | źródło strony; markery `<!-- settings:NAME:start/end -->` (`menu-link`, `menu-button`, `opening-hours`, `maintenance-message`) są podmieniane przy buildzie |
| `content/settings.json` | ustawienia edytowane w panelu |
| `scripts/images/gallery.json` | lista zdjęć galerii |
| `content/menu/*.json`, `content/menu-info.json` | treść menu (jeden plik na sekcję) i informacje pod menu, edytowane w panelu |
| `scripts/TemplateBuilder/` | strony menu (treść z `content/` + `template_*.html`) |
| `scripts/build/` | build strony |
| `api/` | Azure Functions: serwer OAuth panelu (`/api/auth`, `/api/callback`) |
| `dist/` | wynik builda (w `.gitignore`), to jest wdrażane |

## Praca lokalna

Wymagany Node >= 20.9 (CI używa Node 22).

```bash
npm ci
npm run build    # build do dist/ (--skip-images pomija konwersję zdjęć: node scripts/build/index.js --skip-images)
npm run serve    # http://localhost:8080 (PORT zmienia port)
npm test
npm run images   # warianty zdjęć galerii + HTML galerii w src/ (zob. scripts/README.md)
```

`npm run serve` to zwykły serwer statyczny `dist/`. Nie emuluje reguł `staticwebapp.config.json`, więc przekierowań ani trybu wyłączenia strony lokalnie nie widać. Sprawdź je w `dist/staticwebapp.config.json` albo na podglądzie PR.

## Ustawienia i build

`npm run build` czyta `content/settings.json`, kopiuje `src/` do `dist/`, generuje strony menu, galerię, warianty zdjęć galerii (z `src/assets/uploads/`), `staticwebapp.config.json` i `sitemap.xml`.

| Ustawienie | Wartości (domyślnie) | Skutek |
|---|---|---|
| `siteEnabled` | bool (`true`) | `false`: wszystko 302 na `/maintenance` (strona `maintenance.html`, noindex; 404 też pokazuje komunikat). Wyjątki: `/zarzadzanie*`, `/api/*`, `/assets/*`, `/css/*`, `/robots.txt` |
| `maintenanceMessage` | `{pl,it,en}`, do 500 znaków | treść `maintenance.html` |
| `menuMode` | `hidden` (domyślnie) / `website` / `pdf` | `hidden`: brak linku „Menu" i przycisku w hero, 302 z `/menu(.html)`, `/en/menu(.html)`, `/it/menu(.html)` na stronę główną języka, brak w sitemapie. `website`: link i przycisk do `menu.html`, strony menu w sitemapie. `pdf`: link i przycisk otwierają PDF w nowej karcie, strony menu 302 na PDF |
| `menuPdf` | `""`, `/assets/menu/<plik>.pdf` lub `/assets/uploads/<plik>.pdf`, do 10 MB | `pdf` bez pliku działa jak `website` i daje ostrzeżenie w logu builda |
| `showOpeningHours` | bool (`false`) | pokazuje kolumnę godzin otwarcia w stopce (strony główne i menu) |
| `openingHours` | lista 4 wierszy `{days:{pl,it,en}, closed, from, to}`, godziny `GG:MM` | `closed: true` → zamiast godzin „Zamknięte”/„Chiuso”/„Closed” (godziny ignorowane, wymagane tylko dni PL); poza tym renderowane są tylko wiersze z dniami PL i obiema godzinami; pusty wiersz pomijany, niepełny pomijany z ostrzeżeniem, brak dni IT/EN → tekst PL z ostrzeżeniem; EN w formacie 11AM - 9:30PM. Brak wypełnionych wierszy → kolumna ukryta |

503 dla trybu wyłączenia jest niemożliwe w SWA przy rewrite (wymagałoby Azure Front Door), stąd 302.

## Pipeline (`.github/workflows/azure-staticwebapp.yml`)

1. `npm ci`, `npm test`
2. `npm run build` do `dist/`
3. Minifikacja CSS/JS w `dist/`
4. Deploy `dist/` + `api/` do SWA (PR dostaje podgląd, zamknięcie PR go usuwa)

Style: strony korzystają z commitowanego `src/css/style.css`; CI go nie regeneruje, więc nowe klasy Tailwind trzeba do niego dodać (wygenerować lokalnie `npx tailwindcss -i ./src/input.css -o ./src/css/style.css` i sprawdzić różnice) albo dopisać ręcznie.

## Panel CMS i OAuth

- Panel: https://parmezzan.pl/zarzadzanie/ (bez przekierowania z `/admin`, który zwraca 404; ścieżki celowo nie ma w `robots.txt` — indeksowanie blokuje `noindex` w meta i nagłówku `X-Robots-Tag`). Etykiety pól w panelu są dwujęzyczne PL / IT, interfejs Sveltii tłumaczy się sam wg języka przeglądarki.
- Szczegóły panelu: Sveltia CMS 5.1.0 (konfiguracja w `src/zarzadzanie/config.yml`, wersja przypięta z SRI w `src/zarzadzanie/index.html`). Kolekcje: „Ustawienia strony", „Menu – sekcje i dania" (folder `content/menu`, wpis na sekcję; slug z `title.pl`), „Menu – informacje pod menu" i „Galeria". Pozostałe teksty strony są poza zakresem (planowane osobno).
- Tryb redakcyjny: zapis tworzy gałąź `cms/...` i PR do `master`, Actions buduje podgląd SWA (link w komentarzu bota). Limit 3 podglądów w planie Free, więc zamykaj lub publikuj stare zmiany. „Opublikuj" scala PR i wdraża produkcję w kilka minut.
- Logowanie przez GitHub (popup) działa tylko pod https://parmezzan.pl (nie na www bez przekierowania, nie na `*.azurestaticapps.net` ani adresach podglądu — chyba że dodasz je do `ALLOWED_ORIGINS`). Serwer: `api/src/oauth.js`.
- Zmienne App settings w SWA (Environment variables, Production): `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` i `OAUTH_BASE_URL` (wszystkie wymagane; produkcja: `OAUTH_BASE_URL=https://parmezzan.pl`); `ALLOWED_ORIGINS` (opcjonalne, dodatkowe zaufane originy https po przecinku). Sekrety nigdy w repo.
- `OAUTH_BASE_URL` jest wymagana, bo Azure Functions w SWA widzą wewnętrzny host `*.azurewebsites.net`, a nie domenę strony. Bez niej `redirect_uri` wskazywałby ten host i GitHub odrzuciłby logowanie. Serwer nie zgaduje adresu z nagłówków: brak którejkolwiek z trzech zmiennych kończy się błędem `CONFIG_MISSING` (HTTP 500) już przy starcie logowania.
- Wygasanie tokenów: aplikacja OAuth „Parmezzan – panel zarządzania" (organizacja 4sys, app id 4074433) ma włączone „Expire user access tokens". Token użytkownika jest ważny ok. 8 godzin, a serwer nie odświeża tokenów (nie obsługuje `refresh_token`), więc po wygaśnięciu klient musi zalogować się ponownie (opis dla klienta: `docs/panel-klienta.md`). Zmiana tego ustawienia na GitHubie zmienia też zachowanie panelu.

### Test lokalny panelu (bez logowania)

`npm run build && npm run serve`, potem w Chrome/Edge (Chromium; Firefox i Safari nie działają) otwórz http://localhost:8080/zarzadzanie/, wybierz „Pracuj z lokalnym repozytorium" i wskaż katalog repo. Zmiany zapisują się bezpośrednio w plikach (`content/settings.json`, `scripts/images/gallery.json`, `src/assets/...`). Po zmianie ponownie `npm run build` i odśwież stronę.

## Konfiguracja jednorazowa

Kolejność ma znaczenie (zmienne środowiskowe muszą istnieć, zanim ktokolwiek spróbuje się zalogować):

- [ ] GitHub, organizacja 4sys, Settings, Developer settings, OAuth Apps, New OAuth App („Parmezzan – panel zarządzania"). Homepage: `https://parmezzan.pl`, callback: `https://parmezzan.pl/api/callback`. Wygeneruj Client secret. Zostaw włączone „Expire user access tokens" (tokeny ważne ok. 8 h, patrz wyżej).
- [ ] Azure Portal, Static Web App, Settings, Environment variables (Production): `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `OAUTH_BASE_URL` (`https://parmezzan.pl`), Apply.
- [ ] Klient: konto GitHub z włączonym 2FA (organizacja 4sys go wymaga) i zaproszenie do `4sys/parmezzan-www` jako zewnętrzny współpracownik (Settings, Collaborators and teams) z rolą Write. Repo jest publiczne, więc zewnętrzny współpracownik nie zajmuje płatnego miejsca w planie Team organizacji (dodanie klienta jako członka organizacji, np. do zespołu `parmezzan-www-team`, wymagałoby dokupienia miejsca).
- [ ] Ruleset „Force pull requests" na `master` wymaga 1 zatwierdzenia, a klient nie zatwierdzi własnego PR, więc „Opublikuj" z jego konta zostanie odrzucone. Dodaj konto klienta na Bypass list rulesetu (Add bypass, zakładka Users) w trybie „For pull requests only" (scalanie PR bez zatwierdzeń, bez bezpośredniego pushu). Obecnie: `ftozziparmezzan`. Alternatywa: ktoś z zespołu zatwierdza PR klienta przed publikacją.
- [ ] Po merge: wejdź na `/zarzadzanie`, zaloguj się, zrób testową zmianę (PR z podglądem) i opublikuj.

## Aktualizacja Sveltii

Zmień wersję w URL w `src/zarzadzanie/index.html` i policz nowy hash SRI:

```bash
curl -sL https://unpkg.com/@sveltia/cms@X.Y.Z/dist/sveltia-cms.js | openssl dgst -sha384 -binary | openssl base64 -A
```

## Bezpieczeństwo

- Token GitHuba panelu żyje w przeglądarce na tym samym originie co strona publiczna, dlatego skrypty z CDN na stronach (lenis, gsap, hls.js) są przypięte do wersji z `integrity` (SRI). Przy aktualizacji biblioteki policz nowy hash tak jak dla Sveltii. Nie dodawaj skryptów z CDN bez SRI.
- Nagłówki bezpieczeństwa i CSP panelu generuje `scripts/build/swa-config.js`.
- Zależności: `.github/dependabot.yml` co miesiąc zgłasza aktualizacje npm (`/` i `/api`) oraz akcji GitHub Actions (grupowane). Akcje w workflow są przypięte do SHA commita (komentarz z wersją obok) — Dependabot aktualizuje SHA i komentarz razem (wyjątek: obraz `devatherock/minify-js` przypięty digestem — odświeżaj ręcznie, digest: `curl -s https://hub.docker.com/v2/repositories/devatherock/minify-js/tags/<wersja>`; klient wdrożenia SWA w akcji `static-web-apps-deploy` jest kontenerem z ruchomym tagiem i nie da się go przypiąć). Tailwind v4 i Preline v3+ wymagają migracji, więc ich wersje główne są pominięte; przed migracją porównaj wygenerowany CSS ze `style.css`. Po aktualizacji zależności uruchom `npm audit` w katalogu głównym i w `api/`.
