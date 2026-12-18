'use strict';
// SCHWIERIGKEIT UND ALTERSGRUPPEN (Konzept Abschnitt 2). Grundwerte gelten für Profi.
const ALTERSGRUPPEN = {
  mini:   { name: 'Einfach', alter: '6–8', kurz: 'Nur kochen. Die Kellner machen den Rest.', karrieren: ['manager'], gaeste: 0.5, geduld: 2.0, tagMinuten: 16, scheitern: false, geld: 'bild', vorlesen: true },
  junior: { name: 'Mittel', alter: '9–12', kurz: 'Kochen und bedienen. Mit Laden und Team.', karrieren: ['manager'], gaeste: 0.75, geduld: 1.5, tagMinuten: 20, scheitern: true, geld: 'euro', vorlesen: false },
  profi:  { name: 'Schwer', alter: 'ab 13', kurz: 'Das ganze Restaurant: Team, Preise, Werbung, alles.', karrieren: ['manager'], gaeste: 1.0, geduld: 1.0, tagMinuten: 20, scheitern: true, geld: 'cent', vorlesen: false },
};
// Nur noch EINE Wahl (User-Wunsch 17.11.2026): Einfach / Mittel / Schwer. Die Spielart legt alles fest.
const START_SCHWIERIGKEIT = { mini: 'leicht', junior: 'mittel', profi: 'schwer' };
const SCHWIERIGKEIT = {
  leicht: { name: 'Einfach', gruppen: 12, geduld: 90, bons: 2, tablett: 2, anbrennen: 0, spuelen: 'kollege', teller: 99, vorbereitung: false,
            hilfen: 'voll', sonderwunsch: 0, fehlerKostet: false, getraenkeSelbst: false, abraeumen: 'kollege', spontan: 0.6, sitzplatz: false, warnUeberbucht: true },
  mittel: { name: 'Mittel', gruppen: 16, geduld: 75, bons: 3, tablett: 3, anbrennen: 8, spuelen: 'kollege', teller: 99, vorbereitung: false,
            hilfen: 'tisch', sonderwunsch: 0, fehlerKostet: true, getraenkeSelbst: true, abraeumen: 'kollege', spontan: 1.0, sitzplatz: false, warnUeberbucht: true },
  schwer: { name: 'Schwer', gruppen: 22, geduld: 50, bons: 5, tablett: 4, anbrennen: 5, spuelen: 'kollege', teller: 99, vorbereitung: true,
            hilfen: 'keine', sonderwunsch: 0.35, fehlerKostet: true, getraenkeSelbst: true, abraeumen: 'kollege', spontan: 1.4, sitzplatz: true, warnUeberbucht: false },
};
// Zeit: Ein Spieltag 9–23 Uhr. Eine Spielstunde ≈ 25 s (Mini kürzer, damit der Tag 5 Minuten dauert).
const TAG = { von: 9, bis: 23, lesenSek: [14, 24], essenSek: [40, 70], warmSek: 30, rotSek: 10, hallo: 0.2, begruessenSek: 10 };
// Nach drei 3-Sterne-Tagen in Folge: Vorschlag „schwerer probieren“ (roter Punkt am Konto).
const SCHWERER_NACH_TAGEN = 3;
