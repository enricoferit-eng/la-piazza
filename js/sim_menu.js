'use strict';
// Die drei Spielarten als große Karten (Start und Eltern-Bereich). aktiv = gewählte, null = noch keine
function spielartKarten(aktiv) {
  const bild = { mini: 'ui/kochmuetze', junior: 'ui/block', profi: 'ui/haus' };
  return `<div class="spielarten">${Object.entries(ALTERSGRUPPEN).map(([k, a]) => `<button class="spielart sa-${k} ${aktiv === k ? 'an' : ''}" data-a="${k}">${IMG(bild[k])}<b>${a.name}</b><span>${a.kurz}</span><i>${a.alter} ${/^ab /.test(a.alter) ? 'Jahren' : 'Jahre'}</i></button>`).join('')}</div>`;
}
// Menüs und Fenster (Konzept Abschnitt 13), übernommen aus dem Aufbau des Rohlings: Konten, Reiterleiste Laden · Start · Mehr,
// Eltern-Bereich, Ton, Pause – ohne Garderobe, mit Upgrade-Laden statt Joker und Kostümen.
const FIGUREN_WAHL = ['kellner', 'kellnerin'];   // Junge oder Mädchen
const NAMEN_VORSCHLAG = ['Pizzablitz', 'Nudelkönig', 'Tortenfee', 'Flinker Fuchs', 'Käsekünstler', 'Espressostar', 'Waffelheld', 'Tellerprofi', 'Sternekoch', 'Basilikum', 'Zitronenflitzer', 'Raclette-Ritter'];
const Menue = {
  tab: 'start',
  zeig(html, cls = '') { const m = $('#menue'); m.className = 'menue ' + cls; m.innerHTML = html; m.hidden = false; SPIEL.ansicht = 'menu'; return m; },
  zu() { $('#menue').hidden = true; },
  fenster(html, cls = '') { const f = $('#fenster'); f.innerHTML = `<div class="karte ${cls}">${html}</div>`; f.hidden = false; return f; },
  fensterZu() { $('#fenster').hidden = true; },
  // Hintergründe wie in echt (aus den Fotos): je Karriere ein eigener Raum
  hintergrund(rolle) {
    const s = heutigeSaison();
    const b = rolle === 'koch' ? 'hg_mosaik' : rolle === 'manager' ? 'hg_cafe' : rolle === 'kellner' ? 'hg_piazza' : s === 'winter' ? 'hg_bubbles' : s === 'sommer' ? 'hg_garten_sommer' : 'hg_piazza';
    return `<div class="hg" style="background-image:url(assets/piazza/boden/${b}.jpg)"></div>`;
  },
  // Ein Schritt mit Nonna: eine Frage pro Bildschirm
  schritt(text, inhalt, zurueck) {
    const m = this.zeig(this.hintergrund() + `<div class="schritt">${zurueck ? '<button class="rund zurueck-oben" id="sZur">‹</button>' : ''}<div class="nonna-reihe"><img src="${RESTAURANT.maskottchenBild}" alt=""><div class="sprech">${esc(text)}</div></div><div class="schritt-inhalt">${inhalt}</div></div>`, 'voll');
    Vorlesen.sag(text, true);
    if (zurueck) $('#sZur').onclick = () => { Ton.spiel('tipp'); zurueck(); };
    return m;
  },

  // ---------- Erster Start ----------
  helferSchule(i = 0) {
    const s = RESTAURANT.geschichte;
    this.schritt(s[i], `<button class="knopf gruen gross" id="weiter">${i < s.length - 1 ? 'Weiter' : 'Los geht’s'}</button>`, i ? () => this.helferSchule(i - 1) : null);
    $('#weiter').onclick = () => { Ton.init(); Ton.spiel('tipp'); if (i < s.length - 1) this.helferSchule(i + 1); else { EIN.erstStart = false; speichereEin(); this.kontoFrage(); } };
  },
  kontoFrage() { this.sofort(); },   // Wartezeit-Spiel: keine Spielerauswahl mehr
  kontoFrageAlt() {
    const karten = alleProfile();
    if (karten.length) {
      this.schritt('Schön, dich zu sehen! Wer spielt heute?', `<div class="profile">${karten.map(p => `<button class="profil" data-p="${p.id}">${IMG('fig/' + p.figur)}<b>${esc(p.name)}</b></button>`).join('')}<button class="profil neu" id="neuP"><span class="plus">+</span><b>Jemand Neues</b></button></div>`);
      $$('[data-p]').forEach(b => b.onclick = () => { SPIEL.profil = alleProfile().find(p => p.id === b.dataset.p); profilSpeichern(); this.uebermenue(); });
      $('#neuP').onclick = () => this.kontoArt();
      return;
    }
    this.kontoArt();
  },
  kontoArt() {
    this.schritt('Möchtest du einfach losspielen oder ein Konto anlegen? Mit Konto kannst du später auf einem anderen Gerät weiterspielen.',
      `<div class="spalte breit"><button class="knopf gruen gross" id="gast">Einfach losspielen</button><button class="knopf gross" id="neu">Konto anlegen</button><button class="knopf grau" id="code">Ich habe schon ein Konto</button></div>`, alleProfile().length ? () => this.kontoFrage() : null);
    $('#gast').onclick = () => { Ton.spiel('tipp'); this.neu = { gast: true }; this.frageFigur(); };
    $('#neu').onclick = () => { Ton.spiel('tipp'); this.neu = { gast: false }; this.frageFigur(); };
    $('#code').onclick = () => this.anmelden();
  },
  frageFigur() {
    this.schritt('Bist du ein Junge oder ein Mädchen?', `<div class="zwei">${[['kellner', 'Junge'], ['kellnerin', 'Mädchen']].map(([f, n]) => `<button class="figkarte" data-f="${f}">${IMG('fig/' + f)}<b>${n}</b></button>`).join('')}</div>`, () => this.kontoArt());
    $$('[data-f]').forEach(b => b.onclick = () => { Ton.spiel('tipp'); this.neu.figur = b.dataset.f; this.frageAlter(); });
  },
  frageAlter() {
    this.schritt('Wie willst du spielen?', spielartKarten(null), () => this.frageFigur());
    $$('[data-a]').forEach(b => b.onclick = () => { Ton.spiel('tipp'); this.neu.alter = b.dataset.a; if (this.neu.gast) this.kontoFertig(); else this.frageName(); });
  },
  frageName() {
    const vorschlag = wahl(NAMEN_VORSCHLAG);
    this.schritt('Wie soll ich dich nennen? Denk dir einen Fantasienamen aus, keinen echten Namen.', `<input id="nm" class="gross-eingabe" maxlength="16" placeholder="${esc(vorschlag)}" value="${esc(this.neu.name || '')}"><div class="reihe"><button class="knopf grau" id="vor">Vorschlag: ${esc(vorschlag)}</button><button class="knopf gruen gross" id="ok">Weiter</button></div>`, () => this.frageAlter());
    $('#vor').onclick = () => { $('#nm').value = vorschlag; };
    $('#ok').onclick = () => { const n = $('#nm').value.trim() || vorschlag; if (!nameOk(n)) { HUD.toast('Bitte einen anderen Namen (2–16 Zeichen, nett).', 'ausruf'); return; } this.neu.name = n; this.kontoFertig(); };
  },
  kontoFertig() {
    const N = this.neu; SPIEL.profil = neuesProfil(N.gast ? 'Gast' : N.name, N.figur, N.alter, N.gast); profilSpeichern();
    if (N.gast) { this.uebermenue(); return; }
    const p = SPIEL.profil;
    this.schritt('Dein Konto ist fertig! Hier sind deine zwei Codes. Zeig sie deinen Eltern und schreibt sie auf.', `<div class="karte codes"><p>Login-Code<br><b class="code">${p.login}</b></p><p class="klein">Damit meldest du dich auf einem anderen Gerät an.</p><p>Geheim-Code<br><b class="code">${p.geheim}</b></p><p class="klein">Damit kann man das Konto löschen.</p></div><button class="knopf gruen gross" id="ok">Aufgeschrieben</button>`);
    $('#ok').onclick = () => this.uebermenue();
  },
  anmelden() {
    this.schritt('Gib deinen 6-stelligen Login-Code ein.', `<input class="code gross-eingabe" id="lc" inputmode="numeric" maxlength="6" placeholder="000000"><button class="knopf gruen gross" id="los">Anmelden</button><p class="klein hell">${RESTAURANT.server ? '' : 'Ohne Konten-Server findet der Code nur Konten auf diesem Gerät.'}</p>`, () => this.kontoArt());
    $('#los').onclick = () => { const c = $('#lc').value.trim(), p = alleProfile().find(p => p.login === c); if (!p) { HUD.toast('Kein Konto mit diesem Code gefunden.', 'ausruf'); return; } SPIEL.profil = p; profilSpeichern(); this.uebermenue(); };
  },

  // ---------- Übermenü: deine Karrieren ----------
  // Wartezeit-Spiel (16.12.2026): oben nur noch der Knopf für die Einstellungen. Kein Konto, keine Spielstände, keine Jahreszeit.
  kopf(k) {
    return `<div class="kopfzeile"><span class="dehn"></span><button class="rund" id="mehrK" title="Einstellungen" aria-label="Einstellungen">${IMG('ui/zahnrad')}</button></div>`;
  },
  kopfKnoepfe(m) {
    if ($('#mehrK')) $('#mehrK').onclick = () => { Ton.spiel('tipp'); this.mehr(); };
  },
  // Sofort spielen (16.12.2026): Beim ersten Öffnen wird still ein Spielstand auf diesem Gerät angelegt, dann geht es direkt los.
  sofort() {
    let p = SPIEL.profil;
    if (!p) { const aktiv = Speicher.lies('aktiv', null), alle = alleProfile(); p = alle.find(x => x.id === aktiv) || alle[0] || null; }
    if (!p) p = neuesProfil('Gast', wahl(['kellner', 'kellnerin']), 'junior', true);
    SPIEL.profil = p;
    const k = p.karrieren.find(x => x.rolle === 'manager') || karriereAnlegen('manager');
    karriereWaehlen(k); profilSpeichern();
    this.start('start');
  },
  uebermenue() { this.sofort(); },
  uebermenueAlt() {
    const p = SPIEL.profil; if (!p) return this.kontoFrage();
    Ton.musik(heutigeSaison() === 'winter' ? 'musik_winter' : 'musik_sommer');
    SPIEL.karriereId = null;
    const karten = p.karrieren.map(k => `<button class="karriere" data-k="${k.id}">${IMG(ROLLEN_BILD[k.rolle])}<b>${ROLLEN[k.rolle]}</b><span>Level ${levelVon(k)}</span><span>${k.schichten || 0} ${k.schichten === 1 ? 'Schicht' : 'Schichten'}</span><span>${k.rekord ? 'Rekord: ' + '★'.repeat(k.rekord) : 'Noch keine Schicht'}</span></button>`).join('');
    const m = this.zeig(this.hintergrund() + this.kopf(null) + `<div class="seite"><div class="startseite"><img class="logo klein" src="${RESTAURANT.logo}" alt="${esc(RESTAURANT.name)}"><h2 class="titel">${p.karrieren.length ? 'Deine Spielstände' : 'Fang dein erstes Restaurant an'}</h2><button class="knopf grau klein" id="wechselSp">${IMG('ui/haus', 'inl')} Anderer Spieler</button><div class="karrieren">${karten}<button class="karriere neu" id="neuK"><span class="plus">+</span><b>Neuer Spielstand</b><span>ganz von vorn anfangen</span></button></div></div></div>`, 'voll');
    this.kopfKnoepfe(m);
    $$('[data-k]', m).forEach(b => b.onclick = () => { Ton.spiel('tipp'); karriereWaehlen(p.karrieren.find(k => k.id === b.dataset.k)); profilSpeichern(); this.start('start'); });
    $('#neuK').onclick = () => this.neueKarriere();
    $('#wechselSp').onclick = () => { SPIEL.profil = null; Speicher.weg('aktiv'); this.kontoFrage(); };
    if (!p.karrieren.length) { Vorlesen.sag('Wähle deine erste Karriere.', true); this.neueKarriere(); }
  },
  neueKarriere() {
    const p = SPIEL.profil, rollen = ALTERSGRUPPEN[p.alter].karrieren;
    if (rollen.length === 1) { this.schritt('Du wirst Chef vom La Piazza! Du fängst ganz klein und allein an und baust dein Restaurant Schritt für Schritt auf.', `<button class="knopf gruen gross" id="losK">Los geht’s</button>`, () => this.uebermenue()); $('#losK').onclick = () => { Ton.spiel('erfolg'); karriereAnlegen(rollen[0]); this.start('start'); }; return; }
    this.schritt('Was möchtest du werden? Du kannst später noch weitere Karrieren anlegen.', `<div class="rollen">${rollen.map(r => `<button class="rolle" data-r="${r}">${IMG(ROLLEN_BILD[r])}<b>${ROLLEN[r]}</b><span>${ROLLEN_TEXT[r]}</span></button>`).join('')}</div>`, () => this.uebermenue());
    $$('[data-r]').forEach(b => b.onclick = () => { Ton.spiel('erfolg'); karriereAnlegen(b.dataset.r); this.start('start'); });
  },

  // ---------- Eine Karriere: Laden · Start · Mehr ----------
  start(tab) {
    if (tab) this.tab = tab; if (this.tab === 'laden') this.tab = 'start';   // Laden gibt es im Schicht-Spiel nicht mehr
    const p = SPIEL.profil; if (!p) return this.kontoFrage();
    const k = K(); if (!k) return this.uebermenue();
    const mini = p.alter === 'mini';
    Ton.musik(heutigeSaison() === 'winter' ? 'musik_winter' : 'musik_sommer');
    // Wartezeit-Spiel (16.12.2026): Logo, ein Satz, großer Knopf, darunter die Spardose mit dem nächsten Ausbau. Kein Level, kein Rekord.
    const erste = !(k.schichten || 0);
    const satz = erste ? 'Du wartest aufs Essen? Spiel eine Schicht in La Piazza, bis es kommt. Ist das Essen da, macht Luigi den Rest.'
      : 'Schön, dass du da bist! Eine Schicht dauert etwa ' + Math.round(SCHICHT.dauer.normal / 60) + ' Minuten.';
    const inhalt = `<div class="startseite"><img class="logo klein" src="${RESTAURANT.logo}" alt="${esc(RESTAURANT.name)}">
      <div class="nonna-zeile">${IMG('fig/nonna')}<p>${esc(satz)}</p></div>
      <button class="knopf gruen riesig" id="spielen">${IMG('ui/play', 'inl')} SCHICHT STARTEN</button>
      ${erste ? '' : (() => { const li = levelInfo(k); return `<div class="start-level"><b>Level ${levelVon(k)}</b><div class="levelbalken"><i style="width:${Math.round(li.anteil * 100)}%"></i><span>${esc(li.text)}</span></div></div>`; })() + ausbauHtml(k)}
      ${mini ? `<p class="klein mitte">${esc(ALTERSGRUPPEN.mini.kurz)}</p>` : ''}</div>`;
    const leiste = '';
    const m = this.zeig(this.hintergrund(k.rolle) + this.kopf(k) + `<div class="seite">${inhalt}</div>` + leiste, 'voll');
    ausbauKnoepfe(m, k, () => this.start());
    this.kopfKnoepfe(m);
    $$('[data-tab]', m).forEach(b => b.onclick = () => { Ton.spiel('tipp'); this.start(b.dataset.tab); });
    const sp = $('#spielen'); if (sp) sp.onclick = () => { Ton.init(); Ton.spiel('tipp'); if (Eltern.gesperrt()) return; this.schichtWahl(); };
    const ml = $('#miniLaden'); if (ml) ml.onclick = () => this.ladenFenster();
    const ao = $('#albumOeffnen'); if (ao) ao.onclick = () => { Ton.spiel('tipp'); const auf = () => { const f = this.fenster(albumHtml(k) + '<button class="knopf grau" id="alZu">Schließen</button>', 'breit'); $('#alZu').onclick = () => this.fensterZu(); albumKnoepfe(f, auf); }; auf(); };
    const po = $('#passOeffnen'); if (po) po.onclick = () => { Ton.spiel('tipp'); const f = this.fenster(passHtml(k) + '<button class="knopf grau" id="paZu">Schließen</button>', 'breit'); $('#paZu').onclick = () => this.fensterZu(); };
    this.mehrKnoepfe(m);
    ladenKnoepfe(m, k, () => this.start());
    let sx = null; m.onpointerdown = e => { sx = e.clientX; }; m.onpointerup = e => { if (sx == null || mini) return; const d = e.clientX - sx; sx = null; if (Math.abs(d) > 90 && !e.target.closest('input')) { const o = ['start', 'mehr'], i = o.indexOf(this.tab); const n = o[klemm(i + (d < 0 ? 1 : -1), 0, 1)]; if (n !== this.tab) this.start(n); } };
  },
  mehrHtml(inKarriere) {
    const p = SPIEL.profil;
    return `<div class="mehrseite">${[['spielart', 'Spielart: ' + ALTERSGRUPPEN[p.alter].name, 'fig/' + p.figur], ['ton', 'Ton', 'ui/ton'], ['anzeige', 'Große Schrift: ' + (EIN.textGross ? 'an' : 'aus'), 'ui/zahnrad'], ['rezeptbuch', 'Rezeptbuch', 'ui/kochmuetze'], ['hilfe', 'Hilfe', 'ui/frage'], ['eltern', 'Eltern', 'ui/schloss'], ['loeschenK', 'Neu anfangen', 'ui/ausruf']].map(t => `<button class="kachel" data-m="${t[0]}">${IMG(t[2])}<span>${t[1]}</span></button>`).join('')}</div>`;
  },
  mehrKnoepfe(m) {
    $$('[data-m]', m).forEach(b => b.onclick = () => { const w = b.dataset.m; Ton.spiel('tipp'); ({ konto: () => this.konto(), spielart: () => this.spielart(), ton: () => this.ton(), eltern: () => this.eltern(), rezeptbuch: () => this.rezeptbuch(), hilfe: () => this.hilfe(), saison: () => this.saison(), anzeige: () => { EIN.textGross = !EIN.textGross; speichereEin(); document.body.classList.toggle('gross', EIN.textGross); document.documentElement.classList.toggle('gross', EIN.textGross); HUD.toast(EIN.textGross ? 'Große Schrift an' : 'Normale Schrift', 'zahnrad'); $('span', b).textContent = 'Große Schrift: ' + (EIN.textGross ? 'an' : 'aus'); }, wechseln: () => { this.fensterZu(); SPIEL.profil = null; this.kontoFrage(); }, loeschenK: () => this.karriereLoeschen() })[w](); });
  },
  mehr() { const f = this.fenster(`<h2>${IMG('ui/zahnrad', 'ico')} Einstellungen</h2>${this.mehrHtml(false)}<button class="knopf grau" id="mz">Schließen</button>`, 'breit'); this.mehrKnoepfe(f); $('#mz').onclick = () => this.fensterZu(); },
  karriereLoeschen() {
    const k = K(); if (!k) return;
    const f = this.fenster(`<h2>Neu anfangen?</h2><p>Dein La Piazza mit ${ausbauZahl(k)} Ausbauten und ${geld(k.spardose || 0)} in der Spardose wird gelöscht.</p><p class="klein">Das geht nicht rückgängig.</p><div class="reihe"><button class="knopf grau" id="lAb">Abbrechen</button><button class="knopf rot" id="lOk">Neu anfangen</button></div>`);
    $('#lAb').onclick = () => this.fensterZu();
    $('#lOk').onclick = () => { SPIEL.profil.karrieren = SPIEL.profil.karrieren.filter(x => x !== k); profilSpeichern(); this.fensterZu(); this.sofort(); };
  },
  // Spielart (Einfach · Mittel · Schwer) direkt in den Einstellungen (16.12.2026)
  spielart() {
    const p = SPIEL.profil;
    const f = this.fenster(`<h2>Spielart</h2>${EIN.eltern.sperre ? '<p class="klein">Von den Eltern gesperrt.</p>' : spielartKarten(p.alter)}<button class="knopf gruen" id="saZu">Fertig</button>`, 'breit');
    $$('[data-a]', f).forEach(b => b.onclick = () => { p.alter = b.dataset.a; profilSpeichern(); Ton.spiel('tipp'); this.spielart(); });
    $('#saZu').onclick = () => { this.fensterZu(); if (!T) this.start(); };
  },
  ladenFenster() { const k = K(); const f = this.fenster(`<h2>${IMG('ui/tasche', 'ico')} Laden</h2>${ladenHtml(k)}<button class="knopf grau" id="lz">Schließen</button>`, 'breit'); $('#lz').onclick = () => { this.fensterZu(); this.start(); }; ladenKnoepfe(f, k, () => this.ladenFenster()); },

  // ---------- Schicht (16.12.2026): eine feste Länge, kein Auswahlfenster, es geht sofort los ----------
  schichtWahl() {
    if (Eltern.gesperrt()) return;   // Spielzeit-Limit gilt vor jedem Schichtstart, auch bei „Noch eine Schicht“
    { const w = weltBilder(heutigeSaison()); if (!w.fertig) { $('#laden').hidden = false; Promise.race([w, new Promise(r => setTimeout(r, 15000))]).then(() => { w.fertig = true; $('#laden').hidden = true; this.schichtWahl(); }); return; } }   // B-039: höchstens 15 Sekunden   // B-008: Bilder der Spielwelt (auch einer neuen Jahreszeit) erst fertig laden
    const k = K(); baueWelt(heutigeSaison()); baueGerichte();
    const erste = !(k.schichten || 0);
    this.fensterZu(); this.zu();
    tagStarten({ reviere: ['piazza'], schicht: schichtDaten('normal'), aufgaben: [] });
    if (erste) { meldung('Tippe die Gäste an, nimm die Bestellung auf und bring ihnen das Essen.', 'herz'); Vorlesen.sag('Deine erste Schicht!'); }
  },
  // Feierabend (16.12.2026): Sterne, ein Satz, Einnahmen, Lieblingsgast, dann die Spardose mit dem Ausbau.
  // Kein Rekord, kein Level, kein „Schaffst du …?“. Der große Knopf heißt „Fertig“.
  schichtEnde(r) {
    Ton.spiel('erfolg');
    const sterne = [1, 2, 3, 4, 5].map(i => `<span class="st ${i <= r.sterne ? 'an' : ''}" style="animation-delay:${0.2 + i * 0.4}s">★</span>`).join('');
    for (let i = 1; i <= r.sterne; i++) setTimeout(() => Ton.spiel('pling', 0.5 + i * 0.1), 200 + i * 400);
    const B = r.besonders && (r.besonders.status === 'gut' || r.besonders.status === 'schlecht') ? besDef(r.besonders.id) : null;
    const L = r.lieblingsgast, k = K();
    const zeig = () => {
      const f = this.fenster(`<h2>${IMG('ui/pokal', 'ico')} Feierabend!</h2>
        <div class="sterne-gross schicht-sterne">${sterne}</div>
        <p class="schicht-satz">${esc(r.satz)}</p>
        ${r.luigi ? `<div class="nonna-zeile">${IMG('fig/koch')}<p>Luigi hat die Schicht für dich zu Ende gebracht. Guten Appetit!</p></div>` : ''}
        ${r.gaeste ? `<div class="reihe zahlen"><div>${(a => a >= 0.6 ? IMG('ui/smiley_gruen', 'mini') : a >= 0.3 ? IMG('ui/smiley_gelb', 'mini') : IMG('ui/smiley_gelb', 'mini neutral'))(r.gluecklich / r.gaeste)}<b>${r.gluecklich} von ${r.gaeste}</b><span>Gäste glücklich</span></div><div>${IMG('ui/muenze', 'mini')}<b>${geld(r.einnahmen)}</b><span>Einnahmen</span></div></div>` : ''}
        ${L ? `<div class="lieblingsgast">${IMG('fig/' + L.fig)}<div><b>Lieblingsgast: ${esc(L.name)}</b><span>„${esc(L.spruch)}“</span></div></div>` : ''}
        ${B ? `<div class="tagesziel">${esc(r.besonders.status === 'gut' ? B.gut : B.schlecht)}</div>` : ''}
        ${ausbauHtml(k)}
        <div class="spalte se-knoepfe"><button class="knopf gruen gross" id="seFertig">Fertig</button><button class="knopf grau klein" id="seNoch">Noch eine Schicht</button></div>`, 'breit');
      ausbauKnoepfe(f, k, zeig);
      $('#seNoch').onclick = () => { this.fensterZu(); T = null; this.start('start'); this.schichtWahl(); };
      $('#seFertig').onclick = () => { this.fensterZu(); T = null; this.start('start'); };
    };
    zeig();
    Vorlesen.sag('Feierabend! ' + r.satz);
  },

  // ---------- Morgen-Briefing ----------
  briefing() {
    const p = SPIEL.profil, k = K(), rolle = k.rolle;
    const saison = heutigeSaison(); baueWelt(saison); baueGerichte();
    const stufe = k.stufe, alter = p.alter, diff = schwierigkeitVon(k);
    const ersterTag = !k.tutorialFertig;
    let wahl = '';
    let reviere = [], kueche = null;
    const freie = Object.values(WELT.reviere).filter(R => !R.zu && R.frei <= stufe);
    if (rolle === 'kellner') {
      const anzahl = stufe >= 5 ? 99 : stufe >= 4 ? 2 : 1;
      reviere = ersterTag ? ['piazza'] : (this.letzteReviere || []).filter(r => freie.some(R => R.id === r)).slice(0, anzahl);
      if (!reviere.length) reviere = [freie[freie.length - 1].id];
      if (anzahl >= 99) reviere = freie.map(R => R.id);
      if (!ersterTag && freie.length > 1 && anzahl < 99) wahl = `<p><b>Dein Revier heute${anzahl > 1 ? ' (2 wählen)' : ''}:</b></p><div class="reihe">${freie.map(R => `<button class="knopf ${reviere.includes(R.id) ? 'gruen' : 'grau'}" data-rv="${R.id}">${esc(R.name)}</button>`).join('')}</div>`;
      this.briefingWahl = { reviere, anzahl };
    }
    if (rolle === 'koch') {
      const kues = KUECHE_VON_STUFE[Math.min(5, stufe)].filter(x => x !== 'raclette' || saison === 'winter');
      kueche = ersterTag ? 'og' : (kues.includes(this.letzteKueche) ? this.letzteKueche : kues[kues.length - 1]);
      if (!ersterTag && kues.length > 1) wahl = `<p><b>Wo arbeitest du heute?</b></p><div class="reihe">${kues.map(x => `<button class="knopf ${kueche === x ? 'gruen' : 'grau'}" data-ku="${x}">${KUECHEN[x].name}</button>`).join('')}</div>`;
      if (stufe >= 5 && !ersterTag) wahl += `<p><b>Tageskarte:</b> Wähle 3 Tagesgerichte (+10 % Gäste).</p><div class="tk">${SPEISEN.filter(d => !d.saison || d.saison === saison).map(d => `<button class="chip" data-tk="${d.id}">${IMG(speiseBild(d.id), 'inl')} ${d.name}</button>`).join('')}</div>`;
      this.briefingWahl = { kueche, tagesKarte: [] };
    }
    if (rolle === 'manager') this.briefingWahl = {};
    const g = (GESCHICHTE[rolle][stufe - 1] || []).find(x => x.tag === k.stufenTag);
    const tipp = wahlFest(['Tippe bis zu 3 Ziele nacheinander an, deine Figur merkt sie sich.', 'Fertige Teller werden nach 30 Sekunden lauwarm.', 'Ist ein Tisch unzufrieden, geh hin und schenk ihm etwas.', 'Manche Gäste fragen, was du empfiehlst. Hör gut zu!', 'Grün heißt fertig. Wartest du zu lange, brennt es an.', 'Ist es voll, schick Gäste freundlich in einen anderen Bereich.'], k.tag);
    const wetter = saison === 'winter' ? 'Winter: Die Bubbles im Garten sind offen.' : saison === 'sommer' ? 'Sommer: Der Garten ist offen.' : 'Der Garten hat gerade zu.';
    // 1 Tagesziel mit Belohnung, morgens gezogen (User-Wunsch 28.11.2026)
    this.briefingWahl.aufgaben = ersterTag ? [] : tagesZielZiehen(rolle, diff, alter);
    const ziel = this.briefingWahl.aufgaben[0];
    const f = this.fenster(`<h2>${IMG('ui/kalender', 'ico')} Tag ${k.tag}</h2><p class="klein mitte">Monat ${k.woche} · Tag ${k.wochentag + 1} von ${MONAT_TAGE}${k.wochentag + 1 === MONAT_TAGE && rolle === 'manager' && alter !== 'mini' ? ' · heute Abend ist Monatsabrechnung' : ''}</p>
      ${ersterTag ? `<div class="nonna-zeile">${IMG('fig/nonna')}<p>Dein erster Tag! Heute kommen nur ${TUTORIAL_GAESTE} Gäste, und ich zeige dir alles.</p></div>` : ''}
      ${g ? `<div class="geschichte"><b>${esc(g.titel)}</b><br>${esc(g.text)}</div>` : ''}
      ${ziel ? `<div class="tagesziel"><b>Dein Ziel heute:</b> ${esc(ziel.text)}<br><span class="klein">Geschafft = +${geld(ZIEL_BELOHNUNG.geld)} und +${ZIEL_BELOHNUNG.sterne} ★. Nicht geschafft = nicht schlimm.</span></div>` : ''}
      <p>${wetter}</p>${wahl}
      <p class="klein">Tipp: ${tipp}</p>
      ${diff === 'schwer' && rolle === 'koch' && !ersterTag ? '<p class="klein"><b>Schwer:</b> 30 Sekunden Vorbereitung vor der Öffnung.</p>' : ''}
      <div class="reihe"><button class="knopf grau" id="bZur">Zurück</button><button class="knopf gruen gross" id="bLos">Los</button></div>`, 'breit');
    $$('[data-rv]', f).forEach(b => b.onclick = () => { const W = this.briefingWahl, id = b.dataset.rv; if (W.anzahl === 1) W.reviere = [id]; else { const i = W.reviere.indexOf(id); if (i >= 0) W.reviere.splice(i, 1); else { W.reviere.push(id); if (W.reviere.length > W.anzahl) W.reviere.shift(); } } $$('[data-rv]', f).forEach(x => x.className = 'knopf ' + (W.reviere.includes(x.dataset.rv) ? 'gruen' : 'grau')); });
    $$('[data-ku]', f).forEach(b => b.onclick = () => { this.briefingWahl.kueche = b.dataset.ku; $$('[data-ku]', f).forEach(x => x.className = 'knopf ' + (x.dataset.ku === b.dataset.ku ? 'gruen' : 'grau')); });
    $$('[data-tk]', f).forEach(b => b.onclick = () => { const l = this.briefingWahl.tagesKarte, id = b.dataset.tk, i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else if (l.length < 3) l.push(id); b.classList.toggle('an', l.includes(id)); });
    $('#bZur').onclick = () => this.fensterZu();
    $('#bLos').onclick = () => {
      const W = this.briefingWahl; this.fensterZu(); this.zu();
      if (rolle === 'kellner') this.letzteReviere = W.reviere;
      if (rolle === 'koch') this.letzteKueche = W.kueche;
      const starte = unvorb => tagStarten({ reviere: W.reviere, kueche: W.kueche, aufgaben: W.aufgaben, tagesKarte: W.tagesKarte && W.tagesKarte.length === 3 ? W.tagesKarte : null, unvorbereitet: unvorb });
      if (diff === 'schwer' && rolle === 'koch' && !ersterTag) this.vorbereitung(starte); else starte(false);
    };
  },
  vorbereitung(starte) {
    const aufg = [{ g: 'tipp', text: 'Pizzateig portionieren' }, { g: 'wisch', text: 'Salat waschen' }, { g: 'halten', text: 'Kaffeebohnen nachfüllen' }];
    let i = 0, ende = Date.now() + 30000;
    const weiter = () => { if (i >= aufg.length || Date.now() > ende) { starte(i < aufg.length); return; } Zubereitung.geste(aufg[i], ok => { if (ok) i++; else { starte(true); return; } weiter(); }); };
    T = { vorbereitung: true, alter: SPIEL.profil.alter, diffId: 'schwer', diff: SCHWIERIGKEIT.schwer, K: K(), stats: neueStats() };
    weiter();
  },

  // ---------- Feierabend, Zahltag ----------
  feierabend(b) {
    Ton.spiel('erfolg'); Ton.tempo(1);
    const sterne = '★'.repeat(Math.round(b.sterne)) + '☆'.repeat(5 - Math.round(b.sterne));
    const tipp = b.verloren ? 'Bring zuerst die Getränke, dann sind die Gäste froher.' : b.fehler > 2 ? 'Schau vor dem Servieren genau auf die Tischnummer.' : 'Prima Schicht!';
    const mgr = b.kostenPosten && SPIEL.profil.alter !== 'mini', minus = v => '−' + geld(v);
    // Jeden Abend nur: Was ist heute reingekommen? Löhne, Miete und Strom kommen am Monatsende (User-Wunsch 28.11.2026)
    const heute = mgr ? b.gewinn + monatlicherTeil(b.kostenPosten) : 0;
    const tagZeile = mgr && !b.monat ? `<div class="bilanz"><div><span>Heute verdient (Einnahmen minus Zutaten)</span><b>${geld(heute)}</b></div>${b.offeneRechnung ? `<div><span>Rechnung am Monatsende, bis jetzt</span><b>${minus(b.offeneRechnung)}</b></div>` : ''}</div><p class="klein mitte">Noch ${b.restTage} ${b.restTage === 1 ? 'Tag' : 'Tage'} bis zur Monatsabrechnung. Dann zahlst du Löhne, Miete und Strom.</p>` : '';
    const M = b.monat, monat = M ? `<div class="monat"><h3>${IMG('ui/kalender', 'inl')} Monatsabrechnung</h3><div class="bilanz"><div><span>Einnahmen (${M.tage} Tage)</span><b>${geld(M.einnahmen)}</b></div>${[['Zutaten', M.ware], ['Löhne fürs Team', M.loehne], ['Miete', M.miete], ['Strom', M.strom], ['Werbung', M.werbung], ['Sonstiges', M.sonst]].filter(x => x[1]).map(x => `<div><span>${x[0]}</span><b>${minus(x[1])}</b></div>`).join('')}<div class="summe"><span>${M.gewinn >= 0 ? 'Gewinn im Monat' : 'Verlust im Monat'}</span><b>${geld(M.gewinn)}</b></div></div><p class="klein mitte">Firmenkonto jetzt: <b>${geld(K().konto)}</b></p></div>` : '';
    const lohn = b.z && SPIEL.rolle !== 'manager' && b.z.lohn ? `<div class="monat"><h3>${IMG('ui/muenze', 'inl')} Zahltag</h3><p>Dein Lohn: <b>+${geld(b.z.lohn)}</b></p></div>` : '';
    const ziel = b.aufgaben.length ? `<div class="tagesziel">${b.zielGeschafft ? `✓ Tagesziel geschafft: <b>+${geld(ZIEL_BELOHNUNG.geld)} und +${ZIEL_BELOHNUNG.sterne} ★</b>` : '○ Tagesziel nicht geschafft: ' + esc(b.aufgaben[0].text)}</div>` : '';
    const f = this.fenster(`<h2>${IMG('ui/pokal', 'ico')} Feierabend!</h2><div class="sterne-gross">${sterne}</div>
      <div class="reihe zahlen"><div>${IMG('fig/papa', 'mini')}<b>${b.gaeste}</b><span>Gäste</span></div><div>${IMG('ui/muenze', 'mini')}<b>${SPIEL.rolle === 'manager' ? geld(b.umsatz) : '+' + geld(b.trinkgeld)}</b><span>${SPIEL.rolle === 'manager' ? 'Einnahmen' : 'Trinkgeld'}</span></div>${b.verloren ? `<div>${IMG('ui/smiley_rot', 'mini')}<b>${b.verloren}</b><span>traurig gegangen</span></div>` : ''}${b.weggeschickt ? `<div>${IMG('ui/haus', 'mini')}<b>${b.weggeschickt}</b><span>weggeschickt</span></div>` : ''}${b.kasse ? `<div>${IMG('ui/geldschein', 'mini')}<b>${geld(b.kasse)}</b><span>Kassendifferenz</span></div>` : ''}</div>
      <div class="levelbalken gross"><i style="width:${(b.level ? b.level.anteil : 0) * 100}%"></i><span>${b.level ? b.level.text : ''}</span></div>
      ${b.levelAuf ? `<div class="befoerdert">${IMG('ui/pokal')}<b>Level ${b.levelAuf}!</b>${(b.neuFunktion || []).length ? '<br>Neu im Handy: ' + esc(b.neuFunktion.join(', ')) : ''}${(b.neuImLaden || []).length ? '<br>' + (b.neuAufKarte ? 'Neu auf der Karte: ' : 'Neu im Laden: ') + esc(b.neuImLaden.join(', ')) : ''}</div>` : ''}
      ${ziel}${monat}${tagZeile}${lohn}
      <div class="nonna-zeile">${IMG('fig/nonna')}<p>${esc(tipp)}</p></div>
      <button class="knopf gruen gross" id="fWeiter">Nächster Tag</button><button class="knopf grau" id="fMenue">Zum Menü</button>`, 'breit');
    Vorlesen.sag('Feierabend! ' + tipp);
    $('#fWeiter').onclick = () => { this.fensterZu(); T = null; if (Eltern.gesperrt()) { this.start('start'); return; } this.briefing(); };
    $('#fMenue').onclick = () => { this.fensterZu(); T = null; this.start('start'); };
  },
  zahltag() {
    const p = SPIEL.profil, rolle = SPIEL.rolle, alter = p.alter;
    const z = zahltag(), k = K();
    const sterne = '★'.repeat(Math.floor(z.note)) + (z.note % 1 ? '½' : '') + '☆'.repeat(5 - Math.ceil(z.note));
    const von = rolle === 'manager' ? 'die Bank' : 'die Chefin', bild = rolle === 'manager' ? 'fig/bank' : 'fig/chefin';
    const zettel = rolle === 'manager' ? `<p>Firmenkonto: <b>${geld(k.konto)}</b></p>` : z.truhe ? `<div class="truhe" id="truhe">${IMG('ui/truhe')}<span>Tippe auf die Truhe!</span></div>` : `<div class="bilanz"><div><span>Tageslohn × 6</span><b>${geld(z.grund)}</b></div><div><span>Leistungsbonus</span><b>${z.bonus >= 0 ? '+' : ''}${geld(z.bonus)}</b></div><div class="summe"><span>Wochenlohn</span><b>${geld(z.lohn)}</b></div></div>`;
    const f = this.fenster(`<h2>${IMG('ui/kalender', 'ico')} Sonntag: Zahltag (Woche ${z.woche})</h2><div class="nonna-zeile">${IMG(bild)}<p>Hier ist deine Wochennote von ${von}:</p></div><div class="sterne-gross">${sterne}</div>${zettel}
      ${z.befoerdert ? `<div class="befoerdert">${IMG('ui/pokal')}<b>Beförderung!</b><br>Neu: Stufe ${k.stufe}, ${stufenName(rolle, k.stufe)}${rolle !== 'manager' ? '<br>Mehr Lohn und neue Bereiche.' : ''}</div>` : ''}
      <div id="verh"></div><button class="knopf gruen gross" id="zWeiter">${rolle === 'manager' && alter !== 'mini' ? 'In den Laden' : 'Weiter'}</button>`, 'breit');
    if (z.befoerdert) Ton.spiel('erfolg');
    const tr = $('#truhe'); if (tr) tr.onclick = () => { tr.innerHTML = IMG('ui/muenze') + `<b>+${geld(z.lohn)}!</b>`; Ton.spiel('muenzen'); };
    const weiter = () => { this.fensterZu(); this.tab = 'laden'; if (alter === 'mini') this.start('start'); else this.start('laden'); };
    if (z.verhandlung) { $('#zWeiter').hidden = true; this.verhandlung(z, weiter); } else $('#zWeiter').onclick = weiter;
  },
  verhandlung(z, weiter) {
    // Einfach: Angebot annehmen oder um etwas mehr bitten. Die Chance hängt von deiner Woche ab.
    const k = K(), alter = SPIEL.profil.alter, box = $('#verh');
    const args = verhandlungsArgumente().filter(a => a.wahr), plus = alter === 'junior' ? VERHANDLUNG.junior.plus : 10;
    const chance = alter === 'junior' ? VERHANDLUNG.junior.chance : Math.min(0.95, VERHANDLUNG.basis + args.filter(a => a.stark).length * VERHANDLUNG.proArgument + Math.floor(marktwert(k) / 3) * VERHANDLUNG.pro3Upgrades - VERHANDLUNG.abzug[10]);
    box.innerHTML = `<div class="verhandlung"><p>${IMG('fig/chefin', 'inl')} „Du machst das gut! Ab jetzt bekommst du <b>${geld(z.angebot)}</b> am Tag.“ <span class="klein">(bisher ${geld(k.tageslohn)})</span></p>
      ${args.length ? `<p class="klein">Das spricht für dich: ${args.map(a => esc(a.text)).join(' · ')}</p>` : ''}
      <div class="reihe"><button class="knopf gruen" id="vAn">Danke, gern!</button><button class="knopf" id="vMehr">Darf es ${geld(plus)} mehr sein?</button></div><p class="klein">Chance auf mehr: ${chance >= 0.7 ? 'gut' : chance >= 0.45 ? 'mittel' : 'eher klein'}. Klappt es nicht, bleibt es beim Angebot.</p></div>`;
    $('#vAn').onclick = () => { annehmen(z); Ton.spiel('pling'); weiter(); };
    $('#vMehr').onclick = () => { const r = verhandeln(z, plus, args); box.innerHTML = `<p>${r.ok ? '„Einverstanden! Du bekommst ' + geld(k.tageslohn) + ' am Tag.“' : '„Das geht leider nicht. Es bleibt bei ' + geld(k.tageslohn) + '.“'}</p><button class="knopf gruen" id="vW">Weiter</button>`; Ton.spiel(r.ok ? 'erfolg' : 'tipp'); $('#vW').onclick = weiter; };
  },

  // ---------- Pause ----------
  pause() {
    if (!T || T.ende) return; SPIEL.pausiert = true; Vorlesen.stopp(); uiZurueckMerken();   // B-040
    if (T.schicht) {   // Schicht: Pause fürs Essen. „Luigi macht den Rest“ spielt die Schicht zu Ende, mit weniger Einnahmen (16.12.2026)
      this.fenster(`<h2>${IMG('ui/pause', 'ico')} Pause</h2><p class="klein">Die Schicht wartet auf dich.</p>
        <div class="spalte"><button class="knopf gruen gross" id="pWeiter">Weiterspielen</button><button class="knopf gross" id="pEnde">${IMG('fig/koch', 'inl')} Essen ist da: Luigi macht den Rest</button><button class="knopf grau klein" id="pTon">${EIN.ton.gesamt > 0 ? 'Ton aus' : 'Ton an'}</button></div><p class="klein">Luigi kümmert sich um die Gäste, die schon da sind. Du bekommst dafür nur einen kleinen Teil vom Geld.</p>`);
      $('#pWeiter').onclick = () => { this.fensterZu(); SPIEL.pausiert = false; };
      $('#pEnde').onclick = () => { this.fensterZu(); schichtEnde(true); };
      $('#pTon').onclick = () => { EIN.ton.gesamt = EIN.ton.gesamt > 0 ? 0 : 0.8; speichereEin(); Ton.lautstaerke(); this.fensterZu(); this.pause(); };
      return;
    }
    const f = this.fenster(`<h2>${IMG('ui/pause', 'ico')} Pause</h2><p class="klein">Alles steht still.</p>
      <div class="reihe"><button class="knopf ${EIN.ton.gesamt > 0 ? 'gruen' : 'grau'}" id="pTon">Ton</button><button class="knopf ${EIN.ton.musik > 0 ? 'gruen' : 'grau'}" id="pMusik">Musik</button><button class="knopf ${EIN.ton.vorlesen ? 'gruen' : 'grau'}" id="pVor">Vorlesen</button></div>
      <div class="spalte"><button class="knopf gruen gross" id="pWeiter">Weiter</button><button class="knopf" id="pHilfe">Hilfe und Rezepte</button><button class="knopf" id="pKarr">Karriere wechseln</button><button class="knopf grau" id="pEnde">Beenden ins Menü</button></div>`);
    const neu = () => { this.fensterZu(); this.pause(); };
    $('#pTon').onclick = () => { EIN.ton.gesamt = EIN.ton.gesamt > 0 ? 0 : 0.8; speichereEin(); Ton.lautstaerke(); neu(); };
    $('#pMusik').onclick = () => { EIN.ton.musik = EIN.ton.musik > 0 ? 0 : 0.5; speichereEin(); Ton.lautstaerke(); if (EIN.ton.musik) Ton.musik(Ton.musikName); neu(); };
    $('#pVor').onclick = () => { EIN.ton.vorlesen = !EIN.ton.vorlesen; speichereEin(); neu(); };
    $('#pWeiter').onclick = () => { this.fensterZu(); SPIEL.pausiert = false; };
    $('#pHilfe').onclick = () => this.hilfe(() => this.pause());
    $('#pKarr').onclick = () => { this.fensterZu(); tagAbbrechen(); this.uebermenue(); };
    $('#pEnde').onclick = () => { this.fensterZu(); tagAbbrechen(); this.start(); };
  },

  // ---------- Konto ----------
  konto() {
    const p = SPIEL.profil;
    const f = this.fenster(`<h2>${IMG('fig/' + p.figur, 'ico')} ${esc(p.name)}</h2>
      ${p.gast ? '<p class="klein">Du spielst als Gast. Der Spielstand bleibt auf diesem Gerät.</p>' : `<p>Login-Code: <b class="code">${p.login}</b> · Geheim-Code: <b class="code" id="gc">••••</b> <button class="chip" id="zeigGc">zeigen</button></p>`}
      <div class="figuren klein">${FIGUREN_WAHL.map(x => `<button class="fig ${p.figur === x ? 'an' : ''}" data-f="${x}">${IMG('fig/' + x)}</button>`).join('')}</div>
      <details><summary><b>Spielart: ${ALTERSGRUPPEN[p.alter].name}</b></summary>${EIN.eltern.sperre ? '<p class="klein">Von den Eltern gesperrt.</p>' : spielartKarten(p.alter)}</details>
      <div class="spalte"><button class="knopf" id="sichern">Spielstand sichern</button><button class="knopf grau" id="abm">Abmelden</button><button class="knopf rot" id="loesch">Konto löschen</button><button class="knopf gruen" id="kz">Schließen</button></div>`, 'breit');
    const gz = $('#zeigGc'); if (gz) gz.onclick = () => { $('#gc').textContent = p.geheim; };
    $$('[data-f]', f).forEach(b => b.onclick = () => { p.figur = b.dataset.f; profilSpeichern(); this.konto(); });
    $$('[data-a]', f).forEach(b => b.onclick = () => { p.alter = b.dataset.a; profilSpeichern(); Ton.spiel('tipp'); this.konto(); });
    $('#sichern').onclick = () => HUD.toast(RESTAURANT.server ? 'Gesichert.' : 'Es ist noch kein Konten-Server eingerichtet. Der Spielstand ist auf diesem Gerät gespeichert.', 'ausruf');
    $('#abm').onclick = () => { this.fensterZu(); SPIEL.profil = null; SPIEL.karriereId = null; Speicher.weg('aktiv'); this.kontoFrage(); };
    $('#loesch').onclick = () => {
      const g = this.fenster(`<h2>Konto löschen?</h2><p>Gib zur Sicherheit den Geheim-Code ein.</p><input class="code" id="lgc" inputmode="numeric" maxlength="4"><div class="reihe"><button class="knopf grau" id="lAb">Abbrechen</button><button class="knopf rot" id="lOk">Endgültig löschen</button></div>`);
      $('#lAb').onclick = () => this.konto();
      $('#lOk').onclick = () => { if (!p.gast && $('#lgc').value !== p.geheim) { HUD.toast('Der Geheim-Code stimmt nicht.', 'ausruf'); return; } speichereProfile(alleProfile().filter(x => x.id !== p.id)); Speicher.weg('aktiv'); SPIEL.profil = null; this.fensterZu(); this.kontoFrage(); };
    };
    $('#kz').onclick = () => { this.fensterZu(); if (!T) K() ? this.start() : this.uebermenue(); };
  },
  ton() {
    const t = EIN.ton;
    const f = this.fenster(`<h2>${IMG('ui/ton', 'ico')} Ton</h2>${[['gesamt', 'Gesamt', 'Lautstärke gesamt'], ['musik', 'Musik', 'Lautstärke Musik'], ['stimmen', 'Vorlese-Stimme', 'Lautstärke Vorlese-Stimme'], ['geraeusche', 'Geräusche', 'Lautstärke Geräusche']].map(([k, n, a]) => `<div class="zeile"><span class="dehn">${n}</span><input type="range" min="0" max="1" step="0.1" value="${t[k]}" data-t="${k}" aria-label="${a}"></div>`).join('')}
      <div class="zeile"><span class="dehn">Vorlesen: Das Spiel liest Texte laut vor.</span><button class="chip ${t.vorlesen ? 'an' : ''}" id="tv" aria-pressed="${!!t.vorlesen}">${t.vorlesen ? 'an' : 'aus'}</button></div><button class="knopf gruen" id="tz">Fertig</button>`);
    $$('[data-t]', f).forEach(r => r.oninput = () => { t[r.dataset.t] = +r.value; speichereEin(); Ton.lautstaerke(); Ton.spiel('tipp'); });
    $('#tv').onclick = () => { t.vorlesen = !t.vorlesen; speichereEin(); this.ton(); };
    $('#tz').onclick = () => { this.fensterZu(); Ton.musik(Ton.musikName || 'musik_sommer'); };
  },
  saison() {
    const f = this.fenster(`<h2>${IMG('ui/kalender', 'ico')} Jahreszeit</h2><p class="klein">Automatisch: Winter November–Februar (Bubbles), Sommer Mai–September (Sommergarten), dazwischen ist der Garten zu.</p><div class="reihe">${[['auto', 'Automatisch'], ['winter', 'Winter'], ['sommer', 'Sommer'], ['zu', 'Übergang']].map(([k, n]) => `<button class="knopf ${EIN.saison === k ? 'gruen' : 'grau'}" data-s="${k}">${n}</button>`).join('')}</div><button class="knopf gruen" id="sz">Fertig</button>`);
    $$('[data-s]', f).forEach(b => b.onclick = () => { EIN.saison = b.dataset.s; speichereEin(); this.saison(); });
    $('#sz').onclick = () => { this.fensterZu(); K() ? this.start() : this.uebermenue(); };
  },
  eltern() { Eltern.oeffne(); },
  rezeptbuch() {
    baueGerichte(); const s = heutigeSaison(), alter = SPIEL.profil.alter, diff = K() ? schwierigkeitVon(K()) : 'leicht';
    const stufe = alter === 'mini' ? 'mini' : diff;
    const liste = SPEISEN.concat(NEUE_REZEPTE.filter(r => K() && K().rezepte.includes(r.id))).filter(d => (!d.saison || d.saison === s) && d.bereich === 'piazza');   // B-042: nur die Karte von La Piazza
    const f = this.fenster(`<h2>${IMG('ui/kochmuetze', 'ico')} Rezeptbuch <span class="klein">(${stufe === 'mini' ? 'Mini' : SCHWIERIGKEIT[diff].name})</span></h2><div class="rezeptbuch">${liste.map(d => { const st = (() => { const o = { vor: [], nach: [] }; if (stufe === 'mittel' || stufe === 'schwer') (d.mittel || []).forEach(x => o[x.nach ? 'nach' : 'vor'].push(x)); if (stufe === 'schwer') (d.schwer || []).forEach(x => o[x.nach ? 'nach' : 'vor'].push(x)); return o; })(); return `<div class="rezept">${IMG(speiseBild(d.id))}<div><b>${esc(d.name)}</b> <span class="klein">${geld(d.preis)}${d.proPerson ? ' pro Person' : ''}</span><div class="rz-teile">${d.teile.map(z => IMG('zutat/' + z, '', z === 'nudeln' && d.id.startsWith('penne') ? 'Penne' : ZUTATEN[z])).join('')}</div><span class="klein">${[...st.vor.map(x => esc(x.text)), d.station && d.zeit ? d.zeit + ' Sekunden garen' : '', ...st.nach.map(x => esc(x.text))].filter(Boolean).join(' · ') || 'Kommt fertig aus der Kühlung.'}</span></div></div>`; }).join('')}
      <h3>Getränke</h3>${GETRAENKE.filter(d => !d.saison || d.saison === s).map(d => `<div class="rezept">${IMG('essen/' + d.id)}<div><b>${esc(d.name)}</b> <span class="klein">${geld(d.preis)}</span><div class="rz-teile">${d.teile.map(z => IMG('zutat/' + z)).join('')}</div></div></div>`).join('')}</div><button class="knopf gruen" id="rz">Schließen</button>`, 'breit');
    $('#rz').onclick = () => { this.fensterZu(); };
  },
  hilfe(zurueck) {
    if (T) SPIEL.pausiert = true;
    const sym = [['ui/frage', 'Zahl im Kreis', 'Neue Gruppe am Eingang, so viele Personen'], ['obj/speisekarte', 'Speisekarte', 'Gast liest, kurz warten'], ['ui/block', 'Notizblock', 'Will bestellen'], ['ui/getraenk', 'Glas', 'Getränk fehlt'], ['ui/glocke_ui', 'Glocke', 'Essen ist an der Ausgabe fertig'], ['ui/frage', 'Fragezeichen', '„Alles gut?“ fragen'], ['ui/geldschein', 'Geldschein', 'Will bezahlen'], ['ui/wischtuch', 'Wischtuch', 'Tisch oder Boden schmutzig'], ['ui/smiley_gruen', 'Smiley grün / gelb / rot', 'Geduld (der Ring zeigt, wie viel noch übrig ist)'], ['ui/ausruf', 'Rotes Ausrufezeichen', 'Etwas ist dringend']];
    const f = this.fenster(`<h2>${IMG('ui/frage', 'ico')} Hilfe</h2><div class="liste">${sym.map(s => `<div class="zeile">${s[1] === 'Zahl im Kreis' ? '<i class="hilfe-zahl" aria-hidden="true">3</i>' : IMG(s[0], 'mini')}<b>${s[1]}</b><span class="dehn klein">${s[2]}</span></div>`).join('')}</div>
      <h3>So geht’s</h3><ul class="klein"><li>Tippe oben auf eine Aufgabe – du läufst hin.</li><li>Bestellen: beim Gericht auf + tippen, dann Senden.</li><li>Getränke: gedrückt halten und zwischen den Strichen loslassen.</li><li>Wechselgeld: so lange Geld geben, bis ‚passt genau‘ erscheint.</li><li>Grüner Smiley heißt glücklich. Je schneller, desto mehr Sterne.</li></ul>
      ${SPIEL.profil && SPIEL.profil.alter === 'mini' ? '<h3>Küche</h3><p class="klein">Bon antippen → zu den gelben Stationen laufen → bei „Fertig!“ rausnehmen → Speiseaufzug.</p>' : ''}
      <div class="reihe"><button class="knopf" id="hRez">Rezeptbuch</button><button class="knopf gruen" id="hz">Weiter</button></div>`, 'breit');
    $('#hRez').onclick = () => this.rezeptbuch();
    $('#hz').onclick = () => { this.fensterZu(); if (zurueck) zurueck(); else if (T) SPIEL.pausiert = false; };
  },
};
// ---------- Spardose und Ausbau (User-Wunsch 16.12.2026): zwei Dinge zur Wahl, Knopf „Einbauen“, wenn das Geld reicht ----------
function ausbauHtml(k) {
  const dose = k.spardose || 0, ang = ausbauAngebot(k), n = ausbauZahl(k);
  return `<div class="ausbau"><div class="ausbau-kopf">${IMG('ui/muenze', 'mini')}<b>Spardose: ${geld(dose)}</b><span class="klein">${n ? 'Schon ' + n + ' Mal ausgebaut' : 'Davon baust du dein La Piazza aus.'}</span></div>
    <div class="ausbau-wahl">${ang.map(s => { if (s.fertig) return `<div class="ausbau-ding geht">${IMG(s.bild)}<b>${esc(s.name)}</b><span>✓ ${esc(s.text)}</span></div>`;   // B-028: „Ganz gemütlich“ mit Haken, ohne Kaufen-Knopf
      const ok = dose >= s.preis; return `<div class="ausbau-ding ${ok ? 'geht' : ''}">${IMG(s.bild)}<b>${esc(s.name)}</b><span>${esc(s.text)}</span>${ok ? '' : `<div class="levelbalken"><i style="width:${Math.round(dose / s.preis * 100)}%"></i></div>`}<button class="knopf klein ${ok ? 'gruen' : 'grau'}" data-ausbau="${s.id}" ${ok ? '' : 'disabled'}>${ok ? 'Kaufen für ' + geld(s.preis) : 'Noch ' + geld(s.preis - dose) + ' sparen'}</button></div>`; }).join('')}</div></div>`;
}
function ausbauKnoepfe(box, k, neu) {
  $$('[data-ausbau]', box).forEach(b => b.onclick = () => {
    const s = ausbauKaufen(k, b.dataset.ausbau); if (!s) return;
    Ton.spiel('erfolg'); HUD.toast(s.name + (s.rezept ? ' steht jetzt auf der Speisekarte!' : s.u && s.u.mehrzahl ? ' sind eingebaut!' : ' ist eingebaut!'), 'stern'); neu();   // B-051: Mehrzahl
    // B-011: nach dem Kauf alle Kauf-Knöpfe 800 ms sperren (kein Doppelkauf durch schnelles Tippen)
    const sperre = $$('[data-ausbau]').filter(x => !x.disabled); sperre.forEach(x => { x.disabled = true; x.style.pointerEvents = 'none'; });
    setTimeout(() => sperre.forEach(x => { x.disabled = false; x.style.pointerEvents = ''; }), 800);
  });
}
function wahlFest(arr, s) { return arr[Math.abs(Math.floor(Math.sin(s * 12.9898) * 43758)) % arr.length]; }

// ---------- Laden (User-Wunsch 16.11.2026): Reiter Upgrades · Möbel · Rezepte, wenig Text, nur was jetzt geht + was als Nächstes kommt ----------
let LADEN_TAB = 'upgrades';
function ladenName(e) { return e.rezept ? e.rezept.name : e.u.name; }
function wareHtml(e, lv, ang) {
  const name = ladenName(e), bildK = e.rezept ? speiseBild(e.rezept.id) : e.u.bild;
  const zeile = e.rezept ? 'Auf die Karte · ' + geld(e.rezept.preis) : e.u.stufen ? e.u.stufen[Math.min(e.stufe, e.u.stufen.length - 1)] : (e.u.wirkung || '');
  const neu = e.ab === lv && e.stufe === 0 && e.ab > 1, angebot = ang && e.u.id === ang && !e.rezept;
  const dots = e.max > 1 && e.max < 99 ? `<span class="stufen">${'●'.repeat(e.stufe)}${'○'.repeat(e.max - e.stufe)}</span>` : '';
  const knopf = e.preis == null ? '<span class="gekauft">✓</span>' : `<button class="knopf klein gold" data-kauf="${esc(e.u.id)}">${e.stufe > 0 && e.max < 99 ? 'Ausbauen ' : ''}${geld(e.preis)}</button>`;
  return `<div class="ware ${angebot ? 'angebot' : ''}">${neu ? '<i class="band neu">Neu</i>' : angebot ? '<i class="band">−25 %</i>' : ''}${IMG(bildK)}<b>${esc(name)}</b><span class="klein">${esc(zeile)}</span>${dots}${knopf}</div>`;
}
function ladenListeHtml(l, lv, ang) {
  const kaufbar = l.filter(e => e.frei && e.preis != null), fertig = l.filter(e => e.preis == null), gesperrt = l.filter(e => !e.frei && e.preis != null);
  kaufbar.sort((a, b) => (b.ab === lv) - (a.ab === lv) || a.preis - b.preis);
  // Was die nächsten Level bringen: als Karten mit Schloss (Ansporn, User-Wunsch)
  const bald = gesperrt.filter(e => e.ab <= lv + 3).sort((a, b) => a.ab - b.ab || a.preis - b.preis), spaeter = gesperrt.filter(e => e.ab > lv + 3);
  const karte = e => `<div class="ware zu"><i class="band schloss">Level ${e.ab}</i>${IMG(e.rezept ? speiseBild(e.rezept.id) : e.u.bild)}<b>${esc(ladenName(e) + (e.stufe ? ' ' + (e.stufe + 1) : ''))}</b><span class="klein">${esc(e.rezept ? 'Auf die Karte · ' + geld(e.rezept.preis) : e.u.stufen ? e.u.stufen[Math.min(e.stufe, e.u.stufen.length - 1)] : (e.u.wirkung || ''))}</span><span class="gekauft grau">${IMG('ui/schloss', 'inl')} ${geld(e.preis)}</span></div>`;
  return (kaufbar.length ? `<div class="ladengrid">${kaufbar.map(e => wareHtml(e, lv, ang)).join('')}</div>` : '<p class="klein mitte">Gerade nichts zu kaufen. Spiel weiter!</p>') +
    (bald.length ? `<h4>Bald freigeschaltet</h4><div class="ladengrid">${bald.map(karte).join('')}</div>` : '') +
    (spaeter.length ? `<div class="lt-bald">${IMG('ui/schloss', 'inl')} Später: ${spaeter.map(e => esc(ladenName(e))).join(', ')}</div>` : '') +
    (fertig.length ? `<div class="lt-fertig">✓ ${fertig.map(e => esc(ladenName(e))).join(' · ')}</div>` : '');
}
function moebelHtml(k) {
  const imSpiel = T && SPIEL.ansicht === 'spiel';
  const teil = kid => {
    const i = moebelInfo(kid, k); if (!i) return '';
    const [bt, bs] = MOEBEL.bild[kid], B = moebelBereich(kid), offen = moebelBereichOffen(kid, k);
    const saison = B && B.saisonal ? (kid === 'garten_sommer' ? ' (Sommer)' : ' (Winter)') : '';
    if (!offen) { const lv = levelFuerStufe((B || {}).frei || 1); return `<h4>${MOEBEL.name[kid]}${saison}</h4><div class="ladengrid"><div class="ware zu"><i class="band schloss">Level ${lv}</i>${IMG(bt)}<b>${i.fest ? MOEBEL.fest[kid].was : 'Tisch'}</b><span class="klein">Bereich ab Level ${lv}</span><span class="gekauft grau">${IMG('ui/schloss', 'inl')} ${geld(i.fest ? MOEBEL.fest[kid].preis : MOEBEL.preisTisch)}</span></div></div>`; }
    if (i.fest) { const F = MOEBEL.fest[kid]; return `<h4>${MOEBEL.name[kid]}${saison}</h4><div class="ladengrid"><div class="ware">${IMG(bt)}<b>${F.was}</b><span class="klein">${i.anzahl} von ${i.max} · ${i.plaetze} Plätze</span>${i.anzahl >= i.max ? '<span class="gekauft">Alle da</span>' : `<button class="knopf klein gold" data-moebel="tisch:${kid}">${geld(F.preis)}</button>`}</div></div>`; }
    return `<h4>${MOEBEL.name[kid]}</h4><div class="ladengrid">
      <div class="ware">${IMG(bt)}<b>Tisch</b><span class="klein">2 Plätze · ${i.platten} von ${i.max}${i.st.lager ? ' · ' + i.st.lager + ' im Lager' : ''}</span>${i.platten >= i.max ? '<span class="gekauft">Alle da</span>' : `<button class="knopf klein gold" data-moebel="tisch:${kid}">${geld(MOEBEL.preisTisch)}</button>`}</div>
      <div class="ware">${IMG(bs)}<b>Stuhl</b><span class="klein">${i.stuehle} von ${i.plaetze} Plätzen</span>${i.stuehle >= i.plaetze ? '<span class="gekauft">Alle da</span>' : `<button class="knopf klein gold" data-moebel="stuhl:${kid}">${geld(MOEBEL.preisStuhl)}</button>`}</div>
    </div>${imSpiel && T.alleReviere.some(r => (WELT.reviere[r].karten || []).includes(kid)) ? `<button class="knopf gruen" data-moebel="einrichten:${kid}">Tische verschieben</button>` : ''}`;
  };
  return MOEBEL.karten.map(teil).join('') + '<div id="ltFrage"></div>' + (imSpiel ? '' : '<p class="klein mitte">Verschieben geht im Spiel über das Handy.</p>');
}
function ladenHtml(k) {
  const p = SPIEL.profil, mini = p.alter === 'mini', lv = levelVon(k), ang = !mini ? angebotDerWoche(k) : null;
  const geldStand = geld(k.rolle === 'manager' ? k.konto : k.muenzen);
  const tabs = mini ? '' : `<div class="lt-tabs">${[['upgrades', 'Upgrades'], ['moebel', 'Möbel'], ['rezepte', 'Rezepte']].map(t => `<button class="${LADEN_TAB === t[0] ? 'an' : ''}" data-ltab="${t[0]}">${t[1]}</button>`).join('')}</div>`;
  const tab = mini ? 'upgrades' : LADEN_TAB;
  const inhalt = tab === 'moebel' ? moebelHtml(k) : ladenListeHtml(tab === 'rezepte' ? rezeptListe(k) : ladenListe(k), lv, ang);
  return `<div class="lt-kopf"><span>${IMG('ui/muenze', 'inl')} <b>${geldStand}</b></span><span class="lt-level">Level ${lv}</span></div>${tabs}${inhalt}`;
}
function ladenKnoepfe(box, k, neu) {
  if (!k) return;
  $$('[data-ltab]', box).forEach(b => b.onclick = () => { LADEN_TAB = b.dataset.ltab; Ton.spiel('tipp', 0.5); neu(); });
  $$('[data-kauf]', box).forEach(b => b.onclick = () => {
    const e = ladenListe(k).concat(rezeptListe(k)).find(x => x.u.id === b.dataset.kauf); if (!e) return;
    if (e.u.schulung) { Menue.schulung(e); return; }
    if (kaufen(k, e)) { Ton.spiel('muenzen'); HUD.toast(ladenName(e) + (e.rezept ? ' ist jetzt auf der Karte!' : ' gekauft!'), 'tasche'); neu(); } else { Ton.spiel('warnung', 0.5); HUD.toast('Dafür reicht das Geld noch nicht.', 'muenze'); }
  });
  const moebel = (wert, trotzdem) => {
    const [was, kid] = wert.split(':');
    if (was === 'einrichten') { if (typeof Menue !== 'undefined' && Menue.fensterZu) Menue.fensterZu(); Einrichten.start(kid); return; }
    const r = was === 'tisch' ? tischKaufen(k, kid, trotzdem) : stuhlKaufen(k, kid, trotzdem);
    if (r.frage) { const f = $('#ltFrage', box); f.innerHTML = `<div class="lt-frage">${esc(r.text)}<div class="reihe"><button class="knopf klein gold" id="ltJa">Ja, kaufen</button><button class="knopf klein grau" id="ltNein">Nein</button></div></div>`; $('#ltJa', f).onclick = () => moebel(wert, true); $('#ltNein', f).onclick = () => { f.innerHTML = ''; }; return; }
    if (r.ok) Ton.spiel('muenzen'); else Ton.spiel('warnung', 0.5);
    if (r.text) HUD.toast(r.text, r.ok ? 'tasche' : 'ausruf'); neu();
  };
  $$('[data-moebel]', box).forEach(b => b.onclick = () => moebel(b.dataset.moebel));
}
Menue.schulung = function (e) {
  const k = K();
  const f = this.fenster(`<h2>Schulung</h2><p>Wer soll geschult werden? (+1 Stern)</p><div class="liste">${k.team.map(p => `<div class="zeile">${IMG('fig/' + p.fig, 'mini')}<b class="dehn">${esc(p.name)}</b>${['tempo', 'genauigkeit', 'freundlich'].map(w => `<button class="chip" data-p="${p.id}" data-w="${w}" ${p[w] >= 5 ? 'disabled' : ''}>${{ tempo: 'Tempo', genauigkeit: 'Genauigkeit', freundlich: 'Freundlichkeit' }[w]}</button>`).join('')}</div>`).join('')}</div><button class="knopf grau" id="sAb">Abbrechen</button>`);
  $$('[data-p]', f).forEach(b => b.onclick = () => { const p = k.team.find(x => x.id === b.dataset.p), preis = e.u.preise[Math.min(2, p[b.dataset.w] - 2 < 0 ? 0 : p[b.dataset.w] - 2)]; if (k.konto < preis) { HUD.toast('Dafür reicht das Firmenkonto nicht (' + geld(preis) + ').', 'ausruf'); return; } k.konto -= preis; kontoAusgabe(k, 'Schulung ' + p.name + ' (' + { tempo: 'Tempo', genauigkeit: 'Genauigkeit', freundlich: 'Freundlichkeit' }[b.dataset.w] + ')', preis); p[b.dataset.w]++; profilSpeichern(); Ton.spiel('erfolg'); this.fensterZu(); if (Tablet.offen) Tablet.zeig(); });
  $('#sAb').onclick = () => this.fensterZu();
};

// ---------- Eltern-Bereich ----------
const Eltern = {
  pauseZaehler: 0,
  oeffne(freigeschaltet) {
    const E = EIN.eltern;
    if (!freigeschaltet) {
      const neu = !E.code;
      const f = Menue.fenster(`<h2>${IMG('ui/schloss', 'ico')} Eltern-Bereich</h2><p>${neu ? 'Lege einen 4-stelligen Eltern-Code fest.' : 'Bitte den Eltern-Code eingeben.'}</p><input class="code" id="ec" type="password" inputmode="numeric" maxlength="4"><div class="reihe"><button class="knopf grau" id="eAb">Abbrechen</button><button class="knopf gruen" id="eOk">OK</button></div>${neu ? '' : '<button class="chip" id="eVerg">Code vergessen</button>'}`);
      $('#eAb').onclick = () => Menue.fensterZu();
      $('#eOk').onclick = () => { const v = $('#ec').value; if (!/^\d{4}$/.test(v)) { HUD.toast('Bitte genau 4 Ziffern eingeben.', 'ausruf'); return; } if (neu) { E.code = v; speichereEin(); } else if (v !== E.code) { HUD.toast('Falscher Code.', 'ausruf'); return; } this.oeffne(true); };
      const vg = $('#eVerg'); if (vg) vg.onclick = () => { const a = zufInt(12, 19), b = zufInt(6, 9); Menue.fenster(`<h2>Für Erwachsene</h2><p>Was ist ${a} × ${b}?</p><input class="code" id="eRech" inputmode="numeric" maxlength="3"><div class="reihe"><button class="knopf grau" id="eRAb">Abbrechen</button><button class="knopf gruen" id="eROk">OK</button></div>`); $('#eRAb').onclick = () => this.oeffne(); $('#eROk').onclick = () => { if (+$('#eRech').value === a * b) { E.code = ''; speichereEin(); HUD.toast('Code gelöscht. Bitte neu festlegen.', 'schloss'); this.oeffne(); } else HUD.toast('Das stimmt nicht.', 'ausruf'); }; };
      return;
    }
    const p = SPIEL.profil, heute = this.heute();
    const f = Menue.fenster(`<h2>${IMG('ui/schloss', 'ico')} Eltern-Bereich</h2>
      ${p ? `<p><b>Spielart von ${esc(p.name)}:</b></p>${spielartKarten(p.alter)}` : ''}
      <div class="zeile"><span class="dehn">Spielart sperren</span><button class="chip ${E.sperre ? 'an' : ''}" id="eSp" aria-pressed="${!!E.sperre}">${E.sperre ? 'gesperrt' : 'frei'}</button></div>
      <div class="zeile"><span class="dehn">Spielzeit pro Tag</span>${[0, 20, 30, 45, 60].map(m => `<button class="chip ${E.limitMin === m ? 'an' : ''}" data-l="${m}" aria-pressed="${E.limitMin === m}">${m ? m + ' Min.' : 'ohne'}</button>`).join('')}</div>
      <p class="klein">Heute gespielt: ${Math.round(heute.sek / 60)} Min.</p>
      <div class="zeile"><span class="dehn">Pause vorschlagen nach</span>${[20, 30, 45, 0].map(m => `<button class="chip ${E.pauseMin === m ? 'an' : ''}" data-pm="${m}" aria-pressed="${E.pauseMin === m}">${m ? m + ' Min.' : 'nie'}</button>`).join('')}</div>
      <details><summary>Datenschutz</summary><p class="klein">Gespeichert werden nur Fantasiename, Figur, Login-Code und Spielstand, auf diesem Gerät${RESTAURANT.server ? ' und beim Sichern auf dem Konten-Server' : ''}. Keine E-Mail, keine echten Namen, keine Fotos, keine Werbung, keine Käufe, kein Chat. Statistik: ${RESTAURANT.statistik ? 'anonym eingeschaltet' : 'aus'}. <b>Die vollständige Datenschutz-Seite wird vor der Veröffentlichung mit den Angaben der Betreiber ergänzt.</b></p></details>
      <button class="knopf gruen" id="eZu">Fertig</button>`, 'breit');
    $$('[data-a]', f).forEach(b => b.onclick = () => { p.alter = b.dataset.a; profilSpeichern(); this.oeffne(true); });
    $('#eSp').onclick = () => { E.sperre = !E.sperre; speichereEin(); this.oeffne(true); };
    $$('[data-l]', f).forEach(b => b.onclick = () => { E.limitMin = +b.dataset.l; speichereEin(); this.oeffne(true); });
    $$('[data-pm]', f).forEach(b => b.onclick = () => { E.pauseMin = +b.dataset.pm; speichereEin(); this.oeffne(true); });
    $('#eZu').onclick = () => { Menue.fensterZu(); if (!T) K() ? Menue.start() : Menue.uebermenue(); };
  },
  heute() { const d = new Date().toISOString().slice(0, 10), h = EIN.eltern.heute; if (h.datum !== d) { h.datum = d; h.sek = 0; } return h; },
  tick(dt) { if (SPIEL.pausiert) return; const h = this.heute(); h.sek += dt; this.pauseZaehler += dt; if (Math.floor(h.sek) % 15 === 0) speichereEin(); const pm = EIN.eltern.pauseMin; if (pm && this.pauseZaehler > pm * 60) { this.pauseZaehler = 0; Tutorial.zeig('Du spielst schon eine Weile. Wie wäre es mit einer kleinen Pause?'); } if (EIN.eltern.limitMin && h.sek > EIN.eltern.limitMin * 60 && T && !T.ende) { if (T.schicht) schichtEnde(false); else feierabend(); HUD.toast('Die Spielzeit für heute ist vorbei.', 'wecker'); } },
  zaehle() {},
  gesperrt() { const h = this.heute(); if (EIN.eltern.limitMin && h.sek > EIN.eltern.limitMin * 60) { Menue.fenster(`<h2>${IMG('ui/wecker', 'ico')} Für heute ist Schluss</h2><p>Die Spielzeit für heute ist vorbei. Morgen geht es weiter!</p><button class="knopf gruen" id="gz">OK</button>`); $('#gz').onclick = () => Menue.fensterZu(); return true; } return false; },
};

// ---------- Start ----------
// B-008: Bilder der Spielwelt laden (nach dem Startbildschirm, je Jahreszeit einmal). Der Schichtstart wartet darauf.
let BILDER_SPAETER = [];
const WELT_LADEN = {};
function bodenBilder(saison) { const b = new Set(['boden/strasse']); for (const id of ['cafe', 'cafe_kueche', 'nebenraum', 'durchgang_neben', 'piazza', 'og', 'og_kueche', saison === 'sommer' ? 'garten_sommer' : 'garten_winter']) { const k = KARTEN[id] || {}; if (k.boden) b.add('boden/' + k.boden); if (k.bild) b.add('boden/' + k.bild); } return [...b]; }
function weltBilder(saison) { if (!WELT_LADEN[saison]) { const p = WELT_LADEN[saison] = ladeBilder(BILDER_SPAETER.concat(bodenBilder(saison))); p.then(() => { p.fertig = true; }); } return WELT_LADEN[saison]; }
async function boot() {
  groesse(); Vorlesen.init();
  document.body.classList.toggle('gross', !!EIN.textGross); document.documentElement.classList.toggle('gross', !!EIN.textGross);   // Große Schrift: html.gross skaliert alle rem-Größen (spiel.css --fs)
  const lade = $('#laden'), balken = $('#ladeBalken');
  const liste = [], spaeter = [];   // B-008: vor dem Start nur Figuren und Symbole, alles andere danach im Hintergrund
  const ordner = { fig: 'mann frau kellner koch nonna barista papa mama junge maedchen opa business tourist bloggerin oma bart teen regenjacke geschaeftsmann sonnenhut brille kind_kappe chefin bank kellnerin koch2',
    obj: 'durchreiche ficus palme vase gedeck wandlampe haengelampe garderobe schirmstaender zeitung tafel blumenkasten laterne heizpilz schirm felle teppich tisch_cafe_dunkel tisch_piazza2 stuhl_gruen holzpaneel fenster_bogen schrank_kranz olive lavendel bank_holz tisch_piazza tisch_marmor stuhl stuhl_fell baum teller_schmutzig tuch stuhl_rattan efeu tablett speisekarte tellerstapel glocke bubble dach theke_piazza cafe_theke treppe bank cafe_kueche mosaik',
    stat: 'pizzaofen herd pfanne fritteuse schneidebrett kuehlschrank regal spuele aufzug ofen waffeleisen raclette',
    ui: 'muenze stern smiley_gruen smiley_gelb smiley_rot handy tablet glocke_ui block geldschein wischtuch kaese frage getraenk ausruf wecker kochmuetze kellner_tablett manager pokal schloss herz tasche zahnrad ton haus pause play truhe kalender megafon handschlag logo' };   // Böden: bodenBilder(), nur die der aktuellen Jahreszeit (B-008)
  for (const [o, n] of Object.entries(ordner)) for (const x of n.split(' ')) (o === 'fig' || o === 'ui' ? liste : spaeter).push(o + '/' + x);
  baueGerichte(); for (const d of SPEISEN.concat(GETRAENKE)) spaeter.push(speiseBild(d.id));
  for (const z of Object.keys(ZUTATEN)) spaeter.push('zutat/' + z);
  BILDER_SPAETER = spaeter;
  try { await document.fonts.load('700 10px Fredoka'); } catch (e) {}
  await Promise.race([ladeBilder(liste, f => { balken.style.width = Math.round(f * 100) + '%'; }), new Promise(r => setTimeout(r, 15000))]);   // B-039: höchstens 15 Sekunden warten, der Rest lädt im Hintergrund weiter
  lade.hidden = true;
  // B-008: danach im Hintergrund: Spielwelt (Böden nur dieser Jahreszeit), dann die Figurenbögen, zuerst die aus der Schicht
  const welt = weltBilder(heutigeSaison());
  if (typeof FIG3D !== 'undefined') { const sf = new Set(['bank', 'chefin', 'koch', 'oma']); for (const t of GAESTETYPEN) if ((t.bereiche || []).includes('piazza')) for (const f of t.figuren || []) sf.add(f); const alle = Object.keys(FIG3D); welt.then(() => ladeBilder(alle.filter(f => sf.has(f)).map(f => 'fig3d/' + f))).then(() => ladeBilder(alle.filter(f => !sf.has(f)).map(f => 'fig3d/' + f))); }
  if (typeof LAUF !== 'undefined') welt.then(() => ladeBilder(Object.entries(LAUF).flatMap(([f, v]) => [...Array(v.n)].map((_, i) => 'lauf/' + f + '_' + i))));
  baueGerichte(); baueWelt(heutigeSaison());
  requestAnimationFrame(takt);
  document.addEventListener('pointerdown', () => Ton.init(), { once: true });
  // Wartezeit-Spiel (16.12.2026): keine Begrüßungsschritte, kein Konto. Direkt dein La Piazza.
  EIN.erstStart = false; speichereEin(); Menue.sofort();
  // HUD-Knöpfe
  $('#hudPause').onclick = () => Menue.pause();
  $('#hudHandy').onclick = () => Handy.offen ? Handy.zu() : Handy.oeffne('home');
  addEventListener('visibilitychange', () => { if (document.hidden) { Ton.weg(); schichtZwischenbuchen(); profilSpeichern(); if (T && !SPIEL.pausiert) Menue.pause(); } else Ton.zurueck(); });   // B-019: Ton aus, solange die App im Hintergrund ist
  addEventListener('popstate', uiZurueck);   // B-040: Zurück-Taste des Handys
  addEventListener('pagehide', () => { schichtZwischenbuchen(); profilSpeichern(); });   // Seite wird geschlossen: Einnahmen der laufenden Schicht nicht verlieren
}
boot();

// B-040: Zurück-Taste (Android): schließt das oberste Fenster. In der Schicht ohne offenes Fenster öffnet sie die Pause.
function uiZurueckMerken() { try { if (!(history.state && history.state.ui)) history.pushState({ ui: 1 }, ''); } catch (e) {} }
function uiZurueck() {
  if (!$('#dialog').hidden) Dialoge.zu();
  else if (!$('#fenster').hidden) { if (T && T.schicht && !T.ende && SPIEL.ansicht === 'spiel') { Menue.fensterZu(); SPIEL.pausiert = false; } else if (!(T && T.ende)) Menue.fensterZu(); }
  else if (Handy.offen) Handy.zu();
  else if (T && T.schicht && !T.ende && SPIEL.ansicht === 'spiel') { Menue.pause(); return; }
  else return;
  if (!$('#dialog').hidden || !$('#fenster').hidden || Handy.offen) uiZurueckMerken();
}
