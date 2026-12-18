'use strict';
// TAGESZIEL (1 pro Tag, mit Belohnung ZIEL_BELOHNUNG unten) und GESCHICHTSTAGE (Konzept Abschnitt 10).
// pruef = woran das Spiel am Abend erkennt, ob es geklappt hat (siehe js/sim_karriere.js).
const TAGESAUFGABEN = {
  koch: [
    { text: 'Nichts brennt an', pruef: 'angebrannt0', abDiff: 'mittel' }, { text: 'Jeder Bon in unter einer Minute', pruef: 'bonSchnell' },
    { text: 'Kein falsches Gericht', pruef: 'falsch0' }, { text: 'Mindestens 10 Gerichte', pruef: 'gerichte10' }, { text: 'Kein Teller wird lauwarm', pruef: 'lauwarm0' },
    { text: 'Nie ohne saubere Teller', pruef: 'tellerImmer', abDiff: 'mittel' }, { text: 'Kein Sonderwunsch vergessen', pruef: 'sonderwunsch0', abDiff: 'mittel' },
  ],
  kellner: [
    { text: 'Kein Gast geht verärgert', pruef: 'verloren0' }, { text: 'Kein Reservierungsfehler', pruef: 'reservierung0', abAlter: 'junior' },
    { text: 'Jeden Gast in 10 Sekunden begrüßen', pruef: 'begruesst' }, { text: 'Sterne-Schnitt mindestens 4', pruef: 'sterne4' },
    { text: 'Kein falscher Tisch', pruef: 'falsch0' }, { text: 'Alle Tische sauber zum Feierabend', pruef: 'sauber' }, { text: 'Kassendifferenz 0', pruef: 'kasse0', abAlter: 'profi' },
  ],
  manager: [
    { text: 'Gewinn am Tagesende', pruef: 'gewinn' }, { text: 'Keine Warnung wegen fehlendem Personal', pruef: 'personalOk' },
    { text: 'Sterne-Schnitt mindestens 4', pruef: 'sterne4' }, { text: 'Jeden Gast richtig bedienen', pruef: 'falsch0' },
  ],
};
// Besondere Tage je Karriere und Stufe. tag = welcher Arbeitstag auf dieser Stufe. mod = was sich an dem Tag ändert.
const GESCHICHTE = {
  koch: [
    [{ tag: 1, titel: 'Der erste Tag in der Küche La Piazza', text: 'Nonna Pia zeigt dir die Küche oben.' }, { tag: 4, titel: 'Waffel-Sonntag vorgezogen', text: 'Heute wollen alle Waffeln.', mod: { lieblings: 'waffel' } }, { tag: 7, titel: 'Der große Kuchentag', text: 'Die Vitrine muss voll bleiben.', mod: { lieblings: 'torte_schwarzwald' } }],
    [{ tag: 1, titel: 'Hoch in die Küche La Piazza', text: 'Neue Küche im Obergeschoss. Das Essen fährt mit dem Speiseaufzug runter.' }, { tag: 5, titel: 'Pasta-Party', text: 'Heute bestellen alle Pasta.', mod: { gruppe: 'pasta' } }, { tag: 9, titel: 'Tiramisu-Tag', text: 'Das Dessert des Tages.', mod: { lieblings: 'tiramisu' } }],
    [{ tag: 1, titel: 'Die Pizza-Prüfung', text: 'Heute zeigst du, was du am Pizzaofen kannst.', mod: { gruppe: 'pizza' } }, { tag: 6, titel: 'Volles Haus', text: 'Mehr Gäste als sonst.', mod: { gaeste: 1.2 } }, { tag: 11, titel: 'Der Chefkoch schaut zu', text: 'Heute zählt jedes Detail.' }],
    [{ tag: 1, titel: 'Die Raclette-Station', text: 'Große Platten für ganze Bubbles.' }, { tag: 7, titel: 'Großer Andrang in den Bubbles', text: 'Alle Bubbles reserviert.', mod: { bubbles: true } }, { tag: 13, titel: 'Neue Rezepte probieren', text: 'Heute dürfen Gäste neue Rezepte bestellen.' }],
    [{ tag: 1, titel: 'Deine eigene Tageskarte', text: 'Wähle morgens 3 Tagesgerichte.' }, { tag: 8, titel: 'Silvester in den Bubbles', text: 'Das größte Fest des Jahres.', mod: { gaeste: 1.3 } }],
  ],
  kellner: [
    [{ tag: 1, titel: 'Dein erster Tag im La Piazza', text: 'Nonna Pia zeigt dir alles.' }, { tag: 6, titel: 'Geschäftsessen am Mittag', text: 'Viele Geschäftsleute.', mod: { typ: 'geschaeftsleute' } }],
    [{ tag: 1, titel: 'Jetzt auch im Café', text: 'Das Café Schwarzes Kloster gehört jetzt dazu.' }, { tag: 5, titel: 'Senioren-Kaffeekränzchen', text: 'Viele Senioren kommen.', mod: { typ: 'senioren' } }],
    [{ tag: 1, titel: 'Der Garten öffnet', text: 'Jetzt kommen auch Reservierungen.' }, { tag: 6, titel: 'Der große Kindergeburtstag in Bubble 8', text: 'Acht Kinder, eine Torte.', mod: { geburtstag: true } }],
    [{ tag: 1, titel: 'Zwei Reviere', text: 'Du betreust heute zwei Bereiche.' }, { tag: 8, titel: 'Touristen-Tag', text: 'Busse aus dem Elsass.', mod: { typ: 'touristen' } }],
    [{ tag: 1, titel: 'Restaurantleitung', text: 'Der ganze Laden gehört dir.' }, { tag: 9, titel: 'VIP-Gäste', text: 'Heute kommt die Food-Bloggerin.', mod: { bloggerin: true } }],
  ],
  manager: [
    [{ tag: 1, titel: 'Schichtleitung im Café', text: 'Du planst das Team im Café.' }],
    [{ tag: 1, titel: 'Restaurantmanager', text: 'Jetzt auch La Piazza, Bewerber und Schichtplan.' }],
    [{ tag: 1, titel: 'Die Bubbles öffnen', text: 'Garten und Werbung gehören jetzt dazu.' }],
    [{ tag: 1, titel: 'Betriebsleitung', text: 'Preise und Einkauf, alle Bereiche.' }],
    [{ tag: 1, titel: 'Gastro-Unternehmer/in', text: 'Jahresziele und Sonder-Events.' }],
  ],
};
// Erster Tag in jeder Karriere: geführter Tag mit nur 3 Gästen (Abschnitt 12)
const TUTORIAL_GAESTE = 3;
// Tagesziel (User-Wunsch 28.11.2026): nur noch 1 Ziel pro Tag. Geschafft = diese Belohnung.
const ZIEL_BELOHNUNG = { geld: 30, sterne: 5 };
