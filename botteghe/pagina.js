(function () {
  'use strict';
  const $ = id => document.getElementById(id), CHIAVE = 'botteghe.v1';
  const CAT = { 0: 'Cibo', 1: 'Risorse', 2: 'Utensili', 3: 'Altro (vestiti, armi, accessori)', 4: 'Prodotti di lusso', 6: 'Arredi' };   // come i filtri del gioco
  const PARTENZA = { nome: 'Orbetello', quando: '2026-12-29T10:00:00Z', p: Object.fromEntries(MERCI.map(m => [m[0], { o: m[3] }])) };
  const base = Object.fromEntries(MERCI.map(m => [m[0], { nome: m[1], cat: m[2] }]));
  const senza = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim();
  const num = v => { const n = parseFloat(String(v).trim().replace(',', '.')); return isFinite(n) && n >= 0 ? n : null; };
  const soldi = n => n == null ? '?' : n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const el = (t, a, ...f) => { const e = document.createElement(t); for (const k in a || {}) if (k in e) e[k] = a[k]; else e.setAttribute(k, a[k]); e.append(...f.filter(x => x != null)); return e; };

  // ── Dati salvati ──
  let S = pulisci(null);
  try { S = pulisci(JSON.parse(localStorage.getItem(CHIAVE) || 'null')); } catch (e) {}
  // Tutto quello che arriva da fuori (file, vecchi salvataggi) passa di qui.
  function pulisci(d) {
    const r = { citta: {}, attiva: '', nomi: {}, ricette: [] }, chiave = k => /^\d{1,6}$/.test(k) ? +k : String(k).slice(0, 120);
    if (!d || typeof d !== 'object') return r;
    for (const [n, c] of Object.entries(d.citta || {})) {
      const p = {};
      for (const [k, v] of Object.entries(c && c.p || {})) if (v && num(v.o) != null) {
        p[chiave(k)] = { o: num(v.o), i: v.i == null ? null : num(v.i), v: v.v == null ? null : num(v.v), mano: !!v.mano, f: Array.isArray(v.f) ? v.f.filter(x => Array.isArray(x) && num(x[0]) != null && num(x[1])).map(x => [num(x[0]), num(x[1])]).slice(0, 200) : undefined };
      }
      r.citta[String(n).slice(0, 60)] = { quando: isNaN(new Date(c && c.quando)) ? '' : String(c.quando), p };
    }
    for (const [k, v] of Object.entries(d.nomi || {})) if (/^\d{1,6}$/.test(k)) r.nomi[k] = String(v).slice(0, 120);
    for (const x of Array.isArray(d.ricette) ? d.ricette : []) if (x && x.b && x.k && Array.isArray(x.m)) {
      r.ricette.push({ b: String(x.b).slice(0, 60), l: 'Aggiunte da te', k: chiave(x.k), q: num(x.q) || 1, m: x.m.filter(Array.isArray).map(m => [chiave(m[0]), num(m[1]) || 1]), t: x.t == null ? null : num(x.t), e: x.e == null ? null : num(x.e), f: 'm', u: String(x.u || '').slice(0, 300), x: x.x ? String(x.x).slice(0, 2000) : undefined });
    }
    if (r.citta[d.attiva]) r.attiva = d.attiva;
    return r;
  }
  function salva() { try { localStorage.setItem(CHIAVE, JSON.stringify(S)); return true; } catch (e) { return false; } }

  const nome = k => typeof k === 'string' ? k : (base[k] || {}).nome || S.nomi[k] || 'Oggetto ' + k;
  const perNome = {};
  MERCI.forEach(m => { const k = senza(m[1]); if (!(k in perNome)) perNome[k] = m[0]; });
  RICETTE.forEach(r => [r.k, ...r.m.map(m => m[0])].forEach(k => { if (typeof k === 'string') perNome[senza(k)] = k; }));
  Object.assign(perNome, { shaft: 70, axe: 73, sword: 105, shield: 106, shovel: 295, pickaxe: 298, 'pan di zenzero': 50, 'pezzi di vetro': 1215 });
  const trova = n => perNome[senza(n)] ?? Object.keys(S.nomi).map(Number).find(k => senza(S.nomi[k]) === senza(n)) ?? String(n).trim();

  // Lo stesso oggetto può avere due ricette: una correzione ne sostituisce una sola.
  const firma = r => JSON.stringify([r.b, r.k, r.m]);
  function ricette() {
    const corrette = new Set(S.ricette.map(r => r.x));
    return RICETTE.filter(r => !corrette.has(firma(r))).concat(S.ricette);
  }
  const usate = () => new Set(ricette().flatMap(r => [r.k, ...r.m.map(m => m[0])]));

  // ── Prezzi ──
  const mercato = () => S.citta[S.attiva] || PARTENZA;
  const cittaAttiva = () => S.citta[S.attiva] ? S.attiva : PARTENZA.nome;
  const prezzo = k => mercato().p[k];
  // Compra dalle offerte più basse; se non bastano, il resto al prezzo del giorno.
  function costo(k, q) {
    const p = prezzo(k); if (!p || q == null) return null;
    let resto = q, tot = 0;
    if (!p.mano) for (const [pr, n] of p.f || []) { const x = Math.min(resto, n); tot += x * pr; resto -= x; if (!resto) return tot; }
    return tot + resto * p.o;
  }

  // ── Botteghe ──
  const ORDINE = ['Aggiunte da te', 'Base', 'Apprendista', 'Compagno', 'Esperto', 'Maestro', "Serve un'abilità", 'Serve la guida', 'Solo durante eventi'];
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
  function vai(b, k) { mostra('botteghe'); $('bottega').value = b; riempiOggetti(k); $('scheda').scrollIntoView({ block: 'start' }); }
  const collega = (b, k, testo) => el('button', { type: 'button', className: 'link', onclick: () => vai(b, k) }, testo);
  const ore = t => t == null ? 'non indicate' : Math.floor(t / 60) + ' h' + (t % 60 ? ' ' + t % 60 + ' min' : '');

  function scheda() {
    const r = elenco[+$('oggetto').value], box = $('scheda'); if (!r) { box.replaceChildren(); return; }
    const tutte = ricette(), chi = k => tutte.find(x => x.k === k), dato = (t, v) => el('div', {}, el('span', {}, t), el('b', {}, String(v)));
    const costi = r.m.map(([k, q]) => costo(k, q)), manca = costi.some(c => c == null), tot = costi.reduce((a, c) => a + (c || 0), 0), vend = prezzo(r.k);
    const fonte = { g: 'Materiali letti nel gioco, energia e ore dalla wiki ufficiale', w: 'Dalla wiki ufficiale, non ancora controllata nel gioco', m: 'Scritta da te' }[r.f];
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
      el('p', { className: 'meta' }, 'Prezzi di ' + cittaAttiva() + ', ' + data(mercato().quando) + '. Tasse escluse. Un «?» vuol dire che manca il prezzo: puoi scriverlo in «Mercato e prezzi».'),
      serve.length ? el('h3', {}, 'Serve per fare') : null,
      serve.length ? el('p', {}, ...serve.flatMap((x, i) => [i ? ', ' : '', collega(x.b, x.k, nome(x.k))])) : null,
      el('p', { className: 'riga' }, el('button', { type: 'button', className: 'btn', onclick: () => correggi(r) }, 'Correggi'),
        r.f === 'm' ? el('button', { type: 'button', className: 'btn', onclick: () => { S.ricette = S.ricette.filter(x => x !== r); salva(); riempiBotteghe(r.b); riempiOggetti(r.k); } }, 'Togli la mia versione') : null)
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
    S.ricette.push({ b: bott, l: 'Aggiunte da te', k, q: num($('m-q').value) || 1, m: m.map(x => [trova(x[2]), +x[1]]), t: h == null ? null : Math.round(h * 60), e: vuoto('m-e'), f: 'm', u: $('m-u').value.trim(), x: c ? (c.f === 'm' ? c.x : firma(c)) : undefined });
    const ok = salva(); riempiBotteghe(bott); riempiOggetti(k); $('oggetto').value = String(elenco.length - 1); scheda(); tabella();
    $('m-stato').textContent = ok ? 'Ricetta salvata.' : 'Il browser non permette di salvare: la ricetta sparirà quando chiudi la pagina.';
  };

  // ── Mercato ──
  const data = q => q && !isNaN(new Date(q)) ? new Date(q).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'data non indicata';
  function riempiCitta() {
    const n = Object.keys(S.citta).sort((a, b) => a.localeCompare(b, 'it'));
    if (!S.citta[PARTENZA.nome]) n.push(PARTENZA.nome);
    $('citta').replaceChildren(...n.map(c => el('option', { value: c }, c + (S.citta[c] ? '' : ' (prezzi di partenza)')))); $('citta').value = cittaAttiva();
  }
  function tabella() {
    const u = usate(), M = mercato(), cerca = senza($('cerca').value), cat = $('cat').value, tutte = $('tutte').value || cerca, R = ricette();
    const chiavi = new Set([...MERCI.map(m => m[0]), ...Object.keys(S.nomi).map(Number), ...u]);
    const righe = [...chiavi].filter(k => (tutte || u.has(k)) && (!cerca || senza(nome(k)).includes(cerca)) && (cat === '' || String((base[k] || {}).cat) === cat)).sort((a, b) => nome(a).localeCompare(nome(b), 'it'));
    $('quando').textContent = 'Prezzi di ' + cittaAttiva() + ', ' + data(M.quando) + '. ' + righe.length + ' merci.';
    $('nessuna').hidden = righe.length > 0;
    $('righe').replaceChildren(...righe.map(k => {
      const p = M.p[k], r = R.find(x => x.k === k), min = p && p.f && p.f[0];
      return el('tr', {}, el('td', {}, r ? collega(r.b, k, nome(k)) : nome(k)),
        el('td', { className: 'n' }, el('input', { inputMode: 'decimal', value: p ? String(p.o).replace('.', ',') : '', 'aria-label': 'Prezzo di ' + nome(k), onchange: e => scrivi(k, e.target) }), p && p.mano ? el('div', { className: 'meta' }, 'scritto da te') : null),
        el('td', { className: 'n largo' }, p && p.i != null ? soldi(p.i) : ''), el('td', { className: 'n largo' }, p && p.v != null ? String(p.v) : ''),
        el('td', { className: 'n' }, min ? soldi(min[0]) + ' (' + min[1] + ' pz)' : ''));
    }));
  }
  // La prima modifica ai prezzi di partenza ne crea una copia tua.
  function mia() {
    const c = cittaAttiva();
    if (!S.citta[c]) S.citta[c] = { quando: PARTENZA.quando, p: JSON.parse(JSON.stringify(PARTENZA.p)) };
    S.attiva = c; return S.citta[c];
  }
  function scrivi(k, campo) {
    const v = campo.value.trim(), n = num(v), M = mia();
    if (v === '') delete M.p[k]; else if (n == null) { campo.value = M.p[k] ? String(M.p[k].o).replace('.', ',') : ''; return; } else M.p[k] = { o: n, mano: true };
    if (!salva()) $('stato').textContent = 'Il browser non permette di salvare i prezzi.';
    riempiCitta(); scheda();
  }
  // Accetta il testo del segnalibro oppure la tabella copiata a mano (nome, ieri, oggi, variazione, venduti).
  function leggi(testo) {
    const righe = String(testo).replace(/\r/g, '').split('\n'), t = righe.findIndex(r => r.startsWith('RK-SEGNALIBRO|MERCATO|')), p = {}; let c = '', quando = new Date().toISOString(), lette = 0;
    if (t >= 0) {
      const s = righe[t].split('|'); c = s[2].trim().slice(0, 60); if (!isNaN(new Date(s[4]))) quando = s[4];
      for (const r of righe.slice(t + 1)) {
        const x = r.split('|'), k = +x[1];
        if (!/^\d{1,6}$/.test(x[1] || '')) continue;
        if (x[0] === 'M' && num(x[3]) != null) { p[k] = { o: num(x[3]), i: num(x[2]), v: num(x[4]) }; lette++; if (!base[k] && x[5]) S.nomi[k] = x[5].slice(0, 120); }
        if (x[0] === 'O' && p[k] && num(x[2]) != null && num(x[3])) (p[k].f = p[k].f || []).push([num(x[2]), num(x[3])]);
      }
      Object.values(p).forEach(v => v.f && v.f.sort((a, b) => a[0] - b[0]));
    } else {
      const z = righe.join('\t').split('\t').map(x => x.trim()).filter(Boolean), n = x => /^[+-]?\d+([.,]\d+)?$/.test(x || '');
      for (let i = 0; i < z.length - 4; i++) if (!n(z[i]) && n(z[i + 1]) && n(z[i + 2]) && n(z[i + 3]) && n(z[i + 4])) {
        const k = perNome[senza(z[i])]; if (k !== undefined) { p[k] = { o: num(z[i + 2]), i: num(z[i + 1]), v: num(z[i + 4]) }; lette++; } i += 4;
      }
      const m = String(testo).match(/benvenuto, [^\n]*, a ([^,(\n]+) \(/); c = m ? m[1].trim() : '';
    }
    if (!lette) { $('stato').textContent = 'Nel testo non ho trovato prezzi del mercato.'; return false; }
    c = c || cittaAttiva();
    const prima = S.citta[c] || (c === PARTENZA.nome ? PARTENZA : null), tieni = {};
    // Restano i prezzi scritti a mano di ciò che il mercato non elenca; il testo incollato può essere solo una parte della lista.
    for (const [k, v] of Object.entries(prima ? prima.p : {})) if (!(k in p) && (v.mano || t < 0)) tieni[k] = v;
    S.citta[c] = { quando, p: Object.assign(tieni, p) }; S.attiva = c;
    const ok = salva(); riempiCitta(); tabella(); scheda();
    $('stato').textContent = 'Letti ' + lette + ' prezzi di ' + c + '.' + (ok ? '' : ' Il browser però non permette di salvarli.');
    return true;
  }
  $('leggi').onclick = () => { if (leggi($('incolla').value)) $('incolla').value = ''; };
  $('citta').onchange = () => { S.attiva = S.citta[$('citta').value] ? $('citta').value : ''; salva(); tabella(); scheda(); };
  ['cerca', 'cat', 'tutte'].forEach(i => $(i).addEventListener('input', tabella));
  $('cat').replaceChildren(el('option', { value: '' }, 'Tutti'), ...Object.entries(CAT).map(([k, v]) => el('option', { value: k }, v)));

  // ── Segnalibro e passaggio dei dati dal gioco ──
  $('segn').href = 'javascript:' + encodeURIComponent(CODICE_MERCATO.replace(/^javascript:/, ''));
  $('segn').onclick = e => { e.preventDefault(); $('stato').textContent = 'Trascinalo sulla barra dei preferiti: si usa da lì, dentro il gioco.'; };
  $('copia').onclick = async () => {
    const c = $('codice'); c.value = CODICE_MERCATO; c.hidden = false; c.select();
    try { await navigator.clipboard.writeText(c.value); $('stato').textContent = 'Codice copiato.'; } catch (e) { $('stato').textContent = 'Il codice è selezionato: copialo.'; }
  };
  if (window.opener) {
    const GIOCO = /^https:\/\/([a-z0-9-]+\.)*(renaissancekingdoms|lesroyaumes)\.com$/;
    const ricevi = e => {
      if (e.source !== window.opener || !GIOCO.test(e.origin) || typeof e.data !== 'string' || e.data.length > 1e6 || !e.data.startsWith('RK-SEGNALIBRO|MERCATO|')) return;
      window.removeEventListener('message', ricevi); mostra('mercato'); leggi(e.data);
    };
    window.addEventListener('message', ricevi);
    window.opener.postMessage('RK-PRONTO', '*');   // non contiene dati
  }

  // ── File ──
  $('esporta').onclick = () => {
    const u = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })), a = el('a', { href: u, download: 'mercato-e-botteghe.json' });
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
      salva(); riempiBotteghe($('bottega').value); riempiOggetti(); riempiCitta(); tabella();
      $('stato-file').textContent = 'Caricati: mercati ' + nc + ', ricette ' + n.ricette.length + '.';
    } catch (x) { $('stato-file').textContent = 'Questo file non contiene dati di questa pagina.'; }
  };

  // ── Schede ──
  function mostra(q) { ['botteghe', 'mercato'].forEach(x => { $('p-' + x).hidden = x !== q; $('t-' + x).setAttribute('aria-selected', x === q); }); }
  $('t-botteghe').onclick = () => mostra('botteghe'); $('t-mercato').onclick = () => mostra('mercato');
  $('bottega').onchange = () => riempiOggetti(); $('oggetto').onchange = scheda;
  $('l-m').replaceChildren(...[...usate()].map(nome).sort((a, b) => a.localeCompare(b, 'it')).map(n => el('option', { value: n })));
  riempiBotteghe('Fucina'); riempiOggetti(80); riempiCitta(); tabella();
})();
