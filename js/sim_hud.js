'use strict';
// HUD (Konzept Abschnitt 13): oben links Aufgaben, oben Mitte Uhr, oben rechts Münzen/Sterne/Hilfe/Pause,
// rechts Bon-Leiste (Koch), unten rechts Tablett/Hand, Handy, Tablet, Wechselknopf.
const HUD = {
  an: false, letzt: 0,
  start() { this.an = true; $('#hud').hidden = false; this.zeichne(true); },
  stopp() { this.an = false; if ($('#besondersHud')) $('#besondersHud').hidden = true; $('#hud').hidden = true; $('#bons').hidden = true; $('#warm').hidden = true; if (Kochen.offen) Kochen.zu(); Handy.zu(); Tablet.zu(); $('#geste').hidden = true; Dialoge.zu(); $('#nonna').hidden = true; },
  ansichtGewechselt() {},
  zeichne(sofort) {
    if (!this.an || !T) return;
    const jetzt = performance.now(); if (!sofort && jetzt - this.letzt < 200) return; this.letzt = jetzt;
    // Uhr mit Tageszeit-Symbol
    const h = T.uhr / 60, sym = h < 20 ? 'tz-tag' : 'tz-nacht';
    document.body.classList.toggle('handyAuf', !$('#handy').hidden); document.body.classList.toggle('tabletAuf', !$('#tablet').hidden);
    $('#uhr').textContent = uhrText(Math.min(T.uhr, TAG.bis * 60 + 30)); $('#tageszeit').className = sym; $('#zeitraffer').hidden = T.zeitraffer === 1;
    $('#wochentag').textContent = 'Tag ' + (T.K.wochentag + 1) + ' von ' + MONAT_TAGE;
    if (T.schicht) {   // Countdown statt Uhrzeit (Schicht, 28.11.2026)
      const r = Math.ceil(schichtRest()); $('#uhr').textContent = Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0'); $('#wochentag').textContent = 'Schicht';
      $('.uhrbox').classList.toggle('endspurt', r <= SCHICHT.endspurt);
    }
    const st = T.stats.sterne, schnitt = st.length ? st.reduce((a, b) => a + b, 0) / st.length : 0;
    // B-016: Symbol einmal anlegen, nur die Zahl bei Änderung neu schreiben
    hudZahl('#hudMuenzen', 'ui/muenze', (T.schicht ? geld(T.stats.umsatz + T.stats.trinkgeld) : T.rolle === 'manager' ? geld(T.K.konto + T.stats.umsatz - T.stats.ware) : geld(T.K.muenzen + Math.round(T.stats.trinkgeldMeins * (T.rolle === 'koch' ? 0.3 : T.alter === 'mini' ? 1 : 0.7)))));
    hudZahl('#hudSterne', 'ui/stern', (st.length ? schnitt.toFixed(1).replace('.', ',') : '–'));
    const kueche = spielerKueche(), koche = kueche && kocheIch();
    // Aufgaben: 3 Chips, darunter „+N weitere“ zum Aufklappen. Chips bleiben an ihrem Platz, neue kommen ans Ende,
    // „zu … bringen“ (Essen auf dem Tablett) steht immer vorn. Neu gezeichnet wird nur, wenn sich etwas ändert.
    if (!koche) {
      const alle = T.rolle === 'koch' ? [] : aufgabenFuer(T.rolle === 'manager' ? T.alleReviere : T.reviere, true).filter(o => !(o.typ === 'nachfragen' && o.icon === 'smiley_gelb'));   // „… ist unzufrieden“: steht schon im Smiley am Tisch
      const karte = new Map();
      for (const o of alle) { const basis = o.typ + ':' + (o.g ? o.g.id : o.t ? o.t.id : o.f ? o.f.id : o.ausgabe || o.theke || '') + (o.typ === 'nachfragen' ? ':' + o.icon : ''); let s = basis, n = 1; while (karte.has(s)) s = basis + '#' + (++n); karte.set(s, o); }
      let reihe = (this.aufgReihe || []).filter(s => karte.has(s));
      const ruhig = performance.now() - (this.letzterTipp || -1e9) < 600;   // B-024: neue Chips erst 600 ms nach dem letzten Tippen
      for (const s of karte.keys()) if (!reihe.includes(s) && !ruhig) { if (karte.get(s).typ === 'servieren') { let i = 0; while (i < reihe.length && karte.get(reihe[i]).typ === 'servieren') i++; reihe.splice(i, 0, s); } else reihe.push(s); }
      { const i = reihe.findIndex(s => karte.get(s).typ === 'abholen'); if (i > 1) reihe.splice(1, 0, reihe.splice(i, 1)[0]); }   // B-024: „… fertig an der Durchreiche“ immer unter den ersten zwei
      this.aufgReihe = reihe; this.aufgKarte = karte;
      const leer = T.rolle === 'koch' ? (meineBons(KU.kuechen[T.kueche]).length ? 'Neue Bons! Geh in die Küche.' : 'Warte auf Bestellungen.') : T.zeitraffer > 1 ? 'Dein Bereich hat gerade zu.' : T.schicht && !(T.schichtGruppen || []).length ? 'Gleich kommen die ersten Gäste …'
        : T.gruppen.some(g => ['kommt', 'zumTisch', 'liest'].includes(g.zustand)) ? 'Die Gäste lesen die Karte …' : T.gruppen.some(g => g.zustand === 'isst') ? 'Die Gäste essen gerade.' : 'Gerade nichts zu tun.';   // B-030
      const chip = s => { const o = karte.get(s); return `<button data-a="${esc(s)}">${IMG(o.bild || 'ui/' + o.icon)}<span>${esc(o.text)}</span></button>`; };
      const vorn = innerHeight <= 520 && innerWidth > innerHeight ? 2 : 3;   // B-032: im Querformat nur 2 Chips sichtbar
      if (reihe.length <= vorn) this.aufgAuf = false;
      const sig = reihe.map(s => s + '|' + karte.get(s).text).join('/') + '|' + leer + '|' + !!this.aufgAuf + vorn;
      if (sig !== this.aufgSig || !$('#aufgaben').childElementCount) {
        this.aufgSig = sig;
        $('#aufgaben').innerHTML = reihe.length ? reihe.slice(0, vorn).map(chip).join('') + (reihe.length > vorn ? `<button class="aufg-mehr" data-mehr="1" aria-expanded="${!!this.aufgAuf}">${this.aufgAuf ? 'weniger' : '+' + (reihe.length - vorn) + ' weitere'}</button>` + (this.aufgAuf ? `<div class="aufg-liste">${reihe.slice(vorn).map(chip).join('')}</div>` : '') : '') : `<div class="leer">${leer}</div>`;
        $$('#aufgaben [data-a]').forEach(b => b.onclick = () => { if (T.lernen && !T.lernen.kurz) { Tutorial.stupsen(); return; } const o = this.aufgKarte.get(b.dataset.a); if (!o) return; const z = aufgabeAlsZiel(o); this.letzterTipp = performance.now(); this.aufgAuf = false;   // B-024: nach dem Tippen klappt die Liste zu
          if (o.typ === 'platz') gruppeAntippen(o.g); else if (z && o.typ === 'bestellen' && !T.nurKueche) { const S = T.spieler; S.ziele = []; starteZiel(S, z); } else if (z) spielerZiel(z); Ton.spiel('tipp'); });   // B-022: „Px bestellen“ läuft immer sofort zum Tisch
        const mb = $('#aufgaben [data-mehr]'); if (mb) mb.onclick = () => { this.aufgAuf = !this.aufgAuf; this.letzterTipp = performance.now(); Ton.spiel('tipp', 0.5); this.zeichne(true); };
      }
      if (reihe.length) nonnaTipp('chipTipp', 'Tipp hier, dann läufst du zum Tisch.');   // B-022: Nonnas Tipps in der ersten Schicht
      if (reihe.some(s => karte.get(s).typ === 'abholen')) nonnaTipp('glockeTipp', 'Hol das Essen an der Glocke.');
    } else { this.aufgSig = null; $('#aufgaben').innerHTML = (kueche.schmutzig && T.frei.spuelen && T.diff.spuelen !== 'kollege' && T.alter !== 'mini') ? `<div class="leer">${IMG('stat/spuele', 'inl')} ${kueche.schmutzig} schmutzige Teller · ${kueche.sauber} sauber</div>` : ''; }
    const w = [...T.warnungen].map(x => x.startsWith('kellner_') ? 'Im ' + WELT.reviere[x.slice(8)].name + ' wartet Arbeit auf dich!' : 'In der ' + KUECHEN[x.slice(5)].name + ' wartet ein Bon!');
    $('#warnung').hidden = !w.length; $('#warnung').textContent = w[0] || '';
    { const bt = besondersText(innerWidth < 560); let e = $('#besondersHud'); if (!e) { e = el('div', '', ''); e.id = 'besondersHud'; document.body.appendChild(e); } e.hidden = !bt || !this.an; if (e.dataset.t !== bt) { e.dataset.t = bt; e.innerHTML = bt ? IMG('ui/stern', 'inl') + ' ' + esc(bt) : ''; } }
    document.body.classList.toggle('besAktiv', !$('#besondersHud').hidden); { const ab = $('#aufgaben').getBoundingClientRect(); document.documentElement.style.setProperty('--chipsUnten', Math.round(ab.bottom) + 'px'); }   // B-006: Chips unter den Stern-Hinweis, Meldungen unter die Chips (nur schmale Handys, spiel.css)
    // Tablett oder Hände
    const S = T.spieler;
    const teile = S.tablett.map(x => `<div class="tb-teil">${IMG(speiseBild(x.dish))}</div>`);
    { const h = `<div class="tb-titel">${IMG(koche ? 'ui/kochmuetze' : 'obj/tablett', 'inl')}</div>` + (teile.join('') || '<span class="klein">leer</span>'); const e = $('#tablett'); if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } }   // B-016: nur bei Änderung neu zeichnen
    $('#hudHandy').hidden = T.rolle === 'koch' || !!T.nurKueche;
    const anfr = T.reservierungen.some(r => r.status === 'anfrage' && r.angerufen);
    $('#hudHandy').classList.toggle('ping', anfr || T.gruppen.some(g => g.wartelist && g.zustand === 'wartet' && WELT.tische.some(t => t.revier === g.revier && tischPasst(t, g.n))));
    // Küche: Bons und Warmhalteplatte nur, wenn man drin steht
    $('#bons').hidden = !koche; $('#warm').hidden = !koche; $('#tablett').hidden = !!koche;
    if (koche) { this.bons(kueche); this.warm(kueche); }
    if (Handy.offen && (Handy.app === 'tischplan' || Handy.app === 'home' || Handy.app === 'warteliste') && jetzt - (this.hLetzt || 0) > 1000) { this.hLetzt = jetzt; Handy.zeig(true); }   // true: nur neu bauen, wenn sich etwas geändert hat
  },
  bons(k) {
    const l = sichtbareBons(), warte = meineBons().length - l.length;
    const html = l.map(b => { const t = WELT.tischById[b.tisch]; return `<div class="bon"><div class="bon-kopf"><b>Bon</b><span>${esc(t ? t.name || b.tisch : b.tisch || '')}</span></div>${b.posten.filter(p => p.spieler || p.status === 'offen' || p.herd).map(p => `<button class="bon-posten ${p.status}" data-bon="${b.id}" data-p="${p.id}">${IMG(speiseBild(p.dish))}<span>${GERICHT[p.dish].name}${GERICHT[p.dish].proPerson ? ' ×' + p.personen : ''}</span>${p.status === 'fertig' ? '<i>✓</i>' : p.herd ? '<i class="warm">' + IMG('ui/kochmuetze', 'inl') + '</i>' : p.ki ? '<i class="warm">Koch</i>' : '<i class="los">▶</i>'}</button>`).join('')}${b.sonder.map(s => `<span class="chip sonder">${s.allergie ? IMG('ui/ausruf', 'inl') : ''}${esc(s.text)}</span>`).join('')}</div>`; }).join('');
    const sig = html + warte;
    if (sig === this.bonSig && $('#bons').childElementCount) return; this.bonSig = sig;
    $('#bons').innerHTML = `<div class="bons-titel">${IMG('ui/block', 'inl')} Bons</div>` + (html || '<div class="leer">Noch keine Bons.</div>') + (warte > 0 ? `<div class="leer">+${warte} ${warte === 1 ? 'wartet' : 'warten'}</div>` : '') + (k.id === 'cafe' && T.frei.backen && T.diffId !== 'leicht' && T.alter !== 'mini' ? `<button class="knopf klein" id="hudBacken">${IMG('essen/torte_schwarzwald', 'inl')} Kuchen backen</button>` : '');
    $$('#bons [data-p]').forEach(b => b.onclick = () => { const bon = T.bons.find(x => x.id === b.dataset.bon), p = bon && bon.posten.find(x => x.id === b.dataset.p); if (p) bonPostenTippen(bon, p, k); });
    const bk = $('#hudBacken'); if (bk) bk.onclick = () => Dialoge.kuchenBacken();
  },
  // Hände: was man gerade trägt und wohin es als Nächstes muss (früher Warmhalteplatte)
  warm(k) {
    const H = haende(), sig = k.id + ':' + H.map(it => it.dish + it.i).join(',') + ':' + k.sauber;
    if (sig === this.warmSig && $('#warm').childElementCount) return; this.warmSig = sig;
    $('#warm').innerHTML = `<div class="wa-titel">In der Hand <span>${H.length}/${haendePlatz()}</span></div><div class="ha-liste">${H.map(it => { const n = naechsterSchritt(it); return `<div class="ha-teil">${IMG(speiseBild(it.dish))}<span>➜ ${esc(stationName(k, n.station))}</span></div>`; }).join('') || '<span class="klein">nichts</span>'}</div>`;
  },
  // Essensbild angetippt: groß zeigen, mit Namen (User-Wunsch: man erkennt die kleinen Bilder sonst nicht)
  speise(id) {
    const d = GERICHT[id]; if (!d) return; $$('.toast.speise').forEach(x => x.remove());
    const t = el('div', 'toast speise', IMG(speiseBild(id)) + '<span>' + esc(d.name) + '</span>');
    const box = $('#toasts'); box.appendChild(t); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), 2600); Ton.spiel('tipp', 0.4);
  },
  toast(text, icon, klick) {
    const t = el('div', 'toast', (icon ? IMG('ui/' + icon) : '') + '<span>' + esc(text) + '</span>');
    if (klick) { t.classList.add('klick'); t.onclick = klick; }
    const box = $('#toasts'); box.appendChild(t); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.classList.add('weg'), 3200); setTimeout(() => t.remove(), 3700);
  },
  ereignis(e) { const t = el('div', 'toast gross', IMG(e.bild) + `<span><b>${esc(e.titel)}</b><br>${esc(e.text)} ${esc(e.auftrag)}</span>`); $('#toasts').appendChild(t); setTimeout(() => t.classList.add('weg'), 6000); setTimeout(() => t.remove(), 6500); Ton.spiel('pling'); },
  muenzen(x, y, n) { const p = Kamera.zuBild(x, y); for (let i = 0; i < Math.min(6, n); i++) { const m = el('div', 'flugmuenze', IMG('ui/muenze')); m.style.left = p[0] + 'px'; m.style.top = p[1] + 'px'; document.body.appendChild(m); const z = $('#hudMuenzen').getBoundingClientRect(); setTimeout(() => { m.style.transform = `translate(${z.left - p[0]}px, ${z.top - p[1]}px) scale(.6)`; m.style.opacity = '0.3'; }, 30 + i * 70); setTimeout(() => m.remove(), 900 + i * 70); } },
  vibriere() { const h = $('#hudHandy'); h.classList.add('wackel'); setTimeout(() => h.classList.remove('wackel'), 700); if (navigator.vibrate) navigator.vibrate(120); },
};
// ---------- Einführung im Spiel: Nonna Pia begleitet die ersten Schritte ----------
// Solange ein Schritt auf dich wartet (stopp), stehen Uhr und Geduld. Danach kommen langsam mehr Gäste.
function lernSchritte() {
  const S = T.spieler, L = () => T.lernen, mini = T.alter === 'mini', rid = T.reviere[0] || T.alleReviere[0] || 'piazza';
  const Z = (sel, text) => ({ text, zeige: sel, stopp: true, knopf: true });
  const bildschirm = [
    Z('#joystick', 'Hier läufst du. Oder tippe irgendwo hin.'),
    Z('#aufgaben', 'Hier steht, was zu tun ist.'),
    Z('#hudSterne', 'Sterne bringen dich ins nächste Level.'),
    ...(T.rolle === 'koch' || T.nurKueche ? [] : [Z('#hudHandy', 'Dein Handy: Bestellen und Rechnung.')]),
  ];
  const neueGaeste = () => { const g = neueGruppe({ uhr: T.uhr, revier: rid, meins: true }); g.n = Math.min(g.n, 2); g.mitglieder = g.mitglieder.slice(0, g.n); L().g = g; };
  const g = () => L().g, tisch = () => g() && g().tisch ? WELT.tischById[g().tisch] : null;
  // Die Einführung ist bindend (User-Wunsch 16.11.2026): Bei jedem Schritt geht nur das, was Nonna gerade sagt (nur / ziel).
  // Überspringen geht nur als Ganzes (Knopf in Nonnas Blase).
  const nahe = (p, r = 24) => (x, y) => !!p && abst(x, y, p[0], p[1]) < r;
  const tischTipp = t => (x, y) => { if (!t) return false; const b = tischBox(t); return x >= b[0] - 10 && x <= b[2] + 10 && y >= b[1] - 14 && y <= b[3] + 10; };
  const freierTischTipp = (x, y) => WELT.tische.some(t => g() && tischPasst(t, g().n) && t.revier === g().revier && tischTipp(t)(x, y));
  const theke = () => { const d = T.getraenke.find(d => d.gruppe === g() && d.selbst && d.status === 'offen'); return d ? WELT.theken[d.theke] : null; };
  const ausgabe = () => Object.values(WELT.ausgaben).find(A => A.teller.some(x => x.gruppe === g()));
  const getraenkOffen = () => T.getraenke.some(d => d.gruppe === g() && d.selbst && d.status !== 'fertig');
  const kellner = [
    { text: 'Deine ersten Gäste! Tippe sie an.', start: neueGaeste, stopp: true, fertig: () => T.auswahl === g() || !!g().tisch, ziel: () => [g().x, g().y], nur: (x, y) => abst(x, y, g().x, g().y - 8) < 22 },
    { text: 'Jetzt einen Tisch mit Pfeil antippen.', stopp: true, fertig: () => !!g().tisch, nur: freierTischTipp },
    { text: 'Über den Gästen siehst du, was sie wollen.', stopp: true, knopf: true },
    { text: '', still: true, fertig: () => g().zustand === 'bestellen' || !!g().bestellt, nur: () => false },
    { text: 'Bestellung! Tippe auf den Tisch.', stopp: true, fertig: () => (Handy.offen && Handy.app === 'bestellung') || !!g().bestellt, ziel: () => tisch() && [tisch().x, tisch().y], nur: (x, y) => tischTipp(tisch())(x, y) },
    { text: mini ? 'Tippe die gleichen Bilder an.' : 'Tippe an, was sie möchten. Dann „Senden“.', stopp: true, fertig: () => !!g().bestellt, nur: (x, y) => tischTipp(tisch())(x, y) },
  ];
  const kellner2 = [
    { text: 'Mach das Getränk an der Theke.', wenn: getraenkOffen, stopp: true, fertig: () => !getraenkOffen(), ziel: () => { const A = theke(); return A && [A.x, A.y]; }, nur: (x, y) => { const A = theke(); return !!A && abst(x, y, A.x, A.y) < 22; } },
    { text: 'Hol das Essen ab.', stopp: true, fertig: () => S.tablett.some(x => x.gruppe === g() && x.art === 'speise') || (g().bestellt && !g().offen.some(id => GERICHT[id].art !== 'getraenk')), ziel: () => { const A = ausgabe(); return A && [A.x, A.y - 4]; }, nur: (x, y) => { const A = ausgabe() || WELT.ausgaben.piazza_theke; return abst(x, y, A.x, A.y - 4) < 20; } },
    { text: 'Bring alles zum Tisch.', stopp: true, fertig: () => g().bestellt && !g().offen.length, ziel: () => { if (!S.tablett.some(x => x.gruppe === g())) { const A = ausgabe(), D = theke(); if (A) return [A.x, A.y - 4]; if (D) return [D.x, D.y]; } return tisch() && [tisch().x, tisch().y]; }, nur: (x, y) => tischTipp(tisch())(x, y) || (S.tablett.every(x => x.gruppe !== g()) && (nahe([220, 692], 20)(x, y) || nahe([214, 750], 22)(x, y))) },
    { text: '', still: true, fertig: () => g().zustand === 'zahlen' || g().fertigBezahlt || (g().frage && T.frei.frage), nur: () => false },
    ...(mini || !T.frei.frage ? [] : [{ text: 'Frag kurz: „Alles gut?“', wenn: () => g().frage, stopp: true, fertig: () => !g().frage || g().zufrieden, ziel: () => tisch() && [tisch().x, tisch().y], nur: (x, y) => tischTipp(tisch())(x, y) }, { text: '', still: true, fertig: () => g().zustand === 'zahlen' || g().fertigBezahlt, nur: () => false }]),
    { text: 'Sie wollen zahlen. Tippe auf den Tisch.', stopp: true, fertig: () => !!g().fertigBezahlt || (Handy.offen && Handy.app === 'rechnung'), ziel: () => tisch() && [tisch().x, tisch().y], nur: (x, y) => tischTipp(tisch())(x, y) },
    { text: 'Kassieren im Handy.', stopp: true, fertig: () => !!g().fertigBezahlt, nur: (x, y) => tischTipp(tisch())(x, y) },
    ...(T.diff.abraeumen === 'kollege' || mini ? [] : [{ text: 'Tisch abräumen: tippe drauf.', stopp: true, start: () => { L().t = g().tisch || L().t; }, fertig: () => !WELT.tischById[L().t] || !WELT.tischById[L().t].dreck, ziel: () => { const t = WELT.tischById[L().t]; return t && [t.x, t.y]; }, nur: (x, y) => tischTipp(WELT.tischById[L().t])(x, y) }]),
  ];
  const kp = () => KU.k || Object.values(KU.kuechen).find(k => k.id === (T.kueche || 'og')) || {}, gekocht = () => T.stats.kochFertig > 0;
  const alleGekocht = () => gekocht() && !T.bons.some(b => !b.storniert && b.posten.some(p => p.status !== 'fertig'));
  const naechsteStation = () => { const it = haende()[0], n = it && naechsterSchritt(it), s = n && kuechenStation(n.station, kp()); return s ? [s.x + s.w / 2, s.y + s.h / 2] : null; };
  const garStation = () => { for (const k of Object.values(KU.kuechen)) for (const [sid, Lg] of Object.entries(k.geraete || {})) if (Lg.length) { const s = kuechenStation(sid, k); return [s.x + s.w / 2, s.y + s.h / 2]; } return null; };
  const koch = [
    { text: 'Tippe auf das Gericht im Bon.', zeige: '#bons .bon-posten.offen', jedesMal: true, stopp: true, fertig: () => haende().length > 0 || gekocht(), nur: () => false },
    { text: 'Tippe die Zutaten an.', imFenster: true, fertig: () => gekocht() || haende().some(it => it.i > 0), nur: () => false },
    { text: 'Tippe auf die gelbe Station.', fertig: () => gekocht() || garStation() || haende().some(it => (naechsterSchritt(it) || {}).art === 'ausgabe'), ziel: naechsteStation },
    { text: mini ? 'Bei „Fertig!“ rausnehmen.' : 'Bei „Fertig!“ rausnehmen, sonst brennt es an!', fertig: () => gekocht() || (!garStation() && haende().length > 0), ziel: () => garStation() || naechsteStation() },
    { text: 'Weiter zur gelben Station.', fertig: () => gekocht(), ziel: naechsteStation },
    { text: 'Koch den Rest vom Bon.', wenn: () => !alleGekocht(), zeige: '#bons .bon-posten.offen', jedesMal: true, fertig: alleGekocht, ziel: () => naechsteStation() || garStation() },
  ];
  if (T.rolle === 'kellner') return [{ text: 'Hallo! Ich bin Nonna Pia. Ich zeige dir alles.', stopp: true, knopf: true }].concat(bildschirm, [{ text: 'Lauf ein Stück: Joystick oder auf den Boden tippen.', stopp: true, frei: true, start: () => { L().pos = [S.x, S.y]; }, fertig: () => abst(S.x, S.y, ...L().pos) > 20 }], kellner, kellner2);
  if (T.rolle === 'koch') return [{ text: 'Hallo! Ich bin Nonna Pia. Ich zeige dir die Küche.', stopp: true, knopf: true }].concat(bildschirm, koch);
  if (T.nurKueche) return [{ text: 'Du bist der Koch! Die Kellner bringen dir die Bestellungen.', stopp: true, knopf: true }].concat(bildschirm.filter(s => s.zeige !== '#joystick'),
    [{ text: 'Gleich kommen Gäste. Warte kurz.', start: neueGaeste, fertig: () => T.bons.some(b => b.kueche === 'og'), nur: () => false }],
    [Z('#bons', 'Hier ist der Bon: Das haben die Gäste bestellt.')], koch,
    [{ text: 'Super! Jetzt kommen mehr Bestellungen. Wenden und Umrühren macht es perfekt!', stopp: true, knopf: true }]);
  return [{ text: 'Du bist der Chef! Am Anfang machst du alles selbst.', stopp: true, knopf: true }].concat(bildschirm, kellner,
    [{ text: 'Die Küche ist oben. Tippe auf die Treppe.', stopp: true, fertig: () => !!spielerKueche(), ziel: () => ebene(T.spieler.x) === 'eg' ? [560, 700] : [800, 740], nur: (x, y) => (x >= 490 && x <= 648 && y >= 672 && y <= 728) || ebene(T.spieler.x) === 'og' }],
    [Z('#bons', 'Oben steht der Bon: Das haben deine Gäste bestellt.')], koch,
    [{ text: 'Geh durch die Tür rechts wieder runter.', stopp: true, fertig: () => ebene(T.spieler.x) === 'eg', ziel: () => KARTEN.og.treppe.ab, nur: (x, y) => { const tr = KARTEN.og.treppen[0]; return x >= tr[0] - 14 && x <= tr[0] + tr[2] + 6 && y >= tr[1] - 6 && y <= tr[1] + tr[3] + 6; } }], kellner2,
    [{ text: 'Super! Jetzt kommen mehr Gäste.', stopp: true, knopf: true }]);
}
// Tag 2: das Chef-Handy kennenlernen (Personal, Werbung, Preise, Kasse, Bewertungen)
function lernSchritteTag2() {
  const Z = (sel, text) => ({ text, zeige: sel, stopp: true, knopf: true }), k = T.K;
  const tab = (id, text) => ({ text, stopp: true, fertig: () => Tablet.offen && Tablet.tab === id, zeige: '[data-tab="' + id + '"], [data-enthaelt~="' + id + '"]:not(.an)', jedesMal: true });
  return [
    { text: 'Guten Morgen, Chef! Heute: dein Handy.', stopp: true, knopf: true },
    { text: 'Tippe auf dein Handy.', zeige: '#hudHandy', stopp: true, fertig: () => Handy.offen || Tablet.offen },
    { text: 'Tippe auf „Team“.', stopp: true, fertig: () => Tablet.offen, zeige: '[data-app="c_team"]', jedesMal: true },
    tab('bewerber', 'Tippe auf „Bewerber“.'),
    { text: 'Stell einen Koch ein. Dann kocht er für dich.', stopp: true, fertig: () => k.team.some(p => p.job === 'koch') },
    tab('team', 'Tippe auf „Team“.'),
    { text: 'Hier stellst du Schichten und Lohn ein.', stopp: true, knopf: true },
    tab('werbung', 'Tippe auf „Werbung“.'),
    { text: 'Werbung bringt mehr Gäste.', stopp: true, knopf: true },
    tab('preise', 'Tippe auf „Preise“.'),
    { text: 'Billig = viele Gäste, teuer = mehr Gewinn pro Gast.', stopp: true, knopf: true },
    tab('kasse', 'Tippe auf „Kasse“.'),
    { text: 'Hier siehst du Einnahmen und Ausgaben.', stopp: true, knopf: true },
    tab('laden', 'Im „Laden“ kaufst du Upgrades und Möbel.'),
    { text: 'Schließ das Handy.', stopp: true, fertig: () => !Tablet.offen && !Handy.offen },
    { text: 'Unter „Bewertungen“ siehst du, was Gäste sagen.', stopp: true, knopf: true },
    { text: 'Viel Spaß, Chef!', stopp: true, knopf: true },
  ];
}
const Tutorial = {
  ziel: null, gesagt: {},
  start() { this.gesagt = {}; T.lernen = { i: 0, schritte: lernSchritte() }; this.zeigSchritt(); },
  tag2() { this.gesagt = {}; T.lernen = { i: 0, schritte: lernSchritteTag2(), tag2: true }; this.zeigSchritt(); },
  zeig(text, knopf, bleibt) {
    const skip = false;   // Einführung ist Pflicht (User-Wunsch 17.11.2026)
    const n = $('#nonna'); n.innerHTML = IMG('fig/nonna') + `<div class="sprech">${esc(text)}${knopf ? '<br><button class="knopf gruen klein" id="nWeiter">Weiter</button>' : ''}${skip ? '<button class="nonna-skip" id="nSkip">Einführung überspringen</button>' : ''}</div>`; n.hidden = false; n.classList.toggle('klickbar', !!knopf || skip);
    const sk = $('#nSkip'); if (sk) sk.onclick = () => { Ton.spiel('tipp'); $('.sprech', n).innerHTML = 'Wirklich die ganze Einführung überspringen? Dann erklärt dir niemand mehr etwas.<br><button class="knopf rot klein" id="nJa">Ja, überspringen</button> <button class="knopf gruen klein" id="nNein">Nein</button>'; $('#nJa').onclick = () => this.ueberspringen(); $('#nNein').onclick = () => this.zeig(text, knopf, bleibt); };
    Vorlesen.sag(text, true); clearTimeout(this.to); if (!bleibt) this.to = setTimeout(() => { n.hidden = true; }, 7000);
    const w = $('#nWeiter'); if (w) w.onclick = () => { Ton.spiel('tipp'); if (T.lernen) T.lernen.klick = true; };
  },
  zeigSchritt() { const L = T.lernen, s = L.schritte[L.i]; $$('.tut-ring').forEach(e => e.classList.remove('tut-ring')); if (!s) { this.ende(); return; } L.klick = false; if (s.start) s.start(); if (s.zeige) { const e = $(s.zeige); if (e) { e.hidden = false; e.classList.add('tut-ring'); } } $('#nonna').hidden = true; clearTimeout(this.zeigTo); if (!s.still && s.text) this.zeigTo = setTimeout(() => { if (T && T.lernen && T.lernen.schritte[T.lernen.i] === s) this.zeig(s.text, s.knopf, true); }, L.i ? 450 : 0); Kochen.tipp(); },
  ende() { setTimeout(() => Kochen.tipp(), 0); $$('.tut-ring').forEach(e => e.classList.remove('tut-ring')); const kurz = T.lernen && T.lernen.kurz, tag2 = T.lernen && T.lernen.tag2; T.lernen = null; if (tag2) { T.K.tutorial2Fertig = true; profilSpeichern(); $('#nonna').hidden = true; return; } $('#nonna').hidden = true; if (kurz) return; this.zeig(T.rolle === 'koch' ? 'Super gemacht! Jetzt kommen mehr Bestellungen. Die Pfeile helfen dir noch eine Weile.' : 'Super gemacht! Jetzt kommen ein paar Gäste mehr. Die Pfeile helfen dir noch eine Weile.'); Ton.spiel('erfolg'); restTagPlanen(T.rolle === 'manager' ? 0.5 : 0.6); },
  neuesErklaeren(k) {
    const t = { 2: ['Neu: Getränke machst du jetzt selbst an der Theke, und du kannst Gäste fragen „Alles gut?“. Ist es voll, gibt es die Warteliste. Außerdem ist jetzt das Café Sonnenschein dabei.', 'Neu: Jetzt spülst du selbst und kannst Kuchen backen. Die Café-Küche ist jetzt auch deine.'],
      3: ['Neu: Gäste reservieren jetzt Tische (lila) und haben Sonderwünsche. Der Garten ist jetzt offen.', 'Neu: Pizza und Hauptgerichte kochst du jetzt selbst. Achte auf Sonderwünsche auf dem Bon.'],
      4: ['Neu: Du betreust zwei Bereiche gleichzeitig.', 'Neu: Auch Raclette und die Sommergerichte machst du jetzt.'], 5: ['Der ganze Laden gehört dir!', 'Du stellst morgens deine eigene Tageskarte zusammen.'] }[k.stufe];
    if (!t) return; const text = T.rolle === 'koch' ? t[1] : t[0];
    T.lernen = { i: 0, schritte: [{ text, stopp: true, knopf: true }], kurz: true }; this.zeigSchritt();
  },
  // Ganze Einführung überspringen (nur als Ganzes, User-Wunsch)
  ueberspringen() {
    const L = T.lernen; if (!L) return; const tag1 = !L.tag2 && !L.kurz;
    T.lernen = null; $$('.tut-ring').forEach(e => e.classList.remove('tut-ring')); $('#nonna').hidden = true;
    T.K.tutorialFertig = true; T.K.tutorial2Fertig = true; T.tutorial = false; profilSpeichern();
    if (tag1) restTagPlanen(T.rolle === 'manager' ? 0.5 : 0.6);
    meldung('Einführung übersprungen.', 'stern');
  },
  // Darf man das gerade antippen? Während der Einführung nur das, was Nonna sagt.
  darf(x, y) {
    const L = T.lernen; if (!L || L.kurz) return true; const s = L.schritte[L.i]; if (!s || s.frei) return true;
    if (s.nur) return s.nur(x, y);
    if (s.knopf) return false;
    const z = s.ziel && s.ziel();
    if (z) { for (const k of Object.values(KU.kuechen)) { const st = k.stationen.find(q => z[0] >= q.x - 1 && z[0] <= q.x + q.w + 1 && z[1] >= q.y - 1 && z[1] <= q.y + q.h + 1); if (st) return x >= st.x - 6 && x <= st.x + st.w + 6 && y >= st.y - 6 && y <= st.y + st.h + 6; } return abst(x, y, z[0], z[1]) < 30; }
    return !s.stopp;
  },
  laufenErlaubt() { const L = T.lernen; if (!L || L.kurz) return true; const s = L.schritte[L.i]; return !s || !!s.frei || (!s.stopp && !s.knopf && !s.nur); },
  stupsen() { if (T.echt - (this.stupsT || 0) < 0.8) return; this.stupsT = T.echt; const s = T.lernen && T.lernen.schritte[T.lernen.i]; if (s) { this.zeig(s.text, s.knopf, true); const n = $('#nonna'); n.classList.remove('stups'); void n.offsetWidth; n.classList.add('stups'); } Ton.spiel('tipp', 0.25); },
  einmal(id, text) { if (this.gesagt[id]) return; this.gesagt[id] = true; this.zeig(text); },
  schritt() {
    this.ziel = null; if (!T) return;
    if (T.lernen) {
      const L = T.lernen, s = L.schritte[L.i];
      if (!s) return this.ende();
      if (s.wenn && !L.wennGeprueft) { L.wennGeprueft = true; if (!s.wenn()) { L.i++; L.wennGeprueft = false; this.zeigSchritt(); return; } }
      if (s.knopf ? L.klick : s.fertig && s.fertig()) { L.i++; L.wennGeprueft = false; Ton.spiel('pling', 0.6); this.zeigSchritt(); return; }
      if (s.zeige && s.jedesMal) { const e = $(s.zeige); if (e && !e.classList.contains('tut-ring')) e.classList.add('tut-ring'); }
      const z = s.ziel && s.ziel(); if (z) { this.ziel = z; return; }
    }
    const hilfe = T.tutorial || T.diff.hilfen === 'voll' || T.alter === 'mini' || (T.schicht && (T.K.schichten || 0) < 3);   // Schicht: Pfeile in den ersten 3 Schichten
    if (!hilfe) return;
    if (!spielerKueche() || !kocheIch()) {
      if (T.rolle === 'koch') { const kk = KU.kuechen[T.kueche]; if (kk) { const A = kuechenStation('anrichte', kk); this.ziel = [A.x + A.w / 2, A.y]; } return; }
      const o = aufgabenFuer(T.rolle === 'manager' ? T.alleReviere : T.reviere, true)[0]; if (!o) return;
      const z = aufgabeAlsZiel(o), p = z ? zielPunkt(z) : null; if (p) this.ziel = p;
      if (!T.tutorial || T.lernen) return;
      if (o.typ === 'getraenk') this.einmal('getraenk', 'Getränke machst du an der Theke. Tipp auf die Theke.');
      if (o.typ === 'abraeumen') this.einmal('abraeumen', 'Ein Tisch ist schmutzig. Tipp drauf, dann wischst du ihn ab.');
      if (o.typ === 'platz' && o.g.res) this.einmal('res', 'Diese Gäste haben reserviert. Ihr Tisch leuchtet lila.');
    } else if (KU.k) {
      const k = KU.k; if (Kochen.offen) return;
      if (naechsterPosten(k)) { if (T.tutorial && !T.lernen) this.einmal('bonTipp', 'Tippe oben im Bon auf ein Gericht. Dann geht die Kochstation auf.'); }
      else if (k.warm.length) { const s = kuechenStation('ausgabe', k); if (s) this.ziel = [s.x + s.w / 2, s.y + s.h / 2]; if (T.tutorial && !T.lernen) this.einmal('warmTipp', 'Alles gekocht! Schick die Warmhalteplatte runter.'); }
    }
  },
};

// B-016: HUD-Pille: Bild einmal anlegen, Zahl nur bei Änderung setzen
function hudZahl(sel, bildKey, text) {
  const e = $(sel); let s = e.querySelector('span');
  if (!s) { e.innerHTML = IMG(bildKey) + '<span></span>'; s = e.querySelector('span'); }
  if (s.textContent !== text) s.textContent = text;
}
// B-022: Nonna-Tipp, nur in der ersten Schicht eines Spielers, jeder einmal (wie die Einweisung; ?ohneEinweisung schaltet ab)
function nonnaTipp(id, text) {
  if (!T || !T.schicht || T.nurKueche || (T.K.schichten || 0) > 0 || /[?&]ohneEinweisung/.test(location.search)) return;
  const k = T.K; k.gesehen = k.gesehen || {}; if (k.gesehen[id]) return;
  k.gesehen[id] = true; profilSpeichern(); Tutorial.zeig(text);
}
