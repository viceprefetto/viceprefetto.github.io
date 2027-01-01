// Segnalibro «Importa dal forum»: si preme dentro una discussione del forum dei Regni.
// Legge i messaggi della pagina, anche il testo degli spoiler chiusi (è già nella pagina, solo nascosto), apre la pagina
// pubblica del Registro e glieli passa da finestra a finestra: è quella pagina che li riconosce e li importa.
// Premuto in una sezione, è quella pagina a chiedere l'elenco e poi le discussioni scelte, una pagina alla volta.
// Il codice non contiene chiavi. Attenzione: gli a capo vengono tolti, quindi niente commenti "//" dentro codiceForum e un ; a ogni riga.
function codiceForum(T) {
  const SITO = 'https://viceprefetto.github.io', N = String.fromCharCode(10), m = k => T[k] || k;
  if (!/^forum2?[.]renaissancekingdoms[.]com$/.test(location.hostname)) { alert(m('Apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.')); return; }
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
  const qui = messaggi(document), altre = pagine(document);
  const sezione = /viewforum[.]php$/.test(location.pathname) ? new URLSearchParams(location.search).get('f') : null;
  const pulito = x => ((x && x.textContent) || '').replace(/\s+/g, ' ').trim();
  const numero = (a, k) => +new URL(a.getAttribute('href'), location.href).searchParams.get(k) || 0;
  const discussioni = d => [...d.querySelectorAll('a.topictitle')].map(a => {
    const riga = a.closest('tr'), t = numero(a, 't'), l = riga ? [...riga.querySelectorAll('a[href*="viewtopic.php"]')] : [];
    return { t: t, titolo: pulito(a), fine: Math.max(0, ...l.filter(x => numero(x, 't') === t).map(x => numero(x, 'start'))), ultimo: Math.max(0, ...l.map(x => numero(x, 'p'))) };
  }).filter(x => x.t);
  const leggi = async via => {
    const r = await fetch(location.origin + via, { credentials: 'include' });
    if (!r.ok) throw 0;
    return new DOMParser().parseFromString(new TextDecoder(document.characterSet).decode(await r.arrayBuffer()), 'text/html');
  };
  if (!qui.length && !sezione) { alert(m('Qui non trovo messaggi: apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.')); return; }
  const apri = () => {
    const g = window.open(SITO + '/?forum', '_blank');
    if (!g) return false;
    const manda = x => g.postMessage(Object.assign({ tipo: 'RK-FORUM' }, x), SITO);
    let occupato = false;
    addEventListener('message', async e => {
      if (e.origin !== SITO || e.source !== g) return;
      if (e.data === 'RK-PRONTO') manda(sezione ? { sezione: pulito(document.querySelector('a.maintitle')) || document.title } : { messaggi: qui, pagine: altre.length });
      if (e.data && e.data.tipo === 'RK-CHIEDI') {
        const q = e.data, da = +q.da || 0, t = +q.t || 0;
        try {
          if (t) {
            const d = await leggi('/viewtopic.php?t=' + t + '&postdays=0&postorder=asc&start=' + da);
            manda({ n: q.n, messaggi: messaggi(d), fine: Math.max(0, ...[...d.querySelectorAll('a[href*="viewtopic.php"][href*="start="]')].filter(a => numero(a, 't') === t).map(a => numero(a, 'start'))) });
          } else if (sezione) {
            const d = await leggi('/viewforum.php?f=' + (+sezione) + '&topicdays=0&start=' + da);
            const dopo = [...d.querySelectorAll('a[href*="viewforum.php"][href*="start="]')].filter(a => numero(a, 'f') === +sezione).map(a => numero(a, 'start')).filter(x => x > da);
            manda({ n: q.n, discussioni: discussioni(d), dopo: dopo.length ? Math.min(...dopo) : 0 });
          }
        } catch (x) { manda({ n: q.n, errore: true }); }
        return;
      }
      if (e.data !== 'RK-TUTTE' || occupato) return;
      occupato = true;
      const tutti = [];
      let perse = 0;
      for (let i = 0; i < altre.length && !g.closed; i++) {
        manda({ pagina: i + 1, pagine: altre.length });
        if (i) await new Promise(r => setTimeout(r, 2000));
        try {
          const l = messaggi(await leggi(altre[i].slice(location.origin.length)));
          if (!l.length) throw 0;
          tutti.push(...l);
        } catch (x) { perse++; }
      }
      manda({ messaggi: tutti, pagine: 0, perse: perse });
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
  en: { 'Apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Open a topic or a section on the Kingdoms forum, then press the bookmark again.', 'Qui non trovo messaggi: apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.': 'No posts found here: open a topic or a section on the Kingdoms forum, then press the bookmark again.', 'Importa nel Registro': 'Import into the Register' },
  fr: { 'Apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Ouvrez un sujet ou une section du forum des Royaumes, puis cliquez à nouveau sur le favori.', 'Qui non trovo messaggi: apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Aucun message trouvé ici : ouvrez un sujet ou une section du forum des Royaumes, puis cliquez à nouveau sur le favori.', 'Importa nel Registro': 'Importer dans le Registre' },
  es: { 'Apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Abre un tema o una sección del foro de los Reinos y pulsa otra vez el marcador.', 'Qui non trovo messaggi: apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.': 'No encuentro mensajes aquí: abre un tema o una sección del foro de los Reinos y pulsa otra vez el marcador.', 'Importa nel Registro': 'Importar en el Registro' },
  de: { 'Apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Öffne ein Thema oder einen Bereich im Forum der Königreiche und klicke das Lesezeichen erneut an.', 'Qui non trovo messaggi: apri una discussione o una sezione del forum dei Regni, poi premi di nuovo il segnalibro.': 'Hier finde ich keine Beiträge: Öffne ein Thema oder einen Bereich im Forum der Königreiche und klicke das Lesezeichen erneut an.', 'Importa nel Registro': 'Ins Register importieren' }
};
function segnalibroForum(lingua) {
  return 'javascript:(' + codiceForum.toString().replace(/\n\s*/g, ' ') + ')(' + JSON.stringify(TESTI_FORUM[lingua] || {}) + ')';
}
