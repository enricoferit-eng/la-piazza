'use strict';
// Spieltag und Gäste: Ankunft, Reservierungen, Warteliste, Platz, Bestellung, Essen, Bezahlen, Bewertung (Konzept Abschnitte 3, 5, 7, 10).
let T = null;            // der laufende Spieltag
let GERICHT = {};        // id -> Gericht oder Getränk
function baueGerichte() { GERICHT = {}; for (const d of SPEISEN.concat(NEUE_REZEPTE, PASS_REZEPTE)) GERICHT[d.id] = Object.assign({ art: 'speise' }, d); for (const d of GETRAENKE) GERICHT[d.id] = Object.assign({ art: 'getraenk', kat: 'getraenk' }, d); }

// ---------- Öffnungszeiten ----------
function offenUm(revierId, min) {
  const R = WELT.reviere[revierId]; if (!R || R.zu) return false;
  // Selbst geöffnet/geschlossen (User-Wunsch): gilt ab dem Moment bis Tagesende
  const m = T && T.manuell && T.manuell[revierId]; if (m && min >= m.ab) return m.auf;
  return planOffen(revierId, min);
}
function planOffen(revierId, min) { const R = WELT.reviere[revierId]; return !!R && !R.zu && R.offen.some(o => min >= o[0] * 60 + o[1] && min < o[2] * 60 + o[3]); }
// Restaurant jetzt öffnen oder schließen
function selbstOeffnen(rid, auf) {
  T.manuell = T.manuell || {}; T.manuell[rid] = { auf, ab: T.uhr };
  if (!auf) T.plan = T.plan.filter(p => p.revier !== rid || p.res);   // keine neuen Laufgäste mehr
  meldung(WELT.reviere[rid].name + (auf ? ' ist jetzt geöffnet.' : ' ist jetzt geschlossen. Wer drin ist, wird noch bedient.'), auf ? 'haus' : 'schloss');
}
function offeneMinuten(revierId) { let n = 0; for (let m = TAG.von * 60; m < TAG.bis * 60; m += 5) if (offenUm(revierId, m)) n += 5; return n; }
// Andrang über den Tag: Mittag und Abend sind Stoßzeiten, im Café der Nachmittag
function andrang(revierId, min) {
  const h = min / 60;
  if (revierId === 'cafe') return 0.7 + (h >= 14.5 && h < 17.5 ? 0.9 : 0) + (h < 11 ? 0.3 : 0);
  return 0.6 + (h >= 12 && h < 14 ? 1.0 : 0) + (h >= 18 && h < 21 ? 1.3 : 0);
}

// ---------- Menü je Bereich und Tageszeit ----------
function karteFuer(revierId, min) {
  const S = WELT.saison, K = T.K;
  const extra = (K.rezepte || []).map(id => GERICHT[id]).filter(Boolean);
  let liste = SPEISEN.concat(extra).filter(d => !d.saison || d.saison === S);
  if (revierId === 'cafe') liste = liste.filter(d => d.bereich === 'cafe');
  else if (revierId === 'garten' && S === 'winter') liste = liste.filter(d => d.bereich === 'raclette');
  else liste = liste.filter(d => d.bereich === 'piazza');
  liste = liste.filter(d => !istAus(d.id));
  if (revierId === 'cafe') { const h = min / 60; liste = liste.filter(d => !(h >= 11.5 && ['fruehstueck', 'muesli'].includes(d.id))); }
  return liste.map(d => GERICHT[d.id] || d);
}
function getraenkeFuer() { return GETRAENKE.filter(d => !d.saison || d.saison === WELT.saison).map(d => GERICHT[d.id]); }
function istAus(id) {
  const d = GERICHT[id]; if (!d) return true;
  if (T.aus[id] && T.aus[id] > T.uhr) return true;
  if (d.gruppe === 'pizza' && T.ofenKaputtBis > T.uhr) return true;
  if (d.kuchen && kuchenStuecke(d.kuchen) <= 0) return true;
  if (T.fehltZutat && T.fehltZutat.bis > T.uhr && (d.teile || []).includes(T.fehltZutat.id)) return true;
  return false;
}

// ---------- Tagesplan: wann kommen welche Gruppen ----------
function planeGaeste() {
  const A = ALTERSGRUPPEN[T.alter], D = T.diff, plan = [];
  const mod = T.geschichte && T.geschichte.mod || {};
  const reviereMitGaesten = T.rolle === 'kellner' ? Object.keys(WELT.reviere) : Object.keys(WELT.reviere);
  for (const rid of reviereMitGaesten) {
    const R = WELT.reviere[rid]; if (R.zu || !freiFuerKarriere(rid) || (T.rolle === 'manager' && !T.alleReviere.includes(rid))) continue;
    const meins = T.reviere.includes(rid) || (T.rolle === 'koch' && kuecheVonRevier(rid) === T.kueche) || T.rolle === 'manager';
    let n = D.gruppen * A.gaeste * (mod.gaeste || 1);
    if (T.tutorial) n = meins ? 0 : n * 0.2;
    else if (T.rolle === 'koch') n = meins ? n * 1.25 : n * 0.25;
    else if (T.rolle === 'kellner') n = meins ? n / Math.max(1, T.reviere.length * 0.75) : n * 0.3;
    else { n = n * nachfrageFaktor(rid) * (0.9 + (T.K.bekannt || 0.4) * 0.7) * 0.9 * (T.K.viral && T.K.viral.tag === T.K.tag ? 1 + T.K.viral.plus : 1);   // Manager: Preise, Ruf und Werbung bestimmen den Andrang
      const kap = teamKapazitaet(rid); (T.kapazitaet = T.kapazitaet || {})[rid] = kap; (T.nachfrage = T.nachfrage || {})[rid] = Math.round(n); n = Math.min(n, kap); }   // aber nur so viele, wie dein Team schafft
    n = Math.max(meins && !T.tutorial ? 2 : 0, Math.round(n * (T.tagesKarte ? 1.1 : 1)));
    planeFuer(plan, rid, n, TAG.von * 60, meins);
  }
  plan.sort((a, b) => a.uhr - b.uhr);
  reservierungenPlanen(plan);
}
// Wie viele Gruppen schafft das Team in diesem Bereich an einem Tag? Du allein schaffst wenig, jede Kellnerin und jeder Koch mehr.
// Gezählt wird pro offene Stunde: Service (du + Kellner) und Küche (du + Köche) – das Kleinere bestimmt, wie viele Gäste kommen.
function teamKapazitaet(rid) {
  const k = T.K, team = k.team.filter(p => p.kranktag !== k.tag), offen = T.alleReviere.filter(r => WELT.reviere[r] && !WELT.reviere[r].zu);
  const stunden = offeneMinuten(rid) / 60; if (!stunden) return 0;
  const imDienst = p => { const [a, b] = SCHICHTEN[p.schicht] || [9, 23]; let m = 0, o = 0; for (let x = TAG.von * 60; x < TAG.bis * 60; x += 15) if (offenUm(rid, x)) { o++; if (x >= a * 60 && x < b * 60) m++; } return o ? m / o : 0; };
  const anteil = 1 / Math.max(1, offen.length);
  let service = 0.8 * anteil, kueche = 0.6 * anteil, ri = 0;
  for (const p of team) {
    if (p.job === 'kellner') { const r = p.bereich && offen.includes(p.bereich) ? p.bereich : offen[ri++ % offen.length]; if (r === rid) service += imDienst(p); }
    else if (p.job === 'schichtleitung') service += 0.35 * anteil * imDienst(p);
  }
  // Köche, Barista, Spülkraft: gleiche Einteilung wie arbeitsplatzSetzen (Bereich aus dem Team-Reiter, sonst der Reihe nach)
  const platz = (p, nr) => p.bereich && offen.includes(p.bereich) ? p.bereich : offen[nr % offen.length];
  for (const job of ['koch', 'barista', 'spuele']) team.filter(p => p.job === job).forEach((p, nr) => {
    const b = platz(p, nr), kue = kuecheVonRevier(b), teilen = offen.filter(r => kuecheVonRevier(r) === kue).length || 1;
    if (job === 'barista') { if (b === rid) service += 0.35 * imDienst(p); if (b === 'cafe' && rid === 'cafe') kueche += 0.6 * imDienst(p); }
    else if (kue === kuecheVonRevier(rid)) kueche += (job === 'koch' ? 1.2 : 0.25) * imDienst(p) / teilen;
  });
  return Math.max(3, Math.round(stunden * Math.min(service, kueche)));
}
// Gruppen über die offenen Zeiten verteilen. Am Anfang langsam, damit man nicht überrannt wird.
function planeFuer(plan, rid, n, ab, meins) {
  {
    // Zeitpunkte nach Andrang verteilen
    const slots = []; let erst = null; for (let m = ab; m < TAG.bis * 60 - 45; m += 5) if (offenUm(rid, m) && offenUm(rid, m + 30)) { if (erst == null) erst = m; slots.push([m, andrang(rid, m) * klemm((m - erst) / 150, 0.06, 1)]); }
    if (!slots.length) return;
    const summe = slots.reduce((s, x) => s + x[1], 0);
    for (let i = 0; i < n; i++) {
      let r = Math.random() * summe, m = slots[0][0]; for (const [sm, w] of slots) { r -= w; if (r <= 0) { m = sm + Math.random() * 5; break; } }
      plan.push({ uhr: Math.max(m, slots[0][0] + 8), revier: rid, meins });
    }
    // Ruhiger Start: in den ersten zwei Stunden kommt höchstens alle 12 Minuten eine neue Gruppe
    const meine = plan.filter(p => p.revier === rid).sort((a, b) => a.uhr - b.uhr); let letzte = -99;
    for (const p of meine) { if (p.uhr < slots[0][0] + 120 && p.uhr - letzte < 12) p.uhr = letzte + 12; letzte = p.uhr; }
  }
}
function reservierungenPlanen(plan) {
  // Reservierungen (ab Junior, nicht im Tutorial): ein Teil der abendlichen Gäste in La Piazza und im Garten
  for (const p of plan) {
    const abends = p.uhr >= 17 * 60, rid = p.revier;
    const quote = (rid === 'garten' && WELT.saison === 'winter' ? 0.55 : rid === 'piazza' ? 0.3 : rid === 'garten' ? 0.2 : 0.05) * (T.mgr && T.mgr.upgrades.online_reservierung ? 1.2 : 1) * (T.schnee ? 1.3 : 1);
    p.reserviert = T.alter !== 'mini' && !T.tutorial && p.meins && T.frei.reservierung && (abends || rid === 'cafe') && Math.random() < quote;
  }
  T.plan = plan;
  // Busgruppe, Geburtstag usw. kommen über die Ereignisse dazu (sim_wirtschaft.js)
  T.reservierungen = [];
  for (const p of plan.filter(p => p.reserviert)) {
    const g = neueGruppenDaten(p.revier, p.uhr);
    const res = { id: 'R' + (T.reservierungen.length + 1), name: wahl(GAST_NAMEN), uhr: Math.round(p.uhr / 15) * 15, personen: g.n, revier: p.revier, tisch: null, status: 'offen', noShow: Math.random() < (T.mgr && T.mgr.upgrades.online_reservierung ? 0.05 : 0.1), daten: g };
    p.res = res; p.uhr = res.uhr + zuf(-5, 5);
    // Junior und Profi-Leicht: schon eingetragen. Profi Mittel/Schwer: kommen als Anruf, man trägt sie selbst ein.
    const selbst = T.alter === 'profi' && T.diffId !== 'leicht' && T.reviere.includes(p.revier) && T.rolle !== 'koch';
    if (selbst) { res.anrufUm = Math.max(TAG.von * 60 + 5, res.uhr - zuf(120, 300)); res.status = 'anfrage'; }
    else { res.tisch = freierTischFuer(res.personen, p.revier, res.uhr, null, true); }
    T.reservierungen.push(res);
  }
  T.plan.sort((a, b) => a.uhr - b.uhr);
}
function restTagPlanen(faktor) { const A = ALTERSGRUPPEN[T.alter]; for (const rid of Object.keys(WELT.reviere)) { const R = WELT.reviere[rid]; if (R.zu || (T.rolle === 'manager' && !T.alleReviere.includes(rid))) continue; const meins = T.reviere.includes(rid) || (T.rolle === 'koch' && kuecheVonRevier(rid) === T.kueche) || T.rolle === 'manager'; if (!meins) continue; const n = Math.round(T.diff.gruppen * A.gaeste * faktor * (T.rolle === 'manager' ? 0.5 : 1)); planeFuer(T.plan, rid, T.rolle === 'koch' ? Math.round(n * 1.4) : n, T.uhr + 10, true); } T.plan.sort((a, b) => a.uhr - b.uhr); }
function kuecheVonRevier(rid) { const R = WELT.reviere[rid]; return R ? R.kueche : null; }
function freiFuerKarriere(rid) {
  const R = WELT.reviere[rid];
  if (T.rolle === 'manager') return T.K.stufe >= R.frei;
  return true;   // Gäste kommen überall, nur das eigene Revier hängt von der Stufe ab
}
function neueGruppenDaten(rid, uhr) {
  const typen = GAESTETYPEN.filter(t => altersOk(t.ab) && t.bereiche.includes(rid === 'cafe' ? 'cafe' : rid) && (!t.nurSchwer || T.diffId === 'schwer'));
  const mod = T.geschichte && T.geschichte.mod || {};
  let typ = wahl(typen);
  if (mod.typ && Math.random() < 0.5) typ = GAESTETYPEN.find(t => t.id === mod.typ) || typ;
  if (typ.mittags && !(uhr >= 11.5 * 60 && uhr < 15 * 60)) typ = typen.find(t => t.id === 'paerchen') || typ;
  if (T.bloggerinHeute && !T.bloggerinDa && Math.random() < 0.15) { typ = GAESTETYPEN.find(t => t.id === 'bloggerin'); T.bloggerinDa = true; }
  let n = zufInt(typ.gruppe[0], typ.gruppe[1]);
  if (typ.gruppe[1] > 2 && rid !== 'garten') { const r = Math.random(); n = klemm(r < 0.25 ? 2 : r < 0.85 ? zufInt(3, 4) : zufInt(5, 6), typ.gruppe[0], typ.gruppe[1]); }
  if (rid === 'cafe') n = Math.min(n, 4);
  if (rid === 'garten' && WELT.saison === 'winter') n = Math.max(BUBBLE_AB_PERSONEN, Math.min(8, n + 3));
  if (rid === 'garten' && WELT.saison === 'sommer') n = Math.min(4, n);
  if (rid === 'piazza') n = Math.min(6, n);
  return { typ, n };
}
function altersOk(ab) { const o = ['mini', 'junior', 'profi']; return o.indexOf(T.alter) >= o.indexOf(ab); }

// ---------- Gruppen ----------
let gruppenZaehler = 0;
function neueGruppe(p) {
  const d = p.res ? p.res.daten : p.besonders ? besondereDaten(p.besonders) : neueGruppenDaten(p.revier, p.uhr);
  if (p.res && p.res.privat) d.n = 8;
  const U = KARTEN.umgebung, typ = d.typ, start = p.revier === 'cafe' ? U.gassenpunkt : U.strassenpunkt;
  const g = {
    id: 'g' + (++gruppenZaehler), typ, n: d.n, revier: p.revier, meins: p.meins, res: p.res || null, name: p.res ? p.res.name : T.schicht ? schichtGastName() : wahl(GAST_NAMEN),   // B-028: in der Schicht kein Name doppelt, kein „Rossi“
   
    x: start[0] + zuf(-40, 40), y: start[1], privat: !!(p.res && p.res.privat), pfad: [], zustand: 'kommt', tisch: null, sterne: 5, abzug: [],
    geduldT: 0, phase: '', gelb: false, rot: false, rotSeit: 0, hallo: false, begruesst: false, ankunft: T.uhr, wartezeitGenannt: false,
    wunsch: null, bestellt: null, geliefert: [], offen: [], getraenkeGeliefert: false, frage: false, lauwarm: 0, falsch: 0,
    tempo: typ.langsam ? 22 : 32, mitglieder: [], lieblings: null, sonder: [], timer: 0, stimmung: '',
  };
  const figs = mischen(typ.figuren);
  for (let i = 0; i < g.n; i++) { const f = figs[i % figs.length]; g.mitglieder.push({ fig: f, kind: ['junge', 'maedchen', 'kind_kappe'].includes(f), dx: (i % 3 - 1) * 7, dy: Math.floor(i / 3) * 6, x: g.x, y: g.y }); }
  if (typ.lieblingsgericht) g.lieblings = wahl(karteFuer(g.revier, T.uhr)).id;
  // Ziel: Empfang des Bereichs
  const E = WELT.reviere[g.revier].empfang;
  const wartePos = warteplatz(g.revier);
  g.pfad = weg(g.x, g.y, wartePos[0], wartePos[1]);
  T.gruppen.push(g);
  if (p.res) p.res.gruppe = g;
  if (p.besonders) besondereAngekommen(g, p.besonders);
  if (T.schicht) schichtNeueGruppe(g, p);
  return g;
}
function warteplatz(rid) {
  const E = WELT.reviere[rid].empfang, n = T.gruppen.filter(g => g.revier === rid && (g.zustand === 'wartet' || g.zustand === 'kommt')).length;
  const off = rid === 'piazza' ? [[0, 0], [-22, 6], [22, 6], [-10, 22], [12, 22]] : rid === 'garten' ? [[0, 0], [-18, -4], [18, -4], [0, -16]] : [[0, 0], [-20, 4], [20, 4], [40, 0], [-40, 0]];
  const o = off[n % off.length]; return naechsterFrei(E.x + o[0], E.y + o[1]);
}
function istMeinRevier(rid) { return T.rolle !== 'koch' && (T.reviere.includes(rid) || T.rolle === 'manager'); }
function geduldMax(g) {
  if (T.schicht) return schichtGeduldMax(g);
  const A = ALTERSGRUPPEN[T.alter];
  let p = T.diff.geduld * A.geduld * g.typ.geduld;
  if (istMeinRevier(g.revier) && T.rolle !== 'koch') p *= 1 + upLevel('ruhe') * 0.1;
  if (T.tutorial) p *= 3;
  if (T.mgr && T.mgr.upgrades.musik) p *= 1.1;
  return p;
}
function setzeZustand(g, z) {
  if (T.schicht && z !== g.zustand && WARTE_ZUSTAENDE.includes(g.zustand)) schichtGeduldWerten(g);   // sanfte Geduld: langes Warten kostet Sterne
  g.zustand = z; g.geduldT = 0; g.gelb = false; g.rot = false; g.rotSeit = 0;
  if (z === 'liest') g.timer = zuf(...(T.schicht ? SCHICHT.lesenSek : TAG.lesenSek));
  if (z === 'isst') g.timer = zuf(...(T.schicht ? SCHICHT.essenSek : TAG.essenSek)) * (g.typ.id === 'paerchen' ? 1.3 : 1);
}
function ueberlegtZeit(a, b) { return T.schicht ? zuf(...SCHICHT.ueberlegtSek) : zuf(a, b); }
const WARTE_ZUSTAENDE = ['wartet', 'bestellen', 'wartetEssen', 'zahlen'];
function sterneAbzug(g, n, grund) {
  if (n <= 0) return; g.sterne = Math.max(0, g.sterne - n); g.abzug.push(grund);
  if (T.alter === 'mini') g.sterne = Math.max(3, g.sterne);
}

// ---------- Bestellwunsch ----------
function machWunsch(g) {
  const karte = karteFuer(g.revier, T.uhr), dr = getraenkeFuer(), w = { speisen: [], getraenke: [], sonder: [] };
  const mod = T.geschichte && T.geschichte.mod || {};
  // Koch-Station des Spielers (Tageskarte und Geschichte bevorzugen)
  const bevorzugt = d => (T.tagesKarte && T.tagesKarte.includes(d.id) ? 3 : 1) * (mod.gruppe && d.gruppe === mod.gruppe ? 4 : 1) * (mod.lieblings === d.id ? 5 : 1) * (d.kosten ? 1.6 : 1);
  const ziehe = liste => { const s = liste.reduce((a, d) => a + bevorzugt(d), 0); let r = Math.random() * s; for (const d of liste) { r -= bevorzugt(d); if (r <= 0) return d; } return liste[0]; };
  if (g.revier === 'garten' && WELT.saison === 'winter') {
    const kinder = g.mitglieder.filter(m => m.kind).length, gross = g.n - kinder;
    const platte = ziehe(karte.filter(d => d.proPerson)); if (platte) w.speisen.push({ id: platte.id, personen: Math.max(1, gross) });
    if (kinder) { const kr = karte.find(d => d.id === 'kinder_raclette'); if (kr) w.speisen.push({ id: kr.id, personen: 1, menge: kinder }); }
    if (Math.random() < 0.35) { const ex = wahl(karte.filter(d => d.id === 'kuerbissuppe' || d.id === 'dessert_pfaennchen')); if (ex) w.speisen.push({ id: ex.id, personen: 1 }); }
  } else {
    const anzahl = g.revier === 'cafe' ? Math.max(1, Math.ceil(g.n * 0.8)) : g.n;
    for (let i = 0; i < anzahl; i++) {
      const m = g.mitglieder[i] || {};
      let pool = karte.filter(d => g.revier === 'cafe' || i % 3 === 2 ? true : d.kat !== 'dessert');
      if (m.kind) pool = karte.filter(d => d.kinder).length ? karte.filter(d => d.kinder) : pool;
      if (g.lieblings && i === 0) { const L = karte.find(d => d.id === g.lieblings); if (L) { w.speisen.push({ id: L.id, personen: 1, wer: i }); continue; } }
      if (!pool.length) continue;
      if (g.revier !== 'cafe') { const haupt = pool.filter(d => d.kat === 'haupt'); pool = haupt.length ? haupt : karte.filter(d => d.kat === 'haupt'); }
      w.speisen.push({ id: ziehe(pool).id, personen: 1, wer: i });
      // Manche nehmen vorher eine Vorspeise und hinterher ein Dessert (nicht im Café)
      if (g.revier !== 'cafe' && T.alter !== 'mini' && !T.tutorial && !T.schicht) {   // Schicht: ein Gericht pro Person
        const vor = karte.filter(d => d.kat === 'vorspeise'), des = karte.filter(d => d.kat === 'dessert');
        if (vor.length && !m.kind && Math.random() < 0.3) w.speisen.push({ id: ziehe(vor).id, personen: 1, wer: i });
        if (des.length && Math.random() < 0.35) w.speisen.push({ id: ziehe(des).id, personen: 1, wer: i });
      }
    }
  }
  besondereWunsch(g, w, karte);
  const nDr = Math.max(1, Math.ceil(g.n / 2));
  for (let i = 0; i < nDr; i++) { let pool = dr; if (g.revier === 'cafe' && T.uhr < 17 * 60) pool = dr.filter(d => ['kaffee', 'espresso', 'cappuccino', 'latte', 'kakao', 'tee', 'orangensaft', 'wasser', 'kinderpunsch', 'apfelschorle'].includes(d.id)); if (WELT.saison === 'sommer' && Math.random() < 0.3) pool = dr.filter(d => ['limo', 'eistee', 'apfelschorle', 'wasser', 'cola'].includes(d.id)); w.getraenke.push(wahl(pool).id); }
  // Sonderwünsche (Mittel selten, Schwer oft; Allergiker immer)
  if (g.typ.allergie) w.sonder.push(SONDERWUENSCHE.find(s => s.allergie));
  else if (T.frei.sonderwunsch && Math.random() < T.diff.sonderwunsch && T.alter !== 'mini') {
    const kandidaten = SONDERWUENSCHE.filter(s => !s.allergie && (!s.zutat || w.speisen.some(x => (GERICHT[x.id].teile || []).includes(s.zutat) || s.id === 'extra_kaese')));
    if (kandidaten.length) w.sonder.push(wahl(kandidaten));
  }
  // Wer bestellt was? Jede Person bekommt ihre eigenen Sachen (Kinder-Gerichte gehen an Kinder), damit man beim Servieren weiß, wer was bekommt
  const M = g.mitglieder || []; M.forEach(m => { m.bestellt = []; });
  if (M.length) {
    for (const sp of w.speisen) for (let q = 0; q < (sp.menge || 1); q++) {
      const kind = GERICHT[sp.id] && GERICHT[sp.id].kinder, ohne = M.filter(m => !m.bestellt.some(id => GERICHT[id].art !== 'getraenk'));
      const m = (sp.wer != null && M[sp.wer]) || (kind && ohne.find(m => m.kind)) || ohne.find(m => !kind || m.kind) || ohne[0] || M[q % M.length]; m.bestellt.push(sp.id);
    }
    w.getraenke.forEach((d, j) => M[Math.floor(j * M.length / w.getraenke.length)].bestellt.push(d));
  }
  M.forEach(m => { m.alles = m.bestellt.slice(); });
  // Bestellen wie im echten Restaurant (User-Wunsch 16.11.2026): erst Getränke bestellen, Getränke kommen.
  // Dann Vorspeise und Hauptgang zusammen bestellen: erst kommt die Vorspeise, wenn sie aufgegessen ist, der Hauptgang.
  // Danach wird Dessert bestellt, Dessert kommt, dann bezahlen. In der Einführung und bei Mini alles auf einmal.
  const gangVon = id => { const d = GERICHT[id]; return d.art === 'getraenk' ? 'getraenke' : d.kat === 'dessert' && T.alter === 'profi' ? 'dessert' : 'essen'; };
  const reihe = (T.tutorial || T.alter === 'mini' || T.schicht) ? ['alles'] : T.alter === 'junior' ? ['getraenke', 'essen'] : ['getraenke', 'essen', 'dessert'];   // Mittel: Getränke, dann alles Essen zusammen
  g.gaenge = reihe.map(name => ({ name, speisen: w.speisen.filter(sp => name === 'alles' || gangVon(sp.id) === name), getraenke: w.getraenke.filter(d => name === 'alles' || name === 'getraenke') }))
    .filter(k => k.speisen.length || k.getraenke.length);
  const ersterEssen = g.gaenge.find(k => k.speisen.length); g.gaenge.forEach(k => { k.sonder = k === ersterEssen ? w.sonder : []; });
  g.gangVon = gangVon; g.wunschVoll = w;
  empfehlungPlanen(g, w, karte);
  naechsterGang(g);
}
// Ein Gast fragt „Was empfiehlst du?“: sein Hauptgericht steht noch nicht fest. Zur Wahl stehen 1 passendes und 2 andere Gerichte.
function empfehlungPlanen(g, w, karte) {
  g.empfehlung = null;
  if (T.tutorial || (T.lernen && !T.lernen.kurz) || T.alter === 'mini' || T.rolle === 'koch' || g.besonders || Math.random() > EMPFEHLUNG_CHANCE) return;
  const haupt = karte.filter(d => d.kat === 'haupt' && !d.proPerson && !d.id.startsWith('kinder') && !istAus(d.id));
  const sp = mischen(w.speisen.filter(s => !s.menge && GERICHT[s.id] && GERICHT[s.id].kat === 'haupt' && !GERICHT[s.id].proPerson && !(g.mitglieder[s.wer] || {}).kind))[0];
  if (!sp) return;
  for (const h of mischen(EMPFEHLUNGEN)) {
    const ja = haupt.filter(h.passt), nein = haupt.filter(d => !h.passt(d) && !(h.keinAblenker || []).includes(d.id));   // genau eine passende Antwort
    if (!ja.length || nein.length < 2) continue;
    const richtig = h.passt(GERICHT[sp.id]) ? GERICHT[sp.id] : wahl(ja);
    const alt = sp.id, m = g.mitglieder.find(x => (x.alles || []).includes(alt));
    sp.id = richtig.id;
    if (m) for (const f of ['alles', 'bestellt']) { const i = (m[f] || []).indexOf(alt); if (i >= 0) m[f][i] = richtig.id; }
    g.empfehlung = { text: h.text, sp, wer: m || null, richtig: richtig.id, optionen: mischen([richtig.id].concat(mischen(nein).slice(0, 2).map(d => d.id))), offen: true };
    return;
  }
}
// Spieler hat ein Gericht empfohlen: Der Gast nimmt es (auch wenn es nicht passt). Passt es, gibt es mehr Trinkgeld und Sterne.
function empfehlungGewaehlt(g, id) {
  const E = g.empfehlung; if (!E) return; E.offen = false; E.gut = id === E.richtig;
  if (!E.gut) {
    const tausch = l => { const i = (l || []).indexOf(E.richtig); if (i >= 0) l[i] = id; };
    E.sp.id = id; if (E.wer) { tausch(E.wer.alles); tausch(E.wer.bestellt); tausch(E.wer.offen); }
  } else T.stats.bonusSterne += 1;
  blase(g, E.gut ? 'Super Idee, das nehme ich!' : 'Hm, na gut.');
  meldung(E.gut ? 'Perfekt, das passt!' : 'Hmm, nicht ganz – ' + GERICHT[E.richtig].name + ' wäre besser gewesen.', E.gut ? 'smiley_gruen' : 'smiley_gelb');
  Ton.spiel(E.gut ? 'erfolg' : 'tipp', E.gut ? 0.6 : 0.4);
}
function wunschListe(w) {   // [{id, menge, personen}]
  const m = {}; for (const s of w.speisen) { const k = s.id; m[k] = m[k] || { id: k, menge: 0, personen: s.personen }; m[k].menge += s.menge || 1; }
  for (const d of w.getraenke) { m[d] = m[d] || { id: d, menge: 0 }; m[d].menge++; }
  return Object.values(m);
}

// ---------- Tische ----------
function tischPasst(T_, n) { return T_.zustand === 'frei' && !T_.dreck && T_.plaetze + (T_.verbunden ? WELT.tischById[T_.verbunden].plaetze : 0) >= n; }
function freierTischFuer(n, rid, uhr, ausser, fuerReservierung) {
  const kand = WELT.tische.filter(t => t.revier === rid && (!t.privat || fuerReservierung === 'privat') && t.zustand === 'frei' && !t.dreck && t.plaetze >= n && (!t.reserv || fuerReservierung && !reservKonflikt(t, uhr)) && (!t.reservListe || !reservKonflikt(t, uhr)));
  if (rid === 'garten' && WELT.saison === 'winter') kand.sort((a, b) => a.plaetze - b.plaetze);
  else kand.sort((a, b) => (a.plaetze - n) - (b.plaetze - n) || abst(a.x, a.y, WELT.reviere[rid].empfang.x, WELT.reviere[rid].empfang.y) - abst(b.x, b.y, WELT.reviere[rid].empfang.x, WELT.reviere[rid].empfang.y));
  const t = kand.find(t => t !== ausser); if (!t) return null;
  if (fuerReservierung) { t.reservListe = t.reservListe || []; t.reservListe.push(uhr); }
  return t.id;
}
function reservKonflikt(t, uhr) { return (t.reservListe || []).some(u => Math.abs(u - uhr) < 120); }
// Gehört der Tisch gerade einer Reservierung, die bald kommt?
function tischReserviertFuer(t) { return T.reservierungen.find(r => r.tisch === t.id && (r.status === 'offen') && r.uhr - T.uhr < 60 && T.uhr - r.uhr < 15); }
function tischFarbe(t) {
  if (t.gruppe) { const g = t.gruppe; return ['bestellen', 'zahlen'].includes(g.zustand) || g.frage ? 'hilfe' : 'besetzt'; }
  if (t.dreck) return 'schmutzig';
  if (tischReserviertFuer(t)) return 'reserviert';
  return 'frei';
}

// ---------- Platz zuweisen ----------
function gruppeSetzen(g, tischId, zweiter) {
  const t = WELT.tischById[tischId]; if (!t) return false;
  const res = tischReserviertFuer(t);
  if (res && res.gruppe !== g) {
    // Spontane Gruppe an reservierten Tisch: −2 Sterne, wenn die Reservierung dann keinen Platz findet
    g.nimmtReservierung = res;
  }
  t.zustand = 'besetzt'; t.gruppe = g; g.tisch = t.id;
  if (zweiter) { const t2 = WELT.tischById[zweiter]; t2.zustand = 'besetzt'; t2.gruppe = g; t.verbunden = zweiter; g.tisch2 = zweiter; }
  if (t.dreck) sterneAbzug(g, 0.5, 'Tisch war schmutzig');
  if (g.res) g.res.status = 'da';
  g.wartelist = false;
  const sitze = t.sitze.concat(zweiter ? WELT.tischById[zweiter].sitze : []);
  g.mitglieder.forEach((m, i) => { const s = sitze[i % sitze.length]; m.sitz = s; m.pfad = weg(m.x, m.y, t.stand[0], t.stand[1]); });
  g.pfad = weg(g.x, g.y, t.stand[0], t.stand[1]);
  setzeZustand(g, 'zumTisch');
  if (T.schicht && BH > BW) T.kameraHin = { x: t.x, y: t.y, bis: performance.now() + 1500 };   // Hochformat: Kamera schwenkt kurz zum Tisch der Gruppe
  if (g.res && g.res.tisch && g.res.tisch !== tischId && T.alter !== 'mini') { /* falscher Tisch für Reservierung: kein Abzug, aber Hinweis */ }
  return true;
}

// ---------- Ablauf je Bild ----------
function gaesteSchritt(dt) {
  const minProSek = 60 / T.sekProStunde;
  // neue Ankünfte
  while (T.plan.length && T.plan[0].uhr <= T.uhr) {
    const p = T.plan.shift();
    if (p.res && p.res.noShow) { p.res.status = 'no_show'; continue; }
    if (p.res && p.res.status === 'anfrage') { p.res.status = 'verloren'; continue; }   // Anruf nicht angenommen
    if (!offenUm(p.revier, T.uhr)) continue;
    neueGruppe(p);
  }
  // Selbst geöffnet außerhalb der Zeiten: Laufgäste kommen trotzdem (etwa alle 20 Spielminuten, mehr bei Andrang)
  for (const [rid, m] of Object.entries(T.manuell || {})) {
    if (!m.auf || planOffen(rid, T.uhr) || T.uhr >= TAG.bis * 60 - 30 || T.tutorial) continue;
    if (Math.random() < dt * minProSek * andrang(rid, T.uhr) * 0.08 * (T.alter === 'mini' ? 0.5 : 1)) neueGruppe({ uhr: T.uhr, revier: rid, meins: T.reviere.includes(rid) || T.rolle === 'manager' });
  }
  if (T.nurKueche && !T.schicht) einfachNachschub();   // B-004: in der Schicht kommen die Gäste nur nach dem Schichtplan
  // Reservierungs-Anrufe
  for (const r of T.reservierungen) if (r.status === 'anfrage' && r.anrufUm <= T.uhr && !r.angerufen) { r.angerufen = true; meldung('Anruf: ' + r.name + ' möchte reservieren (' + r.personen + ' Personen, ' + uhrText(r.uhr) + ').', 'handy', () => Handy.oeffne('reservierungen')); Ton.spiel('pling'); }
  // No-Show: Nach 15 Spielminuten darf der Tisch frei werden
  for (const r of T.reservierungen) if (r.status === 'offen' && T.uhr > r.uhr + 15 && !r.gruppe) { r.status = 'no_show'; }
  for (const g of T.gruppen) gruppeSchritt(g, dt);
  T.gruppen = T.gruppen.filter(g => g.zustand !== 'weg');
}
function bewegeGruppe(g, dt) {
  // Anführer läuft den Pfad, die anderen folgen versetzt
  let ziel = g.pfad[0];
  if (ziel) { const d = abst(g.x, g.y, ziel[0], ziel[1]), s = g.tempo * dt; if (d <= s) { g.x = ziel[0]; g.y = ziel[1]; g.pfad.shift(); } else { g.x += (ziel[0] - g.x) / d * s; g.y += (ziel[1] - g.y) / d * s; } }
  g.mitglieder.forEach((m, i) => {
    if (m.sitzt) return;
    const tx = g.x + m.dx, ty = g.y + m.dy + i * 0.01; const d = abst(m.x, m.y, tx, ty);
    if (d > 0.5) { const s = Math.min(d, (g.tempo + 10) * dt); m.x += (tx - m.x) / d * s; m.y += (ty - m.y) / d * s; m.laeuft = true; } else m.laeuft = false;
  });
  return !g.pfad.length;
}
function gruppeSchritt(g, dt) {
  const mini = T.alter === 'mini';
  if (WARTE_ZUSTAENDE.includes(g.zustand) && !(T.lernen && g.meins) && (!T.schicht || schichtGeduldLaeuft(g))) {   // B-003: solange Luigi kocht, steht die Geduld
    let rate = 1; if (g.wartelist && g.wartezeitGenannt) rate = 0.6; if (T.stromAus) rate = 0.5;
    // Kein Zeitdruck (User-Wunsch): Die Wartezeit wird nur gezählt, damit Aufgaben sortiert werden. Niemand geht, kein Abzug.
    g.geduldT += dt * rate;
  }
  switch (g.zustand) {
    case 'kommt': if (bewegeGruppe(g, dt)) setzeZustand(g, 'wartet'); break;
    case 'wartet': bewegeGruppe(g, dt);
      // Gäste setzen sich nach ein paar Sekunden selbst an einen freien Tisch (User-Wunsch: nicht jeden begleiten müssen). In der Einführung nicht.
      if (!g.tisch && !T.lernen && T.rolle !== 'koch' && !g.kiTisch) {
        g.wartetSeit = g.wartetSeit || T.echt;
        if (T.echt - g.wartetSeit > 3) {
          const tid = g.res && g.res.tisch && tischPasst(WELT.tischById[g.res.tisch], g.n) ? g.res.tisch : freierTischFuer(g.n, g.revier, T.uhr, null, false);
          if (tid) { gruppeSetzen(g, tid); if (!T.selbstGesetztGesagt) { T.selbstGesetztGesagt = true; meldung('Gäste suchen sich auch selbst einen Tisch. Begleiten geht schneller.', 'handschlag'); } }
          else g.wartetSeit = T.echt - 4;   // gleich nochmal schauen
        }
      }
      // Schicht: Wartet eine Gruppe ohne Tisch so lange, dass sie rot wird, kommt einmal der Dialog „kein passender Tisch frei“
      // B-010: nicht während Minispiel oder Kochfenster, alle wartenden Gruppen in einem Dialog, höchstens alle 60 Spielsekunden
      if (T.schicht && !T.nurKueche && g.meins && !g.tisch && !g.kiTisch && !g.loesungGezeigt && g.geduldT >= geduldMax(g) && $('#dialog').hidden && !Handy.offen && !Kochen.offen && !Zubereitung.offen && $('#kochen').hidden && T.echt - (T.keinPlatzT || -999) >= 60) {
        const gs = T.gruppen.filter(x => x.meins && !x.tisch && !x.kiTisch && x.zustand === g.zustand && x.geduldT >= geduldMax(x)); gs.forEach(x => { x.loesungGezeigt = true; }); T.keinPlatzT = T.echt; Dialoge.keinPlatzSchicht(gs);
      }
      break;
    case 'zumTisch': {
      const fertig = bewegeGruppe(g, dt);
      if (fertig) { g.mitglieder.forEach(m => { m.sitzt = true; m.x = m.sitz[0]; m.y = m.sitz[1]; }); setzeZustand(g, 'liest'); }
      break;
    }
    case 'liest': g.timer -= dt; if (g.timer <= 0) { machWunsch(g); setzeZustand(g, 'bestellen'); } break;
    case 'bestellen': break;
    case 'wartetEssen':
      if (g.hauptBon && g.bestellt && !g.offen.some(id => GERICHT[id].kat === 'vorspeise')) { setzeZustand(g, 'isst'); g.isstGang = 'vorspeise'; g.timer *= GANG_ESSEN.vorspeise; g.essMax = g.timer; }   // Vorspeise ist da
      else if (alleGeliefert(g)) { if (g.gang === 'getraenke') { setzeZustand(g, 'ueberlegt'); g.timer = ueberlegtZeit(8, 14); } else { setzeZustand(g, 'isst'); g.isstGang = g.gang; g.timer *= GANG_ESSEN[g.gang] || 1; g.essMax = g.timer; } }
      break;
    case 'ueberlegt': g.timer -= dt; if (g.timer <= 0) { if (!g.zumZahlen && naechsterGang(g)) setzeZustand(g, 'bestellen'); else { g.frage = false; setzeZustand(g, 'zahlen'); } } break;   // zwischen den Gängen
    case 'isst': g.timer -= dt;
      if (g.revier === 'garten' && WELT.saison === 'winter' && !g.kaeseGehabt && g.timer < 12) { g.kaeseGehabt = true; g.kaese = T.echt; }
      if (g.timer <= 0 && !g.kaese) {
        g.frage = false; g.mitglieder.forEach(m => { m.teller = (m.teller || []).filter(id => GERICHT[id].art === 'getraenk'); });   // leer gegessen, Teller weg
        if (g.hauptBon) { const h = g.hauptBon; g.hauptBon = null; if (g.zustand !== 'traurig') neuerBon(g, h.speisen, h.notiz); setzeZustand(g, 'wartetEssen'); }   // Vorspeise aufgegessen: Hauptgang abrufen
        else if (g.gaenge && g.gaenge.length) { setzeZustand(g, 'ueberlegt'); g.timer = ueberlegtZeit(8, 14); }
        else { setzeZustand(g, 'ueberlegt'); g.timer = ueberlegtZeit(5, 9); g.gaenge = []; g.zumZahlen = true; }   // satt, kurz sitzen bleiben, dann zahlen
      } break;
    case 'zahlen': break;
    case 'geht': case 'traurig': {
      if (bewegeGruppe(g, dt)) g.zustand = 'weg'; break;
    }
  }
  // Kind verschüttet etwas (Familie)
  if (g.typ.kinder && g.zustand === 'isst' && !g.verschuettet && Math.random() < dt * 0.01) { g.verschuettet = true; neuerFleck(g.mitglieder[0].x + 6, g.mitglieder[0].y + 8, 'tisch'); }
}
// Nächsten Gang zum Bestellen vorbereiten: Wunsch und Blasen zeigen nur diesen Gang
function naechsterGang(g) {
  const k = g.gaenge.shift(); if (!k) return false;
  g.gang = k.name; g.wunsch = { speisen: k.speisen, getraenke: k.getraenke, sonder: k.sonder };
  for (const m of g.mitglieder) { m.bestellt = (m.alles || []).filter(id => k.name === 'alles' || g.gangVon(id) === k.name); m.offen = m.bestellt.slice(); }
  return true;
}
const GANG_ESSEN = { vorspeise: 0.55, essen: 1, dessert: 0.55, alles: 1 };
function alleGeliefert(g) { return g.offen.length === 0 && g.bestellt; }
function gruppeVerlassen(g, traurig) {
  const t = WELT.tischById[g.tisch];
  if (t) { t.zustand = 'frei'; t.gruppe = null; t.dreck = traurig && !g.bestellt ? 0 : 1; if (t.verbunden) { const t2 = WELT.tischById[t.verbunden]; t2.zustand = 'frei'; t2.gruppe = null; t2.dreck = t.dreck; t.verbunden = null; } if (t.dreck) t.dreckSeit = T.echt; }
  g.mitglieder.forEach(m => { m.sitzt = false; });
  const U = KARTEN.umgebung, raus = g.revier === 'cafe' ? [U.gassenpunkt[0] + zuf(-40, 120), U.gassenpunkt[1]] : [U.strassenpunkt[0] + zuf(-80, 80), U.strassenpunkt[1] + 10]; g.pfad = weg(g.x, g.y, raus[0], raus[1]);
  if (g.nimmtReservierung && g.nimmtReservierung.status === 'offen') { /* Reservierung wartet noch */ }
}
function gehtTraurig(g) {
  besondereAuswerten(g, false);
  g.zustand = 'traurig'; g.stimmung = 'traurig';
  const t = WELT.tischById[g.tisch]; if (t) { t.gruppe = null; t.zustand = 'frei'; if (g.bestellt) t.dreck = 1; if (t.verbunden) { WELT.tischById[t.verbunden].zustand = 'frei'; WELT.tischById[t.verbunden].gruppe = null; t.verbunden = null; } }
  g.mitglieder.forEach(m => { m.sitzt = false; });
  const U = KARTEN.umgebung, raus = g.revier === 'cafe' ? U.gassenpunkt : U.strassenpunkt; g.pfad = weg(g.x, g.y, raus[0], raus[1] + 6);
  // Bons dieser Gruppe zurückziehen
  for (const b of T.bons) if (b.gruppe === g) b.storniert = true;
  if (g.meins || T.rolle === 'manager') { T.stats.verloren++; T.stats.sterne.push(Math.min(1, g.sterne)); bewertungSchreiben(g, true); }
  if (g.meins) meldung(g.n > 1 ? 'Eine Gruppe ist traurig gegangen.' : 'Ein Gast ist traurig gegangen.', 'smiley_rot');
}
function bewertungSchreiben(g, traurig) {
  const s = traurig ? 1 : Math.max(1, Math.round(g.sterne));
  const gut = ['Sehr lecker und freundlich!', 'Wir kommen wieder.', 'Tolles Essen, schnelle Bedienung.', 'Gemütlich und lecker.', 'Super Service!'], mittel = ['Ganz okay.', 'Lecker, aber etwas langsam.', 'Nett, aber wir mussten warten.'];
  const grund = g.abzug[0];
  const text = traurig ? 'Wir haben ewig gewartet und sind gegangen.' : s >= 5 ? wahl(gut) : s >= 4 ? wahl(gut.concat(mittel)) : grund === 'musste lange warten' ? 'Leider musste ich lange warten.' : grund ? 'Leider: ' + grund + '.' : wahl(mittel);
  const b = { name: g.name.charAt(0) + '.', sterne: s, text, tag: T.K.tag, revier: g.revier };
  T.K.bewertungen = (T.K.bewertungen || []).concat([b]).slice(-40);
}
function gruppeFertig(g) {
  besondereAuswerten(g, true);
  if (!g.besonders && g.sterne >= 4 && (g.meins || T.rolle === 'manager')) albumSticker('gaeste', g.typ.id);
  if (g.meins || T.rolle === 'manager') bewertungSchreiben(g, false);
  // Bewertung beim Gehen
  if (g.bloggerinDoppelt || g.typ.doppelt) T.stats.sterne.push(g.sterne);
  if (g.meins || T.rolle === 'manager' || (T.rolle === 'koch' && kuecheVonRevier(g.revier) === T.kueche)) { T.stats.sterne.push(g.sterne); T.stats.gaeste += g.n; T.stats.gruppen++; }
  g.zustand = 'geht'; g.stimmung = g.sterne >= 4 ? 'froh' : '';
  geschirrZurueck(g); g.fertigBezahlt = true;
  gruppeVerlassen(g, false);
  if (g.nimmtReservierung && g.nimmtReservierung.status === 'offen' && g.nimmtReservierung.gruppe && g.nimmtReservierung.gruppe.zustand === 'traurig') sterneAbzug(g, 2, 'Reservierung hatte keinen Platz');
}

// ---------- Flecken ----------
function neuerFleck(x, y, art) { T.flecken.push({ id: 'f' + Math.random().toString(36).slice(2, 7), x, y, art, seit: T.echt }); }

// EINFACH: Es soll immer genug zu kochen geben, aber nicht zu viel. Kommen zu wenige Bestellungen, kommen sofort neue Gäste.
function einfachNachschub() {
  if (T.tutorial || T.lernen || T.uhr >= TAG.bis * 60 - 40 || T.echt - (T.nachschubT || -99) < 5) return;
  const offen = T.bons.reduce((a, b) => a + (b.storniert ? 0 : b.posten.filter(p => p.status !== 'fertig').length), 0);
  const unterwegs = T.gruppen.filter(g => ['kommt', 'wartet', 'zumTisch', 'liest', 'bestellen'].includes(g.zustand)).reduce((a, g) => a + g.n * 0.5, 0);
  const ziel = 4 + Math.min(3, Math.floor(levelVon(T.K) / 3));
  if (offen + unterwegs >= ziel) return;
  const rid = T.alleReviere.find(r => offenUm(r, T.uhr) && WELT.tische.some(t => t.revier === r && !t.gruppe && t.plaetze >= 2));
  if (!rid) return;
  T.nachschubT = T.echt; neueGruppe({ uhr: T.uhr, revier: rid, meins: true });
}
