# Czynne teraz – Radomsko i okolice

Adres: https://czynne.radomskolastminute.pl (GitHub Pages, plik `CNAME` – nie usuwać).

- `dane.json` – apteki z Rejestru Aptek (Centrum e-Zdrowia) i weterynarze. `g` to godziny: poniedziałek–piątek, sobota, niedziela; puste = nieczynna. `nduw` = źródła podają różne godziny w niedzielę. `doba` = całą dobę przez cały rok, także w święta (Przedborska 47: potwierdzone przez właściciela strony 23.12.2026). Po sprawdzeniu zmienić `sprawdzono`.
- `p` to współrzędne z OpenStreetMap. Odległość jest liczona w linii prostej, w telefonie.
- Lekarz, SOR, dentysta i infolinie są wpisane w `app.js`.
- **Godziny nie aktualizują się same.** Zadanie „Czy apteki zmieniły godziny” (`sprawdz.py`) codziennie rano porównuje rejestr z `dane.json` i zakłada zgłoszenie w zakładce **Issues**. Nie sprawdza numerów wpisanych w `app.js`. Po wpisaniu zmian zgłoszenie trzeba zamknąć (**Close issue**): dopóki jest otwarte, nowe nie powstanie.
- Godzin nie wolno zgadywać. W święta jako otwartą na pewno aplikacja pokazuje tylko aptekę całodobową (`doba`).
- Po 60 dniach od daty `sprawdzono` pojawia się ostrzeżenie, że dane są stare.
- Po zmianie `index.html`, `app.js` lub `style.css` podnieść `?v=` w `index.html` i `sw.js` oraz numer `CACHE` w `sw.js`.
- Test z inną datą: `?teraz=2026-12-24T12:00`.
