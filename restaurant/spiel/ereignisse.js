'use strict';
// ZUFALLSEREIGNISSE (Konzept Abschnitt 9). Gewicht = wie oft es gezogen wird (ohne Code änderbar).
// ab = Altersgruppe, nurRolle = nur für diese Karriere, teuer = über 100 € (höchstens eins pro Tag), harmlos = kommt auch bei Mini.
// bereich/saison = nur dort/dann. Was genau passiert, steht in js/sim_wirtschaft.js (Ereignis-id).
const EREIGNISSE = [
  { id: 'ofen_kaputt', titel: 'Pizzaofen kaputt', text: 'Eine Spielstunde lang gibt es keine Pizza.', auftrag: 'Techniker rufen (120 €) oder warten und Pasta empfehlen.', bild: 'stat/pizzaofen', bereich: 'piazza', ab: 'junior', gewicht: 2, teuer: true, wahl: ['Techniker rufen (120 €)', 'Warten'] },
  { id: 'krank', titel: 'Jemand ist krank', text: 'Eine Person aus dem Team fällt heute aus.', auftrag: 'Selbst einspringen oder umplanen.', bild: 'ui/ausruf', ab: 'profi', nurRolle: 'manager', gewicht: 2 },
  { id: 'lieferung', titel: 'Lieferung verspätet', text: 'Eine Zutat fehlt für 2 Spielstunden.', auftrag: 'Gericht ist so lange „aus“.', bild: 'ui/wecker', zeit: 'morgens', ab: 'junior', gewicht: 2 },
  { id: 'bus', titel: 'Eine Busgruppe kommt', text: '12 Gäste auf einmal!', auftrag: 'Tische zusammenlegen und schnell bedienen.', bild: 'fig/tourist', zeit: 'mittag', ab: 'junior', gewicht: 2 },
  { id: 'geburtstag', titel: 'Kindergeburtstag', text: 'Eine Gruppe von 8 Kindern mit Torte als Extra.', auftrag: 'Tisch reservieren, Kerze nicht vergessen.', bild: 'essen/torte_schwarzwald', zeit: 'nachmittag', ab: 'mini', harmlos: true, gewicht: 2 },
  { id: 'feier', titel: 'Private Feier im Nebenraum', text: 'Eine große Gruppe hat den Nebenraum für eine Feier gebucht.', auftrag: 'Führe die Gäste in den Nebenraum und bediene sie gut.', bild: 'ui/herz', zeit: 'nachmittag', ab: 'junior', bereich: 'cafe', gewicht: 2 },
  { id: 'regen', titel: 'Regenschauer', text: 'Der Garten leert sich.', auftrag: 'Gäste nach drinnen umsetzen.', bild: 'fig/regenjacke', saison: 'sommer', ab: 'junior', gewicht: 2 },
  { id: 'schnee', titel: 'Schneefall', text: 'Die Bubbles sind sehr gefragt: +30 % Reservierungen.', auftrag: 'Viele Gäste wollen in die Bubbles.', bild: 'obj/baum', saison: 'winter', ab: 'mini', harmlos: true, gewicht: 2 },
  { id: 'strom', titel: 'Stromausfall', text: '30 Sekunden sind alle Geräte aus.', auftrag: 'Kerzen anzünden, Gäste beruhigen (antippen).', bild: 'ui/ausruf', ab: 'profi', gewicht: 1 },
  { id: 'kontrolle', titel: 'Kontrolle vom Amt', text: 'Heute wird die Sauberkeit geprüft.', auftrag: 'Dein Team putzt. Sauber gibt einen Bonus-Stern.', bild: 'ui/block', zeit: 'mitte', ab: 'profi', gewicht: 1, teuer: true },
  { id: 'bloggerin', titel: 'Die Food-Bloggerin kommt', text: 'Ihre Bewertung zählt doppelt.', auftrag: 'Besonders gut bedienen.', bild: 'fig/bloggerin', ab: 'profi', gewicht: 1 },
  { id: 'angebot', titel: 'Gutes Angebot vom Lieferanten', text: 'Eine Zutat ist heute 20 % günstiger.', auftrag: 'Jetzt kaufen oder nicht.', bild: 'ui/handschlag', zeit: 'morgens', ab: 'profi', nurRolle: 'manager', gewicht: 1, wahl: ['Kaufen (−20 %)', 'Nein danke'] },
  { id: 'vergessen', titel: 'Ein Gast hat etwas vergessen', text: 'Ein Schal liegt am Tisch.', auftrag: 'Ins Fundbuch legen. Kommt er zurück: +1 Stern.', bild: 'ui/frage', zeit: 'abend', ab: 'mini', harmlos: true, gewicht: 2 },
  { id: 'verschuettet', titel: 'Etwas verschüttet', text: 'Ein Fleck auf dem Boden.', auftrag: 'Dein Team wischt ihn gleich weg.', bild: 'ui/wischtuch', ab: 'mini', harmlos: true, gewicht: 3 },
  { id: 'bild', titel: 'Ein Kind verschenkt ein Bild', text: 'Ein Kind hat dir ein Bild gemalt.', auftrag: 'Einfach freuen.', bild: 'ui/herz', ab: 'mini', harmlos: true, nurMini: true, gewicht: 2 },
];
const EREIGNISSE_PRO_TAG = [0, 2];
