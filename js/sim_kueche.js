'use strict';
// Küche: Bons, Computer-Koch, Küchen auf der Karte. Gekocht wird in Minispielen (js/sim_kochen.js).
// Küchen liegen auf der Karte: die Café-Küche hinter der Theke, die Küche La Piazza im Obergeschoss (Treppe).
// Stationen stehen in restaurant/bereiche/cafe_kueche.js und og_kueche.js (Plan-Pixel).
const KUECHEN = {
  cafe: { name: 'Café-Küche', karte: 'cafe_kueche', ausgabeName: 'Durchreiche', ausgabe: 'cafe_theke' },
  og: { name: 'Küche La Piazza (oben)', karte: 'og_kueche', ausgabeName: 'Speiseaufzug', ausgabe: 'piazza_theke' },
};
const STATION_INFO = {
  kuehlschrank: { typ: 'quelle', name: 'Kühlschrank' }, regal: { typ: 'quelle', name: 'Vorratsregal' }, herd: { typ: 'garen', name: 'Herd', plaetze: 2 },
  pfanne: { typ: 'garen', name: 'Pfanne', plaetze: 1 }, fritteuse: { typ: 'garen', name: 'Fritteuse', plaetze: 1 }, pizzaofen: { typ: 'garen', name: 'Pizzaofen', plaetze: 3 },
  ofen: { typ: 'garen', name: 'Ofen', plaetze: 2 }, waffeleisen: { typ: 'garen', name: 'Waffeleisen', plaetze: 1 }, brett: { typ: 'brett', name: 'Schneidebrett' },
  anrichte: { typ: 'anrichte', name: 'Anrichte' }, spuele: { typ: 'spuele', name: 'Spüle' }, ausgabe: { typ: 'ausgabe', name: 'Ausgabe' }, vitrine: { typ: 'vitrine', name: 'Kuchenvitrine' },
};
// Welche Gerichte darf der Koch auf welcher Stufe selbst kochen (Abschnitt 6)
const KOCH_GRUPPEN = [['vorspeise', 'pasta', 'dessert'], ['cafe', 'vorspeise', 'pasta', 'dessert'], ['cafe', 'vorspeise', 'pasta', 'dessert', 'pizza', 'haupt'], ['cafe', 'vorspeise', 'pasta', 'dessert', 'pizza', 'haupt', 'raclette', 'sommer'], ['cafe', 'vorspeise', 'pasta', 'dessert', 'pizza', 'haupt', 'raclette', 'sommer']];
const KUECHE_VON_STUFE = { 1: ['og'], 2: ['og', 'cafe'], 3: ['cafe', 'og'], 4: ['cafe', 'og'], 5: ['cafe', 'og'] };

// ---------- Bons ----------
let bonZaehler = 0;
function neuerBon(g, speisen, notiz, nachkoch) {
  const kueche = kuecheVonRevier(g.revier);
  const sonder = (notiz || []).map(id => SONDERWUENSCHE.find(s => s.id === id)).filter(Boolean);
  const b = { id: 'B' + (++bonZaehler), gruppe: g, tisch: g.tisch, revier: g.revier, kueche, seit: T.echt, sonder, fertig: false, nachkoch: !!nachkoch,
    posten: speisen.map(s => ({ id: 'p' + Math.random().toString(36).slice(2, 7), dish: s.dish, personen: s.personen, status: 'offen', spieler: spielerKochtPosten(kueche, s.dish), fortschritt: 0 })) };
  T.bons.push(b);
  if (b.posten.some(p => p.spieler) && spielerKueche() && spielerKueche().id === kueche) Ton.spiel('bon');
  return b;
}
function spielerKochtPosten(kueche, dish) {
  if (T.rolle === 'kellner') return false;
  if (T.rolle === 'manager') { const h = spielerKueche(); return !!h && h.id === kueche; }
  if (T.kueche !== kueche) return false;
  const d = GERICHT[dish], stufe = Math.min(5, T.K.stufe);
  return KOCH_GRUPPEN[stufe - 1].includes(d.gruppe) || T.tutorial;
}
// ---------- Computer-Koch ----------
function kiKochZeit(d) { if (T.schicht) return SCHICHT.kochSek.grund + (d.teile || []).length * SCHICHT.kochSek.proZutat + (d.zeit || 0) * SCHICHT.kochSek.proGarzeit; return (11 + (d.teile || []).length * 2.6 + (d.zeit || 0) * 1.6 + ((T.diffId !== 'leicht' ? (d.mittel || []).length : 0) * 3.5)) / Math.max(0.4, T.kochTempo); }
function kuecheSchritt(dt) {
  const kuechenMitKoch = {};
  for (const k of ['og', 'cafe']) kuechenMitKoch[k] = T.rolle === 'manager' ? T.kollegen.filter(a => a.job === 'koch' && !a.krank && a.kueche === k).length + (k === 'cafe' && T.kollegen.some(a => a.job === 'barista' && !a.krank && (a.reviere || []).includes('cafe')) ? 1 : 0) : 1.5;
  for (const k of Object.keys(kuechenMitKoch)) {
    let kapazitaet = T.schicht && kuechenMitKoch[k] ? SCHICHT.kochPlaetze : Math.ceil(kuechenMitKoch[k] * 2);
    for (const b of T.bons) {
      if (b.kueche !== k || b.storniert) continue;
      for (const p of b.posten) {
        if (p.status === 'fertig') continue;
        if (p.spieler || p.herd) continue;
        if (T.stromAus) continue;
        if (kapazitaet <= 0) break;
        kapazitaet--;
        p.status = 'arbeit'; p.ki = true; p.fortschritt += dt / kiKochZeit(GERICHT[p.dish]);
        if (p.fortschritt >= 1) { p.status = 'fertig'; tellerZurAusgabe(b, p, { perfekt: Math.random() < 0.6 }); }
      }
    }
    if (T.rolle === 'manager' && !T.nurKueche && kuechenMitKoch[k] === 0 && T.bons.some(b => b.kueche === k && !b.fertig && !b.storniert && b.posten.some(p => p.status !== 'fertig' && !p.spieler))) T.warnungen.add('koch_' + k); else T.warnungen.delete('koch_' + k);
  }
  for (const b of T.bons) if (!b.fertig && b.posten.every(p => p.status === 'fertig')) { b.fertig = true; T.stats.bonZeiten.push(T.echt - b.seit); if (istMeinRevier(b.revier) && T.rolle !== 'koch') Ton.spiel('glocke', 0.7); if (hatUp('vibration') && T.rolle === 'kellner') HUD.vibriere(); }
  T.bons = T.bons.filter(b => !(b.fertig && T.echt - b.seit > 60) && !(b.storniert && T.echt - b.seit > 5));
  // Teller in der Ausgabe werden kalt: nur Anzeige (Abzug beim Servieren)
}
function tellerZurAusgabe(b, p, info) {
  const R = WELT.reviere[b.revier], A = WELT.ausgaben[R.ausgabe.id];
  const verz = b.kueche === 'og' ? (T.mgr && T.mgr.upgrades.aufzug ? 1.5 : 3) : 0.5;
  setTimeout(() => { if (!T || ['traurig', 'geht', 'weg'].includes(b.gruppe.zustand)) return; A.teller.push({ id: p.id, art: 'speise', dish: p.dish, personen: p.personen, gruppe: b.gruppe, tisch: b.gruppe.tisch, seit: T.echt, verbrannt: !!info.verbrannt, sonderFalsch: !!info.sonderFalsch, perfekt: !!info.perfekt }); }, verz * 1000);
  T.stats.gerichte++;
  const wareVorher = T.stats.ware;
  T.stats.ware += GERICHT[p.dish].preis * WARENANTEIL * (GERICHT[p.dish].proPerson ? p.personen : 1) * (T.mgr && T.mgr.lieferantBis > T.K.tag ? 0.9 : 1) * (T.mgr && T.mgr.upgrades.kuehlraum ? 0.95 : 1);
  if (T.rolle === 'manager') kassenbuch('Zutaten: ' + GERICHT[p.dish].name, -(T.stats.ware - wareVorher), 'ware');
}

// ---------- Kuchenvitrine (Café) ----------
function kuchenStuecke(k) { const V = T.K.vitrine; return V && V[k] ? V[k].stk : 0; }
function vitrineMorgens(K) {
  K.vitrine = K.vitrine || {};
  const backen = KUCHEN_BACKEN_ALLE[K.schwierigkeit] && K.rolle !== 'kellner' && K.rolle !== 'manager';
  for (const k of Object.keys(KUCHEN)) {
    const v = K.vitrine[k] = K.vitrine[k] || { stk: KUCHEN_STUECKE, gebacken: K.tag };
    if (!backen || ALTERSGRUPPEN[SPIEL.profil.alter] === ALTERSGRUPPEN.mini) { v.stk = KUCHEN_STUECKE; v.gebacken = K.tag; }
    else if (K.tag - v.gebacken >= KUCHEN_HALTBAR_TAGE) { v.stk = 0; }   // nicht mehr frisch
  }
}

// ---------- Kochen auf der Karte ----------
const KU = { kuechen: {}, get k() { return spielerKueche(); } };
function kuechenAufbauen() {
  KU.kuechen = {};
  for (const [id, L] of Object.entries(KUECHEN)) {
    const karte = KARTEN[L.karte]; if (!karte) continue;
    const k = { id, L, poly: karte.poly, stationen: karte.stationen.map(st => Object.assign({ slots: [], typ: STATION_INFO[st.id].typ, name: id === 'og' && st.id === 'ausgabe' ? 'Speiseaufzug' : id === 'cafe' && st.id === 'ausgabe' ? 'Durchreiche' : STATION_INFO[st.id].name, plaetze: STATION_INFO[st.id].plaetze || 0 }, st)),
      warm: [], sauber: T.diff.teller, schmutzig: 0, flecken: [] };
    const herd = k.stationen.find(s => s.id === 'herd'); if (herd && hatUp('zusatztopf')) herd.plaetze++; if (herd && T.mgr && (T.mgr.upgrades.grosser_herd || 0) >= 2) herd.plaetze += 1;
    const po = k.stationen.find(s => s.id === 'pizzaofen'); if (po && T.mgr && T.mgr.upgrades.pizzaofen2) po.plaetze *= 2;
    KU.kuechen[id] = k;
  }
}
function kuecheStarten(id) { if (!KU.kuechen[id]) kuechenAufbauen(); T.kueche = id; }
function kocheIch() { return T && (T.rolle === 'koch' || T.rolle === 'manager'); }
// In welcher Küche steht der Spieler gerade? (Vitrine zählt zur Café-Küche)
function spielerKueche() { if (!T || !T.spieler) return null; const S = T.spieler; for (const k of Object.values(KU.kuechen)) if (inPoly(S.x, S.y, k.poly)) return k; return null; }
function kuechenStation(id, k = KU.k) { return k ? k.stationen.find(s => s.id === id) : null; }
function meineBons(k = KU.k) { if (!k && T.rolle === 'koch') k = KU.kuechen[T.kueche]; if (!k) return []; return T.bons.filter(b => b.kueche === k.id && !b.storniert && b.posten.some(p => (p.spieler && p.status !== 'fertig') || p.status === 'offen')); }
function sichtbareBons() { return meineBons().slice(0, Math.max(3, T.diff.bons)); }
function anrichteSlot(k, i) { const A = kuechenStation('anrichte', k), n = warmPlaetze(); return A.h > A.w ? [A.x + A.w / 2, A.y + (i + 0.5) * A.h / n] : [A.x + (i + 0.5) * A.w / n, A.y + A.h / 2]; }
// Tippen auf etwas in einer Küche: Gerät öffnet das nächste Gericht, Speiseaufzug/Durchreiche schickt die Warmhalteplatte. true = erledigt
function kuecheTippen(x, y) {
  for (const k of Object.values(KU.kuechen)) {
    if (!inPoly(x, y, k.poly)) continue;
    const f = k.flecken.find(f => abst(f.x, f.y, x, y) < 8); if (f) { kochGehe(f.x, f.y + 6, () => { k.flecken = k.flecken.filter(q => q !== f); Ton.spiel('tipp'); }); return true; }
    const s = k.stationen.find(s => x >= s.x - 3 && x <= s.x + s.w + 3 && y >= s.y - 3 && y <= s.y + s.h + 3);
    if (!s) return false;
    if (!kocheIch()) { meldung('Hier kocht der Koch.', 'kochmuetze'); return true; }
    if (spielerKueche() !== k) { kochGehe(...standVor(s), () => stationTippen(s, k)); return true; }
    stationTippen(s, k); return true;
  }
  return false;
}
function standVor(s) {
  const kandidaten = [[s.x + s.w / 2, s.y + s.h + 6], [s.x + s.w + 6, s.y + s.h / 2], [s.x + s.w / 2, s.y - 6], [s.x - 6, s.y + s.h / 2]];
  return kandidaten.find(p => begehbar(p[0], p[1])) || naechsterFrei(s.x + s.w / 2, s.y + s.h + 6);
}
function kochGehe(x, y, fertig) { spielerZiel({ typ: 'kueche', x, y, fn: fertig, ref: Math.random() }); }
function stationTippen(s, k) {
  // Echte Küche (js/sim_herd.js). Kuchen backen geht an der Vitrine, wenn dort nichts Neues anfängt.
  if (s.typ === 'vitrine' && T.frei.backen && T.diffId !== 'leicht' && T.alter !== 'mini' && !naechstesNeues(k, 'vitrine') && !haende().some(it => (naechsterSchritt(it) || {}).station === 'vitrine')) { Dialoge.kuchenBacken(); return; }
  herdStationTippen(s, k);
}
function kuechenSchritt(dt) {
  for (const k of Object.values(KU.kuechen)) {
    if (T.diff.spuelen === 'kollege' || T.alter === 'mini' || !T.frei.spuelen) { k.sauber = 99; k.schmutzig = 0; }
    if (kocheIch() && !T.nurKueche && Math.random() < dt * 0.004 && k.flecken.length < 2) { const A = kuechenStation('anrichte', k); k.flecken.push({ x: A.x + zuf(10, A.w - 10), y: A.y + A.h + 7 }); }
  }
  if (T.mgr && T.mgr.upgrades.spuelmaschine) for (const k of Object.values(KU.kuechen)) if (k.schmutzig && Math.random() < dt * 0.06) { k.schmutzig--; k.sauber++; }
  // Chef: In der Küche, in der du stehst, kochst du die offenen Gerichte selbst
  // Ist ein Koch eingestellt, kocht er alles, was du nicht selbst anfängst. Ohne Koch gehören alle offenen Gerichte dir, wenn du in der Küche bist.
  if (T.rolle === 'manager') { const hier = spielerKueche(); for (const b of T.bons) for (const p of b.posten) if (p.status === 'offen') { const koch = T.kollegen.some(a => a.job === 'koch' && !a.krank && a.kueche === b.kueche); p.spieler = !koch && !!hier && hier.id === b.kueche; } }
}
function geschirrZurueck(g) { const k = KU.kuechen[kuecheVonRevier(g.revier)]; if (k && kocheIch()) k.schmutzig += Math.min(4, g.n); }

// ---------- Gesten und Getränke ----------
const Zubereitung = {
  offen: false,
  geste(step, fertig) {
    const box = $('#geste'); this.offen = true;
    const mini = T.alter === 'mini' || T.diffId === 'leicht' || step.einmal;
    let ziel = 1, txt = step.text, g = step.g;
    const flink = 1 - upLevel('flinke_haende') * 0.15;
    if (mini) { g = 'tippEinmal'; }
    else if (g === 'wisch') ziel = hatUp('damastmesser') ? 1 : hatUp('profi_messer') ? 2 : (hatUp('gemuesehobel') && /Scheibe|Käse/.test(txt)) ? 1 : 3;
    else if (g === 'tipp') ziel = Math.ceil(10 * flink * (T.unvorbereitet && /Teig/.test(txt) ? 2 : 1));
    else if (g === 'kreis') ziel = 2 * flink;
    else if (g === 'halten') ziel = (step.dauer || 2) * flink;
    if ((g === 'tipp' && /Teig|kneten/.test(txt) || g === 'halten' && /Sahne/.test(txt)) && hatUp('kuechenmaschine')) { meldung('Die Küchenmaschine macht das.', 'zahnrad'); fertig(true); this.offen = false; return; }
    const anleitung = { wisch: 'Wische ' + ziel + '× über die Zutat', kreis: 'Ziehe Kreise', tipp: 'Tippe schnell ' + ziel + '×', halten: 'Halte gedrückt', balken: 'Tippe, wenn der Zeiger im grünen Feld ist', moment: 'Tippe im richtigen Moment', tippEinmal: 'Einmal antippen' }[g];
    box.innerHTML = `<div class="geste-karte"><div class="geste-titel">${esc(txt)}</div><div class="geste-feld" id="gFeld"><div class="geste-bild">${IMG(step.bild || 'stat/schneidebrett', '', '')}</div><canvas id="gCv"></canvas></div><div class="geste-hilfe">${anleitung}</div><div class="geste-balken"><i id="gFort"></i></div><button class="knopf klein grau" id="gAbbr">Später</button></div>`;
    box.hidden = false; Vorlesen.sag(txt + '. ' + anleitung);
    const feld = $('#gFeld'), fort = $('#gFort'), cv = $('#gCv'), c = cv.getContext('2d');
    const r = feld.getBoundingClientRect(); cv.width = r.width; cv.height = r.height;
    let wert = 0, start = null, letzt = null, winkel = 0, zeiger = 0, richt = 1, halt = null, raf, last = performance.now();
    const breite = 0.2 * (1 + upLevel('feine_nase') * 0.2);
    const zone = [0.5 - breite / 2, 0.5 + breite / 2];
    const zeige = v => { fort.style.width = Math.min(100, v * 100) + '%'; };
    const ende = ok => { cancelAnimationFrame(raf); box.hidden = true; this.offen = false; Ton.spiel(ok ? 'pling' : 'warnung', 0.7); fertig(ok); };
    $('#gAbbr').onclick = () => ende(false);
    const pos = e => { const b = feld.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const zeichne = () => {
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;   // B-009: nach Zeit (vorher pro Bild, bei 60 Bildern pro Sekunde gleich schnell)
      c.clearRect(0, 0, cv.width, cv.height);
      if (g === 'balken' || g === 'moment') {
        const w = cv.width * 0.8, x0 = cv.width * 0.1, y = cv.height - 34;
        c.fillStyle = '#F3D9C0'; rr(c, x0, y, w, 22, 11); c.fill(); c.fillStyle = '#5FBF5F'; rr(c, x0 + w * zone[0], y, w * (zone[1] - zone[0]), 22, 6); c.fill();
        c.fillStyle = '#2B2118'; c.fillRect(x0 + w * zeiger - 3, y - 8, 6, 38);
        zeiger += richt * (g === 'moment' ? 0.72 : 1.08) * dt; if (zeiger > 1 || zeiger < 0) { richt *= -1; zeiger = klemm(zeiger, 0, 1); }
      }
      if (g === 'kreis') { c.strokeStyle = 'rgba(255,255,255,.7)'; c.setLineDash([8, 8]); c.lineWidth = 4; c.beginPath(); c.arc(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * 0.32, 0, 7); c.stroke(); c.setLineDash([]); }
      if (g === 'halten' && halt) { wert = Math.min(ziel, wert + dt); zeige(wert / ziel); if (wert >= ziel) { ende(true); return; } }
      raf = requestAnimationFrame(zeichne);
    };
    zeichne();
    feld.onpointerdown = e => {
      e.preventDefault(); feld.setPointerCapture(e.pointerId); start = letzt = pos(e);
      if (g === 'tippEinmal') { ende(true); return; }
      if (g === 'tipp') { wert++; zeige(wert / ziel); Ton.spiel('tipp', 0.4); feld.classList.add('stups'); setTimeout(() => feld.classList.remove('stups'), 80); if (wert >= ziel) ende(true); }
      if (g === 'halten') halt = true;
      if (g === 'balken' || g === 'moment') { if (zeiger >= zone[0] && zeiger <= zone[1]) ende(true); else { meldung(g === 'balken' ? 'Zu viel! Nochmal.' : 'Nicht ganz. Nochmal.', 'ausruf'); if (T.diffId === 'schwer') T.stats.ware += 0.3; } }
    };
    feld.onpointermove = e => {
      if (!start) return; const p = pos(e);
      if (g === 'wisch') { if (abst(start[0], start[1], p[0], p[1]) > 70) { wert++; start = p; zeige(wert / ziel); Ton.spiel('schneiden', 0.5); if (wert >= ziel) ende(true); } }
      if (g === 'kreis') { const cx = cv.width / 2, cy = cv.height / 2, a1 = Math.atan2(letzt[1] - cy, letzt[0] - cx), a2 = Math.atan2(p[1] - cy, p[0] - cx); let d = a2 - a1; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; winkel += Math.abs(d); wert = winkel / (2 * Math.PI); zeige(wert / ziel); if (wert >= ziel) ende(true); }
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(letzt[0], letzt[1]); c.lineTo(p[0], p[1]); c.stroke();
      letzt = p;
    };
    feld.onpointerup = () => { start = null; if (g === 'halten') halt = null; };
  },
  // Getränke laufen jetzt als Minispiel (js/sim_kochen.js)
  getraenk(d) { getraenkMachen(d); },
};
