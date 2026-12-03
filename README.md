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
