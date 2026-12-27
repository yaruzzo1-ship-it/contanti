// Il quadro in alto: covoni e stagno a pennellate. Non legge i dati dell'app, riceve ordini:
// scena(tipo), saldo(n), mossa(tipo, indietro), stagno(ninfee). Fermo finché non succede qualcosa.
const quadro = (() => {
  const L = 375, A = 280; // misure del quadro; lo schermo le ingrandisce
  const tela = document.getElementById('tela'), c = tela.getContext('2d');
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  let S = 1; // pixel veri per ogni misura del quadro

  // ---- attrezzi
  const dado = (seme) => () => { seme = (seme + 0x6D2B79F5) | 0; let t = Math.imul(seme ^ (seme >>> 15), 1 | seme); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const impronta = (s) => { let h = 2166136261; for (const x of String(s)) h = Math.imul(h ^ x.codePointAt(0), 16777619); return h >>> 0; };
  const stringi = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const misto = (a, b, t) => a + (b - a) * t;
  const dolce = (t) => { t = stringi(t); return t * t * (3 - 2 * t); };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const tinta = ([r, g, b], d = 0, caldo = 0) => `rgb(${stringi(r + d + caldo, 0, 255) | 0},${stringi(g + d + caldo * .2, 0, 255) | 0},${stringi(b + d - caldo, 0, 255) | 0})`;
  const foglio = (w, h, scala = 1) => { const f = document.createElement('canvas'); f.width = Math.ceil(w * scala); f.height = Math.ceil(h * scala); const x = f.getContext('2d', { willReadFrequently: scala === 1 }); x.scale(scala, scala); x.lineCap = 'round'; return x; };

  // Una pennellata: setole affiancate, ognuna di un tono un po' diverso.
  function colpo(x, cx, cy, ang, lungo, largo, col, r, piega = 0) {
    const n = Math.max(2, Math.round(largo / 1.3)), co = Math.cos(ang), si = Math.sin(ang);
    x.lineWidth = largo / n * 1.7;
    for (let i = 0; i < n; i++) {
      const o = (i / (n - 1) - .5) * largo, a = -lungo / 2 * (.62 + r() * .55), b = lungo / 2 * (.62 + r() * .55), p = o + piega * lungo;
      x.strokeStyle = tinta(col, (r() - .5) * 30 + (i === 0 ? 12 : i === n - 1 ? -10 : 0));
      x.beginPath(); x.moveTo(cx + a * co - o * si, cy + a * si + o * co);
      x.quadraticCurveTo(cx - p * si, cy + p * co, cx + b * co - o * si, cy + b * si + o * co); x.stroke();
    }
  }

  // Dal bozzetto a tinte piatte al dipinto: ogni pennellata prende il colore che ha sotto e lo sporca un po'.
  // Si ferma ogni 40 pennellate: chi la chiama decide quando andare avanti, e la pagina non resta bloccata.
  function* dipingi(x, sotto, w, h, passi, verso, accenti, seme) {
    const r = dado(seme), px = sotto.getImageData(0, 0, w, h).data;
    const leggi = (a, b) => { const i = ((stringi(b | 0, 0, h - 1)) * w + stringi(a | 0, 0, w - 1)) * 4; return px[i + 3] < 128 ? null : [px[i], px[i + 1], px[i + 2]]; };
    for (const [lungo, largo, fitto, sporco] of passi) {
      const punti = [];
      for (let b = -fitto / 2; b < h + fitto; b += fitto) for (let a = -fitto / 2; a < w + fitto; a += fitto) punti.push([a + (r() - .5) * fitto * 1.6, b + (r() - .5) * fitto * 1.6]);
      for (let i = punti.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [punti[i], punti[j]] = [punti[j], punti[i]]; }
      let fatte = 0;
      for (const [a, b] of punti) {
        if (++fatte % 40 === 0) yield;
        let col = leggi(a, b); if (!col) continue;
        const ang = verso(a, b) + (r() - .5) * .5, l = lungo * (.7 + r() * .6);
        // vicino a un bordo netto la pennellata si accorcia, così le forme restano
        const q = leggi(a + Math.cos(ang) * l * .5, b + Math.sin(ang) * l * .5), u = leggi(a - Math.cos(ang) * l * .5, b - Math.sin(ang) * l * .5);
        const salto = Math.max(...[q, u].map((k) => (k ? Math.abs(k[0] - col[0]) + Math.abs(k[1] - col[1]) + Math.abs(k[2] - col[2]) : 200)));
        const acc = accenti(a, b);
        if (acc && r() < .13) col = col.map((v, i) => misto(v, acc[r() * acc.length | 0][i], .55));
        const caldo = (r() - .5) * sporco * 1.3, d = (r() - .5) * sporco;
        colpo(x, a, b, ang, salto > 90 ? l * .45 : l, largo * (.75 + r() * .5), [col[0] + d + caldo, col[1] + d, col[2] + d - caldo], r, (r() - .5) * .16);
      }
    }
  }
  const sfuma = (x, x0, y0, x1, y1, ...tappe) => { const g = x.createLinearGradient(x0, y0, x1, y1); tappe.forEach(([p, col]) => g.addColorStop(p, col)); return g; };
  const macchia = (x, a, b, rx, ry, col, giro = 0) => { x.fillStyle = col; x.beginPath(); x.ellipse(a, b, rx, ry, giro, 0, 7); x.fill(); };
  const forma = (x, col, d) => { x.fillStyle = col; x.fill(new Path2D(d)); };

  // ---- monete
  function moneta(x, a, b, raggio, piatta = 1, giro = 0, bruno = '#7a4212') { // piatta: 1 di faccia, vicino a 0 di taglio
    x.save(); x.translate(a, b); x.rotate(giro); x.lineCap = 'round';
    const w = Math.max(raggio * Math.abs(piatta), raggio * .16), e = (dx, dy, k, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(dx, dy, w * k, raggio * k, 0, 0, 7); x.fill(); };
    e(raggio * .1, raggio * .12, 1.06, bruno); e(0, 0, 1, '#c98618'); e(-w * .05, -raggio * .05, .84, '#f3b92e');
    x.lineWidth = raggio * .2; x.strokeStyle = '#fff0a6'; x.beginPath(); x.ellipse(0, 0, w * .82, raggio * .82, 0, 3.3, 4.9); x.stroke();
    x.strokeStyle = '#d8901a'; x.beginPath(); x.ellipse(0, 0, w * .8, raggio * .8, 0, .3, 1.7); x.stroke();
    if (raggio > 5 && w > raggio * .4) { x.scale(w / raggio, 1); x.strokeStyle = bruno; x.lineWidth = raggio * .17; x.beginPath(); x.arc(raggio * .1, 0, raggio * .42, .8, 5.5); x.moveTo(-raggio * .52, -raggio * .13); x.lineTo(raggio * .16, -raggio * .13); x.moveTo(-raggio * .52, raggio * .13); x.lineTo(raggio * .1, raggio * .13); x.stroke(); }
    x.restore();
  }
  // monete posate nell'erba: di sbieco, con l'ombra e qualche filo davanti
  function posata(x, a, b, raggio, giro, ombra, erba, seme) {
    const r = dado(seme); macchia(x, a + raggio * .5, b + raggio * .5, raggio * 1.25, raggio * .5, ombra);
    x.save(); x.translate(a, b); x.scale(1, .62); moneta(x, 0, 0, raggio, 1, giro); x.restore();
    for (let i = 0; i < 3; i++) colpo(x, a + (i - 1) * raggio * .8, b + raggio * .66, (r() - .5) * .5, raggio * 1.1, 2, erba, r, .1);
  }

  // ---- covoni: tetto di paglia a cono sopra un corpo un po' più stretto
  const CW = 170, CA = 150; // base al centro in fondo: (85, 138)
  const LUCI = {
    entrata: { tetto: ['#fff0a8', '#f4c552', '#a8755a'], corpo: ['#f9d877', '#dfa347', '#7f638f'], gronda: '#8a5f77', accenti: ['#f59f62', '#e58fae', '#8d7fc4', '#fff7cf'] },
    uscita: { tetto: ['#ffd36b', '#d2603f', '#6e3a6e'], corpo: ['#f08a45', '#97405a', '#4c2f6b'], gronda: '#47265c', accenti: ['#ff7a3c', '#ffb74d', '#7b5bc0', '#e2506a'] },
    trasferimento: { tetto: ['#f0dcc4', '#b79fae', '#6d7ba6'], corpo: ['#dcc0a8', '#9489a8', '#55668f'], gronda: '#50608a', accenti: ['#f0b9a0', '#9cc4dc', '#c9a7cf', '#fbeed5'] },
  };
  function* covone(nome) {
    const l = LUCI[nome], s = foglio(CW, CA), x = foglio(CW, CA, S);
    forma(s, sfuma(s, 28, 0, 142, 0, [0, l.corpo[0]], [.42, l.corpo[1]], [1, l.corpo[2]]), 'M34 76Q28 108 36 138H134Q142 108 136 76Z');
    forma(s, l.gronda, 'M30 78Q85 100 140 78L137 90Q85 110 33 90Z');
    forma(s, sfuma(s, 22, 40, 148, 60, [0, l.tetto[0]], [.45, l.tetto[1]], [1, l.tetto[2]]), 'M85 3Q60 34 20 78Q50 94 85 94T150 78Q110 34 85 3Z');
    const verso = (a, b) => { const t = b < 92 - Math.abs(a - 85) * .2; return t ? Math.atan2(b + 14, (a - 85) * 1.15) : Math.PI / 2 + (a - 85) * -.002; };
    const acc = l.accenti.map(rgb);
    yield* dipingi(x, s, CW, CA, [[20, 6, 6, 26], [15, 3.6, 5, 34], [11, 2, 5, 44]], verso, () => acc, 77);
    const r = dado(5); // paglia che spunta: niente contorni netti
    for (let i = 0; i < 46; i++) { const u = r() * 2 - 1, col = rgb(l.tetto[u < -.2 ? 0 : u < .4 ? 1 : 2]); colpo(x, 85 + u * 62, 78 + (1 - u * u) * 15 + r() * 4, 1.57 - u * .5, 9, 1.8, col, r); }
    for (let i = 0; i < 9; i++) colpo(x, 85 + (r() - .5) * 5, 9 + r() * 6, -1.57 + (r() - .5) * .9, 9, 1.6, rgb(l.tetto[i % 2]), r);
    return x.canvas;
  }
  const metti = (x, img, a, b, scala, inclina = 0, alto = 1) => { x.save(); x.translate(a, b); x.transform(1, 0, -inclina, 1, 0, 0); x.scale(scala, scala * alto); x.drawImage(img, -85, -138, CW, CA); x.restore(); };

  // Rimpicciolisce e riallarga: sfuma in ogni browser (Safari non ha `filter` sulle tele).
  const sfoca = (s, q) => { const p = foglio(L / q, A / q); p.imageSmoothingQuality = 'high'; p.drawImage(s.canvas, 0, 0, L / q, A / q); s.imageSmoothingQuality = 'high'; s.drawImage(p.canvas, 0, 0, L, A); };

  // ---- fondi
  const FONDI = {
    entrata(s) {
      s.fillStyle = sfuma(s, 0, 0, 0, 122, [0, '#79b6d6'], [.5, '#b5dbdf'], [1, '#fde3c0']); s.fillRect(0, 0, L, 124);
      [[60, 74, 58, 12], [120, 58, 44, 9], [250, 88, 60, 9], [240, 40, 60, 10], [350, 54, 40, 9]].forEach(([a, b, w, h]) => { macchia(s, a, b, w, h, '#fbeee2'); macchia(s, a + 8, b + 6, w * .8, h * .5, '#d8c5df'); });
      forma(s, '#86a9c4', 'M0 112Q60 92 130 106T270 98T375 108V130H0Z');
      forma(s, '#4f8c7c', 'M0 116Q18 98 34 110Q48 92 66 108Q84 102 96 114L150 118Q178 100 200 112Q230 94 250 110Q280 92 300 108Q330 94 346 110L375 106V132H0Z');
      forma(s, '#e98f62', 'M104 108l12-9 14 9v0zM312 110l10-8 13 8z'); forma(s, '#fbe6cb', 'M107 108h20v10h-20zM314 110h18v8h-18z');
      s.fillStyle = sfuma(s, 0, 122, 0, A, [0, '#f3dd86'], [.35, '#e3c65b'], [1, '#97a84a']); s.fillRect(0, 122, L, A);
      forma(s, '#c6cf72', 'M0 140Q120 130 375 146V156Q160 144 0 154Z'); forma(s, '#7e78ab', 'M190 196Q270 186 352 206Q300 222 200 214Z'); forma(s, '#8b86b5', 'M58 160Q92 154 124 163Q96 171 62 168Z');
    },
    uscita(s) {
      s.fillStyle = sfuma(s, 0, 0, 0, 122, [0, '#5c66ae'], [.35, '#b877a6'], [.68, '#f2895f'], [1, '#ffd278']); s.fillRect(0, 0, L, 124);
      [[90, 46, 90, 9, '#e98a7e'], [280, 34, 80, 8, '#8b6fb4'], [200, 68, 100, 8, '#ffb469'], [330, 78, 60, 7, '#f0706a'], [40, 84, 50, 7, '#ffd98a']].forEach(([a, b, w, h, k]) => macchia(s, a, b, w, h, k));
      macchia(s, 74, 100, 34, 26, '#ffdf8e');
      forma(s, '#7566a8', 'M0 112Q50 104 110 112T230 104T375 110V130H0Z'); forma(s, '#54437f', 'M0 118Q30 108 60 117L150 120Q190 106 226 117Q260 104 300 116L375 112V132H0Z');
      s.fillStyle = sfuma(s, 0, 122, 0, A, [0, '#f6a257'], [.3, '#d96a4c'], [.65, '#a94a5e'], [1, '#6c3a6c']); s.fillRect(0, 122, L, A);
      forma(s, '#ffc36a', 'M0 132Q80 126 170 136Q90 144 0 142Z'); forma(s, '#4a2c66', 'M150 200Q200 190 262 200Q330 232 356 262Q270 262 190 232Z'); forma(s, '#5a3570', 'M48 162Q84 158 104 163Q124 176 126 182Q92 180 56 170Z');
    },
    trasferimento(s) {
      s.fillStyle = sfuma(s, 0, 0, 0, 124, [0, '#a9c3dc'], [.6, '#d2d9e4'], [1, '#f2e2da']); s.fillRect(0, 0, L, 126);
      [[80, 40, 80, 14, '#dfe5ec'], [260, 60, 90, 14, '#f4e6df'], [330, 26, 60, 10, '#c4d0e4']].forEach(([a, b, w, h, k]) => macchia(s, a, b, w, h, k));
      forma(s, '#b4c4d6', 'M0 104Q70 90 150 102T375 96V130H0Z');
      [128, 150, 168, 190, 208, 230, 250].forEach((a, i) => { const h = [46, 60, 52, 66, 50, 58, 42][i], w = 7 + i % 3; s.fillStyle = i % 2 ? '#83a0b0' : '#97aec2'; s.beginPath(); s.moveTo(a, 118 - h); s.quadraticCurveTo(a + w * 1.7, 104, a + 2, 121); s.lineTo(a - 2, 121); s.quadraticCurveTo(a - w * 1.7, 104, a, 118 - h); s.fill(); });
      forma(s, '#c98f86', 'M20 110l12-9 14 9zM336 108l10-8 13 8z'); forma(s, '#efe3da', 'M23 110h20v10H23zM338 108h18v11h-18z');
      s.fillStyle = sfuma(s, 0, 122, 0, A, [0, '#cfd9cf'], [.4, '#a9bfae'], [1, '#7894a0']); s.fillRect(0, 120, L, A);
      forma(s, '#e6cfc4', 'M0 200Q190 186 375 200V216Q190 204 0 218Z'); forma(s, '#d9c1c2', 'M0 214Q190 202 375 214V222Q190 212 0 226Z');
      forma(s, '#7f8fb4', 'M40 186Q80 180 126 190Q90 198 46 194ZM262 186Q300 180 352 190Q310 198 268 194Z');
    },
    debiti(s) {
      s.fillStyle = sfuma(s, 0, 0, 0, A, [0, '#3d7a6c'], [.25, '#4f8fa0'], [.6, '#4a78a4'], [1, '#3f5b94']); s.fillRect(0, 0, L, A);
      [[30, 30, 60, 46, '#2f6a50'], [120, 14, 60, 30, '#3f8058'], [220, 20, 70, 34, '#2f6d5a'], [330, 26, 70, 48, '#3a7a50'], [180, 128, 76, 26, '#a6b9d8'], [262, 162, 60, 18, '#d9b4c8'], [70, 172, 70, 20, '#8f8ec8'], [320, 118, 50, 20, '#5d6fb4'], [130, 214, 90, 18, '#5a57a0'], [300, 222, 80, 18, '#6f9fb0'], [40, 112, 44, 16, '#3f7f70']].forEach(([a, b, w, h, k]) => macchia(s, a, b, w, h, k));
      sfoca(s, 15);
    },
  };
  const ACCENTI = {
    entrata: (a, b) => (b < 106 ? CIELO : PRATO), uscita: (a, b) => (b < 112 ? FUOCO : BRACE), trasferimento: () => BRINA, debiti: () => ACQUA,
  };
  const [CIELO, PRATO, FUOCO, BRACE, BRINA, ACQUA] = [['#ffd9c9', '#cfe9f4', '#fff6df'], ['#f7a35c', '#8fbf5e', '#f7ecab', '#b58cc0', '#e8836a'], ['#ffe08a', '#ff8f6b', '#9a86cf'], ['#ff9a4a', '#7a55b5', '#e8556a', '#ffc46a'], ['#f6d2b8', '#8fb0d8', '#c3dcb4', '#e2b4c4', '#fff4e4'], ['#7fd0c0', '#8a7fd0', '#e6b9d2', '#bfe0e8', '#4aa070']].map((l) => l.map(rgb));
  const onde = (a, b) => Math.sin(a * .021 + b * .05) * .22;
  const VERSI = {
    entrata: (a, b) => (b < 98 ? onde(a, b) - .12 : b < 122 ? 1.45 + onde(a, b) : onde(a, b) * .5 + (b > 175 ? (a - 187) * -.0016 : 0)),
    uscita: (a, b) => (b < 104 ? onde(a, b) : b < 122 ? .15 : onde(a, b) * .5),
    trasferimento: (a, b) => (b < 120 && b > 56 && Math.abs(a - 189) < 74 && Math.sin((a - 128) * .31) > -.2 ? 1.5 : onde(a, b) * .7),
    debiti: (a, b) => (b < 60 ? 1.5 + onde(a, b) : onde(a, b) * .35),
  };
  const PASSI = { trasferimento: [[13, 6.5, 6.5, 22], [8, 4, 4.6, 30], [4.5, 2.8, 5, 40]], altri: [[24, 7.5, 8, 24], [15, 4.4, 5.6, 32], [9, 2.6, 5.6, 40]] };
  const SOLI = { entrata: [298, 82, 13, ['#fff3c4', '#ffe79a', '#fffbe6', '#ffd98a'], ['#fff1c9', '#ffe3b8', '#fbe9d8']], uscita: [74, 98, 16, ['#ff7a3a', '#f4552f', '#ff9a4a', '#ffb765'], ['#ffd58a', '#ffb56a', '#ffe49a']] };

  const pronti = {}; // fondi e covoni già dipinti
  const tele = {}; // quelli a metà
  function* fondo(nome) {
    const s = foglio(L, A), x = foglio(L, A, S), r = dado(31); tele[nome] = x.canvas; FONDI[nome](s);
    yield* dipingi(x, s, L, A, PASSI[nome] || PASSI.altri, VERSI[nome], ACCENTI[nome], impronta(nome));
    if (SOLI[nome]) { // un sole di sole pennellate, come in Impression, soleil levant
      const [a, b, q, disco, alone] = SOLI[nome];
      for (let i = 0; i < 46; i++) { const g = r() * 6.3, d = q * (1.15 + r() * 1.1); colpo(x, a + Math.cos(g) * d, b + Math.sin(g) * d * .9, g + 1.57, 10, 2.6, rgb(alone[i % alone.length]), r); }
      macchia(x, a, b, q, q * .96, disco[0]);
      for (let i = 0; i < 26; i++) { const g = r() * 6.3, d = Math.sqrt(r()) * q * .72; colpo(x, a + Math.cos(g) * d, b + Math.sin(g) * d, -.25 + (r() - .5) * .7, q * .62, 3.2, rgb(disco[i % disco.length]), r, .08); }
    }
    if (nome === 'entrata') { // papaveri
      for (let i = 0; i < 60; i++) { const b = 168 + r() * 108, a = r() * L; if (a > 130 && a < 300 && b < 214) continue; const q = 1.3 + (b - 160) * .017; macchia(x, a + q * .3, b + q * .3, q * 1.1, q * .8, '#a62a30'); macchia(x, a, b, q, q * .75, ['#e8492f', '#f36f45', '#dd3d4c'][i % 3]); }
    }
    if (nome === 'debiti') { // il ponte giapponese, poi foglie larghe di sfondo e fili di salice
      const arco = (t, dy) => [t * 395 - 10, 90 * (1 - t) ** 2 + 60 * t * (1 - t) + 90 * t * t + dy], lungoArco = (dy, w, toni) => { for (let i = 0; i <= 46; i++) { const t = i / 46, [a, b] = arco(t, dy); colpo(x, a, b, (t - .5) * .62, 13, w, rgb(toni[i % toni.length]), r); } };
      lungoArco(13, 8, ['#2a5f60', '#33706a', '#244f5c']); lungoArco(3, 6, ['#6fae92', '#8cc7a4', '#5d9c88', '#a7d6b0']);
      for (let i = 1; i < 18; i++) { const [a, b] = arco(i / 18, -8); colpo(x, a, b, 1.57, 17, 2.4, rgb(i % 2 ? '#8cc7a4' : '#6fae92'), r); }
      lungoArco(-17, 3.4, ['#a7d6b0', '#8cc7a4', '#c3e4c0']);
      for (let i = 0; i < 26; i++) { const b = 98 + r() * 176, a = r() * L; foglia(x, a, b, (9 + r() * 10) * (.6 + b / 380), i * 7 + 3, .85); }
      for (let i = 0; i < 30; i++) { const a = i < 15 ? r() * 70 : L - r() * 80; colpo(x, a, 10 + r() * 66, 1.57 + (r() - .5) * .16, 34, 2.4, rgb(['#5c9a55', '#8fbd62', '#3a7a4c'][i % 3]), r, .05); }
    } else {
      pronti['covone-' + nome] = yield* covone(nome);
      if (nome !== 'trasferimento') metti(x, pronti['covone-' + nome], nome === 'uscita' ? 76 : 88, 164, .4); // quello lontano
      const [ombra, erba] = { entrata: ['#6f6a9ecc', '#a9b04c'], uscita: ['#4a2c66cc', '#a94a4e'], trasferimento: ['#6f80a4cc', '#8fa890'] }[nome];
      ({ entrata: [[318, 188, 9, .4], [336, 197, 7.5, -.5], [300, 199, 7, 1], [112, 198, 8, -.3], [48, 193, 6.5, .6]], uscita: [[322, 187, 9, .4], [340, 197, 7, -.5], [118, 199, 8.5, -.3], [102, 198, 6.5, .7], [36, 190, 6, .2]], trasferimento: [[150, 178, 6.5, .4], [226, 176, 6.5, -.4], [186, 170, 5.5, .8]] })[nome]
        .forEach(([a, b, q, g], i) => posata(x, a, b, q, g, ombra, rgb(erba), i + 9));
    }
    if (nome === 'debiti') [[24, 195, 7.5, .4], [38, 203, 6.5, -.5], [346, 188, 7.5, -.3], [334, 199, 6, .6]].forEach(([a, b, q, g], i) => posata(x, a, b, q, g, '#2d4a6ecc', rgb('#5c9a55'), i + 40));
    // in basso la luce finisce: le pennellate d'ombra si infittiscono finché la scena diventa il campo sotto l'app
    for (let i = 0; i < 1100; i++) { const b = 188 + r() * 100; if (r() > ((b - 188) / 46) ** 2) continue; colpo(x, r() * L, b, onde(i, b) * .7 + (r() - .5) * .3, 26 + r() * 12, 7, TONI[nome][r() * 7 | 0].map((v) => v * (.88 + r() * .24)), r, .05); if (i % 30 === 0) yield; }
    x.globalAlpha = .05; x.lineWidth = .5; x.strokeStyle = '#fff'; x.beginPath(); for (let a = 0; a < L; a += 2.5) { x.moveTo(a, 0); x.lineTo(a, A); } x.stroke(); // la trama della tela
    x.strokeStyle = '#000'; x.beginPath(); for (let b = 0; b < A; b += 2.5) { x.moveTo(0, b); x.lineTo(L, b); } x.stroke(); x.globalAlpha = 1;
    pronti[nome] = x.canvas; miniatura(nome);
  }
  // Il quadretto sul tasto della scheda: un ritaglio del dipinto vero, con il soggetto in mezzo.
  function miniatura(nome) {
    const m = document.querySelector(`#tipi [data-tipo="${nome}"] canvas`), x = m.getContext('2d'), covone = pronti['covone-' + nome];
    m.width = 200; m.height = 106; x.scale(200 / 208, 106 / 110); x.translate(-108, -100); x.lineCap = 'round'; x.drawImage(pronti[nome], 0, 0, L, A);
    if (nome === 'entrata') { metti(x, covone, 212, 205, .66); moneta(x, 150, 124, 12, .9, .2); moneta(x, 270, 138, 12, .7, -.3); }
    if (nome === 'uscita') { metti(x, covone, 188, 205, .66, .06); moneta(x, 256, 138, 11, .7, .3); moneta(x, 290, 120, 13, .9, -.2); }
    if (nome === 'trasferimento') { metti(x, covone, 148, 196, .5); metti(x, covone, 276, 196, .5); carretto(x, 204, 202, 0, false, 0); for (const a of [196, 206]) moneta(x, a, 180, 7, .9, a); }
    if (nome === 'debiti') [[158, 176, 24, 1, 0], [226, 196, 27, 1, 2], [280, 164, 22, 0, 4]].forEach(([a, b, q, o, k]) => { foglia(x, a, b + 3, q * 1.4, a); fiore(x, a, b, q, o, FIORI[k], 1, 3); });
    x.setTransform(1, 0, 0, 1, 0, 0); strappa(x, 200, 106);
  }
  // Dipinge a fettine di 9 millesimi, prima il quadro aperto e poi gli altri. Quello aperto si vede nascere sopra il vecchio.
  let lavori = {}, turno = 0;
  function lavora() {
    turno = 0; const n = ['campo-' + nome, nome, ...quadretti.keys(), ...Object.keys(FONDI).flatMap((k) => [k, 'campo-' + k])].find((k) => !pronti[k]); if (!n) return;
    lavori[n] ??= n.startsWith('campo-') ? campo(n.slice(6)) : quadretti.has(n) ? soggetto(n) : fondo(n); const fine = performance.now() + 9; while (!lavori[n].next().done && performance.now() < fine);
    if (n === nome) { if (pronti[n]) avvia(); else if (!calma.matches) c.drawImage(tele[n], 0, 0, L, A); }
    turno = setTimeout(lavora, n.endsWith(nome) ? 4 : 30);
  }

  // ---- ninfee
  function foglia(x, a, b, q, seme, vita = 1) {
    const r = dado(seme), giro = r() * 6.3; x.save(); x.translate(a, b); x.scale(vita, vita * .42); x.globalAlpha *= stringi(vita * 1.6);
    x.fillStyle = '#234f5599'; x.beginPath(); x.arc(q * .12, q * .4, q * 1.04, 0, 7); x.fill();
    x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, q, giro + .28, giro + 6); x.closePath(); x.fillStyle = '#4b8f56'; x.fill(); x.save(); x.clip();
    for (let i = 0; i < 17; i++) { const g = giro + .3 + i * .335; colpo(x, Math.cos(g) * q * .62, Math.sin(g) * q * .62, g, q * .8, q * .2, rgb(['#5a9e5c', '#7bb566', '#4a8a60', '#8fc173', '#4f9470'][r() * 5 | 0]), r, (r() - .5) * .3); }
    x.restore(); x.lineWidth = 1.6; x.strokeStyle = '#c3dc8e'; x.beginPath(); x.arc(0, 0, q * .97, 3.4, 5.4); x.stroke(); x.restore();
  }
  const FIORI = [['#ee8fb4', '#c2527f', '#fbd3e0'], ['#fbf1e2', '#d9a9b4', '#ffffff'], ['#f8d468', '#d0862c', '#fff2b4'], ['#c2a3ea', '#7c56b8', '#ebdcfb'], ['#f59a78', '#c4503c', '#ffd4bd'], ['#a9cdf2', '#5a80c0', '#e4f1fd']];
  const coloreDi = (nome) => FIORI[impronta(nome) % FIORI.length];
  // Petali in tre giri, messi nello spazio: da chiuso puntano in su, da aperto si stendono.
  function fiore(x, a, b, q, o, [base, scuro, chiaro], vita, seme) {
    x.save(); x.translate(a, b); x.scale(vita, vita); x.globalAlpha *= stringi(vita * 1.6); x.lineCap = 'round';
    const petali = [];
    [[9, .3, 1], [8, .78, .9], [6, 1.12, .74]].forEach(([n, alza, lungo], g) => { for (let i = 0; i < n; i++) petali.push([i / n * 6.283 + g * .35 + seme % 7, misto(1.3 + g * .08, alza, o), lungo, g]); });
    petali.sort((p, u) => Math.sin(p[0]) - Math.sin(u[0]) || p[3] - u[3]);
    const disegna = ([f, e, lungo, g]) => {
      const px = Math.cos(f) * Math.cos(e) * q * 1.25 * lungo, py = -Math.sin(e) * q * misto(1.35, 1.05, o) * lungo + Math.sin(f) * Math.cos(e) * q * .62 * lungo, l = Math.hypot(px, py) || 1, w = q * misto(.42, .27, o), nx = -py / l * w, ny = px / l * w;
      const tratto = (k) => { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(px * .3 + nx * k, py * .3 + ny * k, px * .8 + nx * k, py * .8 + ny * k, px, py); x.bezierCurveTo(px * .8 - nx * k, py * .8 - ny * k, px * .3 - nx * k, py * .3 - ny * k, 0, 0); };
      tratto(1.15); x.fillStyle = scuro; x.fill(); tratto(.88); x.fillStyle = base; x.fill();
      x.lineWidth = q * .11; x.strokeStyle = chiaro; x.beginPath(); x.moveTo(px * .42 + nx * .3, py * .42 + ny * .3); x.lineTo(px * .84 + nx * .16, py * .84 + ny * .16); x.stroke();
    };
    const dietro = petali.filter((p) => Math.sin(p[0]) < 0 || p[3] === 2), davanti = petali.filter((p) => !(Math.sin(p[0]) < 0 || p[3] === 2));
    dietro.forEach(disegna); davanti.forEach(disegna);
    if (o > .45) { x.save(); x.translate(0, -q * .52); x.scale(1, .74); moneta(x, 0, 0, q * .44 * dolce((o - .45) / .4), 1, -.15); x.restore(); }
    if (o < .6) { x.globalAlpha *= 1 - o / .6; for (const [d, k] of [[-.3, '#3f7a4c'], [.3, '#5c9a55'], [0, '#7fb866']]) { x.strokeStyle = k; x.lineWidth = q * .24; x.beginPath(); x.moveTo(d * q * .5, 0); x.quadraticCurveTo(d * q * 1.5, -q * .35, d * q * 1.05, -q * .74); x.stroke(); } }
    x.restore();
  }
  const POSTI = []; [104, 126, 149, 172, 194].forEach((b, i) => { for (let a = 0; a < 7; a++) POSTI.push([30 + a * 50 + (i % 2) * 22 + Math.sin(a * 9 + i) * 6, b + Math.cos(a * 5 + i * 3) * 5]); });
  const ninfee = new Map(); // chiave -> { posto, q, colore, seme, aperta, vita, corse }
  let stagnoLetto = false;
  const corsa = (n, cosa, a, dura, attesa = 0) => { n.corse[cosa] = { da: n[cosa], a, dura, t0: performance.now() + attesa }; };

  // lista: { chiave, chi, importo, fiorita }. Chi c'era già non si anima di nuovo.
  function stagno(lista) {
    if (lista === null) return;
    const vivo = stagnoLetto && nome === 'debiti' && !calma.matches; stagnoLetto = true;
    const viste = new Set(lista.map((v) => v.chiave)); let nate = 0, mossa = null;
    for (const [k, n] of ninfee) if (!viste.has(k) && !n.via) { n.via = true; if (vivo) corsa(n, 'vita', 0, 900); else ninfee.delete(k); }
    for (const v of lista) {
      let n = ninfee.get(v.chiave);
      if (!n) {
        const presi = [...ninfee.values()].filter((m) => !m.via).map((m) => m.posto), h = impronta(v.chiave);
        const libero = POSTI.filter((p) => !presi.includes(p)).map((p, i) => [p, Math.min(200, ...presi.map((u) => Math.hypot(u[0] - p[0], (u[1] - p[1]) * 1.7))) + ((h >> (i % 24)) & 7)]).sort((p, u) => u[1] - p[1])[0];
        if (!libero) continue;
        n = { posto: libero[0], seme: h % 9973, colore: coloreDi(v.chi), aperta: v.fiorita ? 1 : 0, vita: vivo ? 0 : 1, corse: {} };
        ninfee.set(v.chiave, n); if (vivo) { corsa(n, 'vita', 1, 1100, 200 + nate++ * 160); mossa = n; }
      } else if (n.via) { n.via = false; if (vivo) corsa(n, 'vita', 1, 900); else { n.vita = 1; n.corse = {}; } }
      n.q = stringi(7 + 5.4 * Math.log10(1 + Math.max(0, v.importo)), 11, 22) * (.82 + (n.posto[1] - 100) / 500);
      const meta = v.fiorita ? 1 : 0;
      if ((n.corse.aperta ? n.corse.aperta.a : n.aperta) !== meta) { if (vivo) { corsa(n, 'aperta', meta, meta ? 1700 : 900); mossa = n; } else { n.aperta = meta; delete n.corse.aperta; } }
    }
    if (mossa) mira(mossa.posto[1]);
    avvia();
  }
  // Con la pagina scorsa si vede solo la striscia bassa del quadro: per un attimo il quadro scende fino a mostrare il fiore.
  let ritorno = 0; const radice = document.documentElement.style;
  function mira(y) {
    const k = tela.clientWidth / L, coperto = 138 * k; // quanto quadro sta fuori: vedi --striscia
    radice.setProperty('--giu', stringi(64 - (y - 34) * k + coperto, 0, coperto) + 'px');
    clearTimeout(ritorno); ritorno = setTimeout(() => radice.setProperty('--giu', '0px'), 2300);
  }
  function disegnaStagno(x, ora) {
    let vive = false; const tutte = [...ninfee.entries()].sort((p, u) => p[1].posto[1] - u[1].posto[1]);
    for (const [k, n] of tutte) for (const [cosa, f] of Object.entries(n.corse)) {
      const t = (ora - f.t0) / f.dura; if (t >= 1) { n[cosa] = f.a; delete n.corse[cosa]; if (cosa === 'vita' && n.via) ninfee.delete(k); } else { vive = true; f.t = Math.max(0, t); }
    }
    const val = (n, cosa, da = 0) => { const f = n.corse[cosa]; return f ? misto(f.da, f.a, dolce((f.t - da) / (1 - da))) : n[cosa]; };
    const folla = tutte.length > 18 ? .84 : 1;
    for (const [, n] of tutte) {
      const [a, b] = n.posto, q = n.q * folla, f = n.corse.aperta, sboccia = f && f.a === 1, vita = val(n, 'vita'); if (vita <= .01) continue;
      const onda = sboccia ? stringi((f.t - .3) / .7) : n.corse.vita ? n.corse.vita.t : 0;
      if (onda > 0 && onda < 1) for (const d of [0, .22]) { const w = stringi(onda - d); if (!w) continue; x.strokeStyle = `rgba(232,244,248,${.75 * (1 - w)})`; x.lineWidth = 2.2 * (1 - w) + .4; x.beginPath(); x.ellipse(a, b + 2, q * 1.5 + w * 44, (q * 1.5 + w * 44) * .4, 0, 0, 7); x.stroke(); }
      if (!Object.keys(n.corse).length) { // ferma: si riusa la sua immagine
        const id = q + '|' + n.aperta, w = q * 4;
        if (n.foto?.id !== id) { const f = foglio(w, w, S); foglia(f, w / 2, w * .6 + q * .12, q * 1.5, n.seme); fiore(f, w / 2 + q * .1, w * .6, q, n.aperta, n.colore, 1, n.seme); n.foto = { id, img: f.canvas }; }
        x.drawImage(n.foto.img, a - w / 2, b - w * .6, w, w); continue;
      }
      foglia(x, a, b + q * .12, q * 1.5, n.seme, vita);
      fiore(x, a + q * .1, b, q, val(n, 'aperta', sboccia ? .3 : 0), n.colore, vita, n.seme);
      if (sboccia && f.t < .32) { const t = f.t / .32; moneta(x, a, misto(-14, b - q, t * t), q * .5, Math.cos(t * 11), .2); }
    }
    return vive;
  }

  // ---- le mosse: ognuna è una funzione del tempo (0..1), così annullare vuol dire andare all'indietro
  const BASE = [212, 204]; // piede del covone grande
  const misuraDi = (s) => { if (s === null) return .8; const v = Math.max(0, s); return .5 + .55 * (v / (v + 220)) ** .7; }; // ripida fra 0 e 500 euro, poi quasi piatta
  const suTetto = (u, k) => [BASE[0] + u * 58 * k, BASE[1] - (128 - 66 * Math.abs(u) ** .9) * k];
  const SEMI = (() => { const r = dado(12); return Array.from({ length: 40 }, () => [r(), r(), r(), r()]); })();
  const MOSSE = {
    quieta: { dura: 700 },
    entrata: { dura: 2300, spinta: .12, disegna(x, t, k) {
      const img = pronti['covone-entrata']; let botta = 0; for (let i = 0; i < 11; i++) { const p = (t - .36 - i * .045) / .1; if (p > 0 && p < 1) botta += Math.sin(p * 3.14) * .035; }
      metti(x, img, ...BASE, k * (1 + botta * .5), 0, 1 - botta);
      for (let i = 0; i < 11; i++) {
        const [a, b, d, g] = SEMI[i], u = (i / 10 - .5) * 1.7, [px, py] = suTetto(u, k), p = (t - i * .045) / .36; if (p <= 0) continue;
        if (p < 1) moneta(x, px + (a - .5) * 70 * (1 - p), misto(-16, py, p * p), 8 + b * 2.5, Math.cos(p * 9 + d * 6), (g - .5) * .8);
        else { const s = (t - i * .045 - .36) / .22; if (s < 1) { const r = dado(i); for (let j = 0; j < 6; j++) { const g2 = -2.7 + j * .45; x.globalAlpha = 1 - s; colpo(x, px + Math.cos(g2) * 20 * s, py + Math.sin(g2) * 16 * s + 14 * s * s, g2, 7, 2.4, rgb(j % 2 ? '#ffe486' : '#f0a93c'), r); x.globalAlpha = 1; } } }
      }
    } },
    uscita: { dura: 2500, spinta: -.13, disegna(x, t, k) {
      const soffio = Math.sin(stringi(t / .9) * 3.14); metti(x, pronti['covone-uscita'], ...BASE, k, soffio * .09);
      for (let i = 0; i < 8; i++) { // il vento
        const [a, b, d] = SEMI[i + 20], p = (t - a * .3) / .55; if (p <= 0 || p >= 1) continue; const y = 58 + i * 17 + b * 8, x0 = -90 + p * (L + 160); x.strokeStyle = `rgba(255,232,196,${.62 * Math.sin(p * 3.14)})`; x.lineWidth = 1.4 + d * 1.8; x.beginPath(); x.moveTo(x0, y); x.bezierCurveTo(x0 + 28, y - 9, x0 + 52, y + 9, x0 + 86, y - 3); x.stroke();
      }
      const r = dado(3);
      for (let i = 0; i < 34; i++) {
        const [a, b, d, g] = SEMI[i], p = (t - .06 - a * .36) / .56; if (p <= 0 || p >= 1) continue;
        const [px, py] = suTetto((b - .35) * 1.4, k), qx = px + p * p * (L + 40 - px) + p * 30, qy = py + 34 * d - Math.sin(p * 2.6) * (34 + g * 46) + Math.sin(p * 8 + d * 6) * 6;
        if (i % 3 === 0 && p > .28) moneta(x, qx, qy, (6 + g * 3.5) * dolce((p - .28) / .16), Math.cos(p * 13 + d * 6), g); else colpo(x, qx, qy, p * 9 + d * 6, 11, 2.2, rgb(['#ffd36b', '#f08a45', '#ffb74d'][i % 3]), r, .15);
      }
    } },
    trasferimento: { dura: 3000, disegna(x, t) {
      const via = dolce((t - .22) / .54), img = pronti['covone-trasferimento'], cx = misto(134, 240, via), cy = 199 - Math.sin(via * 3.14) * 3;
      metti(x, img, 72, 190, misto(.66, .56, dolce(t / .3))); metti(x, img, 304, 190, misto(.66, .76, dolce((t - .7) / .3)));
      carretto(x, cx, cy, via * 106, via > 0 && via < 1, t);
      for (let i = 0; i < 6; i++) {
        const [a, , d] = SEMI[i], posto = [cx - 9 + (i % 3) * 9, cy - 21 - (i > 2 ? 5 : 0)], su = stringi((t - i * .02) / .16), giu = stringi((t - .78 - i * .02) / .12);
        const salto = (da, m, p) => [misto(da[0], m[0], p), misto(da[1], m[1], p) - Math.sin(p * 3.14) * 34];
        if (su > 0 && su < 1) moneta(x, ...salto([72 + a * 24, 130], posto, su), 6, Math.cos(su * 9 + d), 0); else if (su === 1 && giu === 0) moneta(x, ...posto, 6, .9, d); else if (giu > 0 && giu < 1) moneta(x, ...salto(posto, [304 - a * 24, 126], giu), 6, Math.cos(giu * 9 + d), 0);
      }
    } },
  };
  // carretto e contadina, a macchie come le figure di Pissarro
  function carretto(x, a, b, strada, cammina, t) {
    x.save(); x.translate(a, b); x.lineCap = 'round'; const r = dado(8), riga = (col, w, ...p) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); };
    macchia(x, 8, 6, 34, 4, '#6f80a499'); riga('#6b4a3e', 2.6, 12, -11, 30, -14);
    forma(x, '#8a5f4a', 'M-18-18L16-18L12-6L-14-6Z'); for (let i = 0; i < 5; i++) colpo(x, -1, -16 + i * 2.2, .02, 28 - i, 2, rgb(['#b98564', '#8a5f4a', '#c99b78'][i % 3]), r);
    x.save(); x.translate(-1, -2); x.rotate(strada / 8); x.strokeStyle = '#5a4048'; x.lineWidth = 2.4; x.beginPath(); x.arc(0, 0, 8, 0, 7); x.stroke(); x.lineWidth = 1.3; for (let i = 0; i < 3; i++) { x.rotate(1.047); x.beginPath(); x.moveTo(-8, 0); x.lineTo(8, 0); x.stroke(); } x.restore();
    const passo = cammina ? Math.sin(t * 60) : 0; x.translate(36, cammina ? -Math.abs(passo) * 1.2 : 0);
    riga('#4a4a6a', 2.6, 0, -8, -2 + passo * 3, 5); riga('#4a4a6a', 2.6, 1, -8, 3 - passo * 3, 5);
    forma(x, '#4f6fae', 'M-4-20L5-20L8-3L-7-3Z'); colpo(x, 1, -11, 1.5, 14, 6, rgb('#6f8fcc'), r); colpo(x, 1, -22, 1.5, 9, 7, rgb('#c8604f'), r); riga('#e0b094', 2.2, 0, -22, -6, -14); macchia(x, 2, -30, 3.6, 4, '#e8bd9f'); macchia(x, 1, -32.5, 4.6, 3.2, '#fbf3e6');
    x.restore();
  }

  // ---- il giro dei fotogrammi: gira solo se qualcosa si muove
  let nome = 'uscita', valore = null, misura = .8, corre = null, passa = null, richiesto = 0, trasferiti = 0, vista = .8; // vista: la misura del covone nell'ultimo fotogramma
  function componi(x, ora) {
    x.drawImage(pronti[nome], 0, 0, L, A);
    if (nome === 'debiti') return disegnaStagno(x, ora);
    let t = 0, k = misura, vivo = false;
    if (corre) { const p = stringi((ora - corre.t0) / MOSSE[corre.tipo].dura); t = corre.indietro ? 1 - p : p; k = misto(corre.da, corre.a, dolce(corre.indietro || corre.tipo === 'quieta' ? p : (p - .3) / .6)); vivo = p < 1; if (!vivo) { corre = null; misura = k; } }
    const mia = vivo && MOSSE[corre.tipo]; vista = k;
    // anche 5 euro si devono vedere: a metà mossa il covone esagera, poi si assesta sulla misura vera
    if (mia && mia.spinta) k *= 1 + mia.spinta * dolce((t - .3) / .35) * (1 - dolce((t - .76) / .24));
    if (nome === 'trasferimento') MOSSE.trasferimento.disegna(x, vivo ? t : trasferiti);
    else if (mia && mia.disegna) mia.disegna(x, t, k); else metti(x, pronti['covone-' + nome], ...BASE, k);
    return vivo;
  }
  function fotogramma(ora) {
    richiesto = 0; let vivo; if (!pronti[nome]) return; // riparte da sé quando è dipinto
    if (passa) { // il quadro nuovo si dipinge sopra il vecchio
      const p = stringi((ora - passa.t0) / 620), fin = Math.floor(p * passa.colpi.length);
      if (!passa.trama) { const f = foglio(L, A, S); componi(f, ora); passa.trama = c.createPattern(f.canvas, 'no-repeat'); passa.trama.setTransform(new DOMMatrix().scale(1 / S)); }
      c.strokeStyle = passa.trama; c.lineWidth = 34;
      for (; passa.fatti < fin; passa.fatti++) { const [a, b, g] = passa.colpi[passa.fatti]; c.beginPath(); c.moveTo(a - 42, b - g); c.quadraticCurveTo(a, b + g, a + 42, b); c.stroke(); }
      vivo = true; if (p >= 1) passa = null;
    } else vivo = componi(c, ora);
    if (vivo) avvia();
  }
  const avvia = () => { if (!richiesto) richiesto = requestAnimationFrame(fotogramma); };

  function scena(nuovo) {
    if (nuovo === nome) return;
    nome = nuovo; corre = null; trasferiti = 0; misura = misuraDi(valore);
    passa = null; if (!pronti[nome]) return; // ci pensa lavora()
    if (!calma.matches) passa = { t0: performance.now(), fatti: 0, colpi: pennellate() };
    avvia();
  }
  function pennellate() { const r = dado(4), l = []; for (let b = 8; b < A + 14; b += 19) for (let a = 0; a < L + 40; a += 46) l.push([a + r() * 20, b + r() * 8, (r() - .5) * 16, a * .5 + b + r() * 120]); return l.sort((p, u) => p[3] - u[3]); }
  // Se il saldo cambia senza un gesto (risposta di Notion, modifica) il covone cambia misura piano.
  function saldo(n) {
    valore = n; const a = misuraDi(n);
    if (corre) corre.a = a;
    else if (Math.abs(a - vista) > .002 && MOSSE[nome] && nome !== 'trasferimento' && !passa && pronti[nome] && !calma.matches) corre = { tipo: 'quieta', t0: performance.now(), da: vista, a };
    else { if (a === misura) return; misura = a; }
    avvia();
  }
  // Da chiamare dopo aver aggiornato il saldo: `indietro` è l'annullamento di quella mossa.
  function mossa(tipo, indietro = false) {
    if (tipo !== nome || tipo === 'debiti' || !pronti[nome]) return;
    const salta = tipo === 'trasferimento' && trasferiti !== (indietro ? 1 : 0); // il carretto è dall'altra parte: prima si ridipinge la partenza
    if (tipo === 'trasferimento') trasferiti = indietro ? 0 : 1;
    if (calma.matches) return avvia();
    passa = salta ? { t0: performance.now(), fatti: 0, colpi: pennellate() } : null; corre = { tipo, t0: performance.now() + (salta ? 620 : 0), indietro, da: vista, a: misuraDi(valore) }; avvia();
  }

  // Il fondo dei tasti pieni: una pennellata larga di un colore solo, poco mossa perché le scritte si leggano.
  function tratto(col, velo = 1) {
    const x = foglio(340, 60, 2), r = dado(impronta(col)), k = rgb(col); x.fillStyle = col; x.beginPath(); x.roundRect(5, 4, 330, 52, 9); x.fill();
    for (let i = 0; i < 26; i++) { const b = 5 + i * 2, d = (r() - .62) * 26; x.strokeStyle = tinta(k, d); x.lineWidth = 2.6; x.beginPath(); x.moveTo(2 + r() * 12, b); x.quadraticCurveTo(170, b + (r() - .5) * 5, 338 - r() * 14, b + (r() - .5) * 2); x.stroke(); }
    if (velo === 1) return x.canvas.toDataURL();
    const y = foglio(340, 60, 2); y.globalAlpha = velo; y.drawImage(x.canvas, 0, 0, 340, 60); return y.canvas.toDataURL();
  }

  // ---- il campo: il prato e l'acqua della scena che continuano in ombra sotto tutta l'app. Un pezzo che si ripete in altezza.
  // Ogni colore è tenuto scuro quanto basta perché l'avorio delle scritte si legga ovunque.
  const luce = (k) => k.reduce((s, v, i) => s + [.2126, .7152, .0722][i] * (v / 255) ** 2.2, 0);
  const ombra = (k, tetto = .062) => { const f = Math.min(1, (tetto / luce(k)) ** (1 / 2.2)); return k.map((v) => v * f); };
  const CAMPI = {
    uscita: ['#7a3038', '#8f3f2c', '#6b2c4a', '#542a58', '#94482c', '#7d3244', '#63305a'],
    entrata: ['#3f6a3c', '#5b6b2c', '#2f5f4c', '#6f6426', '#355a45', '#4b6e38', '#4c4a6e'],
    trasferimento: ['#3f5f80', '#4a6a7a', '#54608c', '#3c6470', '#66608a', '#456a80', '#6e5a72'],
    debiti: ['#2f4f86', '#3a5a92', '#4a4a92', '#2f6470', '#5a4a8e', '#35688a', '#2c5a58'],
  };
  const TONI = Object.fromEntries(Object.entries(CAMPI).map(([k, l]) => [k, l.map((v) => ombra(rgb(v)))]));
  const CW2 = 480, CA2 = 400; // CA2: dove il pezzo ricomincia
  function* campo(nome) {
    const x = foglio(CW2, CA2, 1.5), r = dado(impronta(nome)), toni = TONI[nome]; let fatte = 0;
    x.fillStyle = tinta(toni[0]); x.fillRect(0, 0, CW2, CA2);
    const posa = (a, b, ...resto) => { const s = r() * 1e6 | 0; for (const dy of [0, CA2, -CA2]) if (Math.abs(b + dy - CA2 / 2) < CA2 / 2 + 40) colpo(x, a, b + dy, ...resto, dado(s), .06); };
    for (const [lungo, largo, fitto] of [[34, 10, 13], [24, 6, 11]]) for (let b = 0; b < CA2; b += fitto) for (let a = -10; a < CW2 + 20; a += fitto * 1.5) {
      // il colore cambia a chiazze larghe, non a ogni pennellata: sotto le scritte resta calmo
      const p = b + r() * fitto, onda = Math.sin(a * .017 + Math.sin(p / CA2 * 6.283) * 1.6) + Math.sin(p / CA2 * 12.566 + a * .008), i = stringi((onda + 2) / 4 + (r() - .5) * .34, 0, .999) * toni.length | 0;
      posa(a + r() * fitto, p, Math.sin(a * .021 + b / CA2 * 6.283) * .16 + (r() - .5) * .34, lungo * (.7 + r() * .6), largo, toni[i].map((v) => v * (.86 + r() * .24)));
      if (++fatte % 14 === 0) yield;
    }
    // quel che cresce lì, in penombra: foglie e boccioli nello stagno, stoppie e papaveri nei prati
    const cosa = (k, tetto) => ombra(rgb(k), tetto);
    for (let i = 0; i < (nome === 'debiti' ? 17 : 46); i++) {
      const a = r() * CW2, b = 30 + r() * (CA2 - 60);
      if (nome === 'debiti') {
        const q = 11 + r() * 13, giro = r() * 6.3; x.save(); x.translate(a, b); x.scale(1, .42);
        x.fillStyle = '#16264a88'; x.beginPath(); x.arc(q * .14, q * .4, q * 1.05, 0, 7); x.fill();
        x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, q, giro + .3, giro + 6); x.closePath(); x.fillStyle = tinta(cosa('#2f6b4c', .07)); x.fill(); x.clip();
        for (let j = 0; j < 14; j++) { const g = giro + .4 + j * .4; colpo(x, Math.cos(g) * q * .6, Math.sin(g) * q * .6, g, q * .8, q * .22, cosa(['#3f7f58', '#2f6b4c', '#4a7a48'][j % 3], .075), r, .08); }
        x.restore();
      } else {
        for (let j = 0; j < 4; j++) colpo(x, a + j * 3 - 5, b, -1.57 + (j - 1.5) * .28, 13 + r() * 6, 2.2, cosa({ uscita: '#c07a3a', entrata: '#a99a3c', trasferimento: '#8a93b4' }[nome], .08), r, .08);
        if (nome === 'entrata' && i % 4 === 0) { macchia(x, a + 9, b - 8, 4.6, 3.8, '#7a2026'); macchia(x, a + 8.4, b - 8.6, 3.4, 2.7, '#a83430'); }
      }
      if (i % 4 === 0) yield;
    }
    pronti['campo-' + nome] = true;
    x.canvas.toBlob((b) => radice.setProperty('--campo-' + nome, `url(${URL.createObjectURL(b)})`), 'image/jpeg', .9);
  }
  // La maschera delle scelte: a sinistra tutto dipinto, a destra ancora niente, in mezzo le setole che lasciano la tinta a strisce.
  function setole(rovescia) {
    const x = foglio(600, 40), r = dado(23); if (rovescia) { x.translate(600, 0); x.scale(-1, 1); } x.strokeStyle = '#000'; x.lineWidth = 2.4; x.fillRect(0, 4, 272, 32); for (const b of [1, 2.6, 37.4, 39]) for (let a = r() * 30; a < 272; a += 60 + r() * 40) { x.beginPath(); x.moveTo(a, b); x.lineTo(Math.min(272, a + 30 + r() * 50), b); x.stroke(); }
    for (let b = 0; b <= 40; b += 1.5) { const f = 285 + r() * 38; x.beginPath(); x.moveTo(260, b); x.lineTo(f, b); x.stroke(); if (r() < .45) { x.beginPath(); x.moveTo(f + 5, b); x.lineTo(Math.min(326, f + 9 + r() * 14), b); x.stroke(); } }
    return x.canvas.toDataURL();
  }
  // Il primo piano sopra il tasto di conferma: stoppie e fili d'erba in controluce.
  function erba() {
    const x = foglio(480, 26, 2), r = dado(14);
    for (let i = 0; i < 420; i++) { const a = r() * 480, h = 8 + r() * 15, k = ['#2a1b30', '#38232c', '#4a3524', '#233020'][r() * 4 | 0]; for (const dx of [0, 480, -480]) { x.strokeStyle = k; x.lineWidth = 1.2 + (i % 5) * .3; x.beginPath(); x.moveTo(a + dx, 27); x.quadraticCurveTo(a + dx, 26 - h * .6, a + dx + Math.sin(i) * 7, 26 - h); x.stroke(); } }
    return x.canvas.toDataURL();
  }
  // Bordi strappati dal pennello: le macchie con dentro un soggetto non hanno né cornice né spigoli.
  let strappo = null;
  function strappa(x, w, h) {
    if (!strappo) { strappo = foglio(264, 132); const r = dado(41); for (let b = 9; b < 125; b += 6) colpo(strappo, 132 + (r() - .5) * 16, b, (r() - .5) * .07, 250 - (Math.abs(b - 66) / 58) ** 4 * 62, 9, [255, 255, 255], r, (r() - .5) * .03); }
    x.save(); x.globalCompositeOperation = 'destination-in'; x.drawImage(strappo.canvas, 0, 0, w, h); x.restore();
  }
  // Il fondo delle linguette: lo stesso colore mosso dal pennello in verticale, poco, perché la scritta si legga.
  function linguetta(col, seme) { const x = foglio(28, 200, 2), r = dado(seme), k = rgb(col); x.fillStyle = col; x.fillRect(0, 0, 28, 200); for (let i = 0; i < 90; i++) colpo(x, r() * 28, r() * 200, 1.57 + (r() - .5) * .5, 26, 6, k.map((v) => v - 10 + (r() - .5) * 26), r, (r() - .5) * .2); return x.canvas.toDataURL(); }
  // La cornice, un quadrato da tagliare in nove: listelli d'oro spento, più chiari dove batte la luce.
  function cornice() {
    const x = foglio(120, 120, 2), r = dado(6), oro = ['#4b3714', '#8d6b2c', '#cfae62', '#a8853d', '#6a4d1c', '#94732f', '#d9bd78', '#3c2b10'];
    for (let lato = 0; lato < 4; lato++) {
      x.save(); x.translate(60, 60); x.rotate(lato * 1.5708); x.translate(-60, -60); x.beginPath(); x.moveTo(0, 0); x.lineTo(120, 0); x.lineTo(96, 24); x.lineTo(24, 24); x.clip();
      oro.forEach((o, i) => { const k = rgb(o).map((v) => v + [16, -10, -18, 8][lato]); x.fillStyle = tinta(k); x.fillRect(0, i * 3, 120, 3.2); for (let a = 0; a < 130; a += 13) colpo(x, a + r() * 8, i * 3 + 1.5, (r() - .5) * .08, 20, 2.6, k, r); });
      x.restore();
    }
    return x.canvas.toDataURL();
  }

  // ---- la quadreria: ogni categoria è un quadretto, con la sua emoji ridipinta a pennellate
  const quadretti = new Map(), QW = 132, QH = 66; // nome della categoria -> la sua tela, che passa da un tasto all'altro
  const TAVOLI = [['#e8c98a', '#a9683f'], ['#a9cbd8', '#4f7f8c'], ['#d9b3c4', '#7d4f78'], ['#c6d29a', '#5f7f4a'], ['#f0b98c', '#a84f3c'], ['#b9b5dc', '#565a94']];
  function bozzaDi(c, x) {
    const [su, giu] = TAVOLI[impronta(c) % TAVOLI.length]; x.fillStyle = sfuma(x, 0, 0, 0, QH, [0, su], [.62, su], [.66, giu], [1, giu]); x.fillRect(0, 0, QW, QH);
    macchia(x, QW / 2 + 5, QH * .84, 25, 5, '#2b1f3d99'); emoji(c, x);
  }
  const emoji = (c, x) => { x.font = '44px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#c4502f'; x.fillText(c.split(' ')[0], QW / 2, QH * .54); };
  function quadretto(c) {
    if (!quadretti.has(c)) {
      const t = document.createElement('canvas'); t.width = QW * 2; t.height = QH * 2; t.setAttribute('aria-hidden', 'true'); quadretti.set(c, t);
      const x = t.getContext('2d'); x.scale(2, 2); bozzaDi(c, x); strappa(x, QW, QH); if (!turno) turno = setTimeout(lavora, 30); // subito il bozzetto, poi la pittura
    }
    return quadretti.get(c);
  }
  function* soggetto(c) {
    const s = foglio(QW, QH), x = foglio(QW, QH, 2); bozzaDi(c, s);
    yield* dipingi(x, s, QW, QH, [[17, 6, 6, 30], [9, 3.2, 4, 26], [5, 2, 3, 20]], (a, b) => onde(a * 2, b * 2) + (b > QH * .66 ? 0 : .5), () => null, impronta(c));
    x.globalAlpha = .6; emoji(c, x); // un velo del disegno, perché il soggetto si riconosca
    const t = quadretti.get(c).getContext('2d'); t.globalAlpha = 1; t.drawImage(x.canvas, 0, 0, QW, QH); strappa(t, QW, QH); pronti[c] = true;
  }

  function adatta() {
    const nuova = tela.clientWidth / L * Math.min(devicePixelRatio || 1, 2); if (!nuova || Math.abs(nuova - S) < .01 && tela.width > 300) return;
    S = nuova; tela.width = Math.round(L * S); tela.height = Math.round(A * S); c.setTransform(S, 0, 0, S, 0, 0); c.lineCap = 'round';
    for (const k of Object.keys(pronti)) if (!k.startsWith('campo-') && !quadretti.has(k)) delete pronti[k];
    for (const n of ninfee.values()) delete n.foto;
    lavori = {}; passa = null; clearTimeout(turno); lavora();
  }
  let attesa = 0; addEventListener('resize', () => { clearTimeout(attesa); attesa = setTimeout(adatta, 150); });
  function apri(tipo) { nome = tipo; adatta(); }
  return { apri, scena, saldo, mossa, stagno, tratto, setole, erba, cornice, linguetta, quadretto, coloreDi, stato: () => ({ nome, misura, gira: !!richiesto, dipinti: Object.keys(FONDI).filter((k) => pronti[k]).length, ninfee: [...ninfee].map(([k, n]) => [k, n.aperta, n.vita]) }) };
})();
