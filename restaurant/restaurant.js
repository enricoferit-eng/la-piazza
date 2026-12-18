'use strict';
// =====================================================================================================
//  DIE EINSTELLUNGEN DES RESTAURANTS – La Piazza · Café Schwarzes Kloster · Raclette Bubbles Freiburg
//  Spielinhalte (Karte, Gäste, Löhne, Laden …) stehen in restaurant/spiel/. Die Karten in restaurant/bereiche/
//  (gebaut aus dem Grundriss mit: python3 tools/karten-bauen.py).
// =====================================================================================================
const RESTAURANT = {
  id: 'la_piazza',
  name: 'La Piazza',
  spielName: 'La Piazza',                // Arbeitstitel. Der endgültige Name ist noch offen (Konzept Abschnitt 16).
  kurzName: 'La Piazza',
  logo: 'assets/piazza/ui/logo.webp',
  icon: 'restaurant/icon.png',

  farben: {
    haupt: '#1F4A36',    // Dunkelgrün wie die Bänke und Tischdecken
    weich: '#2E6B4E',
    creme: '#FFF8EC',
    sand: '#F6E7CF',
    hell: '#FFD36B',     // Gold
    akzent: '#E0663A',   // Terrakotta
    rot: '#D8433B',
    schrift: '#2B2118',
  },
  leitsaetze: ['Willkommen im La Piazza!', 'Koch, Kellner oder Chef – du entscheidest.', 'Benvenuti!'],

  // Begleitfigur (Konzept Abschnitt 12). „Nonna Pia“ ist ein Platzhalter-Name.
  maskottchen: 'Nonna Pia',
  maskottchenBild: 'assets/piazza/fig/nonna.webp',
  geschichte: [
    'Ciao! Ich bin Nonna Pia. Schön, dass du da bist!',
    'Hier arbeitest du im La Piazza, im Café Schwarzes Kloster und im Garten dazwischen.',
    'Du kannst Koch sein, Kellner oder Chef. Ich zeige dir an deinem ersten Tag alles.',
  ],

  // Betriebe (Bereiche) mit Öffnungszeiten im Spiel (Konzept Abschnitt 3) und ab welcher Karrierestufe sie frei sind
  bereiche: [
    { id: 'cafe', name: 'Café Schwarzes Kloster', karten: ['cafe', 'nebenraum', 'durchgang_neben'], offen: [[9, 0, 18, 0]], frei: 3, kueche: 'cafe' },
    { id: 'piazza', name: 'La Piazza', karten: ['piazza'], offen: [[11, 30, 14, 30], [17, 30, 22, 30]], frei: 1, kueche: 'og' },
    { id: 'garten', name: 'Garten', saisonal: true, frei: 2,
      winter: { name: 'Raclette Bubbles Freiburg', karte: 'garten_winter', offen: [[17, 0, 23, 0]], kueche: 'raclette' },
      sommer: { name: 'La Piazza Sommergarten', karte: 'garten_sommer', offen: [[11, 30, 22, 30]], kueche: 'og' } },
  ],
  // Jahreszeiten: Winter Nov–Feb (Bubbles), Sommer Mai–Sep (Sommergarten), dazwischen ist der Garten zu.
  saisons: { winter: ['11-01', '02-29'], sommer: ['05-01', '09-30'] },

  server: '',        // leer = kein Konten-Server: Spielstand bleibt auf dem Gerät (Konzept Abschnitt 13)
  statistik: false,
};
// Karten aus restaurant/bereiche/ sammeln
const KARTEN = {};
function KARTE(id, daten) { KARTEN[id] = daten; }
const BEREICH_DATEN = KARTEN; function BEREICH(id, d) { KARTEN[id] = d; }   // für die Werkzeuge des Rohlings
