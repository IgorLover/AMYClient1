# Stan kompilacji AmyClient 3.0

- `launcher/src/` zawiera interfejs i parser manifestu. `launcher/public/branding/` jest miejscem na oryginalną grafikę. Workflow w `.github/workflows/` uruchamia testy i publikuje artefakt webowy z CI.
- Testy jednostkowe katalogu przeszły 2/2. TypeScript i Vite zbudowały `dist/` o rozmiarze około 252 KiB na dysku. Vite zgłosił ostrzeżenia dotyczące dyrektywy `use client` w Lucide.
- Chromium zweryfikował interfejs kompilacji produkcyjnej przy szerokości 390 px. Sprawdzono błąd pobierania, import manifestu, filtrowanie, odświeżenie z testową odpowiedzią oraz zachowanie wyboru wersji i logo po przeładowaniu.
- Proxy Cloud zwróciło 403 przy połączeniach z `piston-meta.mojang.com` i `amyclient.vercel.app`. Pobieranie na żywo i integracja backendu pozostają niezweryfikowane.
- Brak wyników uruchamiania gry, pomiarów jej wydajności i kompilacji instalatorów. Migracja kont wymaga dostępu do kontraktu backendu i danych testowych. Oryginalne logo pozostaje do dodania jako plik.
