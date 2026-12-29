// Dati e calcoli in comune fra la pagina delle botteghe e quella del mercato.
// Tutto quello che si inserisce resta nel browser (localStorage).
const $ = id => document.getElementById(id), CHIAVE = 'botteghe.v1';
const ORDINE = ['Aggiunte da te', 'Lette nel gioco', 'Base', 'Apprendista', 'Compagno', 'Esperto', 'Maestro', "Serve un'abilità", 'Serve la guida', 'Solo durante eventi'];
const CAT = { 0: 'Cibo', 1: 'Risorse', 2: 'Utensili', 3: 'Altro (vestiti, armi, accessori)', 4: 'Prodotti di lusso', 6: 'Arredi' };   // come i filtri del gioco
const PARTENZA = { nome: 'Orbetello', quando: '2026-12-29T10:00:00Z', p: Object.fromEntries(MERCI.map(m => [m[0], { o: m[3] }])) };
const base = Object.fromEntries(MERCI.map(m => [m[0], { nome: m[1], cat: m[2] }]));
const senza = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim();
const num = v => { const n = parseFloat(String(v).trim().replace(',', '.')); return isFinite(n) && n >= 0 ? n : null; };
const soldi = n => n == null ? '?' : n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const el = (t, a, ...f) => { const e = document.createElement(t); for (const k in a || {}) if (k in e) e[k] = a[k]; else e.setAttribute(k, a[k]); e.append(...f.filter(x => x != null)); return e; };

// ── Dati salvati ──
let S;
function rileggi() { try { S = pulisci(JSON.parse(localStorage.getItem(CHIAVE) || 'null')); } catch (e) { S = pulisci(null); } }
rileggi();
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
    r.ricette.push({ b: String(x.b).slice(0, 60), l: x.f === 'l' && ORDINE.includes(x.l) ? x.l : 'Aggiunte da te', k: chiave(x.k), q: num(x.q) || 1, m: x.m.filter(Array.isArray).map(m => [chiave(m[0]), num(m[1]) || 1]), t: x.t == null ? null : num(x.t), e: x.e == null ? null : num(x.e), f: x.f === 'l' ? 'l' : 'm', xp: x.xp ? num(x.xp) : undefined, u: String(x.u || '').slice(0, 600), nota: x.nota ? String(x.nota).slice(0, 300) : undefined, x: x.x ? String(x.x).slice(0, 2000) : undefined });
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
// Il gioco scrive anche i plurali («chili di ferro»): si confronta la radice di ogni parola, se indica un oggetto solo.
const radice = n => senza(n).split(' ').map(w => w.replace(/[aeiou]+$/, '').replace(/h$/, '') || w).join(' ');
const perRadice = {};
for (const [n, k] of Object.entries(perNome)) { const r = radice(n); perRadice[r] = r in perRadice && perRadice[r] !== k ? null : k; }
const trova = n => perNome[senza(n)] ?? Object.keys(S.nomi).map(Number).find(k => senza(S.nomi[k]) === senza(n)) ?? perRadice[radice(n)] ?? String(n).trim();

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

const data = q => q && !isNaN(new Date(q)) ? new Date(q).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'data non indicata';

// ── Dati letti dal gioco ──
// Accetta il testo del segnalibro (M merci, O offerte, R ricette, I materiali) oppure la tabella dei prezzi copiata a mano.
function leggi(testo) {
  const righe = String(testo).replace(/\r/g, '').split('\n'), t = righe.findIndex(r => r.startsWith('RK-SEGNALIBRO|BOTTEGHE|')), p = {}, lette = [];
  let c = '', quando = new Date().toISOString(), prezzi = 0;
  if (t >= 0) {
    const s = righe[t].split('|'); c = (s[2] || '').trim().slice(0, 60); if (!isNaN(new Date(s[4]))) quando = s[4];
    for (const r of righe.slice(t + 1)) {
      const x = r.split('|'), k = +x[1];
      if (x[0] === 'R' && x[3]) lette.push({ k: diGioco(x[2], x[3]), q: num(x[1]) || 1, u: (x[4] || '').slice(0, 600), m: [] });
      if (x[0] === 'I' && x[3] && lette.length) lette[lette.length - 1].m.push([diGioco(x[2], x[3]), num(x[1]) || 1]);
      if (!/^\d{1,6}$/.test(x[1] || '')) continue;
      if (x[0] === 'M' && num(x[3]) != null) { p[k] = { o: num(x[3]), i: num(x[2]), v: num(x[4]) }; prezzi++; if (!base[k] && x[5]) S.nomi[k] = x[5].slice(0, 120); }
      if (x[0] === 'O' && p[k] && num(x[2]) != null && num(x[3])) (p[k].f = p[k].f || []).push([num(x[2]), num(x[3])]);
    }
    Object.values(p).forEach(v => v.f && v.f.sort((a, b) => a[0] - b[0]));
  } else {
    const z = righe.join('\t').split('\t').map(x => x.trim()).filter(Boolean), n = x => /^[+-]?\d+([.,]\d+)?$/.test(x || '');
    for (let i = 0; i < z.length - 4; i++) if (!n(z[i]) && n(z[i + 1]) && n(z[i + 2]) && n(z[i + 3]) && n(z[i + 4])) {
      const k = perNome[senza(z[i])]; if (k !== undefined) { p[k] = { o: num(z[i + 2]), i: num(z[i + 1]), v: num(z[i + 4]) }; prezzi++; } i += 4;
    }
    const m = String(testo).match(/benvenuto, [^\n]*, a ([^,(\n]+) \(/); c = m ? m[1].trim() : '';
  }
  const fatte = lette.filter(r => r.m.length);
  if (!prezzi && !fatte.length) return { esito: 'Nel testo non ho trovato né prezzi né ricette.', bene: false };
  const detto = [];
  if (prezzi) {
    c = c || cittaAttiva();
    const prima = S.citta[c] || (c === PARTENZA.nome ? PARTENZA : null), tieni = {};
    // Restano i prezzi scritti a mano di ciò che il mercato non elenca; il testo incollato può essere solo una parte della lista.
    for (const [k, v] of Object.entries(prima ? prima.p : {})) if (!(k in p) && (v.mano || t < 0)) tieni[k] = v;
    S.citta[c] = { quando, p: Object.assign(tieni, p) }; S.attiva = c;
    detto.push('Letti ' + prezzi + ' prezzi di ' + c + '.');
  }
  let bottega = '';
  if (fatte.length) { const e = unisci(fatte); bottega = e.bottega; detto.push(e.testo); }
  if (!salva()) detto.push('Il browser però non permette di salvarli.');
  return { esito: detto.join('\n'), bene: true, bottega, k: fatte.length ? fatte[0].k : undefined };
}
// Prima conta il nome; il numero scritto nell'immagine serve solo quando il nome non basta e la prima parola coincide.
function diGioco(img, n) {
  let k = trova(n); if (typeof k === 'string') k = trova(n.replace(/ *\([^)]*\)$/, '')); if (typeof k === 'number') return k;
  return /^\d{1,6}$/.test(img || '') && base[img] && radice(base[img].nome).split(' ')[0] === radice(n).split(' ')[0] ? +img : k;
}
// Le ricette lette prendono il posto di quelle uguali; energia, ore e livello, che il gioco non mostra, restano quelli che c'erano.
function unisci(lette) {
  const voti = {}, conta = { uguali: 0, diverse: 0, nuove: 0, tue: 0 };
  lette.forEach(r => new Set(RICETTE.filter(x => x.k === r.k).map(x => x.b)).forEach(b => { voti[b] = (voti[b] || 0) + 1; }));
  const bottega = Object.keys(voti).sort((a, b) => voti[b] - voti[a])[0] || 'Bottega letta nel gioco';
  const mat = r => JSON.stringify(r.m.map(m => m.join('×')).sort()), prese = new Set(), coppie = new Map(), tutte = ricette().filter(x => x.b === bottega);
  const abbina = (r, va) => { const x = coppie.has(r) ? null : tutte.find(x => x.k === r.k && !prese.has(x) && va(x)); if (x) { prese.add(x); coppie.set(r, x); } };
  // Prima quelle con gli stessi materiali, così un oggetto con due ricette si abbina a quella giusta.
  lette.forEach(r => abbina(r, x => mat(x) === mat(r))); lette.forEach(r => abbina(r, () => true));
  const fatte = lette.map(r => {
    const x = coppie.get(r), orig = x && (x.x ? RICETTE.find(y => firma(y) === x.x) : RICETTE.includes(x) ? x : null);
    conta[!x ? 'nuove' : mat(x) === mat(r) && x.q === r.q ? 'uguali' : 'diverse']++; if (x && x.f === 'm') conta.tue++;
    return { b: bottega, l: orig ? orig.l : 'Lette nel gioco', k: r.k, q: r.q, m: r.m, t: x ? x.t : null, e: x ? x.e : null, xp: orig ? orig.xp : undefined, f: 'l', u: r.u || (x && x.u) || '', nota: orig ? orig.nota : undefined, x: orig ? firma(orig) : undefined };
  });
  S.ricette = S.ricette.filter(r => !prese.has(r)).concat(fatte);
  return { bottega, testo: bottega + ', ricette lette: ' + lette.length + ' (' + conta.uguali + ' confermate, ' + conta.diverse + ' corrette, ' + conta.nuove + ' nuove).' + (conta.tue ? ' Hanno preso il posto di ' + conta.tue + ' scritte da te.' : '') };
}
