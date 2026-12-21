'use strict';
// Zeichnen, Kamera, Eingabe und der Spiel-Takt.
const cv = $('#welt'), ctx = cv.getContext('2d');
let DPR = 1, BW = 0, BH = 0;
function groesse() { DPR = Math.min(2, window.devicePixelRatio || 1); BW = innerWidth; BH = innerHeight; cv.width = BW * DPR; cv.height = BH * DPR; cv.style.width = BW + 'px'; cv.style.height = BH + 'px'; Kamera.klemmen(); }
const Kamera = {
  x: 200, y: 600, zoom: 2.4, folgen: true,
  sicht() { return { x: this.x, y: this.y, w: BW / this.zoom, h: BH / this.zoom }; },
  minZoom() { return this.zoom; },
  grenzen() { const og = T && T.spieler && ebene(T.spieler.x) === 'og'; return og ? [690, 545, 906, 835] : [0, 0, 680, 960]; },
  // B-005: Handy hochkant (schmaler als 600 px), im Erdgeschoss: weiter herausgezoomt, nicht unter den Gehweg, Spieler auf 40 % Höhe
  hoch() { return BH > BW && BW < 600 && !(T && T.spieler && ebene(T.spieler.x) === 'og'); },
  klemmen() { if (typeof WELT === 'undefined' || !WELT.w) return; const hoch = this.hoch(); this.zoom = hoch ? klemm(BW / 360, 1.0, 4.2) : klemm(Math.min(BW / 300, BH / 230), 2.4, 4.2); const v = this.sicht(), [a, b, c, d] = this.grenzen(); const ro = 100 / this.zoom, ru = hoch ? 0 : 120 / this.zoom, rs = 60 / this.zoom;   // Rand, damit Tische unter Uhr, Aufgaben und Tablett hervorgeschoben werden können
    this.x = v.w >= c - a ? (a + c) / 2 - v.w / 2 : klemm(this.x, a - rs, c - v.w + rs); this.y = v.h >= d - b ? (b + d) / 2 - v.h / 2 : klemm(this.y, b - ro, d - v.h + ru); },
  aufSpieler(sofort) { if (!T) return; this.folgen = true; this.klemmen(); const v = this.sicht(); this.x = T.spieler.x - v.w / 2; this.y = T.spieler.y - v.h / 2; this.klemmen(); },
  schritt(dt) { if (!T || !this.folgen) return; const v = this.sicht(), hin = T.kameraHin && performance.now() < T.kameraHin.bis ? T.kameraHin : null;   // Hochformat: kurz zur neu gesetzten Gruppe schwenken
    const zx = (hin ? hin.x : T.spieler.x) - v.w / 2, zy = (hin ? hin.y : T.spieler.y) - v.h * (this.hoch() ? 0.4 : 0.55); this.x += (zx - this.x) * Math.min(1, dt * 3); this.y += (zy - this.y) * Math.min(1, dt * 3); this.klemmen(); },
  zuWelt(px, py) { return [this.x + px / this.zoom, this.y + py / this.zoom]; },
  zuBild(wx, wy) { return [(wx - this.x) * this.zoom, (wy - this.y) * this.zoom]; },
};
// ---------- Zeichnen ----------
// Figuren: Beim Laufen echte Lauf-Animation (8 Bilder, restaurant/spiel/lauf.js), im Stehen das Standbild mit leichtem Atmen
const figVersatz = {};
// 3D-Figuren (restaurant/spiel/fig3d.js): Bogen mit 5 Blickrichtungen, nach links gespiegelt. Richtung kommt aus der Bewegung (opt.obj).
const RICHTUNG_WINKEL = [0, 45, 90, -45, -90];
function tischBox(t) {
  if (t._box) return t._box;
  if (t.rect) return (t._box = [t.rect.x0, t.rect.y0, t.rect.x1, t.rect.y1]);
  const r = t.art === 'raute' ? 12 : t.art === 'marmor' ? 9 : 10; let b = [1e9, 1e9, -1e9, -1e9];
  for (const [qx, qy] of t.teile || [[t.x, t.y]]) b = [Math.min(b[0], qx - r), Math.min(b[1], qy - r), Math.max(b[2], qx + r), Math.max(b[3], qy + r)];
  return (t._box = b);
}
function figur3d(c, fig, x, y, h, opt) {
  const F = FIG3D[fig], im = bild('fig3d/' + fig); if (!im) return false;
  const o = opt.obj, tt = performance.now() / 1000;
  let vx = opt.richtung < 0 ? -1 : 1, vy = 0.35;
  if (o) {
    if (o._fx != null) { const dx = x - o._fx, dy = y - o._fy, d = Math.hypot(dx, dy); if (d > 0.05) { o._vx = (o._vx || 0) * 0.6 + dx / d * 0.4; o._vy = (o._vy || 0) * 0.6 + dy / d * 0.4; } }
    o._fx = x; o._fy = y; if (o._vx != null) { vx = o._vx; vy = o._vy; }
    if (opt.sitzt) { if (opt.zu) { const dx = opt.zu.x - x, dy = opt.zu.y - y, d = Math.hypot(dx, dy) || 1; vx = dx / d; vy = dy / d; } else { vx = opt.richtung < 0 ? -1 : 1; vy = 0.6; } }
  }
  const wink = Math.atan2(vy, Math.abs(vx)) * 180 / Math.PI;
  let reihe = 0, best = 999; RICHTUNG_WINKEL.forEach((w, i) => { const d = Math.abs(w - wink); if (d < best) { best = d; reihe = i; } });
  const links = vx < -0.05, lauf = !!opt.laeuft;
  const v = figVersatz[fig] != null ? figVersatz[fig] : (figVersatz[fig] = Math.random());
  const sitzBild = opt.sitzt && F.sitz;   // echte Sitz-Pose (Hüfte und Knie geknickt), beim Essen Hand zum Mund
  const spalte = sitzBild ? F.lauf + F.steh + (opt.isst && F.sitz > 1 ? Math.floor((tt + v * 3) * 1.3) % 2 : 0) : lauf ? Math.floor((tt + v) * F.takt * (opt.tempo || 0.85)) % F.lauf : F.lauf;
  const hh = h * 1.32, ww = hh * F.w / F.h;
  c.save();
  // Sitzt der Gast hinter oder neben dem Tisch, verschwinden die Beine unter der Tischplatte (nicht über dem Tisch zeigen)
  if (sitzBild && opt.zu && opt.zu.art !== 'bubble' && opt.zu.y - y > -3) { const b = tischBox(opt.zu); c.beginPath(); c.rect(x - 200, y - 200, 400, 400); c.rect(b[0], b[1], b[2] - b[0], b[3] - b[1]); c.clip('evenodd'); }
  if (!opt.keinSchatten) { c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y, hh * 0.17, hh * 0.06, 0, 0, 7); c.fill(); }
  c.translate(x, y); if (links) c.scale(-1, 1);
  if (!lauf && !sitzBild) c.scale(1, 1 + Math.sin(tt * 2.2 + x) * 0.012);
  if (opt.traurig) c.globalAlpha = 0.85;
  c.drawImage(im, spalte * F.w, reihe * F.h, F.w, F.h, -ww * F.ax, -hh * F.ay, ww, hh);
  c.restore(); return true;
}
function figur(c, fig, x, y, h, opt = {}) {
  if (typeof FIG3D !== 'undefined' && FIG3D[fig] && figur3d(c, fig, x, y, h, opt)) return;
  h *= 1.2;
  const L = opt.laeuft && typeof LAUF !== 'undefined' && LAUF[fig], tt = performance.now() / 1000;
  const v = figVersatz[fig] != null ? figVersatz[fig] : (figVersatz[fig] = Math.random());
  let im = null, mitte = 0.5, ph = 0;
  // Lauf-Phase: 14 Bilder pro Sekunde, zwei Schritte pro Durchgang
  if (L) { const f = (tt + v) * 14; ph = (f % L.n) / L.n; im = bild('lauf/' + fig + '_' + (Math.floor(f) % L.n)); mitte = L.mitte; }
  if (!im) { im = bild('fig/' + fig); mitte = 0.5; ph = ((tt + v) * 2.2) % 1; } if (!im) return;
  const w = h * im.width / im.height;
  // Federnder Lauf: bei jedem Schritt kurz hoch, beim Aufsetzen leicht gestaucht, nach vorn gelehnt
  const schritt = Math.abs(Math.sin(ph * Math.PI * 2)), lauf = !!opt.laeuft;
  const bob = lauf ? -schritt * h * 0.05 : opt.isst ? Math.sin(tt * 3) * 0.4 : 0;
  const quetsch = lauf ? (1 - schritt) * 0.06 : 0;
  c.save();
  if (!opt.keinSchatten) { const sch = 1 - (lauf ? schritt * 0.18 : 0); c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.ellipse(x, y, h * 0.19 * sch, h * 0.065 * sch, 0, 0, 7); c.fill(); }
  c.translate(x, y + bob); if (opt.richtung < 0) c.scale(-1, 1);
  if (lauf) { c.rotate(0.1); c.scale(1 + quetsch, 1 - quetsch); }
  else c.scale(1, 1 + Math.sin(tt * 2.2 + x) * 0.008);
  if (opt.traurig) c.globalAlpha = 0.85;
  c.drawImage(im, -w * mitte, -h, w, h);
  c.restore();
}
function icon(c, k, x, y, s) { const im = bild(k); if (im) c.drawImage(im, x - s / 2, y - s / 2, s, s); }
function sprechblase(c, x, y, w, h) { c.save(); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 3; c.shadowOffsetY = 1; c.fillStyle = '#FFFFFF'; rr(c, x - w / 2, y - h, w, h, 4); c.fill(); c.beginPath(); c.moveTo(x - 3, y - 0.5); c.lineTo(x + 3, y - 0.5); c.lineTo(x, y + 4); c.closePath(); c.fill(); c.restore(); }
const WENIG_BEWEGUNG = matchMedia('(prefers-reduced-motion: reduce)');   // „Bewegung reduzieren“: Ausrufezeichen steht still statt zu blinken
function geduldSmiley(c, g, x, y) {
  const P = geduldMax(g), r = g.geduldT / P, gelbAb = SCHICHT.geduldAbzug[1][0], k = r < gelbAb ? 'ui/smiley_gruen' : r < 1 ? 'ui/smiley_gelb' : 'ui/smiley_rot';
  // Ring zeigt die Geduld auch als Form (nicht nur Farbe)
  c.save(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(x, y, 5.6, 0, 7); c.stroke();
  c.strokeStyle = r < gelbAb ? '#3BB54A' : r < 1 ? '#F5B800' : '#E53935'; c.beginPath(); c.arc(x, y, 5.6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.min(1, r % 1.0001 || (r >= 1 ? 1 : 0))), false); c.stroke(); c.restore();
  icon(c, k, x, y, 9);
  if (r >= 1 && (WENIG_BEWEGUNG.matches || Math.floor(performance.now() / 300) % 2)) icon(c, 'ui/ausruf', x + 8, y - 4, 6);
}
// Räume: Nur der Raum, in dem man gerade ist, ist offen. Die anderen liegen unter dem Dach (oder sind im Garten abgedunkelt).
const RAEUME = [{ id: 'cafe', karten: ['cafe'], name: 'Café Sonnenschein', innen: true }, { id: 'nebenraum', karten: ['nebenraum', 'durchgang_neben'], name: 'Nebenraum', innen: true }, { id: 'piazza', karten: ['piazza'], name: 'La Piazza', innen: true }, { id: 'garten', karten: ['garten_winter', 'garten_sommer'], name: 'Garten', innen: false }, { id: 'cafe_kueche', karten: ['cafe_kueche'], name: 'Café-Küche', innen: true }, { id: 'og_kueche', karten: ['og_kueche'], name: 'Küche', innen: true }, { id: 'og', karten: ['og'], name: 'Obergeschoss', innen: true }];
function raumVon(x, y) { const rs = RAEUME.slice().sort((a, b) => (b.id.includes('kueche') ? 1 : 0) - (a.id.includes('kueche') ? 1 : 0)); for (const R of rs) for (const kid of R.karten) { const k = KARTEN[kid]; if (k && k.poly && inPoly(x, y, k.poly) && (kid !== 'garten_winter' || WELT.saison !== 'sommer') && (kid !== 'garten_sommer' || WELT.saison === 'sommer')) return R.id; } return null; }
function raumOffen(x, y) { return true; }
// Noch nicht freigeschaltete Bereiche: Schloss und ab welchem Level (über dem Dach, damit man es immer sieht)
function zeichneSperren(c) {
  if (T.rolle !== 'manager') return;
  // Absperrband an jeder Tür, hinter der ein gesperrter Bereich liegt
  for (const t of KARTEN.umgebung.tueren) {
    const cx = t[0] + t[2] / 2, cy = t[1] + t[3] / 2, quer = t[2] >= t[3];
    const R = gesperrtBei(cx, cy + 22) || gesperrtBei(cx, cy - 22) || gesperrtBei(cx + 22, cy) || gesperrtBei(cx - 22, cy) || gesperrtBei(cx, cy); if (!R) continue;
    c.save(); c.translate(cx, cy); if (!quer) c.rotate(Math.PI / 2);
    const L = Math.max(t[2], t[3]) + 6; c.beginPath(); c.rect(-L / 2, -3, L, 6); c.clip();
    for (let i = -L; i < L; i += 6) { c.fillStyle = ((i / 6) & 1) ? '#FFFFFF' : '#D8433B'; c.beginPath(); c.moveTo(i, -3); c.lineTo(i + 6, -3); c.lineTo(i + 3, 3); c.lineTo(i - 3, 3); c.fill(); }
    c.restore();
    c.save(); c.fillStyle = '#D8433B'; c.beginPath(); c.arc(cx, cy - 10, 7, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke(); c.restore();
    icon(c, 'ui/schloss', cx, cy - 10, 8);
    c.save(); c.font = '700 5.5px Fredoka, sans-serif'; c.textAlign = 'center'; c.lineWidth = 2; c.strokeStyle = '#2B2118'; c.fillStyle = '#FFE08A'; const txt = 'ab Level ' + levelFuerStufe(R.frei); if (levelVon(T.K) >= levelFuerStufe(R.frei) - 1) { c.strokeText(txt, cx, cy + 12); c.fillText(txt, cx, cy + 12); }   // B-025: „ab Level …“ erst ein Level vorher zeigen
    c.restore();
  }
  for (const R of Object.values(WELT.reviere)) {
    if (!(R.frei > T.K.stufe) || R.zu) continue;
    let gross = null; for (const kid of R.karten.length ? R.karten : ['garten_winter']) { const k = KARTEN[kid]; if (!k || !k.poly) continue; const bb = bbox(k.poly); if (!gross || bb.w * bb.h > gross.w * gross.h) gross = bb; }
    if (!gross) continue;
    const mx = gross.x + gross.w / 2, my = gross.y + gross.h / 2, txt = R.name + ' ab Level ' + levelFuerStufe(R.frei);
    c.save(); c.fillStyle = 'rgba(20,25,40,.55)'; rr(c, mx - 60, my - 22, 120, 40, 8); c.fill(); c.restore();
    icon(c, 'ui/schloss', mx, my - 8, 16);
    c.save(); c.font = '700 7px Fredoka'; c.textAlign = 'center'; c.fillStyle = '#FFE08A'; c.fillText(levelVon(T.K) >= levelFuerStufe(R.frei) - 1 ? txt : R.name, mx, my + 11);   // B-025
    c.restore();
  }
}
function zeichneDaecher(c, dt) {
  T.deckung = T.deckung || {};
  const r = raumVon(T.spieler.x, T.spieler.y); if (r) T.raum = r; if (!T.raum) T.raum = 'piazza';
  for (const R of RAEUME) {
    const ziel = R.id === T.raum ? 0 : 1; let a = T.deckung[R.id] == null ? ziel : T.deckung[R.id];
    a += (ziel - a) * Math.min(1, dt * 5); T.deckung[R.id] = a; if (a < 0.02) continue;
    const kid = R.id === 'garten' ? (WELT.saison === 'sommer' ? 'garten_sommer' : 'garten_winter') : null;
    for (const k of (kid ? [kid] : R.karten)) {
      const K_ = KARTEN[k]; if (!K_ || !K_.poly) continue; const b = bbox(K_.poly);
      c.save(); pfadPoly(c, K_.poly); c.clip(); c.globalAlpha = a;
      if (R.id === 'og' && T.raum === 'og_kueche') { c.restore(); continue; } c.fillStyle = 'rgba(15,20,35,.32)'; c.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
      c.restore();
    }
    // Schild und Hinweis, wenn dort etwas zu tun ist
    const k0 = KARTEN[kid || R.karten[0]]; if (!k0 || !k0.poly) continue; const b = bbox(k0.poly);
    c.save(); c.globalAlpha = a; const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const tw = 0;
    const zuTun = T.rolle !== 'koch' ? aufgabenFuer([R.id === 'nebenraum' ? 'cafe' : R.id], true).filter(o => o.g ? raumVon(o.g.x, o.g.y) === R.id : true).length : 0;
    if (zuTun && (istMeinRevier(R.id === 'nebenraum' ? 'cafe' : R.id) || T.rolle === 'manager')) { c.fillStyle = '#D8433B'; c.beginPath(); c.arc(cx + tw / 2 + 12, cy - 6, 6, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#fff'; c.font = '700 7px Fredoka'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(zuTun, cx + tw / 2 + 12, cy - 5.6); }
    c.restore();
  }
}
function zeichneService(dt) {
  const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2B4437'; c.fillRect(0, 0, cv.width, cv.height);
  const z = Kamera.zoom * DPR; c.setTransform(z, 0, 0, z, -Kamera.x * z, -Kamera.y * z); c.imageSmoothingQuality = 'high';
  if (WELT.karte) c.drawImage(WELT.karte, 0, 0, WELT.w, WELT.h);
  const jetzt = performance.now(), blink = Math.floor(jetzt / 350) % 2;
  // geschlossene Bereiche abdunkeln
  for (const R of Object.values(WELT.reviere)) {
    const gesperrt = T.rolle === 'manager' && R.frei > T.K.stufe;
    if (!gesperrt && offenUm(R.id, T.uhr) && !R.zu) continue;
    for (const kid of R.karten.length ? R.karten : ['garten_winter']) { const k = KARTEN[kid]; if (!k || !k.poly) continue; c.fillStyle = gesperrt ? 'rgba(20,25,40,.62)' : 'rgba(20,25,40,.42)'; pfadPoly(c, k.poly); c.fill(); }
  }
  // Tische: Zustand
  const auswahl = T.auswahl, hilfen = T.diff.hilfen;
  for (const t of WELT.tische) {
    if (auswahl && t.revier === auswahl.revier && (hilfen !== 'keine' || T.alter === 'mini') && tischPasst(t, auswahl.n) && !tischReserviertFuer(t) && (t.art !== 'bubble' || auswahl.n >= BUBBLE_AB_PERSONEN)) tischPfeil(c, t, '#3BB54A', jetzt);
    if (auswahl && auswahl.res && auswahl.res.tisch === t.id) tischPfeil(c, t, '#9B59B6', jetzt);
    const r = tischReserviertFuer(t); if (r && !t.gruppe && istMeinRevier(t.revier)) { c.save(); c.strokeStyle = 'rgba(155,89,182,.9)'; c.lineWidth = 2; c.setLineDash([3, 2]); c.beginPath(); c.arc(t.x, t.y, t.r + 2, 0, 7); c.stroke(); c.restore(); }
    if (t.gruppe && t.gruppe.tisch === t.id) tellerAufTisch(c, t, t.gruppe);
    if (t.dreck) { icon(c, 'obj/teller_schmutzig', t.x - 3, t.y - 1, 8); icon(c, 'obj/teller_schmutzig', t.x + 3, t.y + 2, 7); }
    if (t.vergessen && !t.gruppe) icon(c, 'ui/frage', t.x + 8, t.y - 8, 8);
  }
  // Flecken
  for (const f of T.flecken) { c.fillStyle = f.art === 'tisch' ? 'rgba(200,120,40,.55)' : 'rgba(120,80,40,.5)'; c.beginPath(); c.ellipse(f.x, f.y, 6, 4, 0.4, 0, 7); c.fill(); if (blink) icon(c, 'ui/wischtuch', f.x, f.y - 9, 7); }
  // Teller an den Ausgaben
  for (const A of Object.values(WELT.ausgaben)) { if (!A.teller.length || !raumOffen(A.x, A.y + 6)) continue; A.teller.slice(0, 6).forEach((x, i) => icon(c, speiseBild(x.dish), A.x - 10 + (i % 3) * 8, A.y - 6 + Math.floor(i / 3) * 7, 8)); const meine = A.teller.some(x => x.gruppe && istMeinRevier(x.gruppe.revier)); if (meine) { sprechblase(c, A.x, A.y - 12, 14, 12); icon(c, 'ui/glocke_ui', A.x, A.y - 18, 9); } }
  // Getränke, die der Spieler machen muss
  for (const id of new Set(T.getraenke.filter(d => d.selbst && d.status === 'offen').map(d => d.theke))) { const A = WELT.theken[id]; sprechblase(c, A.x + 14, A.y - 4, 14, 12); icon(c, 'ui/getraenk', A.x + 14, A.y - 10, 9); }
  // Küchen: Garplätze, Teller, schmutziges Geschirr, Flecken
  for (const k of Object.values(KU.kuechen)) {
    if (!raumOffen(k.stationen[0].x + 4, k.stationen[0].y + 4)) continue;
    for (const st of k.stationen) {
      const zielHier = Tutorial.ziel && Tutorial.ziel[0] >= st.x - 2 && Tutorial.ziel[0] <= st.x + st.w + 2 && Tutorial.ziel[1] >= st.y - 2 && Tutorial.ziel[1] <= st.y + st.h + 2;
      if (zielHier && kocheIch()) { c.save(); c.strokeStyle = `rgba(255,211,107,${0.6 + 0.4 * Math.sin(jetzt / 160)})`; c.lineWidth = 2.5; rr(c, st.x - 2, st.y - 2, st.w + 4, st.h + 4, 3); c.stroke(); c.font = '700 6px Fredoka, sans-serif'; const tw = c.measureText(st.name).width + 8; c.fillStyle = '#1F4A36'; rr(c, st.x + st.w / 2 - tw / 2, st.y - 10, tw, 9, 4); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(st.name, st.x + st.w / 2, st.y - 5.4); c.restore(); }
    }
    herdZeichnen(c, k, jetzt);
    if (k.schmutzig) { const sp = k.stationen.find(s => s.id === 'spuele'); for (let i = 0; i < Math.min(4, k.schmutzig); i++) icon(c, 'obj/teller_schmutzig', sp.x + sp.w / 2, sp.y + sp.h + 3 - i * 1.5, 7); }
    for (const f of k.flecken) { c.fillStyle = 'rgba(150,90,30,.5)'; c.beginPath(); c.ellipse(f.x, f.y, 5, 3, 0.3, 0, 7); c.fill(); }
  }
  // Kuchenvitrine im Café: wie viele Stücke noch da sind
  if (T.K.vitrine && raumOffen(280, 90)) Object.keys(KUCHEN).forEach((kk, i) => { const n = kuchenStuecke(kk); c.fillStyle = n <= 4 ? '#D8433B' : 'rgba(43,33,24,.7)'; c.beginPath(); c.arc(262 + i * 18, 102, 3, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '700 5px Fredoka'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 262 + i * 18, 102.3); });
  // Figuren nach y sortiert
  const fig = [];
  for (const g of T.gruppen) g.mitglieder.forEach(m => raumOffen(m.x, m.y) && fig.push({ y: m.y, f: () => figur(c, m.fig, m.x, m.sitzt ? m.y + 2 : m.y, (m.kind ? 15 : 20) * (m.sitzt ? 0.9 : 1), { obj: m, sitzt: m.sitzt, zu: m.sitzt ? WELT.tischById[g.tisch] : null, laeuft: m.laeuft, isst: g.zustand === 'isst', traurig: g.zustand === 'traurig', richtung: m.sitzt ? (m.x < (WELT.tischById[g.tisch] || {}).x ? 1 : -1) : g.pfad[0] && g.pfad[0][0] < g.x ? -1 : 1 }) }));
  for (const a of T.kollegen) if (a.x != null && !a.krank && !a.frei && (a.art === 'kellner' || a.art === 'team') && !a.unsichtbar && raumOffen(a.x, a.y)) fig.push({ y: a.y, f: () => { figur(c, a.fig, a.x, a.y, 21, { obj: a, laeuft: a.laeuft, richtung: a.richtung }); a.tablett.slice(0, 3).forEach((x, i) => icon(c, speiseBild(x.dish), a.x + 5 + i * 3, a.y - 15 - i, 6)); } });
  const S = T.spieler;
  fig.push({ y: S.y, f: () => { figur(c, S.fig, S.x, S.y, 22, { obj: S, tempo: 1, laeuft: S.laeuft, richtung: S.richtung }); S.tablett.forEach((x, i) => icon(c, speiseBild(x.dish), S.x + (S.richtung > 0 ? 8 : -8) + (i % 2) * 5, S.y - 22 - Math.floor(i / 2) * 5, 8)); S.traegt.forEach((z, i) => icon(c, 'zutat/' + z, S.x + (S.richtung > 0 ? 8 : -8) + i * 5, S.y - 20, 8)); if (S.wischt) icon(c, 'ui/wischtuch', S.x + 7, S.y - 4, 7); c.strokeStyle = '#FFD36B'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(S.x, S.y, 7, 2.6, 0, 0, 7); c.stroke(); } });
  fig.sort((a, b) => a.y - b.y).forEach(o => o.f());
  // Dach und Bäume über den Figuren
  for (const o of WELT.objOben) { c.save(); const drunter = o.bild === 'dach' && S.x > o.x && S.x < o.x + o.w && S.y > o.y && S.y < o.y + o.h; c.globalAlpha = drunter ? 0.45 : 0.96; objektZeichnen(c, o); c.restore(); }
  zeichneDaecher(c, dt);
  zeichneSperren(c);
  // Tischnummer: weißes Schild mit dunkler Schrift (etwa 12 px Schrift auf dem Bildschirm), unten rechts am Tisch, unter Blasen und Smileys
  { const s = 1 / Kamera.zoom, hv = T.tischHervor && performance.now() < T.tischHervor.bis ? T.tischHervor.id : null;
    for (const t of WELT.tische) {
      if (!T.alleReviere.includes(t.revier)) continue;   // nur Tische in deinen offenen Bereichen
      const b = tischBox(t), x = t.art === 'bubble' ? t.x + t.r * 0.7 : b[2] - 1, y = t.art === 'bubble' ? t.y + t.r * 0.7 : b[3] - 1;
      if (t.id === hv) { c.save(); c.strokeStyle = '#FFD36B'; c.lineWidth = 2.5 + Math.abs(Math.sin(jetzt / 160)) * 2; rr(c, b[0] - 4, b[1] - 4, b[2] - b[0] + 8, b[3] - b[1] + 8, 4); c.stroke(); c.restore(); }
      c.save(); c.font = `700 ${12 * s}px Fredoka, sans-serif`; const w = Math.max(20 * s, c.measureText(t.id).width + 8 * s);
      c.fillStyle = '#FFFFFF'; c.strokeStyle = '#2B2118'; c.lineWidth = 1.5 * s; rr(c, x - w / 2, y - 10 * s, w, 20 * s, 10 * s); c.fill(); c.stroke();
      c.fillStyle = '#2B2118'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t.id, x, y + 0.5 * s); c.restore();
    }
  }
  // Symbole über Gruppen
  BLASEN_TREFFER.length = 0;
  for (const g of T.gruppen) {
    if (g.zustand === 'weg' || !raumOffen(g.x, g.y)) continue;
    const t = WELT.tischById[g.tisch], sitzt = t && !['zumTisch', 'kommt', 'wartet', 'geht', 'traurig'].includes(g.zustand);
    const x = sitzt ? t.x : g.x, y = sitzt ? t.y - (t.art === 'bubble' ? t.r - 2 : 14) : g.y - 24;
    if (g.zustand === 'geht' || g.zustand === 'traurig') { if (g.zustand === 'traurig') icon(c, 'ui/smiley_rot', x, y, 9); else if (g.trinkgeld > 0 && T.echt - (g.gingSeit || (g.gingSeit = T.echt)) < 1.5) icon(c, 'ui/muenze', x, y - (T.echt - g.gingSeit) * 8, 8); continue; }
    if (!g.meins && T.rolle === 'kellner') continue;
    besondersZeichnen(c, g, x, y - (sitzt ? 20 : 12));
    let sym = null;
    if (g.zustand === 'wartet' || g.zustand === 'kommt') { c.save(); c.fillStyle = g.res ? '#9B59B6' : '#E0663A'; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#fff'; c.font = '700 7px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g.n, x, y + 0.5); c.restore(); if (auswahl === g) { c.strokeStyle = '#FFD36B'; c.lineWidth = 2; c.beginPath(); c.ellipse(g.x, g.y, 14, 6, 0, 0, 7); c.stroke(); } if (g.wartelist) icon(c, 'ui/wecker', x + 9, y, 7); }
    if (g.zustand === 'liest' || g.zustand === 'ueberlegt') sym = 'obj/speisekarte';
    if (g.zustand === 'bestellen') sym = 'ui/block';
    if (g.zustand === 'wartetEssen' && !g.getraenkeGeliefert && g.offen.some(id => GERICHT[id].art === 'getraenk')) sym = 'ui/getraenk';
    if (g.zustand === 'zahlen') sym = 'ui/geldschein';
    if (g.frage) sym = 'ui/frage';
    if (g.kaese) sym = 'ui/kaese';
    if (g.zustand === 'bestellen' && g.empfehlung && g.empfehlung.offen && g.wunsch && g.wunsch.speisen.includes(g.empfehlung.sp)) sym = 'ui/frage';
    if (!sym && T.rolle !== 'koch' && rettbar(g) && !(T.schicht && WARTE_ZUSTAENDE.includes(g.zustand))) sym = 'ui/smiley_gelb';   // nicht zusätzlich zum Geduld-Smiley (sonst zwei verschiedene Farben)
    if (sym) { sprechblase(c, x, y - 3, 13, 12); icon(c, sym, x, y - 9, 9); }
    if (T.schicht && WARTE_ZUSTAENDE.includes(g.zustand)) geduldSmiley(c, g, x + 12, y - 9);   // sanfte Geduld (Schicht)
    // Wer hat was bestellt? Beim Bestellen über jeder Person ihre Wünsche, beim Warten die Sachen, die sie noch bekommt
    const personenBlasen = liste => {
      // B-034: Blasen nebeneinander mit 6 Abstand statt übereinander (Gruppe bleibt in der Mitte)
      const bl = []; for (const m of g.mitglieder) { const l = liste(m) || []; if (!l.length) continue; const n = Math.min(4, l.length); bl.push({ l, x: m.x, w: 11 * n + 4, by: m.y - (m.kind ? 21 : 26) }); }
      bl.sort((a, b) => a.x - b.x); const mitte = bl.reduce((s, b) => s + b.x, 0) / (bl.length || 1);
      for (let i = 1; i < bl.length; i++) { const p = bl[i - 1], q = bl[i], min = p.x + p.w / 2 + 6 + q.w / 2; if (q.x < min) q.x = min; }
      const dx = mitte - bl.reduce((s, b) => s + b.x, 0) / (bl.length || 1); for (const b of bl) b.x += dx;
      for (const b of bl) { const { l, w, by } = b; sprechblase(c, b.x, by, w, 13); l.slice(0, 4).forEach((id, i) => { const ix = b.x - w / 2 + 7.5 + i * 11, iy = by - 6.5; icon(c, speiseBild(id), ix, iy, 10); BLASEN_TREFFER.push({ x: ix, y: iy, r: 6, id }); }); }
    };
    if (g.zeigeWunsch && g.wunsch) { if (g.mitglieder.some(m => m.bestellt)) personenBlasen(m => m.bestellt); else { const l = wunschListe(g.wunsch), w = 10 * Math.min(6, l.length) + 6; sprechblase(c, x, y - 16, w, 13); l.slice(0, 6).forEach((p, i) => { icon(c, speiseBild(p.id), x - w / 2 + 8 + i * 10, y - 22.5, 9); if (p.menge > 1) { c.fillStyle = '#E0663A'; c.font = '700 5px Fredoka'; c.fillText('×' + p.menge, x - w / 2 + 11 + i * 10, y - 18); } }); if (g.wunsch.sonder.length) { c.fillStyle = '#D8433B'; c.font = '700 5px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillText(g.wunsch.sonder.map(s => s.text).join(', '), x, y - 31); } }
      if (g.wunsch.sonder.length) { c.fillStyle = '#D8433B'; c.font = '700 5px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillText(g.wunsch.sonder.map(s => s.text).join(', '), x, y - 4); } }
    else if (sitzt && g.zustand === 'wartetEssen') personenBlasen(m => m.offen);
    if (g.lieblings && hatUp('gedaechtnis') && g.zustand === 'bestellen') icon(c, speiseBild(g.lieblings), x - 12, y - 9, 7);
    if (g.blase && T.echt < g.blase.bis) { c.save(); c.font = '600 5px Fredoka, sans-serif'; const w = Math.min(90, c.measureText(g.blase.text).width + 8); sprechblase(c, x, y - (sym ? 16 : 8), w, 9); c.fillStyle = '#2B2118'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g.blase.text, x, y - (sym ? 20.5 : 12.5), w - 4); c.restore(); }
  }
  // vorgemerkte Ziele
  const ziele = [S.aktion].concat(S.ziele).filter(Boolean);
  ziele.forEach((zz, i) => { const p = zielPunkt(zz); if (!p) return; c.save(); c.globalAlpha = 0.85; c.fillStyle = '#FFD36B'; c.beginPath(); c.arc(p[0], p[1], 3.2, 0, 7); c.fill(); c.fillStyle = '#2B2118'; c.font = '700 5px Fredoka'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i + 1, p[0], p[1] + 0.3); c.restore(); });
  // Licht ist immer an (User-Wunsch): keine Tageszeit-Färbung, kein Abdunkeln. Lichterketten leuchten sanft.
  const nacht = 0.45, h = T.uhr / 60;
  // Lichterketten und Bubbles leuchten immer ein wenig, abends richtig
  if (WELT.saison === 'winter' && raumOffen(290, 400)) { c.save(); c.globalCompositeOperation = 'lighter'; const t0 = jetzt / 700, st = 0.18 + 0.5 * nacht; for (let y = 218; y < 546; y += 8) { for (const x of [268.5, 321.5]) { const a = st * (0.7 + 0.3 * Math.sin(t0 + y)); c.fillStyle = `rgba(255,205,120,${a})`; c.beginPath(); c.arc(x, y, 1.1, 0, 7); c.fill(); } } for (const t of WELT.tische) if (t.art === 'bubble') { const g = c.createRadialGradient(t.x, t.y, 2, t.x, t.y, t.r + 10); g.addColorStop(0, `rgba(255,190,110,${0.12 + 0.32 * nacht})`); g.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = g; c.beginPath(); c.arc(t.x, t.y, t.r + 10, 0, 7); c.fill(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; c.fillStyle = `rgba(255,220,150,${st})`; c.beginPath(); c.arc(t.x + Math.cos(a) * t.r * 0.97, t.y + Math.sin(a) * t.r * 0.97, 0.9, 0, 7); c.fill(); } } c.restore(); }
  if (nacht > 0) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);  c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,190,90,${a})`); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (WELT.saison === 'winter') { for (let y = 220; y < 545; y += 22) { glow(270, y, 10, 0.35 * nacht); glow(320, y + 11, 10, 0.35 * nacht); } for (const t of WELT.tische) if (t.art === 'bubble') glow(t.x, t.y, t.r + 8, 0.28 * nacht); }
    for (const d of dekoListe()) if (d.licht && raumOffen(d.x, d.y)) glow(d.x, d.y, 16, 0.32 * nacht);
    for (const id of ['piazza', 'cafe']) { const k = KARTEN[id]; const b = bbox(k.poly); for (let x = b.x + 40; x < b.x + b.w; x += 90) glow(x, b.y + b.h / 2, 60, 0.12 * nacht); }
    c.restore();
  }
  // Wetter
  if (WELT.saison === 'winter' && (T.schnee || h > 17)) wetter(c, 'schnee'); if (T.regenBis > T.uhr) wetter(c, 'regen');
  Einrichten.zeichnen(c);
  // Pfeil zum nächsten wichtigen Ort (Leicht)
  if (Tutorial.ziel && (T.diff.hilfen === 'voll' || T.tutorial || T.alter === 'mini')) randPfeil(c, Tutorial.ziel[0], Tutorial.ziel[1]);
}
const FLOCKEN = Array.from({ length: 90 }, () => [Math.random(), Math.random(), 0.4 + Math.random()]);
function wetter(c, art) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const t = WENIG_BEWEGUNG.matches ? 0 : performance.now() / 1000;   // „Bewegung reduzieren“: Schnee steht still
  for (const f of FLOCKEN) { const x = ((f[0] + t * 0.02 * f[2] + Math.sin(t + f[1] * 9) * 0.01) % 1) * cv.width, y = ((f[1] + t * (art === 'regen' ? 0.9 : 0.07) * f[2]) % 1) * cv.height; if (art === 'schnee') { c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(x, y, 2 * f[2] * DPR, 0, 7); c.fill(); } else { c.strokeStyle = 'rgba(180,200,255,.6)'; c.lineWidth = DPR; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3 * DPR, y + 12 * DPR); c.stroke(); } }
  c.restore();
}
// Serviertes steht vor jeder Person auf dem Tisch. Beim Essen wird der Teller langsam leer (kleiner).
const BLASEN_TREFFER = [];   // wo Essensbilder in Sprechblasen stehen (zum Antippen: Name anzeigen)
function tellerAufTisch(c, t, g) {
  const b = tischBox(t), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, voll = g.zustand === 'isst' && g.essMax ? Math.max(0.35, g.timer / g.essMax) : 1;
  for (const m of g.mitglieder) {
    if (!m.sitzt || !m.sitz || !(m.teller || []).length) continue;
    const px = klemm(m.sitz[0] + (cx - m.sitz[0]) * 0.55, b[0] + 4, b[2] - 4), py = klemm(m.sitz[1] + (cy - m.sitz[1]) * 0.55, b[1] + 3, b[3] - 3);
    const essen = m.teller.filter(id => GERICHT[id].art !== 'getraenk'), trinken = m.teller.filter(id => GERICHT[id].art === 'getraenk');
    const seite = m.sitz[0] < cx ? -1 : 1;
    trinken.slice(-1).forEach(id => icon(c, speiseBild(id), px + seite * 4.5, py - 2.5, 5));
    essen.slice(-1).forEach(id => { c.save(); c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.ellipse(px, py, 4.2, 3, 0, 0, 7); c.fill(); c.restore(); icon(c, speiseBild(id), px, py - 0.5, 6.5 * voll); });
  }
}
// Pfeil über einem freien Tisch beim Hinsetzen (statt Kreis, User-Wunsch): wippt leicht auf und ab
function tischPfeil(c, t, farbe, jetzt) {
  const b = tischBox(t), x = (b[0] + b[2]) / 2, y = b[1] - 7 - Math.abs(Math.sin(jetzt / 260)) * 3;
  c.save(); c.fillStyle = farbe; c.strokeStyle = '#fff'; c.lineWidth = 1; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x - 2.2, y - 7); c.lineTo(x + 2.2, y - 7); c.lineTo(x + 2.2, y - 2.5); c.lineTo(x + 5, y - 2.5); c.lineTo(x, y + 3); c.lineTo(x - 5, y - 2.5); c.lineTo(x - 2.2, y - 2.5); c.closePath();
  c.fill(); c.stroke(); c.restore();
}
function randPfeil(c, wx, wy) {
  const [px, py] = Kamera.zuBild(wx, wy), m = 60;
  c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (px > m && px < BW - m && py > m + 40 && py < BH - m) { const b = Math.sin(performance.now() / 180) * 4; c.fillStyle = '#FFD36B'; c.strokeStyle = '#2B2118'; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py - 14 + b); c.lineTo(px - 9, py - 28 + b); c.lineTo(px + 9, py - 28 + b); c.closePath(); c.fill(); c.stroke(); c.restore(); return; }
  const cx = BW / 2, cy = BH / 2, a = Math.atan2(py - cy, px - cx), x = klemm(cx + Math.cos(a) * BW, m, BW - m), y = klemm(cy + Math.sin(a) * BH, m + 50, BH - m);
  c.translate(x, y); c.rotate(a); c.fillStyle = '#FFD36B'; c.strokeStyle = '#2B2118'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(22, 0); c.lineTo(-10, -14); c.lineTo(-4, 0); c.lineTo(-10, 14); c.closePath(); c.fill(); c.stroke(); c.restore();
}
// ---------- Eingabe ----------
const EINGABE = { tasten: new Set(), zeiger: new Map(), start: null, pinch: null };
function weltTippen(px, py) {
  if (!T || SPIEL.pausiert) return;
  Ton.init();
  const [x, y] = Kamera.zuWelt(px, py); Kamera.folgen = true;
  { const R = gesperrtBei(x, y); if (R) { meldung(R.name + ': ab Level ' + levelFuerStufe(R.frei) + '.', 'schloss'); return; } }
  { const b = BLASEN_TREFFER.find(h => abst(h.x, h.y, x, y) < h.r + 1.5); if (b) { HUD.speise(b.id); return; } }
  if (T.lernen && !Tutorial.darf(x, y)) { Tutorial.stupsen(); return; }
  if (kuecheTippen(x, y)) return;
  if (T.nurKueche) { if (inEigenerKueche(x, y)) { if (begehbar(x, y)) spielerZiel({ typ: 'gehen', x, y }); } else Tutorial.einmal('nurKueche', 'Du bist der Koch! Die Kellner bringen die Bestellungen. Du kochst.'); return; }
  // Schicht: Luigi kocht, die Küche oben ist für dich tabu (Tipp dorthin wird ignoriert)
  if (T.schicht && ((x >= 490 && x <= 648 && y >= 672 && y <= 728) || ebene(x) === 'og')) return;
  // Treppe: hoch ins Obergeschoss oder runter
  if (x >= 490 && x <= 648 && y >= 672 && y <= 728) { spielerZiel({ typ: 'gehen', x: 800, y: 760 }); meldung('Ab nach oben in die Küche La Piazza.', 'kochmuetze'); return; }
  for (const tr of KARTEN.og.treppen) if (x >= tr[0] - 10 && x <= tr[0] + tr[2] + 4 && y >= tr[1] - 4 && y <= tr[1] + tr[3] + 4) { spielerZiel({ typ: 'gehen', x: 450, y: 700 }); return; }
  // Gruppen
  let best = null, bd = 1e9;
  for (const g of T.gruppen) { if (['geht', 'traurig', 'weg'].includes(g.zustand)) continue; if (!istMeinRevier(g.revier) && T.rolle !== 'manager') continue; for (const m of g.mitglieder) { const d = abst(m.x, m.y - 9, x, y); if (d < 11 && d < bd && !m.sitzt) { bd = d; best = g; } } }
  if (best) { gruppeAntippen(best); return; }
  for (const A of Object.values(WELT.ausgaben)) if (abst(A.x, A.y - 4, x, y) < 16 && A.teller.length) { spielerZiel({ typ: 'ausgabe', ref: A.id }); return; }
  for (const [id, A] of Object.entries(WELT.theken)) if (abst(A.x, A.y, x, y) < 18) { spielerZiel({ typ: 'theke', ref: id }); return; }
  const f = T.flecken.find(f => abst(f.x, f.y, x, y) < 12); if (f) { spielerZiel({ typ: 'fleck', ref: f }); return; }
  let tb = null; bd = 1e9; for (const t of WELT.tische) { const d = abst(t.x, t.y - 12, x, y); if (d < Math.max(t.r + 6, 28) && d < bd) { bd = d; tb = t; } }   // B-017: Tipp-Fläche etwas über dem Tisch, mindestens 28
  if (tb) { tischAntippen(tb); return; }
  if (begehbar(x, y)) { T.auswahl = null; spielerZiel({ typ: 'gehen', x, y }); }
}
cv.addEventListener('pointerdown', e => { EINGABE.zeiger.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (EINGABE.zeiger.size === 1) EINGABE.start = { x: e.clientX, y: e.clientY, kx: Kamera.x, ky: Kamera.y, t: performance.now(), bewegt: false, rechts: e.button === 2 }; if (EINGABE.zeiger.size === 2) { const [a, b] = [...EINGABE.zeiger.values()]; EINGABE.pinch = { d: abst(a[0], a[1], b[0], b[1]), z: Kamera.zoom, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; } });
cv.addEventListener('pointermove', e => {
  if (!EINGABE.zeiger.has(e.pointerId)) return; EINGABE.zeiger.set(e.pointerId, [e.clientX, e.clientY]);
  const s = EINGABE.start; if (!s || !T) return;
  if (abst(s.x, s.y, e.clientX, e.clientY) > 12) s.bewegt = true;
  if (s.bewegt && (EINGABE.zeiger.size === 2 || e.pointerType === 'mouse' || true)) { Kamera.folgen = false; Kamera.x = s.kx - (e.clientX - s.x) / Kamera.zoom; Kamera.y = s.ky - (e.clientY - s.y) / Kamera.zoom; Kamera.klemmen(); }
});
cv.addEventListener('pointerup', e => { const s = EINGABE.start; EINGABE.zeiger.delete(e.pointerId); if (EINGABE.zeiger.size < 2) EINGABE.pinch = null; if (s && !s.bewegt && EINGABE.zeiger.size === 0 && !s.rechts) weltTippen(e.clientX, e.clientY); if (!EINGABE.zeiger.size) EINGABE.start = null; });
cv.addEventListener('pointercancel', e => { EINGABE.zeiger.delete(e.pointerId); EINGABE.start = null; EINGABE.pinch = null; });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const k = e.key.toLowerCase();
  if (!T || SPIEL.ansicht !== 'spiel') return;
  if (k === 'escape') { if (Handy.offen) Handy.zu(); else if (Tablet.offen) Tablet.zu(); else if (!$('#dialog').hidden) Dialoge.zu(); else Menue.pause(); return; }
  if (SPIEL.pausiert) return;
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { EINGABE.tasten.add(k); Kamera.folgen = true; e.preventDefault(); }
  if (k === 'h' && T.rolle !== 'koch') Handy.offen ? Handy.zu() : Handy.oeffne('home');
  if (k === 'e' || k === ' ') { e.preventDefault(); naechsteAktion(k === ' '); }
});
addEventListener('keyup', e => EINGABE.tasten.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => EINGABE.tasten.clear());   // Fokuswechsel: keine Taste bleibt hängen
// Unerwartete Fehler nur in die Konsole schreiben (keine Meldung im Spiel)
window.addEventListener('error', e => console.error('Fehler:', e.error || e.message));
window.addEventListener('unhandledrejection', e => console.error('Unbehandeltes Promise:', e.reason));
// Virtueller Joystick (links unten)
(function () {
  const j = $('#joystick'), knopf = $('#joystick i'); let id = null, mx = 0, my = 0;
  const setze = e => { const r = j.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), m = r.width / 2 - 14; if (l > m) { dx *= m / l; dy *= m / l; } knopf.style.transform = `translate(${dx}px, ${dy}px)`; EINGABE.stick = [dx / m, dy / m]; Kamera.folgen = true; };
  j.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; j.setPointerCapture(id); Ton.init(); setze(e); });
  j.addEventListener('pointermove', e => { if (e.pointerId === id) setze(e); });
  const los = e => { if (e.pointerId !== id) return; id = null; EINGABE.stick = null; knopf.style.transform = ''; };
  j.addEventListener('pointerup', los); j.addEventListener('pointercancel', los);
})();
function naechsteAktion(nurAusgabe) {
  const S = T.spieler; let best = null, bd = 30;
  if (!nurAusgabe) for (const t of WELT.tische) { const d = abst(t.stand[0], t.stand[1], S.x, S.y); if (d < bd) { bd = d; best = () => tischAntippen(t); } }
  for (const [id, A] of Object.entries(WELT.ausgaben)) { const d = abst(A.sx, A.sy, S.x, S.y); if (d < bd + 6) { bd = d; best = () => spielerZiel({ typ: 'ausgabe', ref: id }); } }
  for (const g of T.gruppen) if (g.zustand === 'wartet' && abst(g.x, g.y, S.x, S.y) < 26) best = () => gruppeAntippen(g);
  if (best) best();
}

// ---------- Takt ----------
let letzteZeit = performance.now();
function takt(t) {
  const dt = Math.min(0.1, (t - letzteZeit) / 1000); letzteZeit = t;
  if (SPIEL.ansicht === 'spiel' && T && !T.vorbereitung) {
    try {   // ein Fehler im Spielschritt darf das Spiel nicht einfrieren
      // B-046: jeder Teil für sich, damit ein Fehler die anderen nicht mitreißt
      taktSicher('tagSchritt', () => tagSchritt(dt));
      if (!T) { requestAnimationFrame(takt); return; }
      taktSicher('Kamera', () => Kamera.schritt(dt));
      taktSicher('zeichneService', () => zeichneService(dt));
      taktSicher('HUD', () => HUD.zeichne());
      taktSicher('Eltern', () => Eltern.tick(dt));
    } catch (e) { console.error('Fehler im Spielschritt:', e); }
  }
  requestAnimationFrame(takt);
}
// B-046: Fehler zählen; kommt derselbe Fehler dreimal, einmal fragen, ob die Schicht neu starten soll
const TAKT_FEHLER = { anzahl: {}, gemeldet: false };
function taktSicher(name, f) {
  try { f(); } catch (e) {
    console.error('Fehler im Spielschritt (' + name + '):', e);
    const key = name + ':' + (e && e.message); TAKT_FEHLER.anzahl[key] = (TAKT_FEHLER.anzahl[key] || 0) + 1;
    if (TAKT_FEHLER.anzahl[key] >= 3 && !TAKT_FEHLER.gemeldet && T && T.schicht && !T.ende) {
      TAKT_FEHLER.gemeldet = true;
      try { Dialoge.zeig(`<h2>${IMG('fig/koch', 'ico')} Hoppla, Luigi hat sich verheddert.</h2><p>Schicht neu starten?</p><div class="spalte"><button class="knopf gruen" id="dNeu">Schicht neu starten</button><button class="knopf grau" id="dAbbr">Weiterspielen</button></div>`);
        $('#dNeu').onclick = () => { Dialoge.zu(); T.ende = true; HUD.stopp(); TAKT_FEHLER.anzahl = {}; TAKT_FEHLER.gemeldet = false; Menue.schichtWahl(); };
        $('#dAbbr').onclick = () => Dialoge.zu(); } catch (e2) {}
    }
  }
}
addEventListener('resize', () => { groesse(); });
