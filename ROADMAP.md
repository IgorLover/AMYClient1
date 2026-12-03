# Plan AmyClient 3.0

1. Interfejs webowy, katalog Mojang i obsługa logo. Pierwsza kompilacja i testy zapisane na gałęzi `amyclient-v3`.
2. Lokalne polecenia logowania i uruchamiania są dostępne. Zweryfikować logowanie Microsoft i start Vanilla 1.21.1 na komputerze z grą. Następnie połączyć ekran logowania i start gry z powłoką desktopową. Kolejne wersje dodawać po testach środowiska Java, zależności i faktycznego startu gry.
3. Dodać AmyCore i adaptery loaderów, następnie AmyGUI, AmyRender, AmyMods, HUD i ekrany gry.
4. Ustalić kontrakt istniejącego backendu przed implementacją AmyAccounts, AmyStore, AmyCosmetics, AmyCoins, AmySocial i Owner Panel. Opracować migrację na osobnej kopii danych po uzyskaniu schematu i próbki.
5. Zweryfikować AmyBoost pomiarami, dodać podpisane aktualizacje, kompilacje instalatorów i testy platformowe.

Dotychczasowa gałąź `main` pozostaje punktem odniesienia. W udostępnionym repozytorium jej historia zawiera tylko README.

Zakładka Znajomi korzysta ze wspólnego API w repozytorium. Dalsza praca obejmuje wdrożenie na publicznym hostingu, powiązanie profilu z kontem AmyClient i integrację w grze z przekaźnikiem światów prywatnych.
