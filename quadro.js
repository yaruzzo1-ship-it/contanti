// Il quadro in alto: covoni e stagno a pennellate. Non legge i dati dell'app, riceve ordini:
// scena(tipo), saldo(n), mossa(tipo, indietro), stagno(ninfee). Fermo finché non succede qualcosa.
const quadro = (() => {
  const L = 375, A = 280; // misure del quadro; lo schermo le ingrandisce
  const M = 40; // il quadro si guarda da più lontano: ai lati entrano altre 40 misure, dipinte a specchio (oltre 40 cancelletto, sole e covone lontano comparirebbero doppi)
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
trasferimento: { tetto: ['#fff8f0', '#eadbe2', '#9fa9d0'], corpo: ['#e0b08c', '#a97f86', '#66669a'], gronda: '#5a5a8c', accenti: ['#ffd9c4', '#b9c8ea', '#d8b4cc', '#fffaf0'] },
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
  const PIOPPI = [[20, 52, '#cf9432', '#5f7fb8'], [66, 84, '#d9a03a', '#c2674c'], [112, 26, '#c98a2c', '#4f78b4'], [158, 66, '#dba844', '#b8604a'], [204, 8, '#d2952e', '#5a7cb6'], [252, 58, '#6f9a52', '#c06a50'], [300, 30, '#d9a03a', '#4f78b4'], [350, 74, '#cf9432', '#b8604a']]; // dove, cima, foglie, riflesso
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
    trasferimento(s) { // Covoni, effetto di neve al mattino
      s.fillStyle = sfuma(s, 0, 0, 0, 122, [0, '#a9bfe0'], [.55, '#d9d6e6'], [1, '#fbdcc6']); s.fillRect(0, 0, L, 124);
      [[80, 40, 80, 12, '#e8e2ec'], [270, 58, 90, 12, '#fbe4da'], [330, 26, 60, 9, '#c4d0ea']].forEach(([a, b, w, h, k]) => macchia(s, a, b, w, h, k));
      forma(s, '#a3b3d8', 'M0 104Q70 90 150 102T375 96V130H0Z');
      forma(s, '#7487b4', 'M0 116Q20 104 40 112Q60 102 84 113L150 117Q190 106 232 114Q270 104 306 114Q340 104 375 112V130H0Z');
      forma(s, '#8a5f74', 'M22 119v-9h24v9zM112 120v-8h20v8zM322 119v-9h26v9z'); forma(s, '#fff6ee', 'M17 111l16-11 17 11zM108 113l13-9 14 9zM317 111l17-11 18 11z');
      s.fillStyle = sfuma(s, 0, 120, 0, A, [0, '#fdeee4'], [.35, '#e4e0ee'], [1, '#a9b6da']); s.fillRect(0, 120, L, A);
      forma(s, '#d5c0ce', 'M0 200Q190 186 375 200V218Q190 204 0 220Z'); forma(s, '#fff7ef', 'M0 134Q120 126 375 138V148Q160 140 0 146Z');
      forma(s, '#8494cc', 'M34 184Q80 178 134 190Q90 200 42 194ZM258 184Q304 178 362 190Q312 200 264 194Z');
    },
    debiti(s) {
      s.fillStyle = sfuma(s, 0, 0, 0, A, [0, '#3d7a6c'], [.25, '#4f8fa0'], [.6, '#4a78a4'], [1, '#3f5b94']); s.fillRect(0, 0, L, A);
      [[30, 30, 60, 46, '#2f6a50'], [120, 14, 60, 30, '#3f8058'], [220, 20, 70, 34, '#2f6d5a'], [330, 26, 70, 48, '#3a7a50'], [180, 128, 76, 26, '#a6b9d8'], [262, 162, 60, 18, '#d9b4c8'], [70, 172, 70, 20, '#8f8ec8'], [320, 118, 50, 20, '#5d6fb4'], [130, 214, 90, 18, '#5a57a0'], [300, 222, 80, 18, '#6f9fb0'], [40, 112, 44, 16, '#3f7f70']].forEach(([a, b, w, h, k]) => macchia(s, a, b, w, h, k));
      sfoca(s, 15);
    },
    estratti(s) { // Impressione, sole nascente: il porto, le gru nella nebbia
      s.fillStyle = sfuma(s, 0, 0, 0, 118, [0, '#8fa3bb'], [.45, '#b4aeb6'], [.8, '#d99f86'], [1, '#a9a3ad']); s.fillRect(0, 0, L, 120);
      [[250, 40, 110, 14, '#e6a884'], [90, 30, 90, 12, '#9db0c4'], [320, 74, 70, 10, '#e9b08e'], [120, 78, 90, 12, '#b7a9b2']].forEach(([a, b, w, h, k]) => macchia(s, a, b, w, h, k));
      forma(s, '#74889f', 'M0 118V86l5-4 4 6v14l12-2V62l3-1 1 40 16-3V74l3-1 1 26 20 2V84l3 0v20l26 4 20-2v12zM375 118V70l-4-1-2 30-14 3V58l-3 0-2 44-18-2V80l-3 0v22l-26 5-10-2v13z');
      for (const [a, b, w] of [[30, 58, 26], [352, 50, 30], [60, 70, 22]]) macchia(s, a, b, w, 9, '#8496ac', -.5);
      s.fillStyle = sfuma(s, 0, 114, 0, A, [0, '#93a4b2'], [.3, '#7893a6'], [1, '#48667f']); s.fillRect(0, 114, L, A);
      forma(s, '#5f7d92', 'M0 150Q120 142 230 152T375 150V160Q240 164 0 162Z'); forma(s, '#a9a6b0', 'M170 120Q250 116 340 122V130Q250 134 176 128Z');
    },
    abbonamenti(s) { // La gazza: la siepe sotto la neve e l'ombra azzurra
      s.fillStyle = sfuma(s, 0, 0, 0, 120, [0, '#cfd9e6'], [.6, '#ece6e2'], [1, '#fdeed6']); s.fillRect(0, 0, L, 130);
      [[20, 44, '#7f8db0', 66], [66, 30, '#98a0bd', 60], [120, 36, '#a99fb4', 46], [176, 26, '#8a95b5', 56], [318, 28, '#7c8aae', 64], [362, 40, '#98a0bd', 50]].forEach(([a, b, k, h]) => { s.strokeStyle = '#5f5670'; s.lineWidth = 5; s.beginPath(); s.moveTo(a, 128); s.quadraticCurveTo(a + 3, 90, a - 2, b); s.stroke(); macchia(s, a, b + h * .4, 25, h * .44, k); macchia(s, a - 6, b + h * .22, 18, h * .2, '#fbf5ee'); });
      forma(s, '#c9a78e', 'M206 122V98h84v24z'); forma(s, '#a4887e', 'M262 122V98h28v24z'); forma(s, '#fffaf2', 'M198 100l16-20h68l18 20z'); forma(s, '#9b7468', 'M226 82v-12h9v12zM268 82v-13h8v13z');
      forma(s, '#fdf6ec', 'M0 116Q180 108 375 118V280H0Z');
      forma(s, '#77708c', 'M112 130Q200 124 300 130T375 128V152Q250 158 112 154Z'); forma(s, '#77708c', 'M0 132Q20 128 38 131V154Q18 157 0 155Z'); // la siepe, aperta dove sta il cancello
      forma(s, '#fffdf7', 'M110 130Q150 118 200 125Q250 116 300 124T375 122V135Q300 130 250 135T110 137ZM0 126Q20 121 40 127V136Q18 131 0 137Z');
      s.fillStyle = sfuma(s, 0, 154, 0, A, [0, '#fff6e6'], [.3, '#ecebf2'], [1, '#aebcdc']); s.fillRect(0, 155, L, A);
      forma(s, '#9db0dc', 'M108 158Q240 154 375 160V178Q240 170 124 176ZM0 158Q20 156 34 158L46 176Q18 178 0 178Z'); forma(s, '#a8b9e0', 'M42 158L58 192H122L106 158Z'); forma(s, '#fff6e6', 'M48 162L62 188H72L56 162ZM76 162L90 188H100L86 162Z');
    },
    grafici(s) { // I pioppi sull'Epte: alti e bassi come le barre dei grafici, e sotto il riflesso
      s.fillStyle = sfuma(s, 0, 0, 0, 140, [0, '#8fbfe2'], [.55, '#cfe0e8'], [1, '#fbdcc0']); s.fillRect(0, 0, L, 144);
      [[70, 34, 70, 12, '#fdeee0'], [250, 22, 80, 11, '#f7e6e2'], [330, 74, 60, 12, '#fbe2cc'], [150, 88, 80, 10, '#e6d6e4']].forEach(([a, b, w, h, k]) => macchia(s, a, b, w, h, k));
      for (let i = 0; i < 26; i++) macchia(s, i * 15, 122 - 16 * Math.sin(i * .36) ** 2, 8, 17 + 12 * Math.sin(i * .36) ** 2, i % 3 ? '#9a9fc0' : '#b7a6b8'); // il filare lontano, che fa la curva
      s.fillStyle = sfuma(s, 0, 146, 0, A, [0, '#c3d3dc'], [.35, '#86aac4'], [1, '#48708e']); s.fillRect(0, 146, L, A);
      PIOPPI.forEach(([a, su, k, giu]) => { const h = 142 - su; macchia(s, a, su + h * .47, 13, h * .49, k); macchia(s, a - 4, su + h * .42, 6, h * .38, '#f0c561'); macchia(s, a, 152 + h * .3, 12, h * .32, giu); });
      forma(s, '#7f9a48', 'M0 138Q90 132 190 137T375 134V149Q240 154 120 149T0 151Z'); forma(s, '#c9c667', 'M0 137Q90 131 190 136T375 133V139Q240 143 120 140T0 142Z');
    },
    porta(s) { // La cattedrale di Rouen, il portale al sole del mattino
      s.fillStyle = sfuma(s, 0, 0, L, 40, [0, '#86addb'], [1, '#b9cfe6']); s.fillRect(0, 0, L, A);
      s.fillStyle = sfuma(s, 40, 0, 340, 60, [0, '#f7dfa8'], [.45, '#e6bd93'], [1, '#94a0cc']); s.beginPath(); s.moveTo(34, A); s.lineTo(34, 30); s.lineTo(52, 0); s.lineTo(326, 0); s.lineTo(342, 34); s.lineTo(342, A); s.fill();
      for (const a of [40, 78, 112, 256, 292, 330]) { forma(s, '#8a86b6', `M${a} 0h7v230h-7z`); forma(s, '#fff0c4', `M${a - 5} 0h5v230h-5z`); } // i contrafforti: una costola al sole e una in ombra
      forma(s, '#b98a8c', 'M124 44Q187 -34 250 44V60H124Z'); macchia(s, 187, 36, 34, 32, '#7a5a7c'); macchia(s, 187, 36, 27, 25, '#c98a5e'); for (let i = 0; i < 8; i++) { s.strokeStyle = '#5f4a74'; s.lineWidth = 3; s.beginPath(); s.moveTo(187, 36); s.lineTo(187 + Math.cos(i * .785) * 27, 36 + Math.sin(i * .785) * 25); s.stroke(); }
      forma(s, '#fbe6b4', 'M187 52L262 152H112Z'); forma(s, '#a886a4', 'M187 70L240 146H134Z'); // la ghimberga sopra il portale
      for (const [a, w] of [[74, 24], [300, 24]]) { forma(s, '#f3d5a4', `M${a} 92L${a + w + 10} 150H${a - w - 10}Z`); forma(s, '#5c4a78', `M${a - w} 224V166Q${a - w + 2} 132 ${a} 118Q${a + w - 2} 132 ${a + w} 166V224Z`); }
      for (const [k, w, t] of [['#e9c08c', 62, 88], ['#a77d92', 54, 97], ['#f2d29c', 47, 105], ['#6a5080', 41, 112]]) forma(s, k, `M${187 - w} 226V${t + 62}Q${187 - w + 4} ${t + 22} 187 ${t}Q${187 + w - 4} ${t + 22} ${187 + w} ${t + 62}V226Z`);
      s.fillStyle = sfuma(s, 0, 214, 0, A, [0, '#c9a894'], [1, '#6d6a98']); s.fillRect(0, 216, L, A);
    },
  };
  const ACCENTI = {
    entrata: (a, b) => (b < 106 ? CIELO : PRATO), uscita: (a, b) => (b < 112 ? FUOCO : BRACE), trasferimento: () => BRINA, debiti: () => ACQUA,
    estratti: (a, b) => (b < 112 ? ALBA : PORTO), abbonamenti: () => BRINA, porta: () => PIETRA, grafici: (a, b) => (b < 146 ? OTTOBRE : PORTO),
  };
  const [OTTOBRE, ALBA, PORTO, PIETRA] = [['#ffe7a0', '#f2b45a', '#a9c878', '#f6cdb4'], ['#f2a07c', '#c4cede', '#f6c9a4'], ['#a9c4c8', '#5b7fa0', '#c98f86', '#8fb0b4'], ['#fff2c8', '#8fa6dc', '#e8a58c', '#c9a0c0']].map((l) => l.map(rgb));
  const [CIELO, PRATO, FUOCO, BRACE, BRINA, ACQUA] = [['#ffd9c9', '#cfe9f4', '#fff6df'], ['#f7a35c', '#8fbf5e', '#f7ecab', '#b58cc0', '#e8836a'], ['#ffe08a', '#ff8f6b', '#9a86cf'], ['#ff9a4a', '#7a55b5', '#e8556a', '#ffc46a'], ['#f6d2b8', '#8fb0d8', '#c3dcb4', '#e2b4c4', '#fff4e4'], ['#7fd0c0', '#8a7fd0', '#e6b9d2', '#bfe0e8', '#4aa070']].map((l) => l.map(rgb));
  const onde = (a, b) => Math.sin(a * .021 + b * .05) * .22;
  const VERSI = {
    entrata: (a, b) => (b < 98 ? onde(a, b) - .12 : b < 122 ? 1.45 + onde(a, b) : onde(a, b) * .5 + (b > 175 ? (a - 187) * -.0016 : 0)),
    uscita: (a, b) => (b < 104 ? onde(a, b) : b < 122 ? .15 : onde(a, b) * .5),
    trasferimento: (a, b) => (b < 98 ? onde(a, b) : b < 122 ? 1.45 + onde(a, b) : onde(a, b) * .5),
    estratti: (a, b) => (b < 60 ? onde(a, b) - .3 : b < 114 ? (Math.abs(a - 190) > 90 ? 1.4 : -.2) + onde(a, b) : onde(a, b) * .3),
    abbonamenti: (a, b) => (b < 118 ? 1.3 + onde(a, b) * 1.6 : b < 156 ? (b > 136 ? 1.2 : .1) + onde(a, b) : onde(a, b) * .5),
    porta: (a, b) => (b > 216 ? onde(a, b) * .4 : a < 34 || a > 342 ? onde(a, b) : b > 84 && Math.abs(a - 187) < 70 ? Math.atan2(b - 170, (a - 187) * .8) + 1.57 : 1.57 + onde(a, b) * .5),
    grafici: (a, b) => (b > 146 ? onde(a, b) * .3 : b > 132 ? .1 + onde(a, b) : PIOPPI.some(([p, su]) => Math.abs(a - p) < 14 && b > su) ? 1.2 + onde(a, b) * 2 : onde(a, b) - .15),
    debiti: (a, b) => (b < 60 ? 1.5 + onde(a, b) : onde(a, b) * .35),
  };
  const FINE = [[13, 6.5, 6.5, 22], [8, 4, 4.6, 30], [4.5, 2.8, 5, 40]], PASSI = { trasferimento: FINE, abbonamenti: FINE, porta: FINE, grafici: FINE, estratti: [[24, 6.5, 8, 22], [14, 4, 5.6, 28], [8, 2.6, 5.6, 34]], altri: [[24, 7.5, 8, 24], [15, 4.4, 5.6, 32], [9, 2.6, 5.6, 40]] };
  const SOLI = { estratti: [246, 74, 11, ['#ff5a2c', '#f0472a', '#ff7a44', '#ff8f58'], ['#f7a27e', '#eeb294', '#e79a80']], entrata: [298, 82, 13, ['#fff3c4', '#ffe79a', '#fffbe6', '#ffd98a'], ['#fff1c9', '#ffe3b8', '#fbe9d8']], uscita: [74, 98, 16, ['#ff7a3a', '#f4552f', '#ff9a4a', '#ffb765'], ['#ffd58a', '#ffb56a', '#ffe49a']] };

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
    } else if (nome === 'estratti') { // il riflesso del sole, a tratti staccati, e una barca lontana
      for (let i = 0; i < 26; i++) { const b = 120 + i * 3.1; colpo(x, 246 + Math.sin(i * 1.9) * (4 + i * .5) , b, (r() - .5) * .2, 12 + r() * 14 - i * .2, 2.6, rgb(['#ff6a3a', '#f78a5c', '#ffa678'][i % 3]), r); }
      for (let i = 0; i < 60; i++) colpo(x, r() * L, 124 + r() * 100, (r() - .5) * .16, 16 + r() * 14, 2, rgb(['#4f6f88', '#9fb6c0', '#5f8296'][i % 3]), r);
      barca(x, 74, 140, .5, '#5a7086');
    } else if (nome === 'abbonamenti') { // il cancelletto con la neve sui pioli
      for (const a of [44, 106]) { colpo(x, a, 142, 1.57, 46, 5, rgb('#6a5360'), r); macchia(x, a, 119, 4.6, 3, '#fffaf2'); }
      for (let i = 0; i < 5; i++) { const b = 126 + i * 7; colpo(x, 75, b, .02, 64, 3, rgb(i % 2 ? '#7c6470' : '#66505e'), r); colpo(x, 75, b - 2.4, .02, 58, 1.8, rgb('#fffaf2'), r); }
      for (let i = 0; i < 40; i++) colpo(x, r() * L, 160 + r() * 60, (r() - .5) * .3, 12, 2, rgb(['#fffdf6', '#c6d2ee', '#ffeed8'][i % 3]), r);
    } else if (nome === 'grafici') { // i fusti sottili, il ciglio e le increspature che tagliano i riflessi
      for (const [a, su] of PIOPPI) { colpo(x, a + 1, (su + 176) / 2, 1.57, 150 - su, 2.4, rgb('#6a5068'), r, .02); for (let i = 0; i < 9; i++) colpo(x, a + (r() - .5) * 20, su + 8 + r() * (120 - su), 1.1 + r(), 9, 3, rgb(['#f7d272', '#b9741f', '#8fae54'][i % 3]), r); }
      for (let i = 0; i < 46; i++) colpo(x, r() * L, 137 + r() * 10, -1.4 + (r() - .5) * .7, 9, 2.2, rgb(['#e2dc84', '#6f8f42', '#a9b458'][i % 3]), r);
      for (let i = 0; i < 90; i++) colpo(x, r() * L, 152 + r() * 66, (r() - .5) * .12, 18 + r() * 16, 2.2, rgb(['#e4d3c4', '#a9c6d6', '#5f8cab', '#d9a860'][i % 4]), r);
    } else if (nome === 'porta') { // i santi negli strombi, appena accennati
      for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { colpo(x, 187 + q * (46 + i * 7), 176 + i * 3, 1.57, 24, 4, rgb(['#fff0c4', '#d9a878', '#c9b0cc'][i]), r); macchia(x, 187 + q * (46 + i * 7), 161 + i * 3, 2.4, 3, '#fbe3ba'); }
    } else {
      pronti['covone-' + nome] = yield* covone(nome);
      if (nome !== 'trasferimento') metti(x, pronti['covone-' + nome], nome === 'uscita' ? 76 : 88, 164, .4); // quello lontano
      const [ombra, erba] = { entrata: ['#6f6a9ecc', '#a9b04c'], uscita: ['#4a2c66cc', '#a94a4e'], trasferimento: ['#7f8fc4cc', '#e8e4f0'] }[nome];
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
  const RITAGLI = { estratti: [128, 52], abbonamenti: [2, 78], debiti: [84, 58], grafici: [60, 46] };
  function miniatura(nome) {
    const m = document.querySelector(RITAGLI[nome] ? `#museo [data-sala="${nome}"] canvas` : `#tipi [data-tipo="${nome}"] canvas`); if (!m) return;
    const x = m.getContext('2d'), covone = pronti['covone-' + nome], [da, su] = RITAGLI[nome] || [108, 100];
    m.width = 200; m.height = 106; x.scale(200 / 208, 106 / 110); x.translate(-da, -su); x.lineCap = 'round'; x.drawImage(pronti[nome], 0, 0, L, A);
    if (nome === 'entrata') { metti(x, covone, 212, 205, .66); moneta(x, 150, 124, 12, .9, .2); moneta(x, 270, 138, 12, .7, -.3); }
    if (nome === 'uscita') {
      const sala = document.querySelector('#museo [data-sala="covoni"] canvas'), y = sala.getContext('2d'); sala.width = 200; sala.height = 106; y.scale(200 / 208, 106 / 110); y.translate(-40, -84); y.drawImage(pronti[nome], 0, 0, L, A); metti(y, covone, 160, 188, .62);
      metti(x, covone, 188, 205, .66, .06); moneta(x, 256, 138, 11, .7, .3); moneta(x, 290, 120, 13, .9, -.2);
    }
    if (nome === 'trasferimento') { metti(x, covone, 148, 196, .5); metti(x, covone, 276, 196, .5); carretto(x, 204, 202, 0, false, 0); for (const a of [196, 206]) moneta(x, a, 180, 7, .9, a); }
    if (nome === 'debiti') [[128, 138, 22, 1, 0], [196, 150, 26, 1, 2], [258, 134, 20, 1, 4]].forEach(([a, b, q, o, k]) => { foglia(x, a, b + 3, q * 1.4, a); fiore(x, a, b, q, o, FIORI[k], 1, 3); });
    if (nome === 'estratti') barca(x, 196, 148, 1.25, '#24384e');
    if (nome === 'abbonamenti') gazza(x, 78, 124, 1.7, 0);
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (!RITAGLI[nome]) { // i tre covoni hanno il bordo netto, con un filo dipinto
      const r = dado(impronta(nome)); for (let a = 0; a <= 200; a += 16) for (const b of [2.5, 103.5]) colpo(x, a, b, 0, 26, 5, rgb('#f3e3bd'), r, .01);
      for (let b = 0; b <= 106; b += 14) for (const a of [2.5, 197.5]) colpo(x, a, b, Math.PI / 2, 22, 5, rgb('#f3e3bd'), r, .01);
    }
  }
  // Dipinge a fettine di 9 millesimi, prima il quadro aperto e poi gli altri. Quello aperto si vede nascere sopra il vecchio.
  let lavori = {}, turno = 0;
  function lavora() {
    turno = 0; const n = ['campo-' + nome, nome, ...quadretti.keys(), ...Object.keys(FONDI).flatMap((k) => [k, 'campo-' + k])].find((k) => !pronti[k]); if (!n) return;
    lavori[n] ??= n.startsWith('campo-') ? campo(n.slice(6)) : quadretti.has(n) ? soggetto(n) : fondo(n); const fine = performance.now() + 9; while (!lavori[n].next().done && performance.now() < fine);
    if (n === nome) { if (pronti[n]) avvia(); else if (!calma.matches) { c.drawImage(tele[n], 0, 0, L, A); specchia(); } }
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
    if (mossa) mira();
    avvia();
  }
  // Con la pagina scorsa si vede solo la striscia bassa del quadro: per un attimo il quadro scende fino a mostrare il fiore.
  let ritorno = 0; const radice = document.documentElement.style;
  function mira() {
    const coperto = tela.closest('.alta').offsetHeight - 62; // quanto quadro sta fuori: vedi --striscia
    radice.setProperty('--giu', coperto + 'px'); // scende tutto: il quadro è piccolo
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
  const misuraDi = (s) => { if (s === null) return .8; return .5 + .55 * s; }; // s va da 0 a 1 a gradini: lo script manda la misura, mai i soldi
  const suTetto = (u, k) => [BASE[0] + u * 58 * k, BASE[1] - (128 - 66 * Math.abs(u) ** .9) * k];
  const SEMI = (() => { const r = dado(12); return Array.from({ length: 40 }, () => [r(), r(), r(), r()]); })();
  const MOSSE = {
    quieta: { dura: 700 }, estratti: { dura: 3600 }, abbonamenti: { dura: 2600 }, porta: { dura: 1500 },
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
      metti(x, img, 94, 190, misto(.66, .56, dolce(t / .3))); metti(x, img, 282, 190, misto(.66, .76, dolce((t - .7) / .3)));
      carretto(x, cx, cy, via * 106, via > 0 && via < 1, t);
      for (let i = 0; i < 6; i++) {
        const [a, , d] = SEMI[i], posto = [cx - 9 + (i % 3) * 9, cy - 21 - (i > 2 ? 5 : 0)], su = stringi((t - i * .02) / .16), giu = stringi((t - .78 - i * .02) / .12);
        const salto = (da, m, p) => [misto(da[0], m[0], p), misto(da[1], m[1], p) - Math.sin(p * 3.14) * 34];
        if (su > 0 && su < 1) moneta(x, ...salto([94 + a * 24, 130], posto, su), 6, Math.cos(su * 9 + d), 0); else if (su === 1 && giu === 0) moneta(x, ...posto, 6, .9, d); else if (giu > 0 && giu < 1) moneta(x, ...salto(posto, [282 - a * 24, 126], giu), 6, Math.cos(giu * 9 + d), 0);
      }
    } },
  };
  // barca a remi con due figure, tre macchie scure come nel quadro; `carico` è la cassa di monete
  function barca(x, a, b, k, col, carico = 0) {
    const r = dado(17), t = rgb(col); x.save(); x.translate(a, b); x.scale(k, k); x.lineCap = 'round';
    for (let i = 0; i < 5; i++) colpo(x, (r() - .5) * 26, 9 + i * 3, 0, 34 - i * 4, 2.2, t.map((v) => v + 26 + i * 10), r);
    for (let i = 0; i < 4; i++) colpo(x, 0, i * 1.8, -.02, 50 - i * 6, 2.6, t, r, .05);
    colpo(x, -8, -9, 1.5, 15, 5, t, r); macchia(x, -7, -19, 2.8, 3.2, col); colpo(x, 11, -6, 1.6, 10, 5, t, r); macchia(x, 11, -13, 2.6, 3, col); colpo(x, -19, -8, -.95, 30, 1.6, t, r);
    if (carico) { x.globalAlpha *= carico; for (const [c, d] of [[-1, -4], [5, -4], [2, -8]]) moneta(x, c, d, 4, .9, c); }
    x.restore();
  }
  function gazza(x, a, b, k, volo) { // la gazza sul piolo; volo: 0 posata, 1 in cima al salto
    x.save(); x.translate(a, b - Math.sin(volo * 3.14) * 20); x.scale(k, k); x.lineCap = 'round'; const r = dado(9), nero = rgb('#1f2238');
    colpo(x, 9, 0, .62, 19, 3, nero, r); macchia(x, 0, -6, 6, 4.6, '#1f2238', .5); macchia(x, -1, -3.4, 4.2, 2.8, '#fffaf2', .5); macchia(x, -5, -10.5, 3.2, 3, '#1f2238'); forma(x, '#1f2238', 'M-7-11l-5 1.500 5 .9z');
    if (volo > 0 && volo < 1) for (const q of [-1, 1]) colpo(x, 1 + q * 6, -9 - Math.sin(volo * 25) * 5, q * .5 - Math.sin(volo * 25) * .5, 15, 4, nero, r); else { x.strokeStyle = '#1f2238'; x.lineWidth = 1; x.beginPath(); x.moveTo(-1, -2); x.lineTo(-1, 2); x.moveTo(1.5, -2); x.lineTo(1.5, 2); x.stroke(); }
    x.restore();
  }
  // Nelle sale nuove si muove solo questo; t va da 0 a 1 durante la mossa e resta 0 a riposo.
  const FIGURE = {
    estratti(x, t, vivo) {
      barca(x, 138, 172, 1.15, '#24384e');
      if (!vivo && !arrivate) return; const v = vivo ? dolce(t / .8) : 1, a = misto(300, 236, v); x.globalAlpha = stringi(v * 3);
      barca(x, a, 182 + Math.sin(v * 16) * (1 - v) * 2.4, 1.1, '#2b4058', 1); x.globalAlpha = 1;
    },
    abbonamenti(x, t, vivo, indietro) {
      gazza(x, 78, 124, 1.5, vivo ? stringi((t - .05) / .4) : 0); if (!vivo) return;
      const r = dado(21), velo = Math.sin(t * 3.14);
      if (indietro) { x.globalAlpha = velo * .34; x.fillStyle = sfuma(x, L, 0, 60, 200, [0, '#ffd98a'], [1, '#ffd98a00']); x.fillRect(0, 0, L, A); x.globalAlpha = 1; return; } // si scongela: torna il sole
      for (let i = 0; i < 90; i++) { const a = r() * L, b = r() * 260, q = 1.2 + r() * 2.4, vel = .7 + r() * .6; x.globalAlpha = velo * .95; macchia(x, a + Math.sin(t * 7 + i) * 9 - t * 26, (b + t * 300 * vel) % 262 - 8, q, q * .9, i % 4 ? '#fffdf8' : '#c9d6f2'); } x.globalAlpha = 1;
    },
    grafici() {}, // i pioppi stanno fermi
    porta(x, t, vivo) { // la stessa facciata a due ore diverse, come le dipingeva Monet: chiusa è il mattino freddo, alla parola giusta il sole la ridipinge
      const sole = x.createPattern(pronti.porta, 'no-repeat'); sole.setTransform(new DOMMatrix().scale(L / pronti.porta.width));
      x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#7f8cc4'; x.fillRect(0, 0, L, A); x.restore();
      if (!vivo && !spalancata) { // il lucchetto, solo a porta chiusa
        x.save(); x.translate(187, 180); x.scale(1.6, 1.6); x.translate(-187, -180);
        x.lineCap = 'round'; x.strokeStyle = '#4b3714'; x.lineWidth = 3.4; x.beginPath(); x.arc(187, 174, 6, 3.14, 6.283); x.stroke(); x.strokeStyle = '#f3b92e'; x.lineWidth = 1.8; x.beginPath(); x.arc(187, 174, 6, 3.14, 6.283); x.stroke();
      macchia(x, 187.6, 182, 10, 8.6, '#4b3714'); macchia(x, 187, 181, 9, 7.8, '#d8981f'); macchia(x, 185, 179, 5, 4, '#f8cf5a'); macchia(x, 187, 180, 1.9, 2.2, '#3a2a12'); forma(x, '#3a2a12', 'M186 181h2l1 5h-4z');
        x.restore(); return;
      }
      if (!vivo) t = 1;
      x.save(); x.lineCap = 'round'; x.lineWidth = 34; x.strokeStyle = sole;
      const colpi = pennellate(); for (const [a, b, g] of colpi.slice(0, Math.floor(stringi(t / .7) * colpi.length))) { x.beginPath(); x.moveTo(a - 42, b - g); x.quadraticCurveTo(a, b + g, a + 42, b); x.stroke(); }
      const luce = stringi((t - .3) / .5), alone = x.createRadialGradient(187, 178, 8, 187, 178, 130);
      alone.addColorStop(0, `rgba(255,226,150,${.85 * luce})`); alone.addColorStop(1, 'rgba(255,190,110,0)');
      x.globalCompositeOperation = 'screen'; x.fillStyle = alone; x.fillRect(0, 0, L, A); x.restore();
    },
  };
  let arrivate = 0, spalancata = 0; // spalancata: il sole resta finché la scena non cambia, anche se i conti tardano
  // carretto e figura sulla strada innevata, a macchie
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
  // La nebbia sul porto e sui pioppi finché la parola d'ordine non la alza.
  let nebbiosa = 1, sale = null, banco = null; const NEBBIOSI = ['estratti', 'grafici'];
  function bancoDiNebbia() {
    if (banco) return banco; const x = foglio(L, A, 1.5), r = dado(61); x.fillStyle = '#c9cbd6'; x.fillRect(0, 0, L, A);
    for (let i = 0; i < 620; i++) colpo(x, r() * L, r() * 240, (r() - .5) * .3, 34 + r() * 30, 9, rgb(['#d8d6de', '#b9c0d0', '#e6dcd8', '#c6c2d0', '#dfe3ea'][r() * 5 | 0]), r, .06);
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = sfuma(x, 0, 150, 0, 214, [0, '#0000'], [1, '#000']); x.fillRect(0, 150, L, A); return banco = x.canvas;
  }
  function velo(x, ora) {
    if (!NEBBIOSI.includes(nome)) return false;
    if (sale) { const p = stringi((ora - sale.t0) / 1700); nebbiosa = misto(sale.da, sale.a, dolce(p)); if (p >= 1) sale = null; }
    if (nebbiosa > .01) { x.globalAlpha = nebbiosa * .93; const via = (1 - nebbiosa) * 70; x.drawImage(bancoDiNebbia(), -via, -via * .5, L + via * 2, A); x.globalAlpha = 1; } // si dirada allargandosi
    return !!sale;
  }
  function nebbia(c_e) {
    const a = c_e ? 1 : 0; if ((sale ? sale.a : nebbiosa) === a) return;
    if (calma.matches || !NEBBIOSI.includes(nome)) { nebbiosa = a; sale = null; } else sale = { da: nebbiosa, a, t0: performance.now() }; avvia();
  }
  let nome = 'uscita', valore = null, misura = .8, corre = null, passa = null, richiesto = 0, trasferiti = 0, vista = .8; // vista: la misura del covone nell'ultimo fotogramma
  function componi(x, ora) {
    x.drawImage(pronti[nome], 0, 0, L, A);
    if (nome === 'debiti') return disegnaStagno(x, ora);
    let t = 0, k = misura, vivo = false;
    if (corre) { const p = stringi((ora - corre.t0) / MOSSE[corre.tipo].dura); t = corre.indietro ? 1 - p : p; k = misto(corre.da, corre.a, dolce(corre.indietro || corre.tipo === 'quieta' ? p : (p - .3) / .6)); vivo = p < 1; if (!vivo) { corre = null; misura = k; } }
    if (FIGURE[nome]) { FIGURE[nome](x, t, vivo, vivo && corre.indietro); return velo(x, ora) || vivo; }
    const mia = vivo && MOSSE[corre.tipo]; vista = k;
    // anche 5 euro si devono vedere: a metà mossa il covone esagera, poi si assesta sulla misura vera
    if (mia && mia.spinta) k *= 1 + mia.spinta * dolce((t - .3) / .35) * (1 - dolce((t - .76) / .24));
    if (nome === 'trasferimento') MOSSE.trasferimento.disegna(x, vivo ? t : trasferiti);
    else if (mia && mia.disegna) mia.disegna(x, t, k); else metti(x, pronti['covone-' + nome], ...BASE, k);
    return vivo;
  }
  // Le due fasce ai lati ripetono a specchio il bordo del quadro: vale per fondo, nebbia e passaggi senza ridisegnare le scene.
  function specchia() {
    const m = Math.ceil(M * S) + 2, w = tela.width, h = tela.height; // +2: il bordo sfumato della scena resta sotto lo specchio
    c.save(); c.setTransform(-1, 0, 0, 1, 0, 0);
    c.drawImage(tela, m, 0, m, h, -m, 0, m, h); c.drawImage(tela, w - 2 * m, 0, m, h, -w, 0, m, h);
    c.restore();
  }
  function fasce(img) {
    c.save(); c.scale(-1, 1); c.drawImage(img, 0, 0, L, A); c.translate(-2 * L, 0); c.drawImage(img, 0, 0, L, A); c.restore();
  }
  function fotogramma(ora) {
    richiesto = 0; let vivo; if (!pronti[nome]) return; // riparte da sé quando è dipinto
    if (nome === 'debiti') fasce(pronti[nome]);
    if (passa) { // il quadro nuovo si dipinge sopra il vecchio
      const p = stringi((ora - passa.t0) / 620), fin = Math.floor(p * passa.colpi.length);
      if (!passa.trama) { const f = foglio(L, A, S); componi(f, ora); passa.trama = c.createPattern(f.canvas, 'no-repeat'); passa.trama.setTransform(new DOMMatrix().scale(1 / S)); }
      c.strokeStyle = passa.trama; c.lineWidth = 34;
      for (; passa.fatti < fin; passa.fatti++) { const [a, b, g] = passa.colpi[passa.fatti]; c.beginPath(); c.moveTo(a - 42, b - g); c.quadraticCurveTo(a, b + g, a + 42, b); c.stroke(); }
      vivo = true; if (p >= 1) passa = null;
    } else vivo = componi(c, ora);
    if (nome !== 'debiti') specchia();
    if (vivo) avvia();
  }
  const avvia = () => { if (!richiesto) richiesto = requestAnimationFrame(fotogramma); };

  function scena(nuovo) {
    if (nuovo === nome) return;
    nome = nuovo; corre = null; trasferiti = 0; spalancata = 0; misura = misuraDi(valore);
    passa = null; if (!pronti[nome]) return; // ci pensa lavora()
    if (!calma.matches) passa = { t0: performance.now(), fatti: 0, colpi: pennellate() };
    avvia();
  }
  function pennellate() { const r = dado(4), l = []; for (let b = 8; b < A + 14; b += 19) for (let a = 0; a < L + 40; a += 46) l.push([a + r() * 20, b + r() * 8, (r() - .5) * 16, a * .5 + b + r() * 120]); return l.sort((p, u) => p[3] - u[3]); }
  // Se il saldo cambia senza un gesto (risposta di Notion, modifica) il covone cambia misura piano.
  function saldo(n) {
    valore = n; const a = misuraDi(n);
    if (corre) corre.a = a;
    else if (Math.abs(a - vista) > .002 && LUCI[nome] && nome !== 'trasferimento' && !passa && pronti[nome] && !calma.matches) corre = { tipo: 'quieta', t0: performance.now(), da: vista, a };
    else { if (a === misura) return; misura = a; }
    avvia();
  }
  // Da chiamare dopo aver aggiornato il saldo: `indietro` è l'annullamento di quella mossa.
  function mossa(tipo, indietro = false) {
    if (tipo !== nome || tipo === 'debiti' || !pronti[nome]) return;
    const salta = tipo === 'trasferimento' && trasferiti !== (indietro ? 1 : 0); // il carretto è dall'altra parte: prima si ridipinge la partenza
    if (tipo === 'trasferimento') trasferiti = indietro ? 0 : 1;
    if (tipo === 'estratti') arrivate = 1;
    if (tipo === 'porta') spalancata = 1;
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
    estratti: ['#355468', '#45647a', '#56607e', '#6a5a62', '#2f5568', '#7a5a50', '#446078'],
    abbonamenti: ['#4d5d84', '#5a6a90', '#64628e', '#4a6a84', '#6a628a', '#55708f', '#716a84'],
    grafici: ['#5a6a3a', '#6f6a2c', '#3f6072', '#7a6030', '#4a6a5c', '#3d5a74', '#66603e'],
    porta: ['#5a5074', '#6b5668', '#4f5a80', '#75604e', '#5f567c', '#6e5a56', '#4a5478'],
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
    for (let i = 0; i < (nome === 'debiti' ? 17 : nome === 'estratti' || nome === 'porta' ? 0 : 46); i++) {
      const a = r() * CW2, b = 30 + r() * (CA2 - 60);
      if (nome === 'debiti') {
        const q = 11 + r() * 13, giro = r() * 6.3; x.save(); x.translate(a, b); x.scale(1, .42);
        x.fillStyle = '#16264a88'; x.beginPath(); x.arc(q * .14, q * .4, q * 1.05, 0, 7); x.fill();
        x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, q, giro + .3, giro + 6); x.closePath(); x.fillStyle = tinta(cosa('#2f6b4c', .07)); x.fill(); x.clip();
        for (let j = 0; j < 14; j++) { const g = giro + .4 + j * .4; colpo(x, Math.cos(g) * q * .6, Math.sin(g) * q * .6, g, q * .8, q * .22, cosa(['#3f7f58', '#2f6b4c', '#4a7a48'][j % 3], .075), r, .08); }
        x.restore();
      } else {
        for (let j = 0; j < 4; j++) colpo(x, a + j * 3 - 5, b, -1.57 + (j - 1.5) * .28, 13 + r() * 6, 2.2, cosa({ uscita: '#c07a3a', entrata: '#a99a3c', trasferimento: '#8a93b4', abbonamenti: '#a9b4d4', grafici: '#b98a3c' }[nome], .08), r, .08);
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
  // Il piolo del cancello della gazza, con la neve sopra: divide un abbonamento dall'altro.
  function piolo() {
    const x = foglio(340, 16, 2), r = dado(27); for (let i = 0; i < 22; i++) colpo(x, 8 + i * 15.6, 12 + r(), (r() - .5) * .04, 24, 4, rgb(['#6a5360', '#7c6470', '#574453'][i % 3]), r);
    for (let i = 0; i < 46; i++) { const a = 9 + i * 7.1 + r() * 4; colpo(x, a, 7.4 - Math.sin(a * .06) * 1.6, (r() - .5) * .1, 18, 4.4, rgb(['#fffdf6', '#e3eaf8', '#c9d6f2'][i % 3]), r); }
    return x.canvas.toDataURL();
  }
  // Il tasto «Congela»: una palla di neve col fiocco, o il sole che la scioglie.
  function palla(sole) {
    const x = foglio(56, 48, 3), r = dado(sole ? 5 : 33), toni = sole ? ['#ffb347', '#ffd36b', '#ff8f4a', '#ffe49a'] : ['#f4f7ff', '#dfe7f8', '#ffffff', '#c6d4f0'];
    for (let i = 0; i < 70; i++) { const g = r() * 6.3, d = Math.sqrt(r()) * 17; colpo(x, 28 + Math.cos(g) * d, 24 + Math.sin(g) * d, g + 1.57, 12, 4, rgb(toni[i % 4]), r, .14); }
    if (sole) for (let i = 0; i < 10; i++) { const g = i * .628; colpo(x, 28 + Math.cos(g) * 22, 24 + Math.sin(g) * 20, g, 6, 2.6, rgb('#ffcf6a'), r); }
    else for (let i = 0; i < 6; i++) { const g = i * 1.047 + .52, u = (d, e = 0) => [28 + Math.cos(g + e) * d, 24 + Math.sin(g + e) * d]; colpo(x, ...u(6.5), g, 13, 2.4, rgb('#3c5fa8'), r); for (const e of [-1, 1]) colpo(x, ...u(11, e * .24), g + e * .8, 5.5, 2, rgb('#3c5fa8'), r); }
    return x.canvas.toDataURL();
  }
  // Un'onda del porto per ogni movimento. Chi esce è acqua in ombra, chi entra è acqua al sole; la cresta dice il perché.
  function onda(col, cresta) {
    const x = foglio(340, 72, 2), k = rgb(col), sole = luce(k) > .4, r = dado(impronta(col + cresta)); x.fillStyle = col; x.beginPath(); x.roundRect(6, 6, 328, 60, 12); x.fill();
    for (let i = 0; i < 90; i++) colpo(x, 18 + r() * 304, 7 + r() * 58, (r() - .5) * .1, 30 + r() * 26, 4.4, k.map((v) => v * (sole ? .94 + r() * .1 : .82 + r() * .26)), r, (r() - .5) * .12);
    for (let i = 0; i < 26; i++) colpo(x, 14 + i * 12.6, 7 + Math.sin(i * .9) * 1.6, Math.cos(i * .9) * .12, 15, 4, rgb(cresta), r, .1);
    return x.canvas.toDataURL();
  }
  // Il pennello che ritocca un conto.
  function pennello() {
    const x = foglio(40, 40, 3), r = dado(12), g = -.8, u = (d) => [20 + Math.cos(g) * d, 20 + Math.sin(g) * d];
    colpo(x, ...u(8), g, 20, 3.4, rgb('#8a4a2a'), r); colpo(x, ...u(-3), g, 6, 5, rgb('#d8d3c8'), r); colpo(x, ...u(-10), g, 11, 6.4, rgb('#2f5f9e'), r, .12); colpo(x, 12, 34, 0, 18, 3, rgb('#4f86c4'), r, .1);
    return x.canvas.toDataURL();
  }
  // Il lucchetto sul tasto che apre la porta o alza la nebbia.
  function lucchetto() {
    const x = foglio(40, 44, 3), r = dado(23), ferro = ['#3b4a78', '#4d5f96', '#2f3a62', '#6478ad'];
    for (let i = 0; i <= 16; i++) { const a = Math.PI * (1 + i / 16); colpo(x, 20 + Math.cos(a) * 9, 15 + Math.sin(a) * 9, a + Math.PI / 2, 6, 4.4, rgb(ferro[i % 3]), r, .08); }
    for (const lato of [11, 29]) colpo(x, lato, 18, Math.PI / 2, 9, 4.4, rgb(ferro[2]), r);
    x.save(); x.beginPath(); x.roundRect(5, 20, 30, 21, 4); x.clip(); x.fillStyle = ferro[0]; x.fillRect(0, 0, 40, 44);
    for (let i = 0; i < 46; i++) colpo(x, 5 + r() * 30, 20 + r() * 21, (r() - .5) * .3, 11, 3, rgb(ferro[r() * 4 | 0]), r, .1); x.restore();
    x.fillStyle = '#f3c14b'; x.beginPath(); x.arc(20, 28.5, 3.2, 0, 7); x.fill(); colpo(x, 20, 33, Math.PI / 2, 8, 3, rgb('#f3c14b'), r);
    return x.canvas.toDataURL();
  }
  // Il contorno giallo attorno alla parola d'ordine: pennellate lungo i quattro lati, da stirare con border-image.
  function contorno() {
    const x = foglio(150, 150, 2), r = dado(37), ori = ['#dcb25a', '#e8c470', '#c99a40', '#f0d084'];
    for (let giro = 0; giro < 3; giro++) for (let i = 0; i < 12; i++) for (let l = 0; l < 4; l++) {
      const a = 8 + i * 12.2, b = 5 + giro * 2.4 + (r() - .5) * 1.6, lato = [[a, b, 0], [150 - b, a, Math.PI / 2], [150 - a, 150 - b, 0], [b, 150 - a, Math.PI / 2]][l];
      colpo(x, ...lato, 22, 3.6, rgb(ori[r() * 4 | 0]), r, .03);
    }
    return x.canvas.toDataURL();
  }
  // La spunta dei grafici: una foglia di pioppo, spenta o dorata.
  function pioppo(accesa) {
    const x = foglio(52, 48, 3), r = dado(accesa ? 7 : 19), toni = accesa ? ['#f3c14b', '#e0a02e', '#ffdc7a', '#c98a2c'] : ['#8d9486', '#a3a89a', '#7b8377', '#959b92'];
    x.save(); x.beginPath(); x.moveTo(26, 2); x.bezierCurveTo(34, 12, 50, 18, 45, 30); x.bezierCurveTo(41, 39, 31, 38, 26, 37); x.bezierCurveTo(21, 38, 11, 39, 7, 30); x.bezierCurveTo(2, 18, 18, 12, 26, 2); x.clip(); x.fillStyle = toni[1]; x.fillRect(0, 0, 52, 48);
    for (let i = 0; i < 70; i++) { const a = r() * 52, b = r() * 40; colpo(x, a, b, a < 26 ? .7 : -.7, 11, 3.4, rgb(toni[i % 4]), r, .08); } x.restore();
    colpo(x, 26, 41, 1.5, 11, 2.2, rgb(accesa ? '#8a5a14' : '#6a7166'), r); return x.canvas.toDataURL();
  }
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
    if (c[0] === '@') return quadretti.get(c) || microquadro(c);
    if (!quadretti.has(c)) {
      const t = document.createElement('canvas'); t.width = QW * 2; t.height = QH * 2; t.setAttribute('aria-hidden', 'true'); quadretti.set(c, t);
      const x = t.getContext('2d'); x.scale(2, 2); bozzaDi(c, x); strappa(x, QW, QH); if (!turno) turno = setTimeout(lavora, 30); // subito il bozzetto, poi la pittura
    }
    return quadretti.get(c);
  }
  // I quadretti incorniciati: ogni conto ha il suo Monet. Il nome comincia con @.
  const MH = 88, MONET = {
    '@covoni'(x) { x.fillStyle = sfuma(x, 0, 0, 0, 44, [0, '#5c66ae'], [.6, '#f2895f'], [1, '#ffd278']); x.fillRect(0, 0, QW, 46); x.fillStyle = sfuma(x, 0, 44, 0, MH, [0, '#f6a257'], [1, '#7c3f64']); x.fillRect(0, 44, QW, 50); macchia(x, 24, 36, 7, 7, '#fff0b0'); forma(x, '#c9693f', 'M52 78Q48 58 54 50H98Q104 58 100 78Z'); forma(x, '#ffd070', 'M76 14Q62 32 44 52Q76 62 108 52Q90 32 76 14Z'); forma(x, '#d9744a', 'M76 14Q90 32 108 52Q98 56 84 57Q86 36 76 14Z'); forma(x, '#4a2c66', 'M56 78h44l22 8H64z'); },
    '@regata'(x) { x.fillStyle = sfuma(x, 0, 0, 0, 44, [0, '#5f9ad0'], [1, '#cfe2ec']); x.fillRect(0, 0, QW, 46); x.fillStyle = '#4f86b4'; x.fillRect(0, 42, QW, 50); forma(x, '#c4563c', 'M92 42v-9l9-7 9 7v9z'); forma(x, '#5f8f5a', 'M74 43q8-12 18 0zM110 43q9-14 22-2v2z'); for (const [a, h, w] of [[30, 34, 15], [58, 28, 12], [78, 20, 8]]) { forma(x, '#fff6e2', `M${a} ${46 - h}L${a + w} 45H${a}Z`); forma(x, '#f3d9b0', `M${a - 2} ${50 - h}L${a - w * .7} 45H${a - 2}Z`); forma(x, '#6a4034', `M${a - w} 46h${w * 2}l-3 5h${-w * 2 + 6}z`); forma(x, '#f7ead0', `M${a - 3} 54h${w * .7}l-4 ${h * .7}h-4z`); } },
    '@papaveri'(x) { x.fillStyle = sfuma(x, 0, 0, 0, 38, [0, '#7fb0dc'], [1, '#e6ecec']); x.fillRect(0, 0, QW, 40); macchia(x, 40, 14, 26, 7, '#fbf6ee'); macchia(x, 100, 20, 24, 6, '#f4eee8'); forma(x, '#4f7f56', 'M0 40Q20 26 44 36Q70 24 96 34Q116 26 132 34V46H0Z'); x.fillStyle = sfuma(x, 0, 40, 0, MH, [0, '#c6c97a'], [1, '#7f9a4c']); x.fillRect(0, 40, QW, 50); const r = dado(3); for (let i = 0; i < 46; i++) { const b = 46 + r() * 40, a = r() * (150 - b * .7); macchia(x, a, b, 1.2 + b * .035, 1 + b * .026, i % 3 ? '#e0402c' : '#f4704a'); } macchia(x, 100, 52, 9, 6, '#6a8fc0'); forma(x, '#3f4f7a', 'M95 78l3-20h6l4 20z'); macchia(x, 101, 56, 3.4, 3.4, '#f2dcc0'); },
    '@pioppi'(x) { x.fillStyle = sfuma(x, 0, 0, 0, 60, [0, '#8fc0e4'], [1, '#fbe3cc']); x.fillRect(0, 0, QW, 64); forma(x, '#7fa06a', 'M0 58Q66 50 132 58V68H0Z'); x.fillStyle = '#7fa9bc'; x.fillRect(0, 64, QW, 30); for (const [a, k] of [[14, '#5f8f4e'], [38, '#d99a4a'], [62, '#6f9a52'], [86, '#e0ac58'], [112, '#5a8a56']]) { forma(x, '#6a4f5a', `M${a - 1} 66V20h3v46z`); macchia(x, a, 20, 9, 18, k); forma(x, '#8a7f78', `M${a - 1} 66h3v22h-3z`); } },
    '@ponte'(x) { x.fillStyle = '#4f8f5e'; x.fillRect(0, 0, QW, 46); for (const [a, k] of [[16, '#2f6a50'], [48, '#7fae5c'], [84, '#3f7f58'], [118, '#8fbd62']]) macchia(x, a, 18, 20, 22, k); x.fillStyle = sfuma(x, 0, 42, 0, MH, [0, '#5f9a8c'], [1, '#3f6a9c']); x.fillRect(0, 44, QW, 50); x.lineCap = 'round'; for (const [b, w, k] of [[50, 6, '#2a5f60'], [44, 4, '#a7d6b0'], [30, 2.6, '#c3e4c0']]) { x.strokeStyle = k; x.lineWidth = w; x.beginPath(); x.moveTo(-6, b); x.quadraticCurveTo(66, b - 28, 138, b); x.stroke(); } for (let i = 0; i < 9; i++) { x.lineWidth = 2; x.strokeStyle = '#8cc7a4'; const a = 4 + i * 15.5, d = 14 * (1 - ((a - 66) / 72) ** 2); x.beginPath(); x.moveTo(a, 44 - d); x.lineTo(a, 30 - d); x.stroke(); } for (const [a, b, k] of [[22, 66, '#ee8fb4'], [58, 74, '#fbf1e2'], [92, 64, '#f8d468'], [114, 78, '#ee8fb4']]) { macchia(x, a, b + 2, 12, 4, '#6fae72'); macchia(x, a, b, 5, 3.4, k); } },
    '@parasole'(x) { x.fillStyle = sfuma(x, 0, 0, 0, MH, [0, '#4f8fd4'], [1, '#bfe0f0']); x.fillRect(0, 0, QW, MH); for (const [a, b, w] of [[26, 24, 24], [104, 40, 24], [44, 54, 26], [112, 14, 18]]) macchia(x, a, b, w, 7, '#fdf8f0'); forma(x, '#7fa24a', 'M0 88V76Q40 66 74 68T132 78V88Z'); forma(x, '#f6f0ea', 'M64 72Q62 52 70 40h7Q84 54 88 72Z'); forma(x, '#a9b8dc', 'M76 72Q78 52 76 40Q84 54 88 72Z'); macchia(x, 73, 36, 4, 4.4, '#e9c4a4'); macchia(x, 73, 32.500, 5.6, 2.6, '#c98a4a'); x.strokeStyle = '#5f4a3e'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(79, 50); x.lineTo(84, 20); x.stroke(); forma(x, '#5f9a5a', 'M62 26Q82 4 106 24Q84 20 62 26Z'); forma(x, '#a9cf7c', 'M62 26Q74 10 86 13Q78 18 76 23Z'); },
    '@ninfee'(x) { x.fillStyle = sfuma(x, 0, 0, QW, MH, [0, '#4f7fb4'], [.5, '#7f8fc8'], [1, '#3f7a80']); x.fillRect(0, 0, QW, MH); for (const [a, b, q, k] of [[26, 26, 15, '#f4a9c4'], [84, 20, 13, '#fbf1e2'], [54, 52, 18, '#fbf1e2'], [106, 58, 18, '#f4a9c4'], [22, 72, 16, '#f8d468']]) { macchia(x, a, b + 3, q, q * .36, '#5f9f64'); macchia(x, a, b, q * .4, q * .3, k); } },
  };
  function microquadro(c) {
    const t = document.createElement('canvas'); t.width = QW * 2; t.height = MH * 2; t.setAttribute('aria-hidden', 'true'); const x = t.getContext('2d'); x.scale(2, 2); quadretti.set(c, t);
    MONET[c](x); if (!turno) turno = setTimeout(lavora, 30); return t;
  }
  function* soggetto(c) {
    if (c[0] === '@') {
      const s = foglio(QW, MH), x = foglio(QW, MH, 2); MONET[c](s);
      yield* dipingi(x, s, QW, MH, [[13, 4.6, 5, 26], [7, 2.6, 3.4, 28], [4, 1.7, 2.6, 26]], (a, b) => onde(a * 2, b * 2) + (b < 44 ? -.2 : .05), () => null, impronta(c));
      x.globalAlpha = .28; MONET[c](x); quadretti.get(c).getContext('2d').drawImage(x.canvas, 0, 0, QW, MH); pronti[c] = true; return;
    }
    const s = foglio(QW, QH), x = foglio(QW, QH, 2); bozzaDi(c, s);
    yield* dipingi(x, s, QW, QH, [[17, 6, 6, 30], [9, 3.2, 4, 26], [5, 2, 3, 20]], (a, b) => onde(a * 2, b * 2) + (b > QH * .66 ? 0 : .5), () => null, impronta(c));
    x.globalAlpha = .6; emoji(c, x); // un velo del disegno, perché il soggetto si riconosca
    const t = quadretti.get(c).getContext('2d'); t.globalAlpha = 1; t.drawImage(x.canvas, 0, 0, QW, QH); strappa(t, QW, QH); pronti[c] = true;
  }

  function adatta() {
    const nuova = tela.clientWidth / (L + 2 * M) * Math.min(devicePixelRatio || 1, 2); if (!nuova || Math.abs(nuova - S) < .01 && tela.width > 300) return;
    S = nuova; tela.width = Math.round((L + 2 * M) * S); tela.height = Math.round(A * S); c.setTransform(S, 0, 0, S, M * S, 0); c.lineCap = 'round';
    for (const k of Object.keys(pronti)) if (!k.startsWith('campo-') && !quadretti.has(k)) delete pronti[k];
    for (const n of ninfee.values()) delete n.foto;
    lavori = {}; passa = null; clearTimeout(turno); lavora();
  }
  let attesa = 0; addEventListener('resize', () => { clearTimeout(attesa); attesa = setTimeout(adatta, 150); });
  function apri(tipo) { nome = tipo; adatta(); }
  return { apri, scena, nebbia, saldo, mossa, stagno, tratto, setole, erba, onda, pennello, lucchetto, contorno, pioppo, piolo, palla, cornice, linguetta, quadretto, dipinto: (c) => !!pronti[c], coloreDi, stato: () => ({ nome, misura, gira: !!richiesto, dipinti: Object.keys(FONDI).filter((k) => pronti[k]).length, ninfee: [...ninfee].map(([k, n]) => [k, n.aperta, n.vita]) }) };
})();
