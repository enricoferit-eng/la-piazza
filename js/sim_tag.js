'use strict';
// Ein Spieltag = eine Schicht von 9 bis 23 Uhr (Konzept Abschnitt 10).
// Funktionen werden mit der Karrierestufe nach und nach freigeschaltet, damit es am Anfang übersichtlich bleibt
function freischaltungen(rolle, stufe, diff) {
  const o = { getraenke: stufe >= 2, frage: stufe >= 2, warteliste: stufe >= 2, reservierung: stufe >= 3, sonderwunsch: stufe >= 3, spuelen: stufe >= 2, backen: stufe >= 2 };
  // Mittel: kein Spülen, keine Reservierungen, keine Warteliste, keine Sonderwünsche, kein Backen. Einfach: nur kochen.
  if (diff !== 'schwer') Object.assign(o, { warteliste: false, reservierung: false, sonderwunsch: false, spuelen: false, backen: false });
  if (diff === 'leicht') o.frage = false;
  return o;
}
function neueStats() { return { gaeste: 0, gruppen: 0, sterne: [], verloren: 0, weggeschickt: 0, trinkgeld: 0, trinkgeldMeins: 0, umsatz: 0, ware: 0, rechnungen: [], fehler: { falsch: 0, falschTisch: 0, angebrannt: 0, lauwarm: 0, sonderwunsch: 0, reservierung: 0, schmutzig: 0, keineTeller: 0 }, bonZeiten: [], kassenDifferenz: 0, begruesst: 0, gerichte: 0, kochFertig: 0, serviert: 0, bestellungen: 0, nachgefragt: 0, bonusSterne: 0 }; }
function revierListeFuerStufe(rolle, stufe) {
  const alle = Object.values(WELT.reviere).filter(R => !R.zu && R.frei <= stufe).map(R => R.id);
  return alle;
}
function tagStarten(opt) {
  const p = SPIEL.profil, rolle = SPIEL.rolle, k = K();
  baueGerichte();
  const saison = heutigeSaison(); baueWelt(saison); WELT.ohneSchnee = !!opt.schicht; for (const kid of MOEBEL.karten) lagerAufstellen(kid); zeichneKarte();   // B-044
  const A = ALTERSGRUPPEN[p.alter], diffId = schwierigkeitVon(k);
  const stufenGeschichte = (GESCHICHTE[rolle][k.stufe - 1] || []).find(g => g.tag === k.stufenTag);
  T = {
    rolle, K: k, alter: p.alter, diffId, diff: SCHWIERIGKEIT[diffId], uhr: TAG.von * 60, echt: 0, sekProStunde: A.tagMinuten * 60 / (TAG.bis - TAG.von),
    reviere: opt.reviere || [], kueche: opt.kueche || null, gruppen: [], bons: [], getraenke: [], flecken: [], kollegen: [], aus: {}, plan: [], reservierungen: [],
    stats: neueStats(), tutorial: !k.tutorialFertig, ansicht: 'service', frei: freischaltungen(rolle, k.stufe, diffId), warnungen: new Set(), mgr: rolle === 'manager' ? k : null,
    tagesKarte: opt.tagesKarte || null, geschichte: stufenGeschichte || null, alleReviere: revierListeFuerStufe(rolle, rolle === 'manager' ? k.stufe : 5),
    kochTempo: 1, zeitraffer: 1, letzteBilanzen: SPIEL.letzteBilanzen || [], unvorbereitet: opt.unvorbereitet || false, fundbuch: 0, warmLicht: 0,
  };
  if (T.geschichte && T.geschichte.mod && T.geschichte.mod.bloggerin) T.bloggerinHeute = true;
  // EINFACH (User-Wunsch 17.11.2026): nur kochen. Du stehst in der Küche La Piazza, Computer-Kellner machen den ganzen Service.
  T.nurKueche = rolle === 'manager' && p.alter === 'mini';
  if (T.nurKueche) T.alleReviere = T.alleReviere.filter(r => WELT.reviere[r].kueche === 'og');
  // SCHICHT (28.11.2026): nur La Piazza, die Spieluhr läuft so, dass der Service genau die Schichtdauer dauert
  if (opt.schicht) {
    T.schicht = opt.schicht; T.alleReviere = ['piazza']; T.tutorial = false; T.geschichte = null; T.zeitraffer = 1;
    T.uhr = T.schicht.von; T.sekProStunde = T.schicht.dauer / ((T.schicht.bis - T.schicht.von) / 60);
    T.frei.reservierung = false; T.frei.warteliste = false; T.schichtGruppen = [];
  }
  if (rolle === 'manager') T.reviere = T.alleReviere.slice();
  // Spielfigur
  const startRevier = (T.reviere[0] || T.alleReviere[0] || 'piazza'), emp = WELT.reviere[startRevier].empfang;
  const kochStart = T.nurKueche ? [800, 720] : rolle === 'koch' ? (opt.kueche === 'og' ? [800, 720] : [470, 70]) : null;
  const start = kochStart ? { x: kochStart[0], y: kochStart[1] } : { x: emp.x, y: emp.y + 14 };
  T.spieler = neuerAkteur({ art: 'spieler', fig: rolle === 'koch' ? (p.figur === 'kellnerin' ? 'koch2' : 'koch') : rolle === 'manager' ? (p.figur === 'kellnerin' ? 'chefin' : 'bank') : (p.figur || 'kellner'), x: start.x, y: start.y });
  // Computer-Kollegen
  if (T.nurKueche) { T.kollegen = []; for (const rid of T.alleReviere) { const R = WELT.reviere[rid]; for (let i = 0; i < 3; i++) T.kollegen.push(neuerAkteur({ art: 'kellner', job: 'kellner', fig: i % 2 ? 'kellner' : 'kellnerin', reviere: [rid], x: R.empfang.x + 10 + i * 14, y: R.empfang.y - 20, tempo: 85, fehler: 0 })); } }
  else if (rolle === 'manager' && T.schicht) { T.kollegen = []; schichtKochStarten(); }
  else if (rolle === 'manager') managerTeamStarten();
  else for (const rid of Object.keys(WELT.reviere)) { const R = WELT.reviere[rid]; if (R.zu || T.reviere.includes(rid)) continue; const n = rolle === 'koch' ? 2 : 1; for (let i = 0; i < n; i++) T.kollegen.push(neuerAkteur({ art: 'kellner', job: 'kellner', fig: i ? 'kellner' : 'kellnerin', reviere: [rid], x: R.empfang.x + 10 + i * 14, y: R.empfang.y - 20, tempo: rolle === 'koch' ? 70 : 58, fehler: 0.02 })); }
  vitrineMorgens(k);
  if (T.schicht) { schichtGaestePlanen(); T.ereignisPlan = []; T.aufgaben = opt.aufgaben || []; }
  else { planeGaeste(); planeEreignisse(); T.aufgaben = opt.aufgaben || tagesAufgaben(); besondereGaestePlanen(); }
  kuechenAufbauen(); if (T.nurKueche) kuecheStarten('og'); else if (T.kueche) kuecheStarten(T.kueche);
  if (rolle === 'manager') { T.werbungHeute = 0; T.kassenbuch = []; const vor = k.vorBuch || []; for (const e of vor) T.kassenbuch.push({ uhr: TAG.von * 60, text: e.text + ' (vor Schichtbeginn)', betrag: e.betrag, art: 'kauf' }); T.kontoFrueh = k.konto - vor.reduce((a, e) => a + e.betrag, 0); k.vorBuch = []; }
  SPIEL.ansicht = 'spiel'; SPIEL.pausiert = false; $('#menue').hidden = true; $('#fenster').hidden = true;
  Ton.musik(saison === 'winter' ? 'musik_winter' : 'musik_sommer'); Ton.tempo(1);
  Kamera.aufSpieler(true);
  HUD.start();
  if (T.tutorial) { const r = T.reviere[0] || T.alleReviere[0]; if (r) { const o = WELT.reviere[r].offen[0]; if (o) T.uhr = Math.max(T.uhr, o[0] * 60 + o[1] + 5); } if (T.rolle === 'koch') { const r2 = Object.keys(WELT.reviere).find(r => kuecheVonRevier(r) === T.kueche); const o = r2 && WELT.reviere[r2].offen[0]; if (o) T.uhr = Math.max(T.uhr, o[0] * 60 + o[1] + 5); } Tutorial.start(); }
  // Statt Einführung am Tag 2: Nonna erklärt jede Handy-Funktion beim ersten Öffnen (EINWEISUNG)
  else if (k.stufenTag === 1 && k.stufe > 1 && !T.schicht) Tutorial.neuesErklaeren(k);
}
function tagSchritt(dtEcht) {
  if (!T || SPIEL.pausiert || T.vorbereitung) return;
  besondereSchritt(); if (passAktiv() && (T.passT = (T.passT || 0) + dtEcht) > 1) { T.passT = 0; passPruefen(); }
  let f = 1;
  if (Handy.offen && T.alter === 'mini') return;
  if (Tablet.offen) { if (T.alter === 'junior') return; f = 0.3; }
  if (Zubereitung.offen || Kochen.offen || Dialoge.blockiert) f = Math.min(f, 0.25);
  const dt = Math.min(0.05, dtEcht) * f * SPIEL.tempo;
  T.echt += dt;
  // Zeitraffer: Revier zu und nichts zu tun
  const nichtsZuTun = !T.gruppen.some(g => g.meins || T.rolle === 'manager') && !Object.values(KU.kuechen).some(k => k.warm.length) && !(T.rolle === 'koch' && meineBons(KU.kuechen[T.kueche]).length) && !T.spieler.tablett.length;
  const revierZu = T.rolle === 'koch' ? !Object.keys(WELT.reviere).some(r => kuecheVonRevier(r) === T.kueche && offenUm(r, T.uhr) && offenUm(r, T.uhr + 20)) : !T.reviere.some(r => offenUm(r, T.uhr) && offenUm(r, T.uhr + 20));
  T.zeitraffer = nichtsZuTun && revierZu && T.uhr < TAG.bis * 60 && !T.schicht ? 8 : 1;
  const minProSek = 60 / T.sekProStunde;
  const vorher = T.uhr;
  const stopp = T.lernen && (T.lernen.schritte[T.lernen.i] || {}).stopp;
  if (T.lernen) T.zeitraffer = 1;
  if (!stopp) T.uhr += dt * minProSek * T.zeitraffer;
  if (Math.floor(vorher / 60) !== Math.floor(T.uhr / 60)) { stundeVoll(); }
  if (T.uhr >= 17.5 * 60 && vorher < 17.5 * 60) { Ton.tempo(1.06); }
  ereignisseSchritt();
  gaesteSchritt(dt);
  getraenkeSchritt(dt);
  kuecheSchritt(dt);
  kuechenSchritt(dt);
  herdSchritt(dt);
  spielerSchritt(dt);
  kollegenSchritt(dt);
  if (T.rolle === 'manager') managerSchritt(dt);
  Tutorial.schritt();
  // Schicht: Countdown abgelaufen = Feierabend (keine Nachspielzeit)
  if (T.schicht) { if (T.uhr >= T.schicht.bis) schichtEnde(false); return; }
  // Feierabend: ab 22:30 keine neuen Gäste; Ende, wenn alle weg sind (spätestens 23:30)
  if (T.uhr >= TAG.bis * 60 - 30) T.plan = T.plan.filter(p => p.uhr < T.uhr);
  const leer = !T.gruppen.some(g => !['geht', 'traurig', 'weg'].includes(g.zustand));
  // Ab 23:15 bezahlen alle, die noch da sind, und gehen nach Hause. Der Tag endet erst, wenn das Haus leer ist.
  if (T.uhr >= TAG.bis * 60 + 15 && !leer) for (const g of T.gruppen) if (!['geht', 'traurig', 'weg'].includes(g.zustand)) { try { gruppeFertig(g); } catch (e) { g.zustand = 'weg'; } }
  const draussen = !T.gruppen.some(g => g.zustand !== 'weg');
  if ((T.uhr >= TAG.bis * 60 && leer && draussen) || T.uhr >= TAG.bis * 60 + 45) { for (const g of T.gruppen) g.zustand = 'weg'; feierabend(); }
}
function stundeVoll() {
  profilSpeichern();
  // Spielzeit-Limit der Eltern und Pausen-Hinweis
  Eltern.zaehle();
}
function feierabend() {
  if (!T || T.ende) return; T.ende = true;
  for (const g of T.gruppen) if (WARTE_ZUSTAENDE.includes(g.zustand) || g.zustand === 'isst') { if (g.meins) T.stats.sterne.push(g.sterne); }
  const b = tagAbschliessen();
  SPIEL.letzteBilanzen = (SPIEL.letzteBilanzen || []).concat([b]).slice(-6);
  SPIEL.pausiert = true; HUD.stopp();
  Menue.feierabend(b);
}
function tagAbbrechen() {
  // Beim Beenden mitten im Tag: Trinkgeld bis jetzt bleibt, der Tag wird beim nächsten Mal neu gespielt
  if (T && !T.ende && T.rolle !== 'manager') { const tg = Math.round(T.stats.trinkgeldMeins * (T.rolle === 'koch' ? TRINKGELD_ANTEIL.koch : T.alter === 'mini' ? 1 : TRINKGELD_ANTEIL.kellner)); T.K.muenzen += tg; profilSpeichern(); }
  T = null; KU.kuechen = {}; HUD.stopp(); SPIEL.ansicht = 'menu';
}
// ---------- Meldungen ----------
function meldung(text, icon, klick) { HUD.toast(text, icon, klick); if (T && T.alter === 'mini') Vorlesen.sag(text); }
function blase(g, text) { g.blase = { text, bis: T.echt + 2.6 }; }
function muenzFlug(x, y, n) { HUD.muenzen(x, y, n); }
