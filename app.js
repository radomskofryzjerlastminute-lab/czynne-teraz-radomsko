"use strict";
var D = null, $ = function (i) { return document.getElementById(i); };
var DNI = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
var DOBA = 864e5, MIN = 6e4;
function e(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function dw(n) { return (n < 10 ? "0" : "") + n; }

/* Czas zawsze polski, niezależnie od ustawień telefonu. Liczymy na „udawanym UTC”. */
function teraz() {
  var q = new URLSearchParams(location.search).get("teraz");
  if (q && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(q)) return new Date(q + ":00Z");
  var p = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
  return new Date(Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute));
}
function polnoc(t) { return new Date(Math.floor(t / DOBA) * DOBA); }
function gm(t) { return t.getUTCHours() * 60 + t.getUTCMinutes(); }
function godz(m) { return Math.floor(m / 60) + ":" + dw(m % 60); }

/* Dni ustawowo wolne */
function wielkanoc(r) { var a = r % 19, b = Math.floor(r / 100), c = r % 100, d = Math.floor(b / 4), f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), l = (32 + 2 * (b % 4) + 2 * i - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return Date.UTC(r, Math.floor(n / 31) - 1, n % 31 + 1); }
var STALE = { "1-1": "Nowy Rok", "1-6": "Trzech Króli", "5-1": "1 maja", "5-3": "3 maja", "8-15": "15 sierpnia", "11-1": "Wszystkich Świętych", "11-11": "11 listopada", "12-24": "Wigilia", "12-25": "Boże Narodzenie", "12-26": "drugi dzień świąt" };
function swieto(t) {
  var s = STALE[(t.getUTCMonth() + 1) + "-" + t.getUTCDate()]; if (s) return s;
  return { 0: "Wielkanoc", 1: "Poniedziałek Wielkanocny", 49: "Zielone Świątki", 60: "Boże Ciało" }[Math.round((polnoc(t) - wielkanoc(t.getUTCFullYear())) / DOBA)] || "";
}
function wolny(t) { var d = t.getUTCDay(); return d === 0 || d === 6 || !!swieto(t); }

/* Dyżur: w dni robocze od „od” do „do” następnego dnia, w dni wolne całą dobę. */
function dyzur(t, od, dok) {
  var m = gm(t), jest = wolny(t) || m < dok || m >= od, d = polnoc(t);
  if (!jest) return { jest: false, tekst: "Od " + godz(od) + " dziś" };
  if (!wolny(t) && m < dok) return { jest: true, tekst: "Do " + godz(dok) + " dziś" };
  do { d = new Date(+d + DOBA); } while (wolny(d));
  return { jest: true, tekst: "Do " + godz(dok) + ", " + DNI[d.getUTCDay()] };
}

/* Stan apteki: tak / nie / moze (nie wiemy na pewno) */
function zakres(a, t) { var d = t.getUTCDay(), g = a.g[d === 0 ? 2 : d === 6 ? 1 : 0]; if (!g) return null; g = g.split("-").map(function (x) { x = x.split(":"); return x[0] * 60 + +x[1]; }); return { o: g[0], z: g[1] }; }
function stan(a, t) {
  if (a.doba) return { s: "tak", kol: -9999, k: "Całą dobę", o: a.uw };
  var z = zakres(a, t), m = gm(t), n = t.getUTCDay() === 0;
  if (swieto(t)) return { s: "moze", kol: a.g[2] ? 1 : 9, k: "Święto", o: a.g[2] ? "Zwykle pracuje w niedziele. Godzin na święto nie znamy, zadzwoń." : "W niedziele zwykle nieczynna, w święto pewnie też." };
  if (n && a.nduw) { if (z && (m < z.o || m >= z.z)) return nie(a, t, z); return { s: "moze", kol: 2, k: "Niepewne", o: a.nduw }; }
  if (z && m >= z.o && m < z.z) { var r = z.z - m; return { s: "tak", kol: -z.z, k: "Do " + godz(z.z), o: r <= 30 ? "Zamyka się za " + r + " min" : "" }; }
  return nie(a, t, z);
}
function nie(a, t, z) {
  var m = gm(t); if (z && m < z.o) return { s: "nie", kol: z.o, k: "Od " + godz(z.o), o: "Otwiera się dziś" };
  for (var i = 1; i < 9; i++) { var d = new Date(+polnoc(t) + i * DOBA), y = zakres(a, d); if (swieto(d) || !y || (d.getUTCDay() === 0 && a.nduw)) continue; return { s: "nie", kol: i * 1440 + y.o, k: "Zamknięta", o: "Otwiera się: " + (i === 1 ? "jutro" : DNI[d.getUTCDay()]) + ", " + godz(y.o) }; }
  return { s: "nie", kol: 99999, k: "Zamknięta", o: "" };
}

/* Odległość w linii prostej. Położenie zostaje w telefonie, zapamiętujemy tylko sam wybór. */
var JA = null, GPS = "", SZPITAL = { p: [51.05736, 19.45888] };
function wybor(v) { try { if (v === undefined) return localStorage.getItem("ct_gps"); if (v) localStorage.setItem("ct_gps", "1"); else localStorage.removeItem("ct_gps"); } catch (x) { } return null; }
function odl(a) { if (!JA) return 0; var r = Math.PI / 180, x = Math.sin((a.p[0] - JA[0]) * r / 2), y = Math.sin((a.p[1] - JA[1]) * r / 2); return 12742e3 * Math.asin(Math.sqrt(x * x + Math.cos(JA[0] * r) * Math.cos(a.p[0] * r) * y * y)); }
function ile(a) { if (!JA) return ""; var m = odl(a); return '<span class="odl">ok. ' + (m < 950 ? Math.max(50, Math.round(m / 50) * 50) + " m" : (m < 9950 ? (m / 1000).toFixed(1).replace(".", ",") : Math.round(m / 1000)) + " km") + "</span>"; }
function blisko(a, b) { return odl(a) - odl(b); }
function gpsPas() {
  return '<div class="gps"><button type="button" class="ch" data-gps aria-pressed="' + !!JA + '">' + LI.cel + (GPS === "szukam" ? "Szukam…" : "Najbliżej mnie") + "</button>" +
    '<p class="cicho" role="status">' + (GPS && GPS !== "szukam" ? e(GPS) : JA ? "Odległość w linii prostej." : "") + "</p></div>";
}
function gdzie(cicho) {
  if (!navigator.geolocation) { GPS = "Ten telefon nie podaje położenia."; return rysuj(); }
  if (!cicho) { GPS = "szukam"; rysuj(); }
  navigator.geolocation.getCurrentPosition(function (p) { JA = [p.coords.latitude, p.coords.longitude]; GPS = ""; wybor(true); rysuj(); },
    function (x) { if (cicho) return; GPS = x.code === 1 ? "Brak zgody na położenie. Włącz ją w ustawieniach przeglądarki dla tej strony." : "Nie udało się ustalić położenia. Spróbuj ponownie."; rysuj(); }, { timeout: 15000, maximumAge: 60000 });
}
document.addEventListener("click", function (x) { if (!x.target.closest("[data-gps]") || GPS === "szukam") return; if (JA) { JA = null; GPS = ""; wybor(false); rysuj(); } else gdzie(); });

/* Ikony */
var IK = { apteka: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 17h38v27H5z" fill="#fff"/><path d="M5 17h38v27H5z" fill="#d7f0e2"/><path d="M4 8h40l2 10H2z" fill="#1a9c5b"/><path d="M12 8h8l-1 10h-8zM28 8h8l1 10h-8z" fill="#fff"/><path d="M8 27h14v17H8z" fill="#5fb98a"/><path d="M33 24h5v5h5v5h-5v5h-5v-5h-5v-5h5z" fill="#1a9c5b" transform="translate(-2.500 0)"/></svg>', lekarz: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="15" r="10" fill="#ffd0a8"/><path d="M13 14c0-8 5-11 11-11s11 3 11 11c-4-1-6-3-8-5-3 3-8 5-14 5z" fill="#6b4226"/><path d="M5 45c0-12 8-18 19-18s19 6 19 18z" fill="#fff"/><path d="M5 45c0-12 8-18 19-18s19 6 19 18z" fill="#dbeafe"/><path d="m18 28 6 9 6-9z" fill="#2f7fd6"/><path d="M14 30v6a4 4 0 0 0 8 0" fill="none" stroke="#26313d" stroke-width="2.400" stroke-linecap="round"/><circle cx="34" cy="38" r="3" fill="#e23b3b"/></svg>', zab: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 9c-4-4-15-5-16 6-1 8 4 11 5 18 1 5 2 10 5 10 4 0 2-13 6-13s2 13 6 13c3 0 4-5 5-10 1-7 6-10 5-18C39 4 28 5 24 9z" fill="#fff" stroke="#9db7d3" stroke-width="2.500"/><path d="M14 14c1-3 4-3 6-2" stroke="#c5dcf3" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M38 28l1.500 3.500L43 33l-3.500 1.500L38 38l-1.500-3.500L33 33l3.500-1.500z" fill="#ffc62e"/></svg>', lapa: '<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="12" cy="20" rx="5" ry="6.500" fill="#f08a24"/><ellipse cx="36" cy="20" rx="5" ry="6.500" fill="#f08a24"/><ellipse cx="19" cy="11" rx="5" ry="6.500" fill="#f08a24"/><ellipse cx="29" cy="11" rx="5" ry="6.500" fill="#f08a24"/><path d="M24 21c6 0 13 8 13 15 0 6-6 7-13 5-7 2-13 1-13-5 0-7 7-15 13-15z" fill="#f08a24"/></svg>', karetka: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M3 13h26v22H3z" fill="#fff"/><path d="M29 19h8l8 9v7H29z" fill="#e23b3b"/><path d="M3 27h26v4H3z" fill="#e23b3b"/><path d="M32 22h4l5 6h-9z" fill="#bfe5fb"/><path d="M14 15h4v4h4v4h-4v3h-4v-3h-4v-4h4z" fill="#e23b3b"/><path d="M31 14h5v5h-5z" fill="#2f7fd6"/><circle cx="12" cy="36" r="5" fill="#26313d"/><circle cx="36" cy="36" r="5" fill="#26313d"/><circle cx="12" cy="36" r="2" fill="#cfd8e0"/><circle cx="36" cy="36" r="2" fill="#cfd8e0"/></svg>', serce: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 42C10 33 4 26 4 17A10 10 0 0 1 24 13a10 10 0 0 1 20 4c0 9-6 16-20 25z" fill="#e96a8d"/><path d="M12 14a5 5 0 0 1 5-3" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></svg>', sluch: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 28v-4a17 17 0 0 1 34 0v4" fill="none" stroke="#26313d" stroke-width="4"/><rect x="3" y="25" width="10" height="15" rx="4" fill="#2f7fd6"/><rect x="35" y="25" width="10" height="15" rx="4" fill="#2f7fd6"/><path d="M40 39c0 4-4 6-10 6" fill="none" stroke="#26313d" stroke-width="3"/><circle cx="28" cy="44" r="3" fill="#ffc62e"/></svg>', szpital: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 16h36v28H6z" fill="#e6ebf0"/><path d="M14 6h20v38H14z" fill="#fff"/><path d="M14 6h20v38H14z" fill="#f4f7fa"/><path d="M21.500 10h5v4.500H31v5h-4.500V24h-5v-4.500H17v-5h4.500z" fill="#e23b3b"/><path d="M20 33h8v11h-8z" fill="#5fa9d6"/><path d="M8.500 21h3v4h-3zM8.500 29h3v4h-3zM36.500 21h3v4h-3zM36.500 29h3v4h-3z" fill="#5fa9d6"/></svg>' };
var LI = { tel: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h3l2 5-2.500 1.700a12 12 0 0 0 5.800 5.800L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/></svg>', droga: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/></svg>', cel: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.500"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>' };

/* Klocki */
function telT(t) { return /^(44|34)/.test(t) ? t.replace(/(..)(...)(..)(..)/, "$1 $2 $3 $4") : t.replace(/(...)(?=.)/g, "$1 "); }
function dzwon(t, op) { return '<a class="kup" href="tel:' + (t.length === 9 ? "+48" : "") + t + '">' + LI.tel + (op ? op + " " : '<span class="nw">Zadzwoń </span>') + (t.length === 9 ? telT(t) : t.replace(/(...)(...)/, "$1 $2")) + "</a>"; }
function dojazd(q) { return '<a class="kup dr" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&amp;destination=' + encodeURIComponent(q) + '">' + LI.droga + "Dojazd</a>"; }
function wiersz(a, t) {
  var s = stan(a, t);
  return '<li class="' + s.s + '"><div class="gora"><h3>' + e(a.n) + '</h3><span class="st ' + s.s + '">' + e(s.k) + "</span></div><p>" + e(a.u === a.m + " 38" ? a.u : a.u + ", " + a.m) + ile(a) + "</p>" + (s.o ? '<p class="cicho">' + e(s.o) + "</p>" : "") +
    '<div class="bil">' + dzwon(a.t) + dojazd((a.m === "Masłowice" ? "" : "ul. ") + a.u + ", " + a.m) + "</div>" +
    (a.doba ? "" : '<details data-id="' + a.id + '"><summary>' + "Godziny</summary><p>Poniedziałek–piątek: " + gg(a.g[0]) + "<br>Sobota: " + gg(a.g[1]) + "<br>Niedziela: " + gg(a.g[2]) + "</p>" + (a.nduw ? "<p>" + e(a.nduw) + "</p>" : "") + "</details>") + "</li>";
}
function gg(g) { return g ? g.split("-").map(function (x) { return x.replace(/^0/, ""); }).join("–") : "nieczynna"; }
function lista(l, t) { return '<ul class="lista">' + l.map(function (a) { return wiersz(a, t); }).join("") + "</ul>"; }
function wg(t) { return JA ? blisko : function (a, b) { return stan(a, t).kol - stan(b, t).kol; }; }

var ALARM = '<div class="alarm">' + IK.karetka + '<p><b>Zagrożenie życia</b></p><div class="bil"><a class="kup" href="tel:112">112</a><a class="kup" href="tel:999">999</a></div></div>';
function karta(tyt, st, tresc, ik) { return '<div class="karta' + (ik ? " zik" : "") + '">' + (ik ? '<span class="ob">' + IK[ik] + "</span>" : "") + '<div class="gora"><h3>' + tyt + "</h3>" + (st ? '<span class="st ' + (st.jest ? "tak" : "nie") + '">' + e(st.tekst) + "</span>" : "") + "</div>" + tresc + "</div>"; }
function nocna(t, krotko) {
  return karta("Lekarz nocny i świąteczny", dyzur(t, 1080, 480), "<p>Szpital, Jagiellońska 36" + ile(SZPITAL) + "</p>" + (krotko ? "" : '<p class="cicho">Budynek główny, gabinety poradni. Bez skierowania i bez zapisów.</p>') +
    '<div class="bil">' + dzwon("513035565") + dojazd("Szpital, Jagiellońska 36, Radomsko") + "</div>" +
    (krotko ? "" : '<p class="cicho">Drugi numer, z wykazu NFZ: <a href="tel:+48443061639">44 306 16 39</a>. W wykazie nie ma deklaracji, że dyżuruje pediatra.</p><details><summary>Kiedy tu iść?</summary><p><b>Tu idź:</b> nagła choroba, gorączka, silny ból, wymioty, zaostrzenie choroby przewlekłej, gdy przychodnia jest zamknięta.</p><p><b>Tu nie dostaniesz:</b> recept na stałe leki, zaświadczeń ani skierowań do specjalisty.</p></details>'), "lekarz");
}
function sor() { return karta("SOR", { jest: true, tekst: "Całą dobę" }, "<p>Szpital, Jagiellońska 36" + ile(SZPITAL) + '</p><p class="cicho">Wypadek, ciężki uraz, duszność, ból w klatce piersiowej.</p>' + '<div class="bil">' + dzwon("446810822") + dojazd("SOR szpital, Jagiellońska 36, Radomsko") + "</div>", "karetka"); }
function uprzedz(t) {
  var s = swieto(t), j = new Date(+polnoc(t) + DOBA), n = 0, d = j;
  if (s) return '<p class="uw"><b>Dziś ' + e(s === "Wigilia" ? "Wigilia, dzień wolny" : "święto: " + s) + ".</b> Przychodnie i większość aptek zamknięte. Najpierw zadzwoń.</p>";
  if (!swieto(j)) return "";
  while (wolny(d)) { n++; d = new Date(+d + DOBA); }
  return '<p class="uw"><b>Jutro ' + e(swieto(j)) + ".</b> " + (n > 1 ? "Przychodnie będą zamknięte przez " + n + " dni, do " + { 0: "niedzieli", 1: "poniedziałku", 2: "wtorku", 3: "środy", 4: "czwartku", 5: "piątku", 6: "soboty" }[d.getUTCDay()] + ". " : "Przychodnie będą zamknięte. ") + "Leki i recepty załatw dziś.</p>";
}
function rysuj() {
  var t = teraz(), sw = swieto(t); $("zegar").textContent = godz(gm(t)); if (!D) return;
  var R = D.apteki.filter(function (a) { return a.m === "Radomsko"; }), O = D.apteki.filter(function (a) { return a.m !== "Radomsko"; });
  function jaki(l, s) { return l.filter(function (a) { var x = stan(a, t); return x.s === s && x.kol !== 9; }).sort(wg(t)); }
  var otw = jaki(R, "tak"), moze = jaki(R, "moze"), oo = jaki(O, "tak").concat(jaki(O, "moze")), ny = dyzur(t, 1080, 480);
  var stare = (t - new Date(D.sprawdzono + "T00:00Z")) / DOBA > 60;
  if (JA) { otw = jaki(D.apteki, "tak"); moze = jaki(D.apteki, "moze"); oo = []; }
  var ot = {}; document.querySelectorAll("details[data-id][open]").forEach(function (x) { ot[x.closest("section").id + x.dataset.id] = 1; });
  $("terAlarm").innerHTML || ($("terAlarm").innerHTML = ALARM); $("terLista").innerHTML = uprzedz(t) + (stare ? '<p class="uw">Godziny aptek sprawdzano dawno temu. Zadzwoń przed wyjazdem.</p>' : "") +
    (ny.jest ? nocna(t, true) : karta("Lekarz", null, "<p>Do 18:00 Twoja przychodnia. Potem szpital.</p>", "lekarz")) +
    '<div class="nag"><h2>' + IK.apteka + (JA ? "Najbliższe apteki" : "Apteki") + "</h2>" + gpsPas() + "</div>" + (otw.length ? lista(otw, t) : "<p>" + (sw ? "W święto zacznij od tych aptek:" : "Teraz żadna apteka nie ma potwierdzonych godzin otwarcia.") + "</p>") +
    (moze.length ? (!otw.length ? "" : "<h2>Do potwierdzenia telefonem</h2>") + lista(moze, t) : "") + (oo.length ? "<h2>Apteki w okolicy</h2>" + lista(oo, t) : "");
  var kol = function (l) { return l.slice().sort(function (a, b) { var p = { tak: 0, moze: 1, nie: 2 }, x = stan(a, t), y = stan(b, t); return p[x.s] - p[y.s] || x.kol - y.kol; }); };
  var mm = {}; O.forEach(function (a) { (mm[a.m] = mm[a.m] || []).push(a); });
  $("apteki").innerHTML = '<div class="nag"><h2>' + IK.apteka + "Wszystkie apteki</h2>" + gpsPas() + "</div>" + (JA ? lista(D.apteki.slice().sort(blisko), t) : "<h2>Radomsko</h2>" + lista(kol(R), t) + Object.keys(mm).map(function (m) { return "<h2>" + e(m) + "</h2>" + lista(kol(mm[m]), t); }).join(""));
  $("lekarz").innerHTML = ALARM + '<p class="cicho">Dzwoń po karetkę przy utracie przytomności, duszności, bólu w klatce piersiowej, drgawkach, silnym krwawieniu, nagłym opadnięciu kącika ust albo niedowładzie.</p>' + nocna(t) + sor() +
    karta("Dentysta dyżurny (NFZ)", dyzur(t, 1140, 420), "<p>Nagły ból zęba: bezpłatnie, bez skierowania. W Radomsku nie ma dyżuru.</p><p><b>Piotrków Trybunalski</b>, Duodent, ul. Rwańska 5</p>" + '<div class="bil">' + dzwon("730188991") + dojazd("Rwańska 5, Piotrków Trybunalski") + "</div><p><b>Częstochowa</b>, Stomatologia Dziś i Jutro, ul. Botaniczna 28</p>" + '<div class="bil">' + dzwon("668003785") + dojazd("Botaniczna 28, Częstochowa") + "</div>", "zab") +
    karta("Nie wiesz, gdzie jechać?", { jest: true, tekst: "Całą dobę" }, "<p>Infolinia NFZ wskaże najbliższy punkt. Bezpłatnie, bez porad lekarskich.</p>" + '<div class="bil">' + dzwon("800190590") + "</div>", "sluch") +
    karta("Kryzys psychiczny", { jest: true, tekst: "Całą dobę" }, "<p>Bezpłatna rozmowa ze specjalistą. Zagrożenie życia: 112.</p>" + '<div class="bil">' + dzwon("800702222", "Dorośli") + dzwon("116111", "Dzieci i młodzież") + "</div>", "serce");
  $("wet").innerHTML = '<div class="nag"><h2>' + IK.lapa + 'Weterynarze</h2>' + gpsPas() + '</div><p class="uw">Godziny bywają różne. Najpierw zadzwoń.</p>' + '<ul class="lista">' + (JA ? D.wet.slice().sort(blisko) : D.wet).map(function (w) { return "<li><h3>" + e(w.n) + "</h3><p>ul. " + e(w.u) + ile(w) + "</p>" + (w.uw ? '<p class="cicho">' + e(w.uw) + "</p>" : "") + '<div class="bil">' + dzwon(w.t) + dojazd("ul. " + w.u + ", Radomsko") + "</div></li>"; }).join("") + "</ul>";
  $("stan").textContent = D.sprawdzono.split("-").reverse().join(".");
  document.querySelectorAll("details[data-id]").forEach(function (x) { if (ot[x.closest("section").id + x.dataset.id]) x.open = true; });
}
function pokaz() {
  var v = location.hash.replace(/^#(z-)?/, ""), z = ["teraz", "apteki", "lekarz", "wet", "pomoc"]; if (z.indexOf(v) < 0) v = "teraz";
  z.forEach(function (x) { $(x).hidden = x !== v; });
  document.querySelectorAll("nav button").forEach(function (b) { if (b.dataset.v === v) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
}
document.querySelector("nav").addEventListener("click", function (x) { var b = x.target.closest("button"); if (b) { location.hash = "z-" + b.dataset.v; scrollTo(0, 0); } });
addEventListener("hashchange", pokaz); pokaz(); rysuj();
fetch("dane.json").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { D = d; rysuj(); if (wybor()) gdzie(true); })
  .catch(function () { $("teraz").innerHTML = ALARM + '<p class="uw">Nie udało się wczytać listy. Sprawdź internet i otwórz aplikację ponownie. Lekarz w nocy i w święta: <a href="tel:+48513035565">513 035 565</a>.</p>'; });
setInterval(rysuj, 30000); document.addEventListener("visibilitychange", function () { if (!document.hidden) { rysuj(); if (JA) gdzie(true); } });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
