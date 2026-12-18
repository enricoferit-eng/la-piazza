'use strict';
// LÖHNE, TRINKGELD, BEFÖRDERUNG (Konzept Abschnitte 10 und 11). 1 Münze = 1 €.
const TAGESLOHN = { koch: [90, 110, 135, 165, 200], kellner: [75, 90, 110, 130, 160] };
const MINI_WOCHENLOHN = 300;                       // Mini: fest, sonntags als Truhe
const BONUS = { 5: 0.2, 4: 0.1, 3: 0, 0: -0.1 };   // nach Wochennote (Profi). Junior: nie Abzug. Mini: kein Bonus
const TRINKGELD_ANTEIL = { kellner: 0.7, koch: 0.3 };
const STUFEN = {
  koch: ['Küchenhilfe', 'Jungkoch', 'Koch', 'Chef de Partie', 'Küchenchef/in'],
  kellner: ['Aushilfe', 'Servicekraft', 'Kellner/in', 'Oberkellner/in', 'Restaurantleitung'],
  manager: ['Schichtleitung Café', 'Restaurantmanager', 'Manager mit Garten und Werbung', 'Betriebsleitung', 'Gastro-Unternehmer/in'],
};
// Beförderung: so viele weitere Wochen mit mindestens so vielen Sternen
const BEFOERDERUNG = [{ wochen: 2, sterne: 3 }, { wochen: 3, sterne: 3.5 }, { wochen: 4, sterne: 4 }, { wochen: 5, sterne: 4.5 }];
const MINI_BEFOERDERUNG_WOCHEN = 2;                // Mini: automatisch alle 2 Wochen
// Wochennote: Gästesterne 50 %, Fehler 25 %, Tempo 25 %
const WOCHENNOTE = { sterne: 0.5, fehler: 0.25, tempo: 0.25 };
// Lohnverhandlung alle 2 Wochen und nach jeder Beförderung
const VERHANDLUNG = { alleWochen: 2, basis: 0.5, proArgument: 0.15, pro3Upgrades: 0.05, abzug: { 5: 0, 10: 0.1, 20: 0.25 }, maxArgumente: 2,
  junior: { plus: 5, chance: 0.7 } };
// Manager: Firmenkonto zum Start
const FIRMENKONTO_START = { junior: 500, profi: 800 };   // Der Chef fängt klein und allein an
// Wenn der Manager Bewerbern weniger bietet: so viele sagen zu
const WENIGER_BIETEN = { 0: 1, 10: 0.5, 20: 0.2 };
const GEHALTSWUNSCH_ALLE_WOCHEN = 3;
