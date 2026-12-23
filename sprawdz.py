#!/usr/bin/env python3
"""Czy w Rejestrze Aptek zmieniły się godziny, telefony albo lista aptek? Porównuje rejestr z dane.json.
Kod wyjścia 0 = bez zmian, 1 = są zmiany albo rejestru nie da się odczytać (GitHub zakłada zgłoszenie). Danych nie zmienia."""
import json, os, re, sys, time, urllib.parse, urllib.request
API = "https://rejestry.ezdrowie.gov.pl/api/ra/pharmacies/"
MIASTA = ["Radomsko", "Przedbórz", "Kamieńsk", "Gomunice", "Dobryszyce", "Gidle", "Pławno", "Kobiele Wielkie", "Kodrąb", "Lgota Wielka", "Ładzice", "Masłowice", "Wielgomłyny", "Żytno", "Strzałków", "Chełmo"]
DNI = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]
def pobierz(u):
    for proba in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(API + u, headers={"User-Agent": "Mozilla/5.0 (czynne-teraz-radomsko)", "Accept": "application/json"}), timeout=30))
        except (OSError, ValueError):
            if proba == 2: raise
            time.sleep(10)   # chwilowa awaria
def godziny(a):
    w = dict.fromkeys(DNI, "")
    for h in a.get("workingHours") or []:
        if h.get("is24hOpen"): w[h["dayOfWeek"]] = "00:00-24:00"
        elif not h.get("isClosed") and h.get("timeFrom") and h.get("timeTo"): w[h["dayOfWeek"]] = h["timeFrom"].zfill(5) + "-" + h["timeTo"].zfill(5)
    return [w[d] for d in DNI]
def porownaj(mamy, pobierz=pobierz):
    zm, akt = [], {}
    for m in MIASTA:
        j = pobierz("search?" + urllib.parse.urlencode({"page": 0, "size": 100, "sortField": "dateOfChanged", "sortDirection": "DESC", "pharmacyCity": m}))
        for a in next(iter(j.values()), []):
            if (a.get("pharmacyStatus") or {}).get("code") == "AKTYWNA" and (a.get("pharmacyGenre") or {}).get("code") != "APTEKA_SZPITALNA": akt[a["originId"]] = a
    if len(akt) < 20: return ["Rejestr zwrócił tylko %d aptek. Sprawdź ręcznie, czy nie zmienił się adres danych." % len(akt)]
    for i, a in akt.items():
        if i in mamy: continue
        x = pobierz("%d/publicview" % i).get("address") or {}   # powiat jest tylko w szczegółach, nie na liście
        if x.get("district") == "radomszczański": zm.append("Nowa apteka: %s, %s %s, %s (id %d)" % (a.get("name") or "bez nazwy", x.get("street") or "", x.get("homeNumber") or "", x.get("city"), i))
    for i, b in mamy.items():
        op = "%s, %s, %s" % (b["n"], b["u"], b["m"])
        if i not in akt: zm.append("Nie jest już aktywna w rejestrze: " + op); continue
        a = pobierz("%d/publicview" % i); g, nasze = godziny(a), [b["g"][0]] * 5 + b["g"][1:]
        if a.get("temporaryClosed"): zm.append("Czasowo zamknięta: " + op)
        if g != nasze: zm.append("Godziny: %s\n  w aplikacji: %s\n  w rejestrze: %s" % (op, ", ".join(x or "-" for x in nasze), ", ".join(x or "-" for x in g)))
        if b["t"] not in re.sub(r"\D", "", a.get("phoneNumber") or ""): zm.append("Telefon: %s: w aplikacji %s, w rejestrze %s" % (op, b["t"], a.get("phoneNumber")))
    return zm
if __name__ == "__main__":
    mamy = {a["id"]: a for a in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "dane.json"), encoding="utf-8"))["apteki"]}
    try: zm = porownaj(mamy)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as x: zm = ["Nie udało się odczytać Rejestru Aptek: %r. Jeśli to się powtarza, trzeba poprawić sprawdz.py." % x]
    if not zm: print("Bez zmian: %d aptek." % len(mamy)); sys.exit(0)
    print("Rejestr Aptek różni się od aplikacji:\n\n- " + "\n- ".join(zm)); sys.exit(1)
