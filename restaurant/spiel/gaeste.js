'use strict';
// GÄSTETYPEN (Konzept Abschnitt 5 und 8). geduld/trinkgeld sind Faktoren (1 = normal).
// E = Preisempfindlichkeit für die Nachfrage-Formel des Managers. ab = ab welcher Altersgruppe (und ggf. Schwierigkeit) sie kommen.
// figuren = Bilder aus assets/piazza/fig/. bereiche = wo sie hin wollen.
const GAESTETYPEN = [
  { id: 'familie', name: 'Familie', sticker: 'ui/familie', gruppe: [3, 5], geduld: 1.3, trinkgeld: 1.0, E: 1.5, ab: 'mini', figuren: ['papa', 'mama', 'junge', 'maedchen', 'kind_kappe'], kinder: true,
    besonders: 'bestellt Kinderteller, Kind kann etwas verschütten', bereiche: ['piazza', 'cafe', 'garten', 'nebenraum'] },
  { id: 'paerchen', name: 'Pärchen', gruppe: [2, 2], geduld: 1.0, trinkgeld: 1.0, E: 1.0, ab: 'mini', figuren: ['mann', 'frau', 'bart', 'sonnenhut', 'brille', 'teen', 'regenjacke'],
    besonders: 'bleibt gern länger beim Dessert', bereiche: ['piazza', 'cafe', 'garten', 'nebenraum'] },
  { id: 'senioren', name: 'Senioren', gruppe: [2, 4], geduld: 1.6, trinkgeld: 1.25, E: 1.2, ab: 'mini', figuren: ['opa', 'oma'], langsam: true,
    besonders: 'laufen langsam, möchten einen Tisch nah am Eingang', bereiche: ['cafe', 'piazza', 'nebenraum'] },
  { id: 'stammgast', name: 'Stammgast', gruppe: [1, 2], geduld: 1.0, trinkgeld: 1.25, E: 0.7, ab: 'junior', figuren: ['bart', 'brille', 'oma'], lieblingsgericht: true,
    besonders: 'hat ein Lieblingsgericht, freut sich, wenn man es empfiehlt (+1 Stern)', bereiche: ['piazza', 'cafe'] },
  { id: 'geschaeftsleute', name: 'Geschäftsleute', gruppe: [2, 4], geduld: 0.7, trinkgeld: 1.25, E: 0.5, ab: 'junior', figuren: ['business', 'geschaeftsmann', 'frau'], mittags: true,
    besonders: 'Mittagspause, wollen schnell bezahlen', bereiche: ['piazza'] },
  { id: 'touristen', name: 'Touristen', gruppe: [2, 6], geduld: 1.0, trinkgeld: 0.9, E: 0.8, ab: 'junior', figuren: ['tourist', 'sonnenhut', 'regenjacke', 'teen'],
    besonders: 'fragen nach einer Empfehlung', bereiche: ['piazza', 'cafe', 'garten'] },
  { id: 'geburtstag', name: 'Kindergeburtstag', gruppe: [6, 8], geduld: 1.0, trinkgeld: 1.0, E: 1.5, ab: 'junior', figuren: ['junge', 'maedchen', 'kind_kappe', 'mama'], kinder: true, torte: true,
    besonders: 'nur Bubbles im Winter oder Sommergarten, Torte als Extra', bereiche: ['garten'] },
  { id: 'bloggerin', name: 'Food-Bloggerin', gruppe: [1, 2], geduld: 1.0, trinkgeld: 1.0, E: 1.0, ab: 'profi', figuren: ['bloggerin'], doppelt: true,
    besonders: 'Bewertung zählt doppelt und wirkt auf PiazzaGram', bereiche: ['piazza', 'cafe', 'garten'] },
  { id: 'allergiker', name: 'Allergiker', gruppe: [1, 2], geduld: 1.0, trinkgeld: 1.0, E: 1.0, ab: 'profi', nurSchwer: true, figuren: ['brille', 'teen', 'mama'], allergie: true,
    besonders: 'Sonderwunsch „ohne Nuss“ o. Ä., muss beachtet werden', bereiche: ['piazza', 'cafe'] },
];
// Im Winter wollen Gruppen ab 5 Personen in die Bubbles (Bubbles nur ab 5 Personen vergeben).
const BUBBLE_AB_PERSONEN = 5;
// Sonderwünsche (Mittel: selten, Schwer: oft). Ein vergessener Sonderwunsch kostet 1 Stern.
const SONDERWUENSCHE = [
  { id: 'ohne_zwiebeln', text: 'ohne Zwiebeln', zutat: 'zwiebeln' }, { id: 'extra_kaese', text: 'extra Käse', zutat: 'kaese' },
  { id: 'nicht_scharf', text: 'nicht scharf' }, { id: 'ohne_basilikum', text: 'ohne Basilikum', zutat: 'basilikum' }, { id: 'ohne_nuss', text: 'ohne Nuss', allergie: true },
];
// Sprechblasen zu den Preisen (Manager, Abschnitt 8)
const PREIS_SPRUECHE = { teuer: ['Ganz schön teuer hier!', 'Puh, die Preise …'], guenstig: ['Super Preis!', 'Hier ist es echt günstig.'] };
const GAST_NAMEN = ['Müller', 'Schmidt', 'Weber', 'Fischer', 'Wagner', 'Becker', 'Hoffmann', 'Keller', 'Huber', 'Wolf', 'Neumann', 'Braun', 'Zimmermann', 'Krüger', 'Hartmann', 'Lang', 'Rossi', 'Bianchi', 'Martin', 'Dubois'];
// GÄSTE RETTEN (User-Wunsch 28.11.2026): Ist bei einem Tisch etwas schiefgegangen, kann man etwas schenken. sterne = so viele Sterne kommen zurück.
const GESCHENKE = [
  { id: 'sorry', name: 'Entschuldigen', text: 'Sich freundlich entschuldigen', kosten: 0, sterne: 0.5, danke: 'Schon gut, danke!' },
  { id: 'espresso', name: 'Espresso aufs Haus', text: 'Ein Espresso gratis', kosten: 2, sterne: 1, danke: 'Oh, wie nett! Danke!' },
  { id: 'dessert', name: 'Dessert aufs Haus', text: 'Ein Tiramisu gratis', kosten: 5, sterne: 2, danke: 'Wow, vielen Dank!' },
];
// GAST-EMPFEHLUNG (User-Wunsch 28.11.2026): Manche Gäste fragen „Was empfiehlst du?“. passt = welches Gericht dazu passt.
const EMPFEHLUNG_CHANCE = 0.25;
const KAESE = ['mozzarella', 'parmesan', 'kaese', 'bergkaese', 'ziegenkaese'], FLEISCH = ['schinken', 'speck', 'salami', 'bolognese', 'kalb', 'schnitzel', 'wuerstchen'];   // fleisch: true am Gericht zählt auch als Fleisch (B-007)
const EMPFEHLUNGEN = [
  { text: 'Ich hätte Lust auf Pizza.', passt: d => d.gruppe === 'pizza' },
  { text: 'Ich mag Nudeln.', passt: d => d.gruppe === 'pasta' && d.id !== 'risotto' },   // B-023: Risotto ist Reis, keine Nudeln,
  { text: 'Etwas mit viel Käse, bitte.', passt: d => (d.teile || []).some(z => KAESE.includes(z)), keinAblenker: ['carbonara'] },   // Carbonara hat auch Käse: nie als „falsche“ Antwort zeigen
  { text: 'Ich esse kein Fleisch.', passt: d => !d.fleisch && !(d.teile || []).some(z => FLEISCH.includes(z)) },
  { text: 'Ich hätte gern Fisch.', passt: d => (d.teile || []).includes('lachs') },
  { text: 'Ich habe großen Hunger auf Fleisch.', passt: d => !!d.fleisch || (d.teile || []).some(z => FLEISCH.includes(z)) },
];
