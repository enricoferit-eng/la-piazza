'use strict';
// Service im Gastraum: Figuren (Spieler und Computer-Kollegen), Aufgabenliste, Tablett, Bestellen, Servieren, Kassieren (Konzept Abschnitt 7).
function neuerAkteur(o) {
  return Object.assign({ id: 'a' + Math.random().toString(36).slice(2, 7), x: 325, y: 770, pfad: [], tempo: 40, ziele: [], aktion: null, timer: 0, tablett: [], traegt: [], geld: [], reviere: [], richtung: 1, laeuft: false, fig: 'kellner', art: 'kellner' }, o);
}
// Zwei Etagen: Erdgeschoss (x < 690) und Obergeschoss mit der Küche La Piazza (x ≥ 690). Über die Treppe geht es hoch und runter.
function ebene(x) { return x >= 690 ? 'og' : 'eg'; }
function treppePortal(von) { return von === 'eg' ? KARTEN.piazza.treppe.fuss : KARTEN.og.treppe.ab; }
function treppeNehmen(a) { const von = ebene(a.x), z = von === 'eg' ? KARTEN.piazza.treppe.ziel : KARTEN.og.treppe.ziel; a.x = z[0]; a.y = z[1]; a.pfad = []; if (a === T.spieler) { Kamera.aufSpieler(true); Ton.spiel('tipp', 0.6); }
}
function spielerTempo() {
  let t = 50 * (1 + upLevel('schnelle_beine') * 0.1 + (hatUp('laufschuhe') ? 0.15 : 0));
  if (T.spieler.tablett.length >= tablettPlatz() && !hatUp('matte')) t *= 0.9;
  if (T.spieler.ausgerutscht > 0) t *= 0.5;
  return t;
}
function tablettPlatz() { let n = T.diff.tablett + (hatUp('profi_tablett') ? 2 : Math.min(2, upLevel('grosses_tablett'))); return n; }
function getraenkePlatz() { return hatUp('getraenketablett') ? 2 : 0; }
function bewege(a, dt, tempo) {
  const z = a.pfad[0]; a.laeuft = false;
  if (!z) return true;
  const d = abst(a.x, a.y, z[0], z[1]), s = tempo * dt;
  if (Math.abs(z[0] - a.x) > 0.5) a.richtung = z[0] > a.x ? 1 : -1;
  if (d <= s) { a.x = z[0]; a.y = z[1]; a.pfad.shift(); } else { a.x += (z[0] - a.x) / d * s; a.y += (z[1] - a.y) / d * s; a.laeuft = true; }
  return !a.pfad.length;
}

// ---------- Ziele des Spielers (bis zu 3 vormerken) ----------
function inEigenerKueche(x, y) { const k = KU.kuechen[T.kueche]; if (!k) return true; const p = k.poly; return x >= p[0][0] - 2 && x <= p[1][0] + 2 && y >= p[0][1] - 2 && y <= p[2][1] + 14; }
function spielerZiel(z) {
  const S = T.spieler;
  if (T.rolle === 'koch' || T.nurKueche) { const p = zielPunkt(z); if (!p || !inEigenerKueche(p[0], p[1])) { meldung(T.nurKueche ? 'Du bist der Koch. Die Kellner machen den Service.' : 'Als Koch bleibst du in deiner Küche.', 'kochmuetze'); return; } }
  if (S.aktion && S.aktion.typ === z.typ && S.aktion.ref === z.ref) return;
  if (S.ziele.some(q => q.typ === z.typ && q.ref === z.ref)) return;
  if (!S.aktion) { starteZiel(S, z); return; }
  if (S.ziele.length >= 2) S.ziele.shift();
  S.ziele.push(z); Ton.spiel('tipp', 0.6);
}
function starteZiel(a, z) {
  a.aktion = z; a.timer = 0; z.angekommen = false;
  const p = zielPunkt(z); if (!p) { a.aktion = null; return; }
  if (ebene(p[0]) !== ebene(a.x)) { const q = treppePortal(ebene(a.x)); a.pfad = weg(a.x, a.y, q[0], q[1]); a.ueberTreppe = true; }
  else { a.pfad = weg(a.x, a.y, p[0], p[1]); a.ueberTreppe = false; }
}
function zielPunkt(z) {
  if (z.typ === 'gehen' || z.typ === 'kueche') return [z.x, z.y];
  if (z.typ === 'gruppe') { const g = z.ref; return naechsterFrei(g.x, g.y + 10); }
  if (z.typ === 'tisch') { const t = WELT.tischById[z.ref]; return t ? t.stand : null; }
  if (z.typ === 'ausgabe') { const A = WELT.ausgaben[z.ref]; return [A.sx, A.sy]; }
  if (z.typ === 'theke') { const A = WELT.theken[z.ref]; return [A.sx, A.sy]; }
  if (z.typ === 'fleck') return naechsterFrei(z.ref.x, z.ref.y);
  return [T.spieler.x, T.spieler.y];
}
function bewegeDirekt(S, dx, dy, dt, staerke = 1) {
  S.aktion = null; S.ziele = []; S.pfad = []; const l = Math.hypot(dx, dy), v = spielerTempo() * dt * staerke, nx = S.x + dx / l * v, ny = S.y + dy / l * v;
  const ok = (x, y) => begehbar(x, y) && ((T.rolle !== 'koch' && !T.nurKueche) || inEigenerKueche(x, y));
  if (ok(nx, S.y)) S.x = nx; if (ok(S.x, ny)) S.y = ny; if (Math.abs(dx) > 0.2) S.richtung = dx > 0 ? 1 : -1; S.laeuft = true;
  const q = treppePortal(ebene(S.x)); if (T.rolle !== 'koch' && !T.nurKueche && !T.schicht && abst(S.x, S.y, q[0], q[1]) < 9 && dx > 0.3) treppeNehmen(S);
}
function spielerSchritt(dt) {
  const S = T.spieler; if (!S) return;
  if (S.ausgerutscht > 0) S.ausgerutscht -= dt;
  // Tastatur (WASD). In der Einführung nur laufen, wenn Nonna es erlaubt (sonst tippt man das Ziel an)
  const darfLaufen = Tutorial.laufenErlaubt();
  if (EINGABE.tasten.size && darfLaufen) {
    let dx = 0, dy = 0; if (EINGABE.tasten.has('a') || EINGABE.tasten.has('arrowleft')) dx--; if (EINGABE.tasten.has('d') || EINGABE.tasten.has('arrowright')) dx++; if (EINGABE.tasten.has('w') || EINGABE.tasten.has('arrowup')) dy--; if (EINGABE.tasten.has('s') || EINGABE.tasten.has('arrowdown')) dy++;
    if (dx || dy) { bewegeDirekt(S, dx, dy, dt); return; }
  }
  if (EINGABE.stick && darfLaufen) { const [dx, dy] = EINGABE.stick; if (Math.hypot(dx, dy) > 0.15) { bewegeDirekt(S, dx, dy, dt, Math.min(1, Math.hypot(dx, dy))); return; } }
  const z = S.aktion;
  if (!z) { S.laeuft = false; if (S.ziele.length) starteZiel(S, S.ziele.shift()); return; }
  if (!z.angekommen) {
    // Gruppen bewegen sich: Ziel nachführen
    if (z.typ === 'gruppe' && S.pfad.length === 0 && abst(S.x, S.y, z.ref.x, z.ref.y) > 24) S.pfad = weg(S.x, S.y, ...zielPunkt(z));
    if (bewege(S, dt, spielerTempo())) { if (S.ueberTreppe) { treppeNehmen(S); starteZiel(S, z); return; } z.angekommen = true; S.timer = 0; }
    return;
  }
  S.timer += dt;
  const fertig = ankommen(S, z, S.timer);
  if (fertig) { S.aktion = null; if (S.ziele.length) starteZiel(S, S.ziele.shift()); }
}
// Was passiert am Ziel? true = fertig
function ankommen(a, z, t) {
  const spieler = a === T.spieler;
  switch (z.typ) {
    case 'gehen': return true;
    case 'kueche': if (z.fn) z.fn(); return true;
    case 'gruppe': return true;
    case 'ausgabe': abholen(a, z.ref); return true;
    case 'theke': if (spieler) { theke(z.ref); } return true;
    case 'fleck': { const dauer = hatUp('spray') ? 0.3 : 1.2; a.wischt = true; if (t < dauer) return false; a.wischt = false; T.flecken = T.flecken.filter(f => f !== z.ref); Ton.spiel('tipp'); return true; }
    case 'tisch': return amTisch(a, WELT.tischById[z.ref], t);
  }
  return true;
}
function amTisch(a, t, zeit) {
  const g = t.gruppe, spieler = a === T.spieler;
  // 1. servieren
  if (g && a.tablett.some(x => x.gruppe === g)) { servieren(a, g); return true; }
  if (!g) {
    if (t.vergessen) { t.vergessen = false; T.fundbuch = (T.fundbuch || 0) + 1; meldung('Schal ins Fundbuch gelegt. Der Gast freut sich, wenn er wiederkommt.', 'herz'); T.stats.bonusSterne += 1; return true; }
    if (t.dreck) { const dauer = hatUp('spray') ? 0.3 : 1.5; a.wischt = true; if (zeit < dauer) return false; a.wischt = false; t.dreck = 0; Ton.spiel('tipp'); return true; }
    return true;
  }
  if (g.zustand === 'bestellen') { if (spieler) { Handy.bestellung(g); return true; } if (zeit < 3) return false; bestellungSenden(g, kiBestellung(g), a); return true; }
  if (g.zustand === 'zahlen') { if (spieler) { Handy.rechnung(g); return true; } if (zeit < (T.mgr && T.mgr.upgrades.kassensystem ? 1.2 : 2.5)) return false; bezahlt(g, { betrag: rechnungsBetrag(g), wechselOk: true, karte: false }, a); return true; }
  if (g.kaese) { g.kaese = 0; if (spieler) { blase(g, 'Danke für den Käse!'); Ton.spiel('pling'); } return true; }
  if (g.frage) { g.frage = false; if (g.sterne < 5) g.sterne = Math.min(5, g.sterne + 0.5); g.zufrieden = true; if (spieler) { blase(g, wahl(['Alles bestens!', 'Sehr lecker!', 'Danke, super!'])); Ton.spiel('pling'); T.stats.nachgefragt++; } return true; }
  if (spieler && a.tablett.length && g && !a.tablett.some(x => x.gruppe === g) && ['wartetEssen', 'isst'].includes(g.zustand) && !g.frage && !g.kaese) {
    const x = a.tablett[0], ziel = WELT.tischById[x.tisch];
    meldung('Ups, das ist für Tisch ' + (ziel ? ziel.id : '?') + '.', 'ausruf');
    if (ziel) T.tischHervor = { id: ziel.id, bis: performance.now() + 2000 };   // richtigen Tisch 2 s hervorheben
    if (T.diffId !== 'leicht' && T.alter !== 'mini' && x.art === 'speise') { a.tablett.shift(); sterneAbzug(x.gruppe, 1, 'falscher Tisch'); T.stats.fehler.falschTisch++; nachkochen(x.gruppe, x.dish, x.personen, x.menge); }
    return true;
  }
  if (spieler && rettbar(g)) { Dialoge.retten(g); return true; }
  // freundliches Hallo
  if (spieler && !g.hallo && WARTE_ZUSTAENDE.includes(g.zustand)) { g.hallo = true; g.geduldT = Math.max(0, g.geduldT - geduldMax(g) * TAG.hallo); blase(g, 'Hallo!'); }
  return true;
}

// ---------- Platz zuweisen (Spieler) ----------
function gruppeAntippen(g) {
  const S = T.spieler;
  if (!g.begruesst) { g.begruesst = true; if (g.geduldT < TAG.begruessenSek) { g.geduldT = Math.max(0, g.geduldT - geduldMax(g) * 0.2); T.stats.begruesst++; } }
  if (g.zustand === 'wartet' || g.zustand === 'kommt') {
    T.auswahl = g; Ton.spiel('tipp');
    if (g.res) { const r = g.res; const tt = r.tisch ? WELT.tischById[r.tisch] : null; blase(g, 'Wir haben reserviert: ' + r.name + (tt ? ' (Tisch ' + tt.id + ')' : '')); }
    else { const frei = WELT.tische.some(t => t.revier === g.revier && tischPasst(t, g.n) && !tischReserviertFuer(t)); if (!frei) { blase(g, 'Habt ihr noch Platz für ' + g.n + '?'); Dialoge.keinPlatz(g); } else blase(g, g.n === 1 ? 'Einen Platz bitte.' : 'Einen Tisch für ' + g.n + ', bitte.'); }
    hinweisFuerAuswahl();
    spielerZiel({ typ: 'gruppe', ref: g });
    return;
  }
  if (g.tisch) tischAntippen(WELT.tischById[g.tisch]);
}
function tischAntippen(t) {
  const g = T.auswahl;
  if (g && !g.tisch && t.revier === g.revier) {
    // zweiten Tisch zum Zusammenschieben gewählt?
    if (T.zusammen && T.zusammen.g === g) {
      const t1 = WELT.tischById[T.zusammen.t1];
      if (t1 && t1.zustand === 'frei' && t !== t1 && t.zustand === 'frei' && !t.dreck && abst(t.x, t.y, t1.x, t1.y) < 46 && t1.plaetze + t.plaetze >= g.n) { gruppeSetzen(g, t1.id, t.id); T.auswahl = null; T.zusammen = null; Ton.spiel('pling'); spielerZiel({ typ: 'tisch', ref: t1.id }); return; }
      meldung('Dieser Tisch passt nicht zum Zusammenschieben.', 'ausruf'); T.zusammen = null; return;
    }
    if (t.privat && !g.privat) { meldung('Der Nebenraum ist nur für gebuchte Feiern.', 'schloss'); return; }
    if (t.zustand !== 'frei') { meldung('Dieser Tisch ist besetzt.', 'ausruf'); return; }
    if (t.plaetze < g.n) {
      if ((t.revier === 'piazza' || t.revier === 'cafe') && !t.privat) { T.zusammen = { g, t1: t.id }; meldung('Zu klein. Tippe einen zweiten freien Tisch daneben an, um sie zusammenzuschieben.', 'ausruf'); return; }
      meldung('Tisch ' + t.id + ' hat nur ' + t.plaetze + ' Plätze.', 'ausruf'); return;
    }
    if (t.art === 'bubble' && g.n < BUBBLE_AB_PERSONEN) { meldung('Bubbles gibt es erst ab ' + BUBBLE_AB_PERSONEN + ' Personen.', 'ausruf'); return; }
    const res = tischReserviertFuer(t);
    if (res && res.gruppe !== g) {
      if (T.diff.warnUeberbucht || T.alter !== 'profi') { meldung('Achtung: Tisch ' + t.id + ' ist um ' + uhrText(res.uhr) + ' für ' + res.name + ' reserviert.', 'kalender'); if (!T.reservWarnung || T.reservWarnung !== t.id) { T.reservWarnung = t.id; return; } }
      T.stats.fehler.reservierung++;
    }
    if (g.res && g.res.tisch && g.res.tisch !== t.id && !T.reservTischFrei) { /* anderer Tisch als reserviert ist erlaubt */ }
    T.reservWarnung = null;
    gruppeSetzen(g, t.id); T.auswahl = null; Ton.spiel('pling');
    if (t.dreck) T.stats.fehler.schmutzig++;
    meldung('Die Gäste gehen selbst zu Tisch ' + t.id + '.', 'handschlag');   // nicht mitlaufen müssen (User-Wunsch)
    return;
  }
  T.auswahl = null; T.zusammen = null;
  spielerZiel({ typ: 'tisch', ref: t.id });
}
function hinweisFuerAuswahl() {}

// ---------- Bestellen ----------
function kiBestellung(g) {
  const posten = {}; for (const w of wunschListe(g.wunsch)) posten[w.id] = { id: w.id, menge: w.menge, personen: w.personen || 1 };
  return { posten, notiz: g.wunsch.sonder.map(s => s.id), sitze: true };
}
function bestellungSenden(g, entwurf, a) {
  g.bestellt = entwurf; g.zeigeWunsch = false;
  // Alle Gänge zusammen auf die Rechnung
  g.allesBestellt = g.allesBestellt || { posten: {} }; for (const p of Object.values(entwurf.posten)) { const q = g.allesBestellt.posten[p.id + ':' + (p.personen || 1)] = g.allesBestellt.posten[p.id + ':' + (p.personen || 1)] || { id: p.id, personen: p.personen || 1, menge: 0 }; q.menge += p.menge; }
  // Was fehlt / was ist zu viel?
  const wunsch = {}; for (const w of wunschListe(g.wunsch)) wunsch[w.id] = w.menge;
  g.offen = []; for (const w of wunschListe(g.wunsch)) for (let i = 0; i < w.menge; i++) g.offen.push(w.id);
  g.falschBestellt = []; for (const p of Object.values(entwurf.posten)) { const zuViel = p.menge - (wunsch[p.id] || 0); for (let i = 0; i < zuViel; i++) g.falschBestellt.push(p.id); }
  g.fehltBestellt = []; for (const [id, m] of Object.entries(wunsch)) { const ist = entwurf.posten[id] ? entwurf.posten[id].menge : 0; for (let i = ist; i < m; i++) g.fehltBestellt.push(id); }
  g.sonderVergessen = g.wunsch.sonder.some(s => !(entwurf.notiz || []).includes(s.id));
  if (T.diffId === 'schwer' && !entwurf.sitze && a === T.spieler) g.sitzFalsch = true;
  setzeZustand(g, 'wartetEssen');
  // Speisen -> Küche (Bon), Getränke -> Theke
  const speisen = [], getraenke = [];
  for (const p of Object.values(entwurf.posten)) { const d = GERICHT[p.id]; if (!d) continue; for (let i = 0; i < p.menge; i++) (d.art === 'getraenk' ? getraenke : speisen).push({ dish: p.id, personen: p.personen || 1 }); }
  // Vorspeise zuerst in die Küche, der Hauptgang wird abgerufen, wenn die Vorspeise aufgegessen ist
  const vor = speisen.filter(x => GERICHT[x.dish].kat === 'vorspeise'), rest = speisen.filter(x => GERICHT[x.dish].kat !== 'vorspeise');
  if (g.gang === 'essen' && vor.length && rest.length && T.alter === 'profi') { neuerBon(g, vor, entwurf.notiz || []); g.hauptBon = { speisen: rest, notiz: entwurf.notiz || [] }; }
  else if (speisen.length) neuerBon(g, speisen, entwurf.notiz || []);
  for (const x of getraenke) neuesGetraenk(g, x.dish, a);
  if (a === T.spieler) { Ton.spiel('bon'); T.stats.bestellungen++; }
  // Kaffee-und-Kuchen-Aktion, Preise etc. werden beim Bezahlen berechnet
}
function nachkochen(g, dish, personen, menge) { if (!g || g.zustand === 'traurig' || g.zustand === 'weg') return; const d = GERICHT[dish]; if (!d) return; if (d.art === 'getraenk') neuesGetraenk(g, dish, null, true); else neuerBon(g, [{ dish, personen: personen || 1 }], [], true); }

// ---------- Getränke ----------
function neuesGetraenk(g, dish, a, sofortKollege) {
  const R = WELT.reviere[g.revier], theke = R.theke;   // Wintergarten gehört zur Theke La Piazza (eine Theke 'raclette' gibt es nicht)
  // Getränke gibt es nicht geschenkt (User-Wunsch 16.11.2026): Du machst sie selbst, außer eine Barista oder ein Kellner arbeitet in dem Bereich.
  const selbst = T.rolle !== 'koch' && istMeinRevier(g.revier) && T.alter !== 'mini' && !sofortKollege && (T.rolle !== 'manager' || !(teamHat('barista', g.revier) || teamHat('kellner', g.revier)));
  T.getraenke.push({ id: 'd' + Math.random().toString(36).slice(2, 7), dish, gruppe: g, tisch: g.tisch, theke, selbst, fertigIn: selbst ? Infinity : zuf(3, 5) / (T.mgr && T.mgr.upgrades.kaffeemaschine ? 2 : 1), status: 'offen' });
}
function getraenkeSchritt(dt) {
  for (const d of T.getraenke) {
    if (d.status !== 'offen') continue;
    if (d.gruppe.zustand === 'traurig' || d.gruppe.zustand === 'weg') { d.status = 'weg'; continue; }
    if (T.stromAus && GERICHT[d.dish].zeit) continue;
    d.fertigIn -= dt; if (d.fertigIn <= 0) { d.status = 'fertig'; WELT.ausgaben[d.theke].teller.push({ id: d.id, art: 'getraenk', dish: d.dish, gruppe: d.gruppe, tisch: d.gruppe.tisch, seit: T.echt }); }
  }
  T.getraenke = T.getraenke.filter(d => d.status === 'offen' || d.status === 'arbeit');   // 'arbeit' = Minispiel offen, beim Abbruch wieder 'offen'
  // Teller und Getränke von Gruppen, die gehen oder weg sind, verschwinden von Tablett und Ausgabe
  const verwaist = x => !!x.gruppe && ['geht', 'weg', 'traurig'].includes(x.gruppe.zustand);
  for (const A of Object.values(WELT.ausgaben)) if (A.teller.some(verwaist)) A.teller = A.teller.filter(x => !verwaist(x));
  for (const a of [T.spieler].concat(T.kollegen)) if (a && a.tablett && a.tablett.some(verwaist)) a.tablett = a.tablett.filter(x => !verwaist(x));
}
function theke(id) {
  // Getränke selbst machen (Mittel/Schwer) oder fertige Getränke mitnehmen
  const offen = T.getraenke.filter(d => d.selbst && d.status === 'offen' && d.theke === id);
  if (offen.length) { Zubereitung.getraenk(offen[0]); return; }
  abholen(T.spieler, id === 'raclette' ? 'raclette' : id);
}
function kasseBuchen() { const S = T.spieler; for (const x of S.geld) { T.stats.umsatz += x.betrag; } if (S.geld.length) { Ton.spiel('muenzen'); meldung('Geld in die Kasse gebucht.', 'muenze'); } S.geld = []; }

// ---------- Abholen und Servieren ----------
function abholen(a, ausgabeId) {
  const A = WELT.ausgaben[ausgabeId]; if (!A) return;
  const maxSpeise = a === T.spieler ? tablettPlatz() : 3, maxGesamt = a === T.spieler ? tablettPlatz() + getraenkePlatz() : 3;
  let genommen = 0;
  // zuerst die ältesten, nur Teller für die eigenen Reviere
  const meine = A.teller.filter(x => x.gruppe && (a === T.spieler ? istMeinRevier(x.gruppe.revier) || T.rolle === 'manager' : a.reviere.includes(x.gruppe.revier))).sort((p, q) => p.seit - q.seit);
  for (const x of meine) {
    if (a.tablett.length >= maxGesamt) break;
    if (x.art === 'speise' && a.tablett.filter(y => y.art === 'speise').length >= maxSpeise) continue;
    A.teller.splice(A.teller.indexOf(x), 1); a.tablett.push(x); genommen++;
  }
  if (a === T.spieler) { if (genommen) Ton.spiel('tipp'); else if (!meine.length) meldung('Hier ist gerade nichts für dich fertig.', 'glocke_ui'); else meldung('Dein Tablett ist voll.', 'kellner_tablett'); }
}
function servieren(a, g) {
  const meine = a.tablett.filter(x => x.gruppe === g);
  a.tablett = a.tablett.filter(x => x.gruppe !== g);
  for (const x of meine) {
    const i = g.offen.indexOf(x.dish);
    g.serviertWert = (g.serviertWert || 0) + postenPreis(x.dish, x.personen || 1);   // fürs Schichtende: Serviertes wird abgerechnet
    if (i >= 0) {
      g.offen.splice(i, 1);
      const mm = g.mitglieder.find(m => (m.offen || []).includes(x.dish)) || g.mitglieder.find(m => (m.alles || []).includes(x.dish)) || g.mitglieder[0]; if (mm) { if ((mm.offen || []).includes(x.dish)) mm.offen.splice(mm.offen.indexOf(x.dish), 1); (mm.teller = mm.teller || []).push(x.dish); }
      if (x.art === 'getraenk' && !g.getraenkeGeliefert) { g.getraenkeGeliefert = true; g.geduldT = Math.max(0, g.geduldT - geduldMax(g) * 0.2); }
      if (x.art === 'speise') {
        besondereServiert(g, x);
        if (x.verbrannt) sterneAbzug(g, 1, 'angebrannt');
        if (x.sonderFalsch) { sterneAbzug(g, 1, 'Sonderwunsch vergessen'); T.stats.fehler.sonderwunsch++; }
        T.stats.serviert++;
      }
    } else {
      sterneAbzug(g, 1, 'falsches Gericht'); T.stats.fehler.falsch++;
      if (a === T.spieler) blase(g, 'Das habe ich nicht bestellt …');
      if (g.fehltBestellt.length) { const f = g.fehltBestellt.shift(); nachkochen(g, f);
        // B-012: Rechnung: das richtige Gericht kommt dazu, das zurückgegebene fällt weg
        const P = g.allesBestellt && g.allesBestellt.posten;
        if (P) { const kf = f + ':1'; (P[kf] = P[kf] || { id: f, personen: 1, menge: 0 }).menge++; const kx = x.dish + ':' + (x.personen || 1); if (P[kx] && --P[kx].menge <= 0) delete P[kx]; }
      }
    }
  }
  if (g.sonderVergessen && meine.some(x => x.art === 'speise')) { g.sonderVergessen = false; sterneAbzug(g, 1, 'Sonderwunsch vergessen'); if (a === T.spieler) blase(g, 'Ich hatte doch ' + g.wunsch.sonder.map(s => s.text).join(', ') + ' gesagt …'); T.stats.fehler.sonderwunsch++; }
  if (g.sitzFalsch && meine.length) { g.sitzFalsch = false; sterneAbzug(g, 0.5, 'falscher Platz'); }
  // Vergessenes bestellt? Wenn alles Bestellte da ist, aber noch etwas fehlt: nachbestellen
  if (g.fehltBestellt.length && !T.bons.some(b => b.gruppe === g && !b.fertig) && !a.tablett.some(x => x.gruppe === g) && !Object.values(WELT.ausgaben).some(A => A.teller.some(x => x.gruppe === g))) {
    sterneAbzug(g, 1, 'etwas vergessen'); if (a === T.spieler) blase(g, 'Da fehlt noch etwas!'); for (const f of g.fehltBestellt.splice(0)) nachkochen(g, f);
  }
  if (a === T.spieler) { Ton.spiel('tipp'); if (T.alter !== 'mini' && T.frei.frage && meine.some(x => x.art === 'speise') && !g.zufrieden) setTimeout(() => { if (g.zustand === 'wartetEssen' || g.zustand === 'isst') g.frage = true; }, 2000); }
}

// ---------- Rechnung und Bezahlen ----------
function postenPreis(id, personen) { const d = GERICHT[id]; let p = d.preis * preisFaktor(id); if (d.proPerson) p *= personen || 1; if (T.kaffeeAktion && T.kaffeeAktionRevier === 'cafe' && d.bereich === 'cafe') p *= 0.9; return preisFuer(p); }
function rechnungsPosten(g) {
  const out = []; if (!g.bestellt) return out;
  for (const p of Object.values((g.allesBestellt || g.bestellt).posten)) out.push({ id: p.id, name: GERICHT[p.id].name + (GERICHT[p.id].proPerson ? ' (' + p.personen + ' Pers.)' : ''), menge: p.menge, einzel: postenPreis(p.id, p.personen), summe: postenPreis(p.id, p.personen) * p.menge });
  return out;
}
function rechnungsBetrag(g) { return Math.round(rechnungsPosten(g).reduce((s, p) => s + p.summe, 0) * 100) / 100; }
function bezahlt(g, info, a) {
  const betrag = info.betrag;
  if (T.schicht) g.rotBeimZahlen = g.geduldT >= geduldMax(g);   // für „glücklich“: beim Bezahlen nicht rot
  const tg = trinkgeldFuer(g, betrag);
  if (info.differenz && !(T.mgr && T.mgr.upgrades.kassensystem)) { T.stats.kassenDifferenz += info.differenz; }
  T.stats.umsatz += betrag; if (T.schicht && info.differenz < 0) T.stats.umsatz += info.differenz;   // B-028: zu viel Wechselgeld geht von den Einnahmen ab
  for (const q of Object.values((g.allesBestellt || {}).posten || {})) { const d = GERICHT[q.id]; if (d && d.kat === 'dessert') T.stats.desserts = (T.stats.desserts || 0) + q.menge; if (d && d.kat === 'vorspeise') T.stats.vorspeisen = (T.stats.vorspeisen || 0) + q.menge; }
  T.stats.trinkgeld += tg; T.stats.rechnungen.push(betrag);
  if (T.rolle === 'manager') { kassenbuch('Tisch ' + g.tisch + ' bezahlt' + (info.karte ? ' (Karte)' : ' (bar)'), betrag); if (info.differenz) kassenbuch('Falsches Wechselgeld', info.differenz, 'fehler'); }
  if (g.meins || T.rolle === 'manager') T.stats.trinkgeldMeins += tg;
  g.trinkgeld = tg;
  if (a === T.spieler) { Ton.spiel('muenzen'); muenzFlug(g.x, g.y, Math.max(1, Math.round(tg))); }
  // Schwer: manchmal Nachbestellung von Dessert oder Kaffee – nur vor dem Bezahlen, hier ist Schluss
  gruppeFertig(g);
  if (Math.random() < (T.alter === 'mini' ? 0.12 : 0.06)) { const t = WELT.tischById[g.tisch]; if (t) t.vergessen = true; }
}
function trinkgeldFuer(g, betrag) {
  let s = g.sterne; if (T.alter === 'mini') s = Math.max(4, s);
  let tg = betrag * Math.max(0, s - 2) * 0.03 * g.typ.trinkgeld;
  if (g.meins && T.rolle === 'kellner') tg *= 1 + upLevel('charme') * 0.05;
  if (g.empfehlung && g.empfehlung.gut) tg *= 1.5;   // gute Empfehlung: mehr Trinkgeld
  if (T.schicht) tg *= gemuetlichFaktor(T.K);          // Ausbau „Noch gemütlicher“ (16.12.2026)
  return Math.round(tg * (T.alter === 'profi' ? 100 : 1)) / (T.alter === 'profi' ? 100 : 1);
}

// ---------- Computer-Kollegen (Kellner) ----------
function aufgabenFuer(reviere, fuerSpieler) {
  const out = [], jetzt = T.echt;
  for (const g of T.gruppen) {
    if (!reviere.includes(g.revier)) continue;
    const P = geduldMax(g), dring = g.geduldT / P;
    if (g.zustand === 'wartet' && !g.tisch) out.push({ typ: 'platz', g, prio: 2 + dring, text: (g.res ? g.res.name : 'Gäste') + ' (' + g.n + ') setzen', icon: 'frage' });
    if (g.zustand === 'bestellen') out.push({ typ: 'bestellen', g, prio: 2 + dring, text: g.tisch + ' bestellen', icon: 'block' });
    if (g.zustand === 'zahlen') out.push({ typ: 'kassieren', g, prio: 2 + dring, text: g.tisch + ' kassieren', icon: 'geldschein' });
    if (g.kaese) out.push({ typ: 'nachfragen', g, prio: 2.4, text: g.tisch + ' Käse nachfüllen', icon: 'kaese' });
    if (g.frage && fuerSpieler) out.push({ typ: 'nachfragen', g, prio: 1, text: g.tisch + ' „Alles gut?“', icon: 'frage' });
    if (fuerSpieler && rettbar(g) && !g.frage && !g.kaese) out.push({ typ: 'nachfragen', g, prio: 1.6, text: g.tisch + ' ist unzufrieden', icon: 'smiley_gelb' });
  }
  for (const A of Object.values(WELT.ausgaben)) {
    const n = A.teller.filter(x => x.gruppe && reviere.includes(x.gruppe.revier)).length;
    if (n) { const alt = Math.min(...A.teller.map(x => x.seit)); out.push({ typ: 'abholen', ausgabe: A.id, prio: Math.min(10, 2.5 + (jetzt - alt) / 30), text: n + '× fertig an der ' + A.name, icon: 'glocke_ui' }); }
  }
  for (const t of WELT.tische) if (reviere.includes(t.revier) && t.dreck && !t.gruppe) out.push({ typ: 'abraeumen', t, prio: 0.8 + (jetzt - (t.dreckSeit || jetzt)) / 60, text: t.id + ' abräumen', icon: 'wischtuch' });
  if (fuerSpieler) {
    for (const d of T.getraenke) if (d.selbst && d.status === 'offen') { out.push({ typ: 'getraenk', theke: d.theke, prio: 2.2, text: GERICHT[d.dish].name + ' machen', icon: 'getraenk', bild: speiseBild(d.dish) }); }   // B-049: Bild des Getränks im Chip
    for (const f of T.flecken) if (reviere.includes(revierVonPunkt(f.x, f.y))) out.push({ typ: 'fleck', f, prio: T.kontrolle ? 2 : 0.6, text: 'Fleck wischen', icon: 'wischtuch' });
    for (const x of T.spieler.tablett) { if (!out.some(o => o.typ === 'servieren' && o.g === x.gruppe)) out.push({ typ: 'servieren', g: x.gruppe, prio: 100, text: 'zu ' + x.gruppe.tisch + ' bringen', icon: 'kellner_tablett' }); }
  }
  return out.sort((a, b) => b.prio - a.prio);
}
function aufgabeAlsZiel(o) {
  switch (o.typ) {
    case 'platz': return { typ: 'gruppe', ref: o.g };
    case 'bestellen': case 'kassieren': case 'nachfragen': case 'servieren': return { typ: 'tisch', ref: o.g.tisch };
    case 'abholen': return { typ: 'ausgabe', ref: o.ausgabe };
    case 'abraeumen': return { typ: 'tisch', ref: o.t.id };
    case 'getraenk': return { typ: 'theke', ref: o.theke };
    case 'kasse': return { typ: 'theke', ref: revierTheke() };
    case 'fleck': return { typ: 'fleck', ref: o.f };
  }
}
function revierTheke() { const r = revierVonPunkt(T.spieler.x, T.spieler.y) || T.reviere[0] || 'piazza'; return r === 'cafe' ? 'cafe_theke' : 'piazza_theke'; }
function kollegenSchritt(dt) {
  for (const a of T.kollegen) {
    if (a.art === 'team') { if (!a.krank && !a.frei) teamSchritt(a, dt); continue; }
    if (a.art !== 'kellner') continue;
    if (a.krank) continue;
    const z = a.aktion;
    if (!z) {
      if ((a.warte = (a.warte || 0) - dt) > 0) continue;
      const liste = aufgabenFuer(a.reviere, false).filter(o => !T.kollegen.some(b => b !== a && b.aufgabe && gleicheAufgabe(b.aufgabe, o)));
      // erst servieren, was auf dem Tablett ist
      if (a.tablett.length) { const x = a.tablett[0]; if (x.gruppe.tisch && !['traurig', 'geht', 'weg'].includes(x.gruppe.zustand)) { a.aufgabe = { typ: 'servieren', g: x.gruppe }; starteZiel(a, { typ: 'tisch', ref: x.gruppe.tisch }); } else a.tablett.shift(); continue; }
      const o = liste.find(o => o.typ !== 'nachfragen' || o.g.kaese);
      if (!o) { a.warte = 0.6; continue; }
      if (o.typ === 'platz') { const tid = o.g.res && o.g.res.tisch && tischPasst(WELT.tischById[o.g.res.tisch], o.g.n) ? o.g.res.tisch : freierTischFuer(o.g.n, o.g.revier, T.uhr, null, false); if (!tid) { a.warte = 1; o.g.wartelist = true; continue; } o.g.kiTisch = tid; }
      a.aufgabe = o; starteZiel(a, aufgabeAlsZiel(o));
      continue;
    }
    if (!z.angekommen) { if (z.typ === 'gruppe' && !a.pfad.length && abst(a.x, a.y, z.ref.x, z.ref.y) > 24) a.pfad = weg(a.x, a.y, ...zielPunkt(z)); if (bewege(a, dt, a.tempo)) { z.angekommen = true; a.timer = 0; } continue; }
    a.timer += dt;
    let fertig = true;
    if (z.typ === 'gruppe') { const g = z.ref; if (g.zustand === 'wartet' && g.kiTisch) { const t = WELT.tischById[g.kiTisch]; if (tischPasst(t, g.n)) gruppeSetzen(g, t.id); } }
    else if (z.typ === 'tisch') { const t = WELT.tischById[z.ref]; fertig = amTisch(a, t, a.timer); if (fertig && Math.random() < a.fehler) { const g = t.gruppe; if (g) sterneAbzug(g, 0.5, 'kleiner Fehler'); } }
    else fertig = ankommen(a, z, a.timer);
    if (fertig) { a.aktion = null; a.aufgabe = null; a.warte = 0.3; }
  }
  // Putzen macht das Team (User-Wunsch 28.11.2026): Tische abräumen und Flecken wischen passiert von selbst
  if (T.diff.abraeumen === 'kollege' || T.alter === 'mini') {
    for (const t of WELT.tische) if (t.dreck && !t.gruppe && T.echt - (t.dreckSeit || 0) > 8) t.dreck = 0;
    if (T.flecken.length) T.flecken = T.flecken.filter(f => T.echt - (f.seit || 0) < 12);
  }
}
// ---------- Gäste retten (User-Wunsch 28.11.2026): Ist etwas schiefgegangen, kann man dem Tisch etwas schenken ----------
function rettbar(g) { return !!g && T.alter !== 'mini' && !(T.lernen && !T.lernen.kurz) && !g.gerettet && g.abzug.length > 0 && g.sterne < 5 && ['wartetEssen', 'isst', 'ueberlegt'].includes(g.zustand); }
function gastRetten(g, geschenk) {
  g.gerettet = true;
  if (geschenk.kosten) {
    if (T.rolle === 'manager') { T.sonstKosten = (T.sonstKosten || 0) + geschenk.kosten; kassenbuch('Geschenk für Tisch ' + g.tisch + ': ' + geschenk.name, -geschenk.kosten, 'sonst'); }
    else T.stats.trinkgeldMeins = Math.max(0, T.stats.trinkgeldMeins - geschenk.kosten);
  }
  g.sterne = Math.min(5, g.sterne + geschenk.sterne);
  blase(g, geschenk.danke); Ton.spiel(geschenk.kosten ? 'erfolg' : 'pling');
}
function gleicheAufgabe(a, b) { return a.typ === b.typ && (a.g === b.g && a.g || a.t === b.t && a.t || a.ausgabe === b.ausgabe && a.ausgabe); }
function teamHat(job, revier) { if (T.rolle !== 'manager') return true; return T.kollegen.some(a => a.job === job && !a.krank && (!revier || !a.reviere.length || a.reviere.includes(revier))); }
