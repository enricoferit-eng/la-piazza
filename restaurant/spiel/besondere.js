'use strict';
// =====================================================================================================
//  BESONDERE GÄSTE und WOCHEN-PASS (User-Wunsch 16.11.2026: „Action, ein Grund zu grinden“)
//  Logik: js/sim_besondere.js. Hier nur die Werte – ohne Code änderbar.
// =====================================================================================================
// Besondere Gäste: kommen ab Level „ab“, höchstens einer pro Tag (chance = Wahrscheinlichkeit pro Tag).
// ziel = was man schaffen muss (kurz!). geld/sterne/bekannt = Belohnung, wenn es klappt. pleite = was passiert, wenn nicht.
const BESONDERE = [
  { id: 'kritiker', name: 'Restaurantkritiker', ab: 2, chance: 0.45, n: 1, figuren: ['brille'], bild: 'ui/pokal', angekuendigt: true,
    ziel: 'Alle 3 Gänge perfekt', ankuendigung: 'Heute kommt ein Restaurantkritiker! Er will 3 Gänge, alles muss perfekt sein.',
    geld: 300, sterne: 30, bekannt: 0.08, gut: 'Der Kritiker schreibt: „Bestes Essen der Stadt!“', schlecht: 'Der Kritiker war nicht begeistert.', pleiteBekannt: -0.04 },
  { id: 'promi', name: 'Fußballstar', ab: 3, chance: 0.4, n: 3, figuren: ['sonnenhut', 'business', 'business'], bild: 'ui/stern', angekuendigt: true,
    ziel: 'Nie länger als 1 Minute warten lassen', ankuendigung: 'Ein Fußballstar hat sich angekündigt! Er wartet nicht gern.',
    geld: 250, sterne: 25, viral: 0.25, gut: 'Der Star postet ein Foto: Morgen kommen viel mehr Gäste!', schlecht: 'Der Star musste warten und ist genervt.', maxWarten: 60 },
  { id: 'hochzeit', name: 'Hochzeitsfeier', ab: 4, chance: 0.35, n: 8, figuren: ['frau', 'mann', 'mama', 'papa', 'oma', 'opa', 'bart', 'brille'], bild: 'ui/herz', angekuendigt: true,
    ziel: 'Einen Tisch für 8 bereit haben', ankuendigung: 'Heute feiert eine Hochzeit bei dir: 8 Gäste! Schieb Tische zu einem 8er zusammen.',
    geld: 400, sterne: 40, trinkgeld: 2, gut: 'Die Hochzeit war wunderschön. Riesiges Trinkgeld!', schlecht: 'Kein Platz für die Hochzeit. Sie sind wieder gegangen.', platzMin: 4 },
  { id: 'testesser', name: 'Geheimer Testesser', ab: 5, chance: 0.35, n: 2, geheim: true, figuren: ['mann', 'frau', 'teen', 'tourist'], bild: 'ui/frage',
    ziel: '5 Sterne', gut: 'Das waren geheime Testesser! Sie waren begeistert.', schlecht: 'Das waren geheime Testesser … es hat ihnen nicht gefallen.',
    geld: 350, sterne: 35, bekannt: 0.06, pleiteBekannt: -0.03 },
];

// Wochen-Pass: 10 Stufen. punkte = Gesamtpunkte für die Stufe. Letzte Stufe: exklusives Hausgericht der Woche (gibt es nur hier).
const PASS_STUFEN = [
  { punkte: 100, geld: 100 }, { punkte: 200, sterne: 15 }, { punkte: 300, geld: 150 }, { punkte: 420, gutschein: 0.5 }, { punkte: 540, muetze: 1 },
  { punkte: 660, geld: 200 }, { punkte: 800, sterne: 25 }, { punkte: 950, geld: 250 }, { punkte: 1100, muetze: 1 }, { punkte: 1300, exklusiv: true, muetze: 2 },
];
// Hausgerichte von der echten Karte (Ristorante La Piazza): nur über den Pass, jede Woche ein anderes
const PASS_REZEPTE = [
  { id: 'pizza_lapiazza', name: 'Pizza La Piazza', preis: 10.9, exklusiv: true, bereich: 'piazza', gruppe: 'pizza', kat: 'haupt', station: 'pizzaofen', zeit: 20, teile: ['pizzaboden', 'tomatensosse', 'mozzarella', 'schinken', 'pilze', 'salami'], mittel: [], schwer: [] },
  { id: 'spaghetti_lapiazza', name: 'Spaghetti La Piazza', preis: 12.5, exklusiv: true, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'pfanne', zeit: 10, teile: ['spaghetti', 'sahne', 'schinken', 'pilze'], mittel: [], schwer: [] },
  { id: 'pizza_lumi', name: 'Pizza Lumi', preis: 14.9, exklusiv: true, bereich: 'piazza', gruppe: 'pizza', kat: 'haupt', station: 'pizzaofen', zeit: 20, teile: ['pizzaboden', 'tomatensosse', 'mozzarella', 'lachs', 'tomaten'], mittel: [], schwer: [] },
  { id: 'tagliatelle_chef', name: 'Tagliatelle dello Chef', preis: 10.9, exklusiv: true, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'pfanne', zeit: 10, teile: ['nudeln', 'kalb', 'pilze', 'sahne'], mittel: [], schwer: [] },
];
// Aufträge. wert(st, w) liefert den Fortschritt: st = Tages-Statistik, w = Wochen-Zähler. ziel = Zielzahl, p = Punkte.
const PASS_TAEGLICH = [
  { id: 'perfekt', text: n => n + ' Gerichte perfekt kochen', ziel: 4, p: 60, wert: st => st.perfekt || 0 },
  { id: 'gruppen', text: n => n + ' Gruppen bedienen', ziel: 8, p: 50, wert: st => st.gruppen || 0 },
  { id: 'getraenke', text: n => n + ' Getränke selbst machen', ziel: 6, p: 50, wert: st => st.getraenkeSelbst || 0 },
  { id: 'desserts', text: n => n + ' Desserts verkaufen', ziel: 4, p: 50, wert: st => st.desserts || 0 },
  { id: 'fuenf', text: n => n + ' Gruppen mit 5 Sternen', ziel: 4, p: 60, wert: st => (st.sterne || []).filter(s => s >= 5).length },
  { id: 'trinkgeld', text: n => n + ' € Trinkgeld sammeln', ziel: 15, p: 50, wert: st => Math.floor(st.trinkgeld || 0) },
  { id: 'vorspeisen', text: n => n + ' Vorspeisen verkaufen', ziel: 3, p: 50, wert: st => st.vorspeisen || 0 },
];
const PASS_WOECHENTLICH = [
  { id: 'w_besonders', text: n => n + ' besondere Gäste begeistern', ziel: 2, p: 150, wert: (st, w) => (w.besonders || 0) + (st.besondersGut || 0) },
  { id: 'w_gruppen', text: n => n + ' Gruppen bedienen', ziel: 40, p: 150, wert: (st, w) => (w.gruppen || 0) + (st.gruppen || 0) },
  { id: 'w_perfekt', text: n => n + ' Gerichte perfekt kochen', ziel: 25, p: 150, wert: (st, w) => (w.perfekt || 0) + (st.perfekt || 0) },
  { id: 'w_umsatz', text: n => n + ' € Umsatz machen', ziel: 1500, p: 150, wert: (st, w) => Math.floor((w.umsatz || 0) + (st.umsatz || 0)) },
  { id: 'w_brand', text: n => n + ' Tage ohne Anbrennen (mind. 5 gekocht)', ziel: 3, p: 120, wert: (st, w) => (w.ohneBrand || 0) },
];
const PASS_TAEGLICH_ANZAHL = 3;

// Sammelalbum: Seiten mit Stickern. Gerichte = perfekt selbst gekocht, Gäste = mit mind. 4 Sternen zufrieden gegangen, besondere Gäste = begeistert.
// Volle Seite = Belohnung.
const ALBUM_SEITEN = [
  { id: 'pizza', name: 'Pizza', filter: d => d.bereich === 'piazza' && d.gruppe === 'pizza' },
  { id: 'pasta', name: 'Pasta', filter: d => d.bereich === 'piazza' && d.gruppe === 'pasta' },
  { id: 'vorspeisen', name: 'Vorspeisen', filter: d => d.bereich === 'piazza' && d.kat === 'vorspeise' },
  { id: 'haupt', name: 'Fleisch & Fisch', filter: d => d.bereich === 'piazza' && d.gruppe === 'haupt' },
  { id: 'dessert', name: 'Desserts', filter: d => d.bereich === 'piazza' && d.kat === 'dessert' },
  { id: 'cafe', name: 'Café', filter: d => d.bereich === 'cafe' },
  { id: 'raclette', name: 'Raclette', filter: d => d.bereich === 'raclette' },
  { id: 'gaeste', name: 'Gäste', gaeste: true },
  { id: 'besondere', name: 'Besondere', besondere: true },
];
const ALBUM_BELOHNUNG = { geld: 300, muetze: 1 };
PASS_TAEGLICH.push({ id: 'sticker', text: n => n + ' neue Sticker sammeln', ziel: 2, p: 60, wert: st => st.sticker || 0 });
