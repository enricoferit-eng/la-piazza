'use strict';
// UPGRADE-LADEN (Konzept Abschnitt 11). Nur Dinge, die im Spiel weiterhelfen. Keine Kosmetik, kein Echtgeld.
// preise: eine Zahl pro Stufe. sichtbar: wann der Laden das Upgrade zeigt (nur, wenn es auf der eigenen Stufe wirkt).
//   abDiff: 'mittel' | 'schwer'  ·  nurDiff  ·  nichtMini  ·  abAlter: 'profi'  ·  abStufe: Karrierestufe  ·  ersetzt: anderes Upgrade wird ersetzt
// wert = Wirkung je Stufe (wird in js/sim_karriere.js angewendet).
const LADEN = {
  koch: [
    { id: 'flinke_haende', name: 'Flinke Hände', bild: 'zutat/tomaten', wirkung: 'Schneiden, Kneten und Rühren je 15 % schneller', preise: [200, 400, 800], wert: 0.15 },
    { id: 'gutes_timing', name: 'Gutes Timing', bild: 'ui/wecker', wirkung: 'Grünes Feld beim Garen je 1 s länger, Anbrennen später', preise: [250, 500, 1000], wert: 1, sichtbar: { abDiff: 'mittel' } },
    { id: 'feine_nase', name: 'Feine Nase', bild: 'zutat/salbei', wirkung: 'Grünes Feld beim Würzen je 20 % breiter', preise: [200, 400, 800], wert: 0.2, sichtbar: { nurDiff: 'schwer' } },
    { id: 'schnelle_beine', name: 'Schnelle Beine', bild: 'ui/haus', wirkung: 'Laufen je 10 % schneller', preise: [150, 300, 600], wert: 0.1 },
    { id: 'beide_haende', name: 'Beide Hände voll', bild: 'obj/tablett', wirkung: '3 statt 2 Dinge gleichzeitig tragen', preise: [500] },
    { id: 'profi_messer', name: 'Profi-Kochmesser', bild: 'stat/schneidebrett', wirkung: 'Schneiden braucht 2 statt 3 Wischer', preise: [300], sichtbar: { abDiff: 'mittel' } },
    { id: 'damastmesser', name: 'Damastmesser', bild: 'stat/schneidebrett', wirkung: 'Schneiden braucht nur 1 Wischer (ersetzt das Profi-Messer)', preise: [900], ersetzt: 'profi_messer', sichtbar: { abDiff: 'mittel' } },
    { id: 'gemuesehobel', name: 'Gemüsehobel', bild: 'zutat/gurken', wirkung: 'Scheiben (Gurke, Kartoffel, Käse) mit einem Wisch', preise: [450], sichtbar: { abDiff: 'mittel' } },
    { id: 'thermometer', name: 'Küchenthermometer', bild: 'ui/wecker', wirkung: 'Ton im perfekten Moment beim Garen', preise: [350], sichtbar: { abDiff: 'mittel' } },
    { id: 'kuechenmaschine', name: 'Küchenmaschine', bild: 'stat/herd', wirkung: 'Teig kneten und Sahne schlagen laufen von allein', preise: [800], sichtbar: { nurDiff: 'schwer' } },
    { id: 'pizzaschaufel', name: 'Pizzaschaufel XL', bild: 'stat/pizzaofen', wirkung: '2 Pizzen auf einmal aus dem Ofen', preise: [400] },
    { id: 'zusatztopf', name: 'Eigener Zusatztopf', bild: 'stat/herd', wirkung: 'Ein Platz mehr am Herd', preise: [600] },
  ],
  kellner: [
    { id: 'grosses_tablett', name: 'Großes Tablett', bild: 'obj/tablett', wirkung: '+1 Teil auf dem Tablett', preise: [300] },
    { id: 'profi_tablett', name: 'Profi-Tablett', bild: 'obj/tablett', wirkung: '+2 Teile (ersetzt das große Tablett)', preise: [800], ersetzt: 'grosses_tablett' },
    { id: 'getraenketablett', name: 'Getränketablett mit Halterung', bild: 'ui/getraenk', wirkung: '+2 Gläser zusätzlich, nichts verschwappt', preise: [400] },
    { id: 'matte', name: 'Rutschfeste Matte', bild: 'obj/tablett', wirkung: 'Volles Tablett macht nicht mehr langsamer', preise: [250] },
    { id: 'charme', name: 'Charme', bild: 'ui/herz', wirkung: 'Trinkgeld-Chance je +5 %, bessere „Alles gut?“-Antworten', preise: [250, 500, 1000], wert: 0.05 },
    { id: 'ruhe', name: 'Ruhe ausstrahlen', bild: 'ui/smiley_gruen', wirkung: 'Geduld der Gäste sinkt je 10 % langsamer', preise: [300, 600, 1200], wert: 0.1 },
    { id: 'schnelle_beine', name: 'Schnelle Beine', bild: 'ui/haus', wirkung: 'Laufen je 10 % schneller', preise: [150, 300, 600], wert: 0.1 },
    { id: 'laufschuhe', name: 'Laufschuhe mit Dämpfung', bild: 'ui/haus', wirkung: '+15 % Tempo, zusätzlich zu Schnelle Beine', preise: [450], wert: 0.15 },
    { id: 'gedaechtnis', name: 'Gutes Gedächtnis', bild: 'ui/frage', wirkung: 'Lieblingsgericht von Stammgästen wird angezeigt', preise: [400], sichtbar: { nichtMini: true } },
    { id: 'kopfrechnen', name: 'Kopfrechnen', bild: 'ui/geldschein', wirkung: 'Handy schlägt das Wechselgeld vor', preise: [300], sichtbar: { nichtMini: true } },
    { id: 'kartenterminal', name: 'Kartenterminal', bild: 'ui/handy', wirkung: 'Kartenzahlung doppelt so schnell', preise: [350], sichtbar: { abAlter: 'profi' } },
    { id: 'schnellbestellung', name: 'Handy: Schnellbestellung', bild: 'ui/handy', wirkung: 'Häufige Gerichte mit einem Tipp', preise: [400] },
    { id: 'tischassistent', name: 'Handy: Tisch-Assistent', bild: 'ui/handy', wirkung: 'Schlägt bei Reservierung und Warteliste den passenden Tisch vor', preise: [500], sichtbar: { abAlter: 'profi' } },
    { id: 'vibration', name: 'Handy: Vibrationsalarm', bild: 'ui/glocke_ui', wirkung: 'Meldet fertiges Essen, auch wenn man weit weg ist', preise: [300] },
    { id: 'spray', name: 'Reinigungsspray', bild: 'ui/wischtuch', wirkung: 'Tisch mit einem Tipp sauber', preise: [200], sichtbar: { abDiff: 'mittel' } },
  ],
  // Chef (User-Wunsch 16.11.2026): ab = Level je Stufe. Kurze Texte (wirkung), eine Zeile pro Stufe in stufen.
  manager: [
    { id: 'schnelle_beine', name: 'Laufschuhe', mehrzahl: true, bild: 'ui/laufschuhe', wirkung: 'Schneller laufen', stufen: ['+10 % Tempo', '+20 % Tempo', '+30 % Tempo'], preise: [120, 300, 700], ab: [1, 4, 8], wert: 0.1 },
    { id: 'musik', name: 'Musikanlage', bild: 'ui/ton', wirkung: '+5 % Gäste', preise: [300], ab: [2] },
    { id: 'grosses_tablett', name: 'Großes Tablett', bild: 'obj/tablett', wirkung: 'Mehr tragen', stufen: ['+1 Teller auf dem Tablett', '+1 Teller und +1 Hand in der Küche'], preise: [250, 700], ab: [2, 6] },
    { id: 'werbetafel', name: 'Tafel am Eingang', bild: 'obj/tafel', wirkung: 'Jeden Tag etwas bekannter', preise: [250], ab: [3] },
    { id: 'thermometer', name: 'Küchenthermometer', bild: 'ui/wecker', wirkung: 'Mehr Zeit zum Rausnehmen', stufen: ['+3 s', '+6 s', '+9 s'], preise: [250, 500, 900], ab: [3, 6, 9] },
    { id: 'grosser_herd', name: 'Großer Herd', bild: 'stat/herd', wirkung: 'Herd und Pfanne schneller', stufen: ['20 % schneller', '+1 Platz am Herd'], preise: [900, 1600], ab: [3, 7] },
    { id: 'schulung', name: 'Schulung', bild: 'ui/pokal', wirkung: '+1 Stern für eine Person im Team', preise: [200, 400, 600], ab: [3], schulung: true, mehrfach: true },
    { id: 'profi_messer', name: 'Profi-Messer', bild: 'stat/schneidebrett', wirkung: 'Weniger schneiden', stufen: ['1 Schnitt weniger', '2 Schnitte weniger'], preise: [300, 800], ab: [4, 8] },
    { id: 'spuelmaschine', name: 'Spülmaschine', bild: 'stat/spuele', wirkung: 'Spült von selbst', preise: [800], ab: [4] },
    { id: 'kaffeemaschine', name: 'Profi-Kaffeemaschine', bild: 'ui/getraenk', wirkung: 'Kaffee doppelt so schnell', preise: [1000], ab: [5] },
    { id: 'treuekarte', name: 'Treuekarte', bild: 'ui/herz', wirkung: '+10 % Gäste', preise: [400], ab: [5] },
    { id: 'lieferant', name: 'Lieferantenvertrag', bild: 'ui/handschlag', wirkung: 'Ware 10 % billiger, 4 Wochen', preise: [500], ab: [5], mehrfach: true },
    { id: 'pizzaofen2', name: 'Zweiter Pizzaofen', bild: 'stat/pizzaofen', wirkung: 'Doppelt so viele Pizzen', preise: [1800], ab: [6] },
    { id: 'aufzug', name: 'Schneller Speiseaufzug', bild: 'stat/aufzug', wirkung: 'Teller sind schneller unten', preise: [600], ab: [6] },
    { id: 'kassensystem', name: 'Kassensystem', bild: 'ui/geldschein', wirkung: 'Schneller kassieren', preise: [600], ab: [7] },
    { id: 'online_reservierung', name: 'Online-Reservierung', bild: 'ui/kalender', wirkung: 'Mehr Reservierungen', preise: [800], ab: [7] },
    { id: 'kuehlraum', name: 'Kühlraum', bild: 'stat/kuehlschrank', wirkung: 'Ware 5 % billiger', preise: [900], ab: [8] },
    { id: 'tablet_kasse', name: 'Tablets fürs Team', bild: 'ui/tablet', wirkung: 'Kellner 10 % schneller', preise: [800], ab: [9] },
    { id: 'personalraum', name: 'Personalraum', bild: 'ui/haus', wirkung: 'Team bleibt länger gut drauf', preise: [700], ab: [9] },
    { id: 'lieferdienst', name: 'Lieferdienst', bild: 'ui/haus', wirkung: '+8 % Umsatz jeden Tag', preise: [1500], ab: [11] },
    { id: 'heizung', name: 'Sparsame Bubble-Heizung', bild: 'obj/bubble', wirkung: 'Im Winter 30 € weniger Strom pro Tag', preise: [600], ab: [12] },
    // Mehr Upgrades (User-Wunsch 17.11.2026). Alle wirken schon im Spiel (hatUp / upLevel).
    { id: 'spray', name: 'Reinigungsspray', bild: 'ui/wischtuch', wirkung: 'Tische und Flecken in einem Wisch sauber', preise: [150], ab: [2] },
    { id: 'zusatztopf', name: 'Zweiter Topf', bild: 'stat/herd', wirkung: '+1 Platz am Herd', preise: [280], ab: [2] },
    { id: 'matte', name: 'Rutschfeste Schuhe', bild: 'obj/tablett', wirkung: 'Volles Tablett macht nicht langsamer', preise: [200], ab: [3] },
    { id: 'ruhe', name: 'Gemütliche Stühle', bild: 'obj/stuhl_gruen', wirkung: 'Gäste werden langsamer ungeduldig', stufen: ['Geduld sinkt 10 % langsamer', '20 % langsamer', '30 % langsamer'], preise: [300, 650, 1200], ab: [4, 9, 14], wert: 0.1 },
    { id: 'getraenketablett', name: 'Getränkehalter', bild: 'ui/getraenk', wirkung: '+2 Gläser auf dem Tablett', preise: [380], ab: [4] },
    { id: 'charme', name: 'Freundlicher Service', bild: 'ui/herz', wirkung: 'Mehr Trinkgeld und zufriedenere Gäste', stufen: ['+5 % Trinkgeld', '+10 %', '+15 %'], preise: [250, 550, 1100], ab: [5, 10, 15], wert: 0.05 },
    { id: 'schnellbestellung', name: 'Schnell-Bestellen', bild: 'ui/handy', wirkung: 'Häufige Gerichte stehen oben im Handy', preise: [300], ab: [6] },
    { id: 'kartenterminal', name: 'Kartenterminal', bild: 'ui/geldschein', wirkung: 'Kartenzahlung doppelt so schnell', preise: [350], ab: [7] },
    { id: 'beide_haende', name: 'Küchenhilfe-Wagen', bild: 'obj/tablett', wirkung: '+1 Sache gleichzeitig in der Küche tragen', preise: [700], ab: [8] },
    { id: 'gedaechtnis', name: 'Stammgast-Buch', bild: 'ui/block', wirkung: 'Lieblingsgericht von Stammgästen wird angezeigt', preise: [400], ab: [9] },
    { id: 'laufschuhe', name: 'Profi-Laufschuhe', bild: 'ui/haus', wirkung: '+15 % schneller laufen', preise: [900], ab: [11] },
    { id: 'tischassistent', name: 'Tisch-Assistent', bild: 'ui/handy', wirkung: 'Das Handy schlägt den passenden Tisch vor', preise: [500], ab: [13] },
    { id: 'profi_tablett', name: 'Profi-Tablett', bild: 'obj/tablett', wirkung: '+2 Teller auf dem Tablett', preise: [1200], ab: [16] },
  ],
};
// Mini-Laden: 6 einfache Upgrades mit Bildern, je 100–300 € (Abschnitt 11)
const MINI_LADEN = [
  { id: 'grosses_tablett', name: 'Größeres Tablett', bild: 'obj/tablett', preise: [200], rolle: 'kellner' },
  { id: 'schnelle_beine', name: 'Schnelle Schuhe', bild: 'ui/haus', preise: [150], wert: 0.1 },
  { id: 'profi_messer', name: 'Scharfes Messer', bild: 'stat/schneidebrett', preise: [200], rolle: 'koch' },
  { id: 'thermometer', name: 'Thermometer', bild: 'ui/wecker', preise: [250], rolle: 'koch' },
  { id: 'kopfrechnen', name: 'Kopfrechnen-Helfer', bild: 'ui/geldschein', preise: [100], rolle: 'kellner' },
  { id: 'spray', name: 'Reinigungsspray', bild: 'ui/wischtuch', preise: [300], rolle: 'kellner' },
];
const ANGEBOT_DER_WOCHE_RABATT = 0.25;
// Junior: alle Upgrades, aber nur bis Stufe 2. Profi: alle Stufen.
const LADEN_MAX_STUFE = { mini: 1, junior: 2, profi: 3 };
