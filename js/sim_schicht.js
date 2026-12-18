'use strict';
// =====================================================================================================
//  SCHICHT (User-Wunsch 28.11.2026, Wartezeit-Spiel 16.12.2026): ein Service in La Piazza mit Countdown, Spannungsbogen,
//  sanfter Geduld und schönem Ende. Baut auf tagStarten / tagSchritt auf. Werte: restaurant/spiel/schicht.js
// =====================================================================================================
function schichtService() { return new Date().getHours() >= SCHICHT.abendAb ? 'abend' : 'mittag'; }
function schichtDaten(art) {
  const dauer = SCHICHT.dauer[art] || SCHICHT.dauer.normal, service = schichtService(), [von, bis] = SCHICHT.service[service];
  return { art, dauer, service, von, bis };
}
// Echte Sekunden ↔ Spieluhr
function schichtUhr(sek) { return T.schicht.von + sek / T.sekProStunde * 60; }
function schichtRest() { return Math.max(0, (T.schicht.bis - T.uhr) * T.sekProStunde / 60); }

// Computer-Koch in der Küche oben: Du bedienst, Luigi kocht
function schichtKochStarten() {
  if (T.nurKueche) return;
  const p = { id: 'schicht_koch', job: 'koch', name: SCHICHT.koch.name, fig: SCHICHT.koch.fig, tempo: 4, genauigkeit: 5, motivation: 1, bereich: 'piazza' };
  const a = neuerAkteur({ art: 'team', job: 'koch', personId: p.id, name: p.name, fig: p.fig, tempo: 64, fehler: 0 });
  arbeitsplatzSetzen(a, p, 0, true); T.kollegen.push(a); T.kochTempo = 1.4;
}

// Gäste planen: ruhiger Start mit einem einzelnen Gast, dann voller, die meisten kommen gegen Ende
function schichtGaestePlanen() {
  const S = T.schicht, D = S.dauer, stopp = D - SCHICHT.keineGaesteLetzte;
  let n = Math.max(3, Math.round((SCHICHT.gruppen[T.alter] || 8) * D / 180 * (SCHICHT.gruppenFaktor || 1)));
  const ein = schichtEinstieg(); if (ein > 0 && n > SCHICHT.einstieg.maxGruppen) n = Math.round(n - (n - SCHICHT.einstieg.maxGruppen) * ein);   // erste Schichten: weniger Gäste
  const plan = [{ uhr: schichtUhr(2), revier: 'piazza', meins: true, maxN: 1 }];
  const zeiten = []; for (let i = 1; i < n; i++) zeiten.push(D * 0.12 + (stopp - D * 0.12) * Math.pow(Math.random(), 0.75));
  zeiten.sort((a, b) => a - b);
  for (const t of zeiten) plan.push({ uhr: schichtUhr(t), revier: 'piazza', meins: true, maxN: t < D * SCHICHT.ruhigBis ? 2 : null });
  T.plan = plan; T.reservierungen = [];
  schichtUeberraschung();
  T.plan.sort((a, b) => a.uhr - b.uhr);
}
// Eine Überraschung pro Schicht (ab der 2. Schicht)
function schichtUeberraschung() {
  T.besondersHeute = null;
  if ((T.K.schichten || 0) + 1 < SCHICHT.ueberraschungAb || T.nurKueche) return;
  const lv = levelVon(T.K);
  const moeglich = UEBERRASCHUNGEN.filter(u => !u.besonders || ((BESONDERE.find(b => b.id === u.besonders) || {}).ab || 99) <= lv);
  const s = moeglich.reduce((a, u) => a + u.gewicht, 0); let r = Math.random() * s, u = moeglich[0];
  for (const x of moeglich) { r -= x.gewicht; if (r <= 0) { u = x; break; } }
  const t = T.schicht.dauer * zuf(...SCHICHT.ueberraschungBei), uhr = schichtUhr(t);
  if (u.besonders) { T.plan.push({ uhr, revier: 'piazza', meins: true, besonders: u.besonders }); T.besondersHeute = { id: u.besonders, uhr, status: 'kommt' }; }
  else T.plan.push({ uhr, revier: 'piazza', meins: true, stammgast: true });
}
// Neue Gruppe in der Schicht: Größe begrenzen, Stammgast einrichten, merken (für die Auswertung)
function schichtNeueGruppe(g, p) {
  if (p.maxN && g.n > p.maxN) { g.n = p.maxN; g.mitglieder = g.mitglieder.slice(0, p.maxN); }
  // Große Gruppe, aber kein passender Tisch frei (La Piazza hat nur einen 6er-Tisch): dann höchstens 4 Personen
  if (g.n > 4 && !p.besonders && !WELT.tische.some(t => t.revier === g.revier && t.zustand === 'frei' && !t.privat && t.plaetze >= g.n)) { g.n = 4; g.mitglieder = g.mitglieder.slice(0, 4); }
  if (p.stammgast) {
    g.n = 1; g.mitglieder = g.mitglieder.slice(0, 1); g.mitglieder[0].fig = STAMMGAST.figuren[0]; g.name = STAMMGAST.name; g.stammgast = true;
    g.typ = Object.assign({}, g.typ, { geduld: (g.typ.geduld || 1) * STAMMGAST.geduld, trinkgeld: (g.typ.trinkgeld || 1) * STAMMGAST.trinkgeld });
    blase(g, STAMMGAST.gruss); meldung(STAMMGAST.name + ' ist da! Sie ist geduldig und gibt viel Trinkgeld.', 'herz');
  }
  g.ankunftSek = T.echt; (T.schichtGruppen = T.schichtGruppen || []).push(g);
}
// Sanfte Geduld: Wer lange wartet, gibt weniger Sterne. Niemand geht.
function schichtGeduldMax(g) { let s = SCHICHT.geduldSek[T.alter] || 30; const E = SCHICHT.einstieg; if (s < E.geduldSek) s += (E.geduldSek - s) * schichtEinstieg(); return s * (g.typ.geduld || 1) * (T.mgr && T.mgr.upgrades.musik ? 1.1 : 1); }
// Einstieg: in den ersten Schichten einer Karriere 1 (wenige Gäste, viel Geduld), danach Schicht für Schicht weniger, ab SCHICHT.einstieg.normalAb 0 (normale Werte)
function schichtEinstieg() { const E = SCHICHT.einstieg, nr = ((T && T.K && T.K.schichten) || 0) + 1; if (nr <= E.schichten) return 1; if (nr >= E.normalAb) return 0; return (E.normalAb - nr) / (E.normalAb - E.schichten); }
function schichtGeduldWerten(g) {
  const r = g.geduldT / geduldMax(g);
  for (const [ab, minus] of SCHICHT.geduldAbzug) if (r >= ab) { sterneAbzug(g, minus, 'musste lange warten'); break; }
}


// Countdown abgelaufen oder „Luigi macht den Rest“ (luigi = true): auswerten, Einnahmen in die Spardose, Feierabend zeigen.
// Luigi rechnet nur die Gruppen ab, die schon sitzen (höchstens AUSBAU.luigiAnteil davon), und schickt keine neuen Gäste.
// Luigi-Gäste zählen neutral: Die Sterne kommen nur aus den Bewertungen, die du bis dahin selbst geholt hast.
function schichtEnde(luigi) {
  if (!T || T.ende) return; T.ende = true;
  const k = T.K, ende = T.echt, st = T.stats, gezaehlt = [];
  let einnahmen = st.umsatz + st.trinkgeld, luigiGeld = 0, luigiGaeste = 0;
  // Glücklich = beim Bezahlen nicht rot und alles Bestellte bekommen
  const allesDa = g => !!g.bestellt && !g.offen.length && !(g.fehltBestellt || []).length;
  for (const g of T.schichtGruppen || []) {
    const serviert = !g.fertigBezahlt && g.bestellt && !g.offen.length && ['isst', 'ueberlegt', 'zahlen', 'geht'].includes(g.zustand);
    if (g.besonders && !g.besonders.fertig) besondereAuswerten(g, !!g.fertigBezahlt || serviert || !!luigi);
    if (g.fertigBezahlt) { gezaehlt.push({ g, sterne: g.sterne, gluecklich: !g.rotBeimZahlen && allesDa(g) }); continue; }
    if (serviert) { einnahmen += rechnungsBetrag(g); st.sterne.push(g.sterne); gezaehlt.push({ g, sterne: g.sterne, gluecklich: g.geduldT < geduldMax(g) && allesDa(g) }); continue; }   // zahlt zum Schluss
    // Schon serviert, aber noch nicht bezahlt: der Wert des Servierten zählt (ohne Trinkgeld), nicht Serviertes nicht
    const teil = g.bestellt ? Math.min(g.serviertWert || 0, rechnungsBetrag(g)) : 0; einnahmen += teil;
    if (luigi) {
      if (g.tisch && !['geht', 'traurig', 'weg'].includes(g.zustand)) { luigiGeld += Math.max(0, (g.bestellt ? rechnungsBetrag(g) - teil : g.n * AUSBAU.proPerson)) * AUSBAU.luigiAnteil; luigiGaeste++; }
      continue;   // neutral: weder glücklich noch unglücklich
    }
    if (ende - g.ankunftSek >= SCHICHT.zaehltNichtLetzte) gezaehlt.push({ g, sterne: 0 });
  }
  const summe = gezaehlt.reduce((a, x) => a + x.sterne, 0), max = gezaehlt.length * 5;
  const sterne = gezaehlt.length ? klemm(Math.round(summe / max * 5), 1, 5) : luigi ? 2 : 3;   // Luigi ohne eigene Bewertung: höchstens 2
  const lieb = gezaehlt.filter(x => x.g && x.gluecklich).sort((a, b) => b.sterne - a.sterne || (b.g.trinkgeld || 0) - (a.g.trinkgeld || 0))[0];   // nur wenn mindestens 1 Gast glücklich war
  const verdient = Math.max(0, Math.round(einnahmen + luigiGeld));
  // Fortschritt: Einnahmen in die Spardose (davon wird ausgebaut). Sterne zählen im Hintergrund weiter (besondere Gäste usw.).
  // Was beim Schließen der Seite schon gebucht wurde (schichtZwischenbuchen), kommt nicht doppelt dazu.
  const nach = Math.max(0, verdient - (T.gebucht || 0));
  k.spardose = (k.spardose || 0) + nach; k.verdientGesamt = (k.verdientGesamt || 0) + nach;
  k.sterneGesamt = (k.sterneGesamt || 0) + summe + st.bonusSterne;
  k.schichten = (k.schichten || 0) + 1; k.tag++; k.tutorialFertig = true;
  k.letzteSchicht = { sterne, datum: Date.now(), lieblingsgast: lieb ? lieb.g.name : null };
  const r = {
    sterne, gaeste: gezaehlt.length, gluecklich: gezaehlt.filter(x => x.gluecklich).length, einnahmen: verdient,
    luigi: luigi ? { gaeste: luigiGaeste, geld: Math.round(luigiGeld) } : null,
    satz: wahl(SCHICHT_SAETZE[sterne]),
    lieblingsgast: lieb ? { name: lieb.g.stammgast ? STAMMGAST.name : lieb.g.besonders ? besDef(lieb.g.besonders.id).name : (lieb.g.n > 1 ? 'Familie ' : 'Gast ') + lieb.g.name, fig: lieb.g.mitglieder[0].fig, spruch: lieblingsSpruch(lieb.g), sterne: lieb.sterne } : null,
    besonders: T.besondersHeute,
  };
  profilSpeichern();
  SPIEL.pausiert = true; HUD.stopp(); Ton.tempo(1);
  Menue.schichtEnde(r);
}
// Spruch zum Lieblingsgast: „von dieser Pizza“ nur, wenn es Pizza gab
function lieblingsSpruch(g) {
  const s = wahl(LIEBLINGS_SPRUECHE), pizza = Object.values(((g.allesBestellt || {}).posten) || {}).some(p => GERICHT[p.id] && GERICHT[p.id].gruppe === 'pizza');
  return pizza ? s : s.replace('von dieser Pizza', 'von diesem Essen');
}
// Seite wird geschlossen oder versteckt: Einnahmen bis jetzt in die Spardose buchen und speichern (schichtEnde bucht nur den Rest)
function schichtZwischenbuchen() {
  if (!T || !T.schicht || T.ende) return;
  const k = T.K, jetzt = Math.max(0, Math.round(T.stats.umsatz + T.stats.trinkgeld)), neu = jetzt - (T.gebucht || 0);
  if (neu > 0) { k.spardose = (k.spardose || 0) + neu; k.verdientGesamt = (k.verdientGesamt || 0) + neu; T.gebucht = jetzt; }
  profilSpeichern();
}

// ---------- Ausbau (User-Wunsch 16.12.2026): Spardose → neue Gerichte und Verbesserungen, ohne Ende ----------
function ausbauSchritte() {
  const stufen = {};
  return AUSBAU.reihe.map(id => {
    const r = NEUE_REZEPTE.find(x => x.id === id);
    if (r) return { id, rezept: r, name: r.name, bild: speiseBild(r.id), text: 'Neues Gericht für die Speisekarte', preis: r.kosten };
    const u = (LADEN.manager || []).find(x => x.id === id); if (!u) return null;
    const s = stufen[id] = stufen[id] === undefined ? 0 : stufen[id] + 1;
    return { id, u, stufe: s, name: u.name + (s ? ' (Stufe ' + (s + 1) + ')' : ''), bild: u.bild, text: u.stufen ? u.stufen[Math.min(s, u.stufen.length - 1)] : u.wirkung, preis: u.preise[Math.min(s, u.preise.length - 1)] };
  }).filter(Boolean);
}
function ausbauFertig(k, s) { return s.rezept ? k.rezepte.includes(s.id) : (k.upgrades[s.id] || 0) > s.stufe; }
// Die nächsten Ausbauten zur Wahl (in fester Reihenfolge). Ist alles da, geht es mit „Noch gemütlicher“ endlos weiter.
function ausbauAngebot(k) {
  const out = [];
  for (const s of ausbauSchritte()) {
    if (out.length >= AUSBAU.auswahl) break;
    if (ausbauFertig(k, s) || out.some(o => o.id === s.id) || (!s.rezept && (k.upgrades[s.id] || 0) < s.stufe)) continue;
    out.push(s);
  }
  if (out.length < AUSBAU.auswahl) { const E = AUSBAU.endlos, n = k.gemuetlich || 0; out.push({ id: 'endlos', endlos: true, name: E.name + (n ? ' (Stufe ' + (n + 1) + ')' : ''), bild: E.bild, text: E.wirkung, preis: E.preis + n * E.preisPlus }); }
  return out;
}
function ausbauZahl(k) { return ausbauSchritte().filter(s => ausbauFertig(k, s)).length + (k.gemuetlich || 0); }
function ausbauKaufen(k, id) {
  const s = ausbauAngebot(k).find(x => x.id === id); if (!s || (k.spardose || 0) < s.preis) return null;
  k.spardose -= s.preis;
  if (s.endlos) k.gemuetlich = (k.gemuetlich || 0) + 1;
  else if (s.rezept) k.rezepte.push(s.id);
  else { k.upgrades[s.id] = (k.upgrades[s.id] || 0) + 1; if (s.u.ersetzt) delete k.upgrades[s.u.ersetzt]; }
  profilSpeichern(); return s;
}
function gemuetlichFaktor(k) { return 1 + Math.min(AUSBAU.endlos.maxStufen, (k && k.gemuetlich) || 0) * AUSBAU.endlos.trinkgeld; }
