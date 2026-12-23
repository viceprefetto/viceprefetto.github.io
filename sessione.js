/* Dove resta salvato l'accesso con Discord.
   - Amministratore: nel browser in modo permanente (resta entrato anche dopo il riavvio del PC).
   - Tutti gli altri: in un "cookie di sessione", che il browser cancella quando viene chiuso
     (quindi dopo un riavvio bisogna rientrare). È condiviso fra le schede e le app del sito,
     così le pagine restano aperte finché il browser resta aperto. */
/* Se Discord riporta su una pagina diversa da quella da cui si è entrati, si torna a quella giusta con lo stesso codice. */
(function () {
  try {
    if (!/[?&](code|error)=/.test(location.search)) return;
    var v = JSON.parse(localStorage.getItem('vp.torna') || 'null');
    if (!v || Date.now() - v.t > 600000 || !/^\/[\w-]+\.html$/.test(v.p) || v.p === location.pathname) return;
    var q = location.search;
    localStorage.removeItem('vp.torna');
    history.replaceState(null, '', location.pathname); // così questa pagina non consuma il codice
    location.replace(v.p + q);
  } catch (e) {}
})();
(function () {
  var FLAG = 'vp.accesso.persistente', PEZZO = 3000;
  function persistente() { try { return localStorage.getItem(FLAG) === '1'; } catch (e) { return false; } }
  function cookies() {
    var m = {};
    (document.cookie ? document.cookie.split('; ') : []).forEach(function (c) { var i = c.indexOf('='); if (i > 0) m[c.slice(0, i)] = c.slice(i + 1); });
    return m;
  }
  function attr() { return '; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); }
  function cLeggi(k) {
    var m = cookies(), n = +(m[k + '.n'] || 0), s = '';
    if (!n) return null;
    for (var i = 0; i < n; i++) { if (m[k + '.' + i] == null) return null; s += m[k + '.' + i]; }
    try { return decodeURIComponent(s); } catch (e) { return null; }
  }
  function cTogli(k) {
    var m = cookies(), n = +(m[k + '.n'] || 0);
    for (var i = 0; i < Math.max(n, 20); i++) if (m[k + '.' + i] != null) document.cookie = k + '.' + i + '=; max-age=0' + attr();
    document.cookie = k + '.n=; max-age=0' + attr();
  }
  function cScrivi(k, v) {
    cTogli(k);
    var s = encodeURIComponent(v), n = Math.ceil(s.length / PEZZO) || 1;
    for (var i = 0; i < n; i++) document.cookie = k + '.' + i + '=' + s.slice(i * PEZZO, (i + 1) * PEZZO) + attr();
    document.cookie = k + '.n=' + n + attr();
  }
  function chiaviCookie() {
    return Object.keys(cookies()).filter(function (c) { return /^sb-.+\.n$/.test(c); }).map(function (c) { return c.slice(0, -2); });
  }
  window.VP_STORAGE = {
    getItem: function (k) {
      if (persistente()) { try { return localStorage.getItem(k); } catch (e) { return null; } }
      // accesso salvato in modo permanente da una versione precedente: si sposta nel cookie di sessione
      try { var vecchio = localStorage.getItem(k); if (vecchio != null) { cScrivi(k, vecchio); localStorage.removeItem(k); } } catch (e) {}
      return cLeggi(k);
    },
    setItem: function (k, v) {
      if (persistente()) { try { localStorage.setItem(k, v); } catch (e) {} return; }
      cScrivi(k, v);
    },
    removeItem: function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
      cTogli(k);
    }
  };
  // Per chi non è amministratore l'accesso dura 12 ore dal login (lo controlla il server).
  // Se è scaduto si esce e si torna alla richiesta di accesso; controllato anche ogni 10 minuti a pagina aperta.
  var controllo = null;
  window.VP_SCADUTO = async function (db) {
    try {
      var r = await db.rpc('accesso_scaduto');
      if (r.data === true) { try { sessionStorage.setItem('vp.scaduto', '1'); } catch (e) {} await db.auth.signOut(); return true; }
    } catch (e) {}
    if (!controllo) controllo = setInterval(function () {
      db.rpc('accesso_scaduto').then(function (r) { if (r.data === true) { try { sessionStorage.setItem('vp.scaduto', '1'); } catch (e) {} db.auth.signOut().then(function () { location.reload(); }); } });
    }, 10 * 60 * 1000);
    return false;
  };
  window.VP_AVVISO_SCADUTO = function () {
    try { if (sessionStorage.getItem('vp.scaduto') === '1') { sessionStorage.removeItem('vp.scaduto'); return true; } } catch (e) {}
    return false;
  };
  // da chiamare quando si sa chi è entrato
  window.VP_RICORDA = function (admin) {
    try {
      if (admin && !persistente()) {
        chiaviCookie().forEach(function (k) { var v = cLeggi(k); if (v != null) localStorage.setItem(k, v); cTogli(k); });
        localStorage.setItem(FLAG, '1');
      } else if (!admin && persistente()) {
        localStorage.removeItem(FLAG);
        Object.keys(localStorage).filter(function (k) { return /^sb-/.test(k); }).forEach(function (k) { cScrivi(k, localStorage.getItem(k)); localStorage.removeItem(k); });
      }
    } catch (e) {}
  };
})();
