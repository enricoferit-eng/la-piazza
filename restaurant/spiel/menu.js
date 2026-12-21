'use strict';
// =====================================================================================================
//  SPEISE- UND GETRÄNKEKARTE  (Konzept Abschnitt 4).  La Piazza: Namen und Preise von der echten Karte
//  (Ristorante La Piazza, Rathausgasse 50, Freiburg – speisekarte.de, Stand 17.01.2026). Café und Raclette: keine echte Karte gefunden, Spielpreise.
//  teile   = Bestandteile in der richtigen Reihenfolge (das legt Mini hin)
//  station = wo gegart wird, zeit = Gar-Sekunden (0 = nicht garen)
//  mittel / schwer = zusätzliche Schritte. g: wisch (schneiden, reiben, pressen) · kreis (rühren) · tipp (kneten, klopfen)
//                    balken (würzen, abschmecken, dosieren) · halten (schäumen, schlagen) · moment (wenden, unterheben)
//                    nach: true = Schritt kommt nach dem Garen
//  gruppe  = für die Koch-Stationen (Abschnitt 6), kat = Reiter im Kellner-Handy
// =====================================================================================================
const SCHRITT = (g, text, nach) => ({ g, text, nach: !!nach });
const SPEISEN = [
  // ---------- La Piazza (Küche im OG) ----------
  { id: 'bruschetta', name: 'Bruschetta', preis: 7.0, bereich: 'piazza', gruppe: 'vorspeise', kat: 'vorspeise', station: 'ofen', zeit: 8, teile: ['brot', 'tomaten', 'basilikum'],
    mittel: [SCHRITT('wisch', 'Tomaten würfeln')], schwer: [SCHRITT('wisch', 'Knoblauch reiben'), SCHRITT('balken', 'Mit Öl abschmecken', 1)] },
  { id: 'caprese', name: 'Caprese', preis: 10.9, bereich: 'piazza', gruppe: 'vorspeise', kat: 'vorspeise', station: null, zeit: 0, teile: ['tomaten', 'mozzarella', 'basilikum', 'oel'],
    mittel: [SCHRITT('wisch', 'Tomaten und Mozzarella in Scheiben schneiden')], schwer: [SCHRITT('tipp', 'Abwechselnd auffächern wie auf dem Bild')] },
  { id: 'minestrone', name: 'Minestrone (Gemüsesuppe)', preis: 6.8, bereich: 'piazza', gruppe: 'vorspeise', kat: 'vorspeise', station: 'herd', zeit: 15, teile: ['bruehe', 'gemuese', 'nudeln'],
    mittel: [SCHRITT('wisch', 'Gemüse schneiden')], schwer: [SCHRITT('balken', 'Abschmecken', 1)] },
  { id: 'pizza_margherita', name: 'Pizza Margherita', preis: 7.0, bereich: 'piazza', gruppe: 'pizza', kat: 'haupt', station: 'pizzaofen', zeit: 20, kinder: true, teile: ['pizzaboden', 'tomatensosse', 'mozzarella', 'basilikum'],
    mittel: [SCHRITT('wisch', 'Pizza in Stücke schneiden', 1)], schwer: [SCHRITT('tipp', 'Teig kneten und ausrollen'), SCHRITT('balken', 'Soße würzen')] },
  { id: 'pizza_salami', name: 'Pizza Salami', preis: 9.9, bereich: 'piazza', gruppe: 'pizza', kat: 'haupt', station: 'pizzaofen', zeit: 20, teile: ['pizzaboden', 'tomatensosse', 'mozzarella', 'salami'], variante: 'pizza_margherita',
    mittel: [SCHRITT('wisch', 'Salami schneiden'), SCHRITT('wisch', 'Pizza in Stücke schneiden', 1)], schwer: [SCHRITT('tipp', 'Teig kneten und ausrollen'), SCHRITT('balken', 'Soße würzen')] },
  { id: 'pizza_funghi', name: 'Pizza Funghi', preis: 9.9, bereich: 'piazza', gruppe: 'pizza', kat: 'haupt', station: 'pizzaofen', zeit: 20, teile: ['pizzaboden', 'tomatensosse', 'mozzarella', 'pilze'], variante: 'pizza_margherita',
    mittel: [SCHRITT('wisch', 'Pilze schneiden'), SCHRITT('wisch', 'Pizza in Stücke schneiden', 1)], schwer: [SCHRITT('tipp', 'Teig kneten und ausrollen'), SCHRITT('balken', 'Soße würzen')] },
  { id: 'bolognese', name: 'Spaghetti Bolognese', preis: 9.9, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'herd', zeit: 15, kinder: true, teile: ['spaghetti', 'bolognese', 'parmesan'],
    mittel: [SCHRITT('wisch', 'Parmesan reiben', 1)], schwer: [SCHRITT('kreis', 'Soße ansetzen: Hack anbraten, Tomaten, köcheln')] },
  { id: 'carbonara', name: 'Spaghetti Carbonara', preis: 9.9, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'pfanne', zeit: 8, teile: ['spaghetti', 'speck', 'eicreme'],
    mittel: [SCHRITT('wisch', 'Speck schneiden')], schwer: [SCHRITT('kreis', 'Creme rühren'), SCHRITT('moment', 'Im richtigen Moment unterheben', 1)] },
  { id: 'lasagne', name: 'Lasagne Bolognese', preis: 10.9, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'ofen', zeit: 25, fleisch: true, teile: ['lasagne', 'kaese'],
    mittel: [SCHRITT('wisch', 'Käse reiben')], schwer: [SCHRITT('tipp', 'Selbst schichten: Platte, Soße, Béchamel, dreimal')] },
  { id: 'risotto', name: 'Riso ai Funghi', preis: 9.8, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'herd', zeit: 15, teile: ['reis', 'pilze', 'bruehe', 'parmesan'],
    mittel: [SCHRITT('wisch', 'Pilze schneiden'), SCHRITT('kreis', 'Rühren')], schwer: [SCHRITT('kreis', 'Brühe in 3 Runden zugießen und rühren')] },
  { id: 'saltimbocca', name: 'Saltimbocca alla Romana', preis: 24.5, bereich: 'piazza', gruppe: 'haupt', kat: 'haupt', station: 'pfanne', zeit: 12, teile: ['kalb', 'schinken', 'salbei', 'kartoffeln'],
    mittel: [SCHRITT('tipp', 'Schnitzel klopfen')], schwer: [SCHRITT('kreis', 'Bratensoße ansetzen', 1)] },
  { id: 'lachs', name: 'Salmone alla Griglia', preis: 22.5, bereich: 'piazza', gruppe: 'haupt', kat: 'haupt', station: 'pfanne', zeit: 12, teile: ['lachs', 'gemuese', 'kartoffeln'],
    mittel: [SCHRITT('wisch', 'Gemüse schneiden')], schwer: [SCHRITT('moment', 'Im richtigen Moment wenden, Haut kross')] },
  { id: 'kinderschnitzel', name: 'Scaloppa Milanese mit Pommes', preis: 21.5, bereich: 'piazza', gruppe: 'haupt', kat: 'haupt', station: 'fritteuse', zeit: 10, teile: ['schnitzel', 'pommes', 'ketchup'],
    mittel: [], schwer: [SCHRITT('tipp', 'Panieren: Mehl, Ei, Brösel')] },
  { id: 'tiramisu', name: 'Tiramisu', preis: 5.9, bereich: 'piazza', gruppe: 'dessert', kat: 'dessert', station: null, zeit: 0, teile: ['tiramisu', 'kakao'],
    mittel: [SCHRITT('wisch', 'Kakao sieben')], schwer: [SCHRITT('tipp', 'Selbst schichten: Biskuit tunken, Creme, Biskuit, Creme')] },
  { id: 'eisbecher', name: 'Gemischtes Eis', preis: 5.7, bereich: 'piazza', gruppe: 'dessert', kat: 'dessert', station: null, zeit: 0, teile: ['eis', 'sahne', 'eiswaffel'], kinder: true,
    mittel: [SCHRITT('kreis', 'Kugeln formen')], schwer: [SCHRITT('halten', 'Sahne schlagen'), SCHRITT('tipp', 'Nach Bild dekorieren')] },
  // ---------- Café Sonnenschein ----------
  { id: 'torte_schwarzwald', name: 'Schwarzwälder Kirschtorte', preis: 4.9, bereich: 'cafe', gruppe: 'cafe', kat: 'dessert', station: 'vitrine', zeit: 0, teile: ['kuchenstueck', 'gabel'], kuchen: 'schwarzwald', abschneiden: true, mittel: [], schwer: [] },
  { id: 'kaesekuchen', name: 'Käsekuchen', preis: 4.2, bereich: 'cafe', gruppe: 'cafe', kat: 'dessert', station: 'vitrine', zeit: 0, teile: ['kuchenstueck', 'gabel'], kuchen: 'kaese', abschneiden: true, variante: 'torte_schwarzwald', mittel: [], schwer: [] },
  { id: 'linzer', name: 'Linzer Torte', preis: 4.5, bereich: 'cafe', gruppe: 'cafe', kat: 'dessert', station: 'vitrine', zeit: 0, teile: ['kuchenstueck', 'gabel'], kuchen: 'linzer', abschneiden: true, variante: 'torte_schwarzwald', mittel: [], schwer: [] },
  { id: 'strudel', name: 'Apfelstrudel', preis: 4.9, bereich: 'cafe', gruppe: 'cafe', kat: 'dessert', station: 'ofen', zeit: 10, teile: ['strudel', 'vanillesosse'],
    mittel: [SCHRITT('wisch', 'Stück schneiden')], schwer: [SCHRITT('kreis', 'Vanillesoße rühren, ohne dass sie anbrennt', 1)] },
  { id: 'waffel', name: 'Waffel', preis: 4.5, bereich: 'cafe', gruppe: 'cafe', kat: 'dessert', station: 'waffeleisen', zeit: 8, teile: ['waffelteig', 'puderzucker'], kinder: true,
    mittel: [], schwer: [SCHRITT('kreis', 'Teig anrühren')] },
  { id: 'fruehstueck', name: 'Frühstücksteller', preis: 11.9, bereich: 'cafe', gruppe: 'cafe', kat: 'haupt', station: 'herd', zeit: 12, teile: ['broetchen', 'butter', 'kaese', 'schinken', 'marmelade', 'ei'],
    mittel: [SCHRITT('wisch', 'Brötchen aufschneiden')], schwer: [SCHRITT('wisch', 'Obst schneiden')] },
  { id: 'pfannkuchen', name: 'Pfannkuchen mit Apfelmus', preis: 7.5, bereich: 'cafe', gruppe: 'cafe', kat: 'haupt', station: 'pfanne', zeit: 8, teile: ['pfannkuchen', 'apfelmus'], kinder: true,
    mittel: [], schwer: [SCHRITT('kreis', 'Teig anrühren'), SCHRITT('moment', 'Im richtigen Moment wenden')] },
  { id: 'muesli', name: 'Müsli mit Joghurt', preis: 6.9, bereich: 'cafe', gruppe: 'cafe', kat: 'haupt', station: null, zeit: 0, teile: ['schuessel', 'muesli', 'joghurt', 'obst'],
    mittel: [SCHRITT('wisch', 'Obst schneiden')], schwer: [SCHRITT('balken', 'Honig dosieren', 1)] },
  { id: 'brezel', name: 'Brezel', preis: 2.2, bereich: 'cafe', gruppe: 'cafe', kat: 'vorspeise', station: null, zeit: 0, teile: ['brezel', 'butter'], kinder: true, mittel: [SCHRITT('wisch', 'Aufschneiden')], schwer: [] },
  { id: 'broetchen', name: 'Belegtes Brötchen', preis: 4.5, bereich: 'cafe', gruppe: 'cafe', kat: 'vorspeise', station: null, zeit: 0, teile: ['broetchen', 'butter', 'kaese'], variante: 'brezel',
    mittel: [SCHRITT('wisch', 'Aufschneiden und belegen')], schwer: [SCHRITT('wisch', 'Tomate und Gurke schneiden')] },
  { id: 'flammkuchen', name: 'Flammkuchen', preis: 11.5, bereich: 'cafe', gruppe: 'cafe', kat: 'haupt', station: 'ofen', zeit: 15, teile: ['flammteig', 'schmand', 'speck', 'zwiebeln'],
    mittel: [SCHRITT('wisch', 'Zwiebeln schneiden')], schwer: [SCHRITT('tipp', 'Teig hauchdünn ausrollen')] },
  // ---------- Raclette-Bubbles im Garten (nur Winter). proPerson: Preis gilt pro Person, eine Platte pro Bubble ----------
  { id: 'raclette_klassik', name: 'Raclette Klassik', preis: 32, proPerson: true, bereich: 'raclette', gruppe: 'raclette', kat: 'haupt', station: 'herd', zeit: 10, saison: 'winter', teile: ['kaeseplatte', 'kartoffelkorb', 'gurken', 'perlzwiebeln', 'brot'],
    mittel: [SCHRITT('wisch', 'Käse in Scheiben schneiden')], schwer: [SCHRITT('balken', 'Menge passend zur Gruppe portionieren')] },
  { id: 'raclette_schwarzwald', name: 'Raclette Schwarzwald', preis: 38, proPerson: true, bereich: 'raclette', gruppe: 'raclette', kat: 'haupt', station: 'herd', zeit: 10, saison: 'winter', teile: ['kaeseplatte', 'kartoffelkorb', 'schinken', 'speck', 'bergkaese', 'pilze'],
    mittel: [SCHRITT('wisch', 'Pilze schneiden'), SCHRITT('tipp', 'Schinken aufrollen')], schwer: [SCHRITT('tipp', 'Fleischplatte nach Bild anrichten')] },
  { id: 'raclette_veggie', name: 'Raclette Veggie', preis: 34, proPerson: true, bereich: 'raclette', gruppe: 'raclette', kat: 'haupt', station: 'herd', zeit: 10, saison: 'winter', teile: ['kaeseplatte', 'kartoffelkorb', 'gemueseplatte', 'ziegenkaese'],
    mittel: [SCHRITT('wisch', 'Gemüse schneiden')], schwer: [SCHRITT('tipp', 'Getrennt halten: eigene Platte')] },
  { id: 'kinder_raclette', name: 'Kinder-Raclette', preis: 16, bereich: 'raclette', gruppe: 'raclette', kat: 'haupt', station: 'herd', zeit: 10, saison: 'winter', teile: ['kaese', 'kartoffeln', 'wuerstchen', 'mais'], kinder: true,
    mittel: [SCHRITT('wisch', 'Würstchen schneiden')], schwer: [SCHRITT('tipp', 'Lieblingszutat des Kindes merken')] },
  { id: 'nachschlag', name: 'Nachschlag', preis: 6, bereich: 'raclette', gruppe: 'raclette', kat: 'haupt', station: null, zeit: 0, saison: 'winter', teile: ['kaeseplatte'], nachschlag: true, bild: 'raclette_klassik',
    mittel: [SCHRITT('wisch', 'Schneiden')], schwer: [] },
  { id: 'kuerbissuppe', name: 'Kürbissuppe', preis: 6.9, bereich: 'raclette', gruppe: 'raclette', kat: 'vorspeise', station: 'herd', zeit: 8, saison: 'winter', teile: ['kuerbis', 'kerne', 'brot'],
    mittel: [], schwer: [SCHRITT('tipp', 'Kürbiskerne rösten'), SCHRITT('balken', 'Abschmecken', 1)] },
  { id: 'dessert_pfaennchen', name: 'Dessert-Pfännchen', preis: 7.5, bereich: 'raclette', gruppe: 'raclette', kat: 'dessert', station: null, zeit: 0, saison: 'winter', teile: ['banane', 'schokolade', 'marshmallows'], kinder: true,
    mittel: [SCHRITT('wisch', 'Banane schneiden')], schwer: [SCHRITT('balken', 'Eine Platte für die ganze Bubble portionieren')] },
];

// Getränke macht der Kellner (oder die Barista) an der Theke, ohne Koch.
const GETRAENKE = [
  { id: 'wasser', name: 'Tafelwasser', preis: 3.1, teile: ['glas', 'flasche'], zeit: 0, mittel: [], schwer: [] },
  { id: 'apfelschorle', name: 'Apfelschorle', preis: 3.9, teile: ['glas', 'saft', 'sprudel'], zeit: 0, kinder: true, mittel: [SCHRITT('balken', 'Halb-halb mischen')], schwer: [] },
  { id: 'cola', name: 'Cola', preis: 3.9, teile: ['glas', 'flasche'], zeit: 0, mittel: [SCHRITT('tipp', 'Eiswürfel dazu')], schwer: [SCHRITT('wisch', 'Zitronenscheibe schneiden')] },
  { id: 'limo', name: 'Zitronenlimonade', preis: 3.9, teile: ['glas', 'flasche'], zeit: 0, kinder: true, variante: 'cola', mittel: [SCHRITT('tipp', 'Eiswürfel dazu')], schwer: [SCHRITT('wisch', 'Zitronenscheibe schneiden')] },
  { id: 'eistee', name: 'Eistee', preis: 3.9, teile: ['glas', 'flasche'], zeit: 0, variante: 'cola', mittel: [SCHRITT('tipp', 'Eiswürfel dazu')], schwer: [SCHRITT('wisch', 'Zitronenscheibe schneiden')] },
  { id: 'orangensaft', name: 'Orangensaft', preis: 3.9, teile: ['glas', 'saft'], zeit: 0, kinder: true, mittel: [SCHRITT('balken', 'Bis zum Strich einschenken')], schwer: [SCHRITT('tipp', 'Eiswürfel dazu')] },
  { id: 'kaffee', name: 'Tasse Kaffee', preis: 3.3, teile: ['tasse'], zeit: 5, mittel: [], schwer: [SCHRITT('kreis', 'Bohnen mahlen'), SCHRITT('tipp', 'Siebträger andrücken')] },
  { id: 'espresso', name: 'Espresso', preis: 2.7, teile: ['tasse'], zeit: 5, variante: 'kaffee', mittel: [], schwer: [SCHRITT('kreis', 'Bohnen mahlen'), SCHRITT('tipp', 'Siebträger andrücken')] },
  { id: 'cappuccino', name: 'Cappuccino', preis: 3.7, teile: ['tasse', 'milchschaum'], zeit: 5, mittel: [SCHRITT('halten', 'Milch schäumen')], schwer: [SCHRITT('balken', 'Milchschaum-Herz gießen')] },
  { id: 'latte', name: 'Latte Macchiato', preis: 4.3, teile: ['glas', 'milch', 'tasse'], zeit: 5, mittel: [SCHRITT('halten', 'Milch schäumen')], schwer: [SCHRITT('balken', 'Drei Schichten sauber trennen')] },
  { id: 'kakao', name: 'Heiße Schokolade', preis: 3.9, teile: ['tasse', 'kakao', 'milch'], zeit: 0, kinder: true, mittel: [SCHRITT('halten', 'Milch schäumen')], schwer: [SCHRITT('halten', 'Sahne schlagen')] },
  { id: 'tee', name: 'Tee', preis: 3.0, teile: ['tasse', 'teebeutel'], zeit: 8, mittel: [], schwer: [SCHRITT('tipp', 'Sorte nach Wunsch')] },
  { id: 'kinderpunsch', name: 'Kinderpunsch', preis: 4.5, teile: ['tasse', 'punsch'], zeit: 0, kinder: true, saison: 'winter', mittel: [SCHRITT('halten', 'Im Topf erhitzen')], schwer: [SCHRITT('tipp', 'Zimtstange und Orangenscheibe')] },
];

// Namen der Zutaten (Bild: assets/piazza/zutat/<id>.webp)
const ZUTATEN = {
  brezel: 'Brezel', pizzaboden: 'Pizzaboden', tomatensosse: 'Tomatensoße', mozzarella: 'Mozzarella', salami: 'Salami', pilze: 'Pilze', basilikum: 'Basilikum', spaghetti: 'Spaghetti',
  bolognese: 'Bolognese', parmesan: 'Parmesan', speck: 'Speck', eicreme: 'Ei-Käse-Creme', lasagne: 'Lasagne', reis: 'Risottoreis', bruehe: 'Brühe', kalb: 'Kalbsschnitzel',
  schinken: 'Schinken', salbei: 'Salbei', kartoffeln: 'Kartoffeln', lachs: 'Lachs', gemuese: 'Gemüse', schnitzel: 'Schnitzel', pommes: 'Pommes', ketchup: 'Ketchup',
  tiramisu: 'Tiramisu', kakao: 'Kakao', eis: 'Eis', sahne: 'Sahne', eiswaffel: 'Waffel', brot: 'Brot', tomaten: 'Tomaten', oel: 'Olivenöl', nudeln: 'Nudeln',
  kuchenstueck: 'Kuchenstück', gabel: 'Gabel', strudel: 'Strudel', vanillesosse: 'Vanillesoße', waffelteig: 'Waffelteig', puderzucker: 'Puderzucker', broetchen: 'Brötchen',
  butter: 'Butter', marmelade: 'Marmelade', ei: 'Ei', pfannkuchen: 'Pfannkuchen', apfelmus: 'Apfelmus', schuessel: 'Schüssel', muesli: 'Müsli', joghurt: 'Joghurt', obst: 'Obst',
  flammteig: 'Flammkuchenteig', schmand: 'Schmand', zwiebeln: 'Zwiebeln', kaese: 'Käse', kaeseplatte: 'Käseplatte', kartoffelkorb: 'Kartoffelkorb', gurken: 'Gurken',
  perlzwiebeln: 'Perlzwiebeln', bergkaese: 'Bergkäse', gemueseplatte: 'Gemüseplatte', ziegenkaese: 'Ziegenkäse', wuerstchen: 'Würstchen', mais: 'Mais', kuerbis: 'Kürbissuppe',
  kerne: 'Kürbiskerne', banane: 'Banane', schokolade: 'Schokolade', marshmallows: 'Marshmallows', erdbeeren: 'Erdbeeren', salat: 'Salat', glas: 'Glas', flasche: 'Flasche',
  saft: 'Saft', sprudel: 'Sprudel', eiswuerfel: 'Eiswürfel', orange: 'Orange', tasse: 'Tasse', milchschaum: 'Milchschaum', milch: 'Milch', teebeutel: 'Teebeutel', punsch: 'Punsch', zitrone: 'Zitrone',
};

// Kuchenvitrine im Café: 3 Kuchen mit je 12 Stücken (Abschnitt 4)
const KUCHEN = { schwarzwald: 'Schwarzwälder Kirschtorte', kaese: 'Käsekuchen', linzer: 'Linzer Torte' };
const KUCHEN_STUECKE = 12, KUCHEN_HALTBAR_TAGE = 3, KUCHEN_BACKEN_ALLE = { leicht: 0, mittel: 3, schwer: 2 };

// Neue Rezepte aus dem Laden (Koch) bzw. neue Speisen (Manager), Abschnitt 11. Teurer als die Grundgerichte.
// Neue Rezepte im Laden (User-Wunsch 16.11.2026): nur Gerichte, die es auf der echten Karte von La Piazza gibt, mit echten Preisen.
// ab = ab welchem Level, kosten = Preis im Laden.
const NEUE_REZEPTE = [
  { id: 'penne_arrabbiata', name: 'Penne Arrabbiata', preis: 9.8, ab: 2, kosten: 200, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'herd', zeit: 12, teile: ['nudeln', 'tomatensosse', 'zwiebeln', 'oel'], mittel: [SCHRITT('wisch', 'Knoblauch schneiden')], schwer: [SCHRITT('balken', 'Scharf abschmecken', 1)] },
  { id: 'spaghetti_pesto', name: 'Spaghetti Pesto', preis: 9.5, ab: 2, kosten: 200, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'herd', zeit: 12, teile: ['spaghetti', 'basilikum', 'oel', 'parmesan'], mittel: [SCHRITT('kreis', 'Pesto mörsern')], schwer: [] },
  { id: 'pizza_prosciutto', name: 'Pizza Prosciutto', preis: 9.9, ab: 3, kosten: 250, bereich: 'piazza', gruppe: 'pizza', kat: 'haupt', station: 'pizzaofen', zeit: 20, teile: ['pizzaboden', 'tomatensosse', 'mozzarella', 'schinken'], mittel: [], schwer: [] },
  { id: 'panna_cotta', name: 'Panna Cotta', preis: 5.7, ab: 3, kosten: 150, bereich: 'piazza', gruppe: 'dessert', kat: 'dessert', station: null, zeit: 0, teile: ['sahne', 'erdbeeren'], kinder: true, mittel: [], schwer: [] },
  { id: 'gnocchi_pomodoro', name: 'Gnocchi al Pomodoro', preis: 8.9, ab: 4, kosten: 250, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'herd', zeit: 10, teile: ['kartoffeln', 'tomatensosse', 'basilikum'], kinder: true, mittel: [], schwer: [] },
  { id: 'insalata_mista', name: 'Insalata Mista', preis: 7.5, ab: 4, kosten: 150, bereich: 'piazza', gruppe: 'vorspeise', kat: 'vorspeise', station: null, zeit: 0, teile: ['salat', 'tomaten', 'gurken', 'oel'], mittel: [], schwer: [] },
  { id: 'pizza_4formaggi', name: 'Pizza Quattro Formaggi', preis: 10.8, ab: 5, kosten: 300, bereich: 'piazza', gruppe: 'pizza', kat: 'haupt', station: 'pizzaofen', zeit: 20, teile: ['pizzaboden', 'mozzarella', 'parmesan', 'bergkaese', 'ziegenkaese'], mittel: [], schwer: [] },
  { id: 'omelette_funghi', name: 'Omelette Funghi', preis: 9.9, ab: 5, kosten: 250, bereich: 'piazza', gruppe: 'haupt', kat: 'haupt', station: 'pfanne', zeit: 8, teile: ['ei', 'pilze', 'kaese'], mittel: [], schwer: [] },
  { id: 'penne_funghi', name: 'Penne Funghi', preis: 9.9, ab: 6, kosten: 250, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'pfanne', zeit: 10, teile: ['nudeln', 'pilze', 'sahne', 'parmesan'], mittel: [], schwer: [] },
  { id: 'coupe_denmark', name: 'Coupe Denmark', preis: 7.8, ab: 6, kosten: 200, bereich: 'piazza', gruppe: 'dessert', kat: 'dessert', station: null, zeit: 0, teile: ['eis', 'schokolade', 'sahne'], kinder: true, mittel: [], schwer: [] },
  { id: 'tortelloni_panna', name: 'Tortelloni alla Panna', preis: 10.5, ab: 7, kosten: 300, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'herd', zeit: 10, teile: ['nudeln', 'sahne', 'schinken', 'parmesan'], mittel: [], schwer: [] },
  { id: 'pizza_vegetaria', name: 'Pizza Vegetaria', preis: 12.5, ab: 7, kosten: 300, bereich: 'piazza', gruppe: 'pizza', kat: 'haupt', station: 'pizzaofen', zeit: 20, teile: ['pizzaboden', 'tomatensosse', 'mozzarella', 'gemuese', 'pilze'], mittel: [], schwer: [] },
  { id: 'tagliatelle_lachs', name: 'Tagliatelle Lachs', preis: 12.9, ab: 8, kosten: 350, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'pfanne', zeit: 10, teile: ['nudeln', 'lachs', 'sahne'], mittel: [], schwer: [] },
  { id: 'affogato', name: 'Affogato al Caffè', preis: 5.2, ab: 8, kosten: 150, bereich: 'piazza', gruppe: 'dessert', kat: 'dessert', station: null, zeit: 0, teile: ['eis', 'tasse'], mittel: [], schwer: [] },
  { id: 'lasagne_salmone', name: 'Lasagne al Salmone', preis: 13.5, ab: 9, kosten: 400, bereich: 'piazza', gruppe: 'pasta', kat: 'haupt', station: 'ofen', zeit: 25, teile: ['lasagne', 'lachs', 'sahne'], mittel: [], schwer: [] },
  { id: 'parma_melone', name: 'Parma e Melone', preis: 14.0, ab: 10, kosten: 400, bereich: 'piazza', gruppe: 'vorspeise', kat: 'vorspeise', station: null, zeit: 0, teile: ['schinken', 'obst'], mittel: [], schwer: [] },
];
const WARENANTEIL = 0.3;   // Ware kostet 30 % vom Preis jedes gekochten Gerichts (Abschnitt 9)
