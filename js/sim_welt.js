'use strict';
// Die Welt: Bereiche, Tische, Laufraster, Wegfindung und die gezeichnete Karte (aus restaurant/bereiche/*.js).
const WELT = { w: 1140, h: 960, zelle: 4, gw: 285, gh: 240, frei: null, tische: [], tischById: {}, reviere: {}, karte: null, saison: 'winter', objOben: [], ausgaben: {}, theken: {} };

// ---------- Jahreszeit ----------
function heutigeSaison() {
  const q = /[?&]saison=(winter|sommer|zu)/.exec(location.search); if (q) return q[1];
  const d = new Date(), md = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const im = ([a, b]) => a <= b ? md >= a && md <= b : md >= a || md <= b;
  return im(RESTAURANT.saisons.winter) ? 'winter' : im(RESTAURANT.saisons.sommer) ? 'sommer' : 'zu';
}
const SAISON_NAME = { winter: 'Winter', sommer: 'Sommer', zu: 'Übergang' };

// ---------- Aufbau ----------
function baueWelt(saison) {
  WELT.saison = saison; WELT.tische = []; WELT.tischById = {}; WELT.reviere = {}; WELT.objOben = [];
  for (const b of RESTAURANT.bereiche) {
    let karten = b.karten, name = b.name, offen = b.offen, kueche = b.kueche;
    if (b.saisonal) {
      if (saison === 'zu') { WELT.reviere[b.id] = { id: b.id, name: 'Garten (geschlossen)', karten: [], offen: [], zu: true, frei: b.frei, kueche: 'og' }; continue; }
      const s = b[saison]; karten = [s.karte]; name = s.name; offen = s.offen; kueche = s.kueche;
    }
    offen = eigeneOeffnung(oeffnungKey(b, saison), offen);
    const k0 = KARTEN[karten[0]]; if (!k0) { console.error('Karte fehlt:', karten[0]); continue; }
    WELT.reviere[b.id] = { id: b.id, name, karten, offen, frei: b.frei, kueche, empfang: k0.empfang, ausgabe: k0.ausgabe, theke: b.id === 'cafe' ? 'cafe_theke' : 'piazza_theke' };
    if (b.id === 'garten' && saison === 'winter') WELT.reviere[b.id].kueche = 'og';
    for (const kid of karten) {
      const k = KARTEN[kid]; if (!k || !k.tische) continue;
      for (const t of moebelTischeFuer(kid, k.tische)) {
        const T = Object.assign({}, t, { revier: b.id, karte: kid, zustand: 'frei', gruppe: null, reserv: null, dreck: 0, verbunden: null, vergessen: false });
        T.teile = t.teile || [[t.x, t.y]];
        const ausd = Math.max(...T.teile.map(q => abst(q[0], q[1], t.x, t.y)));
        T.r = (t.art === 'bubble' ? t.r : t.art === 'raute' ? 13 : t.art === 'marmor' ? 9 : 11) + ausd;
        if (T.moebel) moebelLayout(T); else if (T.teile.length > 1) gruppeLayout(T);
        T.sitze = sitzeFuer(T);
        WELT.tische.push(T); WELT.tischById[T.id] = T;
      }
      moebelStuehleVerteilen(kid);
    }
  }
  // Ausgaben (Essen kommt hier an) und Theken (Getränke, Kasse)
  // Essen kommt an der Durchreiche an (Café: aus der Café-Küche, La Piazza: Speiseaufzug aus dem Obergeschoss)
  WELT.ausgaben = {
    cafe_theke: { id: 'cafe_theke', name: 'Durchreiche Café', x: 612, y: 116, teller: [] },
    piazza_theke: { id: 'piazza_theke', name: 'Durchreiche La Piazza', x: 222, y: 700, teller: [] },
  };
  WELT.theken = { cafe_theke: { x: 300, y: 110, name: 'Café-Theke' }, piazza_theke: { x: 214, y: 750, name: 'Theke La Piazza' } };
  baueRaster();
  for (const T of WELT.tische) T.stand = standPunkt(T);
  for (const a of Object.values(WELT.ausgaben)) { const p = naechsterFrei(a.x, a.y); a.sx = p[0]; a.sy = p[1]; }
  for (const a of Object.values(WELT.theken)) { const p = naechsterFrei(a.x, a.y); a.sx = p[0]; a.sy = p[1]; }
}
// Zusammengeschobene Tische: ein gemeinsamer Tisch mit Stühlen ringsum (Vierer = 2 + 2, Sechser = 3 + 3)
function gruppeLayout(T) {
  const xs = T.teile.map(q => q[0]), ys = T.teile.map(q => q[1]), h = T.art === 'marmor' ? 7.5 : 8.5;
  let x0 = Math.min(...xs) - h, x1 = Math.max(...xs) + h, y0 = Math.min(...ys) - h, y1 = Math.max(...ys) + h;
  if (T.art === 'marmor' && T.plaetze <= 4) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; T.rund = { x: cx, y: cy, r: 10 }; T.stuehle = [[cx, cy - 16, 180], [cx, cy + 16, 0], [cx - 16, cy, 90], [cx + 16, cy, 270]]; T.r = 18; return; }
  if (T.art === 'marmor') { const cx = (x0 + x1) / 2; x0 = cx - 9; x1 = cx + 9; }
  T.rect = { x0, y0, x1, y1 };
  const breit = x1 - x0 >= y1 - y0, n = T.bank ? Math.max(1, Math.round(T.plaetze / 2)) : Math.max(1, Math.round(T.plaetze / 2)), st = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    if (breit) { const x = x0 + (x1 - x0) * t; st.push([x, y0 - 6, 180]); if (!T.bank) st.push([x, y1 + 6, 0]); }
    else { const y = y0 + (y1 - y0) * t; st.push([x0 - 6, y, 90]); if (!T.bank) st.push([x1 + 6, y, 270]); }
  }
  T.stuehle = st; T.r = Math.max(x1 - x0, y1 - y0) / 2 + 5;
}
function sitzeFuer(T) {
  if (T.art === 'bubble') { const n = T.plaetze, out = []; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; out.push([T.x + Math.cos(a) * T.r * 0.55, T.y + Math.sin(a) * T.r * 0.55]); } return out; }
  const s = (T.stuehle || []).map(c => [c[0], c[1]]);
  if (T.bank) for (const q of T.teile) if (q[0] > 600) s.push([q[0] + 13, q[1]]);
  while (s.length < T.plaetze && s.length) s.push(s[s.length % Math.max(1, s.length)]);
  return s;
}
// ---------- Laufraster ----------
function baueRaster() {
  const { gw, gh, zelle: Z } = WELT, f = new Uint8Array(gw * gh);
  const fuellePoly = (poly) => { for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { const x = gx * Z + Z / 2, y = gy * Z + Z / 2; if (inPoly(x, y, poly)) f[gy * gw + gx] = 1; } };
  const fuelleRect = (x, y, w, h, v) => { for (let gy = Math.max(0, Math.floor(y / Z)); gy <= Math.min(gh - 1, Math.floor((y + h) / Z)); gy++) for (let gx = Math.max(0, Math.floor(x / Z)); gx <= Math.min(gw - 1, Math.floor((x + w) / Z)); gx++) f[gy * gw + gx] = v; };
  const sperrKreis = (cx, cy, r) => { for (let gy = Math.floor((cy - r) / Z); gy <= Math.ceil((cy + r) / Z); gy++) for (let gx = Math.floor((cx - r) / Z); gx <= Math.ceil((cx + r) / Z); gx++) { if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) continue; if (abst(gx * Z + Z / 2, gy * Z + Z / 2, cx, cy) < r) f[gy * gw + gx] = 0; } };
  const sperrLinie = (x1, y1, x2, y2, d) => { const r = d / 2 + 1.5; for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { if (!f[gy * gw + gx]) continue; if (segAbst(gx * Z + Z / 2, gy * Z + Z / 2, x1, y1, x2, y2) < r) f[gy * gw + gx] = 0; } };
  const sichtbar = karteSichtbar();
  for (const id of sichtbar) { const k = KARTEN[id]; if (k && k.poly) fuellePoly(k.poly); }
  const U = KARTEN.umgebung;
  fuelleRect(...U.gehweg, 1); fuelleRect(...U.gasse, 1); for (const t of U.tueren) fuelleRect(t[0] + 2, t[1], t[2] - 4, t[3], 1);
  if (WELT.saison === 'zu') fuelleRect(275, 186, 40, 26, 0);   // Gartentüren zu
  if (WELT.saison === 'zu') fuelleRect(275, 548, 40, 24, 0);
  for (const id of sichtbar) {
    const k = KARTEN[id]; if (!k) continue;
    for (const w of k.waende || []) sperrLinie(...w);
    for (const o of k.objekte || []) if (o.block) fuelleRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2, 0);
    for (const g of k.gesperrt || []) fuelleRect(g[0], g[1], g[2], g[3], 0);
    for (const st of k.stationen || []) if (!['vitrine'].includes(st.id)) fuelleRect(st.x, st.y, st.w, st.h, 0);
    for (const tr of k.treppen || []) fuelleRect(tr[0], tr[1], tr[2], tr[3], 0);
  }
  fuelleRect(...U.unbekannt, 0);
  for (const d of dekoListe()) if (d.block) { const r = d.g * 0.4; fuelleRect(d.x - r, d.y - r, 2 * r, 2 * r, 0); }
  WELT.freiBasis = f.slice();   // Raster ohne Tische (für das Einrichten)
  for (const T of WELT.tische) {
    if (T.art === 'bubble') sperrKreis(T.x, T.y, T.r + 2);
    else if (T.rund) sperrKreis(T.rund.x, T.rund.y, T.rund.r + 1);
    else if (T.rect) fuelleRect(T.rect.x0 - 1, T.rect.y0 - 1, T.rect.x1 - T.rect.x0 + 2, T.rect.y1 - T.rect.y0 + 2, 0);
    else for (const [qx, qy] of T.teile) { if (T.art === 'marmor') sperrKreis(qx, qy, 8); else if (T.art === 'raute') sperrKreis(qx, qy, 11); else fuelleRect(qx - 9, qy - 9, 18, 18, 0); }
  }
  // Noch nicht freigeschaltete Bereiche (Manager): ganz zu, man kommt nicht hinein
  for (const R of gesperrteReviere()) for (const kid of R.karten.concat(R.id === 'cafe' ? ['cafe_kueche'] : [])) { const k = KARTEN[kid]; if (!k || !k.poly) continue; for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) if (inPoly(gx * Z + Z / 2, gy * Z + Z / 2, k.poly)) f[gy * gw + gx] = 0; }
  WELT.frei = f;
}
// Öffnungszeiten, die der Chef im Reiter „Restaurant“ eingestellt hat (gelten ab dem nächsten Tag). Pro Zeitfenster [h, m, h, m] oder null = zu.
function oeffnungKey(b, saison) { return b.saisonal ? b.id + '_' + saison : b.id; }
function oeffnungStandard(b, saison) { return b.saisonal ? (b[saison] ? b[saison].offen : []) : b.offen; }
function eigeneOeffnung(key, standard) {
  let k = null; try { if (SPIEL.rolle === 'manager') k = K(); } catch (e) {}
  const o = k && k.oeffnung && k.oeffnung[key]; if (!o || o.length !== standard.length) return standard;
  const r = o.filter(Boolean); return r.length ? r : standard;
}
// Bereiche, die der Manager noch nicht hat (Reihenfolge: La Piazza → Garten → Café)
function gesperrteReviere() { let st = 5; try { if (SPIEL.rolle === 'manager') st = K().stufe; } catch (e) {} return Object.values(WELT.reviere || {}).filter(R => !R.zu && R.frei > st); }
function gesperrtBei(x, y) { for (const R of gesperrteReviere()) for (const kid of R.karten.concat(R.id === 'cafe' ? ['cafe_kueche'] : [])) { const k = KARTEN[kid]; if (k && k.poly && inPoly(x, y, k.poly)) return R; } return null; }
function dekoListe() { return ((KARTEN.deko || {}).liste || []).filter(d => !d.saison || d.saison === WELT.saison); }
function karteSichtbar() {
  const out = ['cafe', 'cafe_kueche', 'nebenraum', 'durchgang_neben', 'piazza', 'og', 'og_kueche'];
  out.push(WELT.saison === 'sommer' ? 'garten_sommer' : 'garten_winter');
  return out;
}
function inPoly(x, y, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if (((p[i][1] > y) !== (p[j][1] > y)) && (x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) c = !c; } return c; }
function segAbst(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy; let t = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0; t = klemm(t, 0, 1); return abst(px, py, x1 + t * dx, y1 + t * dy); }
function begehbar(x, y) { const gx = Math.floor(x / WELT.zelle), gy = Math.floor(y / WELT.zelle); return gx >= 0 && gy >= 0 && gx < WELT.gw && gy < WELT.gh && WELT.frei[gy * WELT.gw + gx] === 1; }
function naechsterFrei(x, y) {
  if (begehbar(x, y)) return [x, y];
  for (let r = 2; r < 40; r += 2) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a * Math.PI / 8) * r, py = y + Math.sin(a * Math.PI / 8) * r; if (begehbar(px, py)) return [Math.floor(px / 4) * 4 + 2, Math.floor(py / 4) * 4 + 2]; }
  return [x, y];
}
function standPunkt(T) {
  if (T.art === 'bubble') { const sx = T.x < 300 ? T.x + T.r + 6 : T.x - T.r - 6; return naechsterFrei(sx, T.y); }
  let best = null;
  for (const r of [14, 17, 20]) for (let a = 0; a < 16; a++) {
    const px = T.x + Math.cos(a * Math.PI / 8) * r, py = T.y + Math.sin(a * Math.PI / 8) * r;
    if (!begehbar(px, py)) continue;
    // lieber zum Gang hin (weg von Wänden): Anzahl freier Nachbarn
    let n = 0; for (let k = 0; k < 8; k++) if (begehbar(px + Math.cos(k * Math.PI / 4) * 8, py + Math.sin(k * Math.PI / 4) * 8)) n++;
    const s = n * 10 - r; if (!best || s > best.s) best = { s, p: [px, py] };
  }
  return best ? best.p : naechsterFrei(T.x, T.y + 16);
}

// ---------- Wegfindung (A*) ----------
function weg(x1, y1, x2, y2) {
  const { gw, gh, zelle: Z, frei } = WELT;
  let s = naechsterFrei(x1, y1), z = naechsterFrei(x2, y2);
  const sx = Math.floor(s[0] / Z), sy = Math.floor(s[1] / Z), zx = Math.floor(z[0] / Z), zy = Math.floor(z[1] / Z);
  const N = gw * gh, g = new Float32Array(N).fill(1e9), von = new Int32Array(N).fill(-1), zu = new Uint8Array(N);
  const heap = [], push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  const h = (x, y) => { const dx = Math.abs(x - zx), dy = Math.abs(y - zy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const si = sy * gw + sx, zi = zy * gw + zx; g[si] = 0; push(si, h(sx, sy));
  let gefunden = false, n = 0, nahI = si, nahH = 1e9;
  while (heap.length && n++ < 40000) {
    const [, i] = pop(); if (zu[i]) continue; zu[i] = 1; if (i === zi) { gefunden = true; break; }
    const x = i % gw, y = (i / gw) | 0;
    { const hh = h(x, y); if (hh < nahH) { nahH = hh; nahI = i; } }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
      const j = ny * gw + nx; if (!frei[j] || zu[j]) continue;
      if (dx && dy && (!frei[y * gw + nx] || !frei[ny * gw + x])) continue;
      const ng = g[i] + (dx && dy ? 1.414 : 1); if (ng < g[j]) { g[j] = ng; von[j] = i; push(j, ng + h(nx, ny)); }
    }
  }
  // Kein Weg (z. B. gesperrter Bereich): nicht durch Wände laufen, sondern bis zum nächsten erreichbaren Punkt
  let ziel = zi; if (!gefunden) { if (nahI === si) return [[s[0], s[1]]]; ziel = nahI; z = [(nahI % gw) * Z + Z / 2, ((nahI / gw) | 0) * Z + Z / 2]; }
  const pfad = []; for (let i = ziel; i !== -1; i = von[i]) pfad.push([(i % gw) * Z + Z / 2, ((i / gw) | 0) * Z + Z / 2]);
  pfad.reverse(); pfad[pfad.length - 1] = [z[0], z[1]];
  // glätten: Punkte überspringen, solange freie Sicht
  const out = [pfad[0]]; let k = 0;
  while (k < pfad.length - 1) { let j = pfad.length - 1; while (j > k + 1 && !sicht(pfad[k], pfad[j])) j--; out.push(pfad[j]); k = j; }
  return out.slice(1);
}
function sicht(a, b) { const d = abst(a[0], a[1], b[0], b[1]), n = Math.ceil(d / 2); for (let i = 1; i < n; i++) { const t = i / n; if (!begehbar(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false; } return true; }
function revierVonPunkt(x, y) {
  for (const R of Object.values(WELT.reviere)) for (const kid of R.karten || []) { const k = KARTEN[kid]; if (k.poly && inPoly(x, y, k.poly)) return R.id; }
  return null;
}

// ---------- Die gezeichnete Karte ----------
const SK = 3;   // Auflösung der vorgezeichneten Karte (Pixel je Plan-Pixel)
function zeichneKarte() {
  const cv = document.createElement('canvas'); cv.width = WELT.w * SK; cv.height = WELT.h * SK;
  const c = cv.getContext('2d'); c.scale(SK, SK); c.imageSmoothingQuality = 'high';
  const S = WELT.saison, U = KARTEN.umgebung;
  // Umgebung: Hof-Grün mit Efeu, Nachbarhäuser
  const gr = c.createLinearGradient(0, 0, 0, WELT.h); gr.addColorStop(0, S === 'winter' ? '#3E5A4E' : '#4F7A45'); gr.addColorStop(1, S === 'winter' ? '#2F4A3F' : '#3D6338');
  c.fillStyle = gr; c.fillRect(0, 0, WELT.w, WELT.h);
  zufallsSaat(7);
  for (let i = 0; i < 260; i++) { const x = rnd() * WELT.w, y = rnd() * 820; c.fillStyle = `rgba(${S === 'winter' ? '255,255,255' : '20,60,20'},${0.04 + rnd() * 0.06})`; c.beginPath(); c.ellipse(x, y, 6 + rnd() * 14, 4 + rnd() * 9, rnd() * 3, 0, 7); c.fill(); }
  // Nachbardächer links und rechts vom Garten
  dach(c, 0, 196, 146, 360, S); dach(c, 424, 384, 256, 172, S, true); dach(c, 564, 196, 116, 188, S);
  dach(c, 0, 0, 680, 36, S); dach(c, 0, 124, 16, 70, S);
  // Gehweg und Straße
  const st = bild('boden/strasse'); if (st) bildCover(c, st, 0, 812, WELT.w, 100); else { c.fillStyle = '#77746C'; c.fillRect(0, 848, WELT.w, 60); }
  c.fillStyle = S === 'winter' ? '#d9e3ea' : '#cfd6c4'; c.fillRect(0, 908, WELT.w, 52);
  // Böden
  const vis = karteSichtbar();
  for (const id of vis) { const k = KARTEN[id]; if (!k.poly) continue; c.save(); pfadPoly(c, k.poly); c.clip(); const b = bbox(k.poly), im = bild('boden/' + (S === 'zu' && id.startsWith('garten') ? 'garten_sommer' : k.boden)); if (im) bodenZeichnen(c, im, b, id); else { c.fillStyle = '#E6CDAE'; c.fill(); } c.restore(); }
  for (const t of U.tueren) { c.fillStyle = '#C9A56A'; c.fillRect(t[0], t[1], t[2], t[3]); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(t[0], t[1], t[2], 2); }
  // Gasse hinter dem Café (dort ist der Café-Eingang)
  { const gs = U.gasse; c.save(); c.beginPath(); c.rect(gs[0], gs[1], gs[2], gs[3]); c.clip(); pflaster(c, { x: gs[0], y: gs[1], w: gs[2], h: gs[3] }, S === 'winter' ? 'winter' : 'sommer'); c.restore(); }
  // Holzverkleidung an den Wänden (La Piazza, Nebenraum: warmes Holz wie auf Foto 1; Café: helle Leiste)
  for (const id of vis) { const k = KARTEN[id]; if (!k.poly || id.startsWith('garten') || id === 'durchgang_neben') continue; c.save(); pfadPoly(c, k.poly); c.clip(); c.lineWidth = id === 'cafe' ? 5 : 8; c.strokeStyle = id === 'cafe' ? '#E8D5B0' : '#A8693A'; pfadPoly(c, k.poly); c.stroke(); c.lineWidth = 1; c.strokeStyle = 'rgba(255,230,180,.5)'; c.save(); c.translate(0, 0); pfadPoly(c, k.poly); c.restore(); c.restore(); }
  // Innenschatten an den Wänden
  for (const id of vis) { const k = KARTEN[id]; if (!k.poly) continue; c.save(); pfadPoly(c, k.poly); c.clip(); c.shadowColor = 'rgba(40,20,0,.45)'; c.shadowBlur = 10; c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,.35)'; pfadPoly(c, k.poly); c.stroke(); c.restore(); }
  // Bächle (typisch Freiburg) am Gehweg
  { const g = c.createLinearGradient(0, 845, 0, 850); g.addColorStop(0, '#5DA9D6'); g.addColorStop(1, '#2F7DB0'); c.fillStyle = '#8D8A82'; c.fillRect(0, 843, WELT.w, 8); c.fillStyle = g; c.fillRect(0, 844.5, WELT.w, 5); c.fillStyle = 'rgba(255,255,255,.55)'; for (let x = 6; x < WELT.w; x += 23) c.fillRect(x, 846, 7, 0.8); }
  // Boden-Objekte
  for (const id of vis) for (const o of KARTEN[id].objekte || []) if (o.boden) objektZeichnen(c, o);
  // Sitzbänke, Theken, Treppe
  for (const id of vis) for (const o of KARTEN[id].objekte || []) if (!o.boden && !o.oben) objektZeichnen(c, o);
  for (const id of vis) { const k = KARTEN[id]; if (k.bild) { const im = bild('boden/' + k.bild), b = bbox(k.poly); if (im) { c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 6; c.drawImage(im, b.x, b.y, b.w, b.h); c.restore(); } } else for (const st of k.stationen || []) stationZeichnen(c, st); }
  // Treppe runter direkt hinter der Küchentür: Stufen werden nach rechts dunkler (es geht nach unten), dazu ein Pfeil
  for (const tr of KARTEN.og.treppen) { c.save(); const n = 4, sw = tr[2] / n; for (let i = 0; i < n; i++) { const l = 62 - i * 9; c.fillStyle = `hsl(30,32%,${l}%)`; c.fillRect(tr[0] + i * sw, tr[1], sw + 0.3, tr[3]); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(tr[0] + i * sw, tr[1], 0.6, tr[3]); }
    c.fillStyle = '#5A4632'; c.fillRect(tr[0], tr[1] - 1.5, tr[2], 1.5); c.fillRect(tr[0], tr[1] + tr[3], tr[2], 1.5);
    const mx = tr[0] + tr[2] / 2, my = tr[1] + tr[3] / 2; c.fillStyle = '#FFF4DC'; c.beginPath(); c.moveTo(mx + 3.5, my); c.lineTo(mx - 1.5, my - 4); c.lineTo(mx - 1.5, my + 4); c.closePath(); c.fill(); c.restore(); }
  // Hecken im Garten
  if (true) { const ef = bild('obj/efeu'); if (ef) for (let y = 216; y < 548; y += 13) { c.drawImage(ef, 147, y - 3, 14, 14); c.drawImage(ef, 409, y + 3, 14, 14); } }
  // Deko (Pflanzen, Lampen, Tafel …), siehe restaurant/bereiche/deko.js
  for (const d of dekoListe()) { const im = bild('obj/' + d.bild); if (!im) continue; c.save(); c.translate(d.x, d.y); if (d.dreh) c.rotate(d.dreh * Math.PI / 180); c.shadowColor = 'rgba(30,15,0,.35)'; c.shadowBlur = 3; c.shadowOffsetY = 1.5; const w = d.g, h = d.g * im.height / im.width; c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); }
  // Stühle und Tische
  if (S === 'zu') for (const T of (KARTEN.garten_sommer.tische || [])) {}
  for (const T of WELT.tische) moebelZeichnen(c, T);
  // gesperrte Bereiche
  for (const id of vis) for (const g of KARTEN[id].gesperrt || []) gesperrtZeichnen(c, g[0], g[1], g[2], g[3], 'Nicht begehbar');
  gesperrtGruen(c, ...U.unbekannt);
  // Wände, Fenster
  for (const id of vis) { const k = KARTEN[id]; if (!k.waendeUnsichtbar) for (const w of k.waende || []) wand(c, ...w); for (const f of k.fenster || []) fenster(c, ...f); }

  wand(c, 360, 106, 372, 106, 3); wand(c, 412, 106, 658, 106, 3); wand(c, 360, 40, 660, 40, 4); wand(c, 360, 42, 360, 106, 3);
  if (S === 'zu') { tuerZu(c, 275, 190, 40); tuerZu(c, 275, 550, 40); }
  // Schilder

  WELT.karte = cv;
  // oben liegende Dinge (Dach, Bäume) werden über den Figuren gezeichnet
  if (S === 'winter') WELT.objOben = KARTEN.garten_winter.objekte.filter(o => o.oben);
  return cv;
}
let saat = 1; function zufallsSaat(s) { saat = s; } function rnd() { saat = (saat * 16807) % 2147483647; return (saat - 1) / 2147483646; }
function pfadPoly(c, p) { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); }
function bbox(p) { const xs = p.map(q => q[0]), ys = p.map(q => q[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; }
function bildCover(c, im, x, y, w, h) { const s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s; c.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h); }
function pflaster(c, b, S) {
  // Kopfsteinpflaster Stein für Stein (ca. 5 Plan-Pixel je Stein), im Winter mit Schnee in den Fugen
  zufallsSaat(11);
  c.fillStyle = S === 'winter' ? '#E9EEF2' : '#8C8270'; c.fillRect(b.x, b.y, b.w, b.h);
  const st = 5.2;
  for (let y = b.y - 2, r = 0; y < b.y + b.h + 4; y += st * 0.86, r++) for (let x = b.x - 3 + (r % 2) * st / 2; x < b.x + b.w + 4; x += st) {
    const w = st * (0.78 + rnd() * 0.18), h = st * (0.62 + rnd() * 0.16), px = x + (rnd() - 0.5) * 0.9, py = y + (rnd() - 0.5) * 0.9;
    const t = rnd(), base = S === 'winter' ? [112 + t * 30, 112 + t * 28, 118 + t * 26] : [168 + t * 40, 152 + t * 34, 128 + t * 30];
    const g = c.createLinearGradient(px, py - h / 2, px, py + h / 2); g.addColorStop(0, `rgb(${base.map(v => Math.min(255, v + 28)).join(',')})`); g.addColorStop(1, `rgb(${base.map(v => v - 18).join(',')})`);
    c.fillStyle = g; rr(c, px - w / 2, py - h / 2, w, h, Math.min(w, h) * 0.45); c.fill();
    if (S === 'sommer' && rnd() < 0.05) { c.fillStyle = 'rgba(90,140,60,.7)'; c.beginPath(); c.arc(px + w / 2, py, 0.9, 0, 7); c.fill(); }
  }
}
function bodenZeichnen(c, im, b, id) {
  if (id.startsWith('garten')) { pflaster(c, b, WELT.saison); return; }
  // Fliesengröße einheitlich halten: Bild in Kacheln wiederholen (gespiegelt, damit keine Kanten sichtbar sind)
  const kach = id === 'cafe' ? 130 : id.startsWith('garten') ? 70 : id === 'nebenraum' || id === 'durchgang_neben' ? 100 : 105;
  const sc = kach / im.width, tw = im.width * sc, th = im.height * sc;
  for (let y = b.y, iy = 0; y < b.y + b.h; y += th, iy++) for (let x = b.x, ix = 0; x < b.x + b.w; x += tw, ix++) {
    c.save(); c.translate(x + (ix % 2 ? tw : 0), y + (iy % 2 ? th : 0)); c.scale(ix % 2 ? -1 : 1, iy % 2 ? -1 : 1); c.drawImage(im, 0, 0, tw, th); c.restore();
  }
}
function wand(c, x1, y1, x2, y2, d) {
  c.save(); c.lineCap = 'square';
  c.strokeStyle = '#3B2A1E'; c.lineWidth = d + 2.2; c.beginPath(); c.moveTo(x1, y1 + 1); c.lineTo(x2, y2 + 1); c.stroke();
  c.strokeStyle = '#F3E6CF'; c.lineWidth = d; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  c.strokeStyle = '#8B5E3C'; c.lineWidth = Math.max(1, d * 0.35); c.beginPath(); c.moveTo(x1, y1 - 0.3); c.lineTo(x2, y2 - 0.3); c.stroke();
  c.restore();
}
function fenster(c, x1, y1, x2, y2) { c.save(); c.fillStyle = '#F2C14E'; const horiz = Math.abs(y2 - y1) < 1; if (horiz) { c.fillRect(x1 - 1.5, y1 - 3.2, x2 - x1 + 3, 6.4); } c.fillStyle = 'rgba(255,240,190,.18)'; if (horiz) { const inn = y1 > 400 ? -1 : 1; c.fillRect(x1, y1, x2 - x1, inn * 22); } c.lineCap = 'butt'; c.strokeStyle = '#FFFFFF'; c.lineWidth = 4.2; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = '#8FD0F0'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x1, y1 - 0.5); c.lineTo(x2, y2 - 0.5); c.stroke(); c.restore(); }
function tuerZu(c, x, y, w) { c.fillStyle = '#6B4A33'; c.fillRect(x, y - 3, w, 6); c.fillStyle = '#F6C945'; c.beginPath(); c.arc(x + w / 2, y, 2, 0, 7); c.fill(); }
function dach(c, x, y, w, h, S) {
  // Biberschwanz-Ziegel in Reihen, wie die Altstadtdächer in Freiburg
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = '#7E3524'; c.fillRect(x, y, w, h);
  const tw = 6, th = 4.2;
  for (let yy = y - th, r = 0; yy < y + h + th; yy += th, r++) for (let xx = x - tw + (r % 2) * tw / 2; xx < x + w + tw; xx += tw) {
    const g = c.createLinearGradient(0, yy, 0, yy + th * 1.4); g.addColorStop(0, '#C8653F'); g.addColorStop(1, '#9A4430');
    c.fillStyle = g; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + tw, yy); c.lineTo(xx + tw, yy + th * 0.7); c.quadraticCurveTo(xx + tw / 2, yy + th * 1.55, xx, yy + th * 0.7); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(60,20,10,.35)'; c.lineWidth = 0.35; c.stroke();
  }
  // First (Dachkante) und weicher Schatten am Rand
  c.strokeStyle = 'rgba(40,15,5,.45)'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  if (S === 'winter' && !WELT.ohneSchnee) { c.fillStyle = 'rgba(250,252,255,.88)';   // B-044: in der Schicht keine weiße Schneefläche auf den Dächern
    for (let i = 0; i < 14; i++) { zufallsSaat(i * 7 + Math.round(x)); c.beginPath(); c.ellipse(x + w * rnd(), y + h * rnd(), 6 + rnd() * w * 0.25, 4 + rnd() * h * 0.2, 0, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x, y, w, h); }
  c.restore();
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function gesperrtZeichnen(c, x, y, w, h) { dach(c, x, y, w, h, WELT.saison); return; c.fillStyle = '#9A8E80'; c.fillRect(x, y, w, h); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; for (let k = -h; k < w; k += 8) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); c.stroke(); } c.restore(); }
function gesperrtGruen(c, x, y, w, h) { const ef = bild('obj/efeu'); c.fillStyle = '#3F6B3A'; rr(c, x, y, w, h, 8); c.fill(); if (ef) { zufallsSaat(3); for (let i = 0; i < 70; i++) c.drawImage(ef, x + rnd() * (w - 16), y + rnd() * (h - 16), 18, 18); } }
function schild(c, text, x, y, s = 1) {
  c.save(); c.font = `700 ${9 * s}px Fredoka, sans-serif`; const w = c.measureText(text).width + 12 * s, h = 13 * s;
  c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 3; c.shadowOffsetY = 1.5;
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#2F7A55'); g.addColorStop(1, '#1F5A3E'); c.fillStyle = g; rr(c, x, y, w, h, 4 * s); c.fill();
  c.shadowColor = 'transparent'; c.strokeStyle = '#F6C945'; c.lineWidth = 0.9; rr(c, x + 1, y + 1, w - 2, h - 2, 3.5 * s); c.stroke();
  c.fillStyle = '#FFF8EC'; c.textBaseline = 'middle'; c.fillText(text, x + 6 * s, y + h / 2 + 0.5); c.restore();
}
function objektZeichnen(c, o) {
  const im = bild('obj/' + o.bild);
  c.save(); c.shadowColor = 'rgba(30,15,0,.35)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
  if (o.bild === 'vorraum') { c.shadowColor = 'transparent'; c.fillStyle = '#D2A472'; c.fillRect(o.x, o.y, o.w, o.h); c.strokeStyle = 'rgba(110,70,35,.28)'; c.lineWidth = 0.4; for (let yy = o.y + 6; yy < o.y + o.h; yy += 6) { c.beginPath(); c.moveTo(o.x, yy); c.lineTo(o.x + o.w, yy); c.stroke(); const v = ((yy - o.y) / 6 % 2) * 17; for (let xx = o.x + 10 + v; xx < o.x + o.w; xx += 34) { c.beginPath(); c.moveTo(xx, yy - 6); c.lineTo(xx, yy); c.stroke(); } } }   // kleiner Holz-Vorraum (Holzdielen)
  else if (o.bild === 'holzwand') { c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 2; c.fillStyle = '#7A5234'; c.fillRect(o.x, o.y, o.w, o.h); c.shadowColor = 'transparent'; c.fillStyle = '#9C6B45'; if (o.w > o.h) c.fillRect(o.x, o.y, o.w, 1.5); else c.fillRect(o.x, o.y, 1.5, o.h); c.strokeStyle = 'rgba(40,25,15,.45)'; c.lineWidth = 0.5; if (o.w > o.h) for (let xx = o.x + 7; xx < o.x + o.w; xx += 7) { c.beginPath(); c.moveTo(xx, o.y); c.lineTo(xx, o.y + o.h); c.stroke(); } else for (let yy = o.y + 7; yy < o.y + o.h; yy += 7) { c.beginPath(); c.moveTo(o.x, yy); c.lineTo(o.x + o.w, yy); c.stroke(); } }
  else if (o.bild === 'glaswand') { c.shadowColor = 'transparent'; c.fillStyle = 'rgba(170,215,235,.75)'; c.fillRect(o.x, o.y, o.w, o.h); c.fillStyle = '#6B4A33'; c.fillRect(o.x, o.y, o.w, 2); c.fillRect(o.x, o.y + o.h / 2, o.w, 1); }
  else if (o.bild === 'durchreiche' && im) { if (o.hoch) { c.translate(o.x + o.w / 2, o.y + o.h / 2); c.rotate(Math.PI / 2); c.drawImage(im, -o.h / 2, -o.w / 2, o.h, o.w); } else c.drawImage(im, o.x, o.y, o.w, o.h); }
  else if (o.bild === 'holzwand') { const g = c.createLinearGradient(o.x, 0, o.x + o.w, 0); g.addColorStop(0, '#A8743F'); g.addColorStop(1, '#7A5230'); c.fillStyle = g; rr(c, o.x - 0.5, o.y, o.w + 1, o.h, 1.5); c.fill(); }
  else if (o.bild === 'regal_bar') { c.fillStyle = '#7A5230'; rr(c, o.x, o.y, o.w, o.h, 2); c.fill(); c.shadowColor = 'transparent'; const fl = ['#3E7D5A', '#C9762F', '#8FD0F0', '#D8433B', '#F6C945']; for (let yy = o.y + 4; yy < o.y + o.h - 4; yy += 7) for (let xx = o.x + 4; xx < o.x + o.w - 3; xx += 5) { c.fillStyle = fl[((xx + yy) / 3 | 0) % fl.length]; c.beginPath(); c.arc(xx, yy, 1.6, 0, 7); c.fill(); } }
  else if (o.bild === 'theke_piazza' && im) { c.drawImage(im, 0, 430, im.width, im.width * o.h / o.w, o.x, o.y, o.w, o.h); }
  else if (o.bild === 'bank' && im) { const sh = im.width * o.h / o.w; c.drawImage(im, 0, Math.max(0, (im.height - sh) / 2), im.width, Math.min(sh, im.height), o.x, o.y, Math.max(o.w, 8), o.h); }
  else if (o.bild === 'cafe_theke' && im) { c.fillStyle = '#C9A56A'; rr(c, o.x, o.y, o.w, 14, 2); c.fill(); c.drawImage(im, o.x, o.y + 14, o.w, o.w * im.height / im.width); }
  else if (o.bild === 'dach' && im) { const sh = im.width * o.h / o.w; c.drawImage(im, 0, (im.height - Math.min(sh, im.height)) / 2, im.width, Math.min(sh, im.height), o.x, o.y, o.w, o.h); }
  else if (im) c.drawImage(im, o.x, o.y, o.w, o.h);
  c.restore();
}
function pult(c, x, y) { c.fillStyle = '#6B4A33'; rr(c, x, y, 14, 10, 2); c.fill(); c.fillStyle = '#FFF8EC'; c.fillRect(x + 2, y + 2, 10, 6); c.fillStyle = '#C9762F'; c.fillRect(x + 6.5, y + 2, 1, 6); }
const STATION_BILD = { kuehlschrank: 'stat/kuehlschrank', regal: 'stat/regal', herd: 'stat/herd', pfanne: 'stat/pfanne', fritteuse: 'stat/fritteuse', pizzaofen: 'stat/pizzaofen', ofen: 'stat/ofen', waffeleisen: 'stat/waffeleisen', brett: 'stat/schneidebrett', spuele: 'stat/spuele', ausgabe: 'stat/aufzug' };
function stationZeichnen(c, st) {
  if (st.id === 'vitrine') return;
  c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 3; c.shadowOffsetY = 1.5;
  if (st.id === 'anrichte') { const g = c.createLinearGradient(0, st.y, 0, st.y + st.h); g.addColorStop(0, '#EEF1F3'); g.addColorStop(1, '#AEB6BD'); c.fillStyle = g; rr(c, st.x, st.y, st.w, st.h, 2); c.fill(); }
  else if (!(st.id === 'ausgabe' && st.y < 200)) { c.fillStyle = '#9AA3AA'; rr(c, st.x, st.y, st.w, st.h, 2); c.fill(); const im = bild(STATION_BILD[st.id]); if (im) { const sc = Math.min(st.w / im.width, st.h / im.height) * 1.1; c.drawImage(im, st.x + st.w / 2 - im.width * sc / 2, st.y + st.h / 2 - im.height * sc / 2, im.width * sc, im.height * sc); } }
  c.restore();
}
function stationRaclette(c, s) { const im = bild('stat/raclette'); c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 4; c.fillStyle = '#6B4A33'; rr(c, s.x, s.y, s.w, s.h, 2); c.fill(); if (im) c.drawImage(im, s.x + 1, s.y - 4, s.w - 2, (s.w - 2) * im.height / im.width); c.restore(); }
function moebelZeichnen(c, T) {
  if (T.versteckt) return;
  c.save(); c.shadowColor = 'rgba(30,15,0,.38)'; c.shadowBlur = 3; c.shadowOffsetY = 1.5;
  if (T.art === 'bubble') { const im = bild('obj/bubble'); if (im) c.drawImage(im, T.x - T.r, T.y - T.r, T.r * 2, T.r * 2); c.restore(); return; }
  const stuhl = bild(T.revier === 'cafe' ? 'obj/stuhl_rattan' : T.revier === 'piazza' ? 'obj/stuhl_gruen' : 'obj/stuhl');
  for (const s of T.stuehle || []) { if (!stuhl) break; c.save(); c.translate(s[0], s[1]); c.rotate((s[2] + 180) * Math.PI / 180); const w = T.revier === 'cafe' ? 9 : 8.5; c.drawImage(stuhl, -w / 2, -w / 2 - 1, w, w * stuhl.height / stuhl.width); c.restore(); }
  if (T.rund) { const im = bild('obj/tisch_cafe_dunkel'); if (im) c.drawImage(im, T.rund.x - T.rund.r, T.rund.y - T.rund.r, T.rund.r * 2, T.rund.r * 2); const v = bild('obj/vase'); if (v) c.drawImage(v, T.rund.x - 3, T.rund.y - 3, 6, 6); c.restore(); return; }
  if (T.rect && !(T.moebel && T.art === 'marmor' && T.teile.length === 1)) { const R = T.rect, w = R.x1 - R.x0, h = R.y1 - R.y0;
    if (T.art === 'marmor') { const g = c.createLinearGradient(R.x0, 0, R.x1, 0); g.addColorStop(0, '#5A5F66'); g.addColorStop(0.5, '#7C828A'); g.addColorStop(1, '#50555B'); c.fillStyle = g; rr(c, R.x0, R.y0, w, h, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(R.x0 + w * 0.35, R.y0 + 3, w * 0.3, h - 6); for (let y = R.y0 + 10; y < R.y1 - 6; y += 18) { const v = bild('obj/vase'); if (v) c.drawImage(v, R.x0 + w / 2 - 3, y, 6, 6); } }
    else { c.fillStyle = '#2F6B4B'; rr(c, R.x0 - 1, R.y0 - 1, w + 2, h + 2, 2); c.fill(); c.fillStyle = '#FAF6EC'; const n = T.teile.length; for (let i = 0; i < n; i++) { const [qx, qy] = T.teile[i]; c.save(); c.translate(w >= h ? R.x0 + (i + 0.5) * w / n : (R.x0 + R.x1) / 2, w >= h ? (R.y0 + R.y1) / 2 : R.y0 + (i + 0.5) * h / n); c.rotate(Math.PI / 4); c.fillRect(-5.5, -5.5, 11, 11); c.restore(); } const g = bild('obj/gedeck'); if (g) c.drawImage(g, (R.x0 + R.x1) / 2 - 3, (R.y0 + R.y1) / 2 - 3, 6, 6); }
    c.restore(); return; }
  for (const [qx, qy] of T.teile) {
    if (T.art === 'marmor') { const im = bild('obj/tisch_cafe_dunkel'); if (im) c.drawImage(im, qx - 7.5, qy - 7.5, 15, 15); const v = bild('obj/vase'); if (v) c.drawImage(v, qx - 2.5, qy - 2.5, 5, 5); }
    else { const im = bild('obj/tisch_piazza2'); if (im) { c.save(); c.translate(qx, qy); if (T.art === 'raute') c.rotate(Math.PI / 4); c.drawImage(im, -8.5, -8.5, 17, 17); c.restore(); } }
  }
  c.restore();
}
