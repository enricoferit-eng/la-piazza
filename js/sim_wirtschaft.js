'use strict';
// Wirtschaft: Preise und Nachfrage, Kosten, Tagesabschluss, Zufallsereignisse (Konzept Abschnitte 8 und 9).
function preisFaktor(id) {
  if (!T || T.rolle !== 'manager') return 1;
  const k = T.K; let f;
  if (T.alter === 'junior') f = { guenstig: 0.85, normal: 1, edel: 1.2 }[k.preisStufe] || 1;
  else f = k.preise[id] || 1;
  if (T.alter === 'profi' && k.mittagsAufschlag && T.uhr >= 11.5 * 60 && T.uhr < 14.5 * 60) f *= 1 + k.mittagsAufschlag;
  return Math.max(WARENANTEIL + 0.001, f);
}
// Gäste = Grundandrang × (Normalpreis / eigener Preis)^E × Ruf × Werbung
function nachfrageFaktor(rid) {
  const k = T.K, typen = GAESTETYPEN.filter(t => t.bereiche.includes(rid) && altersOk(t.ab));
  const karte = karteFuer(rid, 13 * 60); if (!karte.length) return 1;
  const pf = karte.reduce((s, d) => s + preisFaktor(d.id), 0) / karte.length;
  const E = typen.length ? typen.reduce((s, t) => s + t.E + (T.konkurrenzBis > k.tag ? 0.3 : 0), 0) / typen.length : 1;
  const ruf = rufFaktor();
  const werbung = 1 + (k.werbung || []).filter(w => w.bis >= k.tag && (!w.bereich || w.bereich === rid)).reduce((s, w) => s + w.wirkung, 0);
  const speisen = (1 + (k.rezepte || []).length * 0.05) * (k.upgrades.treuekarte ? 1.1 : 1) * (k.upgrades.musik ? 1.05 : 1);
  return Math.pow(1 / pf, E) * ruf * werbung * speisen;
}
function rufFaktor() { const r = T.K.ruf || [4]; const s = r.reduce((a, b) => a + b, 0) / r.length; return s <= 3 ? 0.8 : s >= 5 ? 1.2 : s < 4 ? 0.8 + (s - 3) * 0.2 : 1 + (s - 4) * 0.2; }
function offeneStundenSpanne() { let a = 24, b = 0; for (const r of T.alleReviere) for (const o of WELT.reviere[r].offen || []) { a = Math.min(a, o[0] + o[1] / 60); b = Math.max(b, o[2] + o[3] / 60); } return a < b ? [a, b] : [9, 18]; }
// Kassenbuch: jede Einnahme und Ausgabe des Tages mit Uhrzeit, damit man nachvollziehen kann, wo das Geld herkommt und hingeht
function kassenbuch(text, betrag, art) { if (!T) return; (T.kassenbuch = T.kassenbuch || []).push({ uhr: T.uhr, text, betrag: Math.round(betrag * 100) / 100, art: art || (betrag >= 0 ? 'ein' : 'aus') }); }
// Geld, das direkt vom Firmenkonto geht (Laden, Schulung): steht auch im Kassenbuch. Außerhalb eines Tages wird es für den nächsten Morgen gemerkt.
function kontoAusgabe(k, text, betrag) {
  if (k.rolle !== 'manager') return;
  if (typeof T !== 'undefined' && T && T.K === k && SPIEL.ansicht === 'spiel') kassenbuch(text, -betrag, 'kauf');
  else (k.vorBuch = k.vorBuch || []).push({ text, betrag: -betrag });
}
// ---------- Monatsabrechnung (User-Wunsch 28.11.2026) ----------
// Ein Spielmonat = 6 Spieltage. Löhne, Miete und Strom werden gesammelt und am Monatsende auf einmal bezahlt.
// Einnahmen, Ware, Werbung und Sonstiges gehen weiter jeden Abend aufs Konto.
const MONAT_TAGE = 6;
function neuerMonat() { return { tage: 0, einnahmen: 0, ware: 0, werbung: 0, sonst: 0, loehne: 0, miete: 0, strom: 0, gaeste: 0 }; }
function monatsRechnung(k) { const M = k.monat; return M ? M.loehne + M.miete + M.strom : 0; }
function monatlicherTeil(P) { return (P.loehne || 0) + (P.miete || 0) + (P.strom || 0); }
function monatsTagBuchen(k, kb, gaeste) {
  const M = k.monat = k.monat || neuerMonat(), P = kb.kostenPosten;
  M.tage++; M.einnahmen += kb.einnahmen; M.gaeste += gaeste;
  for (const f of ['ware', 'werbung', 'sonst', 'loehne', 'miete', 'strom']) M[f] += P[f] || 0;
}
// Am Monatsende: Rechnung bezahlen und Monat abschließen. Gibt die Zusammenfassung für den Feierabend zurück.
function monatAbschliessen(k, alter) {
  const M = k.monat || neuerMonat(), rechnung = M.loehne + M.miete + M.strom;
  k.konto -= rechnung; if (alter === 'junior') k.konto = Math.max(0, k.konto);
  const z = Object.assign({}, M, { nr: k.woche, rechnung, gewinn: Math.round(M.einnahmen - M.ware - M.werbung - M.sonst - rechnung), konto: k.konto });
  k.monate = (k.monate || []).concat([z]).slice(-6); k.monat = null;
  return z;
}
// Am Abend: den ganzen Tag im Kassen-Archiv speichern (letzte 14 Tage). Löhne, Miete und Strom stehen nur am Monatsende im Kassenbuch.
function kasseTagSpeichern(k, kb, monat) {
  T.uhr = Math.max(T.uhr, TAG.bis * 60);
  if (kb.liefer) kassenbuch('Lieferdienst (8 % vom Umsatz)', kb.liefer, 'ein');
  if (monat) { if (monat.loehne) kassenbuch('Monatsende: Löhne fürs Team', -monat.loehne, 'lohn'); if (monat.miete) kassenbuch('Monatsende: Miete', -monat.miete, 'fix'); if (monat.strom) kassenbuch('Monatsende: Strom', -monat.strom, 'fix'); }
  const kaeufe = (T.kassenbuch || []).filter(e => e.art === 'kauf').reduce((a, e) => a - e.betrag, 0);
  (k.kassenTage = k.kassenTage || []).push({ tag: k.tag, wochentag: k.wochentag, frueh: T.kontoFrueh, abend: k.konto, umsatz: Math.round(T.stats.umsatz), rechnungen: T.stats.rechnungen.length, gaeste: T.stats.gaeste, posten: kb.kostenPosten, liefer: kb.liefer, gewinn: kb.gewinn, kaeufe, buch: T.kassenbuch.slice() });
  k.kassenTage = k.kassenTage.slice(-14);
}
function managerTagesKosten() {
  const k = T.K, st = T.stats, alter = T.alter;
  let loehne = 0; const lohnListe = []; for (const p of k.team) { if (p.kranktag === k.tag) continue; const [a, b] = SCHICHTEN[p.schicht];
    // nur die Stunden, in denen der eigene Bereich wirklich offen ist (Mittagspause zählt nicht)
    const akt = T.kollegen.find(x => x.personId === p.id), bereiche = akt && akt.reviere && akt.reviere.length && p.job !== 'schichtleitung' && p.job !== 'social' ? akt.reviere : T.alleReviere;
    let viertel = 0; for (let m = Math.max(a, TAG.von) * 60; m < Math.min(b, TAG.bis) * 60; m += 15) if (bereiche.some(r => offenUm(r, m))) viertel++;
    const h = viertel / 4; const l = p.lohn * h * (alter === 'junior' ? 0.5 : 1); loehne += l; if (l > 0) lohnListe.push({ name: p.name, betrag: Math.round(l), stunden: Math.round(h * 10) / 10 }); }
  const strom = KOSTEN.strom + (WELT.saison === 'winter' && k.stufe >= 3 ? KOSTEN.stromWinterBubbles - (k.upgrades.heizung ? 30 : 0) : 0);
  const posten = { ware: Math.round(st.ware), loehne: Math.round(loehne), miete: KOSTEN.miete, strom: alter === 'junior' ? 0 : strom, werbung: Math.round(T.werbungHeute || 0), sonst: Math.round(T.sonstKosten || 0) };
  if (alter === 'junior') { posten.strom = 0; posten.sonst = 0; }
  const kosten = Object.values(posten).reduce((a, b) => a + b, 0);
  const liefer = k.upgrades.lieferdienst ? Math.round(st.umsatz * 0.08) : 0, ein = st.umsatz + liefer;
  return { kostenPosten: posten, lohnListe, kosten, einnahmen: Math.round(ein), liefer, gewinn: Math.round(ein - kosten) };
}

// ---------- Zufallsereignisse ----------
function planeEreignisse() {
  T.ereignisPlan = [];
  if (T.tutorial || T.nurKueche) return;
  const k = T.K, mini = T.alter === 'mini';
  let n = zufInt(...EREIGNISSE_PRO_TAG);
  const stapel = EREIGNISSE.filter(e => altersOk(e.ab) && (!e.nurRolle || e.nurRolle === T.rolle) && (!e.saison || e.saison === WELT.saison) && (!mini || e.harmlos) && (!e.nurMini || mini) && !(k.letzteEreignisse || []).includes(e.id) && (!e.bereich || T.alleReviere.includes(e.bereich)));
  let teuer = false;
  for (let i = 0; i < n && stapel.length; i++) {
    const s = stapel.reduce((a, e) => a + e.gewicht, 0); let r = Math.random() * s, e = stapel[0];
    for (const x of stapel) { r -= x.gewicht; if (r <= 0) { e = x; break; } }
    stapel.splice(stapel.indexOf(e), 1);
    if (e.teuer) { if (teuer) continue; teuer = true; }
    const zeit = { morgens: [9.2, 10.5], mittag: [11.8, 13.5], nachmittag: [14.5, 16.5], mitte: [12, 15], abend: [18, 21] }[e.zeit] || [10, 21];
    T.ereignisPlan.push({ e, uhr: zuf(...zeit) * 60 });
  }
  k.letzteEreignisse = T.ereignisPlan.map(x => x.e.id);
  T.ereignisPlan.sort((a, b) => a.uhr - b.uhr);
}
function ereignisseSchritt() {
  while (T.ereignisPlan.length && T.ereignisPlan[0].uhr <= T.uhr) { const { e } = T.ereignisPlan.shift(); ereignisStart(e); }
  if (T.stromAus && T.echt > T.stromAus) { T.stromAus = 0; meldung('Der Strom ist wieder da.', 'stern'); }
  if (T.kontrolleUm && T.uhr >= T.kontrolleUm) { T.kontrolleUm = 0; const sauber = T.flecken.length === 0 && !WELT.tische.some(t => t.dreck && !t.gruppe); if (sauber) { meldung('Kontrolle bestanden: alles sauber!', 'pokal'); T.stats.bonusSterne += 1; } else { meldung('Kontrolle: Es war nicht sauber. 100 € Strafe.', 'ausruf'); T.sonstKosten = (T.sonstKosten || 0) + 100; } T.kontrolle = false; }
}
function ereignisStart(e) {
  const dringend = ['ofen_kaputt', 'krank', 'angebot'].includes(e.id);
  const fertig = wahlIndex => ereignisWirkung(e, wahlIndex);
  if (dringend && e.wahl) Dialoge.ereignis(e, fertig); else { Dialoge.ereignisInfo(e); fertig(0); }
  if (T.rolle === 'manager') T.K.nachrichten.unshift({ titel: e.titel, text: e.text, tag: T.K.tag });
}
function ereignisWirkung(e, w) {
  switch (e.id) {
    case 'ofen_kaputt': if (w === 0) { T.sonstKosten = (T.sonstKosten || 0) + (T.rolle === 'manager' ? 120 : 0); if (T.rolle === 'manager') kassenbuch('Techniker für den Ofen', -120, 'sonst'); T.ofenKaputtBis = T.uhr + 15; meldung('Der Techniker kommt gleich.', 'zahnrad'); } else T.ofenKaputtBis = T.uhr + 60; break;
    case 'krank': { const p = wahl(T.K.team); if (p) { p.kranktag = T.K.tag; const a = T.kollegen.find(a => a.personId === p.id); if (a) a.krank = true; meldung(p.name + ' ist heute krank.', 'ausruf'); } break; }
    case 'lieferung': { const z = wahl(['mozzarella', 'tomaten', 'sahne', 'pilze', 'speck']); T.fehltZutat = { id: z, bis: T.uhr + 120 }; meldung(ZUTATEN[z] + (['tomaten', 'pilze'].includes(z) ? ' fehlen' : ' fehlt') + ' für 2 Stunden. Gerichte damit sind „aus“.', 'wecker'); break; }
    case 'bus': { const rid = T.alleReviere.includes('piazza') && offenUm('piazza', T.uhr) ? 'piazza' : T.alleReviere.find(r => offenUm(r, T.uhr)); if (rid) for (let i = 0; i < 3; i++) T.plan.unshift({ uhr: T.uhr + i * 2, revier: rid, meins: istMeinRevier(rid) || T.rolle === 'koch' }); break; }
    case 'geburtstag': { const rid = WELT.reviere.garten && !WELT.reviere.garten.zu && offenUm('garten', T.uhr + 30) ? 'garten' : 'piazza'; const g = { typ: GAESTETYPEN.find(t => t.id === 'geburtstag'), n: rid === 'piazza' ? 4 : 8 }; T.plan.unshift({ uhr: T.uhr + 20, revier: rid, meins: istMeinRevier(rid), res: { id: 'RG', name: 'Geburtstag', uhr: T.uhr + 20, personen: g.n, revier: rid, tisch: freierTischFuer(g.n, rid, T.uhr + 20, null, true), status: 'offen', daten: g } }); T.reservierungen.push(T.plan[0].res); T.plan.sort((a, b) => a.uhr - b.uhr); break; }
    case 'regen': { T.regenBis = T.uhr + 60; for (const g of T.gruppen) if (g.revier === 'garten' && ['liest', 'bestellen', 'wartetEssen', 'isst'].includes(g.zustand) && Math.random() < 0.5) { const t = freierTischFuer(g.n, 'piazza', T.uhr); if (t) { const alt = WELT.tischById[g.tisch]; alt.gruppe = null; alt.zustand = 'frei'; g.revier = 'piazza'; g.mitglieder.forEach(m => m.sitzt = false); gruppeSetzen(g, t); g.zustand = 'zumTisch'; } } break; }
    case 'feier': { if (!offenUm('cafe', T.uhr + 40)) break; const ts = WELT.tische.filter(t => t.privat); ts.forEach((t, i) => { const g = { typ: GAESTETYPEN.find(x => x.id === 'familie'), n: 8 }; const res = { id: 'RF' + i, name: wahl(GAST_NAMEN), uhr: T.uhr + 30 + i * 5, personen: 8, revier: 'cafe', tisch: t.id, status: 'offen', daten: g, privat: true }; T.reservierungen.push(res); T.plan.push({ uhr: res.uhr, revier: 'cafe', meins: istMeinRevier('cafe'), res }); }); T.plan.sort((a, b) => a.uhr - b.uhr); break; }
    case 'schnee': T.schnee = true; break;
    case 'strom': T.stromAus = T.echt + 30; break;
    case 'kontrolle': T.kontrolle = true; T.kontrolleUm = T.uhr + 60; for (let i = 0; i < 2; i++) { const r = wahl(T.reviere.length ? T.reviere : ['piazza']); const R = WELT.reviere[r]; const t = wahl(WELT.tische.filter(t => t.revier === r)); if (t) neuerFleck(t.stand[0] + zuf(-6, 6), t.stand[1] + zuf(-6, 6), 'boden'); } break;
    case 'bloggerin': T.bloggerinHeute = true; break;
    case 'angebot': if (w === 0) { T.sonstKosten = (T.sonstKosten || 0) - 40; kassenbuch('Günstig eingekauft (gespart)', 40, 'sonst'); meldung('Gut eingekauft: 40 € gespart.', 'handschlag'); } break;
    case 'vergessen': { const t = wahl(WELT.tische.filter(t => !t.gruppe && (T.reviere.includes(t.revier) || T.rolle !== 'kellner'))); if (t) t.vergessen = true; break; }
    case 'verschuettet': { const r = T.reviere[0] || 'piazza'; const t = wahl(WELT.tische.filter(t => t.revier === r)); if (t) neuerFleck(t.stand[0], t.stand[1] + 4, 'boden'); break; }
    case 'bild': T.stats.bonusSterne += 0.5; break;
  }
}
