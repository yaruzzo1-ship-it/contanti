// Le sale del museo: estratti con i movimenti, abbonamenti, e la porta dei conti. Usa gli attrezzi di index.html.
const TARGHE = {
  debiti: ['Debiti', 'Monet, «Il ponte giapponese», 1899'], estratti: ['Estratti conto', 'Monet, «Impressione, sole nascente», 1872'],
  abbonamenti: ['Abbonamenti', 'Monet, «La gazza», 1869'], grafici: ['Grafici', 'Monet, «I pioppi sull’Epte», 1891'],
};
const crea = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
// La tela di un quadretto è una sola: qui se ne fa una copia, che prende la pittura quando è pronta.
function copia(nome) {
  const q = quadro.quadretto(nome), t = document.createElement('canvas'); t.width = q.width; t.height = q.height; t.setAttribute('aria-hidden', 'true');
  const posa = (prima) => { if (!prima && !t.isConnected) return; t.getContext('2d').drawImage(q, 0, 0); if (!quadro.dipinto(nome)) setTimeout(posa, 1500); };
  posa(true); return t;
}
const incornicia = (nome) => { const s = document.createElement('span'); s.className = 'cornicetta'; s.append(copia(nome)); return s; };
const data = (g) => new Date(g.slice(0, 10) + 'T12:00');
const giornoMese = (g) => data(g).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });

$('museo').onclick = (e) => {
  const nuova = e.target.dataset.sala;
  if (!nuova) return;
  sala = nuova;
  tipo = sala === 'debiti' ? 'debiti' : debito() ? 'uscita' : tipo;
  premuti('museo', 'sala', sala);
  if (TARGHE[sala]) { $('targa').querySelector('h2').textContent = TARGHE[sala][0]; $('targa').querySelector('p').textContent = TARGHE[sala][1]; $('abb-conto').hidden = sala !== 'abbonamenti'; }
  caricoInAttesa = false; disegna();
  scrollTo(0, 0);
  if (sala === 'debiti') invia(); // elenco fresco da Notion
  if (aperta && !conti.length) leggiConti(); // la prima volta non era riuscita
  riempiSala();
};

// ---- la porta: la parola la controlla lo script di Google; quello che c'è dietro arriva solo dopo, e resta solo in memoria
let gettone = '', apertura = 0, timerPorta = 0; // `apertura` cambia a ogni giro di chiave: una risposta partita prima si butta
const PORTE = {
  covoni: ['I conti sono chiusi a chiave', 'APRI LA PORTA', () => $('movimento')],
  estratti: ['I movimenti sono nella nebbia', 'ALZA LA NEBBIA', () => $('mov-cerca')],
  carico: ['Per caricarli alza la nebbia', 'ALZA LA NEBBIA', () => $('trovati')],
  grafici: ['I pioppi sono nella nebbia', 'ALZA LA NEBBIA', () => $('stanze')],
};
function mettiPorta() { // un modulo solo, che va nella sala chiusa
  for (const id of ['sezione-mov', 'sala-grafici']) $(id).classList.toggle('chiusa', !aperta);
  if (!chiusa()) return;
  const [titolo, tasto, prima] = PORTE[sala === 'estratti' && caricoInAttesa ? 'carico' : sala], p = $('porta');
  if (p.nextElementSibling !== prima()) { prima().before(p); $('parola').value = ''; $('porta-esito').hidden = true; }
  p.querySelector('h3').textContent = titolo; p.querySelector('button span').textContent = tasto;
}
async function riservata(corpo, attesa) {
  const mia = apertura, tardi = () => Object.assign(new Error('la porta si è richiusa prima della risposta: riapri e controlla'), { tardi: true });
  let r;
  try { r = await chiediScript({ ...corpo, gettone }, attesa); } catch (e) {
    if (mia !== apertura) throw tardi();
    if (e.message === 'chiusa') { chiudiPorta(); throw tardi(); }
    throw e;
  }
  if (mia !== apertura) throw tardi();
  return r;
}
function chiudiPorta() { // via tutto anche dalla pagina, non solo dalla vista
  clearTimeout(timerPorta); apertura++; aperta = false; gettone = ''; conti = []; giriFatti = []; contoDa = contoA = '';
  movRighe = []; nomiMov = {}; movStato = ''; letti = 0;
  for (const a of abbonati) delete a.conto;
  for (const id of ['modifica-n', 'modifica-c']) $(id).close();
  for (const id of ['modulo-n', 'modulo-c']) $(id).reset();
  $('a-conto').parentElement.hidden = true; // l'abbonamento che stai scrivendo resta aperto: puoi uscire a copiare il link
  for (const id of ['conti-quadri', 'conti-totale', 'conti-nota', 'mov', 'graf', 'c-titolo', 'c-istituto', 'n-intestazione', 'n-fissi', 'n-abbonamento', 'a-conto']) $(id).replaceChildren();
  inModificaN = inModificaC = null; $('mov-cerca').value = ''; $('mov-azione').hidden = true; $('mov-azione').firstElementChild.textContent = '';
  if (ultimo?.giro) { ultimo = null; $('fatto').hidden = true; $('fatto-testo').textContent = ''; }
  $('parola').value = '';
  disegna(); disegnaAbb(); // anche da un'altra sala: le righe tengono scritto il conto
}
$('richiudi').onclick = () => { chiudiPorta(); mostraQuadro(); };
$('porta').onsubmit = async (e) => {
  e.preventDefault();
  const parola = $('parola').value, tasto = $('porta').querySelector('button'), mia = apertura;
  if (!parola || tasto.disabled) return;
  tasto.disabled = true;
  const dì = (t) => { $('porta-esito').textContent = t; $('porta-esito').hidden = !t; };
  dì('');
  try {
    const r = await chiediScript({ apri: parola });
    if (mia === apertura) await entra(r.gettone);
  } catch (err) {
    const r = err.risposta;
    dì(r?.errore === 'bloccata' ? 'Troppi tentativi: resta tutto chiuso per 3 ore.' : r?.errore === 'parola' ? `Parola sbagliata. Tentativi rimasti: ${r.restano}` : 'Non si apre: ' + err.message);
  }
  $('parola').value = ''; tasto.disabled = false;
};
async function entra(nuovo) {
  gettone = nuovo; const mia = ++apertura; $('parola').blur();
  clearTimeout(timerPorta); timerPorta = setTimeout(chiudiPorta, 5 * 60 * 1000);
  const lettura = leggiConti();
  if (sala === 'covoni') { mostraQuadro(); quadro.mossa('porta'); await Promise.all([lettura, new Promise((ok) => setTimeout(ok, calma.matches ? 0 : 1450))]); }
  if (mia !== apertura) return;
  aperta = true; disegna(); riempiSala();
  if (caricoInAttesa) sostituisci();
  await lettura; if (mia === apertura) codaVecchia();
}
// Quello che la sala aperta ha bisogno di leggere.
function riempiSala() {
  if (sala === 'grafici' && aperta) leggiGrafici();
  if (sala === 'estratti') { caricaFonti(); if (aperta) caricaMov(); }
  if (sala === 'abbonamenti') caricaAbb();
}

// ---- i conti e i trasferimenti
const nomeConto = (id) => conti.find((c) => c.id === id)?.nome ?? '?';
function prendiConti(r) {
  conti = r.conti; giriFatti = r.giriFatti;
  if (r.covone !== undefined) salva('covone', r.covone);
  if (sospeso && !giroInCorso && giriFatti.some((g) => g.id === sospeso.id)) { fineGiro(); mostraErrore('Il trasferimento di prima è arrivato.'); }
  disegna();
}
async function leggiConti() {
  try { prendiConti(await riservata({ conti: true })); } catch (e) { if (!e.tardi) mostraErrore('Non riesco a leggere i conti: ' + e.message); }
}
// L'ultimo trasferimento di cui non è arrivata la risposta, e quelli che ha sostituito. Ripetuto uguale tiene lo stesso id, così i soldi si spostano
// una volta sola; cambiato, si porta dietro l'annullamento di quello di prima. Resta anche a porta chiusa, ma senza nomi.
let sospeso = null, superati = [], giroInCorso = false;
function fineGiro() { sospeso = null; superati = []; $('importo').value = $('nota').value = ''; contoDa = contoA = ''; }
async function confermaGiro() {
  const nuovo = { id: crypto.randomUUID(), data: isoLocale(new Date()), da: contoDa, a: contoA, importo: parseImporto($('importo').value), nota: $('nota').value.replace(/[\r\n]+/g, ' ').trim().slice(0, 200) };
  if (sospeso && ['da', 'a', 'importo', 'nota'].some((k) => sospeso[k] !== nuovo[k])) { superati.push(sospeso); sospeso = null; }
  const g = sospeso ??= nuovo;
  giroInCorso = true; disegnaBottone(); $('conferma').textContent = 'TRASFERISCO…'; document.activeElement.blur(); mostraErrore('');
  try {
    const r = await riservata({ giri: [g], annullaGiri: superati });
    const scarto = r.giriScartati.find((x) => x.id === g.id);
    if (scarto) { sospeso = null; superati = []; prendiConti(r); throw new Error(scarto.errore); }
    fineGiro(); prendiConti(r);
    ultimo = { giro: g, nonPrima: Date.now() + ANNULLA_MS };
    mostraFatto(`Trasferito: ${euro(g.importo)} da ${nomeConto(g.da)} a ${nomeConto(g.a)}`);
    quadro.mossa('trasferimento'); mostraQuadro();
  } catch (e) {
    mostraErrore(e.tardi || !sospeso || e.risposta ? 'Trasferimento non confermato: ' + e.message : 'Trasferimento non confermato: la risposta non è arrivata. Riprova: non si raddoppia. Se cambi qualcosa vale solo il nuovo.');
  } finally { giroInCorso = false; disegna(); }
}
async function annullaTrasferimento(g) {
  $('fatto').hidden = true;
  try { prendiConti(await riservata({ giri: [], annullaGiri: [g] })); quadro.mossa('trasferimento', true); } catch (e) { mostraErrore('Trasferimento non annullato: ' + e.message); }
}
// Quelli rimasti in coda dalla versione di prima, che li teneva sul telefono: partono la prima volta che si apre la porta.
async function codaVecchia() {
  const giri = carica('giri', []), annullaGiri = carica('annullaGiri', []);
  if (!giri.length && !annullaGiri.length) return;
  try {
    const r = await riservata({ giri, annullaGiri });
    for (const nome of ['giri', 'annullaGiri']) localStorage.removeItem('contanti.' + nome);
    prendiConti(r);
    if (r.giriScartati.length) mostraErrore('Un trasferimento vecchio non è stato accettato: ' + r.giriScartati.map((x) => euro(giri.find((g) => g.id === x.id)?.importo ?? 0)).join(', '));
  } catch (e) { if (!e.tardi) mostraErrore('Trasferimenti in attesa non partiti: ' + e.message); }
}

const CONTANTI = '💵 Contanti';
const QUADRI = { [CONTANTI]: '@covoni', '💳 Carta prepagata': '@papaveri', '🏦 Conto corrente': '@ponte', '🐷 Conto deposito': '@ninfee', '📒 Libretto di risparmio': '@pioppi', '👛 Portafoglio digitale': '@regata', '📜 Buono fruttifero': '@parasole' };
// i contanti contano anche ciò che è ancora da inviare
const saldoDi = (c) => (c.tipo === CONTANTI ? saldoMostrato(c.saldo, carica('coda', []), carica('daAnnullare', [])) : c.saldo);
function disegnaConti() {
  if (!aperta) return;
  $('conti-quadri').replaceChildren(...conti.map((c) => {
    const b = crea(`<button type="button"><b>${esc(c.nome)}</b><strong>${euro(saldoDi(c))}</strong><small>${esc(c.tipo.slice(c.tipo.indexOf(' ') + 1))}</small><small>${c.al ? 'saldo del ' + giornoMese(c.al) : 'saldo senza data'}</small></button>`);
    const ruolo = c.id === contoDa ? 'Da qui' : c.id === contoA ? 'A qui' : '';
    b.prepend(incornicia(QUADRI[c.tipo] || '@ninfee')); if (ruolo) b.append(crea(`<em>${ruolo}</em>`));
    b.setAttribute('aria-pressed', !!ruolo);
    const casella = document.createElement('div'), matita = crea(`<button type="button" class="ritocca" aria-label="Correggi ${esc(c.nome)}"><i></i>Correggi</button>`);
    matita.onclick = () => apriConto(c); casella.append(b, matita);
    b.onclick = () => { if (c.id === contoDa) contoDa = ''; else if (c.id === contoA) contoA = ''; else if (!contoDa) contoDa = c.id; else contoA = c.id; disegna(); };
    return casella;
  }));
  $('conti-totale').textContent = 'In tutto ' + euro(conti.reduce((s, c) => s + saldoDi(c), 0));
  $('conti-nota').textContent = !conti.length ? 'Leggo i conti…' : contoDa && contoA ? `Da ${nomeConto(contoDa)} a ${nomeConto(contoA)}. Scrivi l’importo qui sotto.` : contoDa ? 'Ora tocca il conto che riceve.' : 'Per trasferire, tocca il conto da cui partono i soldi.';
}

// Le finestre di modifica si chiudono solo a salvataggio riuscito. `campi` dà i soli campi cambiati, o lancia il motivo per cui non vanno.
function alSalvataggio(sigla, campi, manda) {
  $('modulo-' + sigla).onsubmit = async (e) => {
    if (e.submitter?.value !== 'ok') return;
    e.preventDefault();
    const tasto = e.submitter, errore = $(sigla + '-errore');
    errore.hidden = true;
    try {
      const nuovi = campi();
      tasto.disabled = true;
      if (Object.keys(nuovi).length) await manda(nuovi);
      $('modifica-' + sigla).close();
    } catch (err) {
      errore.textContent = err.message[0].toUpperCase() + err.message.slice(1); errore.hidden = false;
      if (err.tardi) mostraErrore('Modifica non confermata: ' + err.message);
    } finally { tasto.disabled = false; }
  };
}
const apriFinestra = (sigla) => { $(sigla + '-errore').hidden = true; $('modifica-' + sigla).showModal(); $('modifica-' + sigla).focus({ preventScroll: true }); };
const cambiati = (nuovi, prima) => Object.fromEntries(Object.entries(nuovi).filter(([k, v]) => v !== prima[k]));
const opzioni = (id, voci, v) => $(id).replaceChildren(...[...new Set([...voci, v])].map((x) => new Option(x || 'Nessuna', x)));
const conVirgola = (n) => String(n).replace('.', ',');

// Correggere un conto, come su Notion. Il saldo scritto a mano vale finché non arriva un estratto più recente.
let inModificaC = null;
const CAMPI_C = ['al', 'nome', 'tipo', 'istituto', 'note'];
function apriConto(c) {
  const contanti = c.tipo === CONTANTI;
  opzioni('c-tipo', Object.keys(QUADRI), c.tipo); opzioni('c-istituto', ['', ...conti.map((x) => x.istituto)], c.istituto);
  for (const k of CAMPI_C) $('c-' + k).value = c[k];
  $('c-saldo').value = conVirgola(saldoDi(c)); $('c-titolo').textContent = 'Correggi ' + c.nome;
  inModificaC = { ...c, testo: $('c-saldo').value };
  $('c-nome').disabled = $('c-tipo').disabled = $('c-al').disabled = contanti; // lo script lo cerca per nome
  $('c-nota').textContent = contanti ? 'La differenza diventa una correzione nei Covoni: non conta come spesa né come entrata.' : 'Vale finché non carichi un estratto più recente di quel giorno.';
  apriFinestra('c');
}
$('c-saldo').oninput = () => { if (inModificaC.tipo !== CONTANTI) $('c-al').value = giornoDiOggi(); };
alSalvataggio('c', () => {
  const testo = $('c-saldo').value.trim(), n = /^[-−]?0+([.,]0+)?$/.test(testo) ? 0 : parseImporto(testo.replace(/^[-−]/, ''));
  if (n === null) throw new Error('Saldo non valido.');
  if (!$('c-nome').value.trim()) throw new Error('Manca il nome.');
  const campi = cambiati(Object.fromEntries(CAMPI_C.map((k) => [k, $('c-' + k).value.trim()])), inModificaC);
  if (campi.al === '') throw new Error('Manca il giorno.');
  if (testo !== inModificaC.testo) campi.saldo = /^[-−]/.test(testo) ? -n : n;
  return campi;
}, async (campi) => {
  const c = inModificaC;
  if (c.tipo === CONTANTI && campi.saldo !== undefined) { // la differenza la calcola lo script: prima deve avere tutti i movimenti
    daInviareSubito();
    while (inCorso) await new Promise((ok) => setTimeout(ok, 200));
    await invia(true);
    if ([...carica('coda', []).filter((v) => !v.errore), ...carica('daAnnullare', [])].length) throw new Error('Prima devono partire i movimenti in attesa.');
  }
  prendiConti(await riservata({ modificaConto: { id: c.id, ...campi } }));
  if (c.tipo === CONTANTI) invia();
});

// ---- gli estratti: dove si scaricano, come si scelgono, dove finiscono
const FONTI = {
  poste: { nome: 'Poste', quadro: '@papaveri', url: 'https://postepay.poste.it/ppay/private/pages/landing.html', cosa: 'Apri i movimenti della Postepay e scaricali in Excel, non in PDF' },
  paypal: { nome: 'PayPal', quadro: '@regata', url: 'https://www.paypal.com/reports/accountStatements', cosa: 'In Estratti conto crea il Report sul saldo e scaricalo in CSV, non il Report attività' },
  aero: { nome: 'Aeroclub', quadro: '@parasole', url: '', cosa: 'Ti arriva per email: apri il messaggio e scarica il PDF «Estratto scheda»' },
};
const MASSIMO_BYTE = 10 * 1024 * 1024;
let caricati = {}, elaborati = {}, trovati = [], caricoInAttesa = false, caricoInCorso = false;
const quantoFa = (g) => (g === 0 ? 'da meno di un giorno' : g === 1 ? 'un giorno fa' : `${g} giorni fa`);
const quandoCaricato = (g) => (g === undefined ? '' : g === null ? 'mai caricato' : 'caricato ' + quantoFa(g));
const quandoElaborato = (g) => (g === undefined ? '' : g === null ? 'non ancora elaborato' : 'elaborato ' + quantoFa(g)); // uno script vecchio non lo dice: niente scritta
function disegnaFonti() {
  $('fonti').replaceChildren(...Object.entries(FONTI).map(([k, f]) => {
    const a = crea(`<article><div><b>${f.nome}</b><small>${f.cosa}</small><small>${[quandoCaricato(caricati[k]), quandoElaborato(elaborati[k])].filter(Boolean).join(', ')}</small>${f.url ? `<a class="lega" href="${f.url}" target="_blank" rel="noopener">Apri ${f.nome}</a>` : ''}</div></article>`);
    a.prepend(incornicia(f.quadro)); return a;
  }));
}
async function caricaFonti() {
  try { const r = await chiediScript({ estratti: true }); caricati = r.estratti; elaborati = r.elaborati || {}; disegnaFonti(); } catch { /* le date sono un di più: i link si vedono lo stesso */ }
}
// Si guarda dentro il file, non il nome: quello di PayPal cambia ogni volta, e anche contanti.csv è un CSV.
async function riconosci(file) {
  const testa = await file.slice(0, 4000).text();
  if (testa.startsWith('PK') && /\.xlsx$/i.test(file.name)) return 'poste';
  if (testa.startsWith('%PDF')) return /scheda|partitario/i.test(file.name) ? 'aero' : ''; // dentro è compresso: qui si guarda il nome, il contenuto lo controlla il programma del mattino
  const colonne = testa.split('\n')[0]; // il Report attività non ha «Descrizione»
  return colonne.includes('Codice transazione') && colonne.includes('Descrizione') && /\.csv$/i.test(file.name) ? 'paypal' : '';
}
async function scelti_(files) {
  $('aiuto-cerca').close(); caricoInAttesa = false;
  trovati = await Promise.all([...files].map(async (file) => ({ file, tipo: file.size > MASSIMO_BYTE ? '' : await riconosci(file).catch(() => '') })));
  const buoni = trovati.filter((t) => t.tipo), prende = (g) => (g == null ? 'Il primo che carichi' : 'Prende il posto dell’estratto caricato ' + quantoFa(g));
  $('trovati').innerHTML = `<ul>${trovati.map((t) => `<li><span>${esc(t.file.name)}<small>${t.tipo ? prende(caricati[t.tipo]) : 'Non è un estratto che conosco: non lo carico'}</small></span><span class="${t.tipo ? 'si' : 'no'}">${t.tipo ? '✓ ' + FONTI[t.tipo].nome : 'Lasciato fuori'}</span></li>`).join('')}</ul>`;
  disegna();
  if (new Set(buoni.map((t) => t.tipo)).size < buoni.length) return $('trovati').append(crea('<p>Ci sono due file dello stesso conto. Cerca di nuovo e scegline uno solo.</p>'));
  if (!buoni.length) return;
  const b = crea(`<button type="button" class="oro">${buoni.length > 1 ? `SOSTITUISCI I ${buoni.length} FILE SU DRIVE` : 'SOSTITUISCI IL FILE SU DRIVE'}</button>`);
  b.onclick = sostituisci;
  $('trovati').append(b, crea('<p class="tenue">I vecchi vanno nel cestino di Drive: per 30 giorni li puoi riprendere.</p>'));
}
const inBase64 = (file) => new Promise((ok, no) => { const l = new FileReader(); l.onload = () => ok(l.result.split(',')[1]); l.onerror = () => no(new Error('il file non si legge: sceglilo di nuovo')); l.readAsDataURL(file); });
// Un file per richiesta. Se la porta è chiusa si aspetta la parola, poi si riparte da quelli che mancano.
async function sostituisci() {
  if (caricoInCorso) return;
  const b = $('trovati').querySelector('button'), restano = () => trovati.filter((t) => t.tipo && !t.esito);
  caricoInAttesa = !aperta;
  if (!aperta) { disegna(); return $('parola').focus(); }
  caricoInCorso = true; disegna(); b.disabled = true; b.textContent = 'CARICO…'; mostraErrore(''); mostraQuadro(); quadro.mossa('estratti');
  try {
    for (const t of restano()) {
      t.esito = (await riservata({ carico: { tipo: t.tipo, nome: t.file.name, base64: await inBase64(t.file) } }, 180000)).esito;
      caricati[t.tipo] = t.esito === 'gia' ? caricati[t.tipo] : 0;
    }
    const gia = trovati.filter((t) => t.esito === 'gia').map((t) => FONTI[t.tipo].nome), nuovi = trovati.some((t) => t.esito === 'caricato');
    $('trovati').innerHTML = `<p>${nuovi ? '<b>Fatto, sono su Drive.</b> I movimenti nuovi compaiono entro domattina.' : ''}${gia.length ? ` Su Drive c’era già lo stesso file: ${gia.join(', ')}.` : ''}</p>`;
    trovati = []; disegnaFonti();
  } catch (e) {
    b.disabled = false; b.textContent = 'RIPROVA';
    mostraErrore('Estratti non caricati: ' + restano().map((t) => FONTI[t.tipo].nome).join(', ') + '. ' + e.message);
  } finally { caricoInCorso = false; }
}
$('cerca').onclick = () => { $('aiuto-cerca').showModal(); $('aiuto-cerca').focus({ preventScroll: true }); };
$('apri-file').onclick = () => $('file').click();
$('file').onchange = () => { if ($('file').files.length) scelti_($('file').files); };
$('file').onclick = () => { $('file').value = ''; }; // si svuota prima di scegliere, non dopo: i file scelti servono fino al carico

// ---- i movimenti: tutto quello che c'è su Notion, da toccare per correggere
let movRighe = [], nomiMov = {}, movStato = '', inModificaN = null;
const LEGGO = 'Sto ancora leggendo…';
async function caricaMov() {
  if (movStato === LEGGO || (movRighe.length && !movStato)) return;
  movStato = LEGGO; disegnaMov();
  let cursore = '';
  try {
    do {
      const { movNotion: r } = await riservata({ movNotion: { cursore } });
      nomiMov = r.nomi || nomiMov; cursore = r.cursore; movStato = cursore ? LEGGO : '';
      movRighe = [...new Map([...movRighe, ...r.righe].map((m) => [m.id, m])).values()]; // una riga spostata fra due pagine non si raddoppia
      movRighe.sort((a, b) => b.data.localeCompare(a.data)); disegnaMov();
    } while (cursore);
  } catch (e) { if (!e.tardi) { movStato = 'Non riesco a leggere Notion: ' + e.message; disegnaMov(); } }
}
// Che cos'è, detto a parole: il verso prima di tutto.
const cheE = (m) => (m.tipo === 'entrata' ? (m.categoria.includes('Rimborsi') ? 'Rimborso' : 'Entrata') : m.tipo === 'giroconto' ? 'Giroconto' : m.natura || 'Sconosciuto');
// Da spuntare: un'uscita senza natura, o un'entrata di cui non si sa che cosa sia. La spunta scrive il campo che manca.
const daSpuntare = (m) => (m.tipo === 'uscita' ? !m.natura || m.natura === 'Sconosciuto' : m.tipo === 'entrata' && (!m.categoria || m.categoria === '❓ Altro'));
const SPUNTE = {
  uscita: [['Bisogno', { natura: 'Bisogno' }], ['Desiderio', { natura: 'Desiderio' }]],
  entrata: [['Entrate', { categoria: '💶 Entrate' }], ['Entrate regali', { categoria: '💝 Entrate regali' }], ['Rimborsi', { categoria: '🤝 Rimborsi' }]],
};
let soloDaSpuntare = false;
const VERSI_MOV = { entrata: ['entra', 'Entrata', '+'], uscita: ['esce', 'Uscita', '−'], giroconto: ['gira', 'Da un conto all’altro', ''], '': ['gira', 'Senza tipo', ''] };
function rigaMov(m) {
  const che = cheE(m), [classe, verso, segno] = VERSI_MOV[m.tipo], manca = daSpuntare(m);
  const detto = manca && m.tipo === 'entrata' ? 'Entrata sconosciuta' : verso + (['Entrata', 'Giroconto'].includes(che) || !m.tipo ? '' : ', ' + che.toLowerCase());
  const unisci = (l) => l.filter(Boolean).join(' · ');
  const resto = unisci([m.esercente, m.abbonamento && nomiMov[m.abbonamento] && 'Abbonamento ' + nomiMov[m.abbonamento], m.ricorrente && 'Ogni mese', m.note]);
  const el = crea(`<div class="mov ${classe}${manca ? ' da-spuntare' : ''}" style="--onda: var(--onda-${che.toLowerCase()})"><button type="button" class="riga"><span>${data(m.data).getDate()}</span><span class="nome">${esc(m.descrizione)}</span><b>${segno}${euro(m.importo)}</b><span class="info"><em>${detto}</em><small>${esc(unisci([m.categoria, m.conto]))}</small>${resto ? `<small class="sotto">${esc(resto)}</small>` : ''}</span></button></div>`);
  el.firstElementChild.onclick = () => apriModificaN(m);
  if (manca) {
    const gruppo = crea(`<div class="spunte" role="group" aria-label="Segna ${esc(m.descrizione)}"><span aria-hidden="true">?</span></div>`);
    for (const [nome, campi] of SPUNTE[m.tipo]) {
      const b = crea(`<button type="button">${nome}</button>`);
      b.onclick = async () => {
        for (const x of gruppo.querySelectorAll('button')) x.disabled = true;
        try { await salvaMov(m, campi); } catch (e) { mostraErrore('Spunta non salvata: ' + e.message); disegnaMov(); }
      };
      gruppo.append(b);
    }
    el.append(gruppo);
  }
  return el;
}
function disegnaMov() {
  const cerca = $('mov-cerca').value.trim().toLowerCase(), aperti = new Set([...document.querySelectorAll('#mov details[open]')].map((d) => d.dataset.k));
  const mancanti = movRighe.filter(daSpuntare).length;
  if (!mancanti) soloDaSpuntare = false;
  $('da-spuntare').hidden = !mancanti; $('da-spuntare').setAttribute('aria-pressed', soloDaSpuntare);
  $('da-spuntare').textContent = soloDaSpuntare ? `Solo da spuntare: ${mancanti}. Mostra tutti` : `${mancanti} da spuntare`;
  const viste = movRighe.filter((m) => (!soloDaSpuntare || daSpuntare(m)) && (!cerca || [m.descrizione, m.esercente, m.note, m.conto, m.categoria, m.natura, nomiMov[m.abbonamento], String(m.importo).replace('.', ',')].join(' ').toLowerCase().includes(cerca)));
  const gruppi = (l, chiave) => l.reduce((g, m) => g.set(chiave(m), [...(g.get(chiave(m)) || []), m]), new Map());
  const somma = (l, t) => l.filter((m) => m.tipo === t).reduce((s, m) => s + m.importo, 0), conti2 = (l) => { const n = l.filter(daSpuntare).length; return `<span>${soloDaSpuntare ? '' : `−${euro(somma(l, 'uscita'))} · +${euro(somma(l, 'entrata'))}`}${n ? `${soloDaSpuntare ? '' : ' · '}${n} da spuntare` : ''}</span>`; };
  const mese = (g, anno = true) => data(g).toLocaleDateString('it-IT', { month: 'long', ...(anno && { year: 'numeric' }) });
  const perMese = (l) => [...gruppi(l, (m) => m.data.slice(0, 7))].flatMap(([, x]) => [crea(`<div class="mese"><h4>${mese(x[0].data)}</h4>${conti2(x)}</div>`), ...x.map(rigaMov)]);
  // aperti il mese in corso e quello prima; più indietro una tendina per trimestre
  const oggi = new Date(), confine = isoLocale(new Date(oggi.getFullYear(), oggi.getMonth() - 1, 1, 12)).slice(0, 7);
  const tendine = [...gruppi(viste.filter((m) => m.data.slice(0, 7) < confine), (m) => m.data.slice(0, 4) + '-' + Math.ceil(m.data.slice(5, 7) / 3))].map(([k, l]) => {
    const da = l[l.length - 1].data, a = l[0].data, d = crea(`<details class="trimestre" data-k="${k}"><summary><h4>${da.slice(0, 7) === a.slice(0, 7) ? mese(a) : `${mese(da, false)} – ${mese(a)}`}</h4>${conti2(l)}</summary></details>`);
    d.ontoggle = () => { if (d.open && d.children.length === 1) d.append(...perMese(l)); }; // le righe si creano quando si apre
    d.open = !!cerca || soloDaSpuntare || aperti.has(k); if (d.open) d.append(...perMese(l)); return d;
  });
  $('mov').replaceChildren(...perMese(viste.filter((m) => m.data.slice(0, 7) >= confine)), ...tendine);
  if (movStato) { const p = crea('<p class="tenue"></p>'); p.textContent = movStato; $('mov').append(p); } else if (!viste.length) $('mov').append(crea(`<p class="tenue">${cerca ? 'Nessun movimento con questa ricerca.' : 'Nessun movimento.'}</p>`));
}
$('mov-cerca').oninput = disegnaMov;
$('da-spuntare').onclick = () => { soloDaSpuntare = !soloDaSpuntare; disegnaMov(); };

const CAMPI_N = ['descrizione', 'tipo', 'natura', 'categoria', 'esercente', 'abbonamento', 'note'];
async function apriModificaN(m) {
  const mia = apertura;
  if (!abbonati.length) await leggiAbb().catch(() => {}); // senza elenco resta quello che c'è già
  if (mia !== apertura) return;
  opzioni('n-categoria', CATEGORIE, m.categoria);
  $('n-abbonamento').replaceChildren(new Option('Nessuno', ''), ...abbonati.map((a) => new Option(a.nome, a.id)));
  if (m.abbonamento && !abbonati.some((a) => a.id === m.abbonamento)) $('n-abbonamento').append(new Option(nomiMov[m.abbonamento] || 'Un altro', m.abbonamento));
  $('n-tipo').querySelector('[value=""]')?.remove(); if (!m.tipo) $('n-tipo').prepend(new Option('Senza tipo', ''));
  for (const k of CAMPI_N) $('n-' + k).value = m[k];
  $('n-importo').value = conVirgola(m.importo); $('n-data').value = m.data.slice(0, 10); $('n-ricorrente').checked = m.ricorrente;
  $('n-importo').disabled = $('n-data').disabled = $('n-tipo').disabled = m.bloccato;
  inModificaN = m;
  $('n-intestazione').textContent = 'Modifica ' + m.descrizione;
  const dove = !m.bloccato ? 'Il saldo del conto non cambia.' : 'Importo, data e tipo: ' + (m.tipo === 'giroconto' ? 'si annulla da Trasferisci.' : 'si cambia nei Covoni.');
  $('n-fissi').textContent = `Conto: ${m.conto || 'nessuno'}${m.estratto && nomiMov[m.estratto] ? '. Estratto: ' + nomiMov[m.estratto] : ''}. ${dove}`;
  apriFinestra('n');
}
// Cambiando tipo o categoria la natura si rifà da sé; dopo la si può ancora scegliere a mano.
$('n-tipo').onchange = $('n-categoria').onchange = () => {
  const c = $('n-categoria').value, diSpesa = c && !['💶 Entrate', '💝 Entrate regali', '🤝 Rimborsi', TRASFERIMENTI].includes(c);
  const n = $('n-tipo').value !== 'uscita' ? '' : diSpesa ? naturaPredefinita(c) : 'sconosciuto';
  $('n-natura').value = n && n[0].toUpperCase() + n.slice(1);
};
alSalvataggio('n', () => {
  const m = inModificaN, testo = $('n-importo').value, importo = testo === conVirgola(m.importo) ? m.importo : parseImporto(testo), giorno = $('n-data').value;
  if (importo === null) throw new Error('Importo non valido.');
  if (!$('n-descrizione').value.trim()) throw new Error('Manca la descrizione.');
  if (!giorno) throw new Error('Manca la data.');
  return cambiati({ ...Object.fromEntries(CAMPI_N.map((k) => [k, $('n-' + k).value.trim()])), importo, ricorrente: $('n-ricorrente').checked, data: giorno === m.data.slice(0, 10) ? m.data : giorno }, m);
}, (campi) => salvaMov(inModificaN, campi));
async function salvaMov(m, campi, annullando) {
  const prima = Object.fromEntries(Object.keys(campi).map((k) => [k, m[k]])), barra = $('mov-azione');
  await riservata({ modificaMov: { id: m.id, ...campi } });
  Object.assign(m, campi); movRighe.sort((a, b) => b.data.localeCompare(a.data)); disegnaMov(); barra.hidden = !!annullando;
  barra.firstElementChild.textContent = 'Modificato: ' + m.descrizione;
  barra.lastElementChild.onclick = () => { barra.hidden = true; salvaMov(m, prima, true).catch((e) => mostraErrore('Movimento non rimesso com’era: ' + e.message)); };
}

// ---- gli abbonamenti: prima quelli che si rinnovano presto, in fondo quelli sotto la neve
let abbonati = [], inModificaA = null;
const AL_MESE = { Mensile: 1, Annuale: 1 / 12, Trimestrale: 1 / 3, Semestrale: 1 / 6, Settimanale: 52 / 12 };
const OGNI = { Mensile: 'al mese', Annuale: 'all’anno', Trimestrale: 'ogni 3 mesi', Semestrale: 'ogni 6 mesi', Settimanale: 'a settimana' };
const alMese = (l) => l.reduce((s, a) => s + a.costo * (AL_MESE[a.frequenza] ?? 1), 0);
const fra = (a) => (a.prossimo ? Math.round((data(a.prossimo) - data(giornoDiOggi())) / 864e5) : 1e6); // senza giorno va in fondo
async function leggiAbb() { abbonati = (await (aperta ? riservata : chiediScript)({ abbonamenti: true })).abbonamenti; } // il conto da cui si paga arriva solo a porta aperta
async function caricaAbb() {
  try { await leggiAbb(); disegnaAbb(); } catch (e) { if (!abbonati.length) $('abb').textContent = 'Non riesco a leggere Notion: ' + e.message; }
}
function disegnaAbb() {
  const vivi = abbonati.filter((a) => !a.congelato).sort((a, b) => fra(a) - fra(b)), gelati = abbonati.filter((a) => a.congelato), presto = vivi.filter((a) => fra(a) < 7);
  const riga2 = [`${euro(alMese(vivi) * 12)} all’anno`, `${vivi.length} attivi${gelati.length ? `, ${gelati.length} in pausa` : ''}`, presto.length && `${euro(presto.reduce((s, a) => s + a.costo, 0))} entro 7 giorni`];
  $('abb-conto').innerHTML = `<b>${euro(alMese(vivi))} al mese</b>${riga2.filter(Boolean).map((x) => `<small>${x}</small>`).join('')}`;
  const quando = (a) => { const n = fra(a); return a.congelato ? 'In pausa' : !a.prossimo ? 'Manca il giorno' : n <= 0 ? 'Oggi' : n === 1 ? 'Domani' : n < 32 ? `Fra ${n} giorni` : 'Il ' + giornoMese(a.prossimo); };
  const riga = (a) => {
    const el = crea(`<article class="abb${a.congelato ? ' gelato' : ''}"><div class="chi"><b>${esc(a.nome)}</b><small>${quando(a)}${a.conto && conti.length ? ' · ' + esc(nomeConto(a.conto)) : ''}</small></div><span class="q">${euro(a.costo)}<small>${OGNI[a.frequenza] ?? ''}</small></span><button type="button" class="gelo" aria-label="${a.congelato ? 'Sciogli' : 'Congela'} ${esc(a.nome)}"><i></i>${a.congelato ? 'Sciogli' : 'Congela'}</button><div class="fai">${a.gestisci ? `<a class="lega" href="${esc(a.gestisci)}" target="_blank" rel="noopener">Disdici sul sito</a>` : '<span class="tenue">Manca il link per disdire</span>'}<button type="button" class="lega">Modifica</button></div></article>`);
    el.prepend(copia(a.categoria || '📦 Altro'));
    el.querySelector('.gelo').onclick = () => congela(a, el);
    el.querySelector('.fai button').onclick = () => apriAbb(a);
    return el;
  };
  const gruppi = [['Questa settimana', presto], ['Entro un mese', vivi.filter((a) => fra(a) >= 7 && fra(a) < 32)], ['Più avanti', vivi.filter((a) => fra(a) >= 32)], ['Sotto la neve', gelati]];
  $('abb').replaceChildren(...gruppi.filter(([, l]) => l.length).flatMap(([t, l]) => [crea(`<h3 class="quando">${t}</h3>`), ...l.map(riga)]));
}
async function congela(a, el) {
  const congelato = !a.congelato, tasto = el.querySelector('.gelo');
  if (tasto.disabled) return;
  tasto.disabled = true;
  try {
    await chiediScript({ modificaAbb: { id: a.id, congelato } }); a.congelato = congelato; quadro.mossa('abbonamenti', !congelato);
    el.classList.add('gelato'); if (!calma.matches) await pennella(el, congelato, { pseudoElement: '::before' }).finished; // la neve si stende, o si ritira
    disegnaAbb();
  } catch (e) { tasto.disabled = false; mostraErrore('Non salvato: ' + e.message); }
}
const CATEGORIE_ABB = ['🎬 Streaming', '🎵 Musica', '🎮 Giochi', '☁️ Cloud e software', '📱 Telefono e internet', '🏋️ Sport', '🛩️ Volo', '📰 Notizie e riviste', '📦 Altro'];
const CAMPI_A = ['nome', 'frequenza', 'prossimo', 'categoria', 'gestisci', 'conto'];
function apriAbb(a) {
  // l'id del nuovo nasce qui: se la risposta si perde e si salva di nuovo, non se ne creano due
  const v = inModificaA = a || { nuovo: crypto.randomUUID(), nome: '', costo: '', frequenza: 'Mensile', prossimo: giornoDiOggi(), conto: '', categoria: CATEGORIE_ABB[0], gestisci: '' };
  opzioni('a-categoria', CATEGORIE_ABB, v.categoria);
  $('a-conto').replaceChildren(new Option('Nessuno', ''), ...conti.map((c) => new Option(c.nome, c.id)));
  $('a-conto').parentElement.hidden = !conti.length || v.conto === undefined; // solo a porta aperta, e solo se si sa qual è adesso
  for (const k of CAMPI_A) $('a-' + k).value = v[k] ?? '';
  $('a-conto').disabled = $('a-frequenza').disabled = !!v.automatico; // cambiarli fermerebbe il programma del mattino
  $('a-costo').value = conVirgola(v.costo); $('a-titolo').textContent = a ? 'Modifica ' + a.nome : 'Nuovo abbonamento';
  const via = $('a-elimina'); via.hidden = !a; via.disabled = false; delete via.dataset.sicuro; via.textContent = 'Elimina l’abbonamento';
  apriFinestra('a');
}
$('abb-nuovo').onclick = () => apriAbb(null);
$('a-elimina').onclick = async (e) => {
  const a = inModificaA, tasto = e.currentTarget, errore = $('a-errore');
  if (!tasto.dataset.sicuro) { // primo tocco: dice cosa succede, il secondo elimina
    tasto.dataset.sicuro = '1'; tasto.textContent = `Tocca ancora per eliminare «${a.nome}»`;
    errore.textContent = a.automatico ? 'Il programma del mattino smette di segnarlo.' : 'Se non l’hai disdetto sul suo sito, continui a pagarlo.'; errore.hidden = false;
    tasto.disabled = true; setTimeout(() => { tasto.disabled = false; }, 600); // un doppio tocco non basta
    return;
  }
  errore.hidden = true; tasto.disabled = true;
  try {
    await chiediScript({ eliminaAbb: a.id });
    abbonati = abbonati.filter((x) => x.id !== a.id); $('modifica-a').close(); disegnaAbb();
  } catch (err) { errore.textContent = 'Non eliminato: ' + err.message; errore.hidden = false; }
  finally { tasto.disabled = false; }
};
alSalvataggio('a', () => {
  const a = inModificaA, testo = $('a-costo').value, costo = testo === conVirgola(a.costo) && !a.nuovo ? a.costo : parseImporto(testo);
  const campi = Object.fromEntries(CAMPI_A.filter((k) => k !== 'conto' || !$('a-conto').parentElement.hidden).map((k) => [k, $('a-' + k).value.trim()]));
  if (!campi.nome) throw new Error('Manca il nome.');
  if (costo === null) throw new Error('Costo non valido.');
  if (!campi.prossimo && (a.nuovo || a.prossimo)) throw new Error('Manca il giorno del prossimo addebito.');
  if (campi.gestisci && !/^https:\/\/\S+\.\S+/.test(campi.gestisci)) throw new Error('Il link deve cominciare con https://');
  if (!a.nuovo) return cambiati({ ...campi, costo }, a);
  if (!campi.conto) delete campi.conto;
  return { ...campi, costo };
}, async (campi) => {
  const a = inModificaA, corpo = a.nuovo ? { nuovoAbb: { id: a.nuovo, ...campi } } : { modificaAbb: { id: a.id, ...campi } };
  await (campi.conto === undefined ? chiediScript : riservata)(corpo);
  await caricaAbb();
});

disegnaFonti();
