# Panel strony parmezzan.pl: instrukcja

Panel pozwala zmieniać menu restauracji, zdjęcia w galerii oraz kilka ustawień strony. Działa na komputerze i na telefonie. Adres: https://parmezzan.pl/zarzadzanie/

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

## Menu restauracji

Menu jest widoczne na stronie tylko wtedy, gdy w „Ustawieniach strony" wybrano „Menu strony internetowej" (patrz niżej). Treść menu edytujesz w dwóch miejscach panelu.

### Sekcje i dania

Otwórz „Menu – sekcje i dania". Każda sekcja menu (np. „PIZZA AL TAGLIO", „ZUPY") to osobny wpis na liście. Wszystkie teksty wpisujesz po polsku, włosku i angielsku (pola PL / IT / EN).

W sekcji ustawiasz:
- **Kolejność**: liczba całkowita. Mniejsza liczba = wyżej w menu. Sekcje mają numery 10, 20, 30…, więc nową można wstawić pomiędzy (np. 15). Lista wpisów jest posortowana wg kolejności.
- **Widoczna**: wyłączenie ukrywa całą sekcję na stronie, ale dane zostają (można ją później włączyć).
- **Tytuł sekcji** (PL / IT / EN). Jeśli tytuł jest wpisany tylko w jednym języku, w pozostałych zostanie pokazany ten sam tytuł.
- **Opis sekcji** (PL / IT / EN): krótki dopisek pod tytułem, np. „makarony jajeczne – dostępne od wtorku do niedzieli". Opis jest opcjonalny: pusty (w danym języku) nie pojawia się na stronie.
- **Dania**: lista dań. Dodajesz, usuwasz i przeciągasz je, aby zmienić kolejność.

W daniu ustawiasz:
- **Widoczne**: wyłączenie ukrywa danie na stronie bez usuwania.
- **Nazwa** (PL / IT / EN). Nazwę można zostawić pustą (np. dopisek do dania: sam opis i cena). Jeśli nazwa jest wpisana tylko w jednym języku, w pozostałych zostanie pokazana ta sama nazwa.
- **Opis / składniki** (PL / IT / EN).
- **Cena**: zwykły tekst, np. `24,-` albo `12,- | 100g`.
- **Ikony**: zaznacz „Wegetariańskie" i/lub „Ostre".
- **Tagi**: zaznacz dowolne z listy: Nowość, Polecane, Bez glutenu, Sezonowe, Bez mięsa. Tłumaczenia są automatyczne (np. NOWOŚĆ / NOVITÀ / NEW) i pokazują się obok nazwy dania.
- **Warianty**: podpozycje dania (np. porcja dla 1 i 2 osób), pokazywane pod daniem z wcięciem. Mają te same pola co danie (poza kolejnymi wariantami) i też można je ukrywać, usuwać i przeciągać.

Na stronie pomijane są: ukryte sekcje i dania oraz puste dania (bez nazwy, opisu i ceny). Sekcja, która ma tytuł lub opis, ale nie ma żadnego widocznego dania, nadal pokazuje się na stronie jako sam nagłówek — aby ją ukryć, wyłącz przełącznik „Widoczna”. Kod HTML w tekstach nie działa (znaki `<` i `>` są pokazywane dosłownie); zwykły znak `&` (np. „COTTO & FUNGHI") działa normalnie.

### Dodanie nowej sekcji (np. „Szef kuchni poleca")

1. W „Menu – sekcje i dania" kliknij „Nowy wpis".
2. Wpisz tytuł (PL / IT / EN; nazwa pliku powstaje z tytułu po polsku i nie zmienia się przy późniejszej zmianie tytułu — dwie sekcje o tym samym tytule dostaną kolejne numery w nazwie, co nie szkodzi) i ustaw „Kolejność" (np. 5, aby sekcja była na samym początku, przed „PIZZA AL TAGLIO"; domyślnie 1000 = na końcu).
3. Dodaj dania, zapisz, obejrzyj podgląd i opublikuj (patrz „Zapis, podgląd, publikacja"). Nie trzeba nic zmieniać w kodzie, sekcja wygląda tak samo jak pozostałe i pojawia się we wszystkich trzech językach.

Sekcja „SZEF KUCHNI POLECA / LO CHEF CONSIGLIA / CHEF'S RECOMMENDATIONS" jest już przygotowana, ale **ukryta** (wyłączone „Widoczna") i ma jedno puste danie. Aby ją uruchomić: otwórz wpis „SZEF KUCHNI POLECA", wypełnij danie (dodaj kolejne w razie potrzeby), opcjonalnie wpisz opis sekcji, włącz „Widoczna" i opublikuj.

### Informacje pod menu (słownik)

Otwórz „Menu – informacje pod menu", potem „Informacje pod menu". Treści pod listą dań:
- **Tekst informacyjny** (PL / IT / EN): akapit na początku (np. o czasie oczekiwania). Pusty = brak akapitu.
- **Słownik pojęć**: lista pojęć (np. „burrata – świeża mozzarella…"). Pole „Pojęcie" jest wspólne dla wszystkich języków (np. „San Daniele"), definicję wpisujesz po polsku, włosku i angielsku. Pojęcia dodajesz, usuwasz, przeciągasz i możesz ukryć („Widoczne"). Pusty słownik = pod menu zostaje tylko legenda ikon.
- **Uwaga o alergenach** (PL / IT / EN): np. „- Lista alergenów dostępna u obsługi -". Pusta = brak tekstu.

Legenda ikon (wegetariańskie / pikantne) jest stała i pokazuje się zawsze, w trzech językach.

### Brakujące tłumaczenia i ostrzeżenia

Jedynym wymaganym tłumaczeniem jest polski tytuł sekcji (bez niego panel nie pozwoli zapisać sekcji). Pozostałych braków w tłumaczeniach zapis nie blokuje. Jeśli czegoś brakuje (tłumaczenie tytułu, opisu, składników, definicji, cena dania), strona i tak się zbuduje, a 4sys zobaczy ostrzeżenia w logu budowania strony. Elementy, których nie da się pokazać (np. słownikowa pozycja bez definicji w danym języku), są pomijane w tym języku. Opis, który jest pusty tylko w jednym języku, po prostu nie pokazuje się w tym języku.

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

Teksty na stronie (poza menu, galerią i ustawieniami) na razie zmienia 4sys.
