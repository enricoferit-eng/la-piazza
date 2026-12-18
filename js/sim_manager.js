'use strict';
// Manager: Team, Bewerber, Werbung, Preise, Kasse, Laden, Nachrichten (Konzept Abschnitt 8). Wechseltaste Q, Tablet T.
function managerTeamStarten() {
  const k = T.K; T.kollegen = [];
  if (!k.lohnNeu) { for (const p of (k.team || []).concat(k.bewerber || [])) { p.lohn = Math.max(6, Math.round(p.lohn * 0.55 * 10) / 10); if (p.wunsch) p.wunsch = Math.round(p.wunsch * 0.55 * 10) / 10; } k.lohnNeu = true; }   // alte Spielstände: Löhne an die neuen Spiel-Werte anpassen
  const offeneReviere = T.alleReviere.slice();
  let ri = 0;
  for (const p of k.team) {
    if (p.kranktag === k.tag) continue;
    const leitung = k.team.some(q => q.job === 'schichtleitung');
    const a = neuerAkteur({ art: p.job === 'kellner' ? 'kellner' : 'team', job: p.job, personId: p.id, name: p.name, fig: p.fig, tempo: (40 + p.tempo * 6 * (0.6 + 0.4 * p.motivation)) * (k.upgrades.tablet_kasse ? 1.1 : 1) * (leitung ? 1.1 : 1), fehler: (5 - p.genauigkeit) * 0.02 * (leitung ? 0.5 : 1), schicht: SCHICHTEN[p.schicht] });
    if (p.job === 'kellner') { a.reviere = [p.bereich && offeneReviere.includes(p.bereich) ? p.bereich : offeneReviere[ri++ % offeneReviere.length]]; a.bereich = a.reviere[0]; const R = WELT.reviere[a.reviere[0]]; a.x = R.empfang.x; a.y = R.empfang.y - 18; }
    else arbeitsplatzSetzen(a, p, k.team.filter(q => q.job === p.job).indexOf(p), true);
    T.kollegen.push(a);
  }
  T.kochTempo = Math.max(0.5, avg(k.team.filter(p => p.job === 'koch').map(p => p.tempo / 3.5 * (0.6 + 0.4 * p.motivation))) || 1) * (k.upgrades.grosser_herd ? 1.2 : 1);
}
// Wo arbeiten Köche, Barista, Spülkraft und Schichtleitung? Bereich aus dem Team-Reiter (p.bereich), sonst automatisch.
// Sie stehen sichtbar an ihren Geräten und laufen zwischen ihnen hin und her.
const ARBEITSORTE = {
  koch: { og: [[770, 642], [770, 668], [775, 716], [820, 650]], cafe: [[470, 76], [505, 76], [528, 76], [440, 112]] },
  spuele: { og: [[780, 755], [800, 760]], cafe: [[556, 78], [540, 80]] },
};
const KUECHE_NAME = { og: 'Küche La Piazza (oben)', cafe: 'Café-Küche', raclette: 'Raclette-Station' };
function arbeitsplatzSetzen(a, p, nr, start) {
  const offen = T.alleReviere, bereich = p.bereich && offen.includes(p.bereich) ? p.bereich : offen[(nr || 0) % offen.length];
  a.reviere = [bereich]; a.bereich = bereich; a.art = 'team'; a.pfad = [];
  const R = WELT.reviere[bereich], kue = R.kueche;
  if (p.job === 'koch' || p.job === 'spuele') a.kueche = kue;
  let orte = null;
  if (p.job === 'koch' || p.job === 'spuele') orte = (ARBEITSORTE[p.job][kue] || [[R.empfang.x, R.empfang.y - 20]]);
  else if (p.job === 'barista') { const th = WELT.theken[R.theke]; orte = [[th.sx, th.sy], [th.sx + 14, th.sy], [th.sx - 12, th.sy + 4]]; }
  else if (p.job === 'schichtleitung') orte = offen.map(r => [WELT.reviere[r].empfang.x, WELT.reviere[r].empfang.y - 16]);
  else { a.unsichtbar = true; return; }
  a.orte = orte.map(o => naechsterFrei(o[0], o[1]));
  if (start) { a.x = a.orte[0][0]; a.y = a.orte[0][1]; a.warte = Math.random() * 3; }
}
function teamSchritt(a, dt) {
  if (!a.orte || a.unsichtbar) return;
  if (a.pfad.length) { a.laeuft = true; bewege(a, dt, a.tempo * 0.55); return; }
  a.laeuft = false;
  if ((a.warte = (a.warte || 0) - dt) > 0) return;
  const z = a.orte[Math.floor(Math.random() * a.orte.length)]; a.pfad = weg(a.x, a.y, z[0], z[1]); a.warte = 2.5 + Math.random() * 4;
}
function avg(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; }
function managerSchritt(dt) {
  // Schichten: Leute arbeiten nur in ihrer Schicht
  const h = T.uhr / 60;
  for (const a of T.kollegen) { const [v, b] = a.schicht || [9, 23]; a.frei = h < v || h >= b; if (a.frei && a.art === 'kellner') { a.reviereSicher = a.reviereSicher || a.reviere; a.reviere = []; } else if (!a.frei && a.reviereSicher) { a.reviere = a.reviereSicher; } }
  // fehlt Personal?
  for (const rid of T.alleReviere) {
    if (!offenUm(rid, T.uhr)) continue;
    const kellner = T.kollegen.some(a => a.job === 'kellner' && !a.krank && !a.frei && a.reviere.includes(rid));
    const spielerDa = revierVonPunkt(T.spieler.x, T.spieler.y) === rid;
    const offen = aufgabenFuer([rid], false).length;
    if (!kellner && !spielerDa && offen) { T.warnungen.add('kellner_' + rid); T.warnungenGab = true; } else T.warnungen.delete('kellner_' + rid);
  }
}
function managerWechsel() {}
// Abends: Motivation, Kündigungen, Gehaltswünsche
function managerAbend(k, bilanz) {
  for (const p of k.team.filter(q => q.gekuendigt)) k.nachrichten.unshift({ titel: p.name + ' ist nicht mehr im Team', text: 'Du hast gekündigt. Ab morgen zahlst du keinen Lohn mehr.', tag: k.tag });
  k.team = k.team.filter(q => !q.gekuendigt);
  // Bekanntheit: gute Tage und Werbung bringen mit der Zeit mehr Gäste
  k.bekannt = klemm((k.bekannt || 0.4) + (bilanz.sterne >= 4 ? 0.05 : bilanz.sterne < 3 ? -0.03 : 0.015) + (k.werbung.some(w => w.bis >= k.tag) ? 0.03 : 0) + (k.upgrades.werbetafel ? 0.01 : 0), 0.3, 1.6);
  if (T.alter === 'junior') return;
  for (const p of k.team) {
    const lang = p.schicht === 'beides', leitung = k.team.some(q => q.job === 'schichtleitung');
    p.motivation = klemm(p.motivation + (lang ? (k.upgrades.personalraum ? -0.04 : -0.08) : 0.02) + (leitung ? 0.04 : 0) + (bilanz.sterne >= 4 ? 0.04 : -0.02) + (p.lob ? 0.1 : 0) + Math.min(0.06, (T.stats.trinkgeld / Math.max(1, k.team.length)) / 400), 0, 1);
    p.lob = false;
    p.nullTage = p.motivation <= 0.02 ? p.nullTage + 1 : 0;
    if (p.nullTage >= 3) { k.team = k.team.filter(q => q !== p); k.nachrichten.unshift({ titel: p.name + ' hat gekündigt', text: 'Zu wenig Motivation. Mehr Pausen und Lob helfen.', tag: k.tag }); }
  }
}
// ---------- Bewerber ----------
function bewerberNeu() {
  const k = K(), alter = SPIEL.profil.alter;
  const jobs = alter === 'junior' ? JUNIOR_JOBS.concat(k.stufe >= 3 ? ['schichtleitung'] : []) : Object.keys(JOBS).filter(j => j !== 'spuele' && k.stufe >= (JOBS[j].abStufe || 1));
  const n = alter === 'junior' ? 3 : zufInt(...BEWERBER_PRO_MORGEN);
  k.bewerber = []; for (let i = 0; i < n; i++) { const p = personNeu(i === 0 ? 'koch' : i === 1 ? 'kellner' : wahl(jobs), null, 'beides', alter); p.wunsch = p.lohn; k.bewerber.push(p); }
  k.bewerberTag = k.tag;
}
function einstellen(p, weniger) {
  const k = K(), J = JOBS[p.job];
  if (k.team.filter(q => q.job === p.job).length >= J.max) return { ok: false, text: 'Mehr ' + J.name + ' gehen nicht gleichzeitig.' };
  const chance = WENIGER_BIETEN[weniger] ?? 1;
  k.bewerber = k.bewerber.filter(q => q !== p);
  if (Math.random() > chance) { profilSpeichern(); return { ok: false, text: p.name + ' hat abgesagt.' }; }
  p.lohn = Math.round(p.wunsch * (1 - weniger / 100) * 10) / 10; p.lohn = Math.max(p.lohn, MINDESTLOHN);
  if (weniger) p.motivation = 0.6;
  p.seitWoche = k.woche; k.team.push(p); profilSpeichern();
  return { ok: true, text: p.name + ' ist jetzt im Team.' };
}

// ---------- Das Tablet ----------
const Tablet = {
  offen: false, tab: 'team',
  oeffne(tab) { if (!T || T.rolle !== 'manager') return; this.offen = true; this.tab = tab || this.tab; this.zeig(); },
  zu() { this.offen = false; $('#tablet').hidden = true; },
  zeig() {
    const k = T.K, alter = T.alter, box = $('#tablet');
    // Weniger auf dem Handy (User-Wunsch): 5 große Reiter, darunter kleine Unterreiter
    const UNTER = { restaurant: 'Öffnen', kasse: 'Kasse', nachrichten: 'Nachrichten', team: 'Team', bewerber: 'Bewerber', werbung: 'Werbung', preise: 'Preise', bewertungen: 'Bewertungen', laden: 'Laden', pass: 'Wochen-Pass', album: 'Album' };
    const alle = [['Restaurant', 'ui/wecker', alter === 'profi' ? ['restaurant', 'kasse', 'nachrichten'] : ['restaurant', 'nachrichten', 'bewertungen']], ['Team', 'ui/handschlag', ['team', 'bewerber']], ['Gäste', 'ui/megafon', ['werbung', 'preise', 'bewertungen']], ['Laden', 'ui/tasche', ['laden']], ['Album', 'ui/stern', ['album']]];
    // Nur was es in der Spielart gibt; gesperrte Reiter mit Schloss und Level (Ansporn)
    const GRUPPEN = alle.map(g => [g[0], g[1], g[2].filter(funktionGibt)]).filter(g => g[2].length).map(g => [g[0], g[1], g[2].filter(t => funktionFrei(t, k)), Math.min(...g[2].map(t => FUNKTION_AB[t] || 1))]);
    if (!GRUPPEN.some(g => g[2].includes(this.tab))) this.tab = (GRUPPEN.find(g => g[2].length) || GRUPPEN[0])[2][0] || 'restaurant';
    const gruppe = GRUPPEN.find(g => g[2].includes(this.tab)) || GRUPPEN[0];
    let inhalt = '';
    if (this.tab === 'team') inhalt = vorrechnungHtml() + (k.team.length ? '' : `<div class="geschichte">Du arbeitest noch ganz allein. Im Reiter <b>Bewerber</b> kannst du Leute einstellen.</div><button class="knopf gruen" data-tab="bewerber">${IMG('ui/block', 'inl')} Zu den Bewerbern</button>`) + `<div class="liste">${k.team.map(p => `<div class="zeile">${IMG('fig/' + p.fig, 'mini')}<div class="dehn"><b>${esc(p.name)}</b> · ${JOBS[p.job].name}<br><span class="klein">Tempo ${'★'.repeat(p.tempo)} · Genauigkeit ${'★'.repeat(p.genauigkeit)}${p.job === 'kellner' ? ' · Freundlich ' + '★'.repeat(p.freundlich) : ''}</span>${alter === 'profi' ? `<div class="motiv"><i style="width:${p.motivation * 100}%"></i></div>` : ''}</div>
      ${p.job !== 'social' ? `<select data-bereich="${p.id}" title="Wo arbeitet ${esc(p.name)}?"><option value="">${p.job === 'koch' || p.job === 'spuele' ? 'Küche' : p.job === 'barista' ? 'Theke' : 'Bereich'}: automatisch</option>${Object.values(WELT.reviere).map(R => { const zu = R.zu || R.frei > k.stufe; const t = p.job === 'koch' || p.job === 'spuele' ? (KUECHE_NAME[R.kueche] || R.name) + ', ' + R.name : p.job === 'barista' ? (R.theke === 'cafe_theke' ? 'Café-Theke' : 'Theke La Piazza') + ', ' + R.name : R.name; return `<option ${p.bereich === R.id ? 'selected' : ''} value="${R.id}" ${zu ? 'disabled' : ''}>${esc(t)}${R.zu ? ' (zu)' : R.frei > k.stufe ? ' (ab Level ' + R.frei + ')' : ''}</option>`; }).join('')}</select>${(() => { const a = T.kollegen.find(x => x.personId === p.id); return a && a.bereich ? `<span class="klein">jetzt: ${esc(WELT.reviere[a.bereich].name)}</span>` : ''; })()}` : ''}
      <select data-schicht="${p.id}" title="Wann arbeitet ${esc(p.name)}?">${Object.keys(SCHICHTEN).map(s => `<option ${p.schicht === s ? 'selected' : ''} value="${s}">${s === 'beides' ? 'Mittag + Abend' : s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select>
      ${alter === 'profi' ? `<button class="knopf klein" data-lob="${p.id}" ${p.lob ? 'disabled' : ''}>Loben</button>` : ''}<span class="klein">${geld(p.lohn)}/Std.</span>${p.gekuendigt ? `<span class="klein minus">geht heute Abend</span><button class="knopf klein grau" data-bleib="${p.id}">Doch behalten</button>` : `<button class="knopf klein rot" data-kuend="${p.id}">${this.kuendFrage === p.id ? 'Wirklich kündigen?' : 'Kündigen'}</button>`}</div>`).join('')}</div><p class="klein">Gekündigte arbeiten heute noch zu Ende.</p>`;
    if (this.tab === 'bewerber') { if (k.bewerberTag !== k.tag) bewerberNeu(); inhalt = `<div class="karten">${k.bewerber.map((p, i) => `<div class="bewerber">${IMG('fig/' + p.fig)}<b>${esc(p.name)}</b><span>${JOBS[p.job].name}</span>${JOBS[p.job].text ? `<span class="klein">${JOBS[p.job].text}</span>` : ''}<span class="klein">Tempo ${'★'.repeat(p.tempo)}<br>Genauigkeit ${'★'.repeat(p.genauigkeit)}<br>Freundlich ${'★'.repeat(p.freundlich)}<br>Zuverlässig ${'★'.repeat(p.zuverlaessig)}</span><b>${geld(p.wunsch)}/Std.</b>${(() => { const v = vorrechnungMit(p); return `<div class="vr-mini"><span class="minus">−${geld(v.lohn)} am Tag</span>${v.gaeste ? `<span class="plus">+${v.gaeste} Gäste am Tag${v.wo ? ' (in ' + esc(v.wo) + ')' : ''}</span>` : `<span class="klein">Allein bringt das kaum mehr Gäste. Koch und Kellner im selben Bereich schon.</span>`}</div>`; })()}<button class="knopf klein gruen" data-einst="${i}" data-w="0">Einstellen</button></div>`).join('') || '<p>Heute keine Bewerbungen mehr.</p>'}</div>`; inhalt = vorrechnungHtml() + inhalt; }
    if (this.tab === 'werbung') inhalt = `<div class="liste">${WERBUNG.filter(w => altersOk(w.ab) && (!w.saison || w.saison === WELT.saison)).map(w => { const laeuft = k.werbung.find(x => x.id === w.id && x.bis >= k.tag); const fehlt = w.braucht && !k.team.some(p => p.job === w.braucht); return `<div class="zeile">${IMG('ui/megafon', 'mini')}<div class="dehn"><b>${w.name}</b><br><span class="klein">${w.tage} Tage · +${Math.round(w.wirkung * 100)} % Gäste${w.haken ? ' · ' + w.haken : ''}${fehlt ? ' · braucht eine Social-Media-Kraft' : ''}</span></div><b>${w.kosten ? geld(w.kosten) : 'gratis'}</b><button class="knopf klein ${laeuft ? 'grau' : 'gruen'}" data-werb="${w.id}" ${laeuft || fehlt || (w.einmalProSaison && k.bubbleStartSaison === WELT.saison + new Date().getFullYear()) ? 'disabled' : ''}>${laeuft ? 'läuft bis Tag ' + laeuft.bis : 'Starten'}</button></div>`; }).join('')}</div>`;
    if (this.tab === 'preise') {
      if (alter === 'junior') inhalt = `<p>Ein Schalter für die ganze Karte:</p><div class="reihe">${[['guenstig', 'günstig (−15 %)'], ['normal', 'normal'], ['edel', 'edel (+20 %)']].map(([v, t]) => `<button class="knopf ${k.preisStufe === v ? 'gruen' : 'grau'}" data-stufe="${v}">${t}</button>`).join('')}</div><p class="klein">Billig = volle Tische, teuer = mehr pro Teller.</p>`;
      else inhalt = `<div class="zeile"><b class="dehn">Mittagspreis-Aufschlag (11:30–14:30)</b><input type="range" min="0" max="30" step="5" value="${Math.round((k.mittagsAufschlag || 0) * 100)}" data-mittag><span>+${Math.round((k.mittagsAufschlag || 0) * 100)} %</span></div><div class="liste">${SPEISEN.concat(NEUE_REZEPTE.filter(r => k.rezepte.includes(r.id))).filter(d => !d.saison || d.saison === WELT.saison).map(d => { const f = k.preise[d.id] || 1; return `<div class="zeile">${IMG(speiseBild(d.id), 'mini')}<span class="dehn">${d.name}</span><input type="range" min="-30" max="50" step="5" value="${Math.round((f - 1) * 100)}" data-preis="${d.id}"><b>${geld(d.preis * f)}</b>${f < 0.5 ? '<span class="warn">Daran verdienst du fast nichts.</span>' : ''}</div>`; }).join('')}</div>`;
    }
    if (this.tab === 'restaurant') {
      const zeitText = o => o[0] + ':' + String(o[1]).padStart(2, '0') + '–' + o[2] + ':' + String(o[3]).padStart(2, '0');
      const zeiten = []; for (let m = TAG.von * 60; m <= TAG.bis * 60; m += 30) zeiten.push(m);
      const sel = (key, i, w, wert, aus) => `<select data-oz="${key}|${i}|${w}" ${aus ? 'disabled' : ''}>${zeiten.map(m => `<option value="${m}" ${m === wert ? 'selected' : ''}>${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}</option>`).join('')}</select>`;
      const schalter = Object.values(WELT.reviere).filter(R => !R.zu && (RESTAURANT.bereiche.find(b => b.id === R.id) || {}).frei <= k.stufe).map(R => { const auf = offenUm(R.id, T.uhr); return `<div class="offen-schalter ${auf ? 'auf' : 'zu'}"><b>${esc(R.name)}</b><span>${auf ? 'Geöffnet' : 'Geschlossen'}</span><button class="knopf ${auf ? 'rot' : 'gruen'}" data-auf="${R.id}|${auf ? 0 : 1}">${auf ? 'Jetzt schließen' : 'Jetzt öffnen'}</button></div>`; }).join('');
      inhalt = `<div class="offen-liste">${schalter}</div><h4>Feste Zeiten (ab morgen)</h4><div class="liste">` + RESTAURANT.bereiche.map(b => {
        const R = WELT.reviere[b.id], zu = !R || R.zu, gesperrt = b.frei > k.stufe;
        const name = R ? R.name : b.name;
        if (zu) return `<div class="zeile oz"><div class="dehn"><b>${esc(name)}</b><br><span class="klein">Gerade keine Saison (Garten ist zwischen den Jahreszeiten zu).</span></div></div>`;
        const key = oeffnungKey(b, WELT.saison), std = oeffnungStandard(b, WELT.saison), eigen = (k.oeffnung || {})[key];
        const slots = std.map((o, i) => eigen && eigen.length === std.length ? eigen[i] : o);
        const fname = i => std.length === 1 ? 'Geöffnet' : i === 0 ? 'Mittag' : 'Abend';
        const stunden = slots.filter(Boolean).reduce((a, o) => a + (o[2] * 60 + o[3] - o[0] * 60 - o[1]) / 60, 0);
        return `<div class="zeile oz"><div class="dehn"><b>${esc(name)}</b> ${gesperrt ? `<span class="klein">${IMG('ui/schloss', 'inl')} ab Level ${levelFuerStufe(b.frei)}</span>` : `<span class="klein">heute: ${R.offen.map(zeitText).join(', ')}</span>`}
          ${slots.map((o, i) => { const z = o || std[i]; return `<div class="oz-reihe"><label><input type="checkbox" data-ozan="${key}|${i}" ${o ? 'checked' : ''} ${gesperrt ? 'disabled' : ''}> ${fname(i)}</label> ${sel(key, i, 'von', z[0] * 60 + z[1], gesperrt || !o)} bis ${sel(key, i, 'bis', z[2] * 60 + z[3], gesperrt || !o)}</div>`; }).join('')}
          <span class="klein">ab morgen ${String(Math.round(stunden * 10) / 10).replace('.', ',')} Stunden offen${eigen ? ` · <button class="chip" data-ozstd="${key}">Wie früher</button>` : ''}</span></div></div>`;
      }).join('') + `</div>`;
    }
    if (this.tab === 'kasse') {
      const v = k.verlauf.slice(-7), max = Math.max(1, ...v.map(x => Math.abs(x.gewinn)));
      const zeile = (t, b, kl) => `<div class="r-zeile ${kl || ''}"><span>${t}</span><span class="${b < 0 ? 'minus' : 'plus'}">${b > 0 ? '+' : b < 0 ? '−' : ''}${geld(Math.abs(b))}</span></div>`;
      const tage = (k.kassenTage || []).slice().reverse(), wahl = this.kasseTag || 'heute';
      const kb = managerTagesKosten();
      // d: ein Tag (heute live oder aus dem Archiv)
      const d = wahl === 'heute' ? { heute: true, tag: k.tag, wochentag: k.wochentag, frueh: T.kontoFrueh != null ? T.kontoFrueh : k.konto, umsatz: Math.round(T.stats.umsatz), rechnungen: T.stats.rechnungen.length, posten: kb.kostenPosten, liefer: kb.liefer, gewinn: kb.gewinn, buch: T.kassenbuch || [] }
        : tage.find(x => x.tag === wahl) || tage[0];
      const buch = d.buch || [], kaeufe = buch.filter(e => e.art === 'kauf').reduce((a, e) => a - e.betrag, 0);
      const abend = d.heute ? k.konto + d.gewinn + monatlicherTeil(d.posten || {}) : d.abend;   // Löhne, Miete, Strom erst am Monatsende
      const P = d.posten || {}, P0 = P;
      // Wofür ging Geld raus? Gleiche Dinge zusammenfassen (z. B. alle Zutaten für Pizza Margherita)
      const raus = {}; for (const e of buch) if (e.betrag < 0) { const key = e.text.replace(/ \(.*\)$/, '').replace(/^Zutaten: /, ''); const r = raus[key] = raus[key] || { text: key, summe: 0, n: 0, art: e.art }; r.summe -= e.betrag; r.n++; }
      if (d.heute) { if (P.loehne) raus['Löhne'] = { text: 'Löhne fürs Team (Monatsende)', summe: P.loehne, n: 1, art: 'lohn' }; if (P.miete) raus['Miete'] = { text: 'Miete (Monatsende)', summe: P.miete, n: 1, art: 'fix' }; if (P.strom) raus['Strom'] = { text: 'Strom (Monatsende)', summe: P.strom, n: 1, art: 'fix' }; }
      const rausL = Object.values(raus).sort((a, b) => b.summe - a.summe), rausSumme = rausL.reduce((a, r) => a + r.summe, 0);
      const ARTNAME = { ware: 'Zutaten', lohn: 'Lohn', fix: 'Fixkosten', kauf: 'Einkauf', werbung: 'Werbung', aus: 'Ausgabe', fehler: 'Fehler', sonst: 'Sonstiges' };
      const filter = this.kasseFilter || 'alle', buchF = buch.filter(e => filter === 'alle' || (filter === 'ein' ? e.betrag > 0 : e.betrag < 0)).slice().reverse();
      inhalt = `<div class="kasse-tage"><button class="chip ${wahl === 'heute' ? 'an' : ''}" data-ktag="heute">Heute</button>${tage.map(x => `<button class="chip ${wahl === x.tag ? 'an' : ''}" data-ktag="${x.tag}">${WOCHENTAGE[x.wochentag].slice(0, 2)} · Tag ${x.tag}</button>`).join('')}${tage.length ? '' : '<span class="klein">Ab morgen kannst du hier die vergangenen Tage anschauen.</span>'}</div>
        <div class="gross">${d.heute ? 'Heute' : WOCHENTAGE[d.wochentag] + ', Tag ' + d.tag} · Firmenkonto am Morgen: <b>${geld(d.frueh)}</b></div>
        <div class="kassen-zwei"><div class="rechnung"><b>${d.heute ? 'Heute bis jetzt' : 'So lief der Tag'}</b>
          ${zeile('Gäste haben bezahlt (' + d.rechnungen + ' Rechnungen)', d.umsatz)}${d.liefer ? zeile('Lieferdienst', d.liefer) : ''}
          ${[['Zutaten (Ware)', P.ware], ['Löhne fürs Team (Monatsende)', P.loehne], ['Miete (Monatsende)', P.miete], ['Strom (Monatsende)', P.strom], ['Werbung', P.werbung], ['Sonstiges', P.sonst]].filter(x => x[1]).map(x => zeile(x[0], -x[1])).join('')}
          ${zeile(d.heute ? 'Gewinn, wenn der Tag so endet' : 'Gewinn des Tages', d.gewinn, 'summe')}
          ${kaeufe ? zeile('Einkäufe (Laden, Schulung)', -kaeufe) : ''}
          ${zeile(d.heute ? 'Firmenkonto heute Abend' : 'Firmenkonto am Abend', abend, 'summe')}${d.heute ? zeile('Rechnung am Monatsende (Löhne, Miete, Strom), bis jetzt', -(monatsRechnung(k) + monatlicherTeil(P0))) : ''}
          ${d.heute ? '' : ''}</div>
        <div class="rechnung"><b>Wofür ging Geld raus?</b>${rausL.length ? rausL.map(r => `<div class="r-zeile"><span><em class="k-art">${ARTNAME[r.art] || 'Ausgabe'}</em> ${esc(r.text)}${r.n > 1 ? ' <i>×' + r.n + '</i>' : ''}</span><span class="minus">−${geld(r.summe)}</span></div>`).join('') + zeile('Zusammen', -rausSumme, 'summe') : '<p class="klein">Noch nichts ausgegeben.</p>'}</div></div>
        <div class="rechnung kassenbuch"><b>Kassenbuch</b> <span class="kasse-filter">${[['alle', 'Alles'], ['ein', 'Einnahmen'], ['aus', 'Ausgaben']].map(([f, t]) => `<button class="chip ${filter === f ? 'an' : ''}" data-kfilter="${f}">${t}</button>`).join('')}</span>
          ${buchF.length ? buchF.map(e => `<div class="r-zeile"><span><i>${uhrText(e.uhr)}</i> ${esc(e.text)}</span><span class="${e.betrag < 0 ? 'minus' : 'plus'}">${e.betrag > 0 ? '+' : '−'}${geld(Math.abs(e.betrag))}</span></div>`).join('') : '<p class="klein">Noch nichts.</p>'}</div>
        <b>Gewinn der letzten Tage</b><div class="balken7">${v.map(x => `<div class="${(k.kassenTage || []).some(t => t.tag === x.tag) ? 'klickbar' : ''}" data-ktag="${x.tag}"><i class="${x.gewinn < 0 ? 'minus' : ''}" style="height:${Math.abs(x.gewinn) / max * 100}%"></i><span>Tag ${x.tag}<br>${geld(x.gewinn)}</span></div>`).join('') || '<p class="klein">Der Verlauf füllt sich nach dem ersten Tag.</p>'}</div><p class="klein">Ruf (Sterne der letzten 7 Tage): ${avg(k.ruf).toFixed(1).replace('.', ',')} ★</p>`;
    }
    if (this.tab === 'vorrat') inhalt = `<p>Ware wird automatisch nachbestellt.</p>`;
    if (this.tab === 'laden') inhalt = ladenHtml(k);
    { const e = einweisungHtml(this.tab, k); if (e) inhalt = e + inhalt; }
    if (this.tab === 'album') inhalt = albumHtml(k);
    if (this.tab === 'bewertungen') { const l = (k.bewertungen || []).slice().reverse().slice(0, 25); inhalt = `<div class="liste">${l.map(b => `<div class="zeile"><div class="dehn"><b>${esc(b.name)}</b> ${'★'.repeat(b.sterne)}${'☆'.repeat(5 - b.sterne)}<br><span class="klein">${esc(b.text)}</span></div></div>`).join('') || '<p>Noch keine Bewertungen.</p>'}</div>`; }
    if (this.tab === 'nachrichten') inhalt = `<div class="liste">${(k.nachrichten || []).slice(0, 20).map(n => `<div class="zeile"><div class="dehn"><b>${esc(n.titel)}</b><br><span class="klein">${esc(n.text)} · Tag ${n.tag}</span></div></div>`).join('') || '<p>Keine Nachrichten.</p>'}</div>`;
    box.innerHTML = `<div class="tablet"><div class="tablet-kopf">${IMG('ui/handy', 'ico')} Chef-Handy<span class="dehn"></span><button class="knopf klein grau" id="tabZu">Schließen</button></div><div class="tablet-tabs">${GRUPPEN.map(g => g[2].length ? `<button class="${g === gruppe ? 'an' : ''}" data-gruppe="${g[2][0]}" data-enthaelt="${g[2].join(' ')}">${IMG(g[1])}<span>${g[0]}</span></button>` : `<button class="zu" data-zu="${g[3]}">${IMG('ui/schloss')}<span>${g[0]}</span><i>Level ${g[3]}</i></button>`).join('')}</div>${gruppe[2].length > 1 ? `<div class="tablet-unter">${gruppe[2].map(t => `<button class="${this.tab === t ? 'an' : ''}" data-tab="${t}">${UNTER[t]}</button>`).join('')}</div>` : ''}<div class="tablet-inhalt">${inhalt}</div></div>`;
    box.hidden = false;
    $('#tabZu').onclick = () => this.zu();
    $$('[data-tab]', box).forEach(b => b.onclick = () => { this.tab = b.dataset.tab; Ton.spiel('tipp'); this.zeig(); });
    $$('[data-gruppe]', box).forEach(b => b.onclick = () => { this.tab = b.dataset.gruppe; Ton.spiel('tipp'); this.zeig(); });
    $$('[data-zu]', box).forEach(b => b.onclick = () => { Ton.spiel('tipp'); meldung('Das gibt es ab Level ' + b.dataset.zu + '.', 'schloss'); });
    einweisungKnopf(box, () => this.zeig());
    $$('[data-auf]', box).forEach(b => b.onclick = () => { const [rid, auf] = b.dataset.auf.split('|'); selbstOeffnen(rid, auf === '1'); Ton.spiel('tipp'); this.zeig(); });
    $$('[data-bereich]', box).forEach(s => s.onchange = () => { const p = k.team.find(q => q.id === s.dataset.bereich); p.bereich = s.value || null; const a = T.kollegen.find(x => x.personId === p.id); if (a) { if (p.job === 'kellner') { if (p.bereich) { a.reviere = [p.bereich]; a.bereich = p.bereich; a.ziele = []; a.aktion = null; } } else arbeitsplatzSetzen(a, p, 0, false); } profilSpeichern(); meldung(p.name + (p.bereich ? ' arbeitet jetzt in ' + WELT.reviere[p.bereich].name + '.' : ' wird automatisch eingeteilt.'), 'handschlag'); });
    $$('[data-schicht]', box).forEach(s => s.onchange = () => { k.team.find(p => p.id === s.dataset.schicht).schicht = s.value; profilSpeichern(); });
    $$('[data-lob]', box).forEach(b => b.onclick = () => { const p = k.team.find(p => p.id === b.dataset.lob); p.lob = true; p.motivation = Math.min(1, p.motivation + 0.1); Ton.spiel('pling'); this.zeig(); });
    $$('[data-einst]', box).forEach(b => b.onclick = () => { const r = einstellen(k.bewerber[+b.dataset.einst], +b.dataset.w); meldung(r.text, r.ok ? 'handschlag' : 'ausruf'); if (r.ok) { const p = k.team[k.team.length - 1]; const a = neuerAkteur({ art: p.job === 'kellner' ? 'kellner' : 'team', job: p.job, personId: p.id, fig: p.fig, tempo: 40 + p.tempo * 6, fehler: (5 - p.genauigkeit) * 0.02, reviere: p.job === 'kellner' ? [T.alleReviere[0]] : [], schicht: SCHICHTEN[p.schicht], x: 325, y: 800 }); if (p.job === 'koch') a.kueche = 'og'; T.kollegen.push(a); } this.zeig(); });
    // Öffnungszeiten ändern
    const ozSpeichern = (key, aendern) => {
      const b = RESTAURANT.bereiche.find(x => oeffnungKey(x, WELT.saison) === key), std = oeffnungStandard(b, WELT.saison);
      const alt = (k.oeffnung || {})[key], slots = std.map((o, i) => alt && alt.length === std.length ? (alt[i] && alt[i].slice()) : o.slice());
      aendern(slots, std);
      const an = slots.filter(Boolean);
      if (!an.length) { meldung('Mindestens eine Zeit muss offen bleiben.', 'ausruf'); this.zeig(); return; }
      for (const o of an) if (o[2] * 60 + o[3] - o[0] * 60 - o[1] < 60) { meldung('Offen sein muss mindestens 1 Stunde dauern.', 'ausruf'); this.zeig(); return; }
      for (let i = 1; i < slots.length; i++) if (slots[i] && slots[i - 1] && slots[i][0] * 60 + slots[i][1] < slots[i - 1][2] * 60 + slots[i - 1][3]) { meldung('Der Abend darf erst nach dem Mittag anfangen.', 'ausruf'); this.zeig(); return; }
      (k.oeffnung = k.oeffnung || {})[key] = slots; profilSpeichern(); Ton.spiel('tipp'); meldung('Neue Öffnungszeiten gelten ab morgen.', 'wecker'); this.zeig();
    };
    $$('[data-ozan]', box).forEach(c => c.onchange = () => { const [key, i] = c.dataset.ozan.split('|'); ozSpeichern(key, (slots, std) => { slots[+i] = c.checked ? std[+i].slice() : null; }); });
    $$('[data-oz]', box).forEach(c => c.onchange = () => { const [key, i, w] = c.dataset.oz.split('|'), m = +c.value; ozSpeichern(key, slots => { const o = slots[+i]; if (!o) return; if (w === 'von') { o[0] = Math.floor(m / 60); o[1] = m % 60; } else { o[2] = Math.floor(m / 60); o[3] = m % 60; } }); });
    $$('[data-ozstd]', box).forEach(c => c.onclick = () => { delete k.oeffnung[c.dataset.ozstd]; profilSpeichern(); meldung('Wieder die normalen Zeiten ab morgen.', 'wecker'); this.zeig(); });
    $$('[data-kuend]', box).forEach(b => b.onclick = () => { const id = b.dataset.kuend; if (this.kuendFrage !== id) { this.kuendFrage = id; this.zeig(); return; } const p = k.team.find(q => q.id === id); p.gekuendigt = true; this.kuendFrage = null; profilSpeichern(); meldung(p.name + ' arbeitet heute noch und geht dann.', 'handschlag'); this.zeig(); });
    $$('[data-bleib]', box).forEach(b => b.onclick = () => { const p = k.team.find(q => q.id === b.dataset.bleib); delete p.gekuendigt; profilSpeichern(); meldung(p.name + ' bleibt im Team.', 'handschlag'); this.zeig(); });
    $$('[data-ktag]', box).forEach(b => b.onclick = () => { const t = b.dataset.ktag; if (t !== 'heute' && !(k.kassenTage || []).some(x => x.tag === +t)) return; this.kasseTag = t === 'heute' ? 'heute' : +t; this.zeig(); });
    $$('[data-kfilter]', box).forEach(b => b.onclick = () => { this.kasseFilter = b.dataset.kfilter; this.zeig(); });
    $$('[data-werb]', box).forEach(b => b.onclick = () => { const w = WERBUNG.find(x => x.id === b.dataset.werb); if (k.konto - (T.werbungHeute || 0) < w.kosten && alter === 'junior') { meldung('Dafür reicht das Geld nicht.', 'ausruf'); return; } T.werbungHeute = (T.werbungHeute || 0) + w.kosten; kassenbuch('Werbung: ' + w.name, -w.kosten); k.werbung.push({ id: w.id, bis: k.tag + w.tage, wirkung: w.wirkung, bereich: w.bereich, startTag: k.tag + 1 }); if (w.einmalProSaison) k.bubbleStartSaison = WELT.saison + new Date().getFullYear(); if (w.rabatt) { T.kaffeeAktion = true; T.kaffeeAktionRevier = 'cafe'; } if (w.bloggerin) T.bloggerinHeute = true; profilSpeichern(); Ton.spiel('muenzen'); meldung(w.name + ' läuft ab morgen.', 'megafon'); this.zeig(); });
    $$('[data-stufe]', box).forEach(b => b.onclick = () => { k.preisStufe = b.dataset.stufe; profilSpeichern(); this.zeig(); });
    $$('[data-preis]', box).forEach(r => r.onchange = () => { k.preise[r.dataset.preis] = Math.max(0.31, 1 + r.value / 100); profilSpeichern(); this.zeig(); });
    const m = $('[data-mittag]', box); if (m) m.onchange = () => { k.mittagsAufschlag = m.value / 100; profilSpeichern(); this.zeig(); };
    ladenKnoepfe(box, k, () => this.zeig()); albumKnoepfe(box, () => this.zeig());
  },
};

// ---------- Einweisung: Beim ersten Öffnen einer Handy-Funktion erklärt Nonna sie kurz. Mit ✕ oder „Verstanden“ weg (User-Wunsch 28.11.2026). ----------
const EINWEISUNG = {
  tischplan: ['Das ist dein Tischplan.', 'Grün = frei, blau = besetzt, gelb = da braucht man dich.'],
  restaurant: ['Hier machst du auf und zu.', 'Länger offen = mehr Gäste, aber auch mehr Lohn.'],
  nachrichten: ['Hier schreiben dir dein Team und die Gäste.'],
  laden: ['Das ist der Laden.', 'Upgrades, Möbel und neue Gerichte. Jedes Level bringt neue Sachen.'],
  team: ['Das ist dein Team.', 'Hier stellst du ein, wann und wo jemand arbeitet.'],
  bewerber: ['Hier stellst du Leute ein.', 'Ein Koch kocht für dich, eine Kellnerin bedient.'],
  album: ['Das ist dein Sammelalbum.', 'Perfekte Gerichte und besondere Gäste geben Sticker.'],
  bewertungen: ['Hier stehen Bewertungen.', 'Gute Bewertungen bringen mehr Gäste.'],
  kasse: ['Das ist die Kasse.', 'Oben steht, was reinkam, darunter, was rausging.'],
  werbung: ['Hier machst du Werbung.', 'Werbung bringt mehr Gäste, kostet aber Geld.'],
  preise: ['Hier stellst du die Preise ein.', 'Billig = viele Gäste. Teuer = mehr Geld pro Teller.'],
};
function einweisungHtml(id, k) {
  const t = EINWEISUNG[id]; if (!t || (k.gesehen || {})[id] || /[?&]ohneEinweisung/.test(location.search)) return '';   // ?ohneEinweisung nur für Tests
  return `<div class="einweisung" data-einw="${id}">${IMG('fig/nonna')}<div><b>${esc(t[0])}</b>${t.slice(1).map(x => `<p>${esc(x)}</p>`).join('')}<button class="knopf gruen klein" data-verstanden="${id}">Verstanden</button></div><button class="einw-zu" data-verstanden="${id}" aria-label="Schließen">✕</button></div>`;
}
function einweisungKnopf(box, neu) { $$('[data-verstanden]', box).forEach(b => b.onclick = () => { const k = T ? T.K : K(); k.gesehen = k.gesehen || {}; k.gesehen[b.dataset.verstanden] = true; profilSpeichern(); Ton.spiel('pling'); neu(); }); const e = $('[data-einw]', box); if (e && !(einweisungKnopf.gesagt = einweisungKnopf.gesagt || {})[e.dataset.einw]) { einweisungKnopf.gesagt[e.dataset.einw] = true; Vorlesen.sag($('b', e).textContent); } }   // jede Einweisung nur einmal vorlesen

// ---------- Vorrechnung für den Tag (User-Wunsch 17.11.2026): Was kostet das Team heute, was bringt es ungefähr? ----------
function offeneStundenHeute(bereiche) { let v = 0; for (let m = TAG.von * 60; m < TAG.bis * 60; m += 15) if (bereiche.some(r => planOffen(r, m))) v++; return v / 4; }
function lohnHeute(p) {
  const [a, b] = SCHICHTEN[p.schicht] || [9, 23]; let v = 0;
  for (let m = Math.max(a, TAG.von) * 60; m < Math.min(b, TAG.bis) * 60; m += 15) if (T.alleReviere.some(r => planOffen(r, m))) v++;
  return (p.lohn || p.wunsch) * v / 4 * (T.alter === 'junior' ? 0.5 : 1);
}
function proGastUmsatz() { const t = (T.K.kassenTage || []).filter(x => x.gaeste > 0).slice(-3); return t.length ? t.reduce((a, x) => a + x.umsatz, 0) / t.reduce((a, x) => a + x.gaeste, 0) : 17; }
function erwarteteGruppen() { let n = 0; for (const r of T.alleReviere) { const nf = (T.nachfrage || {})[r], kap = teamKapazitaet(r); n += nf != null ? Math.min(nf, kap) : kap; } return n; }
function vorrechnung() {
  const k = T.K, gruppen = erwarteteGruppen(), gaeste = Math.round(gruppen * 2.5), umsatz = Math.round(gaeste * proGastUmsatz());
  const loehne = Math.round(k.team.filter(p => p.kranktag !== k.tag).reduce((a, p) => a + lohnHeute(p), 0));
  const ware = Math.round(umsatz * WARENANTEIL), fix = KOSTEN.miete + (T.alter === 'junior' ? 0 : KOSTEN.strom);
  const nachfrage = T.alleReviere.reduce((a, r) => a + ((T.nachfrage || {})[r] || 0), 0);
  return { gruppen, gaeste, umsatz, loehne, ware, fix, gewinn: umsatz - loehne - ware - fix, mehrMoeglich: nachfrage > gruppen };
}
// Was würde diese Person heute kosten und bringen?
function vorrechnungMit(p) {
  // in jedem Bereich durchrechnen und den besten nehmen (den Bereich stellt man im Team-Reiter ein)
  const k = T.K, vor = erwarteteGruppen(); let best = 0, wo = null;
  for (const r of T.alleReviere) {
    k.team.push(Object.assign({}, p, { schicht: p.schicht || 'beides', lohn: p.wunsch, kranktag: -1, bereich: r }));
    try { const n = erwarteteGruppen() - vor; if (n > best) { best = n; wo = r; } } finally { k.team.pop(); }
  }
  const gaeste = Math.max(0, Math.round(best * 2.5));
  return { lohn: Math.round(lohnHeute(Object.assign({}, p, { schicht: p.schicht || 'beides' }))), gaeste, wo: wo && T.alleReviere.length > 1 ? WELT.reviere[wo].name : '', umsatz: Math.round(gaeste * proGastUmsatz() * (1 - WARENANTEIL)) };
}
function vorrechnungHtml() {
  const v = vorrechnung();
  return `<div class="vorrechnung"><b>Vorrechnung heute</b>
    <div class="r-zeile"><span>Erwartete Gäste</span><span>ca. ${v.gaeste}</span></div>
    <div class="r-zeile"><span>Umsatz</span><span class="plus">+${geld(v.umsatz)}</span></div>
    <div class="r-zeile"><span>Zutaten</span><span class="minus">−${geld(v.ware)}</span></div>
    <div class="r-zeile"><span>Löhne (zahlst du am Monatsende)</span><span class="minus">−${geld(v.loehne)}</span></div>
    ${v.fix ? `<div class="r-zeile"><span>Strom (am Monatsende)</span><span class="minus">−${geld(v.fix)}</span></div>` : ''}
    <div class="r-zeile summe"><span>${v.gewinn >= 0 ? 'Gewinn' : 'Verlust'} ungefähr</span><span class="${v.gewinn >= 0 ? 'plus' : 'minus'}">${geld(v.gewinn)}</span></div>
    ${v.mehrMoeglich ? '<p class="klein">Es wollen mehr Gäste kommen, als dein Team schafft. Mehr Leute = mehr Gäste. Neue Leute zählen ab morgen.</p>' : ''}</div>`;
}
