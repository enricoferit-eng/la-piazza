'use strict';
// Grundlagen: Hilfen, Bilder, Ton, Vorlesen, Speichern.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const zuf = (a, b) => a + Math.random() * (b - a);
const zufInt = (a, b) => Math.floor(zuf(a, b + 1));
const wahl = arr => arr[Math.floor(Math.random() * arr.length)];
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
const abst = (a, b, c, d) => Math.hypot(c - a, d - b);
const mischen = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

// ---------- Bilder ----------
const BILD = {};
const BILD_PFAD = k => 'assets/piazza/' + k + (k.startsWith('boden/') ? '.jpg' : '.webp');
function bild(k) { return BILD[k]; }
function bildUrl(k) { return BILD_PFAD(k); }
function ladeBilder(liste, fortschritt) {
  let n = 0;
  return Promise.all(liste.map(k => new Promise(ok => {
    if (BILD[k]) { ok(); return; }
    const im = new Image(); im.onload = () => { BILD[k] = im; fortschritt && fortschritt(++n / liste.length); ok(); };
    im.onerror = () => { console.warn('Bild fehlt:', k); fortschritt && fortschritt(++n / liste.length); ok(); };
    im.src = BILD_PFAD(k);
  })));
}
function speiseBild(id) {
  const d = GERICHT[id]; const b = d && d.bild ? d.bild : id;
  return 'essen/' + b;
}
const IMG = (k, cls = '', alt = '') => `<img class="${cls}" src="${bildUrl(k)}" alt="${esc(alt)}" draggable="false">`;

// ---------- Speichern ----------
const SPEICHER_KEY = 'lp_' + RESTAURANT.id;
const Speicher = {
  lies(k, std) { try { const v = localStorage.getItem(SPEICHER_KEY + '_' + k); return v == null ? std : JSON.parse(v); } catch (e) { return std; } },
  schreib(k, v) { try { localStorage.setItem(SPEICHER_KEY + '_' + k, JSON.stringify(v)); } catch (e) {} },
  weg(k) { try { localStorage.removeItem(SPEICHER_KEY + '_' + k); } catch (e) {} },
};
// Geräte-Einstellungen (gelten für alle Konten auf diesem Gerät)
const EIN = Object.assign({
  ton: { gesamt: 0.8, musik: 0.5, stimmen: 1, geraeusche: 0.8, vorlesen: false },
  textGross: false, saison: 'auto', erstStart: true,
  eltern: { code: '', sperre: false, limitMin: 0, pauseMin: 30, heute: { datum: '', sek: 0 } },
}, Speicher.lies('einstellungen', {}));
if (!EIN.ton || typeof EIN.ton !== 'object' || Array.isArray(EIN.ton)) EIN.ton = { gesamt: 0.8, musik: 0.5, stimmen: 1, geraeusche: 0.8, vorlesen: false };   // B-018: kaputte Ton-Einstellung: Standardwerte
function speichereEin() { Speicher.schreib('einstellungen', EIN); }

// ---------- Ton ----------
const Ton = {
  ctx: null, puffer: {}, musikEl: null, musikName: '', getippt: false, musikWunsch: null,
  init() {
    if (!this.getippt) { this.getippt = true; if (this.musikWunsch) this.musik(this.musikWunsch); }   // B-008: Musik erst nach dem ersten Fingertipp laden
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    this.ladeZeit = performance.now(); this.laden();
  },
  // B-045: Geräusche laden; fehlt beim Abspielen eines, wird einmal nachgeladen
  laden() {
    ['glocke', 'muenzen', 'tipp', 'pling', 'warnung', 'erfolg', 'brutzeln', 'schneiden', 'bon'].filter(n => !this.puffer[n]).forEach(n =>
      fetch('assets/piazza/ton/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(p => { this.puffer[n] = p; }).catch(() => {}));
  },
  spiel(n, lautst = 1) {
    if (this.ctx && !this.puffer[n] && !this.nochmalGeladen && performance.now() - this.ladeZeit > 5000) { this.nochmalGeladen = true; this.laden(); }
    if (!this.ctx || !this.puffer[n]) return;
    const v = EIN.ton.gesamt * EIN.ton.geraeusche * lautst; if (v <= 0) return;
    const q = this.ctx.createBufferSource(), g = this.ctx.createGain(); q.buffer = this.puffer[n]; g.gain.value = v; q.connect(g).connect(this.ctx.destination); q.start();
  },
  musik(name) {
    if (!this.getippt) { this.musikWunsch = name || null; return; }   // B-008: noch kein Fingertipp: merken, nichts laden
    if (!this.musikEl) { this.musikEl = new Audio(); this.musikEl.loop = true; }
    if (name && this.musikName !== name) { this.musikName = name; this.musikEl.src = 'assets/piazza/ton/' + name + '.mp3'; }
    this.musikEl.volume = klemm(EIN.ton.gesamt * EIN.ton.musik * 0.6, 0, 1);
    if (name && this.musikEl.volume > 0) this.musikEl.play().catch(() => {}); else if (!name) this.musikEl.pause();
  },
  // B-019: App im Hintergrund: Musik anhalten, Geräusche schlafen legen; zurück: nur weiter, wenn die Musik an war und lief
  weg() { this.musikLief = !!(this.musikEl && !this.musikEl.paused); if (this.musikEl) this.musikEl.pause(); if (this.ctx && this.ctx.suspend) this.ctx.suspend().catch(() => {}); },
  zurueck() { if (this.ctx && this.ctx.resume) this.ctx.resume().catch(() => {}); if (this.musikLief && this.musikEl && EIN.ton.gesamt * EIN.ton.musik > 0) this.musikEl.play().catch(() => {}); this.musikLief = false; },
  tempo(t) { if (this.musikEl) this.musikEl.playbackRate = t; },
  lautstaerke() { if (this.musikEl) this.musikEl.volume = klemm(EIN.ton.gesamt * EIN.ton.musik * 0.6, 0, 1); },
};

// ---------- Vorlesen (Browser-Stimme, Deutsch) ----------
const Vorlesen = {
  stimme: null,
  init() { const w = () => { const v = speechSynthesis.getVoices(); this.stimme = v.find(s => /de(-|_)DE/i.test(s.lang) && /Anna|Petra|Helena|Google|female/i.test(s.name)) || v.find(s => /^de/i.test(s.lang)) || null; }; if ('speechSynthesis' in window) { w(); speechSynthesis.onvoiceschanged = w; } },
  sag(text, immer) {
    if (!('speechSynthesis' in window)) return;
    if (!EIN.ton.vorlesen) return;   // Vorlesen aus: nie sprechen (auch nicht mit „immer“ oder bei Mini)
    const v = EIN.ton.gesamt * EIN.ton.stimmen; if (v <= 0) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text).replace(/[✓★€]/g, '')); u.lang = 'de-DE'; u.rate = 1.0; u.pitch = 1.05; u.volume = v; if (this.stimme) u.voice = this.stimme;
    speechSynthesis.speak(u);
  },
  stopp() { if ('speechSynthesis' in window) speechSynthesis.cancel(); },
};

// ---------- Geld je Altersgruppe ----------
function geld(betrag, alter = SPIEL.profil && SPIEL.profil.alter) {
  if (alter === 'profi') return betrag.toFixed(2).replace('.', ',') + ' €';
  return Math.round(betrag) + ' €';
}
function preisFuer(betrag, alter = SPIEL.profil && SPIEL.profil.alter) { return alter === 'profi' ? Math.round(betrag * 100) / 100 : Math.max(1, Math.round(betrag)); }
const muenzenText = n => Math.round(n).toLocaleString('de-DE') + ' €';
const uhrText = min => String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(Math.floor(min % 60)).padStart(2, '0');

// Namensfilter für Fantasienamen (Konzept Abschnitt 13)
const SCHIMPF = ['arsch', 'fick', 'scheiß', 'scheiss', 'hure', 'fotze', 'wichser', 'nazi', 'hitler', 'idiot', 'depp', 'spast', 'schlampe', 'penis', 'sex', 'kack', 'blöd', 'doof', 'mist'];
function nameOk(n) { const s = n.toLowerCase().replace(/[^a-zäöüß]/g, ''); return n.trim().length >= 2 && n.trim().length <= 16 && !SCHIMPF.some(w => s.includes(w)); }
function code(n) { let s = ''; for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10); return s; }
