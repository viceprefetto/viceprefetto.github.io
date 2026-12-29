(function () {
  'use strict';
  let elenco = [];
  function riempiBotteghe(scelta) {
    const n = [...new Set(ricette().map(r => r.b))].sort((a, b) => a.localeCompare(b, 'it'));
    $('bottega').replaceChildren(...n.map(b => el('option', { value: b }, b)));
    $('bottega').value = n.includes(scelta) ? scelta : 'Fucina';
    $('l-b').replaceChildren(...n.map(b => el('option', { value: b })));
  }
  function riempiOggetti(k) {
    elenco = ricette().filter(r => r.b === $('bottega').value);
    const doppi = {}; elenco.forEach(r => { doppi[r.k] = (doppi[r.k] || 0) + 1; });
    $('oggetto').replaceChildren(...ORDINE.filter(l => elenco.some(r => r.l === l)).map(l => el('optgroup', { label: l },
      ...elenco.map((r, i) => [r, i]).filter(x => x[0].l === l).sort((a, b) => nome(a[0].k).localeCompare(nome(b[0].k), 'it'))
        .map(([r, i]) => el('option', { value: String(i) }, nome(r.k) + (doppi[r.k] > 1 ? ' (con ' + r.m.map(m => m[1] + ' × ' + nome(m[0]).toLowerCase()).join(', ') + ')' : ''))))));
    const i = k == null ? -1 : elenco.findIndex(r => r.k === k);
    if (i >= 0) $('oggetto').value = String(i);
    scheda();
  }
  function vai(b, k) { $('bottega').value = b; riempiOggetti(k); $('scheda').scrollIntoView({ block: 'start' }); }
  const collega = (b, k, testo) => el('button', { type: 'button', className: 'link', onclick: () => vai(b, k) }, testo);
  const ore = t => t == null ? 'non indicate' : Math.floor(t / 60) + ' h' + (t % 60 ? ' ' + t % 60 + ' min' : '');

  function scheda() {
    const r = elenco[+$('oggetto').value], box = $('scheda'); if (!r) { box.replaceChildren(); return; }
    const tutte = ricette(), chi = k => tutte.find(x => x.k === k), dato = (t, v) => el('div', {}, el('span', {}, t), el('b', {}, String(v)));
    const costi = r.m.map(([k, q]) => costo(k, q)), manca = costi.some(c => c == null), tot = costi.reduce((a, c) => a + (c || 0), 0), vend = prezzo(r.k);
    const fonte = { g: 'Materiali letti nel gioco, energia e ore dalla wiki ufficiale', w: 'Dalla wiki ufficiale, non ancora controllata nel gioco', m: 'Scritta da te', l: 'Materiali letti nel gioco con il segnalibro' + (r.e != null || r.t != null ? ', energia e ore no: il gioco non le mostra' : '') }[r.f];
    const corpo = el('tbody', {}, ...r.m.map(([k, q], i) => el('tr', {},
      el('td', {}, chi(k) ? collega(chi(k).b, k, nome(k)) : nome(k)), el('td', { className: 'n' }, q == null ? '?' : String(q)),
      el('td', { className: 'n largo' }, costi[i] == null ? '?' : soldi(costi[i] / q)), el('td', { className: 'n' }, soldi(costi[i])))));
    const serve = tutte.filter(x => x.m.some(m => m[0] === r.k)).filter((x, i, a) => a.findIndex(y => y.k === x.k && y.b === x.b) === i);
    const riga = (t, v, c) => el('tr', { className: c || '' }, el('td', { colSpan: 2 }, t), el('td', { className: 'largo' }), el('td', { className: 'n' }, v));
    const val = vend ? vend.o * r.q : null;
    box.replaceChildren(...[
      el('h2', {}, nome(r.k)),
      el('p', {}, el('span', { className: 'fonte' }, r.b), r.f === 'm' ? null : el('span', { className: 'fonte' }, r.l), el('span', { className: 'fonte' }, fonte)),
      el('div', { className: 'dati' }, dato('Pezzi prodotti', r.q), dato('Energia', r.e == null ? 'non indicata' : r.e), dato('Durata', ore(r.t)), r.xp ? dato('Esperienza', r.xp) : null),
      r.u ? el('p', {}, el('b', {}, 'A che cosa serve: '), r.u) : null,
      r.nota ? el('p', {}, el('b', {}, 'Nota: '), r.nota) : null,
      r.s === 1 ? el('p', { className: 'meta' }, 'Nome tradotto da noi: nel mercato di Orbetello questo oggetto non compariva.') : null,
      r.s === 2 ? el('p', { className: 'meta' }, 'Nome del gioco abbinato per deduzione: potrebbe non essere quello giusto.') : null,
      el('h3', {}, 'Materiali'),
      el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Materiale'), el('th', { className: 'n' }, 'Quantità'), el('th', { className: 'n largo' }, 'Prezzo'), el('th', { className: 'n' }, 'Totale'))), corpo,
        el('tfoot', {}, riga(manca ? 'Costo dei materiali con un prezzo' : 'Costo dei materiali', soldi(tot)),
          !manca && r.q > 1 ? riga('Costo per pezzo', soldi(tot / r.q)) : null,
          riga('Valore al mercato' + (r.q > 1 ? ' (' + r.q + ' pezzi)' : ''), soldi(val)),
          !manca && val != null ? riga('Differenza', (val >= tot ? '+' : '−') + soldi(Math.abs(val - tot))) : null)),
      el('p', { className: 'meta' }, 'Prezzi di ' + cittaAttiva() + ', ' + data(mercato().quando) + '. Tasse escluse. Un «?» vuol dire che manca il prezzo: puoi scriverlo nella pagina ', el('a', { href: 'mercato.html' }, 'Mercato e prezzi'), '.'),
      serve.length ? el('h3', {}, 'Serve per fare') : null,
      serve.length ? el('p', {}, ...serve.flatMap((x, i) => [i ? ', ' : '', collega(x.b, x.k, nome(x.k))])) : null,
      el('p', { className: 'riga' }, el('button', { type: 'button', className: 'btn', onclick: () => correggi(r) }, 'Correggi'),
        r.f === 'm' || r.f === 'l' ? el('button', { type: 'button', className: 'btn', onclick: () => { S.ricette = S.ricette.filter(x => x !== r); salva(); riempiBotteghe(r.b); riempiOggetti(r.k); } }, r.f === 'l' ? 'Togli questa lettura' : 'Togli la mia versione') : null)
    ].filter(Boolean));
  }
  let inCorrezione = null;
  function correggi(r) {
    inCorrezione = r;
    $('modulo').open = true; $('m-stato').textContent = '';
    $('m-b').value = r.b; $('m-n').value = nome(r.k); $('m-q').value = r.q; $('m-e').value = r.e ?? ''; $('m-t').value = r.t == null ? '' : String(+(r.t / 60).toFixed(2)).replace('.', ','); $('m-u').value = r.u || '';
    $('m-m').value = r.m.map(m => (m[1] ?? 1) + ' ' + nome(m[0])).join('\n'); $('m-b').focus();
  }
  $('m-salva').onclick = () => {
    const b = $('m-b').value.trim(), n = $('m-n').value.trim(), righe = $('m-m').value.split('\n').map(x => x.trim()).filter(Boolean);
    const m = righe.map(x => x.match(/^(\d+)\s*[x×]?\s+(.+)$/i)), storto = righe.find((x, i) => !m[i]);
    if (!b || !n || !righe.length) { $('m-stato').textContent = 'Scrivi bottega, oggetto e almeno un materiale.'; return; }
    if (storto) { $('m-stato').textContent = 'Non capisco la riga «' + storto + '»: scrivi prima la quantità, poi il nome.'; return; }
    const vuoto = id => $(id).value.trim() === '' ? null : num($(id).value), h = vuoto('m-t'), k = trova(n);
    const bott = [...$('bottega').options].map(o => o.value).find(x => senza(x) === senza(b)) || b;
    const c = inCorrezione && inCorrezione.b === bott && inCorrezione.k === k ? inCorrezione : null; inCorrezione = null;
    S.ricette = S.ricette.filter(r => r !== c);
    S.ricette.push({ b: bott, l: 'Aggiunte da te', k, q: num($('m-q').value) || 1, m: m.map(x => [trova(x[2]), +x[1]]), t: h == null ? null : Math.round(h * 60), e: vuoto('m-e'), f: 'm', u: $('m-u').value.trim(), x: c ? (RICETTE.includes(c) ? firma(c) : c.x) : undefined });
    const ok = salva(); riempiBotteghe(bott); riempiOggetti(k); $('oggetto').value = String(elenco.length - 1); scheda();
    $('m-stato').textContent = ok ? 'Ricetta salvata.' : 'Il browser non permette di salvare: la ricetta sparirà quando chiudi la pagina.';
  };

  // ── Dati dal gioco ──
  function carica(testo) {
    const r = leggi(testo); $('stato').textContent = r.esito;
    const ora = elenco[+$('oggetto').value], stessa = !r.bottega || r.bottega === $('bottega').value;
    riempiBotteghe(r.bottega || $('bottega').value); riempiOggetti(stessa && ora ? ora.k : r.k);
    return r.bene;
  }
  $('leggi').onclick = () => { if (carica($('incolla').value)) $('incolla').value = ''; };

  // ── Segnalibro e passaggio dei dati dal gioco ──
  $('segn').href = 'javascript:' + encodeURIComponent(CODICE_BOTTEGHE.replace(/^javascript:/, ''));
  $('segn').onclick = e => { e.preventDefault(); $('stato').textContent = 'Trascinalo sulla barra dei preferiti: si usa da lì, dentro il gioco.'; };
  $('copia').onclick = async () => {
    const c = $('codice'); c.value = CODICE_BOTTEGHE; c.hidden = false; c.select();
    try { await navigator.clipboard.writeText(c.value); $('stato').textContent = 'Codice copiato.'; } catch (e) { $('stato').textContent = 'Il codice è selezionato: copialo.'; }
  };
  if (window.opener) {
    const GIOCO = /^https:\/\/([a-z0-9-]+\.)*(renaissancekingdoms|lesroyaumes)\.com$/;
    const ricevi = e => {
      if (e.source !== window.opener || !GIOCO.test(e.origin) || typeof e.data !== 'string' || e.data.length > 1e6 || !e.data.startsWith('RK-SEGNALIBRO|BOTTEGHE|')) return;
      window.removeEventListener('message', ricevi); carica(e.data);
    };
    window.addEventListener('message', ricevi);
    window.opener.postMessage('RK-PRONTO', '*');   // non contiene dati
  }

  // ── File ──
  $('esporta').onclick = () => {
    const u = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })), a = el('a', { href: u, download: 'botteghe.json' });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  };
  $('importa').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const n = pulisci(JSON.parse(await f.text())), nc = Object.keys(n.citta).length;
      if (!nc && !n.ricette.length) throw 0;
      const mie = new Set(n.ricette.flatMap(r => [r.x || firma(r), firma(r)]));
      Object.assign(S.citta, n.citta); Object.assign(S.nomi, n.nomi); if (n.attiva) S.attiva = n.attiva;
      S.ricette = S.ricette.filter(r => !mie.has(r.x) && !mie.has(firma(r))).concat(n.ricette);
      salva(); riempiBotteghe($('bottega').value); riempiOggetti();
      $('stato-file').textContent = 'Caricati: mercati ' + nc + ', ricette ' + n.ricette.length + '.';
    } catch (x) { $('stato-file').textContent = 'Questo file non contiene dati di questa pagina.'; }
  };

  // Se la pagina del mercato è aperta in un'altra scheda, si riprendono i dati salvati lì.
  window.addEventListener('storage', e => { if (e.key !== CHIAVE) return; rileggi(); const r = elenco[+$('oggetto').value]; riempiBotteghe($('bottega').value); riempiOggetti(r && r.k); });
  $('bottega').onchange = () => riempiOggetti(); $('oggetto').onchange = scheda;
  $('l-m').replaceChildren(...[...usate()].map(nome).sort((a, b) => a.localeCompare(b, 'it')).map(n => el('option', { value: n })));
  // Dal mercato si arriva qui con #bottega|oggetto, oppure con #carica.
  let da = []; try { da = decodeURIComponent(location.hash.slice(1)).split('|'); } catch (e) {}
  if (da[0] === 'carica') $('carica').open = true;
  riempiBotteghe(da[1] ? da[0] : 'Fucina'); riempiOggetti(da[1] ? (/^\d+$/.test(da[1]) ? +da[1] : da[1]) : 80);
})();
