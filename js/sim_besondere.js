'use strict';
// =====================================================================================================
//  BESONDERE GÄSTE und WOCHEN-PASS (User-Wunsch 16.11.2026). Werte: restaurant/spiel/besondere.js
//  Besondere Gäste: höchstens einer pro Tag (Kritiker, Fußballstar, Hochzeit, geheimer Testesser), mit Ziel und Belohnung.
//  Wochen-Pass: Aufträge (3 täglich, 5 wöchentlich) geben Punkte, 10 Stufen mit Belohnungen,
//  Stufe 10 = exklusives Hausgericht der echten Karte (jede Woche ein anderes).
// =====================================================================================================
const besDef = id => BESONDERE.find(b => b.id === id);

// ---------- Besondere Gäste planen ----------
function besondereGaestePlanen() {
  T.besondersHeute = null;
  if (T.tutorial || T.rolle !== 'manager' || T.alter === 'mini') return;
  const lv = levelVon(T.K), erzw = new URLSearchParams(location.search).get('besonders');
  let b = erzw ? besDef(erzw) : null;
  if (!b) b = mischen(BESONDERE.filter(x => lv >= x.ab && (T.alter === 'profi' || x.id !== 'hochzeit'))).find(x => Math.random() < x.chance) || null;   // Mittel: keine Hochzeit (Tische zusammenschieben)
  if (!b) return;
  const R = WELT.reviere.piazza; if (!R || !R.offen || !R.offen.length) return;
  const o = R.offen[R.offen.length - 1], von = o[0] * 60 + o[1] + 30, bis = o[2] * 60 + o[3] - 150;
  const uhr = erzw ? Math.max(T.uhr + 2, von) : Math.round(von < bis ? zuf(von, bis) : von);
  T.plan.push({ uhr, revier: 'piazza', meins: true, besonders: b.id }); T.plan.sort((a, c) => a.uhr - c.uhr);
  T.besondersHeute = { id: b.id, uhr, status: 'kommt' };
  if (b.angekuendigt) setTimeout(() => { if (T && T.besondersHeute) meldung(b.ankuendigung, b.bild.replace('ui/', '')); }, 1800);
}
function besondereDaten(id) {
  const b = besDef(id);
  return { typ: { id: 'bes_' + id, name: b.name, gruppe: [b.n, b.n], geduld: 1, trinkgeld: b.trinkgeld || 1.5, E: 1, ab: 'mini', figuren: b.figuren, bereiche: ['piazza'] }, n: b.n };
}
function besondereAngekommen(g, id) {
  const b = besDef(id); g.besonders = { id, start: T.echt, maxWarte: 0, perfekt: 0, nichtPerfekt: false };
  if (T.besondersHeute) { T.besondersHeute.status = 'da'; T.besondersHeute.g = g; }
  if (!b.geheim) { meldung(b.name + ' ist da! Ziel: ' + b.ziel + '.', b.bild.replace('ui/', '')); Ton.spiel('glocke'); }
}
// Kritiker bestellt immer 3 Gänge
function besondereWunsch(g, w, karte) {
  if (!g.besonders || g.besonders.id !== 'kritiker') return;
  const nimm = kat => wahl(karte.filter(d => d.kat === kat));
  w.speisen = ['vorspeise', 'haupt', 'dessert'].map(nimm).filter(Boolean).map(d => ({ id: d.id, personen: 1, wer: 0 }));
}
function besondereServiert(g, x) {
  if (!g.besonders || x.art !== 'speise') return;
  if (x.perfekt) g.besonders.perfekt++; else g.besonders.nichtPerfekt = true;
}
// Jedes Bild: Warten beim Star messen, Hochzeit ohne Tisch
function besondereSchritt() {
  const h = T.besondersHeute; if (!h || !h.g || h.status !== 'da') return;
  const g = h.g, b = besDef(h.id);
  if (b.maxWarten && WARTE_ZUSTAENDE.includes(g.zustand)) g.besonders.maxWarte = Math.max(g.besonders.maxWarte, g.geduldT);
  if (b.platzMin && !g.tisch && g.zustand === 'wartet') {
    const da = WELT.tische.some(t => t.revier === g.revier && tischPasst(t, g.n));
    if (!da && !g.besonders.hinweis) { g.besonders.hinweis = true; meldung('Die Hochzeit braucht einen Tisch für 8. Tippe hier zum Zusammenschieben!', 'herz', () => Einrichten.start('piazza')); }
    if (T.echt - g.besonders.start > b.platzMin * 60 && !Einrichten.an) { besondereAuswerten(g, false); gehtTraurig(g); }
  }
}
// Beim Bezahlen (oder wenn sie gehen): geschafft oder nicht?
function besondereAuswerten(g, bezahlt) {
  const h = T.besondersHeute; if (!g.besonders || g.besonders.fertig) return; g.besonders.fertig = true;
  const b = besDef(g.besonders.id), B = g.besonders;
  let ok = bezahlt;
  if (ok && b.id === 'kritiker') ok = !B.nichtPerfekt && B.perfekt >= 3;
  if (ok && b.id === 'promi') ok = B.maxWarte <= b.maxWarten && g.sterne >= 4;
  if (ok && b.id === 'hochzeit') ok = g.sterne >= 3;
  if (ok && b.id === 'testesser') ok = g.sterne >= 4.5;
  if (h) h.status = ok ? 'gut' : 'schlecht';
  const k = T.K;
  if (ok) {
    T.stats.umsatz += b.geld; kassenbuch('Belohnung: ' + b.name, b.geld); T.stats.bonusSterne += b.sterne || 0; T.stats.besondersGut = (T.stats.besondersGut || 0) + 1;
    if (b.bekannt) k.bekannt = klemm((k.bekannt || 0.4) + b.bekannt, 0.3, 1);
    if (b.viral) k.viral = { tag: k.tag + 1, plus: b.viral };
    k.besondereGeschafft = (k.besondereGeschafft || []).concat([b.id]); albumSticker('besondere', b.id);
    besondersFeier(b, '+' + geld(b.geld) + ' · +' + (b.sterne || 0) + ' ★');
  } else {
    if (b.pleiteBekannt) k.bekannt = klemm((k.bekannt || 0.4) + b.pleiteBekannt, 0.3, 1);
    meldung(b.schlecht, 'ausruf'); Ton.spiel('warnung', 0.5);
  }
}
function besondersFeier(b, zeile) {
  Ton.spiel('erfolg');
  const f = el('div', 'feier', `${IMG(b.bild)}<b>${esc(b.gut)}</b><span>${esc(zeile)}</span>`);
  document.body.appendChild(f); setTimeout(() => f.classList.add('weg'), 3200); setTimeout(() => f.remove(), 3800);
}
// Über der Gruppe: goldenes Namensschild (geheime Testesser nicht)
function besondersZeichnen(c, g, x, y) {
  if (!g.besonders || besDef(g.besonders.id).geheim || g.zustand === 'weg') return;
  const b = besDef(g.besonders.id); c.save(); c.font = '700 5px Fredoka, sans-serif'; const w = c.measureText(b.name).width + 12;
  c.fillStyle = '#F5C542'; c.strokeStyle = '#7A5A10'; c.lineWidth = 1; rr(c, x - w / 2, y - 6, w, 8, 4); c.fill(); c.stroke();
  icon(c, b.bild, x - w / 2 + 4, y - 2, 6); c.fillStyle = '#3B2A05'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.name, x + 2, y - 1.6); c.restore();
}
// Zeile oben im Bild: was gerade das Ziel ist
function besondersText(kurz) {   // kurz: schmales Handy (B-006)
  const h = T && T.besondersHeute; if (!h) return '';
  const b = besDef(h.id); if (b.geheim && h.status !== 'gut' && h.status !== 'schlecht') return '';
  if (h.status === 'kommt') { const min = Math.max(1, Math.round((h.uhr - T.uhr) * (T.sekProStunde || 60) / 60 / 60)); return b.name + ' kommt in ca. ' + min + (min === 1 ? ' Minute' : ' Minuten'); }   // echte Minuten statt Spieluhrzeit
  if (h.status === 'gut') return b.name + ': geschafft!'; if (h.status === 'schlecht') return b.name + ': leider nicht geschafft';
  const B = h.g.besonders;
  if (b.id === 'kritiker') return b.name + ': perfekt ' + B.perfekt + '/3' + (B.nichtPerfekt ? ', leider nicht alles' : '');
  if (b.id === 'promi') return (kurz ? 'Warten ' : b.name + ': längstes Warten ') + Math.round(Math.max(B.maxWarte, WARTE_ZUSTAENDE.includes(h.g.zustand) ? h.g.geduldT : 0)) + ' / ' + b.maxWarten + ' s';
  if (b.id === 'hochzeit') return b.name + (h.g.tisch ? ': sitzt!' : ': braucht einen Tisch für 8');
  return b.name + ': ' + b.ziel;
}

// ---------- Wochen-Pass ----------
function passStand(k) {
  k = k || (T ? T.K : K()); if (!k) return null;
  const woche = k.woche || 1;
  if (!k.pass || k.pass.woche !== woche) k.pass = { woche, punkte: 0, stufen: 0, w: {}, fertigW: [], tag: -1, taeglich: [], fertigT: [], exklusiv: PASS_REZEPTE[(woche - 1) % PASS_REZEPTE.length].id };
  const P = k.pass;
  if (P.tag !== k.tag) { P.tag = k.tag; P.fertigT = []; P.taeglich = mischen(PASS_TAEGLICH.map(a => a.id)).slice(0, PASS_TAEGLICH_ANZAHL); }
  return P;
}
function passAktiv() { return false; }   // Wochen-Pass entfernt (User-Wunsch 17.11.2026): dafür mehr Level
function albumAktiv() { return !!T && !T.tutorial && T.rolle === 'manager' && T.alter !== 'mini'; }
function passPruefen(k, st, still) {
  k = k || T.K; st = st || T.stats; const P = passStand(k); if (!P) return;
  for (const id of P.taeglich) { if (P.fertigT.includes(id)) continue; const a = PASS_TAEGLICH.find(x => x.id === id); if (a && a.wert(st, P.w) >= a.ziel) { P.fertigT.push(id); passPunkte(k, a.p, a.text(a.ziel), still); } }
  for (const a of PASS_WOECHENTLICH) { if (P.fertigW.includes(a.id)) continue; if (a.wert(st, P.w) >= a.ziel) { P.fertigW.push(a.id); passPunkte(k, a.p, a.text(a.ziel), still); } }
}
function passPunkte(k, p, text, still) {
  const P = k.pass; P.punkte += p;
  if (!still) { HUD.toast('Pass: ' + text + ' – ' + p + ' Punkte dazu', 'pokal'); Ton.spiel('pling'); }
  while (P.stufen < PASS_STUFEN.length && P.punkte >= PASS_STUFEN[P.stufen].punkte) passBelohnung(k, P.stufen++, still);
}
function passBelohnungText(s, P) { const ex = PASS_REZEPTE.find(r => r.id === P.exklusiv); return [s.geld ? geld(s.geld) : '', s.sterne ? '+' + s.sterne + ' ★' : '', s.gutschein ? 'Upgrade −50 %' : '', s.muetze ? s.muetze + '× Goldmütze' : '', s.exklusiv && ex ? ex.name : ''].filter(Boolean).join(' + '); }
function passBelohnung(k, i, still) {
  const s = PASS_STUFEN[i], P = k.pass;
  if (s.geld) { k.konto += s.geld; if (T) kassenbuch('Wochen-Pass Stufe ' + (i + 1), s.geld); }
  if (s.sterne) { if (T) T.stats.bonusSterne += s.sterne; else k.sterneGesamt = (k.sterneGesamt || 0) + s.sterne; }
  if (s.gutschein) k.gutschein = s.gutschein;
  if (s.muetze) k.goldmuetzen = (k.goldmuetzen || 0) + s.muetze;
  if (s.exklusiv && !k.rezepte.includes(P.exklusiv)) { k.rezepte.push(P.exklusiv); k.pokale = (k.pokale || []).concat([{ woche: P.woche, id: P.exklusiv }]); }
  profilSpeichern();
  if (!still && T) besondersFeier({ bild: s.exklusiv ? speiseBild(P.exklusiv) : 'ui/pokal', gut: 'Pass Stufe ' + (i + 1) + '!' }, passBelohnungText(s, P));
}
// Abends: Tageswerte in die Woche übernehmen
function passTagesende(k, st) {
  if (!passAktiv()) return;
  passPruefen(k, st, false);
  const P = passStand(k), w = P.w;
  w.besonders = (w.besonders || 0) + (st.besondersGut || 0); w.gruppen = (w.gruppen || 0) + (st.gruppen || 0); w.perfekt = (w.perfekt || 0) + (st.perfekt || 0); w.umsatz = (w.umsatz || 0) + (st.umsatz || 0);
  if (!(st.angebrannt > 0) && (st.kochFertig || 0) >= 5) w.ohneBrand = (w.ohneBrand || 0) + 1;
  passPruefen(k, {}, true);
}
// ---------- Sammelalbum ----------
let ALBUM_SEITE = 'pizza';
function albumStand(k) { k = k || (T ? T.K : K()); if (!k) return null; k.album = k.album || { gerichte: {}, gaeste: {}, besondere: {}, fertig: [] }; return k.album; }
function albumSeiten() {
  const ohnePass = passAktiv() ? [] : PASS_REZEPTE.map(r => r.id);   // Pass-Rezepte gibt es nicht mehr: nicht mitzählen, nicht zeigen
  const speisen = Object.values(GERICHT).filter(d => d.art === 'speise' && !d.nachschlag && !ohnePass.includes(d.id));
  return ALBUM_SEITEN.map(s => Object.assign({}, s, { eintraege: s.gaeste ? GAESTETYPEN.map(t => ({ id: t.id, name: t.name, bild: t.sticker || 'fig/' + t.figuren[0], art: 'gaeste' }))   // BILD-5: eigenes Familienbild
    : s.besondere ? BESONDERE.map(b => ({ id: b.id, name: b.name, bild: 'fig/' + b.figuren[0], art: 'besondere' }))
    : speisen.filter(s.filter).map(d => ({ id: d.id, name: d.name, bild: speiseBild(d.id), art: 'gerichte' })) }));
}
function albumSticker(art, id) {
  if (!albumAktiv()) return; const A = albumStand(); if (!A || A[art][id]) return;
  A[art][id] = true; T.stats.sticker = (T.stats.sticker || 0) + 1;
  const e = albumSeiten().flatMap(s => s.eintraege).find(x => x.art === art && x.id === id);
  if (e) { const t = el('div', 'toast speise', IMG(e.bild) + '<span>Neuer Sticker: ' + esc(e.name) + '!</span>'); const box = $('#toasts'); box.appendChild(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => t.remove(), 3000); Ton.spiel('pling'); }
  for (const s of albumSeiten()) {
    if (A.fertig.includes(s.id) || !s.eintraege.length || !s.eintraege.every(x => A[x.art][x.id])) continue;
    A.fertig.push(s.id); T.K.konto += ALBUM_BELOHNUNG.geld; kassenbuch('Album-Seite ' + s.name + ' voll', ALBUM_BELOHNUNG.geld); T.K.goldmuetzen = (T.K.goldmuetzen || 0) + ALBUM_BELOHNUNG.muetze;
    besondersFeier({ bild: 'ui/pokal', gut: 'Album-Seite „' + s.name + '“ voll!' }, '+' + geld(ALBUM_BELOHNUNG.geld) + ' + Goldmütze');
  }
}
function albumHtml(k) {
  const A = albumStand(k), seiten = albumSeiten(), s = seiten.find(x => x.id === ALBUM_SEITE) || seiten[0];
  const zahl = x => x.eintraege.filter(e => A[e.art][e.id]).length;
  const gesamt = seiten.reduce((a, x) => a + x.eintraege.length, 0), hab = seiten.reduce((a, x) => a + zahl(x), 0);
  return `<div class="pa-kopf"><b>Sammelalbum</b><span>${hab} / ${gesamt} Sticker</span></div>
    <div class="al-tabs">${seiten.map(x => `<button class="${x.id === s.id ? 'an' : ''} ${A.fertig.includes(x.id) ? 'voll' : ''}" data-album="${x.id}">${esc(x.name)} <i>${zahl(x)}/${x.eintraege.length}</i></button>`).join('')}</div>
    <div class="al-grid">${s.eintraege.map(e => { const da = A[e.art][e.id]; return `<div class="al-sticker ${da ? 'da' : ''}">${IMG(e.bild)}<span>${da ? esc(e.name) : '?'}</span></div>`; }).join('')}</div>
    <p class="klein mitte">${s.gaeste || s.besondere ? 'Sticker, wenn diese Gäste begeistert gehen.' : 'Sticker für jedes perfekt gekochte Gericht.'} Volle Seite: ${geld(ALBUM_BELOHNUNG.geld)} + Goldmütze.</p>`;
}
function albumKnoepfe(box, neu) { $$('[data-album]', box).forEach(b => b.onclick = () => { ALBUM_SEITE = b.dataset.album; Ton.spiel('tipp', 0.4); neu(); }); }

// Seite im Handy (und im Menü)
function passHtml(k) {
  const P = passStand(k); if (!P) return '';
  const st = T && T.K === k ? T.stats : {}, ex = PASS_REZEPTE.find(r => r.id === P.exklusiv), naechste = PASS_STUFEN[P.stufen], vorher = P.stufen ? PASS_STUFEN[P.stufen - 1].punkte : 0;
  const rest = Math.max(1, 6 - (k.wochentag || 0));
  const icon = s => s.exklusiv ? speiseBild(P.exklusiv) : s.geld ? 'ui/muenze' : s.sterne ? 'ui/stern' : s.gutschein ? 'ui/tasche' : 'ui/kochmuetze';
  const kurz = s => s.exklusiv ? 'Exklusiv' : s.geld ? geld(s.geld) : s.sterne ? '+' + s.sterne + ' ★' : s.gutschein ? '−50 %' : 'Goldmütze';
  const auftrag = (a, fertig, w) => { const v = Math.min(a.ziel, a.wert(st, w)); return `<div class="pa-auftrag ${fertig ? 'fertig' : ''}"><span class="dehn">${esc(a.text(a.ziel))}</span><span class="pa-bar"><i style="width:${fertig ? 100 : v / a.ziel * 100}%"></i></span><b>${fertig ? '✓' : '+' + a.p}</b></div>`; };
  return `<div class="pa-kopf"><b>Wochen-Pass</b><span>noch ${rest} ${rest === 1 ? 'Tag' : 'Tage'}</span></div>
    <div class="pa-ex">${IMG(speiseBild(ex.id))}<div><b>Stufe 10: ${esc(ex.name)}</b><span>Hausgericht von La Piazza. Gibt es nur im Pass.</span></div></div>
    <div class="pa-stufen">${PASS_STUFEN.map((s, i) => `<div class="pa-stufe ${i < P.stufen ? 'da' : i === P.stufen ? 'jetzt' : ''}"><i>${i + 1}</i>${IMG(icon(s))}<span>${kurz(s)}</span></div>`).join('')}</div>
    <div class="pa-punkte"><span>${P.punkte} Punkte</span><span class="pa-bar gross"><i style="width:${naechste ? klemm((P.punkte - vorher) / (naechste.punkte - vorher), 0, 1) * 100 : 100}%"></i></span><span>${naechste ? naechste.punkte : '✓'}</span></div>
    <h4>Heute</h4>${P.taeglich.map(id => auftrag(PASS_TAEGLICH.find(x => x.id === id), P.fertigT.includes(id), P.w)).join('')}
    <h4>Diese Woche</h4>${PASS_WOECHENTLICH.map(a => auftrag(a, P.fertigW.includes(a.id), P.w)).join('')}
    <div class="pa-schatz">${IMG('ui/kochmuetze', 'inl')} Goldmützen: <b>${k.goldmuetzen || 0}</b> · ${IMG('ui/pokal', 'inl')} Hausgerichte: <b>${(k.pokale || []).length}</b>${k.gutschein ? ' · ' + IMG('ui/tasche', 'inl') + ' Gutschein: nächstes Upgrade −50 %' : ''}</div>`;
}
