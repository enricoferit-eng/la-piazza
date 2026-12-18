// DEKO auf der Karte (nach den Fotos). Koordinaten in Plan-Pixeln 680 × 960, wie im Grundriss.
// bild = assets/piazza/obj/<bild>.webp · x,y = Mitte · g = Größe · dreh = Drehung in Grad · block = man kann nicht durchlaufen
// saison = nur 'winter' oder 'sommer' · licht = leuchtet abends
KARTE('deko', { liste: [
  // ---------- La Piazza: Wandlampen mit Efeu (Foto 1), Garderobe, Schirmständer, Tafel draußen ----------
  { bild: 'wandlampe', x: 345, y: 576, g: 11, dreh: 90, licht: true }, { bild: 'wandlampe', x: 425, y: 576, g: 11, dreh: 90, licht: true },
  { bild: 'wandlampe', x: 515, y: 576, g: 11, dreh: 90, licht: true }, { bild: 'wandlampe', x: 600, y: 576, g: 11, dreh: 90, licht: true },
  { bild: 'wandlampe', x: 655, y: 622, g: 11, dreh: 180, licht: true }, { bild: 'wandlampe', x: 655, y: 768, g: 11, dreh: 180, licht: true },
  { bild: 'wandlampe', x: 236, y: 576, g: 10, dreh: 90, licht: true },
  { bild: 'garderobe', x: 260, y: 798, g: 14, block: true }, { bild: 'schirmstaender', x: 290, y: 798, g: 9 },
  { bild: 'tafel', x: 362, y: 834, g: 14 }, { bild: 'blumenkasten', x: 190, y: 826, g: 22 }, { bild: 'blumenkasten', x: 440, y: 826, g: 22 }, { bild: 'blumenkasten', x: 575, y: 826, g: 22 },
  // ---------- Café Schwarzes Kloster (Fotos 8, 9): Zeitungen, Pflanzen, Lampen ----------
  { bild: 'zeitung', x: 232, y: 54, g: 16, block: true }, { bild: 'ficus', x: 140, y: 52, g: 15, block: true }, { bild: 'palme', x: 345, y: 180, g: 18, block: true },
  { bild: 'palme', x: 648, y: 178, g: 18, block: true }, { bild: 'ficus', x: 30, y: 112, g: 13, block: true },
  { bild: 'wandlampe', x: 60, y: 44, g: 10, dreh: -90, licht: true }, { bild: 'wandlampe', x: 205, y: 44, g: 10, dreh: -90, licht: true },
  { bild: 'teppich', x: 480, y: 150, g: 30 },
  // ---------- Nebenraum ----------
  { bild: 'palme', x: 449, y: 371, g: 14, block: true }, { bild: 'palme', x: 551, y: 371, g: 14, block: true },
  { bild: 'wandlampe', x: 444, y: 300, g: 10, dreh: 0, licht: true }, { bild: 'wandlampe', x: 556, y: 300, g: 10, dreh: 180, licht: true },
  // ---------- Garten: Laternen am Efeu (Foto 5, 7), im Sommer Blumen und Lavendel ----------
  { bild: 'laterne', x: 160, y: 250, g: 9, licht: true }, { bild: 'laterne', x: 160, y: 340, g: 9, licht: true }, { bild: 'laterne', x: 160, y: 430, g: 9, licht: true }, { bild: 'laterne', x: 160, y: 520, g: 9, licht: true },
  { bild: 'laterne', x: 410, y: 250, g: 9, licht: true }, { bild: 'laterne', x: 410, y: 340, g: 9, licht: true }, { bild: 'laterne', x: 410, y: 430, g: 9, licht: true }, { bild: 'laterne', x: 410, y: 520, g: 9, licht: true },
  { bild: 'felle', x: 279, y: 236, g: 10, saison: 'winter' },
  { bild: 'lavendel', x: 162, y: 222, g: 12, saison: 'sommer', block: true }, { bild: 'lavendel', x: 408, y: 222, g: 12, saison: 'sommer', block: true },
  { bild: 'olive', x: 162, y: 538, g: 14, saison: 'sommer', block: true }, { bild: 'olive', x: 408, y: 538, g: 14, saison: 'sommer', block: true },
  { bild: 'blumenkasten', x: 158, y: 295, g: 18, dreh: 90, saison: 'sommer' }, { bild: 'blumenkasten', x: 158, y: 395, g: 18, dreh: 90, saison: 'sommer' }, { bild: 'blumenkasten', x: 158, y: 470, g: 18, dreh: 90, saison: 'sommer' },
  { bild: 'blumenkasten', x: 412, y: 295, g: 18, dreh: 90, saison: 'sommer' }, { bild: 'blumenkasten', x: 412, y: 395, g: 18, dreh: 90, saison: 'sommer' }, { bild: 'blumenkasten', x: 412, y: 470, g: 18, dreh: 90, saison: 'sommer' },
] });
