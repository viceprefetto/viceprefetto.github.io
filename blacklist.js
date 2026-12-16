// Black List: lettura del testo incollato dal forum e riconoscimento dei nomi.
// Usato dall'amministrazione e dalla mappa tattica. Qui non ci sono nomi: gli elenchi arrivano dal Registro, solo a chi ha il permesso.
(function (radice) {
  'use strict';
  const MESI = { gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6, luglio: 7, agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12,
    january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
  const NOMI_MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const SALTO = 552;                       // anno del gioco + 552 = anno reale
  const due = n => String(n).padStart(2, '0');

  // ── date ──
  function romano(s) {
    const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    return [...s.toUpperCase()].reduce((t, c, i, a) => t + (v[c] < (v[a[i + 1]] || 0) ? -v[c] : v[c]), 0);
  }
  const anno = a => (+a < 100 ? 1400 + +a : +a);
  // prima data trovata in un testo → { g, m, a } (g può mancare: "06/1469")
  function trovaData(s) {
    s = String(s || '');
    let m = s.match(/(\d{1,2})(?:st|nd|rd|th|º|°)?\s+(?:of\s+|di\s+)?([a-z]+)\s+(?:A\.?\s?D\.?\s*)?(\d{4}|[MDCLXVI]{4,})\b/i);
    if (m && MESI[m[2].toLowerCase()]) return { g: +m[1], m: MESI[m[2].toLowerCase()], a: /\d/.test(m[3]) ? +m[3] : romano(m[3]) };
    m = s.match(/\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{4}|\d{2})\b/);
    if (m) return { g: +m[1], m: +m[2], a: anno(m[3]) };
    m = s.match(/\b(\d{1,2})\/(\d{4}|\d{2})\b/);
    if (m) return { m: +m[1], a: anno(m[2]) };
    return null;
  }
  const breve = d => (d ? (d.g ? due(d.g) + '/' : '') + due(d.m) + '/' + d.a : null);
  const estesa = d => (d && d.g ? d.g + ' ' + NOMI_MESI[d.m - 1] + ' ' + d.a : null);
  const reale = d => (d && d.g ? (d.a + SALTO) + '-' + due(d.m) + '-' + due(d.g) : null);

  // ── testo ──
  const TAG = /\[\/?(?:b|i|u|s|color|size|center|left|right|rp|hrp|char|url|quote|font|list|spoiler|\*)(?:=[^\]]*)?\]/gi;
  const piano = s => s.replace(/\[img\][\s\S]*?\[\/img\]/gi, '').replace(TAG, '').replace(/:[a-z_]+:/g, '').replace(/&#\d+;?/g, '').replace(/[︎️]/g, '').replace(/\s+/g, ' ').trim();
  const pulisci = s => s.replace(/^[\s:;,.\-–—]+|[\s:;,\-–—]+$/g, '').trim();
  const DAL = /[\s\-–:+;]*[0o]n\s+BL\s+since\s+([\d\/.]+)/i;

  const CATEGORIE = [
    [/^TRAITORS$/i, 'Traditori'], [/^PIRATES\b/i, 'Pirati'], [/NOT PART OF AN ORGANI[SZ]ATION/i, 'Nemici senza organizzazione'],
    [/^ENEM(Y|IES)\b/i, "Nemici dell'Impero"], [/^LISTA NERA\b/i, ''], [/^LISTA INDESIDERATI$/i, 'Indesiderati'], [/^Add on the BL$/i, ''], [/^Missing$/i, ''],
  ];
  function categoria(s) {
    s = pulisci(s);
    const c = CATEGORIE.find(([r]) => r.test(s));
    return c ? c[1] : s;
  }

  function nomeLista(t) {
    if (/Imperial Black List|LISTA NERA IMPERIALE/i.test(t)) return 'Impero (SRI)';
    if (/SERENISSIMA/i.test(t) || /VENEZIA/i.test(t)) return 'Venezia';
    const m = piano(t.slice(0, 4000)).match(/\b(?:REPUBBLICA|DUCATO|REGNO|CONTEA|PRINCIPATO|MARCHESATO)\s+(?:DI|DEL|DELLA)\s+([A-ZÀ-Ú]+)/i);
    return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : '';
  }

  // unisce le voci dello stesso nome (chi è in più sezioni resta una riga sola); chi è attivo in una sezione resta attivo
  function unisci(voci) {
    const per = new Map();
    voci.forEach(v => {
      const k = v.tipo + '|' + v.nome.toLowerCase();
      const p = per.get(k);
      if (!p || (p.rimosso && !v.rimosso)) { per.set(k, { ...v, alias: [...v.alias] }); return; }
      if (v.rimosso && !p.rimosso) return;
      ['categoria', 'motivo'].forEach(c => { if (v[c] && !(p[c] || '').split(' · ').includes(v[c])) p[c] = p[c] ? p[c] + ' · ' + v[c] : v[c]; });
      p.dal = p.dal || v.dal; p.scade = p.scade || v.scade;
      v.alias.forEach(a => { if (!p.alias.includes(a)) p.alias.push(a); });
    });
    return [...per.values()];
  }
  const voce = (nome, x) => ({ nome, tipo: 'pg', categoria: '', motivo: '', dal: null, scade: null, rimosso: false, alias: [], ...x });

  // ── BBCode (pulsante "Cita" del forum) ──
  function leggiBB(testo) {
    const voci = [], addendum = {};
    let cat = '', dal = null, org = null, navi = false, rimosso = false, finoAQuote = false;
    const righe = testo.split('\n');
    righe.forEach((riga, i) => {
      const p = piano(riga);
      const nomi = [...riga.matchAll(/\[char\]\s*([^\[\]]+?)\s*\[/gi)].map(m => m[1]);

      if (navi && /\[\*\]/.test(riga)) {
        const corpo = riga.slice(riga.indexOf('[*]') + 3);
        const taglio = corpo.search(/[\s\-–]*\bCaptain\b|\s*\[char\]/i);
        let nome, resto;
        if (taglio >= 0) { nome = piano(corpo.slice(0, taglio)); resto = corpo.slice(corpo.toLowerCase().lastIndexOf('[/char]') + 7); }
        else { const q = piano(corpo), d = q.search(/:\s/); nome = d > 0 ? q.slice(0, d) : q; resto = d > 0 ? q.slice(d) : ''; }
        resto = piano(resto);
        const md = resto.match(/\bBL since\s+([\d\/.]+)/i);
        const motivo = pulisci(resto.replace(/[\s\-–]*(?:Ship\s+)?on BL since\s+[\d\/.]+/i, ''));
        nome = pulisci(nome.replace(/\(the ship name[^)]*\)/i, '').replace(/^.*\bpresumably\s+/i, ''));
        if (nome) voci.push(voce(nome.slice(0, 80), { tipo: 'nave', categoria: 'Navi', dal: md ? breve(trovaData(md[1])) : null,
          motivo: (nomi.length ? 'Capitano: ' + nomi.join(', ') + (motivo ? ' — ' : '') : '') + motivo }));
        return;
      }

      if (nomi.length) {
        const coda = riga.slice(riga.toLowerCase().lastIndexOf('[/char') + 6).replace(/^[^\]]*\]/, '');
        const alias = [...coda.matchAll(/precedente(?:mente)?\s+(?:conosciut|not)[ao]\s+come\s+(?:\[b\])?([^\s\[\]]+)/gi)].map(m => m[1]);
        let r = piano(coda).replace(/precedente(?:mente)?\s+(?:conosciut|not)[ao]\s+come\s+\S+/gi, '').replace(/\bvotazione\b/gi, '').replace(/see also\s*§\s*\d+/i, '');
        let d = dal, scade = null;
        const ins = r.match(/Inserit[oa]\s+il\s+([\d\/.]+)/i);
        const sc = [...r.matchAll(/Scade\s+il\s+([\d\/.]+)/gi)].pop();   // se ce n'è più di una vale l'ultima (proroga)
        if (ins) d = breve(trovaData(ins[1]));
        if (sc) scade = reale(trovaData(sc[1]));
        r = r.replace(/Inserit[oa]\s+il\s+[\d\/.]+/gi, '').replace(/Scade\s+il\s+[\d\/.]+/gi, '');
        const bl = r.match(DAL);
        if (bl) { d = breve(trovaData(bl[1])) || d; r = r.replace(DAL, ''); }
        const tr = r.match(/^\W*Traitor since\s+(.+)$/i);
        if (tr) { d = breve(trovaData(tr[1])) || d; r = ''; }
        const motivo = pulisci(r).replace(/^Reato di\s+/i, '') || (org ? org.motivo : '');
        nomi.forEach(nome => voci.push(voce(nome, { categoria: cat, motivo, dal: d || (org && org.dal) || null, scade, rimosso, alias: nomi.length === 1 ? alias : [] })));
        return;
      }

      if (/\[\/quote\]/i.test(riga) && finoAQuote) { rimosso = false; finoAQuote = false; }
      if (!p || /^[§\-\/]/.test(p)) return;

      let m = p.match(/^see\s+addendum\s+(\d+)/i);
      if (m) { if (org) addendum[m[1]] = org; return; }
      m = p.match(/^addendum\s+(\d+)\s*:\s*(.*)$/i);
      if (m) {
        navi = false; if (!finoAQuote) rimosso = false;
        org = addendum[m[1]] || null; dal = null;
        cat = org ? org.nome : pulisci(m[2].replace(/^List of Members of/i, ''));
        return;
      }
      m = p.match(/^\d+\.\s*(.+?)\s*:\s*(.+)$/);
      if (m && /\[b\]/i.test(riga)) {
        const md = m[2].match(DAL);
        org = { nome: m[1], motivo: pulisci(m[2].replace(DAL, '')), dal: md ? breve(trovaData(md[1])) : null };
        cat = org.nome; dal = null; navi = false;
        return;
      }

      // titoli di sezione: righe corte in grassetto, colorate o ingrandite, che non fanno parte di un elenco
      if (!/\[(b|size|color)\b/i.test(riga) || /\[\*\]/.test(riga) || p.length > 120) return;
      if (/^War Carracks|^Navi\b/i.test(p)) { navi = true; org = null; return; }
      navi = false; org = null;
      if (/\bremoved\b|\brimoss[ieoa]\b/i.test(p)) {
        rimosso = true; cat = ''; dal = null;
        const dopo = righe.slice(i + 1).find(x => x.trim());
        finoAQuote = !!dopo && /^\s*\[quote/i.test(dopo);
        return;
      }
      if (!finoAQuote) rimosso = false;
      m = p.match(/^In Lista Nera\s+(?:dal|il)\s+(.+?\d{4})(?:\s+per\s+(.+))?$/i);
      if (m) { dal = breve(trovaData(m[1])); if (m[2]) cat = pulisci(m[2]); return; }
      dal = null; cat = categoria(p);
    });
    return unisci(voci);
  }

  // ── testo copiato dalla pagina del forum: ogni personaggio compare come "Nome Nome" ──
  function leggiPiano(testo) {
    const voci = [], righe = testo.split('\n').map(r => r.trim());
    let cat = '', candidato = '';
    righe.forEach((r, i) => {
      const m = r.match(/^(\S+)\s+(\S+?)(?=[\s:;,(]|$)\s*(.*)$/);
      if (m && m[1].toLowerCase() === m[2].toLowerCase()) {
        if (candidato) { cat = candidato; candidato = ''; }
        const resto = m[3], bl = resto.match(DAL);
        voci.push(voce(m[1], { categoria: cat, motivo: pulisci(resto.replace(DAL, '').replace(/^\((.*)\)$/, '$1')), dal: bl ? breve(trovaData(bl[1])) : null, rimosso: /\brimoss|\bremoved\b/i.test(cat) }));
        return;
      }
      // un titolo sta da solo tra due righe vuote
      if (r && r.length <= 110 && !/^(Citazione|Quote|Note)\s*:?$/i.test(r) && r !== '-' && !righe[i - 1] && !righe[i + 1] && !/^(Aggiornamento|Lista completa)\b/i.test(r)) candidato = categoria(r);
    });
    return unisci(voci);
  }

  function dataLista(t) {
    const righe = t.split('\n');
    const agg = righe.find(r => /\bAggiornamento\b.*\d|\bUpdate on\b/i.test(piano(r)) && trovaData(piano(r)) && !/Comunicato/i.test(r));
    if (agg) return estesa(trovaData(piano(agg)));
    for (const r of righe.slice(0, 40)) { const d = trovaData(piano(r)); if (d && d.g && !/\[char\]/i.test(r)) return estesa(d); }
    return null;
  }

  // testo incollato → [{ nome, data, voci }]. La lista imperiale riportata in fondo a un'altra viene separata.
  function leggi(testo) {
    testo = String(testo || '').replace(/\r\n?/g, '\n');
    const pezzi = [], i = testo.search(/LISTA NERA IMPERIALE|Imperial Black List/i);
    if (i > 0 && /\[char\]/i.test(testo.slice(0, i))) pezzi.push(testo.slice(0, i), testo.slice(i)); else pezzi.push(testo);
    return pezzi.map(t => ({ nome: nomeLista(t), data: dataLista(t), voci: /\[char\]/i.test(t) ? leggiBB(t) : leggiPiano(t) })).filter(l => l.voci.length);
  }

  // ── riconoscimento ──
  let liste = [], indice = new Map();
  const oggi = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  const scaduta = v => !!v.scade && v.scade < oggi();
  const attiva = v => !v.rimosso && !scaduta(v);
  function imposta(l) {
    liste = l || []; indice = new Map();
    liste.forEach(x => x.voci.forEach(v => {
      if (v.tipo !== 'pg' || !attiva(v)) return;
      [v.nome, ...(v.alias || [])].forEach(n => { const k = n.toLowerCase(); if (!indice.has(k)) indice.set(k, []); indice.get(k).push({ lista: x.nome, voce: v }); });
    }));
  }
  // i nomi del gioco sono unici con punti e trattini: il confronto è esatto (Megara_ non è Megara__)
  const cerca = n => indice.get(String(n || '').trim().toLowerCase()) || null;
  function spiega(n) {
    const r = cerca(n);
    return r ? 'Black List — ' + r.map(x => x.lista + ': ' + ([x.voce.categoria, x.voce.motivo].filter(Boolean).join(', ') || 'in lista')).join(' | ') : '';
  }
  async function carica(db) {
    const { data, error } = await db.rpc('black_list');
    if (error) return false;
    imposta(data); return true;
  }

  // mette \u0001nome\u0002 attorno ai nomi in lista scritti senza [char]: nobiltà, gruppi, comandanti, milizia e vecchi resoconti.
  // Si guardano solo i punti dove il gioco scrive un nome, così una parola qualsiasi ("Era", "Rose") non diventa rossa.
  function segna(src) {
    if (!indice.size) return src;
    const parole = s => s.replace(/[^\s,;()\[\]"'“”]+/g, w => {
      if (cerca(w)) return '\u0001' + w + '\u0002';
      if (/\.$/.test(w) && cerca(w.slice(0, -1))) return '\u0001' + w.slice(0, -1) + '\u0002.';
      return w;
    });
    let sezione = '';
    return src.split('\n').map(riga => {
      const p = piano(riga);
      if (/alta nobiltà/i.test(p)) sezione = 'nobilta';
      else if (/^NOTE$/i.test(p)) sezione = 'note';
      else if (/^(Lista di coloro|ARRIVI|PARTENZE|Presenti ma|NUOVI NATI|Gruppi ed eserciti|RAPPORT[OI] )/i.test(p)) sezione = '';
      if (sezione === 'note' || /\[char\]/i.test(riga)) return riga;
      let m = riga.match(/^(.*?avete incontrato\s+)(.+)$/i);
      if (m) return m[1] + m[2].split(/(''[\s\S]*?''|“[^”]*”|"[^"]*")/).map((x, i) => (i % 2 ? x : parole(x))).join('');
      m = riga.match(/^(.*\bcomandato da\s+)(.+?)(\s+-\s.*)?$/i);
      if (m) return m[1] + parole(m[2]) + (m[3] || '');
      m = riga.match(/^(\s*(?:Gruppo(?: Armato)?|Reggimento|Lancia)\s+di\s+)(.+?)(\s+-\s.*)?$/i);
      if (m) return m[1] + parole(m[2]) + (m[3] || '');
      m = riga.match(/^((?:\s|\[[^\]]*\])*)([^\s,\[\]]+)(.*)$/);
      if (m && cerca(m[2]) && (sezione === 'nobilta' || /^\s*(\[[^\]]*\]\s*)*(,|$|\d+\s*PR\b)/i.test(m[3]) || /\d+\s*PR\b/i.test(m[3]))) return m[1] + '\u0001' + m[2] + '\u0002' + m[3];
      return riga;
    }).join('\n');
  }

  const VP_BL = { leggi, imposta, carica, cerca, spiega, segna, attiva, scaduta, liste: () => liste };
  if (typeof module !== 'undefined' && module.exports) module.exports = VP_BL; else radice.VP_BL = VP_BL;
})(typeof window !== 'undefined' ? window : globalThis);
