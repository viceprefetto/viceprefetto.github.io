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

  // ── File per Excel: punto e virgola e virgola decimale, come nell'Excel italiano ──
  $('excel').onclick = () => {
    const M = mercato(), dec = v => v == null ? '' : String(v).replace('.', ',');
    // Un nome che comincia con = + - @ verrebbe preso per una formula.
    const testo = v => '"' + String(v).replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""') + '"';
    const chiavi = Object.keys(M.p).map(k => /^\d+$/.test(k) ? +k : k).sort((a, b) => nome(a).localeCompare(nome(b), 'it'));
    const righe = chiavi.map(k => {
      const p = M.p[k], f = p.f || [];
      return [testo(nome(k)), testo(CAT[(base[k] || {}).cat] || ''), dec(p.o), dec(p.i), dec(p.v), f.length ? dec(f[0][0]) : '', f.length ? dec(f.filter(x => x[0] === f[0][0]).reduce((a, x) => a + x[1], 0)) : '', f.length ? dec(f.reduce((a, x) => a + x[1], 0)) : '', testo(f.map(x => x[1] + ' a ' + soldi(x[0])).join(' / ')), p.mano ? testo('scritto a mano') : ''].join(';');
    });
    const testa = ['Merce', 'Tipo', 'Prezzo di oggi', 'Prezzo di ieri', 'Venduti', 'Offerta più bassa', 'Pezzi a quel prezzo', 'Pezzi in vendita', 'Tutte le offerte', 'Nota'].map(testo).join(';');
    const inizio = [testo('Mercato di ' + cittaAttiva()), testo(data(M.quando))].join(';'), giorno = String(M.quando || '').slice(0, 10);
    const u = URL.createObjectURL(new Blob(['\ufeff' + [inizio, testa, ...righe].join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
    const a = el('a', { href: u, download: ('mercato-' + senza(cittaAttiva()).replace(/[^a-z0-9]+/g, '-') + (giorno ? '-' + giorno : '')) + '.csv' });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
    $('stato').textContent = 'File scaricato: ' + righe.length + ' merci di ' + cittaAttiva() + '.';
  };
  window.addEventListener('storage', e => { if (e.key === CHIAVE) { rileggi(); riempiCitta(); tabella(); } });
  riempiCitta(); tabella();
})();
