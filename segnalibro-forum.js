// Segnalibro «Importa dal forum»: si preme dentro una discussione del forum dei Regni.
// Legge i messaggi della pagina, anche il testo degli spoiler chiusi (è già nella pagina, solo nascosto), apre la pagina
// pubblica del Registro e glieli passa da finestra a finestra: è quella pagina che li riconosce e li importa.
// Il codice non contiene chiavi. Attenzione: gli a capo vengono tolti, quindi niente commenti "//" dentro codiceForum e un ; a ogni riga.
function codiceForum(T) {
  const SITO = 'https://viceprefetto.github.io', N = String.fromCharCode(10), m = k => T[k] || k;
  if (!/^forum2?[.]renaissancekingdoms[.]com$/.test(location.hostname)) { alert(m('Apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.')); return; }
  const blocco = /^(DIV|P|TR|TABLE|TBODY|UL|OL|LI|H1|H2|H3|H4|H5|H6|BLOCKQUOTE|PRE|CENTER|DL|DT|DD|HR|DETAILS|SUMMARY)$/;
  const testo = n => {
    if (n.nodeType === 3) return n.nodeValue.replace(/[ \t\r\n]+/g, ' ');
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|INPUT|BUTTON|SELECT|TEXTAREA|IFRAME)$/.test(n.tagName)) return '';
    if (n.tagName === 'BR') return N;
    const s = [...n.childNodes].map(testo).join('');
    if (n.matches('.spoilerContent')) return N + '[spoiler]' + N + s + N + '[/spoiler]' + N;
    return blocco.test(n.tagName) ? N + s + N : n.tagName === 'TD' ? s + ' ' : s;
  };
  const messaggi = d => [...d.querySelectorAll('span.name')].map(nome => {
    const riga = nome.closest('tr'), corpo = riga && riga.querySelector('.postbody') && riga.querySelector('.postbody').closest('td');
    if (!corpo) return null;
    const k = corpo.cloneNode(true);
    k.querySelectorAll('.gensmall').forEach(e => { if (e.parentNode === k) e.remove(); });
    const det = [...riga.querySelectorAll('.postdetails')].find(e => !corpo.contains(e) && !nome.closest('td').contains(e));
    const a = nome.querySelector('a[name]'), q = ((det && det.textContent) || '').match(/:\s*(.*?\d{1,2}:\d{2})/);
    return { id: a ? a.getAttribute('name') : '', quando: q ? q[1].trim() : '', testo: testo(k) };
  }).filter(Boolean);
  const pagine = d => {
    const v = [...d.querySelectorAll('a[href*="viewtopic.php"][href*="start="]')].map(a => new URL(a.getAttribute('href'), location.href)).filter(u => u.searchParams.get('t') && u.host === location.host);
    if (!v.length) return [];
    const t = v[0].searchParams.get('t'), n = v.filter(u => u.searchParams.get('t') === t).map(u => +u.searchParams.get('start')).filter(x => x > 0);
    if (!n.length) return [];
    const passo = n.reduce((a, b) => { while (b) [a, b] = [b, a % b]; return a; }, 15), out = [];
    for (let s = 0; s <= Math.max(...n); s += passo) out.push(location.origin + '/viewtopic.php?t=' + t + '&postdays=0&postorder=asc&start=' + s);
    return out;
  };
  const qui = messaggi(document), altre = pagine(document), titolo = (document.querySelector('a.maintitle') || { textContent: '' }).textContent.trim();
  if (!qui.length) { alert(m('Qui non trovo messaggi: apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.')); return; }
  const apri = () => {
    const g = window.open(SITO + '/?forum', '_blank');
    if (!g) return false;
    const manda = x => g.postMessage(Object.assign({ tipo: 'RK-FORUM' }, x), SITO);
    let occupato = false;
    addEventListener('message', async e => {
      if (e.origin !== SITO || e.source !== g) return;
      if (e.data === 'RK-PRONTO') manda({ messaggi: qui, pagine: altre.length, titolo: titolo });
      if (e.data !== 'RK-TUTTE' || occupato) return;
      occupato = true;
      const tutti = [];
      let perse = 0;
      for (let i = 0; i < altre.length && !g.closed; i++) {
        manda({ pagina: i + 1, pagine: altre.length });
        if (i) await new Promise(r => setTimeout(r, 2000));
        try {
          const r = await fetch(altre[i], { credentials: 'include' });
          if (!r.ok) throw 0;
          const l = messaggi(new DOMParser().parseFromString(new TextDecoder(document.characterSet).decode(await r.arrayBuffer()), 'text/html'));
          if (!l.length) throw 0;
          tutti.push(...l);
        } catch (x) { perse++; }
      }
      manda({ messaggi: tutti, pagine: 0, perse: perse, titolo: titolo });
      occupato = false;
    });
    return true;
  };
  if (apri()) return;
  const b = document.createElement('button');
  b.textContent = m('Importa nel Registro');
  b.style.cssText = 'position:fixed;top:20px;left:20px;z-index:2147483647;padding:14px 18px;font:bold 16px Georgia,serif;background:#8b1a1a;color:#f4e8cc;border:0;border-radius:4px;cursor:pointer';
  b.onclick = () => { if (apri()) b.remove(); };
  document.body.append(b);
}
const TESTI_FORUM = {
  en: { 'Apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Open a topic on the Kingdoms forum, then press the bookmark again.', 'Qui non trovo messaggi: apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.': 'No posts found here: open a topic on the Kingdoms forum, then press the bookmark again.', 'Importa nel Registro': 'Import into the Register' },
  fr: { 'Apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Ouvrez un sujet du forum des Royaumes, puis cliquez à nouveau sur le favori.', 'Qui non trovo messaggi: apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Aucun message trouvé ici : ouvrez un sujet du forum des Royaumes, puis cliquez à nouveau sur le favori.', 'Importa nel Registro': 'Importer dans le Registre' },
  es: { 'Apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Abre un tema del foro de los Reinos y pulsa otra vez el marcador.', 'Qui non trovo messaggi: apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.': 'No encuentro mensajes aquí: abre un tema del foro de los Reinos y pulsa otra vez el marcador.', 'Importa nel Registro': 'Importar en el Registro' },
  de: { 'Apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Öffne ein Thema im Forum der Königreiche und klicke das Lesezeichen erneut an.', 'Qui non trovo messaggi: apri una discussione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Hier finde ich keine Beiträge: Öffne ein Thema im Forum der Königreiche und klicke das Lesezeichen erneut an.', 'Importa nel Registro': 'Ins Register importieren' }
};
function segnalibroForum(lingua) {
  return 'javascript:(' + codiceForum.toString().replace(/\n\s*/g, ' ') + ')(' + JSON.stringify(TESTI_FORUM[lingua] || {}) + ')';
}
