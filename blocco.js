/* Avviso per chi ha fatto troppe richieste al Registro: spiega la pausa e quando finisce. */
(function () {
  var TESTI = {
    it: ['⏳ Accesso ai dati in pausa', 'Hai fatto troppe richieste al Registro in poco tempo. Potrai continuare dalle {o}: non devi fare nulla. Se è un errore, scrivi all\'amministratore, che può sbloccarti subito.', 'Chiudi'],
    en: ['⏳ Data access paused', 'You have made too many requests to the Register in a short time. You can continue from {o}: you do not need to do anything. If this is a mistake, write to the administrator, who can unblock you right away.', 'Close'],
    fr: ['⏳ Accès aux données en pause', 'Vous avez fait trop de demandes au Registre en peu de temps. Vous pourrez continuer à partir de {o} : vous n\'avez rien à faire. Si c\'est une erreur, écrivez à l\'administrateur, qui peut vous débloquer tout de suite.', 'Fermer'],
    es: ['⏳ Acceso a los datos en pausa', 'Has hecho demasiadas peticiones al Registro en poco tiempo. Podrás continuar a partir de las {o}: no tienes que hacer nada. Si es un error, escribe al administrador, que puede desbloquearte enseguida.', 'Cerrar'],
    de: ['⏳ Datenzugriff pausiert', 'Du hast in kurzer Zeit zu viele Anfragen an das Register gestellt. Ab {o} Uhr geht es weiter: Du musst nichts tun. Falls das ein Fehler ist, schreib dem Administrator, er kann dich sofort freischalten.', 'Schließen']
  };
  var riquadro = null, chiusoPer = '', timer;
  function togli() { if (riquadro) riquadro.remove(); riquadro = null; clearTimeout(timer); }
  function mostra(fine) {
    if (riquadro || chiusoPer === fine || !document.body) return;
    var d = new Date(fine), manca = d - Date.now();
    if (!(manca > 0)) return;
    var x = TESTI[(document.documentElement.lang || 'it').slice(0, 2)] || TESTI.it;
    var ora = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    riquadro = document.createElement('div');
    riquadro.id = 'avviso-pausa'; riquadro.setAttribute('role', 'alert');
    riquadro.style.cssText = 'position:fixed;left:12px;right:12px;top:12px;z-index:99999;max-width:560px;margin:0 auto;padding:14px 16px;background:#fff8e6;color:#3a2a10;border:2px solid #a8741a;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.35);font:16px/1.45 Georgia,serif';
    var b = document.createElement('b'), p = document.createElement('p'), c = document.createElement('button');
    b.textContent = x[0]; p.textContent = x[1].replace('{o}', ora); p.style.cssText = 'margin:6px 0 10px;color:inherit';
    c.type = 'button'; c.textContent = x[2];
    c.style.cssText = 'min-height:44px;padding:8px 18px;background:#a8741a;color:#fff;border:0;border-radius:6px;font:inherit;cursor:pointer';
    c.onclick = function () { chiusoPer = fine; togli(); };
    riquadro.append(b, p, c); document.body.appendChild(riquadro);
    timer = setTimeout(togli, Math.min(manca, 7200000));
  }
  var originale = window.fetch;
  if (!originale) return;
  window.fetch = function () {
    var r = originale.apply(this, arguments);
    r.then(function (risp) {
      if (risp.status !== 429 || risp.url.indexOf('.supabase.co/rest/v1/') < 0) return;
      return risp.clone().json().then(function (j) { if (j && j.code === 'PAUSA') mostra(j.details); });
    }).catch(function () {});
    return r;
  };
})();
