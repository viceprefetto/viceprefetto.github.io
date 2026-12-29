(function () {
  'use strict';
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
      return el('tr', {}, el('td', {}, r ? el('a', { href: './#' + encodeURIComponent(r.b + '|' + k) }, nome(k)) : nome(k)),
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
    riempiCitta();
  }
  $('citta').onchange = () => { S.attiva = S.citta[$('citta').value] ? $('citta').value : ''; salva(); tabella(); };
  ['cerca', 'cat', 'tutte'].forEach(i => $(i).addEventListener('input', tabella));
  $('cat').replaceChildren(el('option', { value: '' }, 'Tutti'), ...Object.entries(CAT).map(([k, v]) => el('option', { value: k }, v)));

  window.addEventListener('storage', e => { if (e.key === CHIAVE) { rileggi(); riempiCitta(); tabella(); } });
  riempiCitta(); tabella();
})();
