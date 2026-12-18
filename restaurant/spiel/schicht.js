'use strict';
// =====================================================================================================
//  SCHICHT (User-Wunsch 28.11.2026): Eine Runde = ein Service in La Piazza, dann Feierabend.
//  WARTEZEIT-SPIEL (User-Wunsch 16.12.2026): eine feste Länge, ein bis zwei Schichten pro Wartezeit aufs Essen.
//  Jederzeit „Luigi macht den Rest“ (Pause), dafür weniger Einnahmen. Kein Rekord, keine Extra-Ziele, kein Druck.
//  Alle Stellschrauben für Tempo und Schwierigkeit stehen hier. Logik: js/sim_schicht.js
// =====================================================================================================
const SCHICHT = {
  dauer: { kurz: 120, normal: 360 },                       // echte Sekunden (gespielt wird nur noch „normal“)
  gruppenFaktor: 0.8,                                      // Gästegruppen = gruppen × (Dauer / 3 Minuten) × Faktor
  service: { mittag: [11 * 60 + 45, 14 * 60 + 15], abend: [18 * 60, 21 * 60] },   // Spieluhr (liegt in den Öffnungszeiten)
  abendAb: 16,                                             // echte Uhrzeit: ab 16 Uhr wird der Abendservice gespielt
  gruppen: { mini: 5, junior: 8, profi: 10 },              // Gästegruppen pro 3 Minuten (siehe gruppenFaktor). Einfach: Kinder kochen selbst, daher weniger
  ruhigBis: 0.3,                                           // im ersten Teil der Schicht kommen nur 1–2 Personen pro Gruppe
  keineGaesteLetzte: 25,                                   // in den letzten Sekunden kommen keine neuen Gäste mehr
  zaehltNichtLetzte: 40,                                   // wer so kurz vor Schluss kommt, zählt nicht gegen dich
  lesenSek: [3, 5], essenSek: [7, 11], ueberlegtSek: [2, 4],   // wie lange Gäste lesen, essen, überlegen (echte Sekunden)
  geduldSek: { mini: 45, junior: 32, profi: 25 },          // so lange warten Gäste, bis der Smiley rot ist
  geduldAbzug: [[1, 1], [0.6, 0.5]],                       // [Anteil der Geduld, Sternabzug]: rot = −1, gelb = −0,5 (niemand geht)
  ueberraschungAb: 2,                                      // ab der wievielten Schicht eine Überraschung kommt
  ueberraschungBei: [0.4, 0.6],                            // wann in der Schicht (Anteil)
  endspurt: 30,                                            // letzte Sekunden: Countdown leuchtet
  koch: { name: 'Luigi', fig: 'koch' },                    // der Computer-Koch in der Küche oben
  kochSek: { grund: 4, proZutat: 0.8, proGarzeit: 0.2 },   // so lange kocht Luigi ein Gericht (Pizza etwa 11 s)
  kochPlaetze: 4,                                          // so viele Gerichte kocht Luigi gleichzeitig
  // Einstieg: In den ersten Schichten einer Karriere höchstens maxGruppen Gruppen und mindestens geduldSek Geduld bis Rot.
  // Danach Schicht für Schicht zu den normalen Werten oben, ab Schicht normalAb gelten sie unverändert.
  einstieg: { schichten: 2, maxGruppen: 6, geduldSek: 60, normalAb: 5 },
};
// Überraschungen: besonders = besonderer Gast aus besondere.js (ab Level). stammgast = geduldig mit viel Trinkgeld.
const UEBERRASCHUNGEN = [
  { id: 'stammgast', gewicht: 3 },
  { id: 'promi', besonders: 'promi', gewicht: 2 },
  { id: 'testesser', besonders: 'testesser', gewicht: 2 },
];
const STAMMGAST = { name: 'Stammgast Signora Rossi', figuren: ['oma'], geduld: 2.5, trinkgeld: 3, gruss: 'Ciao! Wie immer, bitte!' };
// Satz am Ende je nach Sternen
const SCHICHT_SAETZE = {
  5: ['Perfekte Schicht! Nonna ist mächtig stolz.', 'Fünf Sterne! Ganz La Piazza klatscht.'],
  4: ['Super Schicht! Fast perfekt.', 'Die Gäste schwärmen noch auf dem Heimweg.'],
  3: ['Gute Schicht! Da geht noch was.', 'Alle satt, viele glücklich.'],
  2: ['Geschafft! Nächstes Mal klappt noch mehr.', 'Ganz schön was los heute!'],
  1: ['Puh, was für ein Trubel! Gut gemacht.', 'Jeder fängt mal an. Nonna glaubt an dich!'],
};
// Lieblingsgast der Schicht: lustige Kurzbewertung
const LIEBLINGS_SPRUECHE = ['Kam fürs Essen, blieb für den Service.', 'Hat sogar den Teller abgeleckt.', 'Will nächste Woche wiederkommen.', 'Hat Nonna einen Luftkuss zugeworfen.', 'Erzählt jetzt allen von dieser Pizza.', 'Hat dreimal ‚Mamma mia!‘ gerufen.', 'Hat ein Foto vom Essen gemacht.', 'War so satt, dass er kaum aufstehen konnte.'];

// =====================================================================================================
//  AUSBAU (User-Wunsch 16.12.2026): Fortschritt ohne Ende und ohne Druck.
//  Die Einnahmen jeder Schicht kommen in die Spardose. Davon baust du La Piazza aus: neue Gerichte und Verbesserungen.
//  Nichts verfällt, es gibt keine Serien und keine Tagesbelohnung. Logik: js/sim_schicht.js
// =====================================================================================================
const AUSBAU = {
  luigiAnteil: 0.3,          // „Luigi macht den Rest“: so viel der restlichen Einnahmen der sitzenden Gruppen kommt in die Spardose (höchstens 0,7)
  luigiSterne: 4,            // nicht mehr benutzt: Luigi-Gäste zählen neutral (Fehlerliste B-003)
  proPerson: 11,             // geschätzte Rechnung pro Person, wenn Luigi Gäste bedient, die noch nicht bestellt haben
  personenSchaetzung: 2.5,   // so viele Personen hat eine Gruppe, die noch gar nicht da ist
  auswahl: 2,                // so viele Ausbauten stehen gleichzeitig zur Wahl
  // Feste Reihenfolge. Rezept-IDs aus NEUE_REZEPTE, sonst Upgrade aus LADEN.manager (mehrfach genannt = nächste Stufe).
  reihe: ['panna_cotta', 'schnelle_beine', 'spaghetti_pesto', 'grosses_tablett', 'pizza_prosciutto', 'musik', 'insalata_mista', 'ruhe',
    'gnocchi_pomodoro', 'charme', 'matte', 'penne_arrabbiata', 'getraenketablett', 'coupe_denmark', 'schnelle_beine', 'pizza_4formaggi',
    'ruhe', 'omelette_funghi', 'charme', 'penne_funghi', 'aufzug', 'tortelloni_panna', 'grosses_tablett', 'pizza_vegetaria', 'kaffeemaschine',
    'tagliatelle_lachs', 'schnelle_beine', 'affogato', 'laufschuhe', 'lasagne_salmone', 'ruhe', 'parma_melone', 'charme', 'profi_tablett', 'pizzaofen2'],
  // Wenn alles ausgebaut ist, geht es endlos weiter: jede Stufe etwas mehr Trinkgeld (höchstens maxStufen wirken)
  endlos: { name: 'Noch gemütlicher', bild: 'ui/herz', wirkung: 'Etwas mehr Trinkgeld', preis: 800, preisPlus: 50, trinkgeld: 0.02, maxStufen: 25 },
};
