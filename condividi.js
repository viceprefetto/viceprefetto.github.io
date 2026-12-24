/* Condivisione di percorsi (strade) e rotte (mare) tra le mappe tattica e di navigazione.
   Un percorso o una rotta diventa un link, un codice o un file; chi lo carica ne riceve una copia sua.
   Tutto quello che arriva da fuori viene ricontrollato qui prima di essere usato. */
(function () {
  var SEGNO = '#condiviso=', CHIAVE = 'vp.condiviso:' + location.pathname, MAX = 100000;
  var aperto = false, avviso = '';

  function inCodice(o) {
    var b = new TextEncoder().encode(JSON.stringify(o)), s = '';
    b.forEach(function (x) { s += String.fromCharCode(x); });
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function daCodice(c) {
    var s = atob(c.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, function (x) { return x.charCodeAt(0); })));
  }
  function percorso(route, v, p) {
    return { vp: 1, t: 'percorso', a: String(route.a), b: String(route.b), s: route.soste.map(function (x) { return [String(x.id), +x.g || 0]; }), j: v.j, m: v.modo, x: v.extra, n: v.notte, nome: (p && p.nome) || '', c: (p && p.colore) || '' };
  }
  function rotta(r) {
    return { vp: 1, t: 'rotta', nome: r.nome || 'Rotta', tipo: r.tipo, c: r.colore, k: r.chiusa ? 1 : 0, p: r.passo || '', q: r.punti.map(function (p) { return p.join('.'); }).join('_') };
  }
  var intero = function (v, a, b, d) { v = Math.floor(+v); return v >= a && v <= b ? v : d; };
  /* accetta link, codice o contenuto del file; restituisce l'oggetto pulito oppure null */
  function leggi(testo) {
    try {
      testo = String(testo || '').trim(); if (!testo || testo.length > MAX) return null;
      var o, i = testo.indexOf(SEGNO);
      if (testo[0] === '{') o = JSON.parse(testo);
      else o = daCodice((i >= 0 ? testo.slice(i + SEGNO.length) : testo).split(/[\s>)]/)[0]);
      if (!o || o.vp !== 1) return null;
      if (o.t === 'percorso') {
        var nodo = function (x) { return /^\d{1,6}$/.test(String(x)) ? String(x) : null; }, a = nodo(o.a), b = nodo(o.b);
        if (!a || !b || !Array.isArray(o.s) || o.s.length > 60) return null;
        var s = o.s.map(function (x) { return { id: Array.isArray(x) ? nodo(x[0]) : null, g: Array.isArray(x) ? intero(x[1], 0, 30, 0) : 0 }; });
        if (s.some(function (x) { return !x.id; })) return null;
        return { t: 'percorso', a: a, b: b, soste: s, j: +o.j === 3 ? 3 : 2, modo: o.m === 'citta' ? 'citta' : 'veloce', extra: intero(o.x, 0, 5, 2), notte: o.n === 'fuori' ? 'fuori' : 'libera', nome: String(o.nome || '').slice(0, 40), colore: /^#[0-9a-f]{6}$/i.test(o.c) ? o.c : '' };
      }
      if (o.t === 'rotta') {
        var q = String(o.q || '').split('_').map(function (p) { return p.split('.').map(Number); });
        if (q.length < 2 || q.length > 1000 || q.some(function (p) { return p.length !== 2 || !p.every(Number.isInteger); })) return null;
        return { t: 'rotta', nome: String(o.nome || 'Rotta').slice(0, 60), tipo: o.tipo === 'Pattugliamento' ? 'Pattugliamento' : 'Viaggio', colore: /^#[0-9a-f]{6}$/i.test(o.c) ? o.c : '#ff8a1a', chiusa: !!o.k && q.length > 2, passo: intero(o.p, 1, 100, ''), punti: q };
      }
    } catch (e) {}
    return null;
  }
  async function copiaLink(o, bottone) {
    var u = location.origin + location.pathname + SEGNO + inCodice(o), t = u.length > 1900 ? '⚠️ Copiato, ma è lungo: su Discord meglio il file' : '✅ Link copiato';
    try { await navigator.clipboard.writeText(u); bottone.textContent = t; } catch (e) { prompt('Copia il link:', u); }
  }
  function scarica(o, nome) {
    var a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' }));
    a.href = u; a.download = (o.t + ' ' + nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w -]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
  }
  /* riquadro "Carica" da mettere in fondo a una scheda; collega() va chiamata dopo averlo messo nella pagina */
  function riquadro(titolo, spento) {
    return '<div style="margin:8px 0"><button type="button" class="btn sm" id="vcA"' + (spento ? ' disabled' : '') + ' aria-expanded="' + aperto + '">📥 ' + titolo + '</button>' +
      (aperto && !spento ? '<div class="f" style="background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:10px;margin-top:8px"><p class="muted" style="margin:0">Scegli il file che ti hanno mandato, oppure incolla qui il link.</p><textarea id="vcT" rows="3" aria-label="Link condiviso"></textarea><div class="row"><button type="button" class="btn sm pri" id="vcC">Carica</button><label class="btn sm" style="display:inline-flex;align-items:center;cursor:pointer">📂 Scegli il file<input type="file" id="vcF" accept=".json,.txt,application/json,text/plain" style="display:none"></label></div></div>' : '') +
      '<p class="muted" id="vcM" role="status" style="margin:4px 0 0">' + avviso + '</p></div>';
  }
  /* usa(o) mette sulla mappa quello che è arrivato e restituisce un messaggio di errore, o niente se è andata bene */
  function collega(ridisegna, usa) {
    var el = function (i) { return document.getElementById(i); };
    el('vcA').onclick = function () { aperto = !aperto; avviso = ''; ridisegna(); };
    if (!el('vcC')) return;
    var prova = function (testo) {
      var o = leggi(testo), e = o ? usa(o) : 'Non riconosco questo link o file.';
      if (e) { avviso = '⚠️ ' + e; var m = el('vcM'); if (m) m.textContent = avviso; return; }
      aperto = false; avviso = ''; ridisegna();
    };
    el('vcC').onclick = function () { prova(el('vcT').value); };
    el('vcF').onchange = async function () { var f = this.files[0]; if (f) prova(f.size > MAX ? '' : await f.text()); };
  }
  /* il link si mette da parte subito: così resta anche passando dall'accesso con Discord */
  function metti() {
    if (location.hash.indexOf(SEGNO) !== 0) return false;
    try { sessionStorage.setItem(CHIAVE, location.hash); } catch (e) {}
    history.replaceState(null, '', location.pathname + location.search); return true;
  }
  function daLink(usa) {
    var h = null; try { h = sessionStorage.getItem(CHIAVE); sessionStorage.removeItem(CHIAVE); } catch (e) {}
    if (!h) return;
    var o = leggi(h), e = o ? usa(o) : 'Non riconosco questo link o file.';
    if (e) alert(e);
  }
  metti();
  window.VP_CONDIVIDI = { percorso: percorso, rotta: rotta, leggi: leggi, copiaLink: copiaLink, scarica: scarica, riquadro: riquadro, collega: collega,
    avvia: function (usa) { daLink(usa); addEventListener('hashchange', function () { if (metti()) daLink(usa); }); } };
})();
