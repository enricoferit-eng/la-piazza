'use strict';
// =====================================================================================================
//  ECHTE KÜCHE (User-Wunsch 16.11.2026): Man kocht mit den Geräten auf der Karte, nicht mehr im Klick-Fenster.
//  Jedes Gericht hat einen Plan aus Stationen, z. B. Spaghetti Carbonara:
//    Kühlschrank (Speck, Ei-Käse-Creme holen) → Regal (Spaghetti) → Brett (Speck schneiden, wischen)
//    → Pfanne (gart von allein, zwischendurch wenden!) → im grünen Moment rausnehmen → Anrichte (belegen) → Speiseaufzug
//  Man trägt höchstens 2 Sachen in den Händen. Mehrere Gerichte garen gleichzeitig, das ist der Trubel.
//  Zu spät rausgenommen oder nicht gewendet = angebrannt, dann muss man es neu machen (kostet Ware).
//  Im perfekten Moment rausgenommen = "perfekt" (zählt fürs Sammelalbum).
// =====================================================================================================
const TROCKEN = new Set(['spaghetti', 'nudeln', 'reis', 'pizzaboden', 'lasagne', 'brot', 'muesli', 'eiswaffel', 'kakao', 'puderzucker', 'waffelteig', 'flammteig', 'broetchen', 'brezel', 'schuessel', 'gabel', 'kerne', 'marshmallows', 'schokolade', 'strudel', 'oel', 'kartoffelkorb', 'bruehe', 'tomatensosse', 'marmelade', 'ketchup']);
const SCHNEIDBAR = ['salami', 'pilze', 'speck', 'tomaten', 'gemuese', 'zwiebeln', 'erdbeeren', 'banane', 'obst', 'gurken', 'mozzarella', 'schinken', 'parmesan', 'kaese', 'bergkaese', 'wuerstchen'];
const VOR_DEM_OFEN = new Set(['pizzaboden', 'flammteig', 'brot', 'lasagne', 'strudel']);   // wird erst belegt, dann gebacken
const HAENDE = 2;
const GAR_INFO = {
  pfanne: { aktion: 'wenden', text: 'Wenden!', ton: 'brutzeln' }, herd: { aktion: 'ruehren', text: 'Umrühren!', ton: 'tipp' },
  fritteuse: { aktion: 'schuetteln', text: 'Schütteln!', ton: 'brutzeln' },
};

// ---------- Plan für ein Gericht ----------
function herdPlan(d, bon) {
  let teile = d.teile.slice();
  for (const s of (bon && bon.sonder) || []) { if (s.zutat && s.id.startsWith('ohne')) teile = teile.filter(t => t !== s.zutat); if (s.id === 'extra_kaese' && !teile.includes('kaese')) teile.push('kaese'); }
  const plan = [], st = d.station && d.zeit ? d.station : null;
  if (d.kuchen) { plan.push({ art: 'kuchen', station: 'vitrine' }); plan.push({ art: 'anrichten', station: 'anrichte', teile: ['kuchenstueck', 'gabel'] }); plan.push({ art: 'ausgabe', station: 'ausgabe' }); return plan; }
  const frisch = teile.filter(t => !TROCKEN.has(t)), trocken = teile.filter(t => TROCKEN.has(t));
  if (T.alter !== 'profi') { if (teile.length) plan.push({ art: 'holen', station: 'kuehlschrank', teile }); }   // Einfach/Mittel: alles aus dem Kühlschrank
  else { if (frisch.length) plan.push({ art: 'holen', station: 'kuehlschrank', teile: frisch }); if (trocken.length) plan.push({ art: 'holen', station: 'regal', teile: trocken }); }
  const schneid = teile.find(t => SCHNEIDBAR.includes(t));
  if (schneid && T.alter !== 'mini') plan.push({ art: 'schneiden', station: 'brett', zutat: schneid });
  const belegenZuerst = st && (st === 'pizzaofen' || (st === 'ofen' && teile.some(t => VOR_DEM_OFEN.has(t))));
  if (belegenZuerst) { plan.push({ art: 'belegen', station: 'anrichte', teile }); plan.push({ art: 'garen', station: st }); }
  else if (st) { plan.push({ art: 'garen', station: st }); plan.push({ art: 'anrichten', station: 'anrichte', teile }); }
  else plan.push({ art: 'anrichten', station: 'anrichte', teile });
  plan.push({ art: 'ausgabe', station: 'ausgabe' });
  return plan;
}
const SCHRITT_NAME = { holen: 'holen', kuchen: 'Stück schneiden', schneiden: 'schneiden', belegen: 'belegen', garen: 'garen', anrichten: 'anrichten', ausgabe: 'runterschicken' };
function stationName(k, id) { const s = kuechenStation(id, k); return s ? s.name : (STATION_INFO[id] || {}).name || id; }
function naechsterSchritt(it) { return it.plan[it.i]; }
function haende() { const S = T.spieler; S.haende = S.haende || []; return S.haende; }

// ---------- Garen: Zeiten je Schwierigkeit ----------
function garDauer(d, st) { let s = klemm(6 + (d.zeit || 10) * 0.55, 8, 20); if (T.mgr && T.mgr.upgrades.grosser_herd && (st === 'herd' || st === 'pfanne')) s *= 0.8; if (T.mgr && T.mgr.upgrades.pizzaofen2 && st === 'pizzaofen') s *= 0.8; return s; }
function garFenster() { if (T.alter === 'mini' || T.tutorial) return Infinity; return ({ leicht: 16, mittel: 10, schwer: 6 }[T.diffId] || 10) + upLevel('thermometer') * 3; }
function aktionFenster() { return { leicht: 12, mittel: 7, schwer: 4.5 }[T.diffId] || 7; }

function herdAufbauen(k) { if (k.geraete) return; k.geraete = {}; for (const s of k.stationen) if (s.typ === 'garen') k.geraete[s.id] = []; }
function herdSchritt(dt) {
  for (const k of Object.values(KU.kuechen)) {
    herdAufbauen(k);
    for (const [sid, liste] of Object.entries(k.geraete)) for (const g of liste) {
      if (g.stand === 'verbrannt') continue;
      if (T.stromAus) continue;
      g.t += dt;
      const info = GAR_INFO[sid];
      if (info && !g.aktionGemacht && T.alter === 'mini' && !T.tutorial) { if (!g.aktionSeit && g.t >= g.dauer * 0.45) { g.aktionSeit = g.t; Ton.spiel('warnung', 0.35); } }
      else if (info && !g.aktionGemacht && T.alter !== 'mini' && !T.tutorial) {
        if (!g.aktionSeit && g.t >= g.dauer * 0.45) { g.aktionSeit = g.t; Ton.spiel('warnung', 0.35); }
        if (g.aktionSeit && g.t - g.aktionSeit > aktionFenster()) { g.stand = 'verbrannt'; g.grund = info.aktion; Ton.spiel('warnung', 0.6); if (spielerKueche() === k) meldung(GERICHT[g.dish].name + ' ist angebrannt: nicht ' + (info.aktion === 'wenden' ? 'gewendet' : info.aktion === 'ruehren' ? 'umgerührt' : 'geschüttelt') + '!', 'ausruf'); continue; }
      }
      if (g.stand === 'roh' && g.t >= g.dauer) { g.stand = 'gar'; Ton.spiel('pling', 0.7); }
      if (g.stand === 'gar' && g.t >= g.dauer + garFenster()) { g.stand = 'verbrannt'; g.grund = 'zu lange'; Ton.spiel('warnung', 0.6); if (spielerKueche() === k) meldung(GERICHT[g.dish].name + ' ist angebrannt. Zu lange drin!', 'ausruf'); }
    }
  }
}

// ---------- Tippen auf eine Station ----------
function herdStationTippen(s, k) {
  herdAufbauen(k); const H = haende(), hier = H.find(it => { const n = naechsterSchritt(it); return n && n.station === s.id; });
  if (s.typ === 'garen') {
    const L = k.geraete[s.id];
    const aktion = L.find(g => g.aktionSeit && !g.aktionGemacht && g.stand !== 'verbrannt');
    if (aktion) { aktion.aktionGemacht = true; const info = GAR_INFO[s.id]; Ton.spiel(info.ton, 0.6); herdPop(s, info.aktion === 'wenden' ? 'Gewendet!' : info.aktion === 'ruehren' ? 'Umgerührt!' : 'Geschüttelt!'); return; }
    const fertig = L.find(g => g.stand === 'gar' || g.stand === 'verbrannt');
    if (fertig) {
      if (fertig.stand === 'verbrannt') { L.splice(L.indexOf(fertig), 1); fertig.posten.status = 'offen'; fertig.posten.herd = null; T.stats.ware += GERICHT[fertig.dish].preis * WARENANTEIL; T.stats.angebrannt = (T.stats.angebrannt || 0) + 1; Ton.spiel('warnung', 0.4); meldung('In den Müll. ' + GERICHT[fertig.dish].name + ' musst du neu machen.', 'ausruf'); return; }
      if (H.length >= haendePlatz()) { meldung('Deine Hände sind voll. Erst etwas wegbringen.', 'ausruf'); return; }
      L.splice(L.indexOf(fertig), 1);
      const ueber = fertig.t - fertig.dauer, perfekt = garFenster() === Infinity ? (!fertig.aktionSeit || !!fertig.aktionGemacht) : ueber <= garFenster() * 0.5;
      fertig.it.i++; fertig.it.perfekt = fertig.it.perfekt !== false && perfekt; H.push(fertig.it);
      Ton.spiel('pling'); herdPop(s, perfekt ? 'Perfekt!' : 'Gut'); return;
    }
    if (hier) {
      if (L.length >= (s.plaetze || 1)) { meldung(s.name + ' ist voll. Warte, bis etwas fertig ist.', 'ausruf'); return; }
      H.splice(H.indexOf(hier), 1);
      const d = GERICHT[hier.dish];
      L.push({ it: hier, posten: hier.posten, bon: hier.bon, dish: hier.dish, t: 0, dauer: garDauer(d, s.id), stand: 'roh' });
      Ton.spiel(s.id === 'pfanne' || s.id === 'fritteuse' ? 'brutzeln' : 'tipp', 0.6); herdPop(s, 'Rein damit!'); return;
    }
    if (L.length) { meldung(GERICHT[L[0].dish].name + ' gart noch. Komm gleich wieder.', 'kochmuetze'); return; }
    meldung(s.name + ': Hier wird gegart. Fang mit einem Bon an.', 'kochmuetze'); return;
  }
  if (s.typ === 'spuele') { spuelen(k); return; }
  if (hier) { schrittMachen(hier, s, k); return; }
  // Neues Gericht anfangen: am Kühlschrank, Regal oder an der Vitrine
  if (s.typ === 'quelle' || s.typ === 'vitrine') {
    const n = naechstesNeues(k, s.id);
    if (!n) { const irgendeins = naechstesNeues(k); meldung(irgendeins ? GERICHT[irgendeins[1].dish].name + ' fängt woanders an: ' + stationName(k, herdPlan(GERICHT[irgendeins[1].dish], irgendeins[0])[0].station) + '.' : 'Gerade gibt es nichts Neues zu kochen.', 'kochmuetze'); return; }
    if (H.length >= haendePlatz()) { meldung('Deine Hände sind voll. Erst etwas wegbringen.', 'ausruf'); return; }
    const it = gerichtNehmen(n[0], n[1]); schrittMachen(it, s, k); return;
  }
  if (H.length) { const n = naechsterSchritt(H[0]); meldung(GERICHT[H[0].dish].name + ' muss als Nächstes zu: ' + stationName(k, n.station) + '.', 'kochmuetze'); return; }
  meldung('Tippe oben auf einen Bon, um ein Gericht anzufangen.', 'block');
}
function haendePlatz() { return HAENDE + (upLevel('grosses_tablett') >= 2 ? 1 : 0) + (hatUp('beide_haende') ? 1 : 0); }
function naechstesNeues(k, quelle) {
  for (const b of T.bons) if (b.kueche === k.id && !b.storniert) for (const p of b.posten) {
    if (p.status !== 'offen' || p.ki) continue;
    if (!quelle || herdPlan(GERICHT[p.dish], b)[0].station === quelle) return [b, p];
  }
  return null;
}
function gerichtNehmen(bon, posten) {
  posten.status = 'arbeit'; posten.spieler = true;
  const it = { bon, posten, dish: posten.dish, plan: herdPlan(GERICHT[posten.dish], bon), i: 0, perfekt: true };
  posten.herd = it; return it;
}
// Bon angetippt: Gericht anfangen und zur ersten Station laufen
function bonPostenTippen(bon, posten, k) {
  if (posten.status !== 'offen') { const it = haende().find(x => x.posten === posten); if (it) { const n = naechsterSchritt(it), s = kuechenStation(n.station, k); meldung(GERICHT[it.dish].name + ': weiter bei ' + stationName(k, n.station) + '.', 'kochmuetze'); if (s) kochGehe(...standVor(s), () => herdStationTippen(s, k)); } else meldung('Daran wird schon gearbeitet.', 'kochmuetze'); return; }
  if (haende().length >= haendePlatz()) { meldung('Deine Hände sind voll. Erst etwas wegbringen.', 'ausruf'); return; }
  const d = GERICHT[posten.dish]; if (d.kuchen && kuchenStuecke(d.kuchen) <= 0) { meldung(KUCHEN[d.kuchen] + ' ist aus!', 'ausruf'); return; }
  const it = gerichtNehmen(bon, posten); haende().push(it);
  const s = kuechenStation(it.plan[0].station, k); Ton.spiel('tipp');
  if (s) kochGehe(...standVor(s), () => herdStationTippen(s, k));
}

// ---------- Einen Schritt an einer Station machen (kurze, echte Bewegung im Fenster) ----------
function schrittMachen(it, s, k) {
  const H = haende(), n = naechsterSchritt(it), d = GERICHT[it.dish];
  const fertig = () => { if (!H.includes(it)) H.push(it); it.i++; Kochen.zu(); Ton.spiel('pling', 0.6); HUD.zeichne(true); };
  const ab = () => { if (it.i === 0 && n.art === 'holen' && it.plan[0] === n) { H.splice(H.indexOf(it), 1); it.posten.status = 'offen'; it.posten.herd = null; } };
  const kopf = { titel: d.name, unter: s.name, bild: speiseBild(d.id), dish: d.id, abbruch: ab, fertig };
  if (!H.includes(it)) H.push(it);
  if (n.art === 'ausgabe') { H.splice(H.indexOf(it), 1); it.posten.status = 'fertig'; it.posten.perfekt = it.perfekt; tellerZurAusgabe(it.bon, it.posten, { perfekt: it.perfekt }); T.stats.kochFertig++; if (it.perfekt) { T.stats.perfekt = (T.stats.perfekt || 0) + 1; albumSticker('gerichte', it.dish); } Ton.spiel('glocke'); herdPop(s, k.id === 'og' ? 'Fährt runter!' : 'In der Durchreiche!'); HUD.zeichne(true); return; }
  if ((n.art === 'anrichten' || (n.art === 'belegen' && !it.plan.some(x => x.art === 'anrichten'))) && spuelPflicht()) { if (k.sauber <= 0) { meldung('Keine sauberen Teller! Erst an der Spüle spülen.', 'ausruf'); return; } k.sauber--; }
  const schritt = ({ holen: () => ({ art: 'holen', text: 'Hol: ' + n.teile.map(z => z === 'nudeln' && d.id.startsWith('penne') ? 'Penne' : ZUTATEN[z] || z).join(', '), teile: n.teile, quelle: s.id }),
    kuchen: () => ({ art: 'wischen', text: 'Ein Stück ' + KUCHEN[d.kuchen] + ' abschneiden', bild: speiseBild(d.id), schnitte: 2, kuchen: true }),
    schneiden: () => ({ art: 'wischen', text: (ZUTATEN[n.zutat] || n.zutat) + ' schneiden', bild: 'zutat/' + n.zutat, schnitte: Math.max(1, (T.diffId === 'schwer' ? 4 : 3) - upLevel('profi_messer')) }),
    belegen: () => ({ art: 'belegen', text: 'Belegen', teile: n.teile }), anrichten: () => ({ art: 'belegen', text: 'Auf den Teller', teile: n.teile }) })[n.art]();
  if (n.art === 'kuchen') { const v = T.K.vitrine && T.K.vitrine[d.kuchen]; if (v) v.stk--; }
  Kochen.oeffne(Object.assign(kopf, { schritte: [schritt] }));
}
function spuelPflicht() { return T.diff.spuelen !== 'kollege' && T.alter !== 'mini' && T.frei.spuelen; }
function spuelen(k) {
  if (!k.schmutzig) { meldung('Keine schmutzigen Teller. ' + k.sauber + ' saubere sind da.', 'stern'); return; }
  Kochen.oeffne({ titel: 'Spülen', unter: k.schmutzig + ' schmutzige Teller', bild: 'stat/spuele', schritte: [{ art: 'schrubben', text: 'Teller schrubben' }],
    fertig: () => { const n = Math.min(k.schmutzig, 4); k.schmutzig -= n; k.sauber += n; Kochen.zu(); meldung(n + ' Teller sind wieder sauber.', 'pling'); } });
}
function herdPop(s, text) { (T.pops = T.pops || []).push({ x: s.x + s.w / 2, y: s.y - 2, text, bis: T.echt + 1.2 }); }

// ---------- Neue Minispiele: Zutaten aus dem Kühlschrank greifen, wischen zum Schneiden, schrubben ----------
MINISPIELE.holen = function (b, s, p) {
  const quelle = s.quelle === 'regal' ? [...TROCKEN] : Object.keys(ZUTATEN).filter(z => !TROCKEN.has(z));
  const vorhanden = z => ZUTATEN[z] && !['glas', 'flasche', 'tasse', 'saft', 'sprudel', 'milchschaum', 'teebeutel', 'punsch', 'eiswuerfel', 'kuchenstueck'].includes(z);
  const falsch = mischen(quelle.filter(z => vorhanden(z) && !s.teile.includes(z))).slice(0, Math.max(3, 8 - s.teile.length));
  const auswahl = mischen(s.teile.concat(falsch)), blind = T.diffId === 'schwer' && T.alter !== 'mini';
  let gegriffen = [];
  b.innerHTML = `<div class="ho-ziel">${s.teile.map((z, i) => `<i data-slot="${i}">${blind ? '?' : IMG('zutat/' + z)}</i>`).join('')}</div><div class="ko-auswahl ho">${auswahl.map(z => `<button class="ko-z" data-z="${z}">${IMG('zutat/' + z)}<span>${ZUTATEN[z]}</span></button>`).join('')}</div>`;
  p.hilfe(blind ? 'Was gehört in ' + GERICHT[p.a.dish].name + '? Tippe die richtigen Zutaten.' : 'Tippe die Zutaten, die oben fehlen.');
  $$('.ko-z', b).forEach(btn => btn.onclick = () => {
    const z = btn.dataset.z;
    if (!s.teile.includes(z) || gegriffen.includes(z)) { stups(btn, 'nein', 300); Ton.spiel('tipp', 0.2); if (blind) T.stats.ware += 0.2; return; }
    gegriffen.push(z); btn.disabled = true; const slot = $(`[data-slot="${s.teile.indexOf(z)}"]`, b); slot.innerHTML = IMG('zutat/' + z); slot.classList.add('voll');
    Ton.spiel('tipp', 0.6); p.fort(gegriffen.length / s.teile.length); if (gegriffen.length >= s.teile.length) p.weiter();
  });
};
MINISPIELE.wischen = function (b, s, p) {
  const n = s.schnitte || 3;
  b.innerHTML = `<div class="ko-brett"></div><div class="wi-zutat" style="background-image:${zurl(s.bild)}">${[...Array(n)].map((_, i) => `<u style="left:${(i + 1) * 100 / (n + 1)}%"></u>`).join('')}</div><div class="wi-spur"></div>`;
  const z = $('.wi-zutat', b), linien = $$('u', z); let i = 0, start = null; linien[0].classList.add('jetzt');
  p.hilfe('Wische mit dem Finger von oben nach unten über die leuchtende Linie');
  const lx = () => { const r = z.getBoundingClientRect(); return r.left + r.width * (i + 1) / (n + 1); };
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); start = [e.clientX, e.clientY]; };
  b.onpointermove = e => {
    if (!start || i >= n) return; const r = z.getBoundingClientRect();
    if (Math.abs(e.clientX - lx()) < 28 && Math.abs(start[0] - lx()) < 40 && e.clientY - start[1] > r.height * 0.55) {
      linien[i].classList.remove('jetzt'); linien[i].classList.add('weg'); i++; start = null; Ton.spiel('schneiden', 0.6); stups(z); p.fort(i / n);
      if (i < n) linien[i].classList.add('jetzt'); else { b.onpointermove = null; p.weiter(); }
    }
  };
  b.onpointerup = () => { start = null; };
};
MINISPIELE.schrubben = function (b, s, p) {
  b.innerHTML = `<div class="sc-teller"><div class="sc-dreck"></div></div><div class="ko-hilfe-kreis"></div>`;
  const dreck = $('.sc-dreck', b); let letzt = null, winkel = 0; const ziel = Math.PI * 2 * 3;
  p.hilfe('Ziehe Kreise auf dem Teller, bis er glänzt');
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); letzt = [e.clientX, e.clientY]; };
  b.onpointermove = e => {
    if (!letzt) return; const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dw = Math.atan2(e.clientY - cy, e.clientX - cx) - Math.atan2(letzt[1] - cy, letzt[0] - cx); if (dw > Math.PI) dw -= 2 * Math.PI; if (dw < -Math.PI) dw += 2 * Math.PI;
    winkel += Math.abs(dw); letzt = [e.clientX, e.clientY]; const v = Math.min(1, winkel / ziel); dreck.style.opacity = 1 - v; p.fort(v);
    if (v >= 1) { b.onpointermove = null; Ton.spiel('pling'); p.weiter(); }
  };
  b.onpointerup = () => { letzt = null; };
};

// ---------- Zeichnen in der Küche: was auf den Geräten liegt, Ringe, Rauch, Hinweise ----------
function herdZeichnen(c, k, jetzt) {
  herdAufbauen(k);
  for (const [sid, L] of Object.entries(k.geraete)) {
    const s = kuechenStation(sid, k); if (!s) continue;
    L.forEach((g, i) => {
      const n = Math.max(1, s.plaetze || 1), x = s.h > s.w ? s.x + s.w / 2 : s.x + (i + 0.5) * s.w / n, y = s.h > s.w ? s.y + (i + 0.5) * s.h / n : s.y + s.h / 2;
      icon(c, speiseBild(g.dish), x, y, 9);
      const r = 6.5; c.save(); c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
      if (g.stand === 'roh') { c.strokeStyle = '#F5A623'; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, g.t / g.dauer)); c.stroke(); }
      else if (g.stand === 'gar') { const f = garFenster(), rest = f === Infinity ? 1 : 1 - (g.t - g.dauer) / f; c.strokeStyle = rest > 0.5 ? '#3BB54A' : '#F5B800'; c.lineWidth = 2.6 + Math.sin(jetzt / 120); c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, rest)); c.stroke(); }
      else { c.fillStyle = 'rgba(30,30,30,.55)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); for (let q = 0; q < 3; q++) { const d = (jetzt / 700 + q / 3) % 1; c.fillStyle = `rgba(60,60,60,${0.6 * (1 - d)})`; c.beginPath(); c.arc(x + Math.sin(d * 5 + q) * 2, y - 6 - d * 10, 2 + d * 2, 0, 7); c.fill(); } }
      c.restore();
      if (g.aktionSeit && !g.aktionGemacht && g.stand !== 'verbrannt') { const bl = Math.sin(jetzt / 90) > 0; sprechblase(c, x, y - 9, 24, 9); c.save(); c.fillStyle = bl ? '#D8433B' : '#2B2118'; c.font = '700 5px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(GAR_INFO[sid].text, x, y - 13.5); c.restore(); }
      else if (g.stand === 'gar') { sprechblase(c, x, y - 9, 20, 9); c.save(); c.fillStyle = '#1F7A3A'; c.font = '700 5px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Fertig!', x, y - 13.5); c.restore(); }
    });
  }
  // Nächste Station für das, was man in der Hand hat
  if (spielerKueche() === k && (T.diff.hilfen !== 'keine' || T.alter === 'mini')) {
    const ziele = new Set(haende().map(it => (naechsterSchritt(it) || {}).station));
    for (const sid of ziele) { const s = kuechenStation(sid, k); if (!s) continue; c.save(); c.strokeStyle = `rgba(255,211,107,${0.55 + 0.45 * Math.sin(jetzt / 160)})`; c.lineWidth = 2.2; rr(c, s.x - 2, s.y - 2, s.w + 4, s.h + 4, 3); c.stroke(); c.restore(); }
  }
  // saubere Teller-Stapel an der Anrichte
  if (spuelPflicht()) { const A = kuechenStation('anrichte', k); if (A) { icon(c, 'obj/tellerstapel', A.x + A.w - 6, A.y + A.h - 6, 9); c.save(); c.fillStyle = k.sauber > 0 ? '#2B2118' : '#D8433B'; c.font = '700 5px Fredoka'; c.textAlign = 'center'; c.fillText(k.sauber, A.x + A.w - 6, A.y + A.h + 2); c.restore(); } }
  // kleine Texte, die kurz aufsteigen
  T.pops = (T.pops || []).filter(q => q.bis > T.echt);
  for (const q of T.pops) { const a = q.bis - T.echt; c.save(); c.globalAlpha = Math.min(1, a * 2); c.fillStyle = '#fff'; c.strokeStyle = '#2B2118'; c.lineWidth = 1.6; c.font = '700 6px Fredoka, sans-serif'; c.textAlign = 'center'; const yy = q.y - (1.2 - a) * 8; c.strokeText(q.text, q.x, yy); c.fillText(q.text, q.x, yy); c.restore(); }
}

// Einschenken: gedrückt halten, das Glas füllt sich. Loslassen zwischen den Strichen. Zu viel = läuft über, nochmal.
MINISPIELE.einschenken = function (b, s, p) {
  const lo = T.diffId === 'schwer' ? 0.64 : 0.6, hi = T.diffId === 'schwer' ? 0.74 : 0.9;   // B-009: unterer Strich 0,6, Schwer um gleich viel verschoben
  b.innerHTML = `<div class="ei-glas"><i class="ei-fl" style="background:${s.farbe}"></i><u style="bottom:${lo * 100}%"></u><u style="bottom:${hi * 100}%"></u></div><div class="ko-flasche ei-fla" style="background-image:${zurl('zutat/' + (EINSCHENK_BILD[p.a && p.a.dish] || s.flasche || 'flasche'))}"></div>`;
  const fl = $('.ei-fl', b), fla = $('.ei-fla', b); let v = 0, an = false, raf, fertig = false, last = performance.now();
  p.hilfe('Halte gedrückt und lass zwischen den Strichen los');
  const lauf = () => { if (!b.isConnected || fertig) return; const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;   // B-009: nach Zeit, nicht nach Bildern pro Sekunde
    if (an) { v += 0.66 * dt; fl.style.height = Math.min(100, v * 100) + '%'; p.fort(Math.min(1, v / lo)); const f = $('#koF'); if (f) f.classList.toggle('zuviel', v > hi);   /* B-009: zu viel = Balken nicht grün */ if (v > 1) { an = false; fla.classList.remove('giesst'); v = 0; fl.style.height = '0%'; stups(b, 'nein', 300); p.hilfe('Übergelaufen! Nochmal, früher loslassen.'); Ton.spiel('warnung', 0.4); } } raf = requestAnimationFrame(lauf); };
  raf = requestAnimationFrame(lauf);
  b.onpointerdown = e => { e.preventDefault(); if (fertig) return; an = true; fla.classList.add('giesst'); };
  b.onpointerup = b.onpointerleave = () => { if (!an || fertig) return; an = false; fla.classList.remove('giesst');
    if (v >= lo && v <= hi) { fertig = true; cancelAnimationFrame(raf); Ton.spiel('pling'); p.weiter(); } else if (v < lo) p.hilfe('Noch zu wenig. Weiter gedrückt halten.'); };
};

// BILD-4: eigene Flasche oder eigener Krug für diese Getränke
const EINSCHENK_BILD = { cola: 'flasche_cola', wasser: 'flasche_wasser', orangensaft: 'krug_orangensaft' };
// BILD-4: Kaffee aus einer gezeichneten Kaffeemaschine (Ablauf bleibt gleich)
const KAFFEE_SPIEL = MINISPIELE.kaffee;
MINISPIELE.kaffee = function (b, s, p) { KAFFEE_SPIEL.call(this, b, s, p); const m = $('.ko-maschine', b); if (m) { m.style.background = zurl('zutat/kaffeemaschine') + ' center / contain no-repeat'; m.style.border = 'none'; } };
// Milchschaum und Tee: gedrückt halten wie beim Einschenken (andere Farbe), statt nur tippen
MINISPIELE.schaeumen = function (b, s, p) { MINISPIELE.einschenken(b, Object.assign({}, s, { farbe: '#F4E7D0', flasche: 'milch' }), p); p.hilfe('Halte gedrückt: Milch schäumen. Zwischen den Strichen loslassen!'); };
MINISPIELE.tee = function (b, s, p) { MINISPIELE.einschenken(b, Object.assign({}, s, { farbe: s.farbe || '#C77B30', flasche: 'teebeutel' }), p); p.hilfe('Halte gedrückt, bis der Tee kräftig genug ist. Zwischen den Strichen loslassen!'); };
// Eiswürfel: genau so viele, wie der Gast will
MINISPIELE.eis = function (b, s, p) {
  const n = zufInt(1, 3); let drin = 0;
  b.innerHTML = `<div class="ko-glas"><i style="background:${s.farbe || '#BFE3FF'};height:70%"></i><div class="ko-wuerfel"></div></div><div class="ko-eisbox">${IMG('zutat/eiswuerfel')}</div><b class="eis-zahl" aria-label="${n} Eiswürfel">${n}×</b><button class="knopf klein gruen eis-ok">Fertig</button>`;
  const wu = $('.ko-wuerfel', b), box = $('.ko-eisbox', b), ok = $('.eis-ok', b);
  p.hilfe('Genau ' + n + ' Eiswürfel! Dann „Fertig“.');
  box.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); if (drin >= 5) return; drin++; stups(box); const x = el('i', '', ''); x.style.backgroundImage = zurl('zutat/eiswuerfel'); x.style.left = (10 + drin * 15) + '%'; wu.appendChild(x); p.fort(Math.min(1, drin / n)); Ton.spiel('tipp', 0.6); };
  ok.onclick = e => { e.stopPropagation(); if (drin === n) { p.weiter(); return; } stups(b, 'nein', 300); Ton.spiel('warnung', 0.4); p.hilfe(drin > n ? 'Zu viele! Nochmal: genau ' + n + '.' : 'Zu wenige! Genau ' + n + '.'); drin = 0; wu.innerHTML = ''; p.fort(0); };
};
