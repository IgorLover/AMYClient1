# AmyClient 3.0

Pierwszy etap projektu to interfejs launchera Minecraft Java Edition w React, TypeScript i Vite.

## Uruchomienie

Potrzebny jest Node.js 24 oraz npm. Uruchom polecenia z katalogu repozytorium.

```sh
npm ci
npm run dev
```

`npm test` uruchamia testy katalogu. `npm run build` sprawdza typy i zapisuje kompilację webową w `dist/`. Wersję produkcyjną można sprawdzić poleceniem `npm run preview`.

## Katalog i logo

Zakładka Wersje gry pobiera oficjalny manifest wydań Mojang. Gdy połączenie jest niedostępne, można wczytać pobrany wcześniej manifest JSON. Wybór wydania jest zapisywany w przeglądarce.

W zakładce Marka można wczytać plik PNG, WebP lub JPEG do 2 MB. Aby dołączyć oryginalny obraz do każdej kompilacji, zapisz go przed budowaniem jako `launcher/public/branding/amyclient.png`.

Stan prac opisują [plan](ROADMAP.md) i [wyniki weryfikacji](BUILD_STATUS.md).

## Logowanie Microsoft i start gry

Uruchom z terminala na komputerze, na którym grasz. Potrzebujesz Node.js 24.5 lub nowszego, konta Microsoft z profilem Minecraft Java Edition i zainstalowanej gry. Przed pierwszym startem AmyClienta uruchom wybraną wersję choć raz w oficjalnym launcherze. Dla 1.21.1 użyj Javy 21.

```sh
npm ci
npm run client -- login
npm run client -- play 1.21.1
npm run client -- logout
```

Przy logowaniu otwórz [microsoft.com/link](https://www.microsoft.com/link) i wpisz jednorazowy kod z terminala. AmyClient wykorzystuje domyślną konfigurację publicznego klienta z biblioteki `prismarine-auth` i odświeża zapisaną sesję, gdy jest to potrzebne. Polecenie `play` samo prosi o kod, jeśli nie ma aktywnej sesji. `logout` usuwa lokalną sesję.

Sesja jest zapisywana w podkatalogu `microsoft-session` katalogu konfiguracyjnego AmyClienta. To `${XDG_CONFIG_HOME:-~/.config}/amyclient` w Linuksie, `%APPDATA%\AmyClient` w Windows i `~/Library/Application Support/AmyClient` w macOS. Na systemach POSIX dostęp do katalogu sesji i plików jest ograniczony do bieżącego użytkownika. Webowy interfejs nie otrzymuje tokenów.

Opcjonalnie ustaw `AMYCLIENT_MINECRAFT_DIR` na katalog zasobów oficjalnej instalacji lub `AMYCLIENT_JAVA` na ścieżkę do odpowiedniej Javy. Światy i ustawienia AmyClienta znajdują się osobno w `game/<wersja>` wewnątrz katalogu konfiguracji.

## Znajomi i zaproszenia przez internet

Wszyscy gracze muszą wejść na **ten sam adres HTTPS launchera**. W zakładce **Znajomi** utwórz profil, przekaż znajomemu swój kod i zaakceptuj jego prośbę. Profil znajomych jest powiązany z przeglądarką na tym adresie. Usunięcie danych witryny odłącza przeglądarkę od profilu. Konto używane do uruchamiania Minecrafta jest niezależne.

Przy zaakceptowanym znajomym kliknij **Zaproś do świata** i wpisz nazwę oraz domenę serwera Minecraft Java z opcjonalnym portem. Zaproszenie jest widoczne przez 30 minut. Odbiorca kopiuje adres i wpisuje go w Minecraft w **Tryb wieloosobowy → Połącz bezpośrednio**. Świat musi już działać na dostępnym przez internet serwerze Minecraft. Użyj serwera z włączoną weryfikacją kont i listą dozwolonych graczy, jeśli świat ma być prywatny. Zaproszenie w launcherze samo nie przyznaje uprawnień na serwerze.

### Wspólny hosting

Zbuduj aplikację za pomocą `npm ci && npm run build` i uruchom `npm run social` jako pojedynczy proces Node na hostingu z trwałym dyskiem i HTTPS. Proces obsługuje zarówno launcher, jak i API. Ustaw `AMY_SOCIAL_DATA` na ścieżkę SQLite na tym dysku. Domyślnie jest to `data/social.sqlite`. Port można ustawić przez `PORT` (domyślnie 3000). Jeśli proces stoi za kontrolowanym reverse proxy, ogranicz dostęp do portu wewnętrznego do tego proxy i ustaw `AMY_SOCIAL_PROXY_HOPS` na dokładną liczbę zaufanych pośredników. Uruchamiaj komendy z katalogu repozytorium.

Do testów na własnym komputerze użyj `AMY_SOCIAL_LOCAL=1 npm run social` po zbudowaniu aplikacji. W trybie developerskim `npm run dev` przekazuje żądania API do lokalnego procesu społecznościowego na porcie 3000.
