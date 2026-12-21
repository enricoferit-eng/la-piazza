'use strict';
// Das Kellner-Handy mit 5 Apps (Konzept Abschnitt 7) und die kleinen Dialoge im Spiel.
const Handy = {
  offen: false, app: 'home', g: null, entwurf: null, kat: 'haupt', suche: '',
  oeffne(app, g) { if (!T || T.rolle === 'koch') return; this.offen = true; uiZurueckMerken(); this.app = app || 'home'; if (g !== undefined) this.g = g; this.zeig(); Ton.spiel('tipp'); },
  zu() { this.offen = false; $('#handy').hidden = true; if (this.g) this.g.zeigeWunsch = false; this.g = null; },
  bestellung(g) { if (g.empfehlung && g.empfehlung.offen && g.wunsch.speisen.includes(g.empfehlung.sp)) { Dialoge.empfehlung(g, () => this.bestellung(g)); return; } this.g = g; g.zeigeWunsch = true; this.entwurf = { posten: {}, notiz: [], sitze: T.diffId !== 'schwer' }; const erst = g.wunsch.speisen[0]; this.kat = T.alter === 'mini' ? 'alle' : erst ? GERICHT[erst.id].kat : 'getraenk'; this.oeffne('bestellung', g); if (T.alter === 'mini') Vorlesen.sag('Tippe die Bilder an, die der Gast möchte.'); nonnaTipp('handyTipp', 'Wähle das Essen und tippe auf Senden.'); },   // B-022
  rechnung(g) { this.g = g; this.zahl = null; this.oeffne('rechnung', g); },
  zeig(nurWennNeu) {
    const box = $('#handy'), mini = T.alter === 'mini';
    let html = '';
    const kopf = (titel, zurueck = true) => `<div class="handy-kopf">${zurueck ? '<button class="zurueck" data-app="home">‹</button>' : '<span class="kopf-platz"></span>'}<b>${titel}</b><button class="zu" id="hZu">✕</button></div>`;
    if (this.app === 'home') {
      const n = {
        tischplan: WELT.tische.filter(t => istMeinRevier(t.revier) && tischFarbe(t) === 'hilfe').length,
        reservierungen: T.reservierungen.filter(r => r.status === 'anfrage' && r.angerufen).length,
        warteliste: T.gruppen.filter(g => g.wartelist && g.zustand === 'wartet').length,
      };
      const chef = T.rolle === 'manager';
      const apps = (chef && !mini && !T.schicht ? [['tischplan', 'Tischplan', 'ui/kalender'], ['reservierungen', 'Reservierungen', 'ui/handy', T.frei.reservierung], ['warteliste', 'Warteliste', 'ui/wecker', T.frei.warteliste],
        ['c_restaurant', 'Restaurant', 'ui/haus', funktionGibt('restaurant'), 'restaurant'], ['c_team', 'Team', 'ui/handschlag', true, 'team'], ['c_werbung', 'Gäste', 'ui/megafon', T.alter === 'profi', 'bewertungen'], ['c_laden', 'Laden', 'ui/tasche', true, 'laden'], ['c_album', 'Album', 'ui/stern', true, 'album']]
        : [['tischplan', 'Tischplan', 'ui/kalender'], ['bestellung', 'Bestellung', 'ui/block'], ['rechnung', 'Rechnung', 'ui/geldschein'], ['reservierungen', 'Reservierungen', 'ui/handy', T.frei.reservierung], ['warteliste', 'Warteliste', 'ui/wecker', T.frei.warteliste], ['bewertungen', 'Bewertungen', 'ui/stern']])
        .filter(a => a[3] !== false && (!mini || ['tischplan', 'bestellung', 'rechnung'].includes(a[0])));
      const zuAb = a => a[4] && !funktionFrei(a[4], T.K) ? (FUNKTION_AB[a[4]] || 1) : 0;
      html = kopf(chef ? 'Handy' : 'Kellner-Handy', false) + `<div class="apps">${apps.map(a => zuAb(a) ? `<button class="app-zu" data-appzu="${zuAb(a)}">${IMG('ui/schloss')}<span>${a[1]}</span><i class="lv">Level ${zuAb(a)}</i></button>` : `<button data-app="${a[0]}">${IMG(a[2])}${mini ? '' : `<span>${a[1]}</span>`}${n[a[0]] ? `<i class="badge">${n[a[0]]}</i>` : ''}</button>`).join('')}</div><p class="klein mitte">${uhrText(T.uhr)} · Tag ${T.K.wochentag + 1} von ${MONAT_TAGE}</p>`;
    }
    if (this.app === 'tischplan') {
      // Tischplan wie im Spiel (User-Wunsch 17.11.2026): pro Bereich ein eigener Plan, nur freigeschaltete Bereiche
      // ein Plan pro Raum mit Tischen (Café und Nebenraum getrennt)
      const bereiche = []; for (const r of (T.rolle === 'manager' ? T.alleReviere : T.reviere)) { const R = WELT.reviere[r]; if (!R || R.zu) continue; for (const kid of R.karten || []) if (WELT.tische.some(t => t.karte === kid)) bereiche.push(kid); }
      const planName = kid => { const R = Object.values(WELT.reviere).find(R => (R.karten || []).includes(kid)); return kid === 'nebenraum' ? 'Nebenraum' : R ? R.name : kid; };
      if (!bereiche.includes(this.planBereich)) this.planBereich = bereiche[0];
      const ein = T.rolle === 'manager' ? einweisungHtml('tischplan', T.K) : '';
      html = kopf('Tischplan') + ein + (((bereiche.length > 1 ? `<div class="tp-reiter">${bereiche.map(r => { const n = WELT.tische.filter(t => t.karte === r && tischFarbe(t) === 'hilfe').length; return `<button class="${r === this.planBereich ? 'an' : ''}" data-tpb="${r}">${esc(planName(r))}${n ? `<i class="badge">${n}</i>` : ''}</button>`; }).join('')}</div>` : '') +
        tischplanHtml(this.planBereich) + `<div class="legende"><span class="lg"><i class="gruen"></i>frei</span> <span class="lg"><i class="blau"></i>besetzt</span> <span class="lg"><i class="gelb"></i>braucht dich</span> <span class="lg"><i class="lila"></i>reserviert</span> <span class="lg"><i class="grau"></i>schmutzig</span></div><div id="tInfo" class="klein"></div>`));
    }
    if (this.app === 'bestellung') {
      const g = this.g;
      if (!g || g.zustand !== 'bestellen') { html = kopf('Bestellung') + `<p>Geh zu einem Tisch mit ${IMG('ui/block', 'inl')} und tippe ihn an.</p>`; }
      else {
        const E = this.entwurf, karte = karteFuer(g.revier, T.uhr), dr = getraenkeFuer();
        const leuchten = T.diff.hilfen === 'voll' || mini;
        const wunsch = {}; for (const w of wunschListe(g.wunsch)) wunsch[w.id] = w.menge;
        const kats = mini ? [['alle', 'Alles']] : [['vorspeise', 'Vorspeise'], ['haupt', 'Hauptgang'], ['dessert', 'Dessert'], ['getraenk', 'Getränke']];
        let liste = mini ? karte.concat(dr) : this.kat === 'getraenk' ? dr : karte.filter(d => d.kat === this.kat);
        if (this.suche) liste = karte.concat(dr).filter(d => d.name.toLowerCase().includes(this.suche.toLowerCase()));
        const haeufig = hatUp('schnellbestellung') ? Object.entries(T.haeufig || {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]).filter(id => GERICHT[id]) : [];
        const summe = Object.values(E.posten).reduce((s, p) => s + p.menge, 0);
        // Was die Gäste möchten, pro Person. Bild antippen zeigt den Namen.
        const proPerson = g.mitglieder.filter(m => (m.bestellt || []).length);
        const wunschZeile = `<div class="wunschzeile"><div class="wtitel">Das möchten die Gäste (Bild antippen = größer):</div>${proPerson.length ? proPerson.map((m, i) => `<div class="wp"><span class="wer">${i + 1}</span>${m.bestellt.map(id => `<button data-zeig="${id}" title="${esc(GERICHT[id].name)}">${IMG(speiseBild(id))}</button>`).join('')}<span class="wname">${esc(m.bestellt.map(id => GERICHT[id].name).join(' + '))}</span></div>`).join('') : wunschListe(g.wunsch).map(w => `<div class="wp"><button data-zeig="${w.id}" title="${esc(GERICHT[w.id].name)}">${IMG(speiseBild(w.id))}</button>${w.menge > 1 ? '×' + w.menge : ''}<span class="wname">${esc(GERICHT[w.id].name)}</span></div>`).join('')}</div>`;
        html = kopf('Bestellung ' + g.tisch) + wunschZeile +
          (T.alter === 'profi' ? `<input class="suche" id="hSuche" placeholder="Suchen …" value="${esc(this.suche)}">` : '') +
          (haeufig.length ? `<div class="schnell">${haeufig.map(id => `<button data-plus="${id}">${IMG(speiseBild(id))}</button>`).join('')}</div>` : '') +
          `<div class="kats">${kats.map(k => { const fehlt = leuchten && Object.keys(wunsch).some(id => (GERICHT[id].kat === k[0]) && (E.posten[id] ? E.posten[id].menge : 0) < wunsch[id]); return `<button class="${this.kat === k[0] ? 'an' : ''}" data-kat="${k[0]}">${k[1]}${fehlt ? ' <i class="punkt"></i>' : ''}</button>`; }).join('')}</div>
          <div class="gerichte ${mini ? 'gross' : ''}">${liste.map(d => { const m = E.posten[d.id] ? E.posten[d.id].menge : 0; return `<div class="gericht ${leuchten && wunsch[d.id] && m < wunsch[d.id] ? 'leuchten' : ''} ${m ? 'gewaehlt' : ''}"><button class="g-bild" data-plus="${d.id}">${IMG(speiseBild(d.id))}${m ? `<i class="badge">${m}</i>` : ''}</button>${mini ? '' : `<span>${esc(d.name)}</span><span class="preis">${geld(postenPreis(d.id, 1))}${d.proPerson ? ' p. P.' : ''}</span><div class="pm"><button data-minus="${d.id}">−</button><button data-plus="${d.id}" class="${m >= 9 ? 'voll9' : ''}" ${m >= 9 ? 'aria-disabled="true"' : ''}>+</button></div>`}</div>`; }).join('')}</div>` +
          (!mini && T.diffId !== 'leicht' ? `<div class="notiz"><b>Sonderwunsch (Notiz):</b> ${SONDERWUENSCHE.map(s => `<button class="chip ${E.notiz.includes(s.id) ? 'an' : ''}" data-notiz="${s.id}">${s.text}</button>`).join('')}</div>` : '') +
          (T.diffId === 'schwer' && !mini ? `<label class="klein"><input type="checkbox" id="hSitze" ${E.sitze ? 'checked' : ''}> Sitzplätze (1–${g.n}) eingetragen</label>` : '') +
          `<button class="knopf gruen senden" id="hSenden" ${summe ? '' : 'disabled'}>${mini ? '➜' : 'Senden (' + summe + ')'}</button>`;
      }
    }
    if (this.app === 'rechnung') html = kopf('Rechnung') + this.rechnungHtml();
    if (this.app === 'bewertungen') {
      const l = (T.K.bewertungen || []).slice().reverse(), schnitt = l.length ? l.reduce((a, b) => a + b.sterne, 0) / l.length : 0;
      html = kopf('Bewertungen') + `<div class="bew-kopf"><b>${l.length ? schnitt.toFixed(1).replace('.', ',') : '–'}</b><span>${'★'.repeat(Math.round(schnitt))}${'☆'.repeat(5 - Math.round(schnitt))}</span><span class="klein">${l.length} ${l.length === 1 ? 'Bewertung' : 'Bewertungen'}</span></div><div class="liste">${l.map(b => `<div class="zeile bew"><b>${esc(b.name)}</b><span class="sterne-klein">${'★'.repeat(b.sterne)}${'☆'.repeat(5 - b.sterne)}</span><span class="dehn klein">${esc(b.text)}</span><span class="klein">Tag ${b.tag}</span></div>`).join('') || '<p class="klein">Noch keine Bewertungen. Bediene deine ersten Gäste!</p>'}</div>`;
    }
    if (this.app === 'reservierungen') {
      const anfr = T.reservierungen.filter(r => r.status === 'anfrage' && r.angerufen);
      const heute = T.reservierungen.filter(r => r.status !== 'anfrage' && r.status !== 'verloren').sort((a, b) => a.uhr - b.uhr);
      html = kopf('Reservierungen') + (T.alter === 'junior' ? '<p class="klein">Reservierte Gäste an den lila Tisch setzen.</p>' : '') +
        anfr.map(r => { const vorschlag = hatUp('tischassistent') ? freierTischFuer(r.personen, r.revier, r.uhr, null, false) : null; return `<div class="anfrage"><b>${IMG('ui/handy', 'inl')} ${esc(r.name)}</b>: ${r.personen} Personen, heute ${uhrText(r.uhr)} · ${WELT.reviere[r.revier].name}<br><select id="rt_${r.id}">${WELT.tische.filter(t => t.revier === r.revier && t.plaetze >= r.personen && t.plaetze <= r.personen + 4).map(t => `<option ${t.id === vorschlag ? 'selected' : ''} value="${t.id}">${t.id} (${t.plaetze} Plätze)${reservKonflikt(t, r.uhr) ? ', schon belegt!' : ''}</option>`).join('')}</select> <button class="knopf klein gruen" data-rok="${r.id}">Bestätigen</button></div>`; }).join('') +
        `<div class="liste">${heute.map(r => `<div class="zeile"><b>${uhrText(r.uhr)}</b><span class="dehn">${esc(r.name)} · ${r.personen} P.</span><span>${r.tisch || '–'}</span><span class="klein">${{ offen: 'kommt', da: 'da', no_show: 'nicht gekommen' }[r.status] || r.status}</span></div>`).join('') || '<p class="klein">Heute keine Reservierungen.</p>'}</div>
        <p class="klein"><b>Nächste 6 Tage:</b> ${[1, 2, 3, 4, 5, 6].map(i => WOCHENTAGE[(T.K.wochentag + i) % 7].slice(0, 2) + ' ' + (i === 6 - T.K.wochentag ? 'Ruhetag' : zufIntFest(T.K.tag + i, 2, 7))).join(' · ')}</p>`;
    }
    if (this.app === 'warteliste') {
      const w = T.gruppen.filter(g => g.wartelist && (g.zustand === 'wartet' || g.zustand === 'kommt'));
      html = kopf('Warteliste') + `<div class="liste">${w.map(g => { const frei = WELT.tische.some(t => t.revier === g.revier && tischPasst(t, g.n) && !tischReserviertFuer(t)); return `<div class="zeile ${frei ? 'blink' : ''}"><b class="dehn">${esc(g.name)} · ${g.n} P.</b><span class="klein">${g.wartezeitGenannt ? 'ca. ' + g.wartezeitGenannt + ' Min.' : ''}</span>${frei ? `<button class="knopf klein gruen" data-wg="${g.id}">Platz frei!</button>` : ''}</div>`; }).join('') || '<p class="klein">Niemand wartet.</p>'}</div>`;
    }
    // Gleiche Ansicht wie eben: nichts neu bauen (Einweisung, Tisch-Info und Scrollposition bleiben). Sonst Scrollposition und Tisch-Info mitnehmen.
    const gleich = !box.hidden && this.zeigApp === this.app && this.zeigG === this.g;
    if (nurWennNeu && gleich && this.zeigHtml === html) return;
    const alt = $('.handy', box), scroll = gleich && alt ? alt.scrollTop : 0, info = gleich && $('#tInfo', box) ? $('#tInfo', box).innerHTML : '';
    this.zeigApp = this.app; this.zeigG = this.g; this.zeigHtml = html;
    box.innerHTML = `<div class="handy">${html}</div>`; box.hidden = false;
    if (scroll) $('.handy', box).scrollTop = scroll;
    if (info && $('#tInfo', box)) $('#tInfo', box).innerHTML = info;
    this.knoepfe(box);
  },
  knoepfe(box) {
    const E = this.entwurf;
    const z = $('#hZu'); if (z) z.onclick = () => this.zu();
    $$('[data-tpb]', box).forEach(b => b.onclick = () => { this.planBereich = b.dataset.tpb; Ton.spiel('tipp'); this.zeig(); });
    $$('[data-appzu]', box).forEach(b => b.onclick = () => { Ton.spiel('tipp'); meldung('Das gibt es ab Level ' + b.dataset.appzu + '.', 'schloss'); });
    einweisungKnopf(box, () => this.zeig());
    $$('[data-app]', box).forEach(b => b.onclick = () => { if (b.dataset.app.startsWith('c_')) { this.zu(); Ton.spiel('tipp'); Tablet.oeffne(b.dataset.app.slice(2)); return; } this.app = b.dataset.app; if (this.app === 'bestellung' && (!this.g || this.g.zustand !== 'bestellen')) { const g = T.gruppen.find(g => g.zustand === 'bestellen' && istMeinRevier(g.revier) && abst(g.x, g.y, T.spieler.x, T.spieler.y) < 40); if (g) return this.bestellung(g); } if (this.app === 'rechnung' && (!this.g || this.g.zustand !== 'zahlen')) { const g = T.gruppen.find(g => g.zustand === 'zahlen' && istMeinRevier(g.revier) && abst(g.x, g.y, T.spieler.x, T.spieler.y) < 40); this.g = g || null; } Ton.spiel('tipp', 0.5); this.zeig(); });
    $$('[data-zeig]', box).forEach(b => b.onclick = () => HUD.speise(b.dataset.zeig));
    $$('[data-kat]', box).forEach(b => b.onclick = () => { this.kat = b.dataset.kat; this.suche = ''; this.zeig(); });
    $$('[data-plus]', box).forEach(b => b.onclick = () => { const id = b.dataset.plus, g = this.g; const w = wunschListe(g.wunsch).find(x => x.id === id); E.posten[id] = E.posten[id] || { id, menge: 0, personen: w && w.personen || (GERICHT[id].proPerson ? g.n - g.mitglieder.filter(m => m.kind).length : 1) }; if (E.posten[id].menge >= 9) return; E.posten[id].menge++; Ton.spiel('tipp', 0.5); this.zeig(); });   // B-038: höchstens 9 pro Gericht
    $$('[data-minus]', box).forEach(b => b.onclick = () => { const id = b.dataset.minus; if (E.posten[id]) { E.posten[id].menge--; if (E.posten[id].menge <= 0) delete E.posten[id]; } this.zeig(); });
    $$('[data-notiz]', box).forEach(b => b.onclick = () => { const id = b.dataset.notiz, i = E.notiz.indexOf(id); if (i >= 0) E.notiz.splice(i, 1); else E.notiz.push(id); this.zeig(); });
    const s = $('#hSuche', box); if (s) s.oninput = () => { this.suche = s.value; const pos = s.selectionStart; this.zeig(); const n = $('#hSuche'); n.focus(); n.setSelectionRange(pos, pos); };
    const si = $('#hSitze', box); if (si) si.onchange = () => { E.sitze = si.checked; };
    const se = $('#hSenden', box); if (se) se.onclick = () => { const g = this.g; T.haeufig = T.haeufig || {}; for (const id of Object.keys(E.posten)) T.haeufig[id] = (T.haeufig[id] || 0) + 1; bestellungSenden(g, E, T.spieler); this.zu(); meldung('Bestellung für ' + g.tisch + ' ist raus.', 'block'); };
    $$('[data-tinfo]', box).forEach(b => b.onclick = () => { const t = WELT.tischById[b.dataset.tinfo], g = t.gruppe, r = tischReserviertFuer(t); $('#tInfo').innerHTML = g ? `<b>${t.id}</b>: ${esc(g.name)} (${g.n}), ${{ liest: 'liest die Karte', bestellen: 'will bestellen', wartetEssen: 'wartet aufs Essen (' + g.offen.length + ' offen)', isst: 'isst', zahlen: 'will zahlen', zumTisch: 'kommt' }[g.zustand] || g.zustand}` : r ? `<b>${t.id}</b>: reserviert für ${esc(r.name)} um ${uhrText(r.uhr)}` : `<b>${t.id}</b>: ${t.dreck ? 'muss abgeräumt werden' : 'frei'}`; });
    $$('[data-rok]', box).forEach(b => b.onclick = () => { const r = T.reservierungen.find(x => x.id === b.dataset.rok), tid = $('#rt_' + r.id).value, t = WELT.tischById[tid]; if (reservKonflikt(t, r.uhr)) { T.stats.fehler.reservierung++; if (T.diff.warnUeberbucht) meldung('Achtung: Tisch ' + tid + ' ist um die Zeit schon vergeben (überbucht).', 'ausruf'); } r.tisch = tid; r.status = 'offen'; t.reservListe = t.reservListe || []; t.reservListe.push(r.uhr); Ton.spiel('pling'); this.zeig(); });
    $$('[data-wg]', box).forEach(b => b.onclick = () => { const g = T.gruppen.find(x => x.id === b.dataset.wg); T.auswahl = g; this.zu(); meldung('Tippe jetzt einen freien Tisch für ' + g.name + ' an.', 'frage'); });
    this.rechnungKnoepfe(box);
  },
  // ---------- Rechnung ----------
  rechnungHtml() {
    const g = this.g, mini = T.alter === 'mini';
    if (!g || g.zustand !== 'zahlen') return `<p>Geh zu einem Tisch mit ${IMG('ui/geldschein', 'inl')} und tippe ihn an.</p>`;
    const posten = rechnungsPosten(g), betrag = rechnungsBetrag(g);
    if (!this.zahl) { const karte = T.alter === 'profi' && Math.random() < 0.45, getrennt = T.alter === 'profi' && g.n > 1 && Math.random() < 0.2; const scheine = [5, 10, 20, 50, 100]; const schein = mini ? betrag : scheine.find(s => s >= Math.ceil(betrag) + (T.alter === 'profi' ? 0 : 0)) || Math.ceil(betrag / 10) * 10; this.zahl = { karte, getrennt, schein, gegeben: [], phase: 'liste', tipp: trinkgeldFuer(g, betrag) }; }
    const Z = this.zahl;
    let h = `<div class="rechnung"><b>Tisch ${g.tisch}</b>${posten.map(p => `<div class="r-zeile"><span>${p.menge}× ${esc(p.name)}</span><span>${geld(p.summe)}</span></div>`).join('')}<div class="r-zeile summe"><span>Summe</span><span>${geld(betrag)}</span></div></div>`;
    if (mini) return h + `<p class="mitte">${'🪙'.repeat(0)}${IMG('ui/muenze', 'gross')} ${IMG('ui/muenze', 'gross')} ${IMG('ui/muenze', 'gross')}</p><button class="knopf gruen senden" id="rFertig">Fertig</button>`;
    if (Z.phase === 'liste') {
      h += Z.getrennt ? `<p>${IMG('ui/frage', 'inl')} „Getrennt bitte!“</p>` : '';
      h += `<p>Der Gast möchte <b>${Z.karte ? 'mit Karte' : 'bar'}</b> zahlen.${Z.tipp > 0 ? ' Trinkgeld: <b>' + geld(Z.tipp) + '</b>' : ''}</p>`;
      h += `<div class="reihe">${Z.getrennt ? '<button class="knopf" id="rGetrennt">Getrennt</button>' : ''}<button class="knopf ${Z.karte ? 'grau' : 'gruen'}" id="rBar">Bar</button>${T.alter === 'profi' ? `<button class="knopf ${Z.karte ? 'gruen' : 'grau'}" id="rKarte">Karte</button>` : ''}</div>`;
      return h;
    }
    if (Z.phase === 'karte') return h + `<p class="mitte">${IMG('ui/handy', 'gross')}<br>Karte wird gelesen …</p>`;
    if (Z.phase === 'bar') {
      const wechsel = Math.round((Z.schein - betrag) * 100) / 100, gegeben = Math.round(Z.gegeben.reduce((a, b) => a + b, 0) * 100) / 100;
      const werte = T.alter === 'profi' ? [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20] : [1, 2, 5, 10, 20];
      h += `<p>Der Gast gibt dir <b>${geld(Z.schein)}</b>. Wechselgeld: ${hatUp('kopfrechnen') ? '<b>' + geld(wechsel) + '</b>' : '?'}</p>
        <div class="geldfeld">${werte.map(w => `<button class="geld ${w >= 5 ? 'schein' : 'muenzchen'}" data-g="${w}">${w < 1 ? Math.round(w * 100) + ' ct' : w + ' €'}</button>`).join('')}</div>
        <div class="reihe"><button class="knopf klein grau" id="rNull">Zurücksetzen</button></div>
        <p class="klein">Rechnung ${geld(betrag).replace(' €', '&nbsp;€')} · Gast gibt ${geld(Z.schein).replace(' €', '&nbsp;€')} · Wechselgeld = ${geld(Z.schein).replace(' €', '&nbsp;€')} − ${geld(betrag).replace(' €', '&nbsp;€')}</p>
        <p>Du gibst zurück: <b>${geld(gegeben)}</b> ${gegeben === 0 ? '' : Math.abs(gegeben - wechsel) < 0.001 ? '<b class="plus">✓ passt genau</b>' : gegeben < wechsel ? '<b class="minus">noch zu wenig</b>' : '<b class="minus">zu viel</b>'}</p>
        <button class="knopf gruen senden" id="rBon">Bon drucken</button>`;
      return h;
    }
    return h;
  },
  rechnungKnoepfe(box) {
    const g = this.g, Z = this.zahl; if (!g || this.app !== 'rechnung') return;
    const fertig = (info) => { bezahlt(g, info, T.spieler); this.zahl = null; this.zu(); };
    const f = $('#rFertig', box); if (f) f.onclick = () => fertig({ betrag: rechnungsBetrag(g) });
    const ge = $('#rGetrennt', box); if (ge) ge.onclick = () => { Z.getrennt = false; meldung('Getrennt: jeder zahlt seinen Teil.', 'geldschein'); this.zeig(); };
    const ba = $('#rBar', box); if (ba) ba.onclick = () => { if (Z.karte) { meldung('Der Gast möchte mit Karte zahlen.', 'ausruf'); return; } Z.phase = 'bar'; this.zeig(); };
    const ka = $('#rKarte', box); if (ka) ka.onclick = () => { if (!Z.karte) { meldung('Der Gast möchte bar zahlen.', 'ausruf'); return; } Z.phase = 'karte'; this.zeig(); setTimeout(() => { if (this.zahl === Z) fertig({ betrag: rechnungsBetrag(g), karte: true }); }, hatUp('kartenterminal') ? 1200 : 2600); };
    $$('[data-g]', box).forEach(b => b.onclick = () => { Z.gegeben.push(+b.dataset.g); Ton.spiel('muenzen', 0.3); this.zeig(); });
    const nu = $('#rNull', box); if (nu) nu.onclick = () => { Z.gegeben = []; this.zeig(); };
    const bo = $('#rBon', box); if (bo) bo.onclick = () => {
      const betrag = rechnungsBetrag(g), wechsel = Math.round((Z.schein - betrag) * 100) / 100, gegeben = Math.round(Z.gegeben.reduce((a, b) => a + b, 0) * 100) / 100;
      const diff = Math.round((gegeben - wechsel) * 100) / 100;
      if (Math.abs(diff) > 0.001 && T.alter === 'junior') { meldung(diff > 0 ? 'Das ist zu viel Wechselgeld. Nochmal zählen.' : 'Da fehlt noch Wechselgeld.', 'ausruf'); return; }
      // B-028: Meldung in die richtige Richtung; nur zu viel Zurückgegebenes fehlt in der Kasse
      if (diff < -0.001) meldung('Du hast zu wenig zurückgegeben.', 'ausruf'); else if (diff > 0.001) meldung('Du hast zu viel zurückgegeben, es fehlen ' + geld(diff) + ' in der Kasse.', 'ausruf');
      fertig({ betrag, differenz: diff > 0.001 ? -diff : 0 });
    };
  },
};
function zufIntFest(s, a, b) { const x = Math.sin(s * 99.13) * 10000; return a + Math.floor((x - Math.floor(x)) * (b - a + 1)); }

// ---------- Dialoge ----------
const Dialoge = {
  blockiert: false,
  zeig(html, cls = '') { uiZurueckMerken(); const d = $('#dialog'); d.innerHTML = `<div class="karte ${cls}">${html}</div>`; d.hidden = false; this.blockiert = true; return d; },
  zu() { $('#dialog').hidden = true; this.blockiert = false; },
  keinPlatz(g) {
    const andere = Object.values(WELT.reviere).filter(R => R.id !== g.revier && !R.zu && offenUm(R.id, T.uhr) && WELT.tische.some(t => t.revier === R.id && tischPasst(t, g.n) && (t.art !== 'bubble' || g.n >= BUBBLE_AB_PERSONEN)));
    const d = this.zeig(`<h2>${IMG('ui/frage', 'ico')} Gerade ist kein passender Tisch frei</h2><p>${esc(g.name)}, ${g.n} ${g.n === 1 ? 'Person' : 'Personen'}</p>
      <div class="spalte">${T.frei.warteliste ? `<button class="knopf gruen" id="dWarte">${IMG('ui/wecker', 'inl')} Auf die Warteliste</button>` : ''}
      ${andere.length ? `<button class="knopf" id="dAnders">${IMG('ui/haus', 'inl')} In ${esc(andere[0].name)} schicken</button>` : ''}
      <button class="knopf grau" id="dWeg">„Leider sind wir voll, kommen Sie gern ein anderes Mal!“</button><button class="knopf klein grau" id="dAbbr">Abbrechen</button></div>`);
    if ($('#dWarte')) $('#dWarte').onclick = () => {
      if (T.alter === 'mini') { g.wartelist = true; this.zu(); return; }
      const schaetz = this.schaetzung(g);
      this.zeig(`<h2>Wartezeit nennen</h2><p>Wie lange wird es ungefähr dauern?</p><div class="reihe">${[5, 10, 15, 20, 30].map(m => `<button class="knopf" data-m="${m}">${m} Min.</button>`).join('')}</div>`);
      $$('[data-m]').forEach(b => b.onclick = () => { const m = +b.dataset.m; g.wartelist = true; g.wartezeitGenannt = Math.abs(m - schaetz) <= 10 ? m : 0; this.zu(); meldung(g.name + ' steht auf der Warteliste.', 'wecker'); });
    };
    const an = $('#dAnders'); if (an) an.onclick = () => { const R = andere[0]; g.revier = R.id; g.meins = istMeinRevier(R.id); const p = warteplatz(R.id); g.pfad = weg(g.x, g.y, p[0], p[1]); g.zustand = 'kommt'; T.auswahl = null; this.zu(); meldung(g.name + ' geht in ' + R.name + '.', 'haus'); };
    $('#dWeg').onclick = () => { T.stats.weggeschickt++; g.zustand = 'geht'; const U = KARTEN.umgebung; g.pfad = weg(g.x, g.y, U.strassenpunkt[0], U.strassenpunkt[1] + 10); T.auswahl = null; this.zu(); };
    $('#dAbbr').onclick = () => this.zu();
  },
  // B-010: Schicht: ein Dialog für alle wartenden Gruppen ohne Tisch
  keinPlatzSchicht(gs) {
    this.zeig(`<h2>${IMG('ui/frage', 'ico')} Gerade sind alle Tische besetzt.</h2><p>${gs.length === 1 ? '1 Gruppe wartet.' : gs.length + ' Gruppen warten.'}</p>
      <div class="spalte"><button class="knopf grau" id="dWeg">Gäste freundlich wegschicken</button><button class="knopf gruen" id="dAbbr">Warten lassen</button></div>`);
    $('#dWeg').onclick = () => { const U = KARTEN.umgebung; for (const g of gs) { if (g.tisch || g.zustand === 'geht') continue; T.stats.weggeschickt++; g.zustand = 'geht'; g.pfad = weg(g.x, g.y, U.strassenpunkt[0], U.strassenpunkt[1] + 10); } T.auswahl = null; this.zu(); };
    $('#dAbbr').onclick = () => this.zu();
  },
  schaetzung(g) { const essen = T.gruppen.filter(x => x.revier === g.revier && ['isst', 'zahlen'].includes(x.zustand)).length; return essen ? 5 : T.gruppen.some(x => x.revier === g.revier && x.zustand === 'wartetEssen') ? 15 : 25; },
  kuchenBacken() {
    const V = T.K.vitrine;
    const d = this.zeig(`<h2>${IMG('essen/torte_schwarzwald', 'ico')} Kuchen backen</h2><p class="klein">Ab Mittel backst du alle ${KUCHEN_BACKEN_ALLE[T.diffId]} Tage selbst. Ein Kuchen hält ${KUCHEN_HALTBAR_TAGE} Tage.</p>
      <div class="liste">${Object.entries(KUCHEN).map(([id, n]) => `<div class="zeile"><span class="dehn">${n}</span><span>${V[id].stk} / ${KUCHEN_STUECKE} Stück</span><button class="knopf klein gruen" data-back="${id}">Backen</button></div>`).join('')}</div><button class="knopf grau" id="kZu">Schließen</button>`);
    $('#kZu').onclick = () => this.zu();
    $$('[data-back]', d).forEach(b => b.onclick = () => {
      const id = b.dataset.back; this.zu();
      const bildK = { schwarzwald: 'torte_schwarzwald', kaese: 'kaesekuchen', linzer: 'linzer' }[id];
      Kochen.oeffne({ titel: KUCHEN[id] + ' backen', unter: 'für die Vitrine', bild: 'essen/' + bildK, dish: bildK, schritte: [{ art: 'ruehren', text: 'Teig rühren' }, { art: 'garen', text: 'Ab in den Ofen', station: 'ofen', zeit: 20 }, { art: 'stapeln', text: 'Creme und Kirschen drauf' }, { art: 'anrichten', text: 'Schön verzieren', dish: bildK }],
        fertig: () => { V[id] = { stk: KUCHEN_STUECKE, gebacken: T.K.tag }; Kochen.zu(); meldung(KUCHEN[id] + ' steht in der Vitrine.', 'herz'); Ton.spiel('erfolg'); } });
    });
  },
  ereignis(e, fertig) {
    const d = this.zeig(`<h2>${IMG(e.bild, 'ico')} ${esc(e.titel)}</h2><p>${esc(e.text)}</p><p><b>${esc(e.auftrag)}</b></p><div class="reihe">${e.wahl.map((w, i) => `<button class="knopf ${i ? 'grau' : 'gruen'}" data-w="${i}">${esc(w)}</button>`).join('')}</div>`);
    Vorlesen.sag(e.titel + '. ' + e.text);
    $$('[data-w]', d).forEach(b => b.onclick = () => { this.zu(); fertig(+b.dataset.w); });
  },
  ereignisInfo(e) { HUD.ereignis(e); Vorlesen.sag(e.titel + '. ' + e.auftrag); },
  // Gast fragt nach einer Empfehlung (User-Wunsch 28.11.2026)
  empfehlung(g, weiter) {
    const E = g.empfehlung;
    const d = this.zeig(`<h2>${IMG('ui/frage', 'ico')} Was empfiehlst du?</h2><p class="sprech-gast">„${esc(E.text)}“</p>
      <div class="empf-wahl">${E.optionen.map(id => `<button class="empf" data-empf="${id}">${IMG(speiseBild(id))}<span>${esc(GERICHT[id].name)}</span></button>`).join('')}</div>`);
    Vorlesen.sag('Was empfiehlst du? ' + E.text);
    $$('[data-empf]', d).forEach(b => b.onclick = () => { this.zu(); empfehlungGewaehlt(g, b.dataset.empf); weiter(); });
  },
  // Gast ist unzufrieden: etwas schenken (User-Wunsch 28.11.2026)
  retten(g) {
    const grund = g.abzug[g.abzug.length - 1] || 'etwas ging schief';
    const d = this.zeig(`<h2>${IMG('ui/smiley_gelb', 'ico')} Tisch ${esc(g.tisch)} ist unzufrieden</h2><p>Grund: ${esc(grund)}. Willst du es wiedergutmachen?</p>
      <div class="spalte">${GESCHENKE.map(x => `<button class="knopf ${x.kosten ? 'gruen' : ''}" data-geschenk="${x.id}">${esc(x.name)} <span class="klein">(${x.kosten ? geld(x.kosten) : 'gratis'}, +${String(x.sterne).replace('.', ',')} ★)</span></button>`).join('')}
      <button class="knopf grau klein" id="rNein">Nichts machen</button></div>`);
    $$('[data-geschenk]', d).forEach(b => b.onclick = () => { this.zu(); gastRetten(g, GESCHENKE.find(x => x.id === b.dataset.geschenk)); });
    $('#rNein').onclick = () => { this.zu(); g.gerettet = true; };
  },
};

// ---------- Tischplan: Ausschnitt der echten Karte, darauf die Tische in ihren Farben ----------
function bereichBox(kid) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const k = KARTEN[kid];
  for (const [x, y] of (k && k.poly) || []) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  // Auf den Teil mit den Tischen zuschneiden (größer im Handy), aber nicht schmaler als 2 : 1
  const ts = (KARTEN[kid].tische || []); if (ts.length) {
    let a0 = Math.min(...ts.map(t => t.x)) - 34, a1 = Math.max(...ts.map(t => t.x)) + 34, b0 = Math.min(...ts.map(t => t.y)) - 34, b1 = Math.max(...ts.map(t => t.y)) + 34;
    a0 = Math.max(x0, a0); a1 = Math.min(x1, a1); b0 = Math.max(y0, b0); b1 = Math.min(y1, b1);
    const minH = (a1 - a0) / 2; if (b1 - b0 < minH) { const m = (b0 + b1) / 2; b0 = Math.max(y0, m - minH / 2); b1 = Math.min(y1, b0 + minH); b0 = Math.max(y0, b1 - minH); }
    x0 = a0; x1 = a1; y0 = b0; y1 = b1;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function bereichBild(rid) {
  WELT.planBilder = WELT.planBilder && WELT.planBilder.karte === WELT.karte ? WELT.planBilder : { karte: WELT.karte };
  if (WELT.planBilder[rid] != null) return WELT.planBilder[rid];
  const b = bereichBox(rid), f = Math.min(2, 520 / b.w), cv = document.createElement('canvas'); cv.width = Math.round(b.w * f); cv.height = Math.round(b.h * f);
  try { cv.getContext('2d').drawImage(WELT.karte, b.x * SK, b.y * SK, b.w * SK, b.h * SK, 0, 0, cv.width, cv.height); WELT.planBilder[rid] = cv.toDataURL('image/jpeg', 0.82); } catch (e) { WELT.planBilder[rid] = ''; }
  return WELT.planBilder[rid];
}
function tischplanHtml(rid) {
  if (!rid) return '<p>Noch keine Tische.</p>';
  const b = bereichBox(rid), farbe = { frei: 'gruen', besetzt: 'blau', reserviert: 'lila', schmutzig: 'grau', hilfe: 'gelb' };
  const pc = (v, l) => (v / l * 100).toFixed(2) + '%';
  const tische = WELT.tische.filter(t => t.karte === rid).map(t => {
    let x0, y0, x1, y1;
    if (t.art === 'bubble') { x0 = t.x - t.r; x1 = t.x + t.r; y0 = t.y - t.r; y1 = t.y + t.r; }
    else if (t.rect) ({ x0, y0, x1, y1 } = t.rect);
    else { const bb = tischBox(t); [x0, y0, x1, y1] = bb; }
    const r = tischReserviertFuer(t), rund = t.art === 'bubble' || t.art === 'raute' || !!t.rund || (t.art === 'marmor' && (t.teile || []).length < 2);
    return `<button class="tp-tisch ${farbe[tischFarbe(t)]} ${rund ? 'rund' : ''}" data-tinfo="${t.id}" style="left:${pc(x0 - 3 - b.x, b.w)};top:${pc(y0 - 3 - b.y, b.h)};width:${pc(x1 - x0 + 6, b.w)};height:${pc(y1 - y0 + 6, b.h)}"><b>${t.id}</b>${t.plaetze <= 2 && !r ? '' : `<span>${t.plaetze}${r ? ' · ' + uhrText(r.uhr) : ''}</span>`}</button>`;   // B-050: kleine Tische nur „P5“
  }).join('');
  return `<div class="tp-karte" style="aspect-ratio:${b.w} / ${b.h};background-image:url(${bereichBild(rid)})">${tische}</div>`;
}
