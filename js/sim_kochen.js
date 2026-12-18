'use strict';
// KOCHEN ALS MINISPIELE (User-Wunsch 3.11.2026)
// Tippt man im Bon auf ein Gericht, geht ein Fenster auf. Darin macht man das Gericht in kleinen Minispielen,
// nur mit Tippen: schneiden, kneten, rühren, belegen, backen, würzen, wenden … Kein Zutaten-Holen, keine Eile,
// nichts brennt an. Fertige Gerichte kommen auf die Warmhalteplatte und werden zusammen runtergeschickt.
// Getränke an der Theke laufen genauso.

const WARM_PLAETZE = 6;
const MINI_ICON = {};   // keine Emojis mehr (User-Wunsch: weniger KI-Look)
const GETRAENK_FARBE = { wasser: '#BFE3FF', apfelschorle: '#F2C14E', cola: '#3B1D0E', limo: '#F3E25A', eistee: '#C9802F', orangensaft: '#FF9F1C', kaffee: '#4B2E1E', espresso: '#3A2214', cappuccino: '#B98A5E', latte: '#E9D3B5', kakao: '#7B4A2D', tee: '#C77B30', kinderpunsch: '#B33A3A' };
const SUPPEN_FARBE = { bolognese: '#B5452E', carbonara: '#F1D9A0', risotto: '#E8D8B0', minestrone: '#D9822B', strudel: '#F5E2A8', waffel: '#E8B860', pfannkuchen: '#F0C86A', eisbecher: '#F7EBD5', quiche: '#F3D37A', schokokuchen: '#5A3420', pannacotta: '#FFF6E8' };

// Welche Zutat ist im Schritt-Text gemeint? Ergibt das Bild für das Minispiel (ganze Wörter vergleichen)
function zutatAusText(text, teile, dish) {
  const t = text.toLowerCase(), woerter = t.split(/[^a-zäöüß]+/).filter(Boolean);
  const passt = stamm => woerter.some(w => w === stamm || (stamm.length >= 4 && w.startsWith(stamm)));
  if (/pizza|stück/.test(t) && dish) return { bild: speiseBild(dish), name: GERICHT[dish].name };
  for (const [id, name] of Object.entries(ZUTATEN)) { const n = name.toLowerCase(), stamm = n.length > 4 ? n.replace(/n$/, '') : n; if (passt(stamm)) return { bild: 'zutat/' + id, name }; }
  const extra = { knoblauch: 'zwiebeln', orangen: 'orange', teig: 'pizzaboden', schnitzel: 'kalb', creme: 'eicreme', brötchen: 'broetchen', kugeln: 'eis', honig: 'joghurt', bohnen: 'tasse', hack: 'bolognese', soße: 'tomatensosse', bratensoße: 'tomatensosse', eiermasse: 'ei', gnocchi: 'kartoffeln', ravioli: 'nudeln', pesto: 'basilikum', fleischplatte: 'schinken', schmoren: 'gemuese' };
  for (const [w, id] of Object.entries(extra)) if (passt(w)) return { bild: 'zutat/' + id, name: ZUTATEN[id] };
  const z = teile[0] || 'tomaten'; return { bild: 'zutat/' + z, name: ZUTATEN[z] || z };
}
// Aus einem Rezept-Schritt (g = wisch/tipp/kreis/balken/halten/moment) wird ein Minispiel
function miniArt(s, getraenk) {
  const t = s.text.toLowerCase();
  if (s.g === 'wisch') return /reib|sieb/.test(t) ? 'reiben' : /press/.test(t) ? 'pressen' : 'schneiden';
  if (s.g === 'kreis') return 'ruehren';
  if (s.g === 'moment') return 'wenden';
  if (s.g === 'balken') return getraenk ? 'einschenken' : 'wuerzen';
  if (s.g === 'halten') return /presse/.test(t) ? 'pressen' : /aufbrüh/.test(t) ? 'kaffee' : /erhitz/.test(t) ? 'ruehren' : 'schaeumen';
  if (s.g === 'tipp') {
    if (/eis dazu/.test(t)) return 'eis';
    if (/klopf/.test(t)) return 'klopfen';
    if (/schicht|auffächer|anricht|dekor|aufroll|getrennt|merken|sorte|zimt|panier/.test(t)) return 'stapeln';
    if (/röst/.test(t)) return 'ruehren';
    return 'kneten';
  }
  return 'kneten';
}
function stufenSchritte(d) {
  const vor = [], nach = [];
  const schwer = T.diffId === 'schwer' && T.alter !== 'mini';
  for (const x of (d.mittel || []).concat(schwer ? d.schwer || [] : [])) (x.nach ? nach : vor).push(x);
  return { vor, nach };
}
// Alle Minispiele für ein Gericht
function kochSchritte(d, bon) {
  let teile = d.teile.slice();
  for (const s of (bon && bon.sonder) || []) { if (s.zutat && s.id.startsWith('ohne')) teile = teile.filter(t => t !== s.zutat); if (s.id === 'extra_kaese' && !teile.includes('kaese')) teile.push('kaese'); }
  const { vor, nach } = stufenSchritte(d), out = [];
  const mach = s => { const z = zutatAusText(s.text, teile, d.id); return { art: miniArt(s), text: s.text, bild: z.bild, name: z.name }; };
  if (d.kuchen) out.push({ art: 'schneiden', text: 'Ein Stück ' + KUCHEN[d.kuchen] + ' abschneiden', bild: speiseBild(d.id), name: KUCHEN[d.kuchen], kuchen: true });
  vor.forEach(s => out.push(mach(s)));
  out.push({ art: 'belegen', text: d.kuchen ? 'Auf den Teller legen' : 'Alles auf den Teller', teile });
  if (d.station && d.zeit && d.station !== 'vitrine') out.push({ art: 'garen', text: { pizzaofen: 'Ab in den Pizzaofen', ofen: 'Ab in den Ofen', herd: 'Auf den Herd', pfanne: 'In die Pfanne', fritteuse: 'In die Fritteuse', waffeleisen: 'Ins Waffeleisen' }[d.station] || 'Garen', station: d.station, zeit: d.zeit });
  nach.forEach(s => out.push(mach(s)));
  for (const s of (bon && bon.sonder) || []) if (!s.zutat || s.allergie) out.push({ art: 'zettel', text: 'Sonderwunsch: ' + s.text, sonder: s.text });
  if (out.length < 3) out.splice(out.length - (out[out.length - 1].art === 'zettel' ? 1 : 0), 0, { art: 'wuerzen', text: 'Abschmecken' });
  out.push({ art: 'anrichten', text: 'Schön anrichten', dish: d.id });
  return out;
}
function getraenkSchritte(G) {
  const { vor, nach } = stufenSchritte(G), alle = vor.concat(nach).map(s => { const z = zutatAusText(s.text, G.teile); return { art: miniArt(s, true), text: s.text, bild: z.bild, name: z.name }; });
  const zuerst = alle.filter(s => ['pressen', 'ruehren', 'kneten', 'klopfen'].includes(s.art)), danach = alle.filter(s => !zuerst.includes(s));
  const fuellen = G.id === 'tee' ? { art: 'tee', text: 'Tee aufbrühen' } : G.zeit ? { art: 'kaffee', text: G.name + ' aus der Maschine' } : { art: 'einschenken', text: G.name + ' einschenken', flasche: G.teile.find(z => ['flasche', 'saft', 'sprudel', 'milch', 'punsch', 'kakao'].includes(z)) || 'flasche' };
  const out = zuerst.concat([fuellen], danach.filter(s => !(s.art === 'einschenken' && fuellen.art === 'einschenken')));
  if (out.length < 2 && fuellen.art === 'einschenken') out.push({ art: 'eis', text: 'Eiswürfel dazu' });
  return out.map(s => Object.assign(s, { farbe: GETRAENK_FARBE[G.id] || '#C77B30' }));
}

// ---------- Das Fenster ----------
const Kochen = {
  offen: false, auftrag: null,
  // auftrag: { titel, unter, bild, schritte, i, fertig(), abbruch() }
  oeffne(a) {
    this.auftrag = a; a.i = a.i || 0; this.offen = true; document.body.classList.add('kocht');
    const box = $('#kochen'); box.hidden = false; this.zeig(); Ton.spiel('tipp');
  },
  zu(abbruch) {
    const a = this.auftrag; this.offen = false; this.auftrag = null; document.body.classList.remove('kocht');
    clearTimeout(this.to); $('#kochen').hidden = true; $('#kochen').innerHTML = '';
    if (abbruch && a && a.abbruch) a.abbruch();
    if (T) HUD.zeichne(true);
  },
  zeig() {
    const a = this.auftrag, s = a.schritte[a.i], box = $('#kochen');
    box.innerHTML = `<div class="ko-karte">${koNonna()}
      <div class="ko-kopf">${IMG(a.bild, 'ko-gericht')}<div class="dehn"><b>${esc(a.titel)}</b><span class="klein">${esc(a.unter || '')}</span></div><button class="rund grau" id="koZu" aria-label="Später">✕</button></div>
      <div class="ko-leiste">${a.schritte.map((x, j) => `<i class="${j < a.i ? 'ok' : j === a.i ? 'jetzt' : ''}">${j < a.i ? '✓' : j + 1}</i>`).join('<b></b>')}</div>
      <div class="ko-titel">${esc(s.text)}</div>
      <div class="ko-buehne ko-${s.art}" id="koB"></div>
      <div class="ko-hilfe" id="koH"></div>
      <div class="ko-balken"><i id="koF"></i></div></div>`;
    $('#koZu').onclick = () => { Ton.spiel('tipp', 0.5); this.zu(true); };
    const buehne = $('#koB'), hilfe = t => { $('#koH').textContent = t; }, fort = v => { const f = $('#koF'); if (f) f.style.width = Math.round(Math.min(1, v) * 100) + '%'; };
    const weiter = () => {
      if (this.auftrag !== a) return; fort(1); Ton.spiel('pling', 0.55);
      this.to = setTimeout(() => { if (this.auftrag !== a) return; a.i++; if (a.i >= a.schritte.length) { a.fertig(); return; } this.zeig(); }, 420);
    };
    hilfe(''); fort(0); Vorlesen.sag(s.text); this.tipp();
    (MINISPIELE[s.art] || MINISPIELE.kneten)(buehne, s, { weiter, hilfe, fort, a });
  },
  // Kleine Feier im Fenster nach einem Gericht, mit Knöpfen für das nächste
  ergebnis(html, knoepfe) {
    const box = $('#kochen');
    box.innerHTML = `<div class="ko-karte ko-ende">${koNonna()}${html}<div class="reihe">${knoepfe.map((k, i) => `<button class="knopf ${k.farbe || 'gruen'}" data-k="${i}" ${k.id ? `id="${k.id}"` : ''}>${k.text}</button>`).join('')}</div></div>`;
    $$('[data-k]', box).forEach(b => b.onclick = () => { Ton.spiel('tipp'); knoepfe[+b.dataset.k].fn(); });
    this.tipp();
  },
  // Nonnas Tipp aus der Einführung steht im Fenster, damit nichts das Minispiel verdeckt
  tipp() {
    const e = $('#koNonna'); if (!e) return;
    const s = T && T.lernen && T.lernen.schritte[T.lernen.i];
    if (!s || !s.imFenster) { e.hidden = true; return; }
    e.hidden = false; $('span', e).textContent = s.text;
    if (s.zeige) { const z = s.zeige === '#warmSchicken' && $('#koSchicken') ? $('#koSchicken') : $(s.zeige); if (z) z.classList.add('tut-ring'); }
  },
};
function koNonna() { return `<div class="ko-nonna" id="koNonna" hidden>${IMG('fig/nonna')}<span></span></div>`; }

// ---------- Hilfen für die Minispiele ----------
const zurl = k => `url('${bildUrl(k)}')`;
function tippZaehler(el, n, beiTipp, fertig, p) {
  let i = 0;
  el.onpointerdown = e => {
    e.preventDefault(); if (i >= n) return; i++;
    beiTipp(i, e); p.fort(i / n); Ton.spiel('tipp', 0.35);
    if (i >= n) { el.onpointerdown = null; fertig ? fertig() : p.weiter(); }
  };
}
function stups(el, cls = 'stups', ms = 180) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
function krümel(buehne, x, y, farbe, n = 6, bild) {
  const r = buehne.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const k = el('i', 'ko-kruemel' + (bild ? ' bild' : ''), ''); if (bild) k.style.backgroundImage = zurl(bild); else k.style.background = farbe;
    k.style.left = (x - r.left + zuf(-18, 18)) + 'px'; k.style.top = (y - r.top + zuf(-8, 8)) + 'px';
    k.style.setProperty('--dx', zuf(-40, 40) + 'px'); k.style.setProperty('--dy', zuf(50, 110) + 'px');
    buehne.appendChild(k); setTimeout(() => k.remove(), 900);
  }
}
function funkeln(buehne, x, y) {
  const r = buehne.getBoundingClientRect();
  for (let i = 0; i < 8; i++) { const k = el('i', 'ko-funke', '•'); k.style.left = (x - r.left) + 'px'; k.style.top = (y - r.top) + 'px'; const w = i / 8 * Math.PI * 2; k.style.setProperty('--dx', Math.cos(w) * 46 + 'px'); k.style.setProperty('--dy', Math.sin(w) * 46 + 'px'); buehne.appendChild(k); setTimeout(() => k.remove(), 700); }
}
const MITTE = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

// ---------- Die Minispiele ----------
const MINISPIELE = {
  schneiden(b, s, p) {
    const n = 4, W = 190;
    b.innerHTML = `<div class="ko-brett"></div><div class="ko-schnitt" style="width:${W}px">${[...Array(n + 1)].map((_, i) => `<i style="left:${i * W / (n + 1)}px;width:${W / (n + 1) + 0.5}px;background-image:${zurl(s.bild)};background-size:${W}px ${W}px;background-position:-${i * W / (n + 1)}px 0"></i>`).join('')}${[...Array(n)].map((_, i) => `<u style="left:${(i + 1) * W / (n + 1)}px"></u>`).join('')}</div><div class="ko-messer"></div>`;
    const linien = $$('u', b), stk = $$('.ko-schnitt i', b), messer = $('.ko-messer', b), feld = $('.ko-schnitt', b);
    linien[0].classList.add('jetzt'); p.hilfe('Tippe ' + n + '× auf die Linien');
    tippZaehler(b, n, i => {
      const L = linien[i - 1], r = L.getBoundingClientRect(), br = b.getBoundingClientRect();
      messer.style.left = (r.left - br.left - 14) + 'px'; stups(messer, 'hack', 260);
      L.classList.remove('jetzt'); L.classList.add('weg'); if (linien[i]) linien[i].classList.add('jetzt');
      stk.forEach((x, j) => { if (j >= i) x.style.transform = `translateX(${(j >= i ? 1 : 0) * 0}px)`; });
      stk.forEach((x, j) => { x.style.transform = `translateX(${(j - n / 2) * 7 * (i / n)}px) rotate(${(j - n / 2) * 2 * (i / n)}deg)`; });
      Ton.spiel('schneiden', 0.6); stups(feld);
    }, null, p);
  },
  reiben(b, s, p) {
    const n = 5;
    b.innerHTML = `<div class="ko-reibe"><div class="ko-zutat" style="background-image:${zurl(s.bild)}"></div></div><div class="ko-haufen"></div>`;
    const z = $('.ko-zutat', b), h = $('.ko-haufen', b); p.hilfe('Tippe ' + n + '× auf ' + (s.name || 'die Zutat'));
    tippZaehler(b, n, (i, e) => { stups(z, 'rubbel', 220); z.style.transform = `scale(${1 - i * 0.08})`; const [x, y] = MITTE(z); krümel(b, x, y + 40, s.bild === 'zutat/kakao' ? '#6B3E22' : '#F4DE8A', 7); h.style.transform = `scale(${0.3 + i * 0.16})`; Ton.spiel('schneiden', 0.3); }, null, p);
  },
  pressen(b, s, p) {
    const n = 4;
    b.innerHTML = `<div class="ko-presse"><div class="ko-zutat" style="background-image:${zurl(s.bild)}"></div></div><div class="ko-glas klein"><i style="background:${s.farbe || '#FF9F1C'}"></i></div>`;
    const z = $('.ko-zutat', b), fl = $('.ko-glas i', b); p.hilfe('Tippe ' + n + '× zum Pressen');
    tippZaehler(b, n, i => { stups(z, 'quetsch', 260); const [x, y] = MITTE(z); krümel(b, x, y + 30, s.farbe || '#FF9F1C', 5); fl.style.height = (i / n * 80) + '%'; }, null, p);
  },
  kneten(b, s, p, hammer) {
    const n = 6;
    b.innerHTML = `<div class="ko-brett"></div><div class="ko-teig" style="background-image:${zurl(s.bild)}"></div><div class="ko-hand">${hammer ? '' : ''}</div>`;
    const t = $('.ko-teig', b), hand = $('.ko-hand', b); p.hilfe('Tippe ' + n + '× auf ' + (hammer ? 'das Fleisch' : 'den Teig'));
    t.style.transform = 'scale(.62, .95)';
    tippZaehler(b, n, i => { stups(hand, 'haut', 220); const sx = 0.62 + i / n * 0.5, sy = 0.95 - i / n * 0.25; t.style.transform = `scale(${sx * 1.08}, ${sy * 0.85})`; setTimeout(() => { t.style.transform = `scale(${sx}, ${sy})`; }, 110); Ton.spiel('tipp', 0.5); }, null, p);
  },
  klopfen(b, s, p) { MINISPIELE.kneten(b, s, p, true); },
  ruehren(b, s, p) {
    const n = 6;
    b.innerHTML = `<div class="ko-topf"><div class="ko-inhalt" style="background:${SUPPEN_FARBE[p.a.dish] || '#E2B36A'}"></div><div class="ko-strudel"></div><div class="ko-loeffel"><span></span></div></div>`;
    const l = $('.ko-loeffel', b), st = $('.ko-strudel', b); p.hilfe('Tippe ' + n + '× zum Rühren');
    let w = 0; tippZaehler(b, n, i => { w += 60; l.style.transform = `rotate(${w}deg)`; st.style.transform = `rotate(${-w * 1.5}deg)`; st.style.opacity = 0.3 + i / n * 0.6; }, null, p);
  },
  stapeln(b, s, p) {
    const n = 4, farben = ['#F3D37A', '#C0392B', '#FFF4DC', '#8E5B3A'];
    b.innerHTML = `<div class="ko-teller"></div><div class="ko-stapel"></div>`;
    const st = $('.ko-stapel', b); p.hilfe('Tippe ' + n + '×, Schicht für Schicht');
    tippZaehler(b, n, i => { const x = el('i', '', ''); x.style.background = farben[(i - 1) % farben.length]; st.appendChild(x); stups(st); }, null, p);
  },
  belegen(b, s, p) {
    const teile = s.teile, reihe = mischen(teile.slice());
    b.innerHTML = `<div class="ko-teller gross"><div class="ko-belag"></div></div><div class="ko-auswahl">${reihe.map((z, i) => `<button class="ko-z" data-i="${i}" data-z="${z}">${IMG('zutat/' + z)}<span>${ZUTATEN[z] || z}</span></button>`).join('')}</div>`;
    let gelegt = 0; const belag = $('.ko-belag', b);
    const markier = () => { $$('.ko-z', b).forEach(x => x.classList.toggle('leuchten', !x.disabled && x.dataset.z === teile[gelegt])); p.hilfe(gelegt < teile.length ? 'Tippe: ' + (ZUTATEN[teile[gelegt]] || teile[gelegt]) : ''); };
    markier();
    $$('.ko-z', b).forEach(btn => btn.onclick = () => {
      if (btn.dataset.z !== teile[gelegt]) { stups(btn, 'nein', 300); p.hilfe('Erst: ' + (ZUTATEN[teile[gelegt]] || teile[gelegt])); Ton.spiel('tipp', 0.2); return; }
      btn.disabled = true; gelegt++;
      const im = el('i', '', ''); im.style.backgroundImage = zurl('zutat/' + btn.dataset.z);
      const w = (gelegt - 1) / Math.max(1, teile.length - 1) * Math.PI * 2; im.style.setProperty('--x', (gelegt === 1 ? 0 : Math.cos(w) * 26) + 'px'); im.style.setProperty('--y', (gelegt === 1 ? 0 : Math.sin(w) * 16) + 'px');
      belag.appendChild(im); Ton.spiel('tipp', 0.6); p.fort(gelegt / teile.length); markier();
      if (gelegt >= teile.length) p.weiter();
    });
  },
  garen(b, s, p) {
    const dauer = klemm(1.6 + s.zeit * 0.07, 2, 3.4) * (T.mgr && (T.mgr.upgrades.grosser_herd || T.mgr.upgrades.pizzaofen2) ? 0.8 : 1);
    b.innerHTML = `<div class="ko-geraet">${IMG('stat/' + s.station)}<div class="ko-ring"><i></i></div><div class="ko-dampf"><i></i><i></i><i></i></div></div><div class="ko-essen">${IMG(speiseBild(p.a.dish))}</div>`;
    const g = $('.ko-geraet', b), ring = $('.ko-ring', b), essen = $('.ko-essen', b);
    let phase = 0; p.hilfe('Tippe auf ' + ((STATION_INFO[s.station] || {}).name || 'das Gerät')); g.classList.add('leuchten');
    b.onpointerdown = e => {
      e.preventDefault();
      if (phase === 0) {
        phase = 1; g.classList.remove('leuchten'); essen.classList.add('rein'); b.classList.add('an'); Ton.spiel(s.station === 'pfanne' ? 'brutzeln' : 'tipp', 0.6); p.hilfe('Es gart … gleich fertig');
        const t0 = performance.now();
        const lauf = () => { if (!Kochen.offen || !b.isConnected) return; const v = (performance.now() - t0) / 1000 / dauer; ring.style.setProperty('--p', Math.min(1, v)); p.fort(Math.min(1, v) * 0.9); if (v < 1) requestAnimationFrame(lauf); else { phase = 2; b.classList.remove('an'); g.classList.add('leuchten', 'pling'); Ton.spiel('pling'); p.hilfe('Fertig! Tippe zum Herausnehmen'); } };
        requestAnimationFrame(lauf);
      } else if (phase === 2) { phase = 3; essen.classList.remove('rein'); essen.classList.add('raus'); b.onpointerdown = null; p.weiter(); }
    };
  },
  wuerzen(b, s, p) {
    const n = 3, oel = /öl|dressing/i.test(s.text), honig = /honig/i.test(s.text);
    b.innerHTML = `<div class="ko-teller"><div class="ko-belag einzeln" style="background-image:${zurl(speiseBild(p.a.dish))}"></div></div><div class="ko-streuer">${oel ? IMG('zutat/oel') : honig ? '' : ''}</div><div class="ko-lecker"><i></i><span>lecker!</span></div>`;
    const st = $('.ko-streuer', b), m = $('.ko-lecker i', b); p.hilfe('Tippe ' + n + '× zum Würzen');
    tippZaehler(b, n, i => { stups(st, 'kipp', 320); const [x, y] = MITTE(st); krümel(b, x - 10, y + 30, oel ? '#C8B43A' : honig ? '#E0A526' : '#FFFFFF', 6); m.style.width = (i / n * 100) + '%'; }, null, p);
  },
  wenden(b, s, p) {
    const n = 2;
    b.innerHTML = `<div class="ko-pfanne">${IMG('stat/pfanne')}<div class="ko-flip" style="background-image:${zurl(speiseBild(p.a.dish))}"></div></div>`;
    const f = $('.ko-flip', b); p.hilfe('Tippe ' + n + '× zum Wenden');
    tippZaehler(b, n, () => { stups(f, 'flip', 650); Ton.spiel('brutzeln', 0.4); }, () => setTimeout(p.weiter, 450), p);
  },
  schaeumen(b, s, p) {
    const n = 5, sahne = /sahne/i.test(s.text);
    b.innerHTML = `<div class="ko-tasse ${sahne ? 'schale' : ''}"><div class="ko-schaum"></div></div><div class="ko-besen"></div>`;
    const sch = $('.ko-schaum', b), bes = $('.ko-besen', b); p.hilfe('Tippe ' + n + '× zum Aufschäumen');
    tippZaehler(b, n, i => { stups(bes, 'wirbel', 260); sch.style.transform = `scale(${0.2 + i / n * 0.9})`; }, null, p);
  },
  kaffee(b, s, p) {
    b.innerHTML = `<div class="ko-maschine"><div class="ko-auslauf"></div><button class="ko-start">▶</button><div class="ko-strahl"></div><div class="ko-glas tasse"><i style="background:${s.farbe || '#4B2E1E'}"></i></div></div>`;
    const knopf = $('.ko-start', b), strahl = $('.ko-strahl', b), fl = $('.ko-glas i', b); p.hilfe('Tippe auf den grünen Knopf'); knopf.classList.add('leuchten');
    knopf.onclick = () => {
      knopf.onclick = null; knopf.classList.remove('leuchten'); strahl.style.background = s.farbe || '#4B2E1E'; strahl.classList.add('an'); Ton.spiel('brutzeln', 0.3); p.hilfe('Die Maschine läuft …');
      const t0 = performance.now(), dauer = T.mgr && T.mgr.upgrades.kaffeemaschine ? 1.2 : 2;
      const lauf = () => { if (!b.isConnected) return; const v = (performance.now() - t0) / 1000 / dauer; fl.style.height = Math.min(85, v * 85) + '%'; p.fort(Math.min(1, v)); if (v < 1) requestAnimationFrame(lauf); else { strahl.classList.remove('an'); p.weiter(); } };
      requestAnimationFrame(lauf);
    };
  },
  tee(b, s, p) {
    const n = 3;
    b.innerHTML = `<div class="ko-glas tasse"><i style="background:${s.farbe};height:80%;opacity:.15"></i></div><div class="ko-beutel" style="background-image:${zurl('zutat/teebeutel')}"></div>`;
    const fl = $('.ko-glas i', b), bt = $('.ko-beutel', b); p.hilfe('Tippe ' + n + '× zum Eintauchen');
    tippZaehler(b, n, i => { stups(bt, 'tauch', 420); fl.style.opacity = 0.15 + i / n * 0.85; }, null, p);
  },
  einschenken(b, s, p) {
    const n = 3;
    b.innerHTML = `<div class="ko-flasche" style="background-image:${zurl('zutat/' + (s.flasche || 'flasche'))}"></div><div class="ko-strahl"></div><div class="ko-glas"><i style="background:${s.farbe}"></i></div>`;
    const fl = $('.ko-flasche', b), strahl = $('.ko-strahl', b), g = $('.ko-glas i', b); p.hilfe('Tippe ' + n + '× zum Einschenken');
    strahl.style.background = s.farbe;
    tippZaehler(b, n, i => { stups(fl, 'giessen', 520); stups(strahl, 'an', 520); g.style.height = (i / n * 82) + '%'; Ton.spiel('pling', 0.15); }, null, p);
  },
  eis(b, s, p) {
    const n = 3;
    b.innerHTML = `<div class="ko-glas"><i style="background:${s.farbe || '#BFE3FF'};height:70%"></i><div class="ko-wuerfel"></div></div><div class="ko-eisbox">${IMG('zutat/eiswuerfel')}</div><b class="eis-zahl" aria-label="${n} Eiswürfel">${n}×</b>`;
    const w = $('.ko-wuerfel', b), box = $('.ko-eisbox', b); p.hilfe('Tippe ' + n + '× für Eiswürfel');
    tippZaehler(b, n, i => { stups(box); const x = el('i', '', ''); x.style.backgroundImage = zurl('zutat/eiswuerfel'); x.style.left = (15 + i * 18) + '%'; w.appendChild(x); Ton.spiel('tipp', 0.6); }, null, p);
  },
  zettel(b, s, p) {
    b.innerHTML = `<div class="ko-zettel"><b>Sonderwunsch</b><span>${esc(s.sonder)}</span><i class="ko-stempel">✓</i></div>`;
    const z = $('.ko-zettel', b); z.classList.add('leuchten'); p.hilfe('Lies den Wunsch und tippe auf den Zettel');
    b.onpointerdown = e => { e.preventDefault(); b.onpointerdown = null; z.classList.remove('leuchten'); z.classList.add('gestempelt'); Ton.spiel('pling', 0.5); setTimeout(p.weiter, 350); };
  },
  anrichten(b, s, p) {
    const n = 3;
    b.innerHTML = `<div class="ko-teller gross ${s.getraenk ? 'unter' : ''}"><div class="ko-belag einzeln gross" style="background-image:${zurl(speiseBild(s.dish))}"></div></div>${[[-80, -50], [86, -30], [-20, 70]].map(([x, y], i) => `<button class="ko-stern" data-i="${i}" style="--x:${x}px;--y:${y}px">•</button>`).join('')}`;
    p.hilfe('Tippe auf die ' + n + ' Funkel-Sterne');
    let i = 0; $$('.ko-stern', b).forEach(st => st.onclick = e => { if (st.disabled) return; st.disabled = true; const [x, y] = MITTE(st); funkeln(b, x, y); st.classList.add('weg'); i++; p.fort(i / n); Ton.spiel('pling', 0.4); if (i >= n) { stups($('.ko-teller', b), 'freu', 500); p.weiter(); } });
  },
};

// ---------- Gerichte aus dem Bon kochen ----------
function naechsterPosten(k) {
  for (const b of T.bons) if (b.kueche === k.id && !b.storniert) for (const p of b.posten) if (p.spieler && p.status === 'offen') return [b, p];
  return null;
}
function gerichtKochen(bon, posten, k) {
  k = k || KU.kuechen[bon.kueche]; if (!k) return;
  if (posten.status !== 'offen') { meldung(posten.status === 'warm' ? 'Das steht schon auf der Warmhalteplatte.' : 'Das ist schon fertig.', 'stern'); return; }
  if (k.warm.length >= warmPlaetze()) { meldung('Die Warmhalteplatte ist voll. Erst runterschicken!', 'ausruf'); HUD.zeichne(true); return; }
  const d = GERICHT[posten.dish];
  if (d.kuchen && kuchenStuecke(d.kuchen) <= 0) { meldung(KUCHEN[d.kuchen] + ' ist aus!', 'ausruf'); return; }
  const spuelen = T.diff.spuelen !== 'kollege' && T.alter !== 'mini' && T.frei.spuelen;
  if (spuelen && k.sauber <= 0) { meldung('Keine sauberen Teller mehr! Tippe auf die Spüle.', 'ausruf'); return; }
  posten.status = 'arbeit';
  const t = WELT.tischById[bon.tisch];
  Kochen.oeffne({ titel: d.name + (d.proPerson ? ' ×' + posten.personen : ''), unter: 'für ' + (t ? t.name || 'Tisch ' + bon.tisch : 'Tisch ' + (bon.tisch || '')), bild: speiseBild(d.id), dish: d.id, schritte: kochSchritte(d, bon),
    abbruch: () => { if (posten.status === 'arbeit') posten.status = 'offen'; },
    fertig: () => {
      if (d.kuchen && T.K.vitrine && T.K.vitrine[d.kuchen]) { T.K.vitrine[d.kuchen].stk--; if (kuchenStuecke(d.kuchen) === 4) meldung('Nur noch 4 Stücke ' + KUCHEN[d.kuchen] + '.', 'ausruf'); }
      if (spuelen) k.sauber--;
      posten.status = 'warm'; k.warm.push({ bon, posten, dish: d.id, seit: T.echt }); T.stats.minispiele = (T.stats.minispiele || 0) + 1;
      Ton.spiel('erfolg');
      const weiter = naechsterPosten(k), voll = k.warm.length >= warmPlaetze();
      const knoepfe = [];
      if (weiter && !voll) knoepfe.push({ text: IMG(speiseBild(weiter[1].dish), 'inl') + ' Nächstes: ' + esc(GERICHT[weiter[1].dish].name), fn: () => { Kochen.zu(); gerichtKochen(weiter[0], weiter[1], k); } });
      knoepfe.push({ id: 'koSchicken', text: IMG('stat/aufzug', 'inl') + ' ' + schickText(k), farbe: weiter && !voll ? 'gold' : 'gruen', fn: () => { Kochen.zu(); warmSchicken(k); } });
      knoepfe.push({ text: 'Schließen', farbe: 'grau', fn: () => Kochen.zu() });
      Kochen.ergebnis(`<div class="ko-fertig">${IMG(speiseBild(d.id))}<b>${esc(d.name)} ist fertig!</b><span>Es steht auf der Warmhalteplatte (${k.warm.length}/${warmPlaetze()}). Du kannst noch mehr kochen und dann alles zusammen runterschicken.</span></div>`, knoepfe);
    } });
}
function warmPlaetze() { return WARM_PLAETZE + (T.mgr && T.mgr.upgrades.aufzug ? 2 : 0); }
function schickText(k) { return (k.id === 'og' ? 'Runterschicken' : 'Zur Durchreiche') + ' (' + k.warm.length + ')'; }
function warmSchicken(k, still) {
  if (!k.warm.length) return;
  const n = k.warm.length;
  for (const w of k.warm) { w.posten.status = 'fertig'; tellerZurAusgabe(w.bon, w.posten, {}); T.stats.kochFertig++; }
  k.warm = []; Ton.spiel('glocke');
  meldung(n === 1 ? 'Das Gericht ' + (k.id === 'og' ? 'fährt mit dem Speiseaufzug runter.' : 'steht in der Durchreiche.') : n + ' Gerichte ' + (k.id === 'og' ? 'fahren mit dem Speiseaufzug runter.' : 'stehen in der Durchreiche.'), 'glocke_ui');
  HUD.zeichne(true);
}

// ---------- Getränke an der Theke ----------
function getraenkMachen(d) {
  const G = GERICHT[d.dish];
  if (T.spieler.tablett.length >= tablettPlatz() + getraenkePlatz()) { meldung('Dein Tablett ist voll. Erst servieren.', 'kellner_tablett'); return; }
  d.status = 'arbeit';
  const t = WELT.tischById[d.gruppe.tisch];
  Kochen.oeffne({ titel: G.name, unter: 'für ' + (t ? t.name || 'Tisch ' + d.gruppe.tisch : 'deine Gäste'), bild: speiseBild(G.id), dish: G.id, schritte: getraenkSchritte(G),
    abbruch: () => { if (d.status === 'arbeit') d.status = 'offen'; },
    fertig: () => {
      d.status = 'fertig'; T.stats.getraenkeSelbst = (T.stats.getraenkeSelbst || 0) + 1; T.spieler.tablett.push({ id: d.id, art: 'getraenk', dish: d.dish, gruppe: d.gruppe, tisch: d.gruppe.tisch, seit: T.echt }); T.getraenke = T.getraenke.filter(x => x !== d);
      Ton.spiel('erfolg');
      // Kein Extra-Fenster mehr: nächstes Getränk gleich weiter, sonst zu
      const naechstes = T.getraenke.find(x => x.selbst && x.status === 'offen' && x.theke === d.theke), platz = T.spieler.tablett.length < tablettPlatz() + getraenkePlatz();
      Kochen.zu(); if (naechstes && platz) setTimeout(() => getraenkMachen(naechstes), 250); else meldung(G.name + ' ist auf dem Tablett.', 'kellner_tablett');
    } });
}
