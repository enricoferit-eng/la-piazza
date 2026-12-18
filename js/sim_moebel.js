'use strict';
// =====================================================================================================
//  MÖBEL (User-Wunsch 16.11.2026): Tische und Stühle kaufen, verschieben, zusammenschieben.
//  - Ein Tisch besteht aus 1–3 Tischplatten in einer Reihe. Jede Platte hat 2 Plätze (Stuhl links/rechts bzw. oben/unten).
//    Zwei Tische aufeinander ziehen = ein großer Tisch mit Stühlen ringsum (wird als 4er/6er erkannt).
//  - Höchstens so viele Platten wie im echten Restaurant (Plan). Am Anfang fehlen ein paar (startOhne).
//  - Stühle sind extra: Ein Tisch hat nur so viele Plätze, wie Stühle da sind.
//  - Jeder Platz wird geprüft: passt er rein, und kommen Gäste und Kellner danach noch überall hin?
//  Gespeichert in k.einrichtung[karte] = { tische: [{ id, teile, o }], lager, stuehle, max }.
// =====================================================================================================
// Alle Bereiche haben eigene Möbel (User-Wunsch 17.11.2026). Garten und Bubbles: feste Plätze, man kauft einen Tisch mit Stühlen bzw. eine Bubble dazu.
const MOEBEL = { karten: ['piazza', 'cafe', 'nebenraum', 'garten_sommer', 'garten_winter'], preisTisch: 150, preisStuhl: 30, pitch: 24, halb: 8.5,
  startOhne: { piazza: ['P8', 'P9', 'P10', 'P11', 'P12', 'P13'], cafe: ['C3', 'C7', 'C8'], nebenraum: ['N2'] }, v: 2,
  fest: { garten_sommer: { start: 10, preis: 220, was: 'Gartentisch mit 4 Stühlen' }, garten_winter: { start: 4, preis: 650, was: 'Bubble' } },
  art: { piazza: 'eckig', cafe: 'marmor', nebenraum: 'marmor' }, name: { piazza: 'La Piazza', cafe: 'Café', nebenraum: 'Café: Nebenraum', garten_sommer: 'Sommergarten', garten_winter: 'Raclette Bubbles' },
  bild: { piazza: ['obj/tisch_piazza2', 'obj/stuhl_gruen'], cafe: ['obj/tisch_cafe_dunkel', 'obj/stuhl_rattan'], nebenraum: ['obj/tisch_marmor', 'obj/stuhl_rattan'], garten_sommer: ['obj/tisch_piazza', 'obj/stuhl'], garten_winter: ['obj/bubble', 'obj/stuhl_fell'] } };
function istMoebelTisch(t) { return !t.bank && t.art !== 'bubble'; }
function plattenVon(t) { return (t.teile || [[t.x, t.y]]).length; }

// ---------- Stand im Konto ----------
function moebelStart(kid) {
  const F = MOEBEL.fest[kid];
  if (F) { const ids = (KARTEN[kid].tische || []).map(t => t.id); return { fest: true, ids: ids.slice(0, F.start), max: ids.length, tische: [], lager: 0, stuehle: 0, v: MOEBEL.v }; }
  const orig = (KARTEN[kid].tische || []).filter(istMoebelTisch), ohne = MOEBEL.startOhne[kid] || [];
  const max = orig.reduce((a, t) => a + plattenVon(t), 0);
  const tische = orig.filter(t => !ohne.includes(t.id)).map(t => ({ id: t.id, art: t.art, teile: (t.teile || [[t.x, t.y]]).map(q => q.slice()), o: t.stuehle && t.stuehle[0] && (t.stuehle[0][2] === 0 || t.stuehle[0][2] === 180) ? 'ob' : 'lr' }));
  const platten = tische.reduce((a, t) => a + t.teile.length, 0);
  return { tische, lager: 0, stuehle: platten * 2, max, v: MOEBEL.v };
}
function moebelStand(kid, k) {
  k = k || (typeof K === 'function' ? K() : null);
  if (!k || !MOEBEL.karten.includes(kid) || !KARTEN[kid]) return null;
  k.einrichtung = k.einrichtung || {};
  if (!k.einrichtung[kid] || k.einrichtung[kid].v !== MOEBEL.v) k.einrichtung[kid] = moebelStart(kid);   // neue Startaufstellung (weniger Tische)
  return k.einrichtung[kid];
}
function plattenBesitz(st) { return st.tische.reduce((a, t) => a + t.teile.length, 0) + st.lager; }
// Für baueWelt: feste Tische vom Plan + die eigenen Möbel
function moebelTischeFuer(kid, planTische) {
  const st = moebelStand(kid); if (!st) return planTische;
  if (st.fest) return planTische.filter(t => st.ids.includes(t.id));
  return planTische.filter(t => !istMoebelTisch(t)).concat(st.tische.map(s => ({ id: s.id, art: s.art || MOEBEL.art[kid] || 'eckig', x: s.teile[0][0], y: s.teile[0][1], teile: s.teile.map(q => q.slice()), plaetze: s.teile.length * 2, bank: false, moebel: true, o: s.o })));
}

// ---------- Form eines Tisches ----------
function moebelLayout(T) {
  const n = T.teile.length, h = MOEBEL.halb; delete T._box; delete T.rund;
  T.x = T.teile.reduce((a, q) => a + q[0], 0) / n; T.y = T.teile.reduce((a, q) => a + q[1], 0) / n;
  T.plaetze = n * 2;
  if (n > 1) { gruppeLayout(T); if (T.rund) { const R = T.rund; T.rect = { x0: R.x - R.r, y0: R.y - R.r, x1: R.x + R.r, y1: R.y + R.r }; } }
  else { const [x, y] = T.teile[0]; T.rect = { x0: x - h, y0: y - h, x1: x + h, y1: y + h }; T.stuehle = T.o === 'ob' ? [[x, y - h - 6, 180], [x, y + h + 6, 0]] : [[x - h - 6, y, 90], [x + h + 6, y, 270]]; T.r = h + 5; }
  T.stuehleAlle = T.stuehle.slice();
}
// Stühle aus dem Besitz auf die Tische verteilen (der Reihe nach)
function moebelStuehleVerteilen(kid) {
  const st = moebelStand(kid); if (!st || st.fest) return;
  let rest = st.stuehle;
  const liste = WELT.tische.filter(t => t.moebel && t.karte === kid);   // Reihenfolge = Aufstellen: neue Tische bekommen zuletzt Stühle
  for (const T of liste) { const voll = T.stuehleAlle || T.stuehle || []; const n = Math.min(voll.length, Math.max(0, rest)); T.stuehle = voll.slice(0, n); rest -= n; T.plaetze = n; T.sitze = sitzeFuer(T); }
}
// Fläche, die ein Tisch mit Stühlen braucht
function fussabdruck(T) {
  let x0 = T.rect.x0, y0 = T.rect.y0, x1 = T.rect.x1, y1 = T.rect.y1;
  for (const s of T.stuehleAlle || T.stuehle || []) { x0 = Math.min(x0, s[0] - 5); y0 = Math.min(y0, s[1] - 5); x1 = Math.max(x1, s[0] + 5); y1 = Math.max(y1, s[1] + 5); }
  return { x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 };
}
function fussVonPlan(t) { if (t.art === 'bubble') return { x0: t.x - t.r, y0: t.y - t.r, x1: t.x + t.r, y1: t.y + t.r }; if (t.rect) return fussabdruck(t); const b = tischBox(t); let r = { x0: b[0], y0: b[1], x1: b[2], y1: b[3] }; for (const s of t.stuehle || []) { r.x0 = Math.min(r.x0, s[0] - 5); r.y0 = Math.min(r.y0, s[1] - 5); r.x1 = Math.max(r.x1, s[0] + 5); r.y1 = Math.max(r.y1, s[1] + 5); } return r; }
const rechteckeTreffen = (a, b, luft = 0) => a.x0 < b.x1 + luft && a.x1 + luft > b.x0 && a.y0 < b.y1 + luft && a.y1 + luft > b.y0;
function probeTisch(teile, o, id, art) { const T = { id: id || '?', art: art || 'eckig', teile: teile.map(q => q.slice()), o, moebel: true }; moebelLayout(T); return T; }

// ---------- Passt das? ----------
function platzOk(kid, T, ohne) {
  const f = fussabdruck(T), Z = WELT.zelle, frei = WELT.freiBasis;
  if (!inPoly(T.x, T.y, KARTEN[kid].poly)) return false;
  for (let y = f.y0; y <= f.y1; y += 2) for (let x = f.x0; x <= f.x1; x += 2) { const gx = Math.floor(x / Z), gy = Math.floor(y / Z); if (gx < 0 || gy < 0 || gx >= WELT.gw || gy >= WELT.gh || frei[gy * WELT.gw + gx] !== 1) return false; }
  for (const t of WELT.tische) { if (ohne.includes(t) || t === T) continue; if (rechteckeTreffen(f, fussVonPlan(t), 1)) return false; }
  return true;
}
// Kommen Gäste und Kellner nach der Änderung noch überall hin? (Breitensuche über das Raster)
function allesErreichbar(kid, tische) {
  const { gw, gh, zelle: Z } = WELT, f = WELT.freiBasis.slice();
  const sperr = (x0, y0, x1, y1) => { for (let gy = Math.max(0, Math.floor(y0 / Z)); gy <= Math.min(gh - 1, Math.floor(y1 / Z)); gy++) for (let gx = Math.max(0, Math.floor(x0 / Z)); gx <= Math.min(gw - 1, Math.floor(x1 / Z)); gx++) f[gy * gw + gx] = 0; };
  for (const t of tische) { if (t.art === 'bubble') sperr(t.x - t.r, t.y - t.r, t.x + t.r, t.y + t.r); else if (t.rect) sperr(t.rect.x0 - 1, t.rect.y0 - 1, t.rect.x1 + 1, t.rect.y1 + 1); else { const b = tischBox(t); sperr(b[0], b[1], b[2], b[3]); } }
  const R = Object.values(WELT.reviere).find(r => r.karten && r.karten.includes(kid));
  const start = R && R.empfang ? [R.empfang.x, R.empfang.y] : [KARTEN[kid].poly[0][0] + 10, KARTEN[kid].poly[0][1] + 10];
  const zelle = (x, y) => [Math.floor(x / Z), Math.floor(y / Z)];
  let [sx, sy] = zelle(...start); if (!f[sy * gw + sx]) { let best = null; for (let r = 1; r < 8 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!best && f[(sy + dy) * gw + sx + dx]) best = [sx + dx, sy + dy]; if (!best) return false; [sx, sy] = best; }
  const da = new Uint8Array(gw * gh), q = [sy * gw + sx]; da[q[0]] = 1;
  for (let i = 0; i < q.length; i++) { const c = q[i], x = c % gw, y = (c - x) / gw; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue; const n = ny * gw + nx; if (!da[n] && f[n]) { da[n] = 1; q.push(n); } } }
  const nahDa = (x0, y0, x1, y1) => { for (let gy = Math.floor((y0 - 7) / Z); gy <= Math.floor((y1 + 7) / Z); gy++) for (let gx = Math.floor((x0 - 7) / Z); gx <= Math.floor((x1 + 7) / Z); gx++) if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && da[gy * gw + gx]) return true; return false; };
  for (const t of tische) { if (t.karte && t.karte !== kid) continue; const r = t.rect || { x0: t.x - 8, y0: t.y - 8, x1: t.x + 8, y1: t.y + 8 }; if (!nahDa(r.x0, r.y0, r.x1, r.y1)) return false; }
  // Theke, Durchreiche und Treppe müssen auch erreichbar bleiben
  const punkte = kid === 'piazza' ? [[WELT.theken.piazza_theke.sx, WELT.theken.piazza_theke.sy], [WELT.ausgaben.piazza_theke.sx, WELT.ausgaben.piazza_theke.sy], KARTEN.piazza.treppe.fuss] : kid === 'cafe' ? [[WELT.theken.cafe_theke.sx, WELT.theken.cafe_theke.sy], [WELT.ausgaben.cafe_theke.sx, WELT.ausgaben.cafe_theke.sy]] : [];
  for (const p of punkte) if (!nahDa(p[0], p[1], p[0], p[1])) return false;
  return true;
}
function tischeMit(T, ohne) { return WELT.tische.filter(t => !ohne.includes(t) && t !== T).concat([T]); }
// Nächster freier Platz für einen Tisch mit n Platten (nahe bei x, y)
function freierPlatz(kid, n = 1, nahe, ohne = []) {
  const b = bbox(KARTEN[kid].poly), mx = nahe ? nahe[0] : b.x + b.w / 2, my = nahe ? nahe[1] : b.y + b.h / 2, P = MOEBEL.pitch, kand = [];
  for (let y = b.y + 14; y < b.y + b.h - 10; y += 6) for (let x = b.x + 14; x < b.x + b.w - 10; x += 6) kand.push([x, y, (x - mx) ** 2 + (y - my) ** 2]);
  kand.sort((a, c) => a[2] - c[2]);
  let versuche = 0;
  for (const [x, y] of kand) for (const o of ['lr', 'ob']) {
    const teile = []; for (let i = 0; i < n; i++) teile.push(o === 'lr' ? [x, y + i * P] : [x + i * P, y]);
    const T = probeTisch(teile, o, null, MOEBEL.art[kid]); if (!platzOk(kid, T, ohne)) continue;
    if (++versuche > 40) return null;
    if (allesErreichbar(kid, tischeMit(T, ohne))) return { teile, o };
  }
  return null;
}

// ---------- Änderungen anwenden ----------
function moebelSpeichern(kid) {
  const st = moebelStand(kid); if (!st) return;
  st.tische = WELT.tische.filter(t => t.moebel && t.karte === kid).map(t => ({ id: t.id, art: t.art, teile: t.teile.map(q => [Math.round(q[0] * 2) / 2, Math.round(q[1] * 2) / 2]), o: t.o }));
  profilSpeichern();
}
function weltNachMoebel(kid) {
  for (const t of WELT.tische) if (t.moebel) moebelLayout(t);
  moebelStuehleVerteilen(kid);
  baueRaster(); for (const t of WELT.tische) t.stand = standPunkt(t);
  zeichneKarte(); moebelSpeichern(kid);
}
function neueTischId(kid) { const pre = (KARTEN[kid].tische[0] || { id: 'P1' }).id.replace(/\d+$/, ''); let n = 1; const ids = new Set(WELT.tische.map(t => t.id)); while (ids.has(pre + n)) n++; return pre + n; }
function tischHinstellen(kid, platz) {
  const R = Object.values(WELT.reviere).find(r => r.karten.includes(kid));
  const T = Object.assign(probeTisch(platz.teile, platz.o, neueTischId(kid), MOEBEL.art[kid]), { revier: R ? R.id : kid, karte: kid, zustand: 'frei', gruppe: null, reserv: null, dreck: 0, verbunden: null, vergessen: false });
  T.sitze = sitzeFuer(T); WELT.tische.push(T); WELT.tischById[T.id] = T; return T;
}
// Gekaufte Tische aus dem Lager aufstellen, wo Platz ist (beim Kauf und morgens)
function lagerAufstellen(kid) {
  const st = moebelStand(kid); if (!st || st.fest || !WELT.freiBasis) return 0; let n = 0;
  while (st.lager > 0) { const p = freierPlatz(kid, 1); if (!p) break; tischHinstellen(kid, p); st.lager--; n++; }
  if (n) weltNachMoebel(kid); return n;
}
function moebelGesperrt(t) { return !!(t.gruppe || t.zustand !== 'frei' || (typeof tischReserviertFuer === 'function' && tischReserviertFuer(t))); }

// ---------- Kaufen (aus dem Laden) ----------
function moebelBereich(kid) { return RESTAURANT.bereiche.find(b => (b.karten || []).includes(kid) || (b.sommer && b.sommer.karte === kid) || (b.winter && b.winter.karte === kid)); }
function moebelBereichOffen(kid, k) { const b = moebelBereich(kid); return !b || !b.frei || (k.stufe || 1) >= b.frei; }
function moebelInfo(kid, k) {
  const st = moebelStand(kid, k); if (!st) return null;
  if (st.fest) return { st, fest: true, anzahl: st.ids.length, max: st.max, plaetze: (KARTEN[kid].tische || []).filter(t => st.ids.includes(t.id)).reduce((a, t) => a + t.plaetze, 0) };
  const platten = plattenBesitz(st), plaetze = platten * 2;
  return { st, platten, max: st.max, stuehle: st.stuehle, plaetze, aufgestellt: st.tische.reduce((a, t) => a + t.teile.length * 2, 0) };
}
function tischKaufen(k, kid, trotzdem) {
  const i = moebelInfo(kid, k); if (!i) return { ok: false };
  if (i.fest) {
    const F = MOEBEL.fest[kid];
    if (i.anzahl >= i.max) return { ok: false, text: 'Mehr passen nicht in den ' + MOEBEL.name[kid] + '.' };
    if (k.konto < F.preis) return { ok: false, text: 'Dafür reicht das Geld noch nicht.' };
    const id = KARTEN[kid].tische.map(t => t.id).find(x => !i.st.ids.includes(x));
    k.konto -= F.preis; kontoAusgabe(k, 'Möbel: ' + F.was, F.preis); i.st.ids.push(id);
    let sofort = false;
    if (T && WELT.tische && WELT.reviere) { const R = Object.values(WELT.reviere).find(r => (r.karten || []).includes(kid)); const t = KARTEN[kid].tische.find(x => x.id === id); if (R && t) { festAufstellen(R.id, kid, t); sofort = true; } }
    profilSpeichern(); return { ok: true, text: F.was + ' gekauft' + (sofort ? ' und aufgestellt!' : '. Steht da, sobald die Saison da ist.') };
  }
  if (i.platten >= i.max) return { ok: false, text: 'Mehr Tische passen nicht ins ' + (MOEBEL.name[kid] || 'Restaurant') + '.' };
  if (k.konto < MOEBEL.preisTisch) return { ok: false, text: 'Dafür reicht das Geld noch nicht.' };
  const platzDa = T && WELT.freiBasis ? !!freierPlatz(kid, 1) : true;
  if (!platzDa && !trotzdem) return { ok: false, frage: true, text: 'Gerade ist kein Platz frei. Trotzdem kaufen? Er kommt ins Lager.' };
  k.konto -= MOEBEL.preisTisch; kontoAusgabe(k, 'Möbel: Tisch', MOEBEL.preisTisch); i.st.lager++;
  if (T && WELT.freiBasis) lagerAufstellen(kid);
  profilSpeichern(); return { ok: true, text: i.st.lager ? 'Tisch gekauft. Er steht im Lager.' : 'Tisch gekauft und aufgestellt!' };
}
function stuhlKaufen(k, kid, trotzdem) {
  const i = moebelInfo(kid, k); if (!i) return { ok: false };
  if (i.stuehle >= i.plaetze) return { ok: false, text: 'Jeder Tisch hat schon alle Stühle.' };
  if (k.konto < MOEBEL.preisStuhl) return { ok: false, text: 'Dafür reicht das Geld noch nicht.' };
  if (i.stuehle >= i.aufgestellt && !trotzdem) return { ok: false, frage: true, text: 'Alle aufgestellten Tische haben schon Stühle. Trotzdem kaufen?' };
  k.konto -= MOEBEL.preisStuhl; kontoAusgabe(k, 'Möbel: Stuhl', MOEBEL.preisStuhl); i.st.stuehle++;
  if (T && WELT.freiBasis) weltNachMoebel(kid); else profilSpeichern();
  return { ok: true, text: 'Stuhl gekauft.' };
}

// ---------- Einrichten: Tische ziehen, zusammenschieben, trennen ----------
const Einrichten = {
  an: false, kid: 'piazza', drag: null, auswahl: null,
  start(kid = 'piazza') {
    if (!T || !moebelStand(kid)) { HUD.toast('Einrichten geht im Spiel über dein Handy.', 'ausruf'); return; }
    this.an = true; this.kid = kid; this.auswahl = null; SPIEL.pausiert = true;
    if (Handy.offen) Handy.zu(); if (Tablet.offen) Tablet.zu(); if (Kochen.offen) Kochen.zu();
    const b = bbox(KARTEN[kid].poly); Kamera.folgen = false; const v = Kamera.sicht(); Kamera.x = b.x + b.w / 2 - v.w / 2; Kamera.y = b.y + b.h / 2 - v.h / 2; Kamera.klemmen();
    let o = $('#einrichten'); if (!o) { o = el('div', '', ''); o.id = 'einrichten'; document.body.appendChild(o); }
    o.hidden = false; this.leiste(); Ton.spiel('tipp');
  },
  leiste() {
    const st = moebelStand(this.kid), o = $('#einrichten');
    o.innerHTML = `<div class="ei-leiste"><b>Einrichten</b><span>Tisch ziehen. Auf einen anderen = zusammen.</span>${st.lager ? `<button class="knopf klein" id="eiLager">Lager: ${st.lager} aufstellen</button>` : ''}<button class="knopf gruen klein" id="eiFertig">Fertig</button></div><div class="ei-menue" id="eiMenue" hidden></div>`;
    $('#eiFertig').onclick = () => this.ende();
    const l = $('#eiLager'); if (l) l.onclick = () => { const n = lagerAufstellen(this.kid); HUD.toast(n ? 'Aufgestellt!' : 'Kein Platz frei.', n ? 'stern' : 'ausruf'); this.leiste(); };
  },
  ende() {
    this.an = false; this.drag = null; this.auswahl = null; $('#einrichten').hidden = true;
    weltNachMoebel(this.kid); SPIEL.pausiert = false; Kamera.aufSpieler(true); Ton.spiel('pling');
  },
  tischBei(x, y) { return WELT.tische.find(t => t.moebel && t.karte === this.kid && t.rect && x >= t.rect.x0 - 3 && x <= t.rect.x1 + 3 && y >= t.rect.y0 - 3 && y <= t.rect.y1 + 3); },
  runter(e) {
    const [x, y] = Kamera.zuWelt(e.clientX, e.clientY), t = this.tischBei(x, y);
    $('#eiMenue').hidden = true;
    if (!t) return false;
    if (moebelGesperrt(t)) { HUD.toast('An dem Tisch sitzen Gäste oder er ist reserviert.', 'schloss'); return true; }
    this.drag = { t, sx: x, sy: y, alt: t.teile.map(q => q.slice()), bewegt: false, px: e.clientX, py: e.clientY };
    t.versteckt = true; zeichneKarte(); return true;
  },
  zieh(e) {
    const d = this.drag; if (!d) return false;
    if (Math.hypot(e.clientX - d.px, e.clientY - d.py) > 8) d.bewegt = true;
    const [x, y] = Kamera.zuWelt(e.clientX, e.clientY), dx = Math.round((x - d.sx) / 2) * 2, dy = Math.round((y - d.sy) / 2) * 2;
    d.t.teile = d.alt.map(q => [q[0] + dx, q[1] + dy]); moebelLayout(d.t);
    d.ziel = this.zusammenZiel(d.t); d.ok = d.ziel ? true : platzOk(this.kid, d.t, [d.t]);
    return true;
  },
  zusammenZiel(A) {
    const fa = A.rect;
    const l = WELT.tische.filter(B => B !== A && B.moebel && B.karte === this.kid && !moebelGesperrt(B) && rechteckeTreffen(fa, B.rect, 9) && A.teile.length + B.teile.length <= 4); l.sort((p, q) => abst(A.x, A.y, p.x, p.y) - abst(A.x, A.y, q.x, q.y)); return l[0] || null;
  },
  hoch(e) {
    const d = this.drag; if (!d) return false; this.drag = null; const A = d.t; delete A.versteckt;
    const zurueck = text => { A.teile = d.alt; moebelLayout(A); if (text) { HUD.toast(text, 'ausruf'); Ton.spiel('warnung', 0.4); } weltNachMoebel(this.kid); };
    if (!d.bewegt) { A.teile = d.alt; moebelLayout(A); zeichneKarte(); this.menue(A, e); return true; }
    if (d.ziel) {
      const B = d.ziel, quer = B.teile.length > 1 ? B.teile[0][1] === B.teile[1][1] : Math.abs(A.x - B.x) >= Math.abs(A.y - B.y);
      const achse = quer ? 0 : 1, seite = Math.sign((achse ? A.y - B.y : A.x - B.x) || 1), P = MOEBEL.pitch;
      const sortiert = B.teile.slice().sort((p, q) => p[achse] - q[achse]), ende = seite > 0 ? sortiert[sortiert.length - 1] : sortiert[0];
      const neu = sortiert.slice(); for (let i = 1; i <= A.teile.length; i++) { const q = ende.slice(); q[achse] += seite * P * i; neu.push(q); }
      const probe = probeTisch(neu, quer ? 'ob' : 'lr', B.id, B.art);
      if (!platzOk(this.kid, probe, [A, B]) || !allesErreichbar(this.kid, tischeMit(probe, [A, B]))) return zurueck('Zum Zusammenschieben ist da zu wenig Platz.');
      B.teile = neu; B.o = quer ? 'ob' : 'lr'; WELT.tische = WELT.tische.filter(t => t !== A); delete WELT.tischById[A.id];
      Ton.spiel('pling'); HUD.toast('Zusammengeschoben: Tisch für ' + neu.length * 2 + '!', 'stern'); weltNachMoebel(this.kid); return true;
    }
    if (!platzOk(this.kid, A, [A])) return zurueck('Da passt der Tisch nicht hin.');
    if (!allesErreichbar(this.kid, WELT.tische)) return zurueck('Dann kommt keiner mehr durch.');
    Ton.spiel('tipp'); weltNachMoebel(this.kid); return true;
  },
  menue(A, e) {
    const m = $('#eiMenue'); m.hidden = false; m.style.left = Math.min(innerWidth - 180, e.clientX) + 'px'; m.style.top = Math.max(60, e.clientY - 60) + 'px';
    m.innerHTML = (A.teile.length > 1 ? '<button class="knopf klein" data-ei="trennen">Trennen</button>' : '<button class="knopf klein" data-ei="drehen">Drehen</button>') + '<button class="knopf klein grau" data-ei="lager">Ins Lager</button>';
    $$('[data-ei]', m).forEach(b => b.onclick = () => { m.hidden = true; this[b.dataset.ei](A); });
  },
  drehen(A) { const alt = A.o; A.o = A.o === 'lr' ? 'ob' : 'lr'; moebelLayout(A); if (!platzOk(this.kid, A, [A]) || !allesErreichbar(this.kid, WELT.tische)) { A.o = alt; moebelLayout(A); HUD.toast('Zum Drehen ist zu wenig Platz.', 'ausruf'); return; } weltNachMoebel(this.kid); },
  trennen(A) {
    const st = moebelStand(this.kid), weg = A.teile.pop(); moebelLayout(A);
    const p = freierPlatz(this.kid, 1, weg); if (p) tischHinstellen(this.kid, p); else st.lager++;
    HUD.toast(p ? 'Getrennt.' : 'Getrennt. Kein Platz frei: Die Platte ist im Lager.', 'stern'); weltNachMoebel(this.kid); this.leiste();
  },
  lager(A) { const st = moebelStand(this.kid); st.lager += A.teile.length; WELT.tische = WELT.tische.filter(t => t !== A); delete WELT.tischById[A.id]; weltNachMoebel(this.kid); this.leiste(); },
  // Zeichnen über der Karte: gezogener Tisch (grün = passt, rot = passt nicht), Schlösser auf belegten Tischen
  zeichnen(c) {
    if (!this.an) return;
    for (const t of WELT.tische) if (t.moebel && t.karte === this.kid && moebelGesperrt(t)) icon(c, 'ui/schloss', t.x, t.y, 9);
    const d = this.drag; if (!d) return;
    const f = fussabdruck(d.t); c.save(); c.fillStyle = d.ok ? 'rgba(80,200,110,.35)' : 'rgba(230,70,60,.35)'; c.strokeStyle = d.ok ? '#3BB54A' : '#E53935'; c.lineWidth = 1.2; rr(c, f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0, 3); c.fill(); c.stroke(); c.restore();
    if (d.ziel) { const r = d.ziel.rect; c.save(); c.strokeStyle = '#FFD36B'; c.lineWidth = 2; rr(c, r.x0 - 3, r.y0 - 3, r.x1 - r.x0 + 6, r.y1 - r.y0 + 6, 3); c.stroke(); c.restore(); }
    moebelZeichnen(c, Object.assign({}, d.t, { versteckt: false }));
  },
};
// Eingabe im Einrichten-Modus abfangen (vor dem normalen Tippen/Kamera-Ziehen)
cv.addEventListener('pointerdown', e => { if (Einrichten.an && Einrichten.runter(e)) { e.stopImmediatePropagation(); cv.setPointerCapture(e.pointerId); } }, true);
cv.addEventListener('pointermove', e => { if (Einrichten.an && Einrichten.drag && Einrichten.zieh(e)) e.stopImmediatePropagation(); }, true);
cv.addEventListener('pointerup', e => { if (Einrichten.an && Einrichten.drag && Einrichten.hoch(e)) e.stopImmediatePropagation(); }, true);

// Garten/Bubbles: gekauften Tisch an seinen festen Platz stellen (wie in baueWelt)
function festAufstellen(rid, kid, t) {
  const A = Object.assign({}, t, { revier: rid, karte: kid, zustand: 'frei', gruppe: null, reserv: null, dreck: 0, verbunden: null, vergessen: false });
  A.teile = t.teile || [[t.x, t.y]]; A.r = t.art === 'bubble' ? t.r : t.art === 'raute' ? 13 : 11;
  if (A.teile.length > 1) gruppeLayout(A); A.sitze = sitzeFuer(A);
  WELT.tische.push(A); WELT.tischById[A.id] = A;
  baueRaster(); for (const x of WELT.tische) x.stand = standPunkt(x); zeichneKarte();
}
