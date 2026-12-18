'use strict';
// PERSONAL FÜR DEN MANAGER (Konzept Abschnitt 8). Lohn pro Stunde (Profi) – Spiel-Werte, damit Löhne zu den Einnahmen passen (User-Wunsch).
const MINDESTLOHN = 6;   // Spiel-Wert (unterste Grenze beim Verhandeln)
const JOBS = {
  koch:     { name: 'Koch / Köchin', lohn: [9, 11], ort: 'Küche La Piazza, Raclette-Station', max: 3, figur: ['koch2', 'koch'] },
  kellner:  { name: 'Kellner/in', lohn: [7, 9], ort: 'ein Revier', max: 6, figur: ['kellnerin', 'kellner'] },
  barista:  { name: 'Barista', lohn: [7, 9], ort: 'Café-Theke', max: 2, figur: ['barista'] },
  spuele:   { name: 'Spülkraft', lohn: [6, 6], ort: 'Küche', max: 2, figur: ['koch2'] },
  social:   { name: 'Social-Media-Kraft', lohn: [8, 10], ort: 'Büro (unsichtbar)', max: 1, figur: ['teen'], abStufe: 2 },
  schichtleitung: { name: 'Schichtleitung (Manager/in)', lohn: [11, 13], ort: 'überall', max: 1, figur: ['chefin', 'bank'], abStufe: 3, text: 'lobt das Team, verteilt die Arbeit und passt auf, wenn du nicht da bist' },
};
const BEWERBER_NAMEN = ['Lena', 'Jonas', 'Mia', 'Luca', 'Sofia', 'Ben', 'Emma', 'Paul', 'Lina', 'Noah', 'Marie', 'Elias', 'Ida', 'Finn', 'Giulia', 'Matteo', 'Clara', 'Leon', 'Ayla', 'Milan'];
const BEWERBER_PRO_MORGEN = [3, 5];
const SCHICHTEN = { mittag: [9, 16], abend: [16, 23], beides: [9, 23] };
// Junior vereinfacht: 3 feste Bewerber, keine Motivation, keine Krankmeldungen, nur Koch und Kellner.
const JUNIOR_JOBS = ['koch', 'kellner'];
// Startteam des Managers (Stufe 1: Café)
const START_TEAM = [{ job: 'barista', name: 'Giulia', schicht: 'beides' }, { job: 'kellner', name: 'Lena', schicht: 'mittag' }];   // Stufe 1: das Café. Die Barista macht auch die Café-Küche.
