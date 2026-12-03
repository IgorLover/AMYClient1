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
