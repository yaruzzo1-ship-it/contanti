// Logica pura dell'app: nel browser sono funzioni globali, in Node un modulo.
const TRASFERIMENTI = '🔁 Trasferimenti';

// Devono restare identiche a quelle di gas/Logic.gs (lo controlla un test).
const CATEGORIE = [
  '🛒 Spesa alimentare', '🍕 Ristoranti e bar', '🚗 Auto e camper', '🚆 Trasporti', '🛩️ Volo',
  '🏠 Casa e bollette', '📱 Abbonamenti', '🎓 Università', '📚 Libri e media', '🎮 Videogiochi',
  '👕 Abbigliamento', '💊 Salute', '🐾 Animali', '🎁 Regali', '🏋️ Sport', '✈️ Viaggi', '🎟️ Svago',
  '🧾 Commissioni e tasse', '💶 Entrate', '💝 Entrate regali', TRASFERIMENTI, '❓ Altro',
];

const centesimi = (n) => Math.round(n * 100) / 100;

function parseImporto(testo) {
  const t = String(testo).trim().replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

function isoLocale(data) {
  const due = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const fuso = -data.getTimezoneOffset();
  return `${data.getFullYear()}-${due(data.getMonth() + 1)}-${due(data.getDate())}` +
    `T${due(data.getHours())}:${due(data.getMinutes())}:${due(data.getSeconds())}` +
    `${fuso < 0 ? '-' : '+'}${due(fuso / 60)}:${due(fuso % 60)}`;
}

function creaMovimento({ tipo, categoria, importo, nota }, adesso, id) {
  const trasferimento = tipo === 'prelievo' || tipo === 'versamento';
  return {
    id,
    data: isoLocale(adesso),
    tipo,
    categoria: trasferimento ? TRASFERIMENTI : categoria,
    importo,
    nota: String(nota).replace(/[\r\n]+/g, ' ').trim().slice(0, 200),
  };
}

const delta = (m) => (m.tipo === 'entrata' || m.tipo === 'prelievo' ? m.importo : -m.importo);

// Gli scartati non sono nel CSV e non ci finiranno: non contano nel saldo.
const saldoMostrato = (saldoServer, coda) =>
  centesimi(coda.filter((v) => !v.errore).reduce((s, v) => s + delta(v), saldoServer));

const daInviare = (coda, adesso) => coda.filter((v) => !v.errore && v.nonPrima <= adesso);

function dopoInvio(coda, salvati, scartati) {
  const errori = new Map(scartati.map((s) => [s.id, s.errore]));
  return coda
    .filter((v) => !salvati.includes(v.id))
    .map((v) => (errori.has(v.id) ? { ...v, errore: errori.get(v.id) } : v));
}

function ordinaCategorie(categorie, storico) {
  const usi = {};
  for (const m of storico) usi[m.categoria] = (usi[m.categoria] || 0) + 1;
  return [...categorie].sort((a, b) => (usi[b] || 0) - (usi[a] || 0));
}

if (typeof module !== 'undefined') {
  module.exports = {
    CATEGORIE, parseImporto, isoLocale, creaMovimento, delta,
    saldoMostrato, daInviare, dopoInvio, ordinaCategorie,
  };
}
