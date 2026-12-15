// Logica pura dell'app: nel browser sono funzioni globali, in Node un modulo.
const TRASFERIMENTI = '🔁 Trasferimenti';

// Devono restare identiche a quelle di gas/Logic.gs (lo controlla un test).
const CATEGORIE = [
  '🛒 Spesa alimentare', '🍕 Ristoranti e bar', '🚗 Auto e camper', '🚆 Trasporti', '🛩️ Volo',
  '🏠 Casa e bollette', '📱 Abbonamenti', '🎓 Università', '📚 Libri e media', '🎮 Videogiochi',
  '👕 Abbigliamento', '💊 Salute', '🐾 Animali', '🎁 Regali', '🏋️ Sport', '✈️ Viaggi', '🎟️ Svago',
  '🧾 Commissioni e tasse', '💶 Entrate', '💝 Entrate regali', '🤝 Rimborsi', TRASFERIMENTI, '❓ Altro',
];

// Proposta per le uscite; si può cambiare nell'app. Stessa regola di gas/Logic.gs (lo controlla un test).
const BISOGNI = [
  '🛒 Spesa alimentare', '🚗 Auto e camper', '🚆 Trasporti', '🏠 Casa e bollette',
  '🎓 Università', '💊 Salute', '🐾 Animali', '🧾 Commissioni e tasse',
];
const naturaPredefinita = (categoria) =>
  (categoria === '❓ Altro' ? 'sconosciuto' : BISOGNI.includes(categoria) ? 'bisogno' : 'desiderio');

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

function creaMovimento({ tipo, categoria, importo, nota, natura }, adesso, id) {
  const trasferimento = tipo === 'prelievo' || tipo === 'versamento';
  return {
    id,
    data: isoLocale(adesso),
    tipo,
    categoria: trasferimento ? TRASFERIMENTI : categoria,
    importo,
    nota: String(nota).replace(/[\r\n]+/g, ' ').trim().slice(0, 200),
    natura: tipo === 'uscita' ? natura || naturaPredefinita(categoria) : '',
  };
}

const delta = (m) => (m.tipo === 'entrata' || m.tipo === 'prelievo' ? m.importo : -m.importo);

// Gli scartati non sono nel CSV e non ci finiranno: non contano nel saldo.
// Gli annullati `contato` sono ancora dentro il saldo ricevuto, finché lo script non risponde.
const saldoMostrato = (saldoServer, coda, daAnnullare = []) =>
  centesimi(daAnnullare.filter((v) => v.contato).reduce((s, v) => s - delta(v),
    coda.filter((v) => !v.errore).reduce((s, v) => s + delta(v), saldoServer)));

// Toglie l'ultimo movimento registrato. Se può essere già partito, va detto anche allo script.
function annullaUltimo({ coda, storico, daAnnullare }, adesso) {
  const [m, ...resto] = storico;
  const voce = coda.find((v) => v.id === m.id);
  const partito = !voce || (!voce.errore && voce.nonPrima <= adesso);
  return {
    coda: coda.filter((v) => v.id !== m.id),
    storico: resto,
    daAnnullare: partito ? [...daAnnullare, { ...m, contato: !voce }] : daAnnullare,
  };
}

const dopoAnnullamenti = (daAnnullare, salvati, annullati) => daAnnullare
  .filter((v) => !annullati.includes(v.id))
  .map((v) => (salvati.includes(v.id) ? { ...v, contato: true } : v));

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

// Ogni tipo di movimento mostra solo le sue categorie.
const DI_ENTRATA = ['💶 Entrate', '💝 Entrate regali', '🤝 Rimborsi', '❓ Altro'];
const categorieDi = (tipo) => (tipo === 'entrata' ? DI_ENTRATA
  : CATEGORIE.filter((c) => c === '❓ Altro' || (c !== TRASFERIMENTI && !DI_ENTRATA.includes(c))));

// ---- Debiti amici ----
const SPUNTA_MS = 30000; // quanto una spunta si può annullare prima di partire

// Parti uguali, al centesimo. Stessa regola di gas/Logic.gs.
const quota = (totale, parti) => Math.round(totale * 100 / parti) / 100;

// `persone` sono { id } (già su Notion) o { nome } (da creare); lancia un Error con il messaggio da mostrare.
function creaDebito({ nome, totale, persone, io }, giorno, id) {
  const pulito = String(nome).replace(/[\r\n]+/g, ' ').trim().slice(0, 100);
  if (!pulito) throw new Error('Scrivi il nome dell’evento.');
  const importo = parseImporto(totale);
  if (importo === null) throw new Error('Scrivi l’importo totale.');
  if (!persone.length) throw new Error('Scegli chi ti deve i soldi.');
  return { id, nome: pulito, totale: importo, persone, io: !!io, giorno };
}

// I debiti aperti per amico o per evento. Quelli spuntati non contano nel totale, e spariscono quando partono.
function gruppiDebiti(debiti, per, spunte = [], adesso = 0) {
  const attese = new Map(spunte.map((s) => [s.id, s.nonPrima]));
  const gruppi = new Map();
  for (const d of debiti) {
    if (attese.has(d.id) && attese.get(d.id) <= adesso) continue;
    const titolo = per === 'amico' ? d.chi : d.cosa;
    const g = gruppi.get(titolo) || { titolo, totale: 0, data: '', voci: [] };
    if (!attese.has(d.id)) g.totale = centesimi(g.totale + d.importo);
    if (d.data > g.data) g.data = d.data;
    g.voci.push(d);
    gruppi.set(titolo, g);
  }
  // per amico in ordine alfabetico, per evento dal più recente
  return [...gruppi.values()].sort((a, b) => (per === 'evento' && b.data.localeCompare(a.data)) || a.titolo.localeCompare(b.titolo, 'it'));
}

// Le spunte arrivate su Notion, che riletto subito può ancora dare la riga dov'era prima.
function spostati(debiti, rimborsati, arrivate) {
  const pagati = new Set(arrivate.filter((s) => !s.riapri).map((s) => s.id));
  const riaperti = new Set(arrivate.filter((s) => s.riapri).map((s) => s.id));
  return { debiti: debiti.filter((d) => !pagati.has(d.id)), rimborsati: rimborsati.filter((d) => !riaperti.has(d.id)) };
}

if (typeof module !== 'undefined') {
  module.exports = {
    categorieDi, SPUNTA_MS, quota, creaDebito, gruppiDebiti, spostati, CATEGORIE, parseImporto, isoLocale, creaMovimento, delta,
    saldoMostrato, daInviare, dopoInvio, ordinaCategorie, annullaUltimo, dopoAnnullamenti, naturaPredefinita,
  };
}
