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

// Toglie un movimento. Se può essere già partito, va detto anche allo script.
function togli({ coda, storico, daAnnullare }, m, adesso) {
  const voce = coda.find((v) => v.id === m.id);
  const partito = !voce || (!voce.errore && voce.nonPrima <= adesso);
  const { prima, nonPrima, ...movimento } = m;
  return {
    coda: coda.filter((v) => v.id !== m.id),
    storico: storico.filter((v) => v.id !== m.id),
    daAnnullare: partito ? [...daAnnullare, { ...movimento, contato: !voce }] : daAnnullare,
  };
}

// Toglie l'ultimo movimento registrato. Se era una modifica, `ritorno` ({ id, nonPrima }) rimette com'era il movimento di prima.
// Con `id` toglie quel movimento invece dell'ultimo.
function annullaUltimo(stato, adesso, ritorno, id) {
  const m = id ? stato.storico.find((v) => v.id === id) : stato.storico[0];
  const nuovo = togli(stato, m, adesso);
  if (!m.prima || !ritorno) return nuovo;
  const { id: nuovoId, nonPrima } = ritorno;
  const posto = stato.storico.indexOf(m);
  return {
    ...nuovo,
    coda: [...nuovo.coda, { ...m.prima, id: nuovoId, nonPrima }],
    storico: [...nuovo.storico.slice(0, posto), { ...m.prima, id: nuovoId }, ...nuovo.storico.slice(posto)],
  };
}

// Una modifica annulla il movimento vecchio e ne scrive uno nuovo con un altro id: così saldo e Notion restano giusti.
// La data cambia solo nel giorno; ora e fuso restano quelli del movimento.
function modificaMovimento(stato, vecchio, campi, nuovoId, adesso, nonPrima) {
  const importo = parseImporto(campi.importo);
  if (importo === null) throw new Error('Importo non valido.');
  if (!/^\d{4}-\d\d-\d\d$/.test(campi.data)) throw new Error('Data non valida.');
  const trasferimento = vecchio.tipo === 'prelievo' || vecchio.tipo === 'versamento';
  const categoria = trasferimento ? TRASFERIMENTI : campi.categoria;
  const { prima, nonPrima: _, ...base } = vecchio;
  const nuovo = {
    ...base, id: nuovoId, importo, categoria,
    data: campi.data + vecchio.data.slice(10),
    nota: String(campi.nota).replace(/[\r\n]+/g, ' ').trim().slice(0, 200),
    natura: vecchio.tipo === 'uscita' ? campi.natura || naturaPredefinita(categoria) : '',
  };
  const resto = togli(stato, vecchio, adesso);
  const posto = Math.max(0, stato.storico.findIndex((m) => m.id === vecchio.id));
  return {
    coda: [...resto.coda, { ...nuovo, nonPrima }],
    storico: [...resto.storico.slice(0, posto), { ...nuovo, prima: base }, ...resto.storico.slice(posto)],
    daAnnullare: resto.daAnnullare,
  };
}

// Toglie un trasferimento tra conti: se non è ancora partito basta toglierlo dalla coda, altrimenti va detto anche allo script.
function annullaGiro({ giri, giriFatti, annullaGiri }, id, adesso) {
  const g = giriFatti.find((x) => x.id === id) || giri.find((x) => x.id === id);
  const voce = giri.find((x) => x.id === id);
  const partito = !voce || (!voce.errore && voce.nonPrima <= adesso);
  const { nonPrima, errore, ...pulito } = g;
  return {
    giri: giri.filter((x) => x.id !== id),
    giriFatti: giriFatti.filter((x) => x.id !== id),
    annullaGiri: partito ? [...annullaGiri, pulito] : annullaGiri,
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

// Una riga degli «ultimi estratti conto caricati»: di che conto, di che periodo, e quando è stato caricato (ora di Roma).
function caricamentoRiga(c) {
  const gg = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
  const da = gg(c.da), a = gg(c.a);
  const roma = (o) => new Date(c.caricato).toLocaleString('it-IT', { timeZone: 'Europe/Rome', ...o });
  return {
    nome: c.conto || c.titolo,
    periodo: da && a && da !== a ? `${da} – ${a}` : da || a,
    quando: `${roma({ day: '2-digit', month: '2-digit', year: 'numeric' })} alle ${roma({ hour: '2-digit', minute: '2-digit' })}`,
  };
}

// «17/12/2026 18:58» (come lo scrive soldi/notion.py) → la riga in fondo ai grafici; vuota se lo script non lo manda.
const graficiAggiornati = (quando) => (quando ? `Grafici aggiornati il ${quando.replace(' ', ' alle ')}` : '');

if (typeof module !== 'undefined') {
  module.exports = {
    categorieDi, SPUNTA_MS, quota, creaDebito, gruppiDebiti, spostati, CATEGORIE, parseImporto, isoLocale, creaMovimento, delta,
    saldoMostrato, modificaMovimento, annullaGiro, daInviare, dopoInvio, ordinaCategorie, annullaUltimo, dopoAnnullamenti, naturaPredefinita,
    caricamentoRiga, graficiAggiornati,
  };
}
