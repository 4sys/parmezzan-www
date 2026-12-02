# Panel strony parmezzan.pl: instrukcja

Panel pozwala zmieniać zdjęcia w galerii oraz kilka ustawień strony. Działa na komputerze i na telefonie. Adres: https://parmezzan.pl/zarzadzanie/

## Logowanie

1. Wejdź na https://parmezzan.pl/zarzadzanie/ (na telefonie tak samo, w zwykłej przeglądarce).
2. Kliknij logowanie przez GitHub i zaloguj się swoim kontem (4sys musi wcześniej zaprosić to konto).
3. Panel jest po polsku, jeśli taki jest język przeglądarki. Język można zmienić w ustawieniach panelu.

Logować się można tylko na https://parmezzan.pl/zarzadzanie/, nie na adresach podglądu.

**Logowanie wygasa po około 8 godzinach.** To zabezpieczenie GitHuba: po tym czasie panel nie ma już uprawnień do zapisu. Nie tracisz zapisanych zmian, ale kolejna operacja (zapis, publikacja, odświeżenie listy) może zakończyć się błędem autoryzacji albo panel poprosi o ponowne zalogowanie. Wtedy wyloguj się z panelu (lub odśwież stronę `/zarzadzanie/`) i zaloguj ponownie przez GitHub, a potem powtórz ostatnią czynność. Niezapisane zmiany w otwartym formularzu mogą przepaść, dlatego przy dłuższej pracy zapisuj je na bieżąco (przycisk „Zapisz").

## Galeria: zdjęcia na stronie

Otwórz „Galeria", potem „Galeria zdjęć".

**Dodanie zdjęcia**
1. Kliknij dodanie zdjęcia.
2. Wybierz plik (zdjęcie samo zmniejszy się do właściwego rozmiaru).
3. Wpisz opis po polsku, włosku i angielsku (do 300 znaków każdy).
4. Wybierz „Kadr na telefonie": lewa strona, środek lub prawa strona. To część zdjęcia widoczna na wąskim ekranie.

**Kolejność**: przeciągnij zdjęcie na liście w górę lub w dół. Kolejność na liście to kolejność na stronie.

**Usunięcie**: usuń pozycję z listy. Na liście musi zostać co najmniej jedno zdjęcie.

## Ustawienia strony

Otwórz „Ustawienia strony".

- **Strona włączona/wyłączona.** Po wyłączeniu odwiedzający widzą tylko stronę o pracach technicznych z Waszym komunikatem (wpisz go po polsku, włosku i angielsku, do 500 znaków). Panel nadal działa.
- **Menu restauracji.** Do wyboru:
  - „Nie pokazuj": na stronie nie ma przycisku ani linku „Menu".
  - „Menu strony internetowej": przycisk i link prowadzą do menu na stronie.
  - „Menu jako PDF": przycisk i link otwierają plik PDF w nowej karcie. Wgraj plik w polu „Plik PDF z menu" (jeden plik dla wszystkich języków, maks. 10 MB). Bez pliku strona pokaże zwykłe menu na stronie.
- **Pokazuj godziny otwarcia.** Włącza lub wyłącza godziny otwarcia na stronie.
- **Godziny otwarcia.** Cztery wiersze: w każdym wpisz dni (po polsku, włosku i angielsku, np. „Poniedziałek - Środa”) oraz godziny od i do w formacie GG:MM (np. 11:00 i 19:00). Jeśli w dane dni restauracja jest zamknięta, zaznacz „Zamknięte” — wystarczy wpisać dni, a zamiast godzin na stronie pojawi się „Zamknięte”. Na stronie pokażą się tylko wypełnione wiersze — czwarty możesz zostawić pusty na zapas. Kolejność wierszy zmienisz strzałkami.

## Zapis, podgląd, publikacja

Zmiana nie trafia od razu na stronę. Najpierw możesz ją obejrzeć.

1. Wprowadź zmiany i kliknij „Zapisz". Zmiana dostaje status „Szkic".
2. Po kilku minutach powstaje podgląd. Link do niego jest w komentarzu w zgłoszeniu (pull request) na GitHubie, który powstał przy zapisie. Znajdziesz go na GitHubie w repozytorium `4sys/parmezzan-www`, zakładka Pull requests, zgłoszenie z Twoją zmianą.
3. Jeśli wszystko wygląda dobrze, w panelu zmień status na „W recenzji", a potem na „Gotowe".
4. Kliknij „Opublikuj". Zmiana pojawi się na stronie w ciągu kilku minut.

Jednocześnie mogą istnieć tylko 3 podglądy. Opublikuj albo usuń stare, niedokończone zmiany, zanim zaczniesz kolejne.

## Co robić, gdy coś nie działa

- Panel pokazuje błąd autoryzacji albo prosi o logowanie: minęło ok. 8 godzin od logowania, zaloguj się ponownie (patrz „Logowanie").
- Nie możesz się zalogować lub „Opublikuj" jest odrzucone: napisz do 4sys.
- Podgląd nie pojawia się po kilkunastu minutach: napisz do 4sys.
- Zmiany nie widać na stronie po kilkunastu minutach od publikacji: odśwież stronę (Ctrl+F5, na telefonie otwórz w oknie prywatnym), a potem napisz do 4sys.

W wiadomości podaj, co robiłeś i co zobaczyłeś (najlepiej zrzut ekranu).

Teksty na stronie (poza galerią i ustawieniami) na razie zmienia 4sys.
