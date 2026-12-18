'use strict';
// WERBEKAMPAGNEN (Konzept Abschnitt 8). PiazzaGram ist erfunden, keine echten Konten, keine Verbindung ins Internet.
// wirkung = Faktor auf die Gäste (0.1 = +10 %). ziel = welche Gäste (leer = alle).
const WERBUNG = [
  { id: 'flyer', name: 'Flyer in der Innenstadt', kosten: 80, tage: 3, wirkung: 0.1, ab: 'junior' },
  { id: 'post', name: 'Post auf PiazzaGram', kosten: 0, tage: 1, wirkung: 0.05, ab: 'junior', braucht: 'social' },
  { id: 'anzeige', name: 'Anzeige auf PiazzaGram', kosten: 150, tage: 5, wirkung: 0.2, ziel: ['paerchen', 'touristen', 'bloggerin'], ab: 'profi', braucht: 'social' },
  { id: 'bloggerin', name: 'Food-Bloggerin einladen', kosten: 60, tage: 3, wirkung: 0.3, ab: 'profi', bloggerin: true, haken: 'bei 1–2 Sternen 3 Tage −10 %' },
  { id: 'kaffeeaktion', name: 'Kaffee-und-Kuchen-Aktion (−10 %)', kosten: 0, tage: 1, wirkung: 0.25, bereich: 'cafe', rabatt: 0.1, ab: 'junior' },
  { id: 'zeitung', name: 'Anzeige in der Zeitung', kosten: 400, tage: 7, wirkung: 0.15, ziel: ['familie', 'senioren'], ab: 'profi' },
  { id: 'bubblestart', name: 'Bubble-Saisonstart', kosten: 300, tage: 7, wirkung: 0.5, bereich: 'garten', saison: 'winter', einmalProSaison: true, ab: 'profi' },
];
// Laufende Kosten pro Spieltag (Abschnitt 9)
const KOSTEN = { miete: 0, strom: 25, stromWinterBubbles: 25 };   // keine Miete (User-Wunsch)
