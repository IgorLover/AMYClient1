# Stan kompilacji AmyClient 3.0

- `launcher/src/` zawiera interfejs i parser manifestu. `launcher/public/branding/` jest miejscem na oryginalną grafikę. Workflow w `.github/workflows/` uruchamia testy i publikuje artefakt webowy z CI.
- Testy jednostkowe katalogu przeszły 2/2. TypeScript i Vite zbudowały `dist/` o rozmiarze około 252 KiB na dysku. Vite zgłosił ostrzeżenia dotyczące dyrektywy `use client` w Lucide.
- Chromium zweryfikował interfejs kompilacji produkcyjnej przy szerokości 390 px. Sprawdzono błąd pobierania, import manifestu, filtrowanie, odświeżenie z testową odpowiedzią oraz zachowanie wyboru wersji i logo po przeładowaniu.
- Proxy Cloud zwróciło 403 przy połączeniach z `piston-meta.mojang.com` i `amyclient.vercel.app`. Pobieranie na żywo i integracja backendu pozostają niezweryfikowane.
- Brak wyników uruchamiania gry, pomiarów jej wydajności i kompilacji instalatorów. Migracja kont wymaga dostępu do kontraktu backendu i danych testowych. Oryginalne logo pozostaje do dodania jako plik.

## Logowanie Microsoft i uruchamianie

- Lokalny launcher Node obsługuje logowanie przez Device Code, sesję zapisaną między uruchomieniami, wylogowanie i przekazanie tożsamości do generatora argumentów Javy.
- 7 testów przeszło, w tym ponowne użycie sesji przez bibliotekę z testową odpowiedzią profilu i wygenerowanie argumentów z tokenem oraz danymi profilu. Java 21 odczytała wygenerowany plik argumentów w osobnym teście.
- Cloud zwrócił 403 dla `login.live.com` i `api.minecraftservices.com`. Pełne logowanie z kontem Microsoft i uruchomienie zainstalowanego Minecrafta nie zostały zweryfikowane.
