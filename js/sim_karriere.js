'use strict';
// Konten, Karrieren, Woche, Zahltag, Lohn, Beförderung, Upgrade-Laden (Konzept Abschnitte 10, 11, 13).
const SPIEL = { profil: null, rolle: null, karriereId: null, ansicht: 'menu', tempo: +((/[?&]tempo=(\d+)/.exec(location.search) || [])[1] || 1) };   // tempo nur für Tests
const ROLLEN = { koch: 'Koch', kellner: 'Kellner', manager: 'Chef' };
const ROLLEN_TEXT = { kellner: 'Begrüße Gäste, nimm Bestellungen mit dem Handy auf, serviere und kassiere.', koch: 'Koche in der Küche Pizza, Pasta, Kuchen und Raclette.', manager: 'Fang ganz allein an und bau dein eigenes Restaurant auf: Personal, Werbung, Preise.' };
const ROLLEN_BILD = { koch: 'ui/kochmuetze', kellner: 'ui/kellner_tablett', manager: 'ui/manager' };

// ---------- Konten (auf dem Gerät; mit Konten-Server später sicherbar) ----------
function alleProfile() {
  // B-018: kaputter Spielstand: Rohtext sichern (lp_la_piazza_profile_kaputt), dann leer anfangen; kaputte Einträge weglassen
  let roh = null, l; try { roh = localStorage.getItem(SPEICHER_KEY + '_profile'); } catch (e) {}
  try { l = roh == null ? [] : JSON.parse(roh); } catch (e) { l = null; }
  if (!Array.isArray(l)) { try { localStorage.setItem(SPEICHER_KEY + '_profile_kaputt', roh); } catch (e) {} l = []; }
  return l.filter(p => p && typeof p === 'object' && !Array.isArray(p)).map(profilMigrieren).filter(p => Array.isArray(p.karrieren));
}
function profilMigrieren(p) {
  if (!Array.isArray(p.karrieren)) p.karrieren = Object.values(p.karrieren || {}).filter(k => k && (k.tag > 1 || k.tutorialFertig)).map(k => Object.assign({ id: 'k' + Math.random().toString(36).slice(2, 9) }, k));
  // B-018: fehlende Felder einer Karriere mit den Werten einer neuen Karriere auffüllen
  p.karrieren = p.karrieren.filter(k => k && typeof k === 'object');
  for (const k of p.karrieren) { const neu = karriereNeu(k.rolle || 'manager', p.alter); for (const f of Object.keys(neu)) if (k[f] === undefined) k[f] = neu[f]; }
  return p;
}
function speichereProfile(l) { Speicher.schreib('profile', l); }
function profilSpeichern() { if (!SPIEL.profil) return; const l = alleProfile(), i = l.findIndex(p => p.id === SPIEL.profil.id); if (i >= 0) l[i] = SPIEL.profil; else l.push(SPIEL.profil); speichereProfile(l); Speicher.schreib('aktiv', SPIEL.profil.id); }
function neuesProfil(name, figur, alter, gast) {
  return { id: 'p' + Date.now().toString(36), name, figur, alter, gast: !!gast, login: code(6), geheim: code(4), erstellt: Date.now(), karrieren: [] };
}
function karriereNeu(rolle, alter) {
  const K = { id: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), rolle, erstellt: Date.now(), stufe: 1, guteWochen: 0, schwierigkeit: alter === 'mini' ? 'leicht' : START_SCHWIERIGKEIT[alter], tag: 1, wochentag: 0, woche: 1, muenzen: 0,
    tageslohn: TAGESLOHN[rolle] ? TAGESLOHN[rolle][0] : 0, upgrades: {}, rezepte: [], wochenLog: [], serie3: 0, schwererVorschlag: false, letzteVerhandlung: 0, tutorialFertig: false, stufenTag: 1, angebot: null, vitrine: null, letzteEreignisse: [] };
  if (rolle === 'manager') Object.assign(K, { konto: FIRMENKONTO_START[alter === 'mini' ? 'junior' : alter], team: [], werbung: [], preise: {}, preisStufe: 'normal', mittagsAufschlag: 0,
    verlauf: [], ruf: [4, 4, 4], bekannt: 0.4, nachrichten: [], bewerber: [], speisen: [], bubbleStartSaison: '', lieferantBis: 0, gehaltsWunsch: 0 });
  return K;
}
function personNeu(job, name, schicht, alter, i) {
  const J = JOBS[job], w = () => zufInt(2, 5);
  const p = { id: 'm' + Math.random().toString(36).slice(2, 8), job, name: name || wahl(BEWERBER_NAMEN), schicht: schicht || 'beides', tempo: w(), genauigkeit: w(), freundlich: w(), zuverlaessig: w(), motivation: 0.8, nullTage: 0, neinGesagt: 0, fig: wahl(J.figur), seitWoche: 1 };
  p.lohn = Math.round((J.lohn[0] + (J.lohn[1] - J.lohn[0]) * ((p.tempo + p.genauigkeit + p.freundlich + p.zuverlaessig) / 20)) * 10) / 10;
  if (alter === 'junior') { p.lohn = Math.round(p.lohn); p.motivation = 1; }
  return p;
}
function K() { return SPIEL.profil && SPIEL.profil.karrieren.find(k => k.id === SPIEL.karriereId) || null; }
function karriereWaehlen(k) { SPIEL.karriereId = k.id; SPIEL.rolle = k.rolle; SPIEL.profil.letzteKarriere = k.id; }
function karriereAnlegen(rolle) { const k = karriereNeu(rolle, SPIEL.profil.alter); SPIEL.profil.karrieren.push(k); karriereWaehlen(k); profilSpeichern(); return k; }
function upLevel(id) { const k = T ? T.K : K(); return k && k.upgrades ? k.upgrades[id] || 0 : 0; }
function hatUp(id) { return upLevel(id) > 0; }
function schwierigkeitVon(k = K()) { return START_SCHWIERIGKEIT[SPIEL.profil.alter] || 'mittel'; }   // eine Wahl: Spielart = Schwierigkeit
function stufenName(rolle, stufe) { return STUFEN[rolle][stufe - 1]; }
// Level: Jede zufriedene Gästegruppe bringt Sterne. Genug Sterne = nächstes Level mit neuen Bereichen und Aufgaben.
// 15 Level (User-Wunsch 16.11.2026): mit jedem Level wird im Laden etwas Neues frei. Die alten 5 Stufen (Bereiche, Aufgaben) hängen am Level.
// Level (User-Wunsch 17.11.2026): Nach der Einführung bist du Level 2, danach geht es Schritt für Schritt weiter, damit man Fortschritt sieht.
const LEVEL_STERNE = [0, 8, 20, 35, 55, 77, 103, 132, 165, 202, 242, 286, 334, 385, 440, 499, 561, 627, 697, 770, 847, 928, 1012, 1100, 1192];   // B-025: Anfang 0, 8, 20, 35, 55; spätere Abstände im gleichen Verhältnis (55 / 150) verkleinert
// Handy-Funktionen werden nach und nach freigeschaltet. Beim ersten Öffnen erklärt Nonna kurz, was man da macht.
const FUNKTION_AB = { tischplan: 1, restaurant: 2, nachrichten: 2, laden: 2, team: 3, bewerber: 3, album: 4, bewertungen: 4, kasse: 5, werbung: 6, preise: 7 };
const FUNKTION_NAME = { tischplan: 'Tischplan', restaurant: 'Öffnen und Schließen', nachrichten: 'Nachrichten', laden: 'Laden', team: 'Team', bewerber: 'Bewerber', album: 'Sammelalbum', bewertungen: 'Bewertungen', kasse: 'Kasse', werbung: 'Werbung', preise: 'Preise' };
const NUR_SCHWER = ['werbung', 'preise', 'kasse'];   // Mittel: ohne Werbung, Preise, Kasse
function funktionGibt(id) { const a = SPIEL.profil ? SPIEL.profil.alter : 'profi'; return a !== 'mini' && (a === 'profi' || !NUR_SCHWER.includes(id)); }
function funktionFrei(id, k = K()) { return funktionGibt(id) && levelVon(k) >= (FUNKTION_AB[id] || 1); }
const MAX_LEVEL = LEVEL_STERNE.length;
const STUFE_AB_LEVEL = [1, 4, 7, 10, 13];
function levelVon(k) { const s = k.sterneGesamt || 0; let l = 1; while (l < MAX_LEVEL && s >= LEVEL_STERNE[l]) l++; return Math.max(l, levelFuerStufe(k.stufe || 1)); }
function stufeVonLevel(l) { let s = 1; while (s < 5 && l >= STUFE_AB_LEVEL[s]) s++; return s; }
function levelFuerStufe(s) { return STUFE_AB_LEVEL[Math.max(1, Math.min(5, s || 1)) - 1]; }
function levelInfo(k) { const s = k.sterneGesamt || 0, l = levelVon(k); if (l >= MAX_LEVEL) return { anteil: 1, text: Math.round(s) + ' ★ · höchstes Level' }; const von = LEVEL_STERNE[l - 1], bis = LEVEL_STERNE[l]; return { anteil: klemm((s - von) / (bis - von), 0, 1), text: Math.round(s) + ' / ' + bis + ' ★ bis Level ' + (l + 1) }; }

// ---------- Laden (User-Wunsch 16.11.2026): Upgrades mit Stufen, je Level freigeschaltet; Möbel; Rezepte nur von der echten Karte ----------
// Eintrag: { u, stufe, max, preis, ab (Level für die nächste Stufe), frei (jetzt kaufbar), rezept? }
const UNNOETIG_IM_LADEN = ['spuelmaschine', 'spray'];
function ladenListe(k = K()) {
  const p = SPIEL.profil, rolle = k.rolle, alter = p.alter, lv = levelVon(k);
  if (alter === 'mini') return MINI_LADEN.filter(u => !u.rolle || u.rolle === rolle).map(u => ({ u, stufe: k.upgrades[u.id] || 0, max: 1, preis: (k.upgrades[u.id] || 0) ? null : u.preise[0], ab: 1, frei: true }));
  const out = [];
  for (const u of LADEN[rolle] || []) {
    if (u.rezepte) continue;
    if (UNNOETIG_IM_LADEN.includes(u.id) && !(k.upgrades[u.id] > 0)) continue;   // Putzen macht jetzt das Team (28.11.2026)
    const st = k.upgrades[u.id] || 0, max = u.mehrfach ? 99 : u.preise.length, ab = (u.ab || [1])[Math.min(st, (u.ab || [1]).length - 1)];
    let preis = st < max ? u.preise[Math.min(st, u.preise.length - 1)] : null;
    if (preis && k.angebot && k.angebot.id === u.id && k.angebot.woche === k.woche) preis = Math.round(preis * (1 - ANGEBOT_DER_WOCHE_RABATT));
    if (preis && k.gutschein && !u.mehrfach) preis = Math.round(preis * k.gutschein);
    out.push({ u, stufe: st, max, preis, ab, frei: lv >= ab });
  }
  return out;
}
function rezeptListe(k = K()) {
  const lv = levelVon(k);
  return NEUE_REZEPTE.filter(r => !r.saison || r.saison === heutigeSaison()).map(r => ({ u: { id: 'rezept_' + r.id, name: r.name }, rezept: r, stufe: k.rezepte.includes(r.id) ? 1 : 0, max: 1, preis: k.rezepte.includes(r.id) ? null : r.kosten, ab: r.ab || 1, frei: lv >= (r.ab || 1) }));
}
function rezepteFuer(k = K()) { return rezeptListe(k).filter(e => e.frei).map(e => e.rezept); }
// Was wird zwischen zwei Leveln neu im Laden? (für die Level-Meldung am Abend)
function ladenNeuBei(k, von, bis) {
  const namen = [];
  for (const u of (LADEN[k.rolle] || []).filter(u => !UNNOETIG_IM_LADEN.includes(u.id))) (u.ab || [1]).forEach((a, i) => { if (a > von && a <= bis) namen.push(u.name + (i ? ' (Stufe ' + (i + 1) + ')' : '')); });
  for (const r of NEUE_REZEPTE) if ((r.ab || 1) > von && (r.ab || 1) <= bis) namen.push(r.name);
  return namen;
}
function kaufen(k, eintrag) {
  const geldFeld = k.rolle === 'manager' ? 'konto' : 'muenzen';
  if (eintrag.preis == null || !eintrag.frei || k[geldFeld] < eintrag.preis) return false;
  k[geldFeld] -= eintrag.preis;
  kontoAusgabe(k, 'Laden: ' + (eintrag.rezept ? 'Rezept ' + eintrag.rezept.name : eintrag.u.name), eintrag.preis);
  if (eintrag.rezept) k.rezepte.push(eintrag.rezept.id);
  else { const u = eintrag.u; if (k.gutschein && !u.mehrfach) delete k.gutschein; k.upgrades[u.id] = (k.upgrades[u.id] || 0) + 1; if (u.ersetzt) delete k.upgrades[u.ersetzt]; if (u.id === 'lieferant') k.lieferantBis = k.tag + 24; }
  profilSpeichern(); return true;
}
function angebotDerWoche(k = K()) {
  if (!k.angebot || k.angebot.woche !== k.woche) { const l = ladenListe(k).filter(e => e.preis && e.frei && !e.rezept); k.angebot = l.length ? { id: wahl(l).u.id, woche: k.woche } : { id: null, woche: k.woche }; }
  return k.angebot.id;
}

// ---------- Tagesbilanz, Woche und Zahltag ----------
function tagesNote(st) {
  const sterne = st.sterne.length ? st.sterne.reduce((a, b) => a + b, 0) / st.sterne.length : 4;
  const fehler = Object.values(st.fehler).reduce((a, b) => a + b, 0) + st.verloren;
  const fNote = klemm(5 - fehler * 0.5, 1, 5);
  const zeiten = st.bonZeiten.length ? st.bonZeiten.reduce((a, b) => a + b, 0) / st.bonZeiten.length : 40;
  const tNote = klemm(5 - Math.max(0, zeiten - 30) / 15, 1, 5);
  return { sterne: Math.round(sterne * 10) / 10, note: sterne * WOCHENNOTE.sterne + fNote * WOCHENNOTE.fehler + tNote * WOCHENNOTE.tempo, fehler, zeiten };
}
function tagAbschliessen() {
  passTagesende(T.K, T.stats);
  const k = T.K, st = T.stats, alter = T.alter, note = tagesNote(st);
  const tipp = T.rolle === 'manager' ? 0 : alter === 'mini' ? st.trinkgeldMeins : st.trinkgeldMeins * (T.rolle === 'koch' ? TRINKGELD_ANTEIL.koch : TRINKGELD_ANTEIL.kellner);
  const trinkgeld = Math.round(T.rolle === 'koch' ? st.trinkgeld * TRINKGELD_ANTEIL.koch : tipp);
  const bilanz = { tag: k.tag, wochentag: k.wochentag, sterne: note.sterne, note: note.note, trinkgeld, gaeste: st.gaeste, gruppen: st.gruppen, verloren: st.verloren, weggeschickt: st.weggeschickt, fehler: note.fehler, umsatz: st.umsatz, kasse: st.kassenDifferenz, aufgaben: T.aufgaben.map(a => ({ text: a.text, ok: aufgabePruefen(a) })) };
  if (T.rolle !== 'manager') k.muenzen += trinkgeld;
  if (T.rolle === 'manager') {
    const kb = managerTagesKosten(); Object.assign(bilanz, kb);
    // Monatsabrechnung (User-Wunsch 28.11.2026): Löhne, Miete und Strom erst am Monatsende abbuchen
    k.konto += kb.gewinn + monatlicherTeil(kb.kostenPosten); if (alter === 'junior') k.konto = Math.max(0, k.konto);
    monatsTagBuchen(k, kb, st.gaeste);
    if (k.wochentag + 1 >= MONAT_TAGE) bilanz.monat = monatAbschliessen(k, alter);
    bilanz.offeneRechnung = monatsRechnung(k); bilanz.restTage = MONAT_TAGE - 1 - k.wochentag;
    k.verlauf.push({ tag: k.tag, einnahmen: st.umsatz, kosten: kb.kosten, gewinn: kb.gewinn, gaeste: st.gaeste }); k.verlauf = k.verlauf.slice(-14); kasseTagSpeichern(k, kb, bilanz.monat); k.ruf.push(note.sterne); k.ruf = k.ruf.slice(-7); managerAbend(k, bilanz);
  }
  // 1 Tagesziel mit Belohnung (User-Wunsch 28.11.2026)
  if (!T.tutorial && bilanz.aufgaben.length && bilanz.aufgaben.every(a => a.ok)) {
    st.bonusSterne += ZIEL_BELOHNUNG.sterne; if (T.rolle === 'manager') k.konto += ZIEL_BELOHNUNG.geld; else k.muenzen += ZIEL_BELOHNUNG.geld;
    bilanz.zielGeschafft = true;
  }
  k.wochenLog.push({ note: note.note, sterne: note.sterne });
  const lvVorher = levelVon(k);
  k.sterneGesamt = (k.sterneGesamt || 0) + st.sterne.reduce((a, b) => a + b, 0) + st.bonusSterne;
  if (T.tutorial || !k.ersterTagLevel) { k.ersterTagLevel = true; k.sterneGesamt = Math.max(k.sterneGesamt, LEVEL_STERNE[1]); }   // nach dem ersten Tag sicher Level 2
  bilanz.levelVorher = lvVorher;
  { const lv = levelVon(k), st5 = stufeVonLevel(lv);
    if (lv > lvVorher) { bilanz.levelAuf = lv; bilanz.neuImLaden = ladenNeuBei(k, lvVorher, lv); bilanz.neuFunktion = Object.keys(FUNKTION_AB).filter(f => funktionGibt(f) && FUNKTION_AB[f] > lvVorher && FUNKTION_AB[f] <= lv).map(f => FUNKTION_NAME[f]);
      // Einfach: kein Laden. Neue Gerichte kommen mit dem Level von allein auf die Karte.
      if (alter === 'mini') { const neu = NEUE_REZEPTE.filter(r => (r.ab || 1) <= lv && !k.rezepte.includes(r.id)); for (const r of neu) k.rezepte.push(r.id); bilanz.neuImLaden = neu.map(r => r.name); bilanz.neuAufKarte = true; } }
    if (st5 > k.stufe) { k.stufe = st5; k.stufenTag = 1; if (TAGESLOHN[k.rolle]) k.tageslohn = Math.max(k.tageslohn, TAGESLOHN[k.rolle][k.stufe - 1]); } }
  bilanz.level = levelInfo(k);
  k.serie3 = note.sterne >= 4.5 || (st.sterne.length && note.sterne >= 3 && note.note >= 4.2) ? k.serie3 + 1 : 0;
  k.schwererVorschlag = false;
  if (T.tutorial) k.tutorialFertig = true;
  k.tag++; k.stufenTag++; k.wochentag++;
  bilanz.zahltag = k.wochentag >= MONAT_TAGE;
  // Zahltag ohne eigenes Fenster (User-Wunsch 28.11.2026): läuft gleich mit, der Feierabend zeigt das Ergebnis
  if (bilanz.zahltag) { bilanz.z = zahltag(); if (bilanz.z.verhandlung) annehmen(bilanz.z); }
  profilSpeichern();
  return bilanz;
}
function zahltag() {
  const p = SPIEL.profil, k = K(), rolle = SPIEL.rolle, alter = p.alter;
  const log = k.wochenLog.slice(-6), note = log.length ? log.reduce((a, b) => a + b.note, 0) / log.length : 3, sterne = Math.round(note * 2) / 2;
  const z = { woche: k.woche, note: sterne, lohn: 0, bonus: 0, befoerdert: false, verhandlung: false, alteStufe: k.stufe };
  if (rolle !== 'manager') {
    if (alter === 'mini') { z.lohn = MINI_WOCHENLOHN; z.truhe = true; }
    else {
      z.grund = k.tageslohn * 6;
      let b = sterne >= 5 ? BONUS[5] : sterne >= 4 ? BONUS[4] : sterne >= 3 ? BONUS[3] : BONUS[0];
      if (alter === 'junior') b = Math.max(0, b);
      z.bonus = Math.round(z.grund * b); z.lohn = z.grund + z.bonus;
    }
    k.muenzen += z.lohn;
  }
  // Beförderung
  if (false) {
    if (alter === 'mini') { if (k.woche % MINI_BEFOERDERUNG_WOCHEN === 0) z.befoerdert = true; }
    else {
      const regel = BEFOERDERUNG[k.stufe - 1];
      const min = alter === 'junior' && k.stufe < 3 ? 0 : regel.sterne;
      if (sterne >= min) k.guteWochen++;
      if (k.guteWochen >= regel.wochen) z.befoerdert = true;
    }
    if (z.befoerdert) { k.stufe++; k.guteWochen = 0; k.stufenTag = 1; if (TAGESLOHN[rolle]) k.tageslohn = Math.max(k.tageslohn, TAGESLOHN[rolle][k.stufe - 1]); }
  }
  // Lohnverhandlung alle 2 Wochen und nach jeder Beförderung (nicht bei Mini, nicht beim Manager)
  if (rolle !== 'manager' && alter !== 'mini' && (z.befoerdert || k.woche - k.letzteVerhandlung >= VERHANDLUNG.alleWochen)) { z.verhandlung = true; z.angebot = Math.round(k.tageslohn * (1.03 + Math.random() * 0.04) + marktwert(k) * 0.5); }
  z.wochenNote = sterne;
  k.woche++; k.wochentag = 0; k.wochenLog = [];
  profilSpeichern();
  return z;
}
function marktwert(k) { return Object.values(k.upgrades).reduce((a, b) => a + b, 0) + k.rezepte.length; }
function verhandlungsArgumente() {
  const k = K(), log = k.wochenLog, out = [];
  const st = T && T.letzteBilanzen || [];
  const schnitt = st.length ? st.reduce((a, b) => a + b.sterne, 0) / st.length : 0;
  out.push({ id: 'sterne', text: 'Sterne-Schnitt ' + schnitt.toFixed(1).replace('.', ','), stark: schnitt >= 4.3, wahr: schnitt >= 4 });
  out.push({ id: 'fehlerfrei', text: SPIEL.rolle === 'koch' ? 'Nichts angebrannt' : 'Kein falscher Tisch', stark: true, wahr: st.length > 0 && st.every(b => b.fehler <= 1) });
  out.push({ id: 'keiner_ging', text: 'Kein Gast ging verärgert', stark: true, wahr: st.length > 0 && st.every(b => !b.verloren) });
  const ups = Object.keys(k.upgrades); if (ups.length) { const u = (LADEN[SPIEL.rolle] || []).find(x => x.id === ups[ups.length - 1]); out.push({ id: 'upgrade', text: 'Neu gekauft: ' + (u ? u.name : 'Werkzeug'), stark: false, wahr: true }); }
  return out;
}
function verhandeln(z, plus, argumente) {
  const k = K(), alter = SPIEL.profil.alter;
  let chance;
  if (alter === 'junior') chance = VERHANDLUNG.junior.chance;
  else chance = VERHANDLUNG.basis + argumente.filter(a => a.stark).length * VERHANDLUNG.proArgument + Math.floor(marktwert(k) / 3) * VERHANDLUNG.pro3Upgrades - (VERHANDLUNG.abzug[plus] || 0);
  const ok = Math.random() < chance;
  k.tageslohn = z.angebot + (ok ? plus : 0); k.letzteVerhandlung = k.woche - 1; profilSpeichern();
  return { ok, chance };
}
function annehmen(z) { const k = K(); k.tageslohn = z.angebot; k.letzteVerhandlung = k.woche - 1; profilSpeichern(); }

// ---------- Tagesaufgaben ----------
// Nur noch 1 Tagesziel mit Belohnung (User-Wunsch 28.11.2026). Wird morgens im Briefing gezogen und gezeigt.
function tagesZielZiehen(rolle, diffId, alter) {
  const ord = ['leicht', 'mittel', 'schwer'], ao = ['mini', 'junior', 'profi'];
  const l = TAGESAUFGABEN[rolle].filter(a => (!a.abDiff || ord.indexOf(diffId) >= ord.indexOf(a.abDiff)) && (!a.abAlter || ao.indexOf(alter) >= ao.indexOf(a.abAlter)) && a.pruef !== 'sauber');
  return mischen(l).slice(0, 1);
}
function tagesAufgaben() { return tagesZielZiehen(T.rolle, T.diffId, T.alter); }
function aufgabePruefen(a) {
  const s = T.stats, n = tagesNote(s);
  switch (a.pruef) {
    case 'angebrannt0': return !s.fehler.angebrannt; case 'falsch0': return !s.fehler.falsch && !s.fehler.falschTisch; case 'gerichte10': return s.kochFertig >= 10;
    case 'bonSchnell': return s.bonZeiten.length > 0 && s.bonZeiten.every(z => z < 60); case 'lauwarm0': return !s.fehler.lauwarm; case 'tellerImmer': return !s.fehler.keineTeller;
    case 'sonderwunsch0': return !s.fehler.sonderwunsch; case 'verloren0': return !s.verloren; case 'reservierung0': return !s.fehler.reservierung;
    case 'begruesst': return s.begruesst >= s.gruppen * 0.8; case 'sterne4': return n.sterne >= 4; case 'sauber': return !WELT.tische.some(t => t.dreck && T.reviere.includes(t.revier));
    case 'kasse0': return Math.abs(s.kassenDifferenz) < 0.01; case 'gewinn': return T.rolle !== 'manager' || managerTagesKosten().gewinn > 0; case 'personalOk': return !T.warnungenGab;
  }
  return false;
}
