/* App allenamento — tutto locale: i pesi si salvano nel telefono (localStorage) a ogni modifica. */
(() => {
// Se qualcosa impedisce l'avvio, mostra l'errore e un pulsante per ripristinare l'app (i dati salvati non si toccano)
window.addEventListener('error', ev => { try { const m = document.querySelector('#main'); if (!m || m.innerHTML.length > 200) return; m.innerHTML = '<div style="padding:16px;font-family:system-ui"><h2>Qualcosa non è partito</h2><p style="color:#a00;word-break:break-all">' + String(ev.message || ev.error || 'errore').replace(/</g, '&lt;') + '</p><p>Premi Ripristina: svuota la cache dell’app e la ricarica. Allenamenti, routine e video restano al loro posto.</p><button id="ripristina" style="padding:12px 18px;font-size:16px">Ripristina app</button></div>'; const b = document.querySelector('#ripristina'); if (b) b.onclick = () => window.sksReset(); } catch (e) {} });
window.sksReset = async () => { try { if ('serviceWorker' in navigator) { const rs = await navigator.serviceWorker.getRegistrations(); for (const r of rs) await r.unregister(); } if (window.caches) { const ks = await caches.keys(); for (const k of ks) await caches.delete(k); } } catch (e) {} location.href = location.pathname + '?r=' + Date.now(); };
const KEY = 'sks_allenamento_v1', APPV = (document.querySelector('script[src*="app.js"]') || {src: ''}).src.replace(/.*v=/, '') || 'artifact';
const $ = s => document.querySelector(s);
const byId = Object.fromEntries(EX.map(e => [e.id, e]));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const upper = r => { const m = String(r).match(/\d+/g); return m ? +m[m.length - 1] : 0; };
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? 0 : n; };

let DB = {cur: {}, hist: {}, mia: []};
try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && r.cur && r.hist) DB = r; } catch (e) {}
const CUST = ['g1', 'g2', 'g3', 'g4', 'gA', 'mia', 'dom'];
function curExpire(d) {   /* ✓ (dd) e modifiche senza ✓ (cd) piu' vecchie di 7 giorni: Fine mai premuto, tornano promemoria in grigio. Restituisce quante serie ha cambiato */
  const loc = t => new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10), t = new Date(); t.setDate(t.getDate() - 6); const lim = loc(t); let n = 0;
  Object.values(d.cur || {}).forEach(c => (c && Array.isArray(c.sets) ? c.sets : []).forEach(z => { if (z && z.done && z.dd && z.dd < lim) { z.done = false; delete z.dd; if (z.kg || z.reps || z.note) z.old = true; n++; } else if (z && !z.done && !z.old && z.cd && z.cd < lim) { delete z.cd; if (z.kg || z.reps || z.note) z.old = true; n++; } }));
  return n;
}
function fixDB(d) { if (!d.notes || typeof d.notes !== 'object') d.notes = {}; if (!d.noatt || typeof d.noatt !== 'object') d.noatt = {Bilanciere: 1}; /* attrezzi NON disponibili (di base: niente bilanciere libero) */ if (!d.fav || typeof d.fav !== 'object') d.fav = {}; if (!d.seeds || typeof d.seeds !== 'object') d.seeds = {}; if (!Array.isArray(d.sess)) d.sess = []; if (!d.prof || typeof d.prof !== 'object') d.prof = {}; const P0 = d.prof; if (!['m', 'f'].includes(P0.sex)) P0.sex = ''; P0.kg = parseFloat(P0.kg) || 0; P0.h = parseFloat(P0.h) || 0; if (![2.5, 4.5, 5].includes(P0.step)) P0.step = 4.5; /* passo dei pesi: un disco dei piatti (4,5 kg: 4,5 · 9 · 13,5…) */ if (!['iso', 'dyn', ''].includes(P0.abp)) P0.abp = 'iso'; /* addome: preferenza tenute isometriche / in movimento / indifferente */ if (!['ecto', 'meso', 'endo'].includes(P0.tipo)) P0.tipo = ''; if (!['principiante', 'intermedio', 'avanzato'].includes(P0.lvl)) P0.lvl = 'principiante'; if (!['forza', 'massa', 'tonificare'].includes(P0.fin)) P0.fin = 'massa'; if (!Array.isArray(P0.mus)) P0.mus = []; if (!Array.isArray(P0.att)) P0.att = []; /* profilo: genere, peso corporeo, livello, obiettivo, muscoli e attrezzi preferiti */
  if (!d.seeds.bic46) { // i 3 curl del video "STOP doing this for biceps": preferiti e inseriti nel lunedì (una volta sola)
    d.seeds.bic46 = 1; if (!d.rt || typeof d.rt !== 'object') d.rt = {}; if (!Array.isArray(d.rt.g1)) d.rt.g1 = [];
    ['c-curl-dietro', 'c-curl-davanti', 'c-hammer-singolo'].forEach(id => { d.fav[id] = 1; if (!d.rt.g1.some(x => x.e === id)) d.rt.g1.push({e: id, s: 3, r: '10-12', rec: '75 s', obj: 'massa'}); }); } if (!d.hiddenRef || typeof d.hiddenRef !== 'object') d.hiddenRef = {}; if (!d.myv || typeof d.myv !== 'object') d.myv = {}; if (!d.names || typeof d.names !== 'object') d.names = {}; if (!d.rt || typeof d.rt !== 'object') d.rt = {}; CUST.forEach(id => { if (!Array.isArray(d.rt[id])) d.rt[id] = []; });
  { /* un solo profilo per tutti i giorni (prima il Venerdì usava il profilo "giulia" e il Sabato "mia"): storico e pesi si uniscono sotto "io", con una copia di sicurezza in profBk. Vale a ogni avvio: se un altro dispositivo rimasto alla versione vecchia riscrive le chiavi, si riuniscono */
    const H = d.hist && typeof d.hist === 'object' ? d.hist : (d.hist = {}), C = d.cur && typeof d.cur === 'object' ? d.cur : (d.cur = {}), old = k => /^(giulia|mia):/.test(k);
    if (Object.keys(H).some(old) || Object.keys(C).some(old)) {
      const has = c => !!(c && c.sets && c.sets.some(z => z.kg || z.reps || z.done || z.note)), lastD = a => (a || []).reduce((m, h) => h && h.d > m ? h.d : m, ''), pm = d.freqMono && d.freqMono.nat && d.freqMono.nat.c;
      if (pm && typeof pm === 'object') Object.keys(pm).forEach(k => { if (!has(C[k])) C[k] = pm[k]; });   // pesi di scorta della copia mono: tornano al loro posto
      const bk = d.profBk && typeof d.profBk === 'object' ? d.profBk : (d.profBk = {d: new Date().toISOString().slice(0, 10), hist: {}, cur: {}});
      Object.keys(C).filter(old).forEach(k => { const io = 'io:' + k.replace(/^[a-z]+:/, ''); if (has(C[k])) { bk.cur[k] = C[k]; if (!has(C[io]) || lastD(H[k]) > lastD(H[io])) C[io] = C[k]; } delete C[k]; });   // se hanno pesi entrambi vince il profilo con la seduta piu' recente
      Object.keys(H).filter(old).forEach(k => { const io = 'io:' + k.replace(/^[a-z]+:/, ''); bk.hist[k] = H[k]; H[io] = [...(H[io] || []), ...(Array.isArray(H[k]) ? H[k] : [])].sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0); delete H[k]; });
      delete d.freqBk; if (d.freqMono && d.freqMono.nat) d.freqMono.nat = {h: {}, c: {}, cn: {}};   // l'Annulla e le scorte parlavano delle chiavi di prima
    } }
  if (d.seeds.lat125 && !d.seeds.lat125u) { d.seeds.lat125u = 1; /* la lat machine presa larga messa nel mercoledì per errore (v125) si toglie, solo se e' ancora come l'avevo messa */
    for (const id of Object.keys(d.rt)) { const L = d.rt[id], i = Array.isArray(L) ? L.findIndex(x => x && x.e === 'b-lat-larga' && x.s === 3 && x.r === '10-12' && x.rec === '90 s' && Object.keys(x).length === 4) : -1; if (i >= 0) { L.splice(i, 1); break; } } }
  d.seeds.lat125 = 1;
  if (!d.seeds.rope126) { d.seeds.rope126 = 1; /* secondo esercizio del video "Back exercises with cable" nel mercoledì, dopo il face pull: una volta sola, solo se il mercoledì ha già degli esercizi */
    const L = d.rt.g3; if (L.length && !L.some(x => x.e === 'b-corda-alta-petto')) { let i = L.findIndex(x => x.e === 's-facepull'); if (i < 0) { L.forEach((x, k) => { if (/^s-/.test(x.e)) i = k; }); } L.splice(i < 0 ? L.length : i + 1, 0, {e: 'b-corda-alta-petto', s: 3, r: '10-12', rec: '90 s'}); } }
  if (!d.seeds.rd114) { d.seeds.rd114 = 1; d.fav['s-posteriori-pullacross'] = 1; } /* rear delt pull-across dal video Facebook: tra i preferiti (una volta sola) */
  if (!d.seeds.pc136 && !['p-croci-alte', 'p-croci-alte-singolo'].some(id => ((d.cur && d.cur['io:' + id] || {}).sets || []).some(z => z && (z.done || (z.cd && !z.old))))) { d.seeds.pc136 = 1;   /* si aspetta che le croci non abbiano serie aperte (✓ o valori non ancora chiusi con Fine), cosi' finiscono nello storico */
      /* v136: per il pettorale basso, al posto delle croci ai cavi alti la chest press ai cavi dall'alto verso il basso, con le stesse serie, ripetizioni e recupero (anche nella copia mono). Una volta sola */
    const sw = R => Object.values(R && typeof R === 'object' ? R : {}).forEach(L => { if (!Array.isArray(L) || L.some(x => x && x.e === 'p-press-cavi-decl')) return; const x = L.find(y => y && (y.e === 'p-croci-alte' || y.e === 'p-croci-alte-singolo')); if (x) x.e = 'p-press-cavi-decl'; });
    sw(d.rt); sw(d.freqMono && d.freqMono.rt); }
  if (!d.seeds.inc141 && !['p-croci-basse', 'p-croci-basse-singolo'].some(id => ((d.cur && d.cur['io:' + id] || {}).sets || []).some(z => z && (z.done || (z.cd && !z.old))))) { d.seeds.inc141 = 1;   /* v141: nel mercoledi', per il petto alto, la panca inclinata con manubri al posto delle croci ai cavi dal basso verso l'alto, con le stesse serie, ripetizioni e recupero (anche nella copia mono). Una volta sola, dopo il Fine se le croci hanno serie aperte */
    const sw = L => { if (!Array.isArray(L) || L.some(x => x && x.e === 'p-incl-db')) return; const x = L.find(y => y && (y.e === 'p-croci-basse' || y.e === 'p-croci-basse-singolo')); if (x) x.e = 'p-incl-db'; };
    sw(d.rt && d.rt.g3); Object.values(d.freqMono && d.freqMono.rt && typeof d.freqMono.rt === 'object' ? d.freqMono.rt : {}).forEach(sw); }
  if (!d.seeds.ven163 && !['b-lat-ginocchio', 'b-lat-ginocchio-singolo', 'b-lat-maniglie-panca'].some(id => ((d.cur && d.cur['io:' + id] || {}).sets || []).some(z => z && (z.done || (z.cd && !z.old))))) { d.seeds.ven163 = 1;   /* si aspetta che il pulldown non abbia serie aperte */
    /* v163: nel venerdi', al posto del pulldown in ginocchio (stessi muscoli della lat machine presa supina: gran dorsale e bicipiti), il rematore al cavo basso seduto a presa larga neutra per la parte alta interna della schiena (trapezio medio, romboidi), con le stesse serie, ripetizioni e recupero. Una volta sola */
    const KN = ['b-lat-maniglie-panca', 'b-lat-ginocchio', 'b-lat-ginocchio-singolo'], NEW = 'b-row-cavo-larga-neutra';
    const sw = L => { if (!Array.isArray(L) || L.some(x => x && x.e === NEW)) return; const x = L.find(y => y && KN.includes(y.e)); if (x) x.e = NEW; };
    sw(d.rt && d.rt.gA); sw(d.freqMono && d.freqMono.rt && d.freqMono.rt.gA); }
  if (!d.seeds.ven165) { d.seeds.ven165 = 1;   /* v165: il face pull torna nel venerdi', subito dopo il rematore. La v164 l'aveva tolto (seeds.ven164): si rimette solo dove era stato tolto, una volta sola. Valori di prima non salvati: 3 x 15-20, 60 s (leggero dopo il rematore) */
    const add = L => { if (!Array.isArray(L) || L.some(x => x && x.e === 's-facepull')) return; const i = L.findIndex(x => x && x.e === 'b-row-cavo-larga-neutra'); if (i >= 0) L.splice(i + 1, 0, {e: 's-facepull', s: 3, r: '15-20', rec: '60 s'}); };
    if (d.seeds.ven164) { add(d.rt && d.rt.gA); add(d.freqMono && d.freqMono.rt && d.freqMono.rt.gA); } }
  if (!d.seeds.fa161) { d.seeds.fa161 = 1; d.fav['b-lat-maniglie-panca'] = 1; }
  if (!d.seeds.fa181) { d.seeds.fa181 = 1; ['st-prono-t-rotazioni', 'st-prono-mani-ferme-alt', 'st-prono-testa-schiena', 'st-prono-t-rotazioni-alt', 'st-prono-mani-ferme', 'st-prono-tergicristallo'].forEach(id => { d.fav[id] = 1; }); }   /* le sei spalle da prono del reel di Igor Burdin, chieste tra i preferiti */
  if (!d.seeds.fa179) { d.seeds.fa179 = 1; ['st-gomiti-muretto', 'st-porta-petto', 'st-schiena-blocco', 'st-wall-angels-seduto', 'st-w-prono', 'st-affondo-muro', 'st-estensione-prono-bordo'].forEach(id => { d.fav[id] = 1; }); }   /* i sette esercizi contro la gobba del reel di Marco Sergi, chiesti tra i preferiti */
  if (!d.seeds.fa176) { d.seeds.fa176 = 1; ['st-ponte-oscillante', 'st-ragdoll-laterale', 'st-ponte-inverso', 'st-petto-laterale-ginocchio', 'st-90-90-gamba'].forEach(id => { d.fav[id] = 1; }); }   /* i cinque stretching del reel di Angel Franquines, chiesti tra i preferiti */
  if (!d.seeds.fa174) { d.seeds.fa174 = 1; d.fav['b-lat-singolo'] = 1; }   /* lat machine a un braccio, chiesta tra i preferiti (reel di Kiitan Oke) */
  if (!d.seeds.fa173) { d.seeds.fa173 = 1; d.fav['p-pushdown-petto'] = 1; }   /* jackhammer push down (petto basso), chiesto tra i preferiti */
  if (!d.seeds.fa172) { d.seeds.fa172 = 1; d.fav['p-croci-spalle-alto'] = 1; }   /* croci dalle spalle verso l'alto (petto alto), chiesta tra i preferiti */   /* pulldown con due maniglie a presa neutra dal reel di Gymx Lean: tra i preferiti (una volta sola) */
  if (!d.seeds.fa145) { d.seeds.fa145 = 1; d.fav['b-rope-lat-panca'] = 1; }   /* pulldown alla corda seduto su panca dal reel di Marco Antonio Rebucci Filho: tra i preferiti (una volta sola) */
  if (!d.seeds.fa135) { d.seeds.fa135 = 1; ['w-reverse-curl', 'w-wrist-flex-alto', 'w-wrist-ext-spalle'].forEach(id => { d.fav[id] = 1; }); }   /* le tre parti dell'avambraccio dal reel di Tyler Path: tra i preferiti (una volta sola) */
  if (!d.seeds.drv1 && typeof DRIVEV !== 'undefined') { /* video 3D dalla libreria Drive: primo "mio video" di ogni esercizio (una volta sola) */
    d.seeds.drv1 = 1; Object.entries(DRIVEV).forEach(([id, list]) => { const L = d.myv[id] = Array.isArray(d.myv[id]) ? d.myv[id] : []; list.slice().reverse().forEach(([vid, lab]) => { const k = 'drv:' + vid; if (!L.some(x => x.k === k)) L.unshift({t: 'u', k, u: 'https://drive.google.com/file/d/' + vid + '/view', n: '🎬 Video 3D · ' + lab}); }); }); }
  Object.keys(d.hist).forEach(k => { const h = d.hist[k]; if (!Array.isArray(h)) { delete d.hist[k]; return; } const seen = new Set(); d.hist[k] = h.filter(e => { if (!e || !e.d) return false; (e.sets || []).forEach(z => ['kg', 'reps'].forEach(f => { if (typeof z[f] === 'string' && /[.,].*[.,]/.test(z[f])) z[f] = String(num(z[f])); })); const sg = e.d + '|' + JSON.stringify(e.sets || []); if (seen.has(sg)) return false; seen.add(sg); return true; }); });   /* voci identiche (stessa data e stesse serie) salvate due volte */
  { const loc = t => new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10), t = new Date(), oggi = loc(t); t.setDate(t.getDate() - 6); const lim = loc(t);
    if (!d.seeds.dd133) { d.seeds.dd133 = 1; Object.values(d.cur).forEach(c => (c && Array.isArray(c.sets) ? c.sets : []).forEach(z => { if (z && z.done && !z.dd) z.dd = oggi; })); }
    if (!d.seeds.cd133) { d.seeds.cd133 = 1; Object.values(d.cur).forEach(c => (c && Array.isArray(c.sets) ? c.sets : []).forEach(z => { if (z && !z.done && !z.old && !z.cd && (z.kg || z.reps || z.note)) z.cd = oggi; })); }   /* ✓ e modifiche arrivate da versioni senza data: scadono tra una settimana come le altre */
    curExpire(d); }   /* ✓ dimenticate da piu' di una settimana (Fine mai premuto): tornano promemoria */
  if (!d.seeds.old133) { d.seeds.old133 = 1; Object.values(d.cur).forEach(c => (c && Array.isArray(c.sets) ? c.sets : []).forEach(z => { if (z && !z.done && (z.kg || z.reps || z.note)) z.old = true; })); }   /* v133: i valori gia' presenti vengono dalla volta prima */
  delete d.mia;
  if (d.v !== 3) { d.v = 3; d.names = {}; CUST.forEach(id => d.rt[id] = []); }
  return d; }
fixDB(DB); try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {}   // le migrazioni (preferiti, scheda del lunedì) si salvano subito
let saveTimer;
let remote = null, cloudTimer;
function save() {
  Object.keys(DB.cur).forEach(k => { const c = DB.cur[k]; if (!c || !Array.isArray(c.sets)) { delete DB.cur[k]; return; } if (!inAny(k.split(':')[1]) && !c.sets.some(z => z.kg || z.reps || z.done || z.note)) delete DB.cur[k]; });
  DB.ts = Date.now(); if (DB.owner && !SB.choice) sbPend(1);   /* dati di un account: da inviare finche' un push non riesce (vale anche dopo un riavvio) */
  let ok = false;
  try { localStorage.setItem(KEY, JSON.stringify(DB)); ok = true; } catch (e) {}
  if (remote) { clearTimeout(cloudTimer); cloudTimer = setTimeout(pushCloud, 700); ok = true; }
  flash(ok ? '✓ Salvato' : '⚠ Non riesco a salvare: fai un backup');
}
function pushCloud() { remote.set({json: JSON.stringify(DB), ts: DB.ts}).then(() => { SB.pending = false; }).catch(() => { SB.pending = true; flash(navigator.onLine === false ? '📴 Sei offline: salvato sul telefono, lo invio appena torna la rete' : '⚠ Salvataggio online non riuscito: riprovo più tardi'); }); }
const cloudRetry = () => { if (SB.pending && remote && !sbOn()) pushCloud(); };   /* con l'account online ci pensa sbRetry, che prima guarda la copia online */
let lastDay = '';   // giorno dell'ultimo disegno: al ritorno dal background in un giorno nuovo si ridisegna
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; const ch = curExpire(DB); if (ch) { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} }   /* solo sul telefono, senza cambiare DB.ts: i dati online piu' recenti di un altro telefono restano i piu' recenti */
  if ($('#modal').hidden && (ch || (lastDay && lastDay !== today() && !TR.on))) render(true); });   // l'app torna dal background dopo giorni: le ✓ vecchie scadono anche senza ricaricare
window.addEventListener('online', cloudRetry); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cloudRetry(); });
async function initCloud() {
  try {
    if (!window.claude || !window.claude.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return;
    const ref = db.collection('data/users/' + await user.id()).doc('allenamento');
    const snap = await ref.get();
    if (snap.exists) {
      const r = JSON.parse(snap.data().json || 'null');
      if (r && r.cur && r.hist && (r.ts || 0) > (DB.ts || 0)) { DB = fixDB(r); try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} applyLogo(); if ($('#modal').hidden) render(true); }
    }
    remote = ref;
    if ((DB.ts || 0) > 0 && !snap.exists) pushCloud();
  } catch (e) {}
}
/* ---------- account online con Supabase: ogni persona accede con email e password, i dati sono salvati per persona ---------- */
function sbBase(v) { try { if (v === undefined) return +localStorage.getItem('sks_sb_base') || 0; localStorage.setItem('sks_sb_base', String(v || 0)); } catch (e) {} return 0; }   /* ts dell'ultima copia online letta o inviata */
function sbPend(v) { try { if (v === undefined) return localStorage.getItem('sks_sb_pend') === '1'; if (v) localStorage.setItem('sks_sb_pend', '1'); else localStorage.removeItem('sks_sb_pend'); } catch (e) {} return false; }
function sbMerge(r) { Object.entries(r.hist || {}).forEach(([k, a]) => { const H = DB.hist[k] = Array.isArray(DB.hist[k]) ? DB.hist[k] : []; (a || []).forEach(e => { if (!e || !e.d) return; const cs = x => (x.sets || []).map(z => fqCanon(z)), es = cs(e), pre = (x, y) => x.length <= y.length && x.every((q, i) => q === y[i]); const pf = h => pre(es, cs(h)) || pre(cs(h), es), h = H.find(h => h.d === e.d && e.t && h.t === e.t) || H.find(h => h.d === e.d && pf(h)); if (!h) H.push(e); else if (pf(h)) { if (es.length > cs(h).length) { h.sets = e.sets; if ((e.u || 0) > (h.u || 0)) h.u = e.u; } } else if ((e.u || 0) > (h.u || 0)) { h.sets = e.sets; h.u = e.u; } });   /* t = voce creata, u = voce modificata: la stessa voce corretta su un telefono non si duplica, vince la modifica piu' recente */   /* stessa voce (anche allungata da un secondo Fine, o con le chiavi riordinate online): non si duplica, resta la piu' lunga */ H.sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0); });
  (r.sess || []).forEach(s => { if (!s) return; const x = DB.sess.find(x => x.d === s.d && x.pid === s.pid); if (!x) DB.sess.push(s); else ['n', 'tot', 'sd', 'st'].forEach(f => { x[f] = Math.max(x[f] || 0, s[f] || 0); }); }); DB.sess.sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0); DB.ts = Date.now(); }   /* dati del telefono mai inviati e online piu' recenti: si tengono quelli del telefono e si aggiungono sedute e storico dell'altro dispositivo */
const SB = {cfg: window.SKS_CLOUD || {}, client: null, user: null, choice: null, msg: '', last: 0, ready: false};
const sbOn = () => !window.claude && !!(SB.cfg.url && SB.cfg.key);
const SB_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.3/dist/umd/supabase.js';
const freshDB = () => fixDB({cur: {}, hist: {}, rt: {}, names: {}, myv: {}, hiddenRef: {}, notes: {}, fav: {}, seeds: {}, noatt: {Bilanciere: 1}, sess: [], v: 3});
const hasData = d => !!(d && (Object.keys(d.hist || {}).length || (d.sess || []).length));
function sbLoad() { return new Promise((res, rej) => { if (window.supabase && window.supabase.createClient) return res(); const sc = document.createElement('script'); sc.src = SB_LIB; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); }); }
function sbErr(e) { const m = String((e && (e.message || e.error_description)) || e || ''); return /invalid login/i.test(m) ? 'Email o password sbagliate.' : /already registered|already been registered/i.test(m) ? 'Esiste già un account con questa email: tocca “Accedi”.' : /at least 6|password should be/i.test(m) ? 'La password deve avere almeno 6 caratteri.' : /email not confirmed/i.test(m) ? 'Devi prima confermare l’email: apri il link che ti è arrivato, poi tocca “Accedi”.' : /valid email|invalid email/i.test(m) ? 'Controlla l’indirizzo email.' : /fetch|network|failed to/i.test(m) ? 'Connessione assente: riprova quando sei online.' : /rate limit|too many/i.test(m) ? 'Troppi tentativi: aspetta qualche minuto.' : m || 'Errore sconosciuto.'; }
const sbSet = d => { DB = d; try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} };
async function sbFetch() { const {data, error} = await SB.client.from('allenamento').select('data').eq('user_id', SB.user.id).maybeSingle(); if (error) throw error; const r = data && data.data; return r && r.cur && r.hist ? r : null; }
async function sbPush() { if (!SB.client || !SB.user || SB.choice) return; DB.owner = SB.user.id; const t = DB.ts; const {error} = await SB.client.from('allenamento').upsert({user_id: SB.user.id, data: DB, updated_at: new Date().toISOString()}); if (error) throw error; SB.last = Date.now(); sbBase(t); if (DB.ts === t) sbPend(0); }
function sbAfter() { remote = {set: () => sbPush()}; applyLogo(); closeModal(); render(true); if (!profOk() && !DB.prof.later) setTimeout(() => { if ($('#modal').hidden) modal(profHtml(true)); }, 300); }
const sbChoiceHtml = r => `<h2 style="padding-right:44px">☁️ Quali dati vuoi tenere?</h2><p class="vnote">Su questo telefono ci sono già degli allenamenti, e anche il tuo account online ne ha. Scegli quali tenere: gli altri verranno sostituiti.</p>
     <div class="sbar" style="flex-direction:column;align-items:stretch;gap:8px"><button class="primary" data-act="sbkeep" data-w="remote">Quelli online (${pl((r.sess || []).length, 'seduta', 'sedute')}, ${pl(Object.keys(r.hist || {}).length, 'esercizio', 'esercizi')})</button><button class="ghost" data-act="sbkeep" data-w="local">Quelli di questo telefono (${pl((DB.sess || []).length, 'seduta', 'sedute')}, ${pl(Object.keys(DB.hist || {}).length, 'esercizio', 'esercizi')})</button></div>`;
async function sbFresh() { const u = SB.user, was = SB.choice; try { const r = await sbFetch(); if (r && SB.user === u && SB.choice === was) SB.choice = r; } catch (e) {} }   /* se intanto la scelta e' stata fatta o la persona e' uscita, non la si riapre */   /* la copia online puo' essere cambiata da un altro telefono mentre la scelta era rimandata */
async function sbAttach(user, quiet) {
  SB.user = user; SB.choice = null;
  const hp = sbHello(user).catch(() => null), fp = sbFetch(); fp.catch(() => {});   /* le due richieste partono insieme */
  await hp; if (accBlocked()) { remote = null; gateUpdate(); return; }   /* account bloccato: niente dati online (li blocca anche il server), solo la schermata di blocco */
  gateUpdate(); const r = await fp;
  if (DB.owner && DB.owner !== user.id) { sbSet(r ? fixDB(r) : freshDB()); sbPend(0); sbBase(r ? r.ts : 0); }   /* dati di un'altra persona rimasti sul telefono: non si mescolano */
  else if (!DB.owner && r && hasData(DB) && JSON.stringify(r.hist) !== JSON.stringify(DB.hist)) {   /* primo accesso con dati sia sul telefono sia online: decide la persona */
    modal(sbChoiceHtml(r)); SB.choice = r; return;   /* finche' la persona non sceglie, niente push ne' pull automatici */
  }
  else if (DB.owner === user.id && r && ((r.ts || 0) > (DB.ts || 0) || (sbBase() && (r.ts || 0) !== sbBase())) && sbPend()) sbMerge(r);   /* dati del telefono mai inviati e copia online cambiata nel frattempo: si uniscono */
  else if (r && !(DB.owner === user.id && sbPend()) && ((r.ts || 0) > (DB.ts || 0) || !hasData(DB))) { sbSet(fixDB(r)); sbPend(0); sbBase(r.ts); }
  DB.owner = user.id; sbSet(DB);
  if (!r || (DB.ts || 0) > (r.ts || 0)) await sbPush(); else { SB.last = Date.now(); sbPend(0); sbBase(r.ts); }
  if (quiet) { remote = {set: () => sbPush()}; applyLogo(); if ($('#modal').hidden) render(true); } else sbAfter();
}
async function sbPull() { if (!SB.user || SB.choice) return; try { const r = await sbFetch(); if (r && (r.ts || 0) > (DB.ts || 0)) { sbSet(fixDB(r)); sbBase(r.ts); DB.owner = SB.user.id; applyLogo(); if ($('#modal').hidden) render(true); } SB.last = Date.now(); } catch (e) {} }
async function sbInit() {
  if (!sbOn() || SB.client || SB.initing) return; SB.initing = true;
  try {
    GATE.net = 'wait'; gateUpdate();
    await sbLoad();
    SB.client = supabase.createClient(SB.cfg.url, SB.cfg.key, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'sks_sb_auth'}});
    SB.client.auth.onAuthStateChange((ev, session) => { if (ev === 'PASSWORD_RECOVERY') setTimeout(() => modal(sbNewPassHtml()), 200); if (ev === 'SIGNED_OUT') { SB.user = null; remote = null; setTimeout(gateUpdate, 0); } });
    const {data} = await SB.client.auth.getSession();
    const sbRetry = async () => { if (!SB.client || SB.choice || SB.busy) return; SB.busy = true; try { let u = SB.user; if (!u) { const {data} = await SB.client.auth.getSession(); u = data && data.session && data.session.user; } if (u && !SB.choice && (!remote || SB.pending || sbPend())) await sbAttach(u, !($('#modal').hidden === false && $('#sbemail'))); else if (u && document.visibilityState === 'visible') { if (Date.now() - (SB.hello || 0) > 6e5) { try { await sbHello(u); } catch (e) {} if (accBlocked()) remote = null; gateUpdate(); } if (!accBlocked()) await sbPull(); } } catch (e) {} SB.busy = false; };   /* tornando nell'app (al massimo ogni 10 minuti) si ricontrolla se l'account e' stato bloccato */
    SB.retry = sbRetry;
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { gateUpdate(); sbRetry(); } });
    window.addEventListener('online', sbRetry);
    SB.ready = true; SB.initing = false; GATE.net = ''; if (!(data && data.session)) render(true);
    if (data && data.session) await sbAttach(data.session.user);
    else if (gateMode()) gateUpdate();   /* nessun account su questo telefono: si entra solo accedendo */
    else if (!profOk() && !DB.prof.later && !TR.on) modal(profHtml(true));   /* account salvato ma senza rete: l'app si usa e si collega appena torna internet */
  } catch (e) { SB.initing = false; if (!SB.client) { GATE.net = 'fail'; SB.msg = 'Servizio online non raggiungibile: riprova quando sei online.'; } else GATE.net = ''; gateUpdate(); if (!gateMode() && !profOk() && !DB.prof.later && !TR.on && $('#modal').hidden) modal(profHtml(true)); }
}
function sbHtml(first) {
  const u = SB.user;
  if (u) return `<h2 style="padding-right:44px">☁️ Account online</h2>${SB.choice ? '<p class="warn">⚠ Devi ancora scegliere quali dati tenere (telefono o online): finché non scegli, niente viene salvato online. <button class="tlink" data-act="sbchoice">Scegli ora</button></p>' : ''}<p class="vnote">Accesso fatto come <b>${esc(u.email)}</b>. I tuoi dati si salvano online a ogni modifica: li ritrovi su qualsiasi telefono o computer accedendo con la stessa email e password.${SB.last ? ' Ultimo salvataggio online alle ' + new Date(SB.last).toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}) + '.' : ''}</p>
   <div class="sbar" style="padding:8px 0 0"><button class="ghost" data-act="sbsync">🔄 Sincronizza ora</button><button class="ghost danger" data-act="sblogout">Esci (cambia persona)</button></div>
   <p class="vnote">Uscendo, i tuoi dati restano salvati online e vengono tolti da questo telefono, così può accedere un’altra persona.</p>`;
  return `<h2 style="padding-right:44px">${first ? '🔐 Accedi per usare l’app' : '☁️ Account online'}</h2>
   <p class="vnote">${first ? 'Per usare Allenamento SKS serve un account personale (è gratis): crealo con la tua email e una password. ' : ''}Ogni persona ha il suo account: schede, pesi e storico vengono salvati online e li ritrovi su qualsiasi telefono o computer. Se più persone usano lo stesso telefono, una esce e l’altra accede.</p>${first && hasData(DB) ? '<p class="vnote">Gli allenamenti già salvati su questo telefono non si perdono: dopo l’accesso finiscono nel tuo account.</p>' : ''}
   <div class="sbf"><input id="sbemail" type="email" inputmode="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Email"><input id="sbpass" type="password" autocomplete="current-password" placeholder="Password (almeno 6 caratteri)"></div>
   <p class="vnote sbmsg" id="sbmsg">${esc(SB.msg || '')}</p>
   <div class="sbar" style="padding:4px 0 0"><button class="primary" style="width:auto;padding:11px 20px" data-act="sblogin">Accedi</button><button class="ghost" data-act="sbsignup">Crea account</button></div>
   <p style="margin:12px 0 0"><button class="tlink" data-act="sbreset">Password dimenticata?</button></p>`;
}
const sbNewPassHtml = () => `<h2 style="padding-right:44px">🔑 Nuova password</h2><p class="vnote">Scegli la nuova password per il tuo account.</p><div class="sbf"><input id="sbnewpass" type="password" autocomplete="new-password" placeholder="Nuova password (almeno 6 caratteri)"></div><p class="vnote sbmsg" id="sbmsg"></p><div class="sbar"><button class="primary" style="width:auto;padding:11px 20px" data-act="sbnewpass">Salva password</button></div>`;
const sbMsg = t => { SB.msg = t; const m = $('#sbmsg'); if (m) m.textContent = t; };
const sbCred = () => ({email: (($('#sbemail') || {}).value || '').trim(), password: ($('#sbpass') || {}).value || ''});
async function sbAct(a, b) {
  if (!SB.client) { sbMsg('Servizio online non raggiungibile: riprova quando sei online.'); return; }
  if (SB.choice && a === 'sbsync') { await sbFresh(); if (SB.choice) modal(sbChoiceHtml(SB.choice)); return; }   /* prima si sceglie quali dati tenere */
  try {
    if (a === 'sblogin') { const c = sbCred(); if (!c.email || !c.password) return sbMsg('Scrivi email e password.'); sbMsg('Accesso in corso…'); const {data, error} = await SB.client.auth.signInWithPassword(c); if (error) throw error; SB.msg = ''; await sbAttach(data.user); if (!accBlocked()) flash('✓ Accesso fatto: i dati si salvano online'); }
    else if (a === 'sbsignup') { const c = sbCred(); if (!c.email || c.password.length < 6) return sbMsg('Scrivi la tua email e una password di almeno 6 caratteri.'); sbMsg('Creo l’account…'); const {data, error} = await SB.client.auth.signUp({...c, options: {emailRedirectTo: location.origin + location.pathname}}); if (error) throw error; if (data.session) { SB.msg = ''; await sbAttach(data.user); if (!accBlocked()) flash('✓ Account creato'); } else sbMsg('Account creato. Ti ho mandato una email: apri il link di conferma, poi torna qui e tocca “Accedi”.'); }
    else if (a === 'sbreset') { const c = sbCred(); if (!c.email) return sbMsg('Scrivi prima la tua email, poi tocca di nuovo “Password dimenticata?”.'); const {error} = await SB.client.auth.resetPasswordForEmail(c.email, {redirectTo: location.origin + location.pathname}); if (error) throw error; sbMsg('Ti ho mandato una email con il link per scegliere una nuova password.'); }
    else if (a === 'sbnewpass') { const p = ($('#sbnewpass') || {}).value || ''; if (p.length < 6) return sbMsg('Almeno 6 caratteri.'); const {data, error} = await SB.client.auth.updateUser({password: p}); if (error) throw error; closeModal(); flash('✓ Password cambiata'); if (data && data.user && !SB.user) await sbAttach(data.user); }
    else if (a === 'sbkeep') { if (!SB.choice) { closeModal(); return; } if (b.dataset.w === 'remote') { const u = SB.user; await sbFresh(); if (!SB.choice || SB.user !== u) return; }   /* intanto e' entrata un'altra persona: non si sceglie al suo posto */ const r = SB.choice; SB.choice = null; if (b.dataset.w === 'remote' && r) sbSet(fixDB(r)); else DB.ts = Date.now(); DB.owner = SB.user.id; sbSet(DB); let ok = true; try { await sbPush(); SB.pending = false; } catch (e) { ok = false; SB.pending = true; sbPend(1); } sbAfter(); flash(ok ? '✓ Dati sincronizzati' : '📴 Scelta salvata sul telefono: la invio online appena torna la rete'); }   /* se la rete cade, la scelta vale lo stesso e il salvataggio online riprova da solo */
    else if (a === 'sbsync') { await sbPush(); await sbPull(); $('#mbody').innerHTML = sbHtml(false); flash('✓ Sincronizzato'); }
    else if (a === 'sblogout' && SB.choice) ask('Uscire senza scegliere? I dati di questo telefono restano qui e quelli dell’account restano online: non si mescolano.', 'Esci', async () => { try { await SB.client.auth.signOut(); } catch (e) {} SB.choice = null; SB.user = null; remote = null; sbForget(); render(true); gateUpdate(true); flash('Sei uscito: i dati di questo telefono sono rimasti qui'); });   /* i dati del telefono non sono dell'account: niente push e niente cancellazione */
    else if (a === 'sblogout') ask('Uscire dall’account? I tuoi dati restano salvati online e vengono tolti da questo telefono.', 'Esci', async () => { try { await sbPush(); } catch (e) { flash('⚠ Non riesco a salvare online: resta collegato e riprova'); return; } await SB.client.auth.signOut(); SB.user = null; remote = null; sbForget(); sbSet(freshDB()); try { localStorage.removeItem('sks_train'); localStorage.removeItem(LOGO_KEY); } catch (e) {} TR.on = false; applyLogo(); go('home'); gateUpdate(true); });
  } catch (e) { sbMsg(sbErr(e)); }
}
/* ---------- chi puo' usare l'app (v144): serve un account; chi entra puo' usarla subito, l'amministratore puo' bloccarlo e sbloccarlo ---------- */
const ACC_KEY = 'sks_acc', ACC_DAYS = 7;   /* ultimo controllo dal server, per telefono; senza rete per piu' di ACC_DAYS giorni l'app chiede di collegarsi */
let ACC = (() => { try { return JSON.parse(localStorage.getItem(ACC_KEY)) || {}; } catch (e) { return {}; } })();
const accSave = () => { try { localStorage.setItem(ACC_KEY, JSON.stringify(ACC)); } catch (e) {} };
const sbStoredUser = () => { try { const s = JSON.parse(localStorage.getItem('sks_sb_auth')); return (s && s.user && s.user.id) ? s.user : null; } catch (e) { return null; } };   /* la sessione salvata dalla libreria resta anche senza rete (il token si rinnova quando torna) */
const sbForget = () => { try { localStorage.removeItem('sks_sb_auth'); } catch (e) {} ACC = {}; accSave(); };
const accUser = () => SB.user || sbStoredUser();
const accBlocked = () => { const u = accUser(); return !!(u && ACC.uid === u.id && ACC.b); };
const isAdmin = () => !!(SB.user && ACC.uid === SB.user.id && ACC.a && !ACC.b);
async function sbHello(user) {   /* il server segna l'ultimo uso e dice se l'account e' bloccato o e' l'amministratore */
  const {data, error} = await SB.client.rpc('sks_hello');
  if (error) { if (!/fetch|network|failed to|load failed/i.test(String(error.message || error)) && ACC.uid === user.id) { ACC.t = Date.now(); accSave(); } throw error; }   /* il server ha risposto (anche con un errore suo): la rete c'e', quindi niente “Collegati a internet” */
  if (!data || data.anon || !SB.user || SB.user.id !== user.id) return null;   /* intanto e' uscito o e' entrato un altro: la risposta non vale */
  ACC = {uid: user.id, b: !!data.blocked, a: !!data.admin, t: Date.now()}; accSave(); SB.hello = Date.now(); return ACC;
}
const GATE = {key: '', net: ''};   /* net: 'wait' libreria online in caricamento, 'fail' non raggiungibile */
function gateMode() {
  if (!sbOn()) return '';
  const u = accUser(); if (!u) return 'login';
  if (ACC.uid === u.id && ACC.b) return 'blocked';
  if (ACC.uid === u.id && !ACC.a && ACC.t && Date.now() - ACC.t > ACC_DAYS * 864e5) return 'stale';
  return '';
}
function gateHtml(m) {
  const u = accUser() || {};
  if (m === 'blocked') return `<h2>⛔ Accesso non disponibile</h2><p>L’account <b>${esc(u.email || '')}</b> è stato disattivato da chi gestisce l’app: da qui non puoi più usarla né vedere i dati salvati online.</p><p class="vnote">Se pensi che sia un errore, chiedi a chi ti ha mandato l’app. Se viene riattivato ritrovi tutto com’era: tocca “Riprova”.</p>
   <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:11px 20px" data-act="gretry">🔄 Riprova</button><button class="ghost" data-act="gout">Esci (usa un altro account)</button></div><p class="vnote sbmsg" id="gmsg"></p>`;
  if (m === 'stale') return `<h2>📶 Collegati a internet</h2><p>Da più di ${ACC_DAYS} giorni l’app non riesce a controllare il tuo account <b>${esc(u.email || '')}</b>. Accendi i dati o il Wi-Fi e tocca “Riprova”: i tuoi allenamenti sono al sicuro su questo telefono.</p>
   <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:11px 20px" data-act="gretry">🔄 Riprova</button></div><p class="vnote sbmsg" id="gmsg"></p>`;
  if (GATE.net === 'fail') return `<h2>🔐 Accedi per usare l’app</h2><p>Per usare Allenamento SKS serve un account personale (è gratis). Per accedere la prima volta serve internet: accendi i dati o il Wi-Fi e tocca “Riprova”.</p>${hasData(DB) ? '<p class="vnote">Gli allenamenti già salvati su questo telefono non si perdono: dopo l’accesso finiscono nel tuo account.</p>' : ''}
   <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:11px 20px" data-act="gretry">🔄 Riprova</button></div><p class="vnote sbmsg" id="gmsg"></p>`;
  return sbHtml(true);
}
const OWNER = '<p class="owner">© <b>Allenamento SKS</b> — Proprietà riservata di Ferdinando Lonardo</p>';   /* v168: ben visibile in Home, in cima alle impostazioni e nella schermata di accesso (oltre che nei Crediti) */
const GLOGO = '<div class="glogo"><span class="logo"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M6.5 12h11M4 8v8M20 8v8M1.8 10v4M22.2 10v4"/></svg></span><b>Allenamento SKS</b></div>';
function gateUpdate(force) {
  const g = $('#gate'); if (!g) return; const m = gateMode();
  if (!m) { if (!g.hidden) { g.hidden = true; $('#gbody').innerHTML = ''; document.body.classList.remove('gated'); } GATE.key = ''; return; }
  const key = m + '|' + (m === 'login' ? GATE.net + (SB.client ? 1 : 0) : (accUser() || {}).id);
  if (!force && !g.hidden && GATE.key === key) return;   /* stessa schermata: non si cancella quello che la persona sta scrivendo */
  const keep = ['sbemail', 'sbpass'].map(id => ($('#gbody #' + id) || {}).value);
  GATE.key = key; $('#gbody').innerHTML = GLOGO + gateHtml(m) + OWNER;
  ['sbemail', 'sbpass'].forEach((id, i) => { const x = $('#gbody #' + id); if (x && keep[i]) x.value = keep[i]; });
  if (m === 'login' && !SB.client && GATE.net !== 'fail') { const x = $('#gbody #sbmsg'); if (x && !x.textContent) x.textContent = 'Collegamento al servizio online…'; }
  if (g.hidden) { MSTACK.length = 0; if (!$('#modal').hidden) closeModal(); g.hidden = false; document.body.classList.add('gated'); g.scrollTop = 0; }
}
async function gateRetry() {
  const msg = t => { const x = $('#gmsg') || $('#gbody #sbmsg'); if (x) x.textContent = t; };
  msg('Controllo…');
  if (!SB.client) { SB.msg = ''; await sbInit(); gateUpdate(true); if (!SB.client) msg('Ancora nessuna connessione: riprova tra poco.'); return; }
  try { let u = SB.user; if (!u) { const {data, error} = await SB.client.auth.getSession(); if (error) throw error; u = data && data.session && data.session.user; }
    if (!u) { gateUpdate(true); return; }
    SB.busy = true; try { await sbAttach(u, true); } finally { SB.busy = false; }
  } catch (e) { gateUpdate(); msg(sbErr(e)); return; }
  const m = gateMode(); gateUpdate(true);
  if (m === 'blocked') msg('L’account è ancora disattivato.'); else if (m === 'stale') msg('Ancora nessuna connessione: riprova tra poco.'); else if (!m) flash('✓ Bentornato');
}
function gateOut() {
  ask('Uscire da questo account? I suoi allenamenti vengono tolti da questo telefono; poi puoi accedere con un altro account.', 'Esci', async () => {
    try { if (SB.client) await SB.client.auth.signOut({scope: 'local'}); } catch (e) {}
    SB.user = null; SB.choice = null; remote = null; sbForget(); sbSet(freshDB()); try { localStorage.removeItem('sks_train'); localStorage.removeItem(LOGO_KEY); } catch (e) {} TR.on = false; applyLogo(); go('home'); gateUpdate(true);
  });
}
/* pannello dell'amministratore (Impostazioni → Chi usa l'app) */
const ADM = {list: null, err: ''};
const admWhen = iso => { const d = new Date(iso); if (isNaN(d)) return ''; const t = d.toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}), k = x => x.toDateString(), y = new Date(Date.now() - 864e5); return k(d) === k(new Date()) ? 'oggi alle ' + t : k(d) === k(y) ? 'ieri alle ' + t : d.toLocaleDateString('it-IT', {day: 'numeric', month: 'short', year: 'numeric'}); };
const admDay = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('it-IT', {day: 'numeric', month: 'short', year: 'numeric'}); };
function admHtml() {
  const L = ADM.list;
  const head = `<h2 class="admhead" style="padding-right:44px">👥 Chi usa l’app</h2><p class="vnote">Per usare l’app ognuno deve creare un account, e può usarla subito. Se blocchi un account, appena quella persona apre l’app (o ci torna) vede solo “Accesso non disponibile” e non può più leggere né salvare i suoi dati online. Puoi sbloccarlo quando vuoi: ritrova tutto com’era.</p>`;
  if (!L) return head + (ADM.err ? `<p class="warn">⚠ ${esc(ADM.err)}</p><p><button class="ghost" data-act="admopen">🔄 Riprova</button></p>` : '<p class="vnote">Carico l’elenco…</p>');
  const off = L.filter(x => x.blocked).length;
  return head + (ADM.err ? `<p class="warn">⚠ ${esc(ADM.err)}</p>` : '') + `<p class="vnote"><b>${pl(L.length, 'account', 'account')}</b> · ${L.length - off} ${L.length - off === 1 ? 'attivo' : 'attivi'} · ${off} ${off === 1 ? 'bloccato' : 'bloccati'} <button class="tlink" data-act="admopen">🔄 Aggiorna</button></p>`
    + L.map(x => `<div class="card admrow${x.blocked ? ' off' : ''}"><div class="admt"><b>${esc(x.email || '(senza email)')}</b>
      <small>${x.admin ? '👑 Tu, amministratore · ' : ''}account creato il ${admDay(x.created_at)}${x.last_seen ? ' · ultimo uso ' + admWhen(x.last_seen) : ''}</small>
      <small>${x.sess ? pl(x.sess, 'seduta salvata', 'sedute salvate') + (x.last_w ? ', l’ultima il ' + fmtD(x.last_w) : '') : 'Nessuna seduta salvata'}</small>
      ${x.blocked ? '<small class="admoff">⛔ Bloccato: non può usare l’app</small>' : ''}</div>
      ${x.admin ? '' : `<button class="${x.blocked ? 'primary' : 'ghost danger'}" data-act="admset" data-u="${esc(x.user_id)}" data-b="${x.blocked ? 0 : 1}" data-e="${esc(x.email || '')}">${x.blocked ? '✓ Sblocca' : '⛔ Blocca'}</button>`}</div>`).join('');
}
const admPaint = () => { if ($('#mbody .admhead')) { const y = $('.sheet').scrollTop; $('#mbody').innerHTML = admHtml(); $('.sheet').scrollTop = y; } };
async function admOpen() {
  if (!$('#mbody .admhead')) { ADM.err = ''; modal(admHtml(), !$('#modal').hidden); }
  ADM.err = ''; admPaint();
  try { if (!SB.client || !SB.user) throw new Error('Servizio online non raggiungibile: riprova quando sei online.'); const {data, error} = await SB.client.rpc('sks_admin_list'); if (error) throw error; ADM.list = data || []; } catch (e) { ADM.err = sbErr(e); }
  admPaint();
}
async function admSet(uid, blk) {
  try { const {error} = await SB.client.rpc('sks_admin_set', {uid, blk: !!blk}); if (error) throw error; flash(blk ? '⛔ Account bloccato' : '✓ Account sbloccato'); }
  catch (e) { flash('⚠ ' + sbErr(e)); }
  await admOpen();
}
function flash(t) { const s = $('#saved'); s.textContent = t; s.classList.add('on'); clearTimeout(saveTimer); saveTimer = setTimeout(() => { s.classList.remove('on'); saveTimer = setTimeout(() => { s.textContent = ''; }, 400); }, 2200); }

const FIN = {forza: 'Forza', massa: 'Massa', tonificare: 'Tonificare'};
// serie (n), intervallo serie, ripetizioni, recupero, % del massimale (p = valore medio), ripetizioni in riserva
const PRESC = {
  comp: {forza: {s: 4, sr: '4-5', r: '3-5', rec: '3 min', pct: '85-90%', p: .87, rir: '1-2'}, massa: {s: 4, sr: '3-4', r: '6-10', rec: '90-120 s', pct: '70-80%', p: .75, rir: '1-2'}, tonificare: {s: 3, sr: '2-3', r: '12-15', rec: '60 s', pct: '55-65%', p: .6, rir: '2-3'}},
  semi: {massa: {s: 3, sr: '3-4', r: '8-12', rec: '90 s', pct: '65-75%', p: .7, rir: '1-2'}, tonificare: {s: 3, sr: '2-3', r: '12-15', rec: '45-60 s', pct: '50-60%', p: .55, rir: '2-3'}},
  iso: {forza: {s: 4, sr: '3-4', r: '5-8', rec: '2-3 min', pct: '80-85%', p: .82, rir: '1-2'}, massa: {s: 3, sr: '3-4', r: '10-15', rec: '60-90 s', pct: '60-70%', p: .65, rir: '0-2'}, tonificare: {s: 3, sr: '2-3', r: '15-20', rec: '30-45 s', pct: '40-55%', p: .48, rir: '2-3'}},
  pol: {massa: {s: 4, sr: '4', r: '10-15', rec: '60 s', pct: '60-70%', p: .65, rir: '0-2'}, tonificare: {s: 3, sr: '3', r: '15-20', rec: '30-45 s', pct: '40-55%', p: .48, rir: '2-3'}},
  core: {tonificare: {s: 3, sr: '3', r: '12-20', rec: '30-45 s', pct: 'solo corpo libero o carico leggero', p: 0, rir: '2-3'}, massa: {s: 3, sr: '3-4', r: '8-12', rec: '60-90 s', pct: 'carico medio', p: 0, rir: '1-2'}}
};
const presOf = (ex, f) => { if (ex.tipo === 'str') return {s: ex.sets || 2, sr: String(ex.sets || 2), r: ex.dose, rec: ex.rec || '15 s', pct: '', p: 0, rir: ''};   /* stretching: sempre la sua dose, qualunque obiettivo */
  const p = (PRESC[ex.tipo] || PRESC.iso)[f] || null; return p && ex.isom ? Object.assign({}, p, {r: ex.hold || '30-45 s'}) : p; };   /* isometria: le “ripetizioni” sono secondi di tenuta */
// massimale stimato (formula di Epley) dalle serie che hai già registrato
function est1RM(id) {
  let best = 0;
  Object.entries(DB.hist).forEach(([k, arr]) => { if (k.split(':')[1] !== id) return; arr.forEach(h => (h.sets || []).forEach(st => { const kg = num(st.kg), r = num(st.reps); if (kg > 0 && r >= 1 && r <= 12) best = Math.max(best, kg * (1 + r / 30)); })); });
  return best || null;
}
function pesoTxt(ex, f) {
  const p = presOf(ex, f); if (!p) return '';
  const rir = ex.isom ? `${p.rir} secondi di margine` : `${p.rir} ripetizioni in riserva`;
  const car = (/^carico/i.test(p.pct) ? p.pct : 'carico: ' + p.pct) + '; ' + rir;
  if (ex.str) return ex.isom ? 'nessun peso: allunga fino a una tensione piacevole, mai fino al dolore; respira lento e non rimbalzare' : 'nessun peso: movimento lento e controllato, senza forzare';
  if (ex.a === 'Reformer') return `molle ${ex.molle || 'medie'}; ${rir}`;   /* al reformer il carico sono le molle, non i chili */
  if (ex.a === 'Corpo libero') return p.p ? `corpo libero: scegli la variante (assistita, con zavorra o inclinazione) che ti lascia ${rir}` : car;
  const e = est1RM(ex.id);
  if (e && p.p) { const raw = e * p.p, st = ex.a === 'Manubri' ? (raw <= 10 ? 1 : 2) : kgStep(), kg = Math.max(st, Math.round(raw / st) * st); return `peso indicativo ≈ ${fmtKg(kg)} kg (${p.pct} del tuo massimale stimato)`; }
  const sk = startKg(ex, f); if (sk && p.p) return `peso di partenza consigliato ≈ ${fmtKg(sk.kg)} kg${sk.unit ? ' ' + sk.unit : ''} (dal tuo profilo${sk.cue ? ', ' + sk.cue : ''}); tieni ${rir} e aumenta quando chiudi tutte le serie`;
  if (p.p) return `peso: ${p.pct} del tuo massimale (se non lo conosci, scegli un carico che ti lasci ${rir})`;
  return car;
}
/* ---------- profilo: genere, peso corporeo, livello, obiettivo, muscoli e attrezzi preferiti ---------- */
const LVL = {principiante: 'Principiante', intermedio: 'Intermedio', avanzato: 'Avanzato'};
const kgStep = () => (DB.prof && [2.5, 4.5, 5].includes(DB.prof.step)) ? DB.prof.step : 4.5;   /* passo dei pesi: i piatti partono da 4,5 kg e salgono di 4,5 ogni volta */
const fmtKg = v => String(Math.round(v * 100) / 100).replace('.', ',');
const pl = (n, s1, s2) => n + ' ' + (n === 1 ? s1 : s2);   // singolare / plurale
const trunc = (t, n) => t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
const profOk = () => !!(DB.prof && DB.prof.done);
const profMus = () => (DB.prof && DB.prof.mus || []).filter(g => GRUPPI[g]);
const profAtt = () => (DB.prof && DB.prof.att || []).filter(a => ATT_AV().includes(a));
const ABP = {iso: 'Tenute (isometria)', dyn: 'In movimento', '': 'Indifferente'};
const abPref = () => (DB.prof && DB.prof.abp !== undefined) ? DB.prof.abp : 'iso';
const abBonus = (e, pref, n) => e.g !== 'addome' ? 0 : (pref === 'iso' && e.isom) || (pref === 'dyn' && !e.isom) ? n : 0;   /* bonus secondo la preferenza addome */
const profFin = () => (DB.prof && FIN[DB.prof.fin]) ? DB.prof.fin : 'massa';
const TIPO = {ecto: 'Longilineo (ectomorfo)', meso: 'Atletico (mesomorfo)', endo: 'Robusto (endomorfo)'};
const TIPO_D = {ecto: 'esile, polsi e caviglie sottili, spalle strette, fatica a mettere peso e muscolo', meso: 'spalle larghe e vita stretta, muscolo che cresce facilmente, struttura media', endo: 'ossatura larga, fianchi e tronco ampi, tende ad accumulare grasso con facilità'};
const BMI_T = {ecto: [19.5, 22], meso: [21.5, 24], endo: [23, 25.5], '': [20.5, 24]};   // indice di massa corporea di forma per tipo di fisico (uomo; donna −1)
// peso forma per altezza, genere e tipo di fisico (stima: l'indice non distingue muscolo e grasso, chi ha molta massa muscolare può stare sopra)
function pesoForma(h, sex, tipo, kg) {
  if (!h) return null; const hm = h / 100, t = BMI_T[tipo] || BMI_T[''], d = sex === 'f' ? 1 : 0;
  const lo = (t[0] - d) * hm * hm, hi = (t[1] - d) * hm * hm, mid = (lo + hi) / 2, bmi = kg ? kg / (hm * hm) : null;
  return {lo: Math.round(lo), hi: Math.round(hi), mid: Math.round(mid), bmi: bmi && Math.round(bmi * 10) / 10, diff: kg ? Math.round(kg - mid) : null, over: kg ? kg > hi : false, under: kg ? kg < lo : false};
}
const pfTxt = () => { const P = DB.prof, f = pesoForma(P.h, P.sex, P.tipo, P.kg); if (!f) return ''; return `Peso forma per ${P.h} cm${P.tipo ? ', fisico ' + TIPO[P.tipo].split(' (')[0].toLowerCase() : ''}: <b>${f.lo}-${f.hi} kg</b> (ideale ~${f.mid} kg)${f.bmi ? ` · il tuo indice di massa corporea è ${String(f.bmi).replace('.', ',')}: ${f.over ? `sei circa ${f.diff} kg sopra` : f.under ? `sei circa ${-f.diff} kg sotto` : 'sei nel tuo peso forma'}` : ''}.`; };
const profTxt = () => { const P = DB.prof; if (!profOk()) return ''; return [P.sex === 'f' ? 'donna' : P.sex === 'm' ? 'uomo' : '', P.h ? P.h + ' cm' : '', P.kg ? fmtKg(P.kg) + ' kg' : '', P.tipo ? TIPO[P.tipo].split(' (')[0].toLowerCase() : '', LVL[P.lvl].toLowerCase(), 'obiettivo ' + FIN[P.fin].toLowerCase(), profMus().length ? profMus().map(gName).join(' + ') : 'tutti i muscoli', profAtt().length ? profAtt().join(', ') : 'tutti gli attrezzi'].filter(Boolean).join(' · '); };
// peso di partenza: frazione del peso corporeo per schema di movimento (uomo, livello intermedio, 8-12 ripetizioni), corretta per genere, livello e obiettivo. Rack con rapporto 1:1 sui cavi: il numero sul pacco pesi è il carico vero.
const START_C = [[/crunch.*cavo|cavigliera/i, .3], [/trazion|pull-?up|\bchin|\bdip|parallele|plank|crunch inverso|leg raise|toes|mountain|bicycle|sit-?up|hollow|dead bug|bird|superman|flutter|scissor|v-?up|hanging|gambe alla sbarra/i, 0],
  [/pullover|braccia tese/i, .25], [/\bcroci\b|\bfly\b|\bpec\b/i, .12], [/alzate|laterali|frontali|face pull|rear|posterior|reverse fly|aperture|pull-?across/i, .07], [/curl.*pols|\bpols[io]\b|wrist|farmer|reverse curl/i, .15], [/curl|hammer|martello|bicip/i, .12],
  [/panca presa stretta|close.?grip/i, .5], [/panca piana|chest press.*smith|floor press/i, .55], [/panca inclinata|incl/i, .45], [/panca declinata|decl/i, .5], [/chest press|spinta.*petto|press.*petto|jammer press/i, .3],
  [/affond|bulgar|split|step/i, .2], [/goblet/i, .35], [/squat|hack|pressa|leg press/i, .6], [/stacco|rdl|rumeno|hip thrust|good morning/i, .6], [/leg extension|leg curl|calf|polpacc/i, .3], [/pull-?through|kickback|abduz|adduz|glute|ponte/i, .2],
  [/military|shoulder press|press con manubri|arnold|press.*spalle|press.*jammer/i, .3], [/upright/i, .2],
  [/lat machine|pulldown|pull-?down/i, .5], [/rematore|row|pulley|tirata/i, .45], [/shrug|scrollate/i, .5],
  [/pushdown|french|estensioni|overhead|kickback|tricip|skull/i, .2],
  [/pallof|woodchop|russian|side bend|twist|rotaz/i, .12]];
function startKg(ex, f) {
  const P = DB.prof; if (!profOk() || !P.kg || !ex || ex.a === 'Corpo libero') return null;
  let c = null; for (const [re, v] of START_C) if (re.test(ex.n)) { c = v; break; }
  if (c === null) c = ex.tipo === 'comp' ? .4 : ex.tipo === 'semi' ? .25 : ex.g === 'addome' ? .1 : .12;
  if (!c) return null;
  const ff = f || profFin(), okF = g => presOf(ex, g) && (!ex.fin || ex.fin.includes(g)), fe = okF(ff) ? ff : okF('massa') ? 'massa' : okF('tonificare') ? 'tonificare' : ff;   /* obiettivo davvero previsto per questo esercizio (un isolamento non ha la riga Forza) */
  const sex = P.sex === 'f' ? .6 : 1, lvl = {principiante: .8, intermedio: 1, avanzato: 1.3}[P.lvl] || .8, fin = {forza: 1.2, massa: 1, tonificare: .75}[fe] || 1;
  let kg = P.kg * c * sex * lvl * fin, unit = '', cue = '';
  if (ex.one) kg *= .5;   /* un braccio / una gamba */
  if (ex.a === 'Manubri' && !ex.one && !/\bmanubrio\b/i.test(ex.n)) { kg *= .5; unit = 'per manubrio'; }   /* "con manubrio" (singolare) = un solo manubrio a due mani */
  if (ex.a === 'Jammer' && !ex.one) { kg *= .5; unit = 'per lato'; }
  if (ex.a === 'Cavi') { if (ex.due) { kg *= .5; unit = 'per cavo'; } cue = 'rapporto 1:1: il numero sul pacco pesi è il carico vero'; }
  if (/smith/i.test(ex.a) || /smith/i.test(ex.n)) cue = 'compresa la slitta della Smith (10-15 kg)';
  const step = ex.a === 'Manubri' ? (kg <= 10 ? 1 : 2) : kgStep(); kg = Math.max(step, Math.round(kg / step) * step); kg = Math.round(kg * 100) / 100;
  return {kg, unit, cue};
}
const startLine = (ex, k, f) => { if (lastHist(k)) return ''; const sk = startKg(ex, f); if (!sk) return profOk() ? '' : `<div class="last">🎯 Compila il <button class="tlink" data-act="profopen">profilo</button> (genere, peso, livello) per avere i pesi di partenza consigliati.</div>`; return `<div class="hint start">🎯 Peso di partenza consigliato: <b>${fmtKg(sk.kg)} kg</b>${sk.unit ? ' ' + sk.unit : ''} <small>(dal tuo profilo${sk.cue ? ' · ' + sk.cue : ''})</small> <button class="ghost" data-act="usekg" data-k="${k}" data-kg="${sk.kg}">Usa ${fmtKg(sk.kg)} kg</button></div>`; };
const startTxt = (ex, f) => { const sk = startKg(ex, f); return sk ? ` · ~${fmtKg(sk.kg)} kg${sk.unit ? ' ' + sk.unit : ''}` : ''; };
function profHtml(first) {
  const P = DB.prof, chip2 = (t, v, on, l) => `<button class="chip ${on ? 'on' : ''}" data-act="pfchip" data-t="${t}" data-v="${esc(v)}">${esc(l)}</button>`;
  return `<h2 style="padding-right:44px">${first ? '👋 Benvenuto! Dimmi di te' : '👤 Il mio profilo'}</h2>
   <p class="vnote">${first ? 'Prima di cominciare, poche domande: ' : ''}con queste informazioni le proposte, i programmi pronti e i consigli in Home tengono conto di te, e per ogni esercizio ti indico un peso di partenza.</p>
   <h3>Genere</h3><div class="chips wrap">${chip2('sex', 'm', P.sex === 'm', 'Uomo')}${chip2('sex', 'f', P.sex === 'f', 'Donna')}</div>
   <h3>Altezza e peso</h3><div class="pfkg"><input id="pfh" inputmode="numeric" value="${P.h || ''}" placeholder="es. 175" maxlength="3" aria-label="Altezza in cm"><span>cm</span><input id="pfkg" inputmode="decimal" value="${P.kg || ''}" placeholder="es. 75" maxlength="5" aria-label="Peso corporeo in kg"><span>kg</span><small>il peso serve per i pesi di partenza (il tuo rack ha un rapporto 1:1 sui cavi: il numero sul pacco pesi è il carico che sollevi davvero); con l’altezza calcolo il peso forma.</small></div>
   <h3>Peso dei dischi (passo dei +/−)</h3><div class="chips wrap">${[4.5, 2.5, 5].map(v => chip2('step', String(v), kgStep() === v, fmtKg(v) + ' kg')).join('')}</div>
   <p class="vnote">Di quanto salgono i kg quando tocchi + o −: i piatti del tuo rack partono da 4,5 kg e salgono di 4,5 (4,5 · 9 · 13,5 · 18…). Cambialo se i tuoi dischi sono diversi.</p>
   <h3>Tipo di fisico</h3><div class="chips wrap">${Object.entries(TIPO).map(([k, v]) => chip2('tipo', k, P.tipo === k, v)).join('')}</div>
   <p class="vnote">${P.tipo ? TIPO[P.tipo] + ': ' + TIPO_D[P.tipo] + '.' : 'Scegli quello che ti somiglia di più: ' + Object.entries(TIPO_D).map(([k, v]) => TIPO[k].split(' (')[0].toLowerCase() + ' = ' + v.split(',')[0]).join('; ') + '.'}</p>
   ${P.h ? `<div class="pfbox">${pfTxt()}<div class="pftab">${[160, 165, 170, 175, 180, 185, 190, 195].map(h => { const f = pesoForma(h, P.sex, P.tipo, 0); return `<span class="${Math.abs(h - P.h) <= 2 ? 'me' : ''}"><b>${h} cm</b>${f.lo}-${f.hi} kg</span>`; }).join('')}</div><small>Stima dall’indice di massa corporea per genere e tipo di fisico: non distingue muscolo e grasso, quindi chi ha molta massa muscolare sta bene anche qualche chilo sopra. Vale come riferimento, non come diagnosi.</small></div>` : '<p class="vnote">Scrivi l’altezza per vedere il tuo peso forma in base al tipo di fisico.</p>'}
   <h3>Livello</h3><div class="chips wrap">${Object.entries(LVL).map(([k, v]) => chip2('lvl', k, P.lvl === k, v)).join('')}</div>
   <p class="vnote">Principiante: meno di 6 mesi di pesi con regolarità. Intermedio: 6 mesi - 2 anni. Avanzato: oltre.</p>
   <h3>Obiettivo</h3><div class="chips wrap">${Object.entries(FIN).map(([k, v]) => chip2('fin', k, P.fin === k, v)).join('')}</div>
   <p class="vnote">${P.fin === 'forza' ? 'Forza: poche ripetizioni (3-5) pesanti, recuperi lunghi.' : P.fin === 'tonificare' ? 'Tonificare: 12-20 ripetizioni, recuperi brevi, tanti cavi.' : 'Massa: 6-12 ripetizioni, recuperi medi, carichi progressivi.'}</p>
   <h3>Addome: come preferisci allenarlo</h3><div class="chips wrap">${Object.entries(ABP).map(([k, v]) => chip2('abp', k, abPref() === k, v)).join('')}</div>
   <p class="vnote">${abPref() === 'iso' ? 'Tenute: plank e varianti, hollow, Pallof hold, L-sit… vengono proposte per prime; gli esercizi in movimento restano disponibili.' : abPref() === 'dyn' ? 'In movimento: crunch, sollevamenti gambe, rotazioni ai cavi vengono proposti per primi.' : 'Nessuna preferenza: tenute ed esercizi in movimento alla pari.'}</p>
   <h3>Attrezzi che preferisci</h3><div class="chips wrap">${chip2('att', '', !profAtt().length, attAllLbl())}${ATT_AV().map(a => chip2('att', a, profAtt().includes(a), a === 'Panca' ? attLabel(a) : a)).join('')}</div>
   <p class="vnote">Gli esercizi con questi attrezzi vengono proposti per primi; gli altri restano disponibili. Quelli che non hai proprio li spegni in ⚙ Impostazioni → Attrezzi disponibili.</p>
   <h3>Muscoli su cui vuoi concentrarti</h3><div class="chips wrap">${chip2('mus', '', !profMus().length, 'Tutto il corpo')}${Object.entries(GRUPPI).map(([k, v]) => chip2('mus', k, profMus().includes(k), v)).join('')}</div>
   <p class="vnote">Proposte e programmi pronti partono da questi gruppi (puoi sempre cambiarli al momento); in Home ti avviso se nella settimana non li alleni.</p>
   <div class="sbar" style="padding:12px 0 0"><button class="primary" style="width:auto;padding:11px 20px" data-act="pfsave">${first ? 'Salva e inizia' : 'Salva'}</button>${first ? '<button class="ghost" data-act="pflater">Più tardi</button>' : ''}</div>`;
}
function profRead() { const i = $('#pfkg'); if (i) { const v = num(i.value); if (v >= 30 && v <= 250) DB.prof.kg = Math.round(v * 2) / 2; } const j = $('#pfh'); if (j) { const t = j.value.trim(); if (!t) DB.prof.h = 0; else { const v = num(t); if (v >= 120 && v <= 230) DB.prof.h = Math.round(v); } } }
const finLine = (ex, f) => { const p = presOf(ex, f); return p ? `<li><b>${FIN[f]}</b>: ${p.sr} serie × ${ex.isom ? String(p.r).replace(/ per lato$/, '') + ' di tenuta' + (/per lato$/.test(p.r) ? ' per lato' : '') : p.r + ' ripetizioni'}, recupero ${p.rec}. ${esc(pesoTxt(ex, f))}.</li>` : ''; };
const GCOL = {petto:'#ef476f', spalle:'#f59e0b', schiena:'#3b82f6', bicipiti:'#10b981', tricipiti:'#8b5cf6', avambracci:'#14b8a6', gambe:'#ff6b35', addome:'#06b6d4'};
const ICON_LIB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>';
const DAYS = [['g1', 'Lun', 'Lunedì'], ['g2', 'Mar', 'Martedì'], ['g3', 'Mer', 'Mercoledì'], ['g4', 'Gio', 'Giovedì'], ['giulia', 'Ven', 'Venerdì'], ['mia', 'Sab', 'Sabato'], ['dom', 'Dom', 'Domenica']];
const ICON_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/></svg>';
const TABS = [{id:'home', a:['Home'], b:ICON_HOME, full:'Home'}, {id:'lib', a:['Esercizi'], b:ICON_LIB, full:'Esercizi'}, ...DAYS.map(([id, sh, full], i) => ({id, a:[sh], b:String(i + 1), full}))];
const dayName = id => (DAYS.find(d => d[0] === (id === 'gA' ? 'giulia' : id)) || [])[2] || 'Scheda';
const tabPlan = id => id === 'giulia' ? 'gA' : id;

const rtList = id => DB.rt[id] || (DB.rt[id] = []);
const customPlan = id => { const base = PLAN.find(p => p.id === id);
  return {id, custom: true, profilo: 'io', nome: DB.names[id] ? (DB.names[id].n || 'Senza nome') : dayName(id), sotto: DB.names[id] ? (DB.names[id].m || '') : '',
    obiettivo: 'Tocca ALLENATI per fare gli esercizi uno alla volta, con pesi, timer di recupero e spiegazioni. Qui sotto prepari la scheda: aggiungi, togli, riordina.',
    ex: rtList(id).filter(x => byId[x.e]).map(x => ({...x, ruolo: 'Scelto da te'}))}; };
const planOf = id => CUST.includes(id) ? customPlan(id) : PLAN.find(p => p.id === id);
const inRt = (rid, id) => rtList(rid).some(x => x.e === id);
const inAny = id => CUST.some(r => inRt(r, id));
function toggleRt(rid, id) {
  const add = !inRt(rid, id);
  if (inRt(rid, id)) DB.rt[rid] = rtList(rid).filter(x => x.e !== id);
  else { const ex = byId[id], pr0 = ex && (presOf(ex, profFin()) || presOf(ex, 'massa') || presOf(ex, 'tonificare')); let d = pr0 ? {s: pr0.s, r: pr0.r, rec: pr0.rec} : {s: 3, r: '8-12', rec: '90 s'}; for (const p of PLAN) { const x = p.ex.find(x => x.e === id); if (x) { d = {s: x.s, r: x.r, rec: x.rec}; break; } } rtList(rid).push({e: id, ...d}); }
  if (add && abRule()) DB.rt[rid] = abTail(rtList(rid));
  save();
}
function renameRt(id) {
  const cp = customPlan(id);
  modal(`<h2 style="padding-right:44px">Rinomina scheda</h2>
   <label class="fl">Nome (es. Giorno 1, Pausa)<input id="rn-n" maxlength="30" value="${esc(cp.nome)}"></label>
   <label class="fl">Muscoli o descrizione (separa con la virgola, es. Petto, Tricipiti)<input id="rn-m" maxlength="60" value="${esc(cp.sotto)}"></label>
   <div class="sbar" style="padding:12px 0 0"><button class="ghost" data-act="renreset" data-id="${id}">Ripristina</button><button class="primary" style="width:auto;padding:10px 18px" data-act="rensave" data-id="${id}">Salva</button></div>`);
}
function pickRt(id) {   /* dalla scheda esercizio si apre sopra (←), cosi' la scheda non si perde */
  const rows = () => CUST.map(r => { const cp = customPlan(r), pre = ''; return `<button class="rtrow ${inRt(r, id) ? 'on' : ''}" data-act="rtpick" data-r="${r}" data-id="${id}"><span>${inRt(r, id) ? '✓' : '+'}</span>${esc(pre + cp.nome + (cp.sotto ? ': ' + cp.sotto : ''))}</button>`; }).join('');
  modal(`<h2 style="padding-right:44px">Aggiungi a…</h2><p style="color:var(--mut);margin:0 0 10px">${esc(byId[id].n)}</p><div id="rtrows">${rows()}</div>`, !$('#modal').hidden);
  pickRt.rows = rows;
}
const todayTabId = () => DAYS[(new Date().getDay() + 6) % 7][0];
let tab = (location.hash || '#home').slice(1); if (!TABS.some(t => t.id === tab)) tab = 'home';
let prepEdit = false;   // scheda del giorno: vista semplice (false) o modifica (true)
let giuliaSub = 'gA';
const lib = {q: '', g: '', a: '', f: '', l: '', fav: '', mode: '', sm: ''};   // mode 'str' = sezione stretching e postura, sm = muscolo da allungare
const STRM = {collo: 'Collo', spalle: 'Spalle', petto: 'Petto', dorsali: 'Dorsali e schiena alta', lombare: 'Zona lombare', fianchi: 'Fianchi', glutei: 'Glutei', flessori: 'Flessori dell’anca', quadricipiti: 'Quadricipiti', femorali: 'Femorali', adduttori: 'Interno coscia', polpacci: 'Polpacci e caviglie', braccia: 'Braccia e polsi', postura: 'Postura'};
const G2STR = {petto: ['petto', 'spalle'], spalle: ['spalle', 'collo'], schiena: ['dorsali', 'lombare'], bicipiti: ['braccia'], tricipiti: ['braccia'], avambracci: ['braccia'], gambe: ['quadricipiti', 'femorali', 'glutei', 'flessori', 'adduttori', 'polpacci'], addome: ['fianchi', 'lombare']};
const strToday = () => { const L = CUST.includes(tab) ? rtList(tab) : [], s = new Set(); L.forEach(x => { const e = byId[x.e]; if (e && !e.str) [e.g].concat(e.g2 || []).forEach(g => (G2STR[g] || []).forEach(m => s.add(m))); }); return [...s]; };   /* muscoli da allungare dopo gli esercizi della scheda aperta */
const LATO = {uno: 'A un braccio / una gamba', due: 'A due braccia / due gambe'};
const latoOf = e => e.one ? 'uno' : 'due';
const avail = e => !DB.noatt[e.a] && !(e.nb && DB.noatt.Panca);   // attrezzo disponibile (impostazioni → Attrezzi disponibili); la panca serve anche a esercizi con altri attrezzi
const ATT_AV = () => [...new Set(EX.map(e => e.a))].filter(a => !DB.noatt[a]);
const attCount = a => EX.filter(e => !e.str && (a === 'Panca' ? (e.a === 'Panca' || e.nb) : e.a === a)).length;
const OPTA = ['Reformer'];   // attrezzi a parte (Pilates): in libreria sempre, nelle proposte e nei programmi pronti solo se li scegli
const ATT_STD = () => ATT_AV().filter(a => !OPTA.includes(a));
const attAllLbl = () => OPTA.some(a => ATT_AV().includes(a)) ? 'Tutti quelli da palestra (senza Reformer)' : 'Tutti quelli disponibili';
const autoOk = e => !OPTA.includes(e.a) || profAtt().includes(e.a);   // sostituzioni automatiche: il Reformer solo se e' tra i tuoi attrezzi preferiti
const attOk = (e, atts) => !atts.length ? !OPTA.includes(e.a) : (atts.includes(e.a) && (!e.nb || atts.includes('Panca')));   // compatibile con gli attrezzi scelti (la panca va scelta se l'esercizio la richiede)
const attLabel = a => a === 'Panca' ? 'Panca (serve in ' + pl(attCount(a), 'esercizio', 'esercizi') + ')' : a;
const AB_N = {alta: 'addome alto', bassa: 'addome basso', obliqui: 'obliqui (fianchi)', profonda: 'addome profondo / stabilità'};
const abTxt = e => (e.ab ? e.ab.map(z => AB_N[z] || z).join(' + ') : '') + (e.isom ? (e.ab ? ' · ' : '') + 'in tenuta (isometria)' : '');
const inG = (e, g) => e.g === g || (e.g2 || []).includes(g);   // gruppo principale o secondario (es. face pull: spalle e schiena)
const latoTxt = e => e.one ? (e.g === 'gambe' ? 'una gamba' : 'un braccio') : (e.g === 'gambe' || e.g === 'addome' ? '' : 'due braccia');

const pk = (prof, id) => prof + ':' + id;
const today = () => { const t = new Date(); return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };   // data locale (non UTC): a mezzanotte cambia giorno insieme al resto della Home
const fmtD = d => d.split('-').reverse().slice(0, 2).join('/');
const lastHist = k => { const h = DB.hist[k]; return h && h.length ? h[h.length - 1] : null; };
const planCount = id => { let n = 0; PLAN.forEach(p => p.ex.forEach(x => { if (x.e === id) n++; })); return n; };

function curFor(k, n) {
  let c = DB.cur[k];
  if (!c) c = DB.cur[k] = {sets: []};
  while (c.sets.length < n) c.sets.push({kg: '', reps: '', done: false});
  return c;
}
const emptySet = z => !z || (!z.kg && !z.reps && !z.done && !z.note);
function curSync(k, x) {   /* scheda e seduta corrente d'accordo sul numero di serie: via le serie vuote in piu', le compilate contano */
  const c = curFor(k, x.s); while (c.sets.length > x.s && emptySet(c.sets[c.sets.length - 1])) c.sets.pop(); if (c.sets.length > x.s) x.s = c.sets.length; return c;
}

/* ---------- blocchi HTML ---------- */
/* ---- video dell'esercizio: link alla fonte + video personale salvato solo sul dispositivo (IndexedDB) ---- */
const VDB = {
  open() { return new Promise((res, rej) => { try { const r = indexedDB.open('sks_video', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); },
  async get(id) { const db = await this.open(); return new Promise((res, rej) => { const q = db.transaction('v').objectStore('v').get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); }); },
  async set(id, blob) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('v', 'readwrite'); t.objectStore('v').put(blob, id); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
  async clear() { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('v', 'readwrite'); t.objectStore('v').clear(); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
  async del(id) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('v', 'readwrite'); t.objectStore('v').delete(id); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }
};
const GLU = new Set('g-hip-thrust sm-hip-thrust g-kickback g-kickback-flesso g-kickback-diag g-abd-cavo g-add-cavo g-pullthrough g-bulgaro g-split g-rdl g-rdl-cavo g-squat-cavo g-sumo g-squat sm-squat sm-rdl g-front-squat sm-front-squat'.split(' '));
const ytSearch = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
function creatorLinks(ex) {   /* ricerche YouTube solo per tipo di esercizio (niente canali) */
  const a = (l, q) => `<a class="vlink2" href="${ytSearch(q)}" target="_blank" rel="noopener noreferrer">🔎 ${esc(l)}</a>`;
  const nm = ex.yq || ex.n.split(' (')[0];   /* ex.yq: parole di ricerca su misura (es. esercizi al reformer, si trovano in inglese) */
  return `<div class="vcr"><h4>Cerca su YouTube</h4><div class="vcrl">${a('Come si fa', nm + ' come si fa')}${a('Shorts', nm + ' shorts')}${a('Errori comuni', nm + ' errori comuni tecnica')}${GLU.has(ex.id) ? a('Shorts glutei di donne', nm + ' glutei shorts donna') : ''}</div><p class="vnote">Si apre la ricerca su YouTube per questo esercizio: scegli tu il video.</p></div>`;
}
function videoBlock(ex) {
  const l = DB.hideRef ? [] : ((typeof VIDEOS !== 'undefined' && VIDEOS[ex.id]) || []).filter(x => !DB.hiddenRef[x.u]);
  const links = l.length ? `<div class="vlinks">${l.map((x, i) => `<div class="vrow"><a class="vlink" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">▶ ${x.s ? 'Video trovato online' : (i ? 'Altro video' : 'Guarda il video originale')}<small>${esc(x.n)}${x.s ? ' · scelto dal titolo, non verificato' : ''}</small></a><button class="ghost danger" data-act="vrefdel" data-id="${ex.id}" data-u="${esc(x.u)}" aria-label="Togli questo video">Togli</button></div>`).join('')}</div>` : '<p class="vnone">' + (DB.hideRef ? 'I video di riferimento sono nascosti (puoi mostrarli da ⚙).' : 'Per questo esercizio non c’è un video di riferimento.') + '</p>';
  return `<div class="vbox" data-vid="${ex.id}"><h3>Video</h3>${links}${creatorLinks(ex)}
   <div class="vmine"><h3>I tuoi video</h3><div class="vmy"></div>
   <div class="vbtns"><label class="ghost vadd">⬆ Aggiungi un video dal telefono<input type="file" accept="video/*" hidden data-vfile="${ex.id}"></label></div>
   <div class="vurl"><input type="url" class="vurlin" inputmode="url" placeholder="Oppure incolla il link di un video online" autocomplete="off" aria-label="Link del video"><button class="ghost" data-act="vurl" data-id="${ex.id}">＋ Aggiungi link</button></div>
   <p class="vnote">I video caricati dal telefono restano solo su questo dispositivo. I link si salvano con i tuoi dati. Puoi aggiungerne quanti vuoi.</p></div></div>`;
}
async function loadMine(root) {
  const box = root.querySelector('.vbox'); if (!box) return; const id = box.dataset.vid, host = box.querySelector('.vmy');
  const list = DB.myv[id] = DB.myv[id] || [];
  try { if (!list.some(x => x.k === id) && !DB.myv['_m' + id]) { DB.myv['_m' + id] = 1; const old = await VDB.get(id); if (old) { list.unshift({t: 'f', k: id, n: 'Il tuo video'}); save(); } } } catch (e) {}
  host.innerHTML = '';
  for (const x of list) {
    const row = document.createElement('div'); row.className = 'vitem';
    const del = `<button class="ghost danger" data-act="vdel" data-id="${id}" data-k="${esc(x.k)}">Rimuovi</button>`;
    if (x.t === 'u') { row.innerHTML = `<a class="vlink" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">▶ Apri il video<small>${esc(x.n || x.u)}</small></a>${del}`; }
    else {
      row.innerHTML = `<div class="vplay"></div><div class="vcap"><span>${esc(x.n || 'Il tuo video')}</span>${del}</div>`;
      try { const b = await VDB.get(x.k); if (b) { const v = document.createElement('video'); v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.src = URL.createObjectURL(b); row.querySelector('.vplay').appendChild(v); } else row.querySelector('.vplay').innerHTML = '<p class="vnone">Video non più presente su questo dispositivo.</p>'; }
      catch (e) { row.querySelector('.vplay').innerHTML = '<p class="vnone">Il tuo browser non permette di salvare video qui.</p>'; }
    }
    host.appendChild(row);
  }
  if (!list.length) host.innerHTML = '<p class="vnone">Nessun video aggiunto.</p>';
}
function techHtml(ex, sr) {
  const li = a => a.map(x => `<li>${esc(x)}</li>`).join('');
  const pr = presOf(ex, profFin()) || presOf(ex, 'massa') || presOf(ex, 'tonificare') || presOf(ex, 'forza');
  const fam = ex.fam ? EX.filter(x => x.fam === ex.fam && (x.id === ex.id || avail(x))) : [];
  /* etichette delle varianti: via la parola di famiglia (la RegExp puo' essersi persa nei cloni: si riprende da un fratello), nome intero se l'etichetta resta vuota o uguale a un'altra */
  const fre = x => { const r = x.famRe && x.famRe.source ? x.famRe : (EX.find(y => y.fam === x.fam && y.famRe && y.famRe.source) || {}).famRe; return r ? new RegExp('\\S*(?:' + r.source + ')\\S*', 'i') : /$^/; };
  const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1);
  const vn0 = x => { const n0 = x.n.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim(); let n = x.varName || n0.replace(fre(x), '').replace(/^[\s,\-–·]+/, '').replace(/^(con|al|ai|alla|alle|allo|a|su|in|di|del|della|dei|delle|dal|dall’|dalla|tra|per)\s+/i, '').replace(/\s+/g, ' ').trim(); if (n.length < 4 || /^(hold|tenuta|in tenuta|e)$/i.test(n)) n = n0 || x.a; return cap1(n); };
  const labs = {}; fam.forEach(x => { labs[x.id] = vn0(x); }); const dup = {}; Object.values(labs).forEach(v => { dup[v] = (dup[v] || 0) + 1; }); fam.forEach(x => { if (dup[labs[x.id]] > 1) labs[x.id] = cap1(x.n.replace(/\s+/g, ' ').trim()); });
  const vn = x => trunc(labs[x.id] || x.n, 40);
  const vars = fam.length > 1 ? `<div class="vars"><span>${esc(ex.fam)}: ${fam.length} varianti</span>${fam.map(x => `<button class="${x.id === ex.id ? 'on' : ''}" data-act="open" data-id="${x.id}" title="${esc(x.n)}">${esc(vn(x))}</button>`).join('')}</div>` : '';
  return `${vars}<div class="fig" data-fig="${ex.id}" data-sr="${esc(sr || (pr ? pr.sr + ' × ' + pr.r : ''))}"></div>
  ${ex.noanim ? (ex.isom ? '<p class="warn">⏱ Esercizio in tenuta: il modello 3D mostra la posizione da mantenere.</p>' : '<p class="warn">↔ Questo esercizio è un movimento <b>laterale</b> (il corpo si piega di fianco): il modello 3D mostra solo la posizione di partenza. Segui la descrizione qui sotto.</p>') : ''}
  <p class="warn">⚠ Le animazioni sono schematiche e non sostituiscono un allenatore: se non sei sicuro della tecnica, fatti guardare da un professionista e parti con pesi leggeri.</p>
  <p class="cue"><b>💡 Come pensarlo:</b> ${esc(ex.cue)}</p>
  ${ex.alt && byId[ex.alt] ? `<p class="altc">🔁 Serve una sola torre? <button class="tlink" data-act="open" data-id="${ex.alt}">${esc(byId[ex.alt].n)}</button> (un cavo e una maniglia)</p>` : ''}
  ${ex.trj ? `<h3>Traiettoria</h3><p>${esc(ex.trj)}</p>` : ''}
  ${videoBlock(ex)}
  <h3>Muscoli</h3><p>${esc(ex.m)}</p>${ex.ab ? `<p class="gn">Zona addominale: <b>${esc(abTxt(ex))}</b>. Per un addome completo abbina esercizi di zona alta, bassa e obliqui (più uno di stabilità).</p>` : ''}${ex.mm && ex.mm !== ex.m ? `<p class="vnote">Nel dettaglio: ${esc(ex.mm)}.</p>` : ''}
  ${ex.str ? `<h3>Quanto farlo</h3><p><b>${esc(ex.dose)}</b>, ${pl(ex.sets || 2, 'serie', 'serie')}, recupero ${esc(ex.rec || '15 s')}. ${ex.isom ? 'Tieni la posizione respirando lento: l’allungamento deve essere piacevole, mai doloroso. Meglio a fine allenamento, con i muscoli caldi.' : 'Movimento lento e controllato: va bene anche come riscaldamento.'}</p><p class="vnote">Muscoli: ${esc((ex.sm || []).map(m => STRM[m]).join(' · '))}</p>` : ''}${ex.fin && !ex.str ? `<h3>Finalità e carichi consigliati</h3><p>Adatto a: <b>${ex.fin.filter(f => presOf(ex, f)).map(f => FIN[f]).join(' · ')}</b></p><ul>${ex.fin.map(f => finLine(ex, f)).join('')}</ul><p class="vnote">Indicazioni generali, non personalizzate. “Ripetizioni in riserva” = quante ne potresti ancora fare a fine serie. Per <b>tonificare</b> (muscolo più definito) servono carichi moderati e ripetizioni alte, ma il risultato dipende anche da alimentazione e dal grasso corporeo.</p>` : ''}
  <h3>Impostazione (attrezzo, cavi, altezza)</h3><p>${esc(ex.set)}</p>
  <h3>Posizione del corpo</h3><p>${esc(ex.pos)}</p>
  <h3>Esecuzione</h3><ol>${li(ex.ese)}</ol>
  <h3>Perché lo fai</h3><p>${esc(ex.why)}</p>
  <h3>Errori da evitare</h3><ul>${li(ex.err)}</ul>`;
}

function lastLine(k) {
  const h = lastHist(k); if (!h) return '';
  const isom = !!(byId[k.split(':')[1]] || {}).isom;
  const str = !!(byId[k.split(':')[1]] || {}).str;
  return `<div class="last">Ultima volta (${fmtD(h.d)}): ${h.sets.map(s => str ? `${s.reps ? num(s.reps) : '–'}${isom ? ' s' : ' rip.'}` : `${s.kg ? fmtKg(num(s.kg)) : '–'} kg × ${s.reps ? num(s.reps) : '–'}${isom ? ' s' : ''}`).join(' · ')}</div>`;
}
function hintLine(k, target) {
  const h = lastHist(k), u = upper(target); if (!h || !u) return '';
  if ((byId[k.split(':')[1]] || {}).str) return '';
  const ok = h.sets.length && h.sets.every(s => num(s.reps) >= u && num(s.kg) > 0);
  const isom = !!(byId[k.split(':')[1]] || {}).isom;
  return ok ? `<div class="hint">↑ Hai ${isom ? 'tenuto' : 'chiuso'} tutte le serie ${isom ? 'per ' + u + ' secondi' : 'a ' + u + ' ripetizioni'}: oggi prova +${fmtKg(kgStep())} kg.</div>` : '';
}
const OLDHINT = '<p class="oldhint">In grigio i valori della volta scorsa. Se ne cambi uno si salva tutto l’esercizio; per salvare solo alcune serie tocca ✓ su quelle che rifai.</p>';
const hintSync = (k, el) => { const box = el && el.closest('[data-sets]'); if (!box) return; const any = ((DB.cur[k] || {}).sets || []).some(z => z.old && !z.done), h = box.querySelector('.oldhint'); if (!any && h) h.remove(); else if (any && !h) box.insertAdjacentHTML('afterbegin', OLDHINT); };
function setsHtml(k, n, target) {
  const ex0 = byId[k.split(':')[1]], isom = !!(ex0 && ex0.isom), c = curFor(k, n), h = lastHist(k), sk0 = !h && startKg(ex0, (planFind(k) || {}).obj);
  const rows = c.sets.map((s, i) => {
    const ph = h && h.sets[i] ? h.sets[i] : (h && h.sets.length ? h.sets[h.sets.length - 1] : (sk0 ? {kg: String(sk0.kg)} : {}));
    return `<div class="set${s.old && !s.done ? ' old' : ''}${ex0 && ex0.str ? ' nokg' : ''}"><span>${i + 1}</span>
      <label class="f"><button type="button" class="stp" data-act="stp" data-k="${k}" data-i="${i}" data-f="kg" data-d="-1" aria-label="meno un disco">−</button><input inputmode="decimal" data-k="${k}" data-i="${i}" data-f="kg" value="${esc(s.kg)}" placeholder="${esc(ph.kg || '0')}" aria-label="Peso serie ${i + 1}"><u>kg</u><button type="button" class="stp" data-act="stp" data-k="${k}" data-i="${i}" data-f="kg" data-d="1" aria-label="più un disco">+</button></label>
      <label class="f"><button type="button" class="stp" data-act="stp" data-k="${k}" data-i="${i}" data-f="reps" data-d="-1" aria-label="meno uno">−</button><input inputmode="numeric" data-k="${k}" data-i="${i}" data-f="reps" value="${esc(s.reps)}" placeholder="${esc(ph.reps || String(upper(target) || ''))}" aria-label="${isom ? 'Secondi di tenuta' : 'Ripetizioni'} serie ${i + 1}"><u>${isom ? 'sec' : 'rip'}</u><button type="button" class="stp" data-act="stp" data-k="${k}" data-i="${i}" data-f="reps" data-d="1" aria-label="più uno">+</button></label>
      <button class="chk ${s.done ? 'on' : ''}" data-k="${k}" data-i="${i}" data-act="done" aria-label="Serie completata">✓</button>
      <input class="snote" data-k="${k}" data-i="${i}" data-f="note" value="${esc(s.note || '')}" placeholder="${h && h.sets[i] && h.sets[i].note ? 'ultima volta: ' + esc(h.sets[i].note) : 'nota serie ' + (i + 1) + ' (es. presa, sensazione, dolore)'}" maxlength="140" aria-label="Nota serie ${i + 1}"></div>`;
  }).join('');
  const id = k.split(':')[1], gn = DB.notes[id] || '';
  return `<div class="sets" data-sets="${k}">${c.sets.some(z => z.old && !z.done) ? OLDHINT : ''}${rows}</div>
    <label class="gnote"><span>📝 Note sull’esercizio (restano salvate per sempre)</span><textarea data-gnote="${id}" rows="${gn.length > 60 ? 3 : 2}" placeholder="Es. altezza del cavo, regolazione della panca, cosa funziona meglio…" maxlength="600">${esc(gn)}</textarea></label>
    <div class="sbar"><button data-act="addset" data-k="${k}" data-n="${n}">+ serie</button><button data-act="delset" data-k="${k}" data-n="${n}">− serie</button>
    ${h ? `<button data-act="same" data-k="${k}" title="Copia pesi e ripetizioni dell’ultima volta">↻ Come l’ultima volta</button>` : ''}<button data-act="hist" data-k="${k}">Storico ${h ? '📈' : ''}</button></div>`;
}

const cov = (id, cls) => (typeof COVERS !== 'undefined' && COVERS[id]) ? `<img class="${cls}" src="${COVERS[id]}" alt="" loading="lazy">` : '';
const cab = ex => ex.a === 'Cavi' ? '<span class="tag cav">Cavi</span>' : `<span class="tag" style="background:var(--in);color:var(--mut)">${esc(ex.a)}</span>`;
const gtag = ex => `<span class="tag" style="background:color-mix(in srgb,${GCOL[ex.g]} 16%,transparent);color:${GCOL[ex.g]}">${esc(GRUPPI[ex.g])}</span>`;
function exCard(x, idx, prof, pl) {
  const cu = pl && pl.custom, pid = pl && pl.id;
  const ex = byId[x.e], k = pk(prof, ex.id), c = curSync(k, x);
  const done = c.sets.filter(s => s.done).length;
  return `<article class="card ex prep" style="--gc:${GCOL[ex.g]}" id="c-${k.replace(':', '-')}">
   ${cu ? `<div class="mctl"><span class="mlab">Ordine</span><button data-act="mup" data-pid="${pid}" data-id="${ex.id}" aria-label="Sposta su"${idx === 0 ? ' disabled' : ''}>▲ Su</button><button data-act="mdn" data-pid="${pid}" data-id="${ex.id}" aria-label="Sposta giù"${idx === pl.ex.length - 1 ? ' disabled' : ''}>▼ Giù</button><button class="rm" data-act="mrm" data-pid="${pid}" data-id="${ex.id}">✕ Togli</button></div>` : ''}
   <div class="exh"><span class="num ${done >= c.sets.length ? 'done' : ''}">${idx + 1}</span>${cov(ex.id, 'thumb')}
    <div style="min-width:0;flex:1"><h2>${esc(ex.n)}${x.opt ? '<span class="opt">opzionale</span>' : ''}</h2><div class="meta">${gtag(ex)}${cab(ex)}${avail(ex) ? '' : '<span class="tag na">attrezzo non disponibile</span>'}<button class="favb ${DB.fav[ex.id] ? 'on' : ''}" data-act="fav" data-id="${ex.id}" aria-label="Preferito">${DB.fav[ex.id] ? '⭐' : '☆'}</button></div><div class="mm">💪 ${ex.ab ? '<b>' + esc(abTxt(ex)) + '</b> · ' : ''}${esc(ex.mm || ex.m)}</div></div></div>
   ${cu ? `<div class="presc edit"><b><span class="n">${c.sets.length}</span> ×</b><button class="ghost" data-act="addset" data-k="${k}" data-n="${c.sets.length}" aria-label="Più serie">+</button><button class="ghost" data-act="delset" data-k="${k}" data-n="${c.sets.length}" aria-label="Meno serie">−</button><input class="ed" data-mf="r" data-pid="${pid}" data-id="${ex.id}" value="${esc(x.r)}" placeholder="8-12" maxlength="12" aria-label="Ripetizioni previste"><span>rec.</span><input class="ed" data-mf="rec" data-pid="${pid}" data-id="${ex.id}" value="${esc(x.rec)}" placeholder="90 s" maxlength="12" aria-label="Recupero"></div>` : `<div class="presc"><b>${c.sets.length} × ${esc(x.r)}</b><span data-rec="${ex.id}">recupero ${esc(x.rec)}</span></div>`}
   ${cu && ex.fin ? `<div class="objrow"><span>Obiettivo</span>${ex.fin.map(f => `<button class="${x.obj === f ? 'on' : ''}" data-act="objset" data-pid="${pid}" data-id="${ex.id}" data-f="${f}">${FIN[f]}</button>`).join('')}</div>${x.obj && presOf(ex, x.obj) ? `<div class="objtip">Consigliato per ${FIN[x.obj].toLowerCase()}: ${presOf(ex, x.obj).sr} × ${presOf(ex, x.obj).r}, recupero ${presOf(ex, x.obj).rec} · ${esc(pesoTxt(ex, x.obj))}</div>` : ''}` : `<div class="role">${esc(x.ruolo)}</div>`}
   ${lastLine(k)}${startLine(ex, k, x.obj)}${DB.notes[ex.id] ? `<div class="last">📝 ${esc(DB.notes[ex.id])}</div>` : ''}
   <div class="sbar"><button data-act="open" data-id="${ex.id}">🎬 Come si fa</button><button data-act="hist" data-k="${k}">Storico</button></div>
  </article>`;
}

const secs = rec => { const r = String(rec).trim().replace(',', '.'), q = r.match(/^(\d+)\s*['’:]\s*(\d{1,2})/), m = r.match(/(\d+(?:\.\d+)?)\s*min/i), t = r.match(/(\d+)\s*(?:s|sec|secondi)\b/i), n = r.match(/^(\d+(?:\.\d+)?)$/); if (q) return +q[1] * 60 + +q[2]; if (m || t) return Math.round((m ? +m[1] * 60 : 0) + (t && (!m || /min\s*\d+\s*s/i.test(r)) ? +t[1] : 0)); return n ? (+n[1] <= 10 ? Math.round(+n[1] * 60) : Math.round(+n[1])) : 90; };
const planTot = (p, prof) => { let tot = 0, dn = 0, mins = 0; p.ex.forEach(x => { const c = p.custom ? curSync(pk(prof, x.e), x) : curFor(pk(prof, x.e), x.s); tot += c.sets.length; dn += c.sets.filter(s => s.done).length; mins += c.sets.length * (40 + secs(x.rec)); }); return {tot, dn, mins}; };
function exRowPlan(x, i, prof) {
  const ex = byId[x.e], k = pk(prof, ex.id), c = curSync(k, x), d = c.sets.filter(s => s.done).length, h = lastHist(k);
  const kg = h ? h.sets.map(s => s.kg).filter(Boolean) : [], kgTxt = kg.length ? ' · ultima ' + esc(kg.every(v => v === kg[0]) ? kg[0] : kg.join('/')) + ' kg' : '';
  return `<button class="li plan" style="--gc:${GCOL[ex.g]}" data-act="open" data-id="${ex.id}" id="c-${k.replace(':', '-')}"><span class="num ${d >= c.sets.length ? 'done' : d ? 'part' : ''}">${i + 1}</span>${cov(ex.id, 'thumb') || ''}<span class="t"><b>${esc(ex.n)}</b><small class="mm">💪 ${ex.ab ? '<b>' + esc(abTxt(ex)) + '</b> · ' : ''}${esc(ex.mm || ex.m)}</small><small>${c.sets.length} × ${esc(x.r)} · rec. ${esc(x.rec)}${kgTxt}${avail(ex) ? '' : ' · <span style="color:#b91c1c">attrezzo non disponibile</span>'}</small></span><span class="chev">›</span></button>`;
}
function planView(p, prof) {
  const {tot, dn, mins} = planTot(p, prof);
  const cav = p.ex.filter(x => byId[x.e].a === 'Cavi').length, edit = p.custom && (prepEdit || !p.ex.length);
  const last = (DB.sess || []).filter(z => z.pid === p.id).slice(-1)[0], isToday = tabPlan(todayTabId()) === p.id;
  return `<section class="hero"><div class="eyebrow">${isToday ? 'Oggi · ' : ''}${esc(dayName(p.id))}${last ? ' · ultima seduta ' + esc(fmtWd(last.d)) : ''}</div><h2>${esc(p.nome)}</h2>${p.sotto ? `<div class="sub">${esc(p.sotto)}</div>` : ''}
   ${p.ex.length ? `<div class="stats"><div class="stat"><b>${p.ex.length}</b><span>${p.ex.length === 1 ? 'esercizio' : 'esercizi'}</span></div><div class="stat"><b>${tot}</b><span>serie</span></div><div class="stat"><b>~${Math.round(mins / 60)}</b><span>minuti</span></div><div class="stat"><b>${cav}</b><span>ai cavi</span></div></div>
   <div class="prog"><i style="width:${tot ? Math.round(dn / tot * 100) : 0}%"></i></div><div class="progt"><span class="progn">${dn}/${tot} serie completate</span> · <button class="tlink" data-act="tmopen">⏱ Timer recupero</button></div>
   ${p.custom && evalDay(p.id) ? `<button class="evalchip" data-act="evalday" data-pid="${p.id}">${evalDay(p.id).icon} Valutazione ${evalDay(p.id).score}/10 · ${evalDay(p.id).grade} ›</button>` : ''}
   <button class="primary trainbtn" data-act="train" data-pid="${p.id}">▶ Allenati${dn && dn < tot ? ' · continua' : ''}</button>` : `<p>Scheda vuota. Qui sotto scegli un <b>programma pronto</b>, fatti <b>proporre</b> esercizi oppure aggiungili uno a uno.</p>`}</section>
   <div class="prepH"><h3>${edit ? '✏️ Modifica scheda' : 'Esercizi'}</h3>${p.custom && p.ex.length ? `<button class="ghost small" data-act="pedit">${edit ? '✓ Fine modifiche' : '✏️ Modifica'}</button>` : ''}</div>
   ${edit ? custTools(p) + p.ex.map((x, i) => exCard(x, i, prof, p)).join('') + (p.ex.length ? '<button class="ghost addmore" data-act="popen">+ Aggiungi altri esercizi</button>' : '')
          : p.ex.map((x, i) => exRowPlan(x, i, prof)).join('') + (p.ex.length ? '<p class="vnote" style="margin:4px 2px 12px">Tocca un esercizio per vedere come si fa. “Modifica” per cambiare ordine, serie e ripetizioni.</p>' : '')}
   ${dn ? `<button class="ghost addmore" data-act="finish" data-p="${p.id}" data-prof="${prof}">🏁 Fine allenamento · salva nello storico (${dn === 1 ? '1 serie fatta' : dn + ' serie fatte'})</button>` : p.ex.length && finSplit(p, prof).fresh ? `<button class="ghost addmore" data-act="finish" data-p="${p.id}" data-prof="${prof}">🏁 Fine allenamento · salva nello storico</button>` : ''}`;
}

/* ---------- modalità allenamento: un esercizio alla volta ---------- */
const TR = {on: false, pid: null, i: 0, how: false};
try { const t = JSON.parse(localStorage.getItem('sks_train') || 'null'); if (t && t.on && CUST.includes(t.pid)) Object.assign(TR, t); } catch (e) {}
const trSave = () => { try { localStorage.setItem('sks_train', JSON.stringify(TR)); } catch (e) {} };
function openElsewhere(pid, prof) {   /* un'altra scheda con lo stesso esercizio ha ancora le ✓ di un giorno passato (Fine non premuto): si chiude prima quella, se no le sue ✓ finiscono in questa seduta */
  const mine = planOf(pid).ex.map(x => x.e), t = today(), ddOf = e => ((DB.cur[pk(prof, e)] || {sets: []}).sets).filter(z => z.done && z.dd && z.dd < t).map(z => z.dd);
  for (const q of CUST) { const p = q !== pid && planOf(q); if (!p || (p.profilo || 'io') !== prof) continue;
    const own = new Set(p.ex.filter(x => !mine.includes(x.e)).flatMap(x => ddOf(x.e))), ids = p.ex.filter(x => mine.includes(x.e) && ddOf(x.e).some(d => own.has(d))).map(x => x.e);
    if (ids.length) return {q, ids, d: ddOf(ids[0]).find(d => own.has(d)), from: pid}; }
  return null;
}
function trainStart(pid) {
  const p = planOf(pid); if (!p || !p.ex.length) { flash('Scheda vuota: aggiungi prima gli esercizi'); return; }
  { const o = openElsewhere(pid, p.profilo || 'io'); if (o) { finish(o.q, p.profilo || 'io', o); return; } }
  const prof = p.profilo || 'io'; let i = p.ex.findIndex(x => { const c = curFor(pk(prof, x.e), x.s); return c.sets.some(s => !s.done); }); if (i < 0) i = 0;
  TR.on = true; TR.pid = pid; TR.i = i; trSave(); tab = pid === 'gA' ? 'giulia' : pid; location.hash = tab; render(); window.scrollTo(0, 0);
}
function trainExit() { TR.on = false; trSave(); render(); window.scrollTo(0, 0); }
function trainView() {
  const p = planOf(TR.pid), prof = p.profilo || 'io', n = p.ex.length; TR.i = Math.max(0, Math.min(TR.i, n - 1));
  const x = p.ex[TR.i], ex = byId[x.e], k = pk(prof, ex.id), c = curFor(k, x.s), {tot, dn} = planTot(p, prof);
  const dots = p.ex.map((y, j) => { const cc = curFor(pk(prof, y.e), y.s), d = cc.sets.filter(s => s.done).length; return `<button class="tdot ${j === TR.i ? 'cur' : ''} ${d >= cc.sets.length ? 'done' : d ? 'part' : ''}" data-act="trgo" data-i="${j}" aria-label="${esc(byId[y.e].n)}">${j + 1}</button>`; }).join('');
  return `<div class="ttop"><button class="ghost" data-act="trexit">✕ Esci</button><div class="tprog"><b>Esercizio ${TR.i + 1} di ${n}</b><div class="prog"><i style="width:${tot ? Math.round(dn / tot * 100) : 0}%"></i></div><small>${dn}/${tot} serie completate</small></div><button class="ghost" data-act="tmopen" aria-label="Timer recupero">⏱</button></div>
   <div class="tdots">${dots}</div>
   <article class="card ex train" style="--gc:${GCOL[ex.g]}" id="c-${k.replace(':', '-')}">
    ${cov(ex.id, 'cover')}<div class="exh"><span class="num ${c.sets.every(s => s.done) ? 'done' : ''}">${TR.i + 1}</span>
     <div style="min-width:0;flex:1"><h2>${esc(ex.n)}</h2><div class="meta">${gtag(ex)}${cab(ex)}<button class="favb ${DB.fav[ex.id] ? 'on' : ''}" data-act="fav" data-id="${ex.id}" aria-label="Preferito">${DB.fav[ex.id] ? '⭐' : '☆'}</button></div><div class="mm">💪 ${ex.ab ? '<b>' + esc(abTxt(ex)) + '</b> · ' : ''}${esc(ex.mm || ex.m)}</div></div></div>
    <div class="presc"><b>${c.sets.length} × ${esc(x.r)}</b><span data-rec="${ex.id}">recupero ${esc(x.rec)}</span>${x.obj && FIN[x.obj] ? `<span>· ${FIN[x.obj]}</span>` : ''}</div>
    ${lastLine(k)}${hintLine(k, x.r)}${startLine(ex, k, x.obj)}
    <button class="howbtn ${TR.how ? 'on' : ''}" data-act="trhow">🎬 Come si fa${TR.how ? ' · chiudi' : ''}<small>animazione 3D · video · spiegazione passo passo</small></button>
    ${TR.how ? `<div class="tb howbox">${techHtml(ex, c.sets.length + ' × ' + x.r)}<button class="ghost addmore" data-act="trhow" style="margin-top:12px">▲ Chiudi e vai alle serie</button></div>` : ''}
    ${setsHtml(k, x.s, x.r)}
   </article>
   <div class="tbarnav"><button class="ghost" data-act="trprev"${TR.i === 0 ? ' disabled' : ''}>◀ Prec.</button>${TR.i < n - 1 ? `<button class="primary" data-act="trnext">Prossimo: ${esc(trunc(byId[p.ex[TR.i + 1].e].n.split(' (')[0], 26))} ▶</button>` : `<button class="primary" data-act="finish" data-p="${p.id}" data-prof="${prof}">🏁 Fine allenamento</button>`}</div>`;
}

const pick = {open: false, q: '', g: '', a: '', f: '', l: '', mode: '', sm: ''};
const filt = st => { const q = norm(st.q).split(/\s+/).filter(Boolean), score = e => !q.length ? 0 : q.every(t => norm(e.n).includes(t)) ? 2 : q.some(t => norm(e.n).includes(t)) ? 1 : 0;
  if (st.mode === 'str') { const today = st.sm === 'oggi' ? strToday() : null;
    return EX.filter(e => e.str && avail(e) && (!st.fav || DB.fav[e.id]) && (!st.sm || (today ? (e.sm || []).some(m => today.includes(m)) : (e.sm || []).includes(st.sm))) && q.every(t => norm([e.n, e.m, e.mm || '', (e.sm || []).map(m => STRM[m]).join(' '), e.cue, e.why, e.set].join(' ')).includes(t)))
      .sort((a, b) => (DB.fav[b.id] ? 1 : 0) - (DB.fav[a.id] ? 1 : 0) || score(b) - score(a)); }
  return EX.filter(e => { if (!avail(e) || e.str) return false; if (st.fav && !DB.fav[e.id]) return false; if (st.g && !inG(e, st.g)) return false; if (st.a && !(e.a === st.a || (st.a === 'Panca' && e.nb))) return false; if (st.f && !(e.fin || []).includes(st.f)) return false; if (st.l && latoOf(e) !== st.l) return false;
    const hay = norm([e.n, e.g, GRUPPI[e.g], e.a, e.m, e.mm || '', e.cue, e.why, e.set, e.fin ? e.fin.join(' ') : ''].join(' ')); return q.every(t => hay.includes(t)); }).sort((a, b) => (DB.fav[b.id] ? 1 : 0) - (DB.fav[a.id] ? 1 : 0) || score(b) - score(a)); };   /* preferiti, poi chi ha le parole cercate nel nome */
const strRow = (e, act, rid, on) => `<div class="lw"><button class="li" style="--gc:#14b8a6" data-act="open" data-id="${e.id}">${cov(e.id, 'thumb') || '<span class="dot">🧘</span>'}<span class="t"><b>${DB.fav[e.id] ? '⭐ ' : ''}${esc(e.n)}</b><small>🧘 ${esc((e.sm || []).map(m => STRM[m]).join(' · '))} · ${esc(e.dose)}${e.isom ? '' : ' · in movimento'}</small><span class="tag" style="background:var(--in);color:var(--mut)">${e.isom ? 'Stretching' : 'Mobilità'}</span></span></button><button class="favb col ${DB.fav[e.id] ? 'on' : ''}" data-act="fav" data-id="${e.id}" aria-label="Preferito">${DB.fav[e.id] ? '⭐' : '☆'}</button><button class="add ${on ? 'on' : ''}" data-act="${act}" data-id="${e.id}"${rid ? ` data-r="${rid}"` : ''} aria-label="${on ? 'Togli' : 'Aggiungi'}">${on ? '✓' : '+'}</button></div>`;
const exRow = (e, act, rid) => { const on = rid ? inRt(rid, e.id) : inAny(e.id); if (e.str) return strRow(e, act, rid, on);
  return `<div class="lw"><button class="li" style="--gc:${GCOL[e.g]}" data-act="open" data-id="${e.id}">${cov(e.id, 'thumb') || `<span class="dot">${esc(GRUPPI[e.g][0])}</span>`}<span class="t"><b>${DB.fav[e.id] ? '⭐ ' : ''}${esc(e.n)}</b><small>${esc(GRUPPI[e.g])}${(e.g2 || []).length ? '/' + e.g2.map(g => esc(GRUPPI[g])).join('/') : ''}${e.ab ? ' · <b>' + esc(abTxt(e)) + '</b>' : ''} · ${esc(e.m)}${e.fin ? ' · ' + e.fin.map(f => FIN[f]).join('/') : ''}${latoTxt(e) ? ' · ' + latoTxt(e) : ''}${e.due ? ' · 2 cavi' : e.unCavo ? ' · 1 cavo' : ''}</small>${e.a === 'Cavi' ? '<span class="tag cav">Cavi</span>' : `<span class="tag" style="background:var(--in);color:var(--mut)">${esc(e.a)}</span>`}</span></button><button class="favb col ${DB.fav[e.id] ? 'on' : ''}" data-act="fav" data-id="${e.id}" aria-label="Preferito">${DB.fav[e.id] ? '⭐' : '☆'}</button><button class="add ${on ? 'on' : ''}" data-act="${act}" data-id="${e.id}"${rid ? ` data-r="${rid}"` : ''} aria-label="${on ? 'Togli' : 'Aggiungi'}">${on ? '✓' : '+'}</button></div>`; };
function filters(st, sid, qid) {
  const atts = ATT_AV(), nStr = EX.filter(e => e.str && avail(e)).length;
  const modes = `<div class="chips modes">${chip('mode', '', '🏋️ Esercizi', sid)}${chip('mode', 'str', '🧘 Stretching e postura (' + nStr + ')', sid)}</div>`;
  if (st.mode === 'str') { const cnt = m => EX.filter(e => e.str && avail(e) && (e.sm || []).includes(m)).length;
    return modes + `<input class="search" id="${qid}" type="search" placeholder="Cerca: es. femorali, collo, schiena…" value="${esc(st.q)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
  <div class="chips">${chip('fav', '', 'Tutti', sid)}${chip('fav', '1', '⭐ Preferiti', sid)}</div>
  <p class="vnote" style="margin:6px 0 2px">Quale muscolo vuoi allungare?</p>
  <div class="chips wrap">${chip('sm', '', 'Tutti i muscoli', sid)}${sid === 'pk' && strToday().length ? chip('sm', 'oggi', '🎯 I muscoli di questa scheda', sid) : ''}${Object.entries(STRM).map(([k, v]) => chip('sm', k, v + ' (' + cnt(k) + ')', sid)).join('')}</div>`; }
  return modes + `<input class="search" id="${qid}" type="search" placeholder="Cerca: es. tricipiti, cavo alto, squat…" value="${esc(st.q)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
  <div class="chips">${chip('fav', '', 'Tutti', sid)}${chip('fav', '1', '⭐ Preferiti (' + Object.keys(DB.fav).length + ')', sid)}</div>
  <div class="chips">${chip('a', '', '🏋️ Ogni attrezzo', sid)}${atts.map(a => chip('a', a, a === 'Panca' ? 'Su panca' : a, sid)).join('')}</div>
  <div class="chips">${chip('g', '', 'Tutti i muscoli', sid)}${Object.entries(GRUPPI).map(([k, v]) => chip('g', k, v, sid)).join('')}</div>
  <div class="chips">${chip('f', '', 'Ogni obiettivo', sid)}${Object.entries(FIN).map(([k, v]) => chip('f', k, v === 'Tonificare' ? 'Per tonificare' : v === 'Forza' ? 'Per la forza' : 'Per la massa', sid)).join('')}</div>
  <div class="chips">${chip('l', '', 'Un braccio o due', sid)}${Object.entries(LATO).map(([k, v]) => chip('l', k, v, sid)).join('')}</div>
`;
}
const libRes = () => { const list = filt(lib), str = lib.mode === 'str'; return `<div class="count">${list.length} di ${EX.filter(e => avail(e) && !!e.str === str).length} ${str ? 'esercizi di stretching e postura · tocca + per aggiungerli a una scheda' : 'esercizi'}</div>
  <div id="list">${list.map(e => exRow(e, 'mtog')).join('') || '<p class="count">Nessun risultato.</p>'}</div>`; };
function libView() { return `<div class="sbar" style="padding:0 0 8px"><button class="ghost" data-act="presets">📋 Programmi pronti (forza · massa · tonificare)</button></div>${filters(lib, 'lib', 'q')}<div id="libres">${libRes()}</div>`; }
const pickRes = pid => { const list = filt(pick), str = pick.mode === 'str'; return `<div class="count">${list.length} di ${EX.filter(e => avail(e) && !!e.str === str).length} ${str ? 'stretching · tocca + per aggiungerli a fine seduta' : 'esercizi'}</div>${list.map(e => exRow(e, 'ptog', pid)).join('') || '<p class="count">Nessun risultato.</p>'}`; };
const custView = cp => planView(cp, cp.profilo);
function custTools(cp) {
  const open = pick.open || !cp.ex.length, list = open ? filt(pick) : [];
  return `<div class="ctools"><button class="ghost" data-act="presets" data-pid="${cp.id}">📋 Programma pronto</button><button class="ghost" data-act="wiz" data-pid="${cp.id}">✨ Proponimi esercizi</button><button class="ghost" data-act="pstr">🧘 Aggiungi stretching</button>${cp.ex.length ? `<button class="ghost" data-act="ptoggle">${open ? '▲ Chiudi elenco' : '＋ Aggiungi esercizi'}</button>` : ''}<button class="ghost" data-act="ren" data-id="${cp.id}">✏ Rinomina giorno</button><button class="ghost" data-act="week">📅 Piano della settimana</button></div>` +
    (open ? `<section class="picker"><h3>Scegli muscolo e attrezzo, poi tocca + per aggiungere</h3>${filters(pick, 'pk', 'pq')}<div id="pkres" data-pid="${cp.id}">${pickRes(cp.id)}</div></section>` : '');
}
const chip = (t, v, l, sid) => { const st = sid === 'pk' ? pick : lib; return `<button class="chip ${st[t] === v ? 'on' : ''}" style="--gc:${t === 'g' && GCOL[v] ? GCOL[v] : 'transparent'}" data-act="chip" data-s="${sid}" data-t="${t}" data-v="${esc(v)}">${t === 'g' && GCOL[v] ? '<u></u>' : ''}${esc(l)}</button>`; };

/* ---------- render ---------- */
function render(keep) {
  lastDay = today();
  const y = window.scrollY;
  const t = TABS.find(x => x.id === tab);
  $('#ttl').innerHTML = tab === 'home' ? 'Allenamento SKS<small>' + esc(fmtLong(today())) + '</small>' : tab === 'lib' ? 'Esercizi<small>Libreria ricercabile · ' + EX.filter(avail).length + ' esercizi con i tuoi attrezzi (' + EX.length + ' in tutto)</small>' : esc(planOf(tabPlan(tab)).nome) + '<small>' + (planOf(tabPlan(tab)).sotto ? esc(planOf(tabPlan(tab)).sotto) + ' · ' : '') + pl(rtList(tabPlan(tab)).length, 'esercizio scelto', 'esercizi scelti') + ' da te</small>';
  $('#nav').innerHTML = TABS.map(x => { let a = x.a, full = x.full; const nm = DB.names[tabPlan(x.id)]; if (nm) { a = (nm.m || '').split(/[,+·\/]/).map(v => v.trim()).filter(Boolean); if (a.length > 4) a = [...a.slice(0, 3), '+' + (a.length - 3)]; if (!a.length) a = [(nm.n || 'Scheda').trim()]; const cut = (v, n) => v.slice(0, n).replace(/\s+\S{0,2}$/, '').trim() + '.';   /* "Core e addome" → "Core.", non "Core e." */ a = a.map(v => v.length > 8 ? cut(v, 6) : v);   /* "Avambracci" → "Avambr.": entra nel bottone anche a 320 px */ full = nm.n + (nm.m ? ': ' + nm.m : ''); if (!nm.m && nm.n.length > 7) a = [cut(nm.n, 7)]; }
    return `<button class="${x.id === tab ? 'on' : ''}" data-act="tab" data-id="${x.id}" aria-label="${esc(full)}"><i>${x.b}</i><span>${a.map(esc).join('<br>')}</span></button>`; }).join('');
  let h;
  const training = TR.on && CUST.includes(TR.pid) && tab === (TR.pid === 'gA' ? 'giulia' : TR.pid) && planOf(TR.pid).ex.length;
  document.body.classList.toggle('training', !!training);
  if (training) { const p = planOf(TR.pid); $('#ttl').innerHTML = esc(p.nome) + '<small>Allenamento in corso · esercizio ' + (Math.min(TR.i, p.ex.length - 1) + 1) + ' di ' + p.ex.length + '</small>'; h = trainView(); }
  else if (tab === 'home') h = homeView();
  else if (tab === 'lib') h = libView();
  else if (tab === 'giulia') {
    h = custView(planOf('gA'));
  } else if (CUST.includes(tab)) {
    h = custView(planOf(tab));
  } else h = planView(planOf(tab), 'io');
  $('#main').innerHTML = h;
  const bw = $('#main .barsw'); if (bw) bw.scrollLeft = bw.scrollWidth;
  if (training && TR.how) { const f = $('#main [data-fig]'); if (f) FIG3.mount(f, byId[f.dataset.fig], FIG.mount); loadMine($('#main')); }
  if (keep) window.scrollTo(0, y);
}
function go(id) { if (TR.on && id !== (TR.pid === 'gA' ? 'giulia' : TR.pid)) { TR.on = false; trSave(); } if (id !== tab) { prepEdit = false; pick.open = false; } tab = id; lastGo = Date.now(); location.hash = id; render(); window.scrollTo(0, 0); }

/* ---------- Home: oggi, andamento, qualità, consigli, valutazione delle giornate ---------- */
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const fmtLong = d => { const t = new Date(d + 'T12:00:00'); return WD[t.getDay()] + ' ' + t.getDate() + ' ' + MESI[t.getMonth()]; };
const mondayOf = d => { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() - (t.getDay() + 6) % 7); return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const PUSH = ['petto', 'spalle', 'tricipiti'], PULL = ['schiena', 'bicipiti', 'avambracci'];
const SKIP_G = [];   // tutti i gruppi (gambe e addome compresi) entrano nelle valutazioni
const gName = g => GRUPPI[g].toLowerCase();
// spalle: solo i press contano come "spinta"; alzate, face pull e deltoidi posteriori sono neutri (stanno bene sia con spinta sia con tirata)
const shPress = e => e.g === 'spalle' && /press|military|arnold|spinta/i.test(e.n);
const isPush = e => e.g === 'petto' || e.g === 'tricipiti' || shPress(e);
const isPull = e => PULL.includes(e.g) || (e.g === 'spalle' && /face pull|posterior|rear|reverse/i.test(e.n));
const classG = e => (e.g === 'spalle' && !shPress(e)) || e.g === 'addome' ? null : e.g;   // gruppo ai fini dell'abbinamento (addome e alzate spalle sono accessori neutri)
const weekHas = (set, notPid) => plannedDays().some(pid => pid !== notPid && rtList(pid).some(x => byId[x.e] && (set === PUSH ? isPush(byId[x.e]) : isPull(byId[x.e]))));
// giudizio sull'abbinamento dei gruppi muscolari di una giornata
function pairing(pid) {
  const L = rtList(pid).filter(x => byId[x.e]); const Gall = [...new Set(L.map(x => byId[x.e].g).filter(g => !SKIP_G.includes(g)))]; if (!Gall.length) return null;
  const G = [...new Set(L.map(x => classG(byId[x.e])).filter(g => g && !SKIP_G.includes(g)))]; const shAcc = Gall.includes('spalle') && !G.includes('spalle'), hasAb = Gall.includes('addome');
  if (!G.length) { if (Gall.every(g => g === 'addome')) return {ok: true, title: 'addome: giornata di core', why: 'Solo esercizi per l’addome: va bene da sola (anche a casa) o in coda a qualsiasi altro giorno. Alterna zona alta, bassa e obliqui.', alt: '', G: Gall, near: [], kind: 'split'};
    return {ok: true, title: `${Gall.map(gName).join(' + ')}: giornata di rifinitura`, why: 'Solo esercizi accessori (alzate spalle, face pull, addome): vanno bene da soli o aggiunti a qualunque altro giorno.', alt: '', G: Gall, near: [], kind: 'split'}; }
  const sub = (a, set) => a.every(g => set.includes(g)), has = g => G.includes(g);
  const list = Gall.map(gName).join(' + '), accNote = (shAcc ? ' Le spalle qui sono alzate/face pull: accessori che stanno bene con qualsiasi abbinamento.' : '') + (hasAb ? ' L’addome sta bene in qualsiasi giorno: mettilo per ultimo.' : '');
  let ok = true, title, why, alt = '', kind = 'split';
  if (G.length === 1) { const g = G[0]; const best = {petto: 'tricipiti o spalle (stessa spinta)', schiena: 'bicipiti (stessa tirata) o petto (antagonisti)', spalle: 'petto e tricipiti, oppure da sole con braccia', bicipiti: 'schiena o tricipiti', tricipiti: 'petto o bicipiti', avambracci: 'schiena e bicipiti', gambe: hasAb ? 'spalle o petto (muscoli lontani che non si disturbano)' : 'addome, oppure spalle (muscoli lontani che non si disturbano)'}[g];
    title = `${list}: giornata dedicata, va bene`; why = `Un solo gruppo${L.length > 1 ? ' con più esercizi' : ''}: ottimo per concentrarsi. Se vuoi accorciare la settimana si abbina bene con ${best}.` + accNote; }
  else if (has('gambe')) { kind = 'full'; const up = G.filter(g => g !== 'gambe'); title = `${list}: gambe + parte alta (corpo intero)`;
    why = `Gambe insieme a ${up.map(gName).join(' e ')}: va bene se tieni 6-9 esercizi e metti le gambe per prime (squat, affondi, stacchi alla Smith sono i più pesanti), poi la parte alta, addome alla fine.` + accNote;
    if (L.length > 9) { ok = false; alt = 'Con più di 9 esercizi conviene dividere: gambe (+ addome) in un giorno, parte alta in un altro.'; } }
  else if (sub(G, PUSH)) { title = `${list}: abbinamento classico di spinta`; why = 'Petto, spalle e tricipiti spingono insieme: il tricipite e il deltoide anteriore sono già caldi dopo le spinte, quindi li finisci con pochi esercizi. Giorno dopo: schiena e bicipiti.' + accNote; }
  else if (sub(G, PULL)) { title = `${list}: abbinamento classico di tirata`; why = 'Schiena, bicipiti e avambracci tirano insieme: il bicipite lavora già nei rematori e nelle trazioni, lo chiudi con 1-2 curl. Giorno dopo: petto, spalle, tricipiti.' + accNote; }
  else if (sub(G, ['bicipiti', 'tricipiti', 'avambracci'])) { title = `${list}: giornata braccia`; why = 'Bicipiti e tricipiti sono antagonisti: alternarli tiene il braccio irrorato e il recupero breve. Mettila a distanza di un giorno da spinta e tirata.' + accNote; }
  else if (has('petto') && has('schiena') && sub(G, ['petto', 'schiena', 'spalle'])) { title = `${list}: antagonisti, abbinamento ottimo`; why = 'Petto e schiena sono antagonisti: puoi alternare una spinta e una tirata (superserie) con recuperi brevi, le spalle restano equilibrate.' + accNote; }
  else if (G.length >= 4) { kind = 'full'; title = `${list}: parte alta completa`; why = 'Tutta la parte alta in un giorno va bene se ti alleni 2-3 volte a settimana e tieni 6-8 esercizi: uno-due per gruppo, prima i multiarticolari.'; if (L.length > 9) { ok = false; alt = 'Con più di 9 esercizi conviene dividere: spinta (petto, spalle, tricipiti) in un giorno e tirata (schiena, bicipiti) in un altro.'; } }
  else { ok = false; kind = 'mixed'; const push = G.filter(g => PUSH.includes(g)), pull = G.filter(g => PULL.includes(g));
    title = `${list}: abbinamento misto, si può fare meglio`;
    why = `${push.map(gName).join(' e ')} ${push.length > 1 ? 'spingono' : 'spinge'}, ${pull.map(gName).join(' e ')} ${pull.length > 1 ? 'tirano' : 'tira'}: nessuna interferenza grave, ma non sfrutti il “pre-riscaldamento” che hai quando abbini muscoli che lavorano insieme.`;
    alt = 'Abbinamenti consigliati: petto + tricipiti (+ spalle), schiena + bicipiti, oppure petto + schiena come antagonisti. ' + (has('petto') && has('bicipiti') ? 'Qui: sposta i bicipiti nel giorno della schiena e metti i tricipiti con il petto.' : has('schiena') && has('tricipiti') ? 'Qui: sposta i tricipiti nel giorno del petto e metti i bicipiti con la schiena.' : has('spalle') && has('schiena') && !has('petto') ? 'Qui: le spalle rendono di più con il petto; con la schiena vanno bene solo deltoidi posteriori e face pull.' : 'Sposta il gruppo “fuori posto” in un altro giorno.'); }
  // stesso gruppo il giorno prima o dopo
  const idx = DAYS.findIndex(([t]) => dayPid(t) === pid), near = [];
  if (idx >= 0) [idx - 1, idx + 1].forEach(j => { const d = DAYS[(j + 7) % 7]; const pid2 = dayPid(d[0]); if (pid2 === pid) return; const G2 = new Set(rtList(pid2).filter(x => byId[x.e]).map(x => byId[x.e].g)); G.filter(g => G2.has(g)).forEach(g => { if (!near.some(n => n.g === g)) near.push({g, day: d[2]}); }); });
  return {ok, title, why, alt, G: Gall, near, kind};
}
const dayPid = tid => tabPlan(tid);
const plannedDays = () => DAYS.filter(([tid]) => rtList(dayPid(tid)).length).map(([tid]) => dayPid(tid));
// valuta l'insieme di esercizi scelti per un giorno: muscoli coperti, equilibrio spinta/tirata, ordine, volume, durata, doppioni, attrezzi
function evalDay(pid) {
  const L = rtList(pid).filter(x => byId[x.e]); if (!L.length) return null;
  const p = planOf(pid), prof = p.profilo || 'io', pros = [], cons = [], tips = []; let score = 10;
  const sets = x => (DB.cur[pk(prof, x.e)] || {sets: []}).sets.length || x.s;
  const tot = L.reduce((t, x) => t + sets(x), 0), mins = Math.round(L.reduce((t, x) => t + sets(x) * (40 + secs(x.rec)), 0) / 60);
  const gs = {}; L.forEach(x => { const e = byId[x.e]; gs[e.g] = (gs[e.g] || 0) + sets(x); (e.g2 || []).forEach(g => { gs[g] = (gs[g] || 0) + sets(x) / 2; }); });
  const groups = Object.keys(gs), upper = groups.filter(g => PUSH.includes(g) || PULL.includes(g)).length > 0;
  const push = L.reduce((t, x) => t + (isPush(byId[x.e]) ? sets(x) : 0), 0), pull = L.reduce((t, x) => t + (isPull(byId[x.e]) ? sets(x) : 0), 0);
  const n = L.length;
  if (n >= 4 && n <= 8) pros.push(`${n} esercizi: numero giusto per una seduta completa ma gestibile.`);
  else if (n < 3) { cons.push(`Solo ${pl(n, 'esercizio', 'esercizi')}: seduta corta, difficile coprire bene i muscoli.`); score -= 2; tips.push('Aggiungi almeno un esercizio multiarticolare (es. panca Smith, lat machine, rematore) per arrivare a 4-6.'); }
  else if (n > 9) { cons.push(`${n} esercizi sono tanti: la qualità delle ultime serie cala.`); score -= 1.5; tips.push('Togli gli esercizi che lavorano gli stessi muscoli e tieni 6-8 esercizi.'); }
  if (tot >= 12 && tot <= 24) pros.push(`${tot} serie totali: volume adatto per progredire senza sfinirsi.`);
  else if (tot < 10) { cons.push(`${tot} serie in tutto: volume basso.`); score -= 1; tips.push('Porta le serie a 3-4 per esercizio.'); }
  else if (tot > 28) { cons.push(`${tot} serie: volume alto, servono più di ${mins} minuti.`); score -= 1.5; tips.push('Riduci a 3 serie per esercizio o sposta qualcosa in un altro giorno.'); }
  if (mins > 80) { cons.push(`Durata stimata ~${mins} minuti: lunga per mantenere intensità.`); score -= 1; }
  else if (mins >= 25) pros.push(`Durata stimata ~${mins} minuti.`);
  const pr = pairing(pid), mixed = pr && (pr.kind === 'full' || pr.kind === 'mixed');
  if (pr) { if (pr.ok) pros.push(pr.title + '. ' + pr.why); else { cons.push(pr.title + '. ' + pr.why); score -= 1; if (pr.alt) tips.push(pr.alt); }
    pr.near.forEach(z => { cons.push(`${GRUPPI[z.g]} anche ${z.day.toLowerCase()}: due giorni di fila sullo stesso muscolo, servono 48 ore di recupero.`); score -= 0.5; tips.push(`Sposta ${gName(z.g)} in un giorno non consecutivo oppure lascia un giorno di pausa.`); }); }
  else pros.push(`Giornata di ${groups.map(gName).join(' e ')}.`);
  if (mixed && push && pull) { const r = push / pull; if (r >= 0.5 && r <= 2) pros.push('Spinta e tirata in equilibrio (petto/spalle/tricipiti contro schiena/bicipiti): bene per postura e spalle.'); else { cons.push(r > 2 ? 'Molta più spinta che tirata: con il tempo le spalle vanno avanti.' : 'Molta più tirata che spinta.'); score -= 1; tips.push(r > 2 ? 'Aggiungi un rematore o un face pull, oppure togli una spinta.' : 'Aggiungi una spinta per il gruppo che già alleni qui (es. press per le spalle) oppure togli una tirata.'); } }
  else if (upper && n >= 4 && ((push && !pull && !weekHas(PULL, pid)) || (pull && !push && !weekHas(PUSH, pid)))) { cons.push(push ? 'In tutta la settimana ci sono solo spinte, nessuna tirata.' : 'In tutta la settimana ci sono solo tirate, nessuna spinta.'); score -= 1; tips.push(push ? 'Metti almeno un rematore o una lat machine in uno dei giorni.' : 'Metti almeno una spinta (panca Smith o press con manubri) in uno dei giorni.'); }
  const fi = L.findIndex(x => byId[x.e].tipo === 'iso'), fc = L.findIndex(x => byId[x.e].tipo === 'comp');
  if (fc >= 0 && fi >= 0 && fi < fc) { cons.push(`“${byId[L[fi].e].n}” (isolamento) viene prima dei multiarticolari.`); score -= 1; tips.push('Metti prima i multiarticolari (quando sei fresco), poi gli esercizi di isolamento.'); }
  else if (fc >= 0) pros.push('Ordine giusto: multiarticolari prima, isolamento dopo.');
  const keys = {}; L.forEach(x => { const k = mkey(byId[x.e]) + '|' + byId[x.e].tipo; (keys[k] = keys[k] || []).push(byId[x.e].n); });
  Object.values(keys).filter(a => a.length > 1).forEach(a => { cons.push(`Doppione: ${a.join(' e ')} lavorano esattamente gli stessi muscoli.`); score -= 0.5; });
  const na = L.filter(x => !avail(byId[x.e])); if (na.length) { cons.push(na.length === 1 ? 'Un esercizio con un attrezzo che hai segnato come non disponibile.' : `${na.length} esercizi con attrezzi che hai segnato come non disponibili.`); score -= 1; tips.push('Sostituiscili in Modifica → Aggiungi esercizi (filtra per attrezzo).'); }
  const longRec = L.filter(x => secs(x.rec) >= 150).length; if (longRec && longRec === n && L.some(x => byId[x.e].tipo === 'iso')) tips.push('Sugli esercizi di isolamento bastano 60-90 secondi di recupero.');
  score = Math.max(1, Math.min(10, Math.round(score * 2) / 2));
  const grade = score >= 9 ? 'ottima' : score >= 7 ? 'buona' : score >= 5 ? 'da sistemare' : 'da rivedere', icon = score >= 9 ? '🏆' : score >= 7 ? '👍' : score >= 5 ? '🛠' : '⚠️';
  return {score, grade, icon, pros, cons, tips, n, tot, mins, groups, pair: pr};
}
/* proposte concrete per un giorno: riordino, esercizi da togliere, sostituire o aggiungere (si applicano solo dopo conferma) */
const TIER = e => e.g === 'addome' ? 5 : e.tipo === 'comp' ? (e.g === 'gambe' ? 0 : e.g === 'schiena' || e.g === 'petto' ? 1 : 2) : e.tipo === 'semi' ? 3 : e.tipo === 'iso' ? 4 : 5;   // addome sempre in coda
const POST = /stacco|rdl|pull-?through|hip thrust|leg curl|kickback/i, KNEE = /squat|affond|bulgar|leg extension|split/i;
const exScore = e => (DB.fav[e.id] ? 12 : 0) + abBonus(e, abPref(), 10) + (profAtt().includes(e.a) ? 5 : 0) + (e.prio ? 20 : 0) + (e.tipo === 'comp' ? 8 : 0) + (e.unCavo ? 2 : 0) - (e.due ? 6 : 0) - (e.one ? 3 : 0);
const PROP = {pid: null, list: []};
function proposeDay(pid) {
  const L = rtList(pid).filter(x => byId[x.e]); if (!L.length) return [];
  const out = [], ids = () => L.map(x => x.e), keys = () => new Set(L.map(x => mkey(byId[x.e])));
  const best = (g, test, keepKey) => EX.filter(e => avail(e) && autoOk(e) && !e.str && e.g === g && !ids().includes(e.id) && (mkey(e) === keepKey || !keys().has(mkey(e))) && (!test || test(e))).sort((a, b) => exScore(b) - exScore(a))[0];
  const item = e => { const pr = presOf(e, 'massa') || {s: 3, r: '8-12', rec: '90 s'}; return {e: e.id, s: pr.s, r: pr.r, rec: pr.rec, obj: (e.fin || []).includes('massa') ? 'massa' : undefined}; };
  // 1. doppioni → togli il secondo (non preferito)
  const seen = {}; L.forEach(x => { const e = byId[x.e], k = mkey(e) + '|' + e.tipo; if (seen[k]) { const keep = (!avail(seen[k]) && avail(e)) || (DB.fav[e.id] && !DB.fav[seen[k].id]) ? seen[k] : e; out.push({t: 'remove', id: keep.id, title: `Togli “${keep.n}”`, why: `Lavora esattamente gli stessi muscoli di “${(keep === e ? seen[k] : e).n}”: basta uno dei due.`}); } else seen[k] = e; });
  // 2. attrezzi non disponibili → sostituisci
  L.forEach(x => { const e = byId[x.e]; if (avail(e) || out.some(o => o.t === 'remove' && o.id === e.id)) return; const sub = best(e.g, c => mkey(c) === mkey(e), mkey(e)) || best(e.g, c => c.tipo === e.tipo) || best(e.g); if (sub) out.push({t: 'swap', id: e.id, nid: sub.id, title: `Sostituisci “${e.n}” con “${sub.n}”`, why: `${e.a}: attrezzo segnato come non disponibile. ${sub.n} allena ${mkey(sub) === mkey(e) ? 'gli stessi muscoli' : 'muscoli simili'} con ${sub.a.toLowerCase()}.`}); else out.push({t: 'remove', id: e.id, title: `Togli “${e.n}”`, why: `${e.a}: attrezzo non disponibile e nessuna alternativa trovata.`}); });
  // 3. troppi esercizi → togli gli isolamenti meno importanti oltre l'ottavo
  const removed = new Set(out.filter(o => o.t === 'remove').map(o => o.id)); let n = L.length - removed.size;
  const live0 = L.filter(x => !removed.has(x.e)).map(x => byId[x.e]), onlyAb = live0.filter(e => e.g === 'addome').length === 1;
  if (n > Math.max(9, eqRule() ? eqCfg().n : 0)) { live0.filter(e => !(onlyAb && e.g === 'addome')).sort((a, b) => TIER(b) - TIER(a) || exScore(a) - exScore(b)).slice(0, n - 8).forEach(e => { removed.add(e.id); out.push({t: 'remove', id: e.id, title: `Togli “${e.n}”`, why: 'Con più di 9 esercizi la qualità delle ultime serie cala: questo è il meno prioritario.'}); }); n = L.length - removed.size; }
  // 4. equilibrio spinta/tirata e gambe
  const live = L.filter(x => !removed.has(x.e)).map(x => byId[x.e]), has = g => live.some(e => e.g === g || (e.g2 || []).includes(g));
  const push = live.some(isPush), pull = live.some(isPull), room = () => live.length + out.filter(o => o.t === 'add').length < 9;   /* le aggiunte non devono riportare il giorno sopra i 9 esercizi */
  const prk = pairing(pid), mixedP = prk && (prk.kind === 'full' || prk.kind === 'mixed');
  if (push && !pull && live.length >= 3 && room() && !weekHas(PULL, pid)) { const c = best('schiena', e => e.tipo !== 'iso'); if (c) out.push({t: 'add', nid: c.id, title: `Aggiungi “${DB.fav[c.id] ? '⭐ ' : ''}${c.n}”`, why: 'In tutta la settimana ci sono solo spinte: una tirata per la schiena protegge le spalle e la postura.'}); }
  if (pull && !push && live.length >= 3 && room() && !weekHas(PUSH, pid)) { const c = best('petto', e => e.tipo !== 'iso') || best('spalle', e => e.tipo !== 'iso'); if (c) out.push({t: 'add', nid: c.id, title: `Aggiungi “${DB.fav[c.id] ? '⭐ ' : ''}${c.n}”`, why: 'In tutta la settimana ci sono solo tirate: manca una spinta per petto o spalle.'}); }
  if (mixedP && push && pull) { const nPs = live.filter(isPush).length, nPl = live.filter(isPull).length;
    if (nPs >= nPl * 2 + 1 && room()) { const c = best('schiena'); if (c) out.push({t: 'add', nid: c.id, title: `Aggiungi “${DB.fav[c.id] ? '⭐ ' : ''}${c.n}”`, why: `${nPs} esercizi di spinta contro ${pl(nPl, 'esercizio', 'esercizi')} di tirata: riequilibra con un altro esercizio per la schiena.`}); }
    if (nPl >= nPs * 2 + 1 && room()) { const c = best('petto') || best('spalle'); if (c) out.push({t: 'add', nid: c.id, title: `Aggiungi “${DB.fav[c.id] ? '⭐ ' : ''}${c.n}”`, why: `${nPl} esercizi di tirata contro ${pl(nPs, 'esercizio', 'esercizi')} di spinta: aggiungi una spinta.`}); } }
  if (has('gambe')) { const legs = live.filter(e => e.g === 'gambe'); const knee = legs.some(e => KNEE.test(e.n)), post = legs.some(e => POST.test(e.n));
    if (knee && !post && room()) { const c = best('gambe', e => POST.test(e.n)); if (c) out.push({t: 'add', nid: c.id, title: `Aggiungi “${DB.fav[c.id] ? '⭐ ' : ''}${c.n}”`, why: 'Hai solo squat/affondi: manca un esercizio per femorali e glutei (catena posteriore).'}); }
    if (post && !knee && room()) { const c = best('gambe', e => KNEE.test(e.n)); if (c) out.push({t: 'add', nid: c.id, title: `Aggiungi “${DB.fav[c.id] ? '⭐ ' : ''}${c.n}”`, why: 'Hai solo stacchi/femorali: manca uno squat o un affondo per i quadricipiti.'}); } }
  // 4b. nessun esercizio per l'addome in tutta la settimana → uno alla fine della giornata più lunga
  if (abRule() && live.some(e => e.g !== 'addome' && !e.str) && !live.some(e => e.g === 'addome' && !e.str)) { const c = best('addome'); if (c) out.push({t: 'add', nid: c.id, title: `Aggiungi “${DB.fav[c.id] ? '⭐ ' : ''}${c.n}”`, why: 'La tua regola: un esercizio di addome alla fine di ogni allenamento.'}); }
  else if (!has('addome') && live.length >= 4 && room() && !plannedDays().some(p2 => p2 !== pid && rtList(p2).some(x => byId[x.e] && byId[x.e].g === 'addome')) && !out.some(o => o.t === 'add' && byId[o.nid].g === 'addome')) { const c = best('addome'); if (c) out.push({t: 'add', nid: c.id, title: `Aggiungi “${DB.fav[c.id] ? '⭐ ' : ''}${c.n}”`, why: 'In tutta la settimana non c’è nessun esercizio per l’addome: uno alla fine della seduta basta per il core (schiena protetta, postura).'}); }
  // 5. pochi esercizi → aggiungi un multiarticolare per il gruppo principale
  if (n + out.filter(o => o.t === 'add').length < 4) { const main = Object.entries(live.reduce((m, e) => { m[e.g] = (m[e.g] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1])[0]; const g = main ? main[0] : 'schiena'; const c = best(g, e => e.tipo === 'comp') || best(g); if (c) out.push({t: 'add', nid: c.id, title: `Aggiungi “${DB.fav[c.id] ? '⭐ ' : ''}${c.n}”`, why: `Con meno di 4 esercizi la seduta è corta: un altro esercizio per ${GRUPPI[g].toLowerCase()}.`}); }
  // 6. ordine: gambe e multiarticolari grandi prima, poi spalle/braccia, semi, isolamento, addome
  const finalIds = L.filter(x => !removed.has(x.e)).map(x => { const sw = out.find(o => o.t === 'swap' && o.id === x.e); return sw ? sw.nid : x.e; }).concat(out.filter(o => o.t === 'add').map(o => o.nid));
  const sorted = finalIds.slice().sort((a, b) => TIER(byId[a]) - TIER(byId[b]));
  const curOrder = L.filter(x => !removed.has(x.e)).map(x => x.e), curSorted = curOrder.slice().sort((a, b) => TIER(byId[a]) - TIER(byId[b]));
  if (curOrder.join() !== curSorted.join()) out.push({t: 'order', order: sorted, title: 'Riordina gli esercizi', why: 'Prima gambe e multiarticolari grandi (schiena, petto), poi spalle e spinte minori, poi isolamento e addome: così fai gli esercizi pesanti quando sei fresco. Nuovo ordine: ' + sorted.map((id, i) => (i + 1) + '. ' + byId[id].n.split(' (')[0]).join(' · ')});
  else if (out.some(o => o.t === 'add' || o.t === 'swap') && finalIds.join() !== sorted.join()) out.push({t: 'order', order: sorted, title: 'Metti i nuovi esercizi al posto giusto', why: 'Nuovo ordine: ' + sorted.map((id, i) => (i + 1) + '. ' + byId[id].n.split(' (')[0]).join(' · ')});
  return out;
}
function proposeApply(pid, chosen) {
  let L = rtList(pid).slice(); const done = [];
  chosen.forEach(o => { if (o.t === 'remove') { L = L.filter(x => x.e !== o.id); done.push(o.title); }
    else if (o.t === 'swap') { const i = L.findIndex(x => x.e === o.id); const e = byId[o.nid], pr = presOf(e, (L[i] || {}).obj || 'massa') || presOf(e, 'massa') || {s: 3, r: '8-12', rec: '90 s'}; const it = {e: o.nid, s: pr.s, r: pr.r, rec: pr.rec, obj: L[i] && L[i].obj && presOf(e, L[i].obj) ? L[i].obj : undefined}; if (i >= 0) L[i] = it; else L.push(it); done.push(o.title); }
    else if (o.t === 'add') { if (!L.some(x => x.e === o.nid)) { const e = byId[o.nid], pr = presOf(e, 'massa') || {s: 3, r: '8-12', rec: '90 s'}; L.push({e: o.nid, s: pr.s, r: pr.r, rec: pr.rec, obj: (e.fin || []).includes('massa') ? 'massa' : undefined}); } done.push(o.title); } });
  const ord = chosen.find(o => o.t === 'order'); if (ord) { L.sort((a, b) => TIER(byId[a.e]) - TIER(byId[b.e])); done.push('Riordinati'); }
  DB.rt[pid] = abRule() ? abTail(L) : L; save(); return done;
}
/* ---------- riorganizza la settimana: quali gruppi allenare insieme e in quale giorno ---------- */
const SPLITS = {1: [['gambe', 'petto', 'schiena', 'spalle', 'bicipiti', 'tricipiti', 'avambracci', 'addome']], 2: [['petto', 'spalle', 'tricipiti', 'addome'], ['gambe', 'schiena', 'bicipiti', 'avambracci']], 3: [['petto', 'spalle', 'tricipiti'], ['schiena', 'bicipiti', 'avambracci'], ['gambe', 'addome']], 4: [['petto', 'tricipiti'], ['schiena', 'bicipiti'], ['gambe', 'addome'], ['spalle', 'avambracci']]};
const SPLIT_NAMES = {1: ['Corpo intero'], 2: ['Spinta + Addome', 'Gambe + Tirata'], 3: ['Spinta', 'Tirata', 'Gambe + Addome'], 4: ['Petto + Tricipiti', 'Schiena + Bicipiti', 'Gambe + Addome', 'Spalle + Avambracci']};
const SPLIT_WHY = {1: 'Con un solo giorno fai tutto il corpo: gambe per prime (le più pesanti), poi i multiarticolari della parte alta (panca, lat machine, rematore), poi spalle e braccia, addome alla fine. Tieni 7-9 esercizi.',
  2: 'Con due giorni il migliore abbinamento è spinta / tirata: petto, spalle e tricipiti lavorano insieme quando spingi; schiena, bicipiti e avambracci quando tiri. Le gambe vanno con la tirata (stacchi e rematori si fanno bene insieme) e l’addome chiude il giorno di spinta.',
  3: 'Con tre giorni: spinta (petto, spalle, tricipiti), tirata (schiena, bicipiti, avambracci) e un giorno per gambe e addome, così le gambe hanno una seduta tutta per loro e il core si allena quando la schiena è riposata.',
  4: 'Con quattro giorni: petto con tricipiti e schiena con bicipiti (il braccio è già caldo dopo il gruppo grande), gambe con addome in un giorno a parte, spalle riposate con gli avambracci nell’ultimo.'};
const permute = a => a.length <= 1 ? [a] : a.flatMap((x, i) => permute([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
function proposeWeek() {
  const upperOf = pid => rtList(pid).filter(x => byId[x.e]);
  const pids = DAYS.map(([t]) => dayPid(t)).filter(pid => upperOf(pid).length); if (!pids.length) return null;
  const D = Math.min(4, pids.length);
  const keep = pids.length > D ? pids.slice().sort((a, b) => upperOf(b).length - upperOf(a).length).slice(0, D).sort((a, b) => pids.indexOf(a) - pids.indexOf(b)) : pids;
  const blocks = SPLITS[D], names = SPLIT_NAMES[D];
  const cnt = keep.map(pid => { const m = {}; upperOf(pid).forEach(x => { m[byId[x.e].g] = (m[byId[x.e].g] || 0) + 1; }); return m; });
  let best = null, bestS = -1;
  permute(keep.map((_, i) => i)).forEach(perm => { let sc = 0; blocks.forEach((b, i) => b.forEach(g => { sc += cnt[perm[i]][g] || 0; })); if (sc > bestS) { bestS = sc; best = perm; } });
  const target = {}, plan = keep.map(pid => ({pid, name: '', groups: []}));
  blocks.forEach((b, i) => { const pid = keep[best[i]]; b.forEach(g => { if (!(g === 'addome' && abRule())) target[g] = pid; }); plan[best[i]].name = names[i]; plan[best[i]].groups = b; });
  const moves = []; pids.forEach(pid => upperOf(pid).forEach(x => { const to = target[byId[x.e].g]; if (to && to !== pid) moves.push({e: x.e, from: pid, to}); }));
  plan.forEach(d => { d.n = upperOf(d.pid).filter(x => target[byId[x.e].g] === d.pid).length + moves.filter(m => m.to === d.pid).length; d.gl = d.groups.filter(g => pids.some(pid => upperOf(pid).some(x => byId[x.e].g === g))); });
  return {D, plan, moves, why: SPLIT_WHY[D], dropped: pids.filter(pid => !keep.includes(pid))};
}
function weekPropHtml() {
  const w = proposeWeek(); if (!w) return `<h2 style="padding-right:44px">🔀 Riorganizza i muscoli per giorno</h2><p class="vnote">Nessun esercizio nelle schede: aggiungi prima gli esercizi.</p>`;
  const dn = pid => planOf(pid).nome;
  return `<h2 style="padding-right:44px">🔀 Riorganizza i muscoli per giorno</h2>
   <p class="vnote">Ho guardato tutti gli esercizi scelti nei ${w.D} giorni di allenamento${w.dropped.length ? ' (' + w.dropped.map(dn).join(', ') + ': i loro esercizi vengono spostati negli altri giorni)' : ''}. ${esc(w.why)}</p>
   <h3 style="margin:12px 0 6px">Come diventerebbe</h3>
   ${w.plan.map(d => `<div class="dayrow" style="cursor:default"><span class="dn">${esc(dn(d.pid).slice(0, 3))}</span><span class="t"><b>${esc(dn(d.pid))} → ${esc(d.name)}</b><small>${d.gl.map(gName).join(', ') || 'nessun esercizio al momento'} · ${pl(d.n, 'esercizio', 'esercizi')}</small></span></div>`).join('')}
   ${w.moves.length ? `<h3 style="margin:12px 0 6px">Spostamenti (${w.moves.length})</h3><ul class="evl tip">${w.moves.map(m => `<li>“${esc(byId[m.e].n)}” (${gName(byId[m.e].g)}): da <b>${esc(dn(m.from))}</b> a <b>${esc(dn(m.to))}</b></li>`).join('')}</ul>
   <p class="vnote">Pesi, note e storico restano. Dopo lo spostamento ogni giorno viene riordinato (multiarticolari prima) e prende il nome del gruppo.</p>
   <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:10px 18px" data-act="weekapply">✓ Sì, sposta gli esercizi</button><button class="ghost" data-act="no">No, lascia così</button></div>` : '<p class="gn" style="margin-top:10px">✅ La settimana è già organizzata così: niente da spostare.</p>'}`;
}
function applyWeek(w) {
  w.moves.forEach(m => { const L = rtList(m.from), i = L.findIndex(x => x.e === m.e); if (i < 0) return; const [it] = L.splice(i, 1); if (!rtList(m.to).some(x => x.e === m.e)) rtList(m.to).push(it); });
  w.plan.forEach(d => { rtList(d.pid).sort((a, b) => TIER(byId[a.e]) - TIER(byId[b.e])); const old = DB.names[d.pid] || {}; DB.names[d.pid] = {n: old.n || dayName(d.pid), m: d.gl.map(g => GRUPPI[g]).join(', ')}; });
  save(); if (abRule() || eqRule()) { const f = fqPlan('ab'); if (!f.err && !f.noop) fqApply(f); }   // la regola dell'addome vale anche qui
  return w.moves.length;
}
/* ---------- frequenza di allenamento: monofrequenza (ogni muscolo 1 volta a settimana) o multifrequenza (2 volte) ----------
   Regola: gli esercizi restano ESATTAMENTE gli stessi (nessuno aggiunto, tolto o duplicato, stesse serie, ripetizioni e recuperi): si spostano solo tra i giorni.
   Si parte sempre dalla scheda salvata in questo momento. Multifrequenza: ogni muscolo con almeno 2 esercizi viene diviso su due giorni non consecutivi, bilanciando il carico;
   i muscoli gia' in 2 giorni non si muovono. Monofrequenza: torna la scheda di prima (giorni, ordine e nomi) ma con gli esercizi di adesso. I giorni con il lucchetto (DB.freqFix) non si toccano.
   Pesi correnti e storico seguono l'esercizio, anche tra giorni con profili diversi, senza perdere nulla (voci gia' del profilo di arrivo restano li' se l'esercizio torna indietro). */
let NAVLOCK = 0, FQLOCK = 0;   // dopo Applica/Annulla il secondo tocco non deve finire sulla barra sotto la finestra
const FQ_ALL = ['petto', 'schiena', 'spalle', 'bicipiti', 'tricipiti', 'avambracci', 'gambe', 'addome'];
const FQ_PRIO = ['gambe', 'petto', 'schiena', 'spalle', 'tricipiti', 'bicipiti', 'avambracci', 'addome'];   // a parita' di tipo di esercizio: prima i muscoli grandi
const FQ_AFF = {'petto|tricipiti': -2, 'schiena|bicipiti': -2, 'petto|spalle': -1, 'spalle|tricipiti': -1, 'bicipiti|tricipiti': -1, 'schiena|avambracci': -1, 'bicipiti|avambracci': -1, 'gambe|addome': -1,   // negativo = stanno bene insieme (come nella valutazione dei giorni)
  'spalle|schiena': 1, 'spalle|bicipiti': 1, 'gambe|schiena': 1.5, 'petto|bicipiti': 2, 'schiena|tricipiti': 2, 'petto|avambracci': 1.5, 'tricipiti|avambracci': 1.5};
const fqAff = (a, b) => FQ_AFF[a + '|' + b] ?? FQ_AFF[b + '|' + a] ?? 0;
function fqOk(gs, n) {   // lo stesso giudizio di pairing() sui muscoli di un giorno (le spalle contano come neutre: dipende da quali esercizi ci sono)
  const g = gs.filter(x => x !== 'addome' && x !== 'spalle'), sub = a => g.every(x => a.includes(x)); if (g.length <= 1) return true;
  if (g.includes('gambe')) return n <= 9;
  if (sub(PUSH) || sub(PULL) || sub(['bicipiti', 'tricipiti', 'avambracci']) || sub(['petto', 'schiena'])) return true;
  return g.length >= 4 && n <= 8;
}
/* ---------- regola personale (v177): un solo esercizio di addome alla fine di OGNI allenamento, in monofrequenza e in multifrequenza ----------
   Vale solo per l'account dell'amministratore (il proprietario dell'app); si spegne dal riquadro Frequenza (DB.abDay = 0). Per tutti gli altri non cambia nulla.
   Se gli esercizi di addome sono meno dei giorni si ripetono a rotazione (copie segnate abx: 1); se sono di piu', quelli in eccesso escono dalla scheda (l'anteprima lo dice). */
const abOwner = () => { const u = accUser(); return !!(u && ACC.uid === u.id && ACC.a && !ACC.b); };   // funziona anche senza rete, con l'ultimo controllo del server
const abRule = () => abOwner() && DB.abDay !== 0;
const isAb = x => { const e = byId[x.e]; return !!e && e.g === 'addome' && !e.str; }, isTr = x => { const e = byId[x.e]; return !!e && e.g !== 'addome' && !e.str; };   // isTr: esercizio vero e proprio (ne' addome ne' stretching)
function abTail(L) {   // l'addome subito dopo l'ultimo esercizio (l'eventuale stretching resta in fondo); il resto non cambia ordine
  const ab = L.filter(isAb), rest = L.filter(x => !isAb(x)); let i = -1; rest.forEach((x, k) => { if (isTr(x)) i = k; }); if (!ab.length || i < 0) return L;
  return [...rest.slice(0, i + 1), ...ab, ...rest.slice(i + 1)];
}
const abDayOk = L => { const l = L.filter(x => byId[x.e]); return !l.some(isTr) || (l.filter(isAb).length === 1 && abTail(l).every((x, i) => x === l[i])); };
const abMiss = () => { const act = fqInc(); if (!act.some(pid => rtList(pid).some(isTr))) return []; return act.filter(pid => rtList(pid).some(isTr) ? !abDayOk(rtList(pid)) : rtList(pid).some(isAb)); };   // giorni (senza lucchetto) che non seguono la regola, compresi quelli di solo addome
function abPlace(days) {   // days: [{pid, items}] senza addome -> un esercizio di addome in ogni giorno di allenamento
  const raw = fqRaw(days.map(d => d.pid)).filter(isAb), T = days.filter(d => d.items.some(isTr)), at = new Map(), res = {out: [], add: [], none: !raw.length, rest: []};
  if (!raw.length) return res;
  if (!T.length) { days.forEach(d => { d.items.push(...raw.filter(x => x._from === d.pid)); }); return res; }   // solo giorni di addome: non c'e' un allenamento a cui metterlo in coda
  const pool = raw.slice(), take = x => pool.splice(pool.indexOf(x), 1)[0], spare = () => pool.filter(x => !x.abx);
  T.forEach(d => { const h = pool.filter(x => x._from === d.pid), k = h.find(x => !x.abx) || h[0]; if (k) at.set(d.pid, take(k)); });   // chi c'e' gia' resta
  const sim = (d, x) => { const i = T.indexOf(d), z = byId[x.e].ab || []; return [T[i - 1], T[i + 1]].reduce((t, n) => { const y = n && at.get(n.pid); return !y ? t : t + (y.e === x.e ? 10 : (byId[y.e].ab || []).filter(q => z.includes(q)).length); }, 0); };   // somiglianza con i giorni vicini: meglio zone diverse
  const pick = (d, L, cost) => L.map((x, i) => [cost(x) + sim(d, x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][2];
  T.filter(d => !at.has(d.pid)).forEach(d => { if (spare().length) at.set(d.pid, take(pick(d, spare(), () => 0))); });   // poi gli esercizi in piu' vanno nei giorni che non ne hanno
  T.filter(d => at.has(d.pid) && at.get(d.pid).abx).forEach(d => { if (spare().length) { at.delete(d.pid); at.set(d.pid, take(pick(d, spare(), () => 0))); } });   // un esercizio diverso vale piu' di una ripetizione
  const kinds = [...at.values()].filter((x, i, L) => L.findIndex(y => y.e === x.e) === i), uses = x => [...at.values()].filter(y => y.e === x.e).length;
  T.filter(d => !at.has(d.pid)).forEach(d => { const b = pick(d, kinds, x => 100 * uses(x)), y = {e: b.e, s: b.s, r: b.r, rec: b.rec}; if (b.obj) y.obj = b.obj; y.abx = 1; y._from = d.pid; at.set(d.pid, y); res.add.push(d.pid); });   // se non bastano si ripetono a rotazione
  const own = new Set([...at.values()].filter(x => !x.abx).map(x => x.e)); at.forEach(x => { if (x.abx && !own.has(x.e)) { own.add(x.e); delete x.abx; } });   // l'originale non c'e' piu': la copia prende il suo posto
  res.out = [...new Set(spare().map(x => x.e))].filter(e => ![...at.values()].some(x => x.e === e));
  days.forEach(d => { if (at.has(d.pid)) d.items = abTail([...d.items, at.get(d.pid)]); else if (!d.items.length && raw.some(x => x._from === d.pid)) res.rest.push(d.pid); });
  return res;
}
/* ---------- regola personale (v178): lo stesso numero di esercizi in ogni giorno di allenamento (di base 8, addome compreso, stretching escluso) ----------
   Solo per il proprietario; DB.eqDay = {on, n}. Parte dalla settimana gia' organizzata (mono, multi o com'e') e fa il minimo: 1) se gli esercizi sono troppi ne escono i meno importanti,
   2) ne sposta dai giorni pieni a quelli corti, 3) se non bastano ripete in un altro giorno esercizi che hai gia' (copie segnate nx: 1), anche se quel muscolo si allena una volta in piu'. */
const EQ_MIN = 3, EQ_MAX = 12, eqCfg = () => { const q = DB.eqDay || {}; return {on: q.on !== 0, n: Math.max(EQ_MIN, Math.min(EQ_MAX, Math.round(+q.n) || 8))}; };
const eqRule = () => abOwner() && eqCfg().on, isEx = x => { const e = byId[x.e]; return !!e && !e.str; }, exN = L => L.filter(isEx).length;
const eqMiss = () => { const n = eqCfg().n; return fqInc().filter(pid => { const L = rtList(pid); return exN(L) > 0 && exN(L) !== n && !(abRule() && !L.some(isTr)); }); };   // giorni (senza lucchetto) con un numero diverso
const eqGs = L => [...new Set(L.filter(x => isEx(x) && !isAb(x)).map(x => byId[x.e].g))].sort().join();   // muscoli del giorno, addome a parte
function eqPut(items, x) {   // nel blocco del suo muscolo, o dopo gli esercizi dello stesso tipo: gli altri non cambiano ordine
  const g = byId[x.e].g, ix = items.map((y, i) => i).filter(i => isEx(items[i])), blk = ix.filter(i => byId[items[i].e].g === g); let k = ix.length ? ix[0] : 0;
  if (blk.length) { k = blk[0]; blk.forEach(i => { if (fqSort(items[i], x) <= 0) k = i + 1; }); } else ix.forEach(i => { if (TIER(byId[items[i].e]) <= TIER(byId[x.e])) k = i + 1; });
  items.splice(k, 0, x);
}
function eqPlace(days, fix, pref) {   // days: [{pid, items}] (senza addome se c'e' la sua regola, che poi ne mette uno per giorno)
  const abR = abRule(), n = eqCfg().n, K = n - (abR && fqRaw(days.map(d => d.pid)).some(isAb) ? 1 : 0), mv = x => isEx(x) && !(abR && isAb(x)), T = days.filter(d => d.items.some(mv)), res = {n, moved: 0, add: [], out: [], short: [], tot: 0, need: 0};
  if (!T.length) return res;
  const wd = T.map(d => fqWd(d.pid)), gOf = x => byId[x.e].g, cnt = i => T[i].items.filter(mv).length, all = () => T.flatMap((d, i) => d.items.filter(mv).map(x => ({i, x}))), has = (i, e) => T[i].items.some(y => y.e === e), inG = (i, g) => T[i].items.filter(y => mv(y) && gOf(y) === g).length;
  const fixG = fix.map(pid => ({wd: fqWd(pid), g: new Set(rtList(pid).filter(isEx).map(gOf))})), del = (i, x) => T[i].items.splice(T[i].items.indexOf(x), 1), near = (i, g, skip) => T.filter((d, j) => j !== i && j !== skip && fqAdj(wd[i], wd[j]) && inG(j, g)).length + fixG.filter(f => fqAdj(wd[i], f.wd) && f.g.has(g)).length;
  const pairing = (i, g) => { const gs = [...new Set(T[i].items.filter(mv).map(gOf))]; return gs.includes(g) ? 0 : (fqOk([...gs, g], K) ? 0 : 14) + 1.5 * gs.reduce((t, h) => t + fqAff(g, h), 0); }, twin = (i, x) => T[i].items.some(y => mv(y) && y !== x && mkey(byId[y.e]) === mkey(byId[x.e])) ? 1 : 0;
  res.need = K * T.length; res.tot = all().length;
  for (let guard = 0; guard < 200 && all().length > res.need; guard++) {   // 1) troppi: prima le ripetizioni aggiunte dalla regola, poi gli esercizi meno importanti (mai l'unico di un muscolo, se si puo')
    const A = all(), c = {}, ids = {}; A.forEach(o => { c[gOf(o.x)] = (c[gOf(o.x)] || 0) + 1; ids[o.x.e] = (ids[o.x.e] || 0) + 1; });
    const v = o => { const e = byId[o.x.e]; return o.x.nx ? -1000 - cnt(o.i) : (ids[e.id] > 1 ? -200 : 0) + (c[e.g] === 1 ? 200 : 0) + (DB.fav[e.id] ? 40 : 0) + (e.tipo === 'comp' ? 24 : e.tipo === 'semi' ? 10 : 0) + (e.prio ? 4 : 0) - 5 * c[e.g] - cnt(o.i) / 10; };
    const o = A.reduce((a, b) => v(b) < v(a) ? b : a); del(o.i, o.x); if (!o.x.nx && !all().some(q => q.x.e === o.x.e)) res.out.push(o.x.e);
  }
  for (let guard = 0; guard < 200; guard++) {   // 2) dai giorni pieni a quelli corti, il minimo indispensabile
    let b = null; T.forEach((d, i) => { if (cnt(i) <= K) return; d.items.filter(mv).forEach(x => { const g = gOf(x), left = inG(i, g) - 1, nd = T.filter((q, k) => inG(k, g)).length; T.forEach((q, j) => { if (j === i || cnt(j) >= K || has(j, x.e)) return;
      const c = pairing(j, g) + (inG(j, g) ? -1 : left ? 5 : 1) + (!left && inG(j, g) && nd === 2 ? 15 : 0) + 6 * near(j, g, left ? -1 : i) + 5 * twin(j, x) + (byId[x.e].tipo === 'comp' ? 2 : 0) - (x._from === q.pid ? 4 : 0) - cnt(i) / 100; if (!b || c < b.c - 1e-9) b = {c, i, j, x}; }); }); });
    if (!b) break; del(b.i, b.x); if (b.x.nx) b.x._from = T[b.j].pid; eqPut(T[b.j].items, b.x); res.moved++;
  }
  const pool = all().map(o => o.x).filter((x, i, L) => !isAb(x) && L.findIndex(y => y.e === x.e) === i);
  for (let guard = 0; guard < 200; guard++) {   // 3) mancano ancora esercizi: se ne ripete uno che c'e' gia', nel giorno in cui il muscolo e' piu' riposato
    const i = T.map((d, k) => k).filter(k => cnt(k) < K && !res.short.includes(T[k].pid)).sort((a, b) => cnt(a) - cnt(b))[0]; if (i === undefined) break;
    const old = pref && pref[T[i].pid] || [], c = x => { const e = byId[x.e], g = e.g, cp = all().filter(o => o.x.e === x.e).length; return (old.includes(x.e) ? -500 : 0) + 8 * (cp - 1) + 2 * T.filter((d, k) => k !== i && inG(k, g)).length + .4 * all().filter(o => gOf(o.x) === g).length + pairing(i, g) + 5 * near(i, g) + 6 * T.filter((d, k) => k !== i && fqAdj(wd[i], wd[k]) && has(k, x.e)).length + 8 * twin(i, x) + (inG(i, g) >= 4 ? 6 : 0) - (DB.fav[e.id] ? 2 : 0) + (e.tipo === 'comp' ? 1 : 0); };
    const L = pool.filter(x => !has(i, x.e)); if (!L.length) { res.short.push(T[i].pid); continue; }
    const b = L.map((x, k) => [c(x), k, x]).sort((p, q) => p[0] - q[0] || p[1] - q[1])[0][2], y = {e: b.e, s: b.s, r: b.r, rec: b.rec}; if (b.obj) y.obj = b.obj; y.nx = 1; y._from = T[i].pid; eqPut(T[i].items, y); res.add.push({pid: T[i].pid, e: b.e});
  }
  return res;
}
const abName = (nm, L) => abRule() && nm && nm.m && L.some(isAb) && !/addom|core/i.test(nm.m) ? {...nm, m: nm.m + ', Addome'} : nm;
const fqActive = () => DAYS.map(([t]) => dayPid(t)).filter(pid => rtList(pid).some(x => byId[x.e]));   // giorni con esercizi, come sono salvati adesso
const fqFix = () => { const f = Array.isArray(DB.freqFix) ? DB.freqFix : []; return fqActive().filter(pid => f.includes(pid)); };   // giorni lasciati fuori (🔒): non vengono toccati
const fqInc = () => { const f = fqFix(); return fqActive().filter(pid => !f.includes(pid)); };   // giorni da rimodulare
const fqWd = pid => DAYS.findIndex(([t]) => dayPid(t) === pid);
const fqAdj = (a, b) => { const d = Math.abs(a - b); return d === 1 || d === 6; };   // giorni consecutivi (domenica-lunedì compresi)
const fqClone = o => JSON.parse(JSON.stringify(o));
const fqSets = (x, pid) => { const c = DB.cur[pk(planOf(x._from || pid).profilo, x.e)]; return (c && c.sets && c.sets.length) || +x.s || 0; };   // le serie come le conta l'app (quelle impostate in Allenati, altrimenti quelle della scheda)
const fqSort = (a, b) => TIER(byId[a.e]) - TIER(byId[b.e]) || FQ_PRIO.indexOf(byId[a.e].g) - FQ_PRIO.indexOf(byId[b.e].g);
const fqCanon = (x, skip) => JSON.stringify(x, (k, v) => skip && k === skip ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(q => [q, v[q]])) : v);   // JSON con le chiavi in ordine: il cloud (jsonb) puo' riordinarle
const fqPlain = x => fqCanon(x, '_from');
function fqSane() {   // dati salvati da versioni diverse o incompleti: si ripara o si scarta cio' che non e' usabile
  const m = DB.freqMono; if (m && !(typeof m === 'object' && m.rt && typeof m.rt === 'object')) delete DB.freqMono;
  else if (m) { m.names = m.names || {}; m.set = m.set || {}; m.done = m.done || {}; m.nat = m.nat || {}; m.nat.h = m.nat.h || {}; m.nat.c = m.nat.c || {}; m.nat.cn = m.nat.cn || {}; }
  const b = DB.freqBk; if (b && !(b.rt && b.d && b.sig)) delete DB.freqBk; else if (b) { b.names = b.names || {}; b.keys = b.keys || {}; }
  if (DB.freqFix && !Array.isArray(DB.freqFix)) delete DB.freqFix;
  { const L = fqActive().flatMap(pid => rtList(pid)), own = new Set(L.filter(x => !x.nx).map(x => x.e)); L.forEach(x => { if (x.nx && !own.has(x.e)) { own.add(x.e); delete x.nx; } }); }   // hai tolto l'originale: la ripetizione prende il suo posto
  if (DB.freqMono && fqSnapMatches(DB.freqMono)) fqDropMono();   // la scheda e' gia' tornata com'era: la copia non serve piu'
}
const fqDaySig = () => JSON.stringify(DAYS.map(([t]) => rtList(dayPid(t)).filter(x => byId[x.e] && !x.nx && !(abRule() && isAb(x))).map(x => x.e).sort()));   // quali esercizi stanno in quale giorno (senza l'ordine)
function fqDropMono() {   // scarta la copia mono; le scorte di pesi che conteneva tornano al loro posto se il posto e' libero
  const S = DB.freqMono; if (!S) return;
  if (S.nat && S.nat.c) Object.keys(S.nat.c).forEach(k => { const c = DB.cur[k]; if (!(c && c.sets && c.sets.some(z => z.kg || z.reps || z.done || z.note))) DB.cur[k] = S.nat.c[k]; });
  delete DB.freqMono;
}
function fqSnapMatches(S) {   // ogni giorno della copia ha gli stessi esercizi, nello stesso ordine
  const ok = x => byId[x.e] && !x.nx && !(abRule() && isAb(x));   // con la regola dell'addome in ogni allenamento contano solo gli altri esercizi
  return Object.keys(S.rt).every(pid => { const sl = (S.rt[pid] || []).filter(ok).map(y => y.e); return !sl.length || JSON.stringify(sl) === JSON.stringify(rtList(pid).filter(ok).map(x => x.e)); });
}
function fqStats(lists) {   // lists: [{pid, items}]; per gruppo: esercizi, serie e giorni in cui compare
  const st = {}; lists.forEach(l => { const seen = new Set(); l.items.forEach(x => { const e = byId[x.e]; if (!e) return; const o = st[e.g] = st[e.g] || {n: 0, s: 0, d: 0}; o.n++; o.s += fqSets(x, l.pid); if (!seen.has(e.g)) { seen.add(e.g); o.d++; } }); }); return st;
}
function fqModeOf(pids) {   // com'e' organizzata una serie di giorni: contano i muscoli con almeno 2 esercizi, gli unici che si possono dividere
  if (pids.length < 2) return null;
  const st = fqStats(pids.map(pid => ({pid, items: rtList(pid).filter(x => !x.nx)}))), gs = Object.keys(st).filter(g => st[g].n >= 2 && !(g === 'addome' && abRule())), n2 = gs.filter(g => st[g].d >= 2).length;
  return n2 === 0 ? 'mono' : n2 === gs.length ? 'multi' : 'misto';
}
const eqStOk = () => eqRule() && !!DB.eqSt && DB.eqSt.sig === fqDaySig();   // la scheda e' come l'ha lasciata la regola degli esercizi uguali
const fqModeNow = pids => { const m = fqModeOf(pids); return m && eqStOk() ? DB.eqSt.m : m; };   // pareggiando i giorni un muscolo puo' finire in un giorno in piu' o in meno: vale la frequenza scelta
function fqMode() { const act = fqInc(), fix = fqFix(); return {mode: fqModeNow(act), act, fix}; }   // solo nei giorni da rimodulare
const fqRaw = act => act.flatMap(pid => rtList(pid).filter(x => byId[x.e]).map(x => ({...x, _from: pid})));
function fqItems(act) {   // senza le ripetizioni aggiunte dalle regole (se l'originale non c'e' piu' ne resta una) e, con la sua regola, senza addome (lo mette abPlace)
  const abR = abRule(), ok = x => !(abR && isAb(x)), cp = x => x.abx || x.nx, all = fqRaw(fqActive()).filter(ok), out = fqRaw(act).filter(ok); if (!all.some(cp)) return out;
  const own = new Set(all.filter(x => !cp(x)).map(x => x.e)), keep = new Set(); all.forEach(x => { if (cp(x) && !own.has(x.e)) { own.add(x.e); keep.add(x._from + '|' + x.e); } });
  return out.filter(x => !cp(x) || keep.has(x._from + '|' + x.e)).map(x => { delete x.abx; delete x.nx; return x; });
}
const fqAsIs = act => act.map(pid => ({pid, items: fqRaw([pid]).filter(x => !(abRule() && isAb(x)))}));   // i giorni come sono adesso
function fqSplit(act, fix) {   // multifrequenza: stessi esercizi; solo i muscoli con >=2 esercizi che stanno in 1 giorno si dividono su due giorni, gli altri restano dove sono
  const D = act.length, wd = act.map(p => fqWd(p)), items = fqItems(act), at = {}, N = {}, V = {}, home = {}; act.forEach((p, i) => { at[p] = i; });
  const sets = x => Math.max(1, fqSets(x));
  items.forEach(x => { const g = byId[x.e].g, i = at[x._from]; N[g] = (N[g] || 0) + 1; V[g] = (V[g] || 0) + sets(x); (home[g] = home[g] || act.map(() => 0))[i]++; });
  const groups = FQ_ALL.filter(g => N[g]).sort((a, b) => V[b] - V[a]), free = groups.filter(g => N[g] >= 2 && home[g].filter(c => c).length < 2);
  const L0 = act.map(() => 0), G0 = act.map(() => new Set()), N0 = act.map(() => 0);
  items.forEach(x => { const g = byId[x.e].g; if (free.includes(g)) return; const i = at[x._from]; L0[i] += sets(x); G0[i].add(g); N0[i]++; });
  const fixG = fix.map(pid => ({wd: fqWd(pid), g: new Set(rtList(pid).filter(x => byId[x.e]).map(x => byId[x.e].g))})), cands = [];
  for (let i = 0; i < D; i++) for (let j = i + 1; j < D; j++) cands.push([i, j]);
  const cost = P => {   // P: muscolo da dividere -> i due giorni; piu' basso = meglio
    const L = L0.slice(), S = G0.map(s => new Set(s)), n = N0.slice(); let c = 0;
    free.forEach(g => { if (!P[g]) return; P[g].forEach(k => { L[k] += V[g] / 2; S[k].add(g); n[k] += N[g] / 2; fixG.forEach(f => { if (f.g.has(g) && fqAdj(wd[k], f.wd)) c += 300; }); }); if (fqAdj(wd[P[g][0]], wd[P[g][1]])) c += 300; });   // giorni di fila: quasi un divieto
    const mean = L.reduce((a, b) => a + b, 0) / D; c += L.reduce((a, l) => a + (l - mean) ** 2, 0) / 4;   // carico (serie) bilanciato tra i giorni
    S.forEach((s, k) => { const gs = [...s]; if (gs.length > 1 && !fqOk(gs, n[k])) c += 14; for (let a = 0; a < gs.length; a++) for (let b = a + 1; b < gs.length; b++) c += 1.5 * fqAff(gs[a], gs[b]); });   // abbinamenti sensati
    free.forEach(g => { if (P[g]) P[g].forEach(k => { c -= 2 * home[g][k] / N[g]; }); });   // a parita', meno spostamenti
    return c;
  };
  const start = order => { const P = {}; order.forEach(g => { let b = null, bc = 1e9; cands.forEach(p => { P[g] = p; const c = cost(P); if (c < bc - 1e-9) { bc = c; b = p; } }); P[g] = b; }); return P; };
  const refine = P => { for (let pass = 0; pass < 40; pass++) { let ch = false; free.forEach(g => { let b = P[g], bc = cost(P); cands.forEach(p => { const o = P[g]; P[g] = p; const c = cost(P); if (c < bc - 1e-9) { bc = c; b = p; } P[g] = o; }); if (b !== P[g]) { P[g] = b; ch = true; } }); if (!ch) break; } return P; };
  let best = {}, bc = 1e9;
  if (free.length) {   // piu' partenze (sempre le stesse: il risultato non cambia da una volta all'altra) e si tiene la migliore
    let sd = 20250601; const rnd = () => { sd = (sd * 1664525 + 1013904223) % 4294967296; return sd / 4294967296; };
    const starts = [start(free), start(free.slice().reverse())]; for (let r = 0; r < 24; r++) { const P = {}; free.forEach(g => { P[g] = cands[Math.floor(rnd() * cands.length)]; }); starts.push(P); }
    starts.forEach(P0 => { const P = refine({...P0}), c = cost(P); if (c < bc - 1e-9) { bc = c; best = P; } });
  }
  const out = act.map(() => []), tot = k => out[k].reduce((t, y) => t + sets(y), 0);
  items.forEach(x => { if (!free.includes(byId[x.e].g)) out[at[x._from]].push(x); });   // gli altri restano al loro posto, nello stesso ordine
  free.forEach(g => {
    const P = best[g], ld = [0, 0];
    items.filter(x => byId[x.e].g === g).sort((a, b) => TIER(byId[a.e]) - TIER(byId[b.e]) || sets(b) - sets(a)).forEach(x => { const k = ld[0] < ld[1] ? 0 : ld[0] > ld[1] ? 1 : (tot(P[0]) <= tot(P[1]) ? 0 : 1); out[P[k]].push(x); ld[k] += sets(x); });   // principali e isolamenti si alternano tra i due giorni
  });
  const abOnly = act.map(pid => abRule() && !rtList(pid).some(x => byId[x.e] && !isAb(x)));
  for (let guard = 0; guard < D * 3 && out.some((o, k) => !o.length && !abOnly[k]); guard++) {   // nessun giorno resta vuoto: sposto un esercizio dal giorno piu' carico, senza cambiare la frequenza dei muscoli se possibile
    const e = out.findIndex((o, k) => !o.length && !abOnly[k]), donors = out.map((o, k) => k).filter(k => out[k].length >= 2).sort((a, b) => tot(b) - tot(a)); let pick = null;
    for (const k of donors) {
      const cnt = {}; out[k].forEach(y => { const g = byId[y.e].g; cnt[g] = (cnt[g] || 0) + 1; });
      const c = out[k].find(y => N[byId[y.e].g] === 1) || out[k].find(y => { const g = byId[y.e].g; return cnt[g] === 1 && out.some((o2, k2) => k2 !== k && k2 !== e && o2.some(z => byId[z.e].g === g)); });
      if (c) { pick = [k, c]; break; }
    }
    if (!pick && donors.length) pick = [donors[0], out[donors[0]][out[donors[0]].length - 1]];
    if (!pick) break;
    out[pick[0]].splice(out[pick[0]].indexOf(pick[1]), 1); out[e].push(pick[1]);
  }
  return act.map((pid, i) => ({pid, items: out[i].some(x => x._from !== pid) ? out[i].slice().sort(fqSort) : out[i].slice().sort((a, b) => items.indexOf(a) - items.indexOf(b))}));   // un giorno che riceve esercizi viene riordinato (multiarticolari prima); gli altri tengono il loro ordine
}
function fqConsolidate(act) {   // monofrequenza senza copia salvata: ogni muscolo in un solo giorno, spostando meno esercizi possibile, con abbinamenti sensati e senza giorni vuoti (se i muscoli bastano)
  const items = fqItems(act), at = {}, cnt = {}, V = {}, N = {}; act.forEach((p, i) => { at[p] = i; });
  items.forEach(x => { const g = byId[x.e].g; (cnt[g] = cnt[g] || act.map(() => 0))[at[x._from]]++; N[g] = (N[g] || 0) + 1; V[g] = (V[g] || 0) + Math.max(1, fqSets(x)); });
  const gs = Object.keys(cnt).sort((a, b) => V[b] - V[a]), D = act.length, mean = gs.reduce((t, g) => t + V[g], 0) / D;
  const cost = T => {
    const load = act.map(() => 0), S = act.map(() => []), n = act.map(() => 0); let c = 0;
    gs.forEach(g => { c += 3 * (N[g] - cnt[g][T[g]]); load[T[g]] += V[g]; S[T[g]].push(g); n[T[g]] += N[g]; });
    c += 100 * S.filter(s => !s.length).length;
    S.forEach((s, k) => { if (s.length > 1 && !fqOk(s, n[k])) c += 14; for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) c += 1.5 * fqAff(s[a], s[b]); });
    return c + load.reduce((t, l) => t + (l - mean) ** 2, 0) / 8;
  };
  const T = {}; gs.forEach(g => { let b = 0; act.forEach((p, i) => { if (cnt[g][i] > cnt[g][b]) b = i; }); T[g] = b; });   // di partenza: il giorno dove il muscolo ha gia' piu' esercizi
  for (let pass = 0; pass < 30; pass++) { let ch = false; gs.forEach(g => { let b = T[g], bc = cost(T); act.forEach((p, i) => { const o = T[g]; T[g] = i; const c = cost(T); if (c < bc - 1e-9) { bc = c; b = i; } T[g] = o; }); if (b !== T[g]) { T[g] = b; ch = true; } }); if (!ch) break; }
  return act.map((pid, i) => { const L = items.filter(x => T[byId[x.e].g] === i); return {pid, items: L.some(x => x._from !== pid) ? L.sort(fqSort) : L}; });
}
function fqFromSnapshot(act, bk) {   // monofrequenza: la copia salvata da' SOLO giorno e ordine; gli esercizi (serie, ripetizioni, recuperi...) sono sempre quelli salvati adesso
  const sp = Object.keys(bk.rt).filter(pid => bk.rt[pid] && bk.rt[pid].length), slotsOf = pid => (bk.rt[pid] || []).filter(y => byId[y.e] && !y.nx);
  const days = act.map(pid => ({pid, snap: sp.includes(pid)})), cur = new Map();
  fqItems(act.filter(pid => sp.includes(pid))).forEach(x => { if (!cur.has(x.e)) cur.set(x.e, []); cur.get(x.e).push(x); });   // i giorni che non erano nella copia restano come sono
  const take = (id, ok) => { const q = cur.get(id), i = q ? q.findIndex(ok) : -1; return i < 0 ? null : q.splice(i, 1)[0]; };
  const rows = [...act.filter(pid => sp.includes(pid)).map(pid => ({pid, here: true})), ...sp.filter(pid => !act.includes(pid)).map(pid => ({pid, here: false}))];   // here=false: giorni della copia che ora sono 🔒
  rows.forEach(r => { r.slot = slotsOf(r.pid); r.pick = r.slot.map(y => take(y.e, z => fqPlain(z) === fqPlain(y))); });   // 1) stesso esercizio con gli stessi valori (cosi' due copie dello stesso esercizio non si scambiano)
  rows.forEach(r => r.slot.forEach((y, i) => { if (!r.pick[i]) r.pick[i] = take(y.e, () => true); }));   // 2) stesso esercizio con valori cambiati da te
  const stuck = rows.filter(r => !r.here).flatMap(r => r.pick.filter(Boolean));   // il loro giorno di prima e' 🔒: restano dove sono
  const placed = new Set(), rest = [...cur.values()].flat();
  rest.forEach(x => {   // 3) nuovi o sostituiti: prendono il posto di un esercizio dello stesso muscolo che non c'e' piu'
    const g = byId[x.e].g;
    for (const r of rows) { if (!r.here) continue; const i = r.slot.findIndex((y, k) => !r.pick[k] && byId[y.e].g === g); if (i >= 0) { r.pick[i] = x; placed.add(x); break; } }
  });
  const res = days.map(d => ({pid: d.pid, items: d.snap ? rows.find(r => r.here && r.pid === d.pid).pick.filter(Boolean) : fqItems([d.pid])}));
  const put = (d, x) => {   // nel blocco del suo muscolo, per tipo di esercizio
    const g = byId[x.e].g, blk = d.items.map((y, i) => byId[y.e].g === g ? i : -1).filter(i => i >= 0); let k = blk.length ? blk[0] : d.items.length;
    blk.forEach(i => { if (fqSort(d.items[i], x) <= 0) k = i + 1; }); d.items.splice(k, 0, x);
  };
  const resOf = pid => res.find(d => d.pid === pid);
  stuck.forEach(x => put(resOf(x._from), x));
  rest.filter(x => !placed.has(x)).forEach(x => {   // 4) aggiunti dopo: nel giorno del loro muscolo (o dove sono adesso, se quel muscolo non c'era o se il suo giorno resterebbe vuoto)
    const g = byId[x.e].g; let bd = null, bc = 0; res.forEach(d => { const n = d.items.filter(y => byId[y.e].g === g).length; if (n > bc) { bc = n; bd = d; } });
    const hd = resOf(x._from); if (!bd) bd = hd || res[res.length - 1];
    if (bd !== hd && hd && !hd.items.length && rest.filter(y => !placed.has(y) && y._from === x._from).length === 1 && !stuck.some(y => y._from === x._from)) bd = hd;
    put(bd, x);
  });
  res.stuck = stuck.length; return res;
}
function fqPlan(mode) {   // calcolato ogni volta sulla scheda salvata in questo momento
  fqSane();
  const onlyAb = mode === 'ab';
  if (fqActive().length < (onlyAb ? 1 : 2)) return {err: onlyAb ? 'Nessun giorno con esercizi.' : 'Servono almeno 2 giorni con esercizi per cambiare la frequenza.'};
  const fix = fqFix(), bk = DB.freqMono, modeAll = fqModeNow(fqActive()), eqR = eqRule();
  const sp = bk ? Object.keys(bk.rt).filter(pid => bk.rt[pid] && bk.rt[pid].length && !fix.includes(pid)) : [];
  const snap = mode === 'mono' && sp.length > 0 && (!!bk.sig && bk.sig === fqDaySig() || modeAll !== 'mono');   // la copia serve se la scheda e' come l'ha lasciata l'app, o comunque ancora in multifrequenza (non rifatta in mono a mano)
  const act = snap ? DAYS.map(([t]) => dayPid(t)).filter(pid => !fix.includes(pid) && (fqActive().includes(pid) || sp.includes(pid))) : fqInc();
  if (act.length < (onlyAb ? 1 : 2)) return {err: 'Scegli almeno ' + (onlyAb ? 'un giorno' : '2 giorni') + ' da rimodulare: i giorni con il lucchetto 🔒 restano come sono.'};
  const f0 = fqModeNow(act);
  const days = onlyAb || (eqR && f0 === mode && !snap) ? fqAsIs(act) : mode === 'multi' ? fqSplit(act, fix) : snap ? fqFromSnapshot(act, bk) : f0 === 'mono' ? act.map(pid => ({pid, items: fqItems([pid])})) : fqConsolidate(act), stuck = days.stuck || 0;
  const abR = abRule(), core = x => byId[x.e] && !x.nx && !(abR && isAb(x)), sameCore = (abR || eqR) && days.every(d => fqPlain(d.items.filter(core)) === fqPlain(rtList(d.pid).filter(core)));
  const eq = eqR ? eqPlace(days, fix, snap ? Object.fromEntries(sp.map(pid => [pid, bk.rt[pid].filter(x => x.nx).map(x => x.e)])) : null) : null, ab = abR ? abPlace(days) : null;   // prima il numero di esercizi, poi l'addome in coda
  const grp = L => FQ_ALL.filter(g => L.some(x => byId[x.e] && byId[x.e].g === g));
  days.forEach(d => { d.groups = grp(d.items); d.moved = d.items.map(x => x._from && x._from !== d.pid ? x._from : null); });
  const fixd = fix.map(pid => { const items = rtList(pid).filter(x => byId[x.e]); return {pid, items, groups: grp(items), fixed: true}; });
  const prof = pid => planOf(pid).profilo, all = fqActive(), moves = [], pb = {}, pa = {};   // pb/pa: in quali profili sta ogni esercizio prima/dopo
  all.forEach(pid => rtList(pid).forEach(x => { if (byId[x.e]) (pb[x.e] = pb[x.e] || new Set()).add(prof(pid)); }));
  [...days, ...fixd].forEach(d => d.items.forEach(x => (pa[x.e] = pa[x.e] || new Set()).add(prof(d.pid))));
  Object.keys(pa).forEach(e => { const L = [...(pb[e] || [])].filter(p => !pa[e].has(p)), G = [...pa[e]].filter(p => !(pb[e] || new Set()).has(p)); if (L.length && G.length) L.forEach((from, i) => moves.push({e, from, to: G[Math.min(i, G.length - 1)]})); });   // pesi e storico si spostano solo se l'esercizio lascia un profilo e ne raggiunge uno dove non c'era
  const before = fqStats(all.map(pid => ({pid, items: rtList(pid)}))), after = fqStats([...days, ...fixd]), warn = [], W = [...days, ...fixd].sort((p, q) => fqWd(p.pid) - fqWd(q.pid));
  for (let a = 0; a < W.length; a++) for (let b = a + 1; b < W.length; b++) if (!onlyAb && fqAdj(fqWd(W[a].pid), fqWd(W[b].pid))) W[a].groups.filter(g => g !== 'addome' && W[b].groups.includes(g)).forEach(g => {
    const wa = fqWd(W[a].pid), wb = fqWd(W[b].pid), pr = Math.abs(wa - wb) === 6 ? [W[b], W[a]] : [W[a], W[b]]; warn.push(`${GRUPPI[g]} in due giorni di fila (${dayName(pr[0].pid)} e ${dayName(pr[1].pid)})`); });
  const incl = fqStats(days), single = FQ_ALL.filter(g => incl[g] && incl[g].n === 1 && !(g === 'addome' && ab)), dup = FQ_ALL.filter(g => !(g === 'addome' && ab) && fixd.some(f => f.groups.includes(g)) && days.some(d => d.groups.includes(g)));   // single: un solo esercizio; dup: muscolo presente anche in un giorno lasciato fuori
  const noop = days.every(d => fqPlain(d.items) === fqPlain(rtList(d.pid).filter(x => byId[x.e]))), nosplit = mode === 'multi' && !Object.values(incl).some(o => o.n >= 2);
  const empty = days.filter(d => !d.items.length).map(d => d.pid);
  const adj0 = new Set(); if (sameCore) all.forEach(a => all.forEach(b => { if (fqAdj(fqWd(a), fqWd(b))) grp(rtList(a)).forEach(g => { if (grp(rtList(b)).includes(g)) adj0.add(g + fqWd(a) + '|' + fqWd(b)); }); }));
  if (sameCore && eq) { warn.length = 0; for (let a = 0; a < W.length; a++) for (let b = a + 1; b < W.length; b++) { const wa = fqWd(W[a].pid), wb = fqWd(W[b].pid); if (fqAdj(wa, wb)) W[a].groups.filter(g => g !== 'addome' && W[b].groups.includes(g) && !adj0.has(g + wa + '|' + wb)).forEach(g => { const pr = Math.abs(wa - wb) === 6 ? [W[b], W[a]] : [W[a], W[b]]; warn.push(`${GRUPPI[g]} in due giorni di fila (${dayName(pr[0].pid)} e ${dayName(pr[1].pid)})`); }); } }   // solo quelli nuovi
  const full = snap && Object.keys(bk.rt).every(pid => !fix.includes(pid) || !(bk.rt[pid] || []).length);   // tutta la copia e' tornata, nessun giorno 🔒 di mezzo
  return {mode: sameCore && !noop ? 'ab' : mode, eqM: onlyAb ? f0 : mode, full, ab, eq, days, fixd, act, fix, snap, stuck, moves, before, after, warn, single, dup, noop, nosplit, empty, n0: Object.values(before).reduce((t, o) => t + o.n, 0), n1: Object.values(after).reduce((t, o) => t + o.n, 0)};
}
function fqDays(mode) {   // scelta dei giorni da rimodulare: toccando un giorno lo si lascia fuori (🔒) e resta com'e'
  const all = fqActive(), fix = fqFix(); if (all.length < 2) return '';
  return `<h3 style="margin:12px 0 6px">Giorni da rimodulare</h3><div class="chips wrap">${all.map(pid => { const off = fix.includes(pid), gs = FQ_ALL.filter(g => rtList(pid).some(x => byId[x.e] && byId[x.e].g === g));
    return `<button class="chip fqd ${off ? '' : 'on'}" data-act="freqday" data-pid="${pid}" data-m="${mode || ''}" aria-pressed="${off ? 'false' : 'true'}" aria-label="${esc(dayName(pid))}: ${esc(gs.map(g => GRUPPI[g]).join(', '))}, ${off ? 'lasciato fuori, non viene toccato' : 'da rimodulare'}">${off ? '🔒' : '✓'} ${esc(dayName(pid).slice(0, 3))} · ${gs.map(g => esc(GRUPPI[g])).join(', ')}</button>`; }).join('')}</div>
   <p class="vnote" style="margin:6px 0 0">${fix.length === 1 ? 'Il giorno con 🔒 resta <b>esattamente com’è</b>, non lo tocco. Tocca di nuovo per rimetterlo dentro.' : fix.length > 1 ? 'I giorni con 🔒 restano <b>esattamente come sono</b>, non li tocco. Tocca un giorno per rimetterlo dentro.' : 'Tocca un giorno per lasciarlo fuori (🔒): resta com’è, con i suoi esercizi, e non lo tocco. Utile se un giorno è dedicato a un solo muscolo, per esempio gli addominali.'}</p>`;
}
function fqHtml(mode) {
  const w = fqPlan(mode), multi = mode === 'multi', abm = mode === 'ab' || w.mode === 'ab', eqW = w.eq && (w.eq.moved || w.eq.add.length || w.eq.out.length || w.days.some(d => exN(d.items) !== exN(rtList(d.pid)))), title = abm ? (eqW ? w.eq.n + ' esercizi ogni giorno' : 'Addome a fine allenamento') : multi ? 'Passa alla multifrequenza' : 'Torna alla monofrequenza';
  if (w.err) return `<h2 style="padding-right:44px">🔁 ${title}</h2><p class="vnote">${esc(w.err)}</p>${fqDays(mode)}`;
  const rows = FQ_ALL.filter(g => w.before[g] || w.after[g]).map(g => { const b = w.before[g] || {s: 0, d: 0, n: 0}, a = w.after[g] || {s: 0, d: 0, n: 0}; return `<tr><td>${esc(GRUPPI[g])}</td><td>${b.d}×</td><td>→</td><td><b>${a.d}×</b></td><td class="mut">${a.n} ${a.n === 1 ? 'esercizio' : 'esercizi'}</td></tr>`; }).join('');
  const abR = w.ab, nm1 = id => '“' + esc(byId[id].n.split(' (')[0]) + '”';
  const abTx = !abR ? '' : abR.none ? '<p class="gn" style="margin:8px 0">🎯 La tua regola: un esercizio di addome alla fine di ogni allenamento. Adesso nella scheda non ce n’è nessuno: aggiungine almeno uno e lo metto in tutti i giorni.</p>'
    : `<p class="gn" style="margin:8px 0">🎯 La tua regola: <b>un esercizio di addome alla fine di ogni allenamento</b>.${abR.add.length ? ` Quelli che hai non bastano per tutti i giorni, quindi li alterno e li rimetto anche di ${abR.add.map(p => esc(dayName(p).toLowerCase())).join(', ')}.` : ''}${abR.out.length ? ` Hai più esercizi di addome che allenamenti: ${abR.out.length > 1 ? 'escono' : 'esce'} dalla scheda ${abR.out.map(nm1).join(', ')}. ${abR.out.length > 1 ? 'Restano' : 'Resta'} nella libreria, con pesi e storico.` : ''}${abR.rest.length ? ` ${abR.rest.map(p => esc(dayName(p))).join(', ')}: c’era solo l’addome, quindi ${abR.rest.length > 1 ? 'diventano giorni' : 'diventa un giorno'} di riposo. Per tenerlo com’è, mettilo 🔒.` : ''}</p>`;
  const eqL = L => { const m = {}; L.forEach(o => { (m[o.e] = m[o.e] || []).push(dayName(o.pid).slice(0, 3)); }); return Object.entries(m).map(([e, D]) => nm1(e) + ' (' + esc(D.join(', ')) + ')').join(', '); }, q = w.eq, nD = q && w.days.filter(d => exN(d.items)).length;
  const eqTx = !q ? '' : `<p class="gn" style="margin:8px 0">⚖️ La tua regola: <b>${q.n} esercizi in ogni giorno di allenamento</b>${w.ab && !w.ab.none ? ', addome compreso' : ''}.${q.moved ? ` Ne sposto ${q.moved} tra i giorni.` : ''}${q.add.length ? ` Per arrivarci ripeto esercizi che hai già, anche se quel muscolo si allena una volta in più: ${eqL(q.add)}.` : ''}${q.out.length ? ` Sono più di ${q.n} al giorno, quindi ${q.out.length > 1 ? 'escono' : 'esce'} dalla scheda ${q.out.map(nm1).join(', ')}: ${q.out.length > 1 ? 'restano' : 'resta'} nella libreria, con pesi e storico.${q.n < EQ_MAX ? ' Se vuoi tenerli tutti, scegli un numero più alto.' : ''}` : ''}${q.short.length ? ` ${q.short.map(p => esc(dayName(p))).join(', ')}: non ci arrivo, servono più esercizi diversi nella scheda.` : ''}</p>`;
  const intro = abm && eqW ? 'Tocco il <b>meno possibile</b>: gli esercizi che non nomino qui sotto restano dove sono.' : abm ? 'Gli altri esercizi restano <b>esattamente dove sono</b>, nello stesso ordine: cambia solo l’addome.' : multi ? 'Ogni muscolo con almeno 2 esercizi viene allenato in <b>due giorni diversi</b> della settimana. <b>Gli ' + (abR ? 'altri ' : '') + 'esercizi restano gli stessi</b>: nessuno aggiunto, tolto o duplicato, con le stesse serie e ripetizioni. Si spostano solo tra i giorni, così ogni muscolo ha due sedute più leggere invece di una lunga. I muscoli già in due dei giorni scelti non si muovono.'
    : w.snap ? `Ritorna la scheda <b>com’era prima</b> (giorni, ordine degli esercizi e nomi)${w.stuck ? ', per quanto possibile' : ''}. Gli esercizi sono quelli che hai <b>adesso</b>: se nel frattempo ne hai aggiunti, tolti o cambiato serie e ripetizioni, resta tutto.`
    : 'Ogni muscolo torna in <b>un solo giorno</b>: lo metto nel giorno dove ha già più esercizi, bilanciando i giorni. Gli ' + (abR ? 'altri ' : '') + 'esercizi restano gli stessi, con le stesse serie e ripetizioni.';
  const nop = w.noop && !(abm && w.ab && w.ab.none) ? `<p class="gn" style="margin:10px 0">${abm ? '✅ I giorni scelti seguono già le tue regole.' : w.nosplit ? 'Nei giorni scelti ogni muscolo ha un solo esercizio: non c’è niente da dividere su due giorni. Aggiungi un secondo esercizio a un muscolo e potrai passare alla multifrequenza.' : `✅ I giorni scelti sono già in ${multi ? 'multifrequenza' : 'monofrequenza'}: non c’è niente da spostare.`}</p>` : '';
  return `<h2 style="padding-right:44px">${abm ? (eqW ? '⚖️' : '🎯') : '🔁'} ${title}</h2>
   ${w.noop ? '' : `<p class="vnote">${intro}</p><p class="vnote" style="margin-top:6px">Parto sempre dalla scheda <b>salvata in questo momento</b>.</p>`}
   ${nop}${eqTx}${abTx}${fqDays(mode)}
   <p class="gn" style="margin:8px 0">Esercizi in settimana: <b>${w.n0} → ${w.n1}</b>${w.n0 === w.n1 ? ' (invariati)' : ''}</p>
   <h3 style="margin:12px 0 6px">${w.noop ? 'La settimana adesso' : 'Come diventa la settimana'}</h3>
   ${[...w.days, ...w.fixd].sort((p, q) => fqWd(p.pid) - fqWd(q.pid)).map(d => `<div class="dayrow" style="cursor:default;align-items:flex-start"><span class="dn">${esc(dayName(d.pid).slice(0, 3))}</span><span class="t"><b>${d.fixed ? '🔒 ' : ''}${d.groups.map(g => esc(GRUPPI[g])).join(', ') || 'riposo'}</b><small>${d.fixed ? 'invariato · ' : ''}${q ? pl(exN(d.items), 'esercizio', 'esercizi') + (d.items.length > exN(d.items) ? ' + ' + (d.items.length - exN(d.items)) + ' di stretching' : '') : d.items.length + ' ' + (d.items.length === 1 ? 'esercizio' : 'esercizi')} · ${d.items.reduce((t, x) => t + fqSets(x, d.pid), 0)} serie</small><small class="fql">${d.items.map((x, i) => (abR && isAb(x) ? '🎯 ' : x.nx ? '↻ ' : '') + esc(byId[x.e].n.split(' (')[0]) + (d.moved && d.moved[i] ? ' <i>(da ' + esc(dayName(d.moved[i]).slice(0, 3)) + ')</i>' : '')).join(' · ')}</small></span></div>`).join('')}
   <h3 style="margin:12px 0 6px">Quante volte a settimana per muscolo</h3><table class="fqt"><tbody>${rows}</tbody></table>
   ${multi && w.single.length ? `<p class="vnote">${w.single.map(g => esc(GRUPPI[g])).join(', ')}: con un solo esercizio ${w.single.length > 1 ? 'restano' : 'resta'} una volta a settimana (per allenar${w.single.length > 1 ? 'li' : 'lo'} due volte servono almeno 2 esercizi).</p>` : ''}
   ${w.dup.length ? `<p class="vnote">${w.dup.map(g => esc(GRUPPI[g])).join(', ')}: ${w.dup.length > 1 ? 'compaiono' : 'compare'} anche in un giorno lasciato fuori, che conta come una seduta in più.</p>` : ''}
   ${w.stuck ? `<p class="vnote">${w.stuck} ${w.stuck === 1 ? 'esercizio resta' : 'esercizi restano'} dove ${w.stuck === 1 ? 'è' : 'sono'}: il giorno da cui ${w.stuck === 1 ? 'veniva' : 'venivano'} è 🔒. Rimettilo dentro per far tornare tutto com’era.</p>` : ''}
   ${w.empty.filter(p => !(abR && abR.rest.includes(p))).length ? `<p class="vnote">⚠ ${w.empty.map(p => esc(dayName(p))).join(', ')} ${w.empty.length > 1 ? 'resterebbero' : 'resterebbe'} senza esercizi${w.snap ? ': i suoi esercizi di prima sono in un giorno 🔒' : ': con così pochi muscoli diversi non si riescono a riempire tutti i giorni'}.${!w.snap && w.act.length > 2 ? ` Lascia fuori ${w.empty.length > 1 ? 'questi giorni' : 'questo giorno'} se vuoi evitarlo.` : ''}</p>` : ''}
   ${w.warn.length ? `<p class="vnote">⚠ ${esc(w.warn.join('; '))}. Se puoi, lascia un giorno di pausa in mezzo.</p>` : ''}
   ${w.noop ? '' : `<p class="vnote">Pesi, note e storico (l’ultimo salvato) seguono l’esercizio${w.moves.length ? ' (anche tra giorni con profili diversi)' : ''}. Dopo il cambio, in Home trovi “↩ Annulla l’ultimo cambio”.</p>
   <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:10px 18px" data-act="freqapply" data-m="${mode}">✓ Applica</button><button class="ghost" data-act="no">Chiudi</button></div>`}`;
}
function fqMoveKey(e, a, b, nat) {   // storico e pesi correnti dell'esercizio passano dal profilo del vecchio giorno a quello del nuovo, senza perdere nulla
  const ka = pk(a, e), kb = pk(b, e); if (ka === kb) return;
  const sig = h => h.d + '|' + fqCanon(h.sets), has = c => !!(c && c.sets && c.sets.some(z => z.kg || z.reps || z.done || z.note));
  const Ha = DB.hist[ka] || [], Hb = DB.hist[kb] || [];
  if (nat && !nat.h[kb]) nat.h[kb] = Hb.map(sig);   // voci gia' del profilo di arrivo: se l'esercizio torna indietro restano li'
  const own = {}; ((nat && nat.h[ka]) || []).forEach(s => { own[s] = (own[s] || 0) + 1; });
  const stay = [], go = []; Ha.forEach(h => { const s = sig(h); if (own[s] > 0) { own[s]--; stay.push(h); } else go.push(h); });
  if (go.length) DB.hist[kb] = [...Hb, ...go].sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0);   // ordine cronologico (a parita' di data resta l'ordine di prima), nessuna voce persa
  if (stay.length) DB.hist[ka] = stay; else delete DB.hist[ka];
  const ca = DB.cur[ka], cb = DB.cur[kb], mine = nat && nat.cn[ka], edited = !!mine && mine !== true && fqCanon(fqCurSig(ca)) !== fqCanon(fqCurSig(mine));   // mine: i pesi nativi del profilo che lascia (se li hai cambiati, viaggiano con l'esercizio)
  const travels = has(ca) && (!mine || edited);
  if (travels && edited) { nat.c[ka] = mine; delete nat.cn[ka]; }   // i nativi tornano al loro posto, quelli cambiati partono
  if (travels) { if (nat && has(cb) && !(kb in nat.c)) nat.c[kb] = cb; if (nat) delete nat.cn[kb]; DB.cur[kb] = ca; delete DB.cur[ka]; }   // i pesi dell'esercizio seguono l'esercizio
  else if (nat && has(cb) && !(kb in nat.c)) nat.cn[kb] = fqClone(cb);   // l'esercizio arriva senza pesi: quelli del profilo di arrivo sono suoi
  if (nat && ka in nat.c) { DB.cur[ka] = nat.c[ka]; delete nat.c[ka]; }   // quelli che erano gia' del profilo che lascia tornano al loro posto
}
const fqCurSig = c => c && c.sets ? c.sets.filter(z => z.kg || z.reps || z.done || z.note).map(z => [z.kg, z.reps, !!z.done, z.note || '']) : [];
const fqSig = (pids, keys) => fqCanon([pids.slice().sort().map(p => [DB.rt[p] || [], DB.names[p] || null]), keys.slice().sort().map(k => [DB.hist[k] || null, fqCurSig(DB.cur[k])])]);
const fqBkClean = () => { const bk = DB.freqBk; return !!bk && !!bk.sig && !!bk.rt && bk.sig === fqSig(Object.keys(bk.rt), Object.keys(bk.keys || {})); };   // Annulla solo se dopo il cambio non hai toccato ne' scheda ne' storico ne' pesi
function fqApply(w) {   // w viene da fqPlan, calcolato un attimo prima sulla scheda salvata adesso
  if (w.noop) return false;
  fqSane();
  const was = fqModeNow(fqActive()), pids = [...new Set([...w.act, ...w.days.map(d => d.pid)])], nameOf = pid => DB.names[pid] ? {...DB.names[pid]} : null;
  const bk = {d: today(), to: w.mode, rt: {}, names: {}, keys: {}, prevMono: DB.freqMono ? fqClone(DB.freqMono) : null, prevFreq: DB.freq, prevFix: Array.isArray(DB.freqFix) ? DB.freqFix.slice() : null, prevEq: DB.eqSt ? fqClone(DB.eqSt) : null}, orphan = {}, old = {};
  pids.forEach(pid => { bk.rt[pid] = fqClone(rtList(pid)); bk.names[pid] = nameOf(pid); old[pid] = nameOf(pid); orphan[pid] = rtList(pid).map((x, i) => byId[x.e] ? null : {i, x}).filter(Boolean); });   // orphan: voci di esercizi non piu' in libreria, restano dove sono
  w.moves.forEach(m => [pk(m.from, m.e), pk(m.to, m.e)].forEach(k => { if (!(k in bk.keys)) bk.keys[k] = {h: DB.hist[k] ? fqClone(DB.hist[k]) : null, c: DB.cur[k] ? fqClone(DB.cur[k]) : null}; }));
  let sn = DB.freqMono;
  if (w.mode === 'multi') {   // copia della scheda in monofrequenza (giorno, ordine, nomi): serve solo a rimettere ogni esercizio al suo posto. Si aggiunge, non si sostituisce: i giorni gia' presenti tengono la loro voce
    if (!(sn && DB.freq === 'multi' && (!!sn.sig && sn.sig === fqDaySig() || was !== 'mono'))) { const oldS = sn; fqDropMono(); sn = DB.freqMono = {d: today(), rt: {}, names: {}, set: {}, done: {}, nat: {h: {}, c: {}, cn: {}}}; if (oldS && oldS.nat && oldS.nat.c) Object.keys(oldS.nat.c).forEach(k => { const c = DB.cur[k]; if (c && c.sets && c.sets.some(z => z.kg || z.reps || z.done || z.note) && c !== oldS.nat.c[k]) sn.nat.c[k] = oldS.nat.c[k]; }); }   // le scorte di pesi che non hanno trovato posto passano alla copia nuova
    w.act.forEach(pid => { if (!sn.rt[pid]) { sn.rt[pid] = fqClone(rtList(pid)); sn.names[pid] = nameOf(pid); } else if (sn.set[pid] && old[pid] && old[pid].n !== sn.set[pid].n) sn.names[pid] = {...(sn.names[pid] || {m: ''}), n: old[pid].n}; });
  }
  const back = w.mode === 'mono' && w.snap ? DB.freqMono : null, nat = back ? back.nat : w.mode === 'multi' ? sn.nat : w.mode === 'ab' && sn ? sn.nat : null;
  pids.forEach(pid => { DB.rt[pid] = []; });
  w.days.forEach(d => {
    DB.rt[d.pid] = d.items.map(x => { const y = {...x}; delete y._from; return y; });   // gli esercizi sono quelli salvati adesso (serie, ripetizioni, recuperi), mai quelli della copia
    if (!d.items.length) { if (old[d.pid] && old[d.pid].m) { DB.names[d.pid] = {...old[d.pid], m: ''}; if (back && back.set[d.pid]) back.set[d.pid] = {...DB.names[d.pid]}; } return; }   // giorno rimasto senza esercizi: non conserva l'elenco dei muscoli
    let nm;
    if (back && d.pid in back.rt) {   // nomi di prima, tranne quelli che hai cambiato tu nel frattempo
      const s = back.names[d.pid], set = back.set[d.pid], cur = old[d.pid], rn = !!(cur && set && cur.n !== set.n), rm = !!(cur && set && cur.m !== set.m);
      nm = s || rn || rm ? {n: rn ? cur.n : s ? s.n : dayName(d.pid), m: rm ? cur.m : s ? s.m : ''} : null;
    } else if (back) nm = old[d.pid];   // giorno che non era nella copia: resta com'e'
    else if (fqPlain(d.items) === fqPlain(bk.rt[d.pid].filter(x => byId[x.e]))) nm = old[d.pid];   // giorno che non cambia: resta com'e'
    else nm = {n: (old[d.pid] && old[d.pid].n) || dayName(d.pid), m: d.groups.map(g => GRUPPI[g]).join(', ')};
    if (w.mode === 'ab') nm = old[d.pid];   // cambia solo l'addome: il nome del giorno resta il tuo
    if (w.eq && (w.mode === 'ab' || back) && nm && nm.m && eqGs(d.items) !== eqGs(back && back.rt[d.pid] ? back.rt[d.pid] : bk.rt[d.pid])) nm = {...nm, m: d.groups.map(g => GRUPPI[g]).join(', ')};   // pareggiando i giorni sono cambiati i muscoli
    nm = abName(nm, d.items);
    if (w.mode === 'ab' && sn && sn.set && sn.set[d.pid] && old[d.pid] && nm && sn.set[d.pid].n === old[d.pid].n && sn.set[d.pid].m === old[d.pid].m) sn.set[d.pid] = {...nm};
    if (nm) DB.names[d.pid] = nm; else delete DB.names[d.pid];
  });
  pids.forEach(pid => { const used = new Set(); orphan[pid].forEach(o => { let i = o.i; if (back && back.rt[pid]) { const j = back.rt[pid].findIndex((y, k) => !used.has(k) && fqCanon(y) === fqCanon(o.x)); if (j >= 0) { i = j; used.add(j); } } DB.rt[pid].splice(Math.min(i, DB.rt[pid].length), 0, o.x); }); });   // le voci di esercizi non piu' in libreria tornano al loro posto
  if (w.mode === 'multi') w.days.forEach(d => { if (d.items.length && DB.names[d.pid]) sn.set[d.pid] = {...DB.names[d.pid]}; });
  w.moves.forEach(m => fqMoveKey(m.e, m.from, m.to, nat));
  if (back) { if (fqSnapMatches(back) || (w.eq && w.full)) fqDropMono(); }   // la copia resta finche la scheda non e' tornata com'era (per esempio se un giorno e' rimasto 🔒): quando lo rimetti dentro torna tutto
  else if (w.mode === 'mono') fqDropMono();
  if (Array.isArray(DB.freqFix)) DB.freqFix = fqFix();
  if (DB.freqMono) DB.freqMono.sig = fqDaySig();
  DB.freqBk = bk; if (w.mode !== 'ab') DB.freq = DB.freqMono ? 'multi' : w.mode; if (w.eq && w.eqM) DB.eqSt = {m: w.eqM, sig: fqDaySig()}; else delete DB.eqSt; bk.sig = fqSig(Object.keys(bk.rt), Object.keys(bk.keys)); save();
  return true;
}
function fqUndo() {
  const bk = DB.freqBk; if (!bk) return 0; let n = 0;
  Object.keys(bk.rt).forEach(pid => { DB.rt[pid] = bk.rt[pid]; if (bk.names[pid]) DB.names[pid] = bk.names[pid]; else delete DB.names[pid]; n++; });
  Object.entries(bk.keys || {}).forEach(([k, v]) => { if (v.h) DB.hist[k] = v.h; else delete DB.hist[k]; if (v.c) DB.cur[k] = v.c; else delete DB.cur[k]; });   // storico e pesi esattamente come prima
  if (bk.prevMono) DB.freqMono = bk.prevMono; else delete DB.freqMono;
  if (bk.prevFix) DB.freqFix = bk.prevFix; else if ('prevFix' in bk) delete DB.freqFix;
  if (bk.prevEq) DB.eqSt = bk.prevEq; else delete DB.eqSt;
  delete DB.freqBk; if (bk.prevFreq) DB.freq = bk.prevFreq; else delete DB.freq; save(); return n;
}
function fqOpen(mode, keep) {   // anteprima in finestra; keep: dopo un cambio di giorni resta alla stessa altezza
  const y = keep ? $('.sheet').scrollTop : 0; if (!keep) FQLOCK = Date.now() + 450; modal(fqHtml(mode)); if (keep) $('.sheet').scrollTop = y;
  const no = $('#mbody [data-act=no]'); if (no) no.onclick = closeModal;
}
function abBox() {   // le regole personali: le vede solo il proprietario
  if (!abOwner()) return ''; const on = abRule(), miss = on ? abMiss() : [], none = on && !fqRaw(fqActive()).some(isAb), dn = p => esc(dayName(p).slice(0, 3)), q = eqCfg(), em = q.on ? eqMiss() : [], act = fqActive(), sum = act.reduce((t, p) => t + exN(rtList(p)), 0), fixIt = (miss.length && !none) || em.length;
  return `<h3 style="margin:14px 0 6px">🎯 Addome: la mia regola</h3><div class="chips wrap"><button class="chip ${on ? 'on' : ''}" data-act="abday" aria-pressed="${on}">${on ? '✓ ' : ''}Uno a fine allenamento</button></div>
   <p class="vnote" style="margin:6px 0 0">${!on ? 'Spenta: l’addome segue la frequenza degli altri muscoli.' : none ? 'Attiva, ma nella scheda non c’è nessun esercizio di addome: aggiungine almeno uno.' : miss.length ? `Attiva, in monofrequenza e in multifrequenza. <b>Da sistemare: ${miss.map(dn).join(', ')}</b>.` : 'Attiva, in monofrequenza e in multifrequenza: ogni allenamento finisce con un esercizio di addome. ✅'}</p>
   <h3 style="margin:14px 0 6px">⚖️ Stesso numero di esercizi</h3><div class="chips wrap"><button class="chip ${q.on ? 'on' : ''}" data-act="eqday" aria-pressed="${q.on}">${q.on ? '✓ ' + q.n + ' ogni giorno' : 'Uguali ogni giorno'}</button>${q.on ? `<button class="chip" data-act="eqn" data-d="-1" aria-label="Un esercizio in meno al giorno"${q.n <= EQ_MIN ? ' disabled' : ''}>−</button><button class="chip" data-act="eqn" data-d="1" aria-label="Un esercizio in più al giorno"${q.n >= EQ_MAX ? ' disabled' : ''}>＋</button>` : ''}</div>
   <p class="vnote" style="margin:6px 0 0">${act.length ? `Adesso: ${act.map(p => dn(p) + ' <b>' + exN(rtList(p)) + '</b>').join(' · ')} (${sum} in tutto). ` : ''}${!q.on ? 'Spenta: ogni giorno può avere un numero diverso.' : em.length ? `<b>Da sistemare: ${em.map(dn).join(', ')}</b>.` : 'Giorni tutti uguali. ✅'}${q.on ? ' L’addome conta, lo stretching no.' : ''}</p>
   ${fixIt ? `<div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:10px 16px" data-act="freqprev" data-m="ab">${em.length ? '⚖️ Sistema la scheda' : '🎯 Sistema l’addome'}</button></div>` : ''}`;
}
function fqCard() {
  const f = fqMode(), lab = {mono: 'in monofrequenza (ogni muscolo 1 volta a settimana)', multi: 'in multifrequenza (ogni muscolo ' + (eqRule() ? 'almeno ' : '') + '2 volte a settimana)', misto: 'a frequenza mista (alcuni muscoli 1 volta, altri 2)'};
  const head = '<div class="card"><h2 class="ht">🔁 Frequenza di allenamento</h2>', undo = fqBkClean() ? `<div class="sbar" style="padding:8px 0 0"><button class="ghost" data-act="frequndo">↩ Annulla l'ultimo cambio (${esc(fmtD(DB.freqBk.d))})</button></div>` : '';
  if (fqActive().length < 2) return `${head}<p class="vnote" style="margin:0">Metti esercizi in almeno 2 giorni e qui potrai scegliere se allenare ogni muscolo 1 o 2 volte a settimana: ti riorganizzo io la scheda, con gli stessi esercizi.</p>${fqActive().length ? abBox() : ''}${undo}</div>`;
  if (!f.mode) return `${head}<p class="vnote" style="margin:0">Hai lasciato fuori troppi giorni: ne servono almeno 2 da rimodulare.</p>${fqDays('')}${abBox()}${undo}</div>`;
  const chip = (m, l) => `<button class="chip ${f.mode === m ? 'on' : ''}" data-act="freqprev" data-m="${m}">${l}</button>`;
  return `${head}<p class="vnote" style="margin:0 0 8px">Ora ${f.fix.length ? 'i giorni scelti' : 'la scheda'} ${f.fix.length ? 'sono' : 'è'} <b>${lab[f.mode]}</b>. Con un tasto sposto gli esercizi che hai già tra i giorni (gli stessi, senza aggiungerne né toglierne): vedi prima l'anteprima, poi confermi.</p>
   <div class="chips wrap">${chip('mono', 'Monofrequenza · 1×')}${chip('multi', 'Multifrequenza · 2×')}</div>
   ${fqDays('')}${abBox()}${undo}</div>`;
}
function evalHtml(pid) {
  const v = evalDay(pid), p = planOf(pid); if (!v) return '';
  return `<h2 style="padding-right:44px">${v.icon} ${esc(p.nome)}: ${v.score}/10, ${v.grade}</h2><p class="vnote">${pl(v.n, 'esercizio', 'esercizi')} · ${v.tot} serie · ~${v.mins} minuti. Giudizio automatico sull'insieme degli esercizi che hai scelto (non sul peso che usi).</p>
   ${v.pair ? `<div class="pairbox ${v.pair.ok ? 'ok' : 'no'}"><b>${v.pair.ok ? '✅' : '🔀'} Abbinamento muscoli</b><p>${esc(v.pair.title)}.</p><p class="vnote" style="margin:4px 0 0">${esc(v.pair.why)}${v.pair.alt ? ' <b>Meglio:</b> ' + esc(v.pair.alt) : ''}</p></div>` : ''}
   ${v.pros.length ? `<h3 style="margin:12px 0 6px">Cosa va bene</h3><ul class="evl ok">${v.pros.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
   ${v.cons.length ? `<h3 style="margin:12px 0 6px">Cosa migliorare</h3><ul class="evl no">${v.cons.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="vnote">Nessun punto debole trovato.</p>'}
   ${v.tips.length ? `<h3 style="margin:12px 0 6px">Consigli</h3><ul class="evl tip">${v.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
   ${(() => { PROP.pid = pid; PROP.list = proposeDay(pid); if (!PROP.list.length) return '<p class="gn" style="margin-top:12px">✅ Ordine ed esercizi vanno bene così: nessuna modifica da proporre.</p>';
     return `<h3 style="margin:14px 0 6px">Proposte di modifica <small style="font-weight:600;color:var(--mut)">(scegli quali seguire)</small></h3>${PROP.list.map((o, i) => `<label class="wzrow on"><input type="checkbox" data-prop="${i}" checked><span class="t"><b>${esc(o.title)}</b><small>${esc(o.why)}</small></span>${o.nid ? `<button class="ghost" data-act="open" data-id="${o.nid}" style="padding:6px 10px">3D</button>` : ''}</label>`).join('')}
     <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:10px 18px" data-act="propapply" data-pid="${pid}">✓ Applica le modifiche scelte</button></div>`; })()}
   <div class="sbar" style="padding:12px 0 0">${v.pair && !v.pair.ok && fqMode().mode !== 'multi' ? '<button class="primary" style="width:auto;padding:10px 16px" data-act="weekprop">🔀 Riorganizza i muscoli per giorno</button>' : ''}<button class="ghost" data-act="godayedit" data-id="${pid === 'gA' ? 'giulia' : pid}">✏️ Modifica a mano</button></div>`;
}
// qualità dell'allenamento dallo storico
// tutte le sedute: quelle registrate (DB.sess) più le date che compaiono solo nello storico degli esercizi (sedute salvate con le versioni precedenti)
function allSess() {
  const out = (DB.sess || []).slice(), have = new Set(out.map(x => x.d)), byD = {};
  Object.entries(DB.hist).forEach(([k, h]) => { const id = k.split(':')[1]; if (!byId[id]) return; (h || []).forEach(e => { if (!e.d || have.has(e.d)) return; (byD[e.d] = byD[e.d] || {n: 0, sd: 0}); byD[e.d].n++; byD[e.d].sd += e.sets.length; }); });
  Object.entries(byD).forEach(([d, v]) => out.push({d, pid: null, n: v.n, sd: v.sd, name: 'Seduta (dallo storico)'}));
  return out.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
}
// serie completate tra due date (inclusa/esclusa) ricavate dallo storico: fatte = serie con un numero di ripetizioni, previste = serie della scheda attuale per quell'esercizio (o le fatte se non è più in scheda)
function complBetween(from, to) {
  let done = 0, plan = 0;
  Object.entries(DB.hist).forEach(([k, h]) => { const id = k.split(':')[1]; if (!byId[id] || !h) return;
    let pl = 0; CUST.forEach(pid => rtList(pid).forEach(x => { if (x.e === id) pl = Math.max(pl, x.s || 0); }));
    h.forEach(e => { if (e.d < from || (to && e.d >= to)) return; const dn = e.sets.filter(z => num(z.reps) > 0 || num(z.kg) > 0).length; done += dn; plan += Math.max(pl || 0, dn); }); });
  return plan ? Math.min(1, done / plan) : null;
}
const weekKey = (d, i) => { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() + 7 * (i || 0)); return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
function quality() {
  const sess = allSess(), t = today(), wk0 = mondayOf(t), weeks = [];
  const first = sess.length ? mondayOf(sess[0].d) : wk0, nW = Math.max(8, Math.round((new Date(wk0 + 'T12:00:00') - new Date(first + 'T12:00:00')) / (7 * 864e5)) + 1);
  for (let i = nW - 1; i >= 0; i--) { const key = weekKey(wk0, -i); weeks.push({key, n: sess.filter(x => mondayOf(x.d) === key).length}); }
  const planned = plannedDays().length || 1, last4 = weeks.slice(-4).reduce((t, w) => t + w.n, 0);
  const cost = Math.min(1, last4 / (planned * 4));
  let imp = 0, cmp = 0; Object.values(DB.hist).forEach(h => { if (!h || h.length < 2) return; const a = h[h.length - 2], b = h[h.length - 1]; const mx = e => Math.max(0, ...e.sets.map(s => num(s.kg))), rp = e => Math.max(0, ...e.sets.map(s => num(s.reps))), vol = e => e.sets.reduce((t, s) => t + num(s.kg) * num(s.reps), 0); cmp++; if (mx(b) > mx(a) || (mx(b) === mx(a) && rp(b) > rp(a)) || vol(b) > vol(a)) imp++; });
  const prog = cmp ? imp / cmp : null;
  const recent = sess.slice(-5).filter(x => x.st), compl = recent.length >= 3 ? recent.reduce((t, x) => t + Math.min(1, x.sd / Math.max(1, x.st)), 0) / recent.length : complBetween(weekKey(wk0, -3), null);
  const cov = new Set(); plannedDays().forEach(pid => rtList(pid).forEach(x => { const e = byId[x.e]; if (e) { cov.add(e.g); (e.g2 || []).forEach(g => cov.add(g)); } }));
  const main = ['petto', 'schiena', 'spalle', 'bicipiti', 'tricipiti', 'gambe', 'addome'], bal = main.filter(g => cov.has(g)).length / main.length, missing = main.filter(g => !cov.has(g));
  let streak = 0; for (let i = weeks.length - 1; i >= 0; i--) { if (weeks[i].n) streak++; else if (i < weeks.length - 1) break; }
  const thisWeek = weeks[weeks.length - 1].n, lastSess = sess[sess.length - 1];
  const daysSince = lastSess ? Math.round((new Date(t + 'T12:00:00') - new Date(lastSess.d + 'T12:00:00')) / 864e5) : null;
  return {weeks, planned, cost, prog, compl, bal, missing, streak, thisWeek, lastSess, daysSince, imp, cmp, nsess: sess.length};
}
function tipsFor(q) {
  const tips = [];
  if (!q.nsess) tips.push({i: '🚀', t: 'Parti oggi: scegli il giorno, tocca Allenati e segna le serie con ✓. Il timer di recupero parte da solo.'});
  if (q.daysSince !== null && q.daysSince >= 7) tips.push({i: '📅', t: `Sono passati ${q.daysSince} giorni dall'ultima seduta: riprendi con pesi un po' più leggeri (-10%) e risali in 1-2 settimane.`});
  if (q.nsess && q.cost < 0.6 && q.planned > 1) tips.push({i: '🎯', t: `Hai ${q.planned} giorni programmati ma nelle ultime 4 settimane hai fatto ${pl(q.weeks.slice(-4).reduce((t, w) => t + w.n, 0), 'seduta', 'sedute')}. Meglio 2-3 giorni fatti davvero che 5 saltati: riduci la scheda se serve.`});
  if (q.prog !== null && q.cmp >= 3 && q.prog < 0.3) tips.push({i: '📈', t: 'Pochi esercizi sono migliorati rispetto alla volta prima: quando chiudi tutte le serie al numero di ripetizioni previsto, la volta dopo aggiungi un disco (+' + fmtKg(kgStep()) + ' kg; sui cavi una tacca).'});
  if (q.prog !== null && q.prog >= 0.6) tips.push({i: '🔥', t: `Stai progredendo su ${pl(q.imp, 'esercizio', 'esercizi')} su ${q.cmp}: continua così e ricordati di dormire e mangiare abbastanza proteine.`});
  if (q.compl !== null && q.compl < 0.7) tips.push({i: '✂️', t: 'Nelle ultime sedute hai completato meno del 70% delle serie: scheda troppo lunga o troppo poco tempo. Togli 1-2 esercizi per giorno.'});
  const pf = profOk() ? pesoForma(DB.prof.h, DB.prof.sex, DB.prof.tipo, DB.prof.kg) : null;
  if (pf && pf.diff >= 5) tips.push({i: '⚖️', t: `Sei circa ${pf.diff} kg sopra il peso forma per il tuo fisico (${pf.lo}-${pf.hi} kg). Per scendere conta soprattutto l’alimentazione; in palestra tieni recuperi brevi, multiarticolari e 2-3 sedute a settimana, e aggiorna il peso nel profilo quando cambia.`});
  if (pf && pf.diff <= -5) tips.push({i: '⚖️', t: `Sei circa ${-pf.diff} kg sotto il peso forma per il tuo fisico (${pf.lo}-${pf.hi} kg): per mettere massa mangia di più (proteine a ogni pasto) e punta su pochi esercizi pesanti con progressione.`});
  const missP = profMus().filter(g => q.missing.includes(g) || (g === 'avambracci' && !plannedDays().some(pid => rtList(pid).some(x => byId[x.e] && inG(byId[x.e], g)))));
  if (missP.length && q.planned) tips.push({i: '🎯', t: `Nel profilo vuoi concentrarti su ${profMus().map(gName).join(', ')}, ma nella settimana non alleni: ${missP.map(gName).join(', ')}. Aggiungili con “Proponimi esercizi” o un programma pronto.`});
  { const mg = q.missing.filter(g => !missP.includes(g)); if (mg.length && q.planned) tips.push({i: '⚖️', t: `Nella settimana non alleni: ${mg.map(gName).join(', ')}. ${mg.length > 1 ? 'Aggiungi almeno un esercizio per ciascuno' : 'Aggiungi almeno un esercizio'} in uno dei giorni.`}); }
  if (fqMode().mode !== 'multi') plannedDays().forEach(pid => { const pr = pairing(pid); if (pr && !pr.ok) tips.push({i: '🔀', t: `${planOf(pid).nome}: ${pr.title}. Posso spostare i gruppi in altri giorni.`, week: true}); });
  const cons = plannedDays().map(pid => ({pid, v: evalDay(pid)})).filter(x => x.v && x.v.score !== null && x.v.score < 7 && !(x.v.pair && !x.v.pair.ok));
  cons.forEach(x => tips.push({i: '🛠', t: `${planOf(x.pid).nome}: ${x.v.cons[0] || 'da sistemare'} Tocca la valutazione per i dettagli.`, pid: x.pid}));
  // esercizi pronti per aumentare il carico
  const up = []; plannedDays().forEach(pid => { const p = planOf(pid); rtList(pid).forEach(x => { const k = pk(p.profilo || 'io', x.e), h = lastHist(k), u = upper(x.r); if (h && u && h.sets.length && h.sets.every(s => num(s.reps) >= u && num(s.kg) > 0) && !up.some(z => z.e === x.e)) up.push({e: x.e, kg: Math.max(...h.sets.map(s => num(s.kg)))}); }); });
  if (up.length) tips.push({i: '⬆️', t: 'Pronto per aumentare il peso: ' + up.slice(0, 3).map(z => byId[z.e].n.split(' (')[0] + ' (' + fmtKg(z.kg) + ' → ' + fmtKg(z.kg + kgStep()) + ' kg)').join(', ') + '.'});
  if (q.streak >= 3) tips.push({i: '🏅', t: `${q.streak} settimane di fila con almeno una seduta: la costanza è ciò che conta di più.`});
  if (!tips.length) tips.push({i: '✅', t: 'Tutto in ordine: scheda equilibrata e sedute regolari. Ogni 6-8 settimane cambia qualche esercizio per non annoiarti.'});
  return tips.slice(0, 6);
}
const qbar = (lab, v, txt) => `<div class="qrow"><span>${lab}</span><div class="qb"><i style="width:${v === null ? 0 : Math.round(v * 100)}%;background:${v === null ? 'transparent' : v >= .7 ? 'var(--ok)' : v >= .4 ? '#f59e0b' : '#ef4444'}"></i></div><b>${txt}</b></div>`;
function homeView() {
  const q = quality(), t = today(), tid = todayTabId(), pid = dayPid(tid), p = planOf(pid), prof = p.profilo || 'io';
  const {tot, dn, mins} = planTot(p, prof), v = evalDay(pid);
  const next = plannedDays().length ? DAYS.map(([x]) => x).map((x, i, arr) => arr[(arr.indexOf(tid) + 1 + i) % 7]).find(x => rtList(dayPid(x)).length) : null;
  const hello = new Date().getHours() < 13 ? 'Buongiorno' : new Date().getHours() < 19 ? 'Buon pomeriggio' : 'Buonasera';
  const vals = [q.cost, q.prog, q.compl, q.bal].filter(x => x !== null), avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  const verdict = !q.nsess ? 'Ancora nessuna seduta salvata: i giudizi arrivano dopo le prime sedute.' : avg >= .75 ? '👍 Ti stai allenando bene: costante, in progressione ed equilibrato.' : avg >= .5 ? '🙂 Vai abbastanza bene: guarda i consigli qui sotto per migliorare il punto più debole.' : '⚠️ C’è da sistemare: leggi i consigli e parti dalla costanza.';
  const max = Math.max(1, q.planned, ...q.weeks.map(w => w.n));
  return `<section class="hero home"><div class="eyebrow">${hello}</div><h2>${esc(WD[new Date().getDay()])}</h2><div class="sub">${esc(fmtLong(t).replace(/^\S+ /, ''))}${q.lastSess ? ' · ultima seduta ' + esc(fmtWd(q.lastSess.d)) : ''}</div>
   ${p.ex.length ? `<p><b>Oggi: ${esc(p.nome)}${p.sotto ? ' · ' + esc(p.sotto) : ''}</b> · ${pl(p.ex.length, 'esercizio', 'esercizi')} · ${tot} serie · ~${v ? v.mins : Math.round(mins / 60)} min${v ? ` · ${v.icon} ${v.score}/10` : ''}</p>
   <button class="primary trainbtn" data-act="train" data-pid="${pid}">▶ Allenati${dn && dn < tot ? ' · continua' : ''}</button><div class="progt" style="margin-top:8px"><button class="tlink" data-act="tab" data-id="${tid}">Vedi la scheda di oggi ›</button></div>`
   : `<p>Oggi non hai esercizi programmati${next ? `: il prossimo giorno è <b>${esc(planOf(dayPid(next)).nome)}</b> (${pl(rtList(dayPid(next)).length, 'esercizio', 'esercizi')}).` : '.'}</p><div class="sbar" style="padding:10px 0 0">${next ? `<button class="primary" style="width:auto;padding:11px 16px" data-act="train" data-pid="${dayPid(next)}">▶ Allenati lo stesso con ${esc(planOf(dayPid(next)).nome)}</button>` : ''}<button class="ghost" data-act="tab" data-id="${tid}">Prepara la scheda di oggi</button></div>`}</section>
   ${profOk() ? `<div class="card prof"><h2 class="ht">👤 Il mio profilo</h2><p class="vnote" style="margin:0 0 8px">${esc(profTxt())}.</p>${DB.prof.h ? `<p class="vnote" style="margin:0 0 8px">⚖️ ${pfTxt()}</p>` : ''}<div class="sbar" style="padding:0"><button class="ghost" data-act="profopen">✏️ Modifica profilo</button></div></div>` : `<div class="card prof"><h2 class="ht">👤 Completa il profilo</h2><p class="vnote" style="margin:0 0 8px">Genere, peso, livello, obiettivo, attrezzi e muscoli preferiti: così proposte, programmi e consigli sono fatti per te e ogni esercizio ha un peso di partenza.</p><div class="sbar" style="padding:0"><button class="primary" style="width:auto;padding:10px 16px" data-act="profopen">Compila il profilo</button></div></div>`}
   <div class="card"><h2 class="ht">📈 Andamento</h2><p class="vnote" style="margin:0 0 10px">Sedute per settimana (ultime ${q.weeks.length} settimane)${q.planned ? ` · programmate: ${q.planned} a settimana` : ''}.</p>
    <div class="barsw"><div class="bars" style="width:${Math.max(100, q.weeks.length * 46)}px">${q.weeks.map((w, i) => `<button class="bar" data-act="wk" data-w="${w.key}" aria-label="Settimana del ${fmtD(w.key)}"><i style="height:${Math.round(w.n / max * 100)}%;${w.n >= q.planned && w.n ? 'background:var(--ok)' : ''}"></i><b>${w.n}</b><small>${i === q.weeks.length - 1 ? 'ora' : fmtD(w.key)}</small></button>`).join('')}</div></div>
    ${(() => { const cur = q.weeks[q.weeks.length - 1], prev = q.weeks[q.weeks.length - 2]; const row = (w, lab) => { const e = weekEval(w.key); return `<button class="dayrow" data-act="wk" data-w="${w.key}"><span class="dn">${lab}</span><span class="t"><b>${e.icon} ${e.score !== null ? e.score + '/10 · ' + e.grade : e.grade}</b><small>${esc(e.notes[0])}${e.notes[2] ? ' ' + esc(e.notes[2]) : ''}</small></span><span class="chev">›</span></button>`; }; return row(cur, 'ora') + (prev ? row(prev, 'prec.') : ''); })()}
    <p class="vnote" style="margin:0 0 8px">${q.weeks.length * 46 > 320 ? 'Scorri a sinistra per le settimane precedenti · ' : ''}tocca una settimana per sedute, esercizi fatti e valutazione.</p>
    <div class="stats dark"><div class="stat"><b>${q.thisWeek}/${q.planned}</b><span>questa sett.</span></div><div class="stat"><b>${q.streak}</b><span>sett. di fila</span></div><div class="stat"><b>${q.nsess}</b><span>${q.nsess === 1 ? 'seduta in tutto' : 'sedute totali'}</span></div></div></div>
   ${weekSetsHtml()}
   <div class="card"><h2 class="ht">🩺 Qualità dell’allenamento</h2><p style="margin:4px 0 10px">${verdict}</p>
    ${qbar('Costanza', q.cost, q.nsess ? Math.round(q.cost * 100) + '%' : '–')}${qbar('Progressione', q.prog, q.prog === null ? '–' : q.imp + '/' + q.cmp)}${qbar('Serie completate', q.compl, q.compl === null ? '–' : Math.round(q.compl * 100) + '%')}${qbar('Equilibrio muscoli', q.bal, Math.round(q.bal * 7) + '/7')}
    <p class="vnote">Costanza = sedute fatte su quelle programmate (4 settimane). Progressione = esercizi migliorati rispetto alla volta prima. Serie completate = serie fatte rispetto a quelle previste nelle ultime sedute. Equilibrio = gruppi muscolari coperti nella settimana (petto, schiena, spalle, bicipiti, tricipiti, gambe, addome).</p></div>
   <div class="card"><h2 class="ht">💡 Consigli</h2><ul class="tips">${tipsFor(q).map(x => `<li><span>${x.i}</span><div>${esc(x.t)}${x.pid ? ` <button class="tlink" data-act="evalday" data-pid="${x.pid}">Vedi</button>` : x.week ? ' <button class="tlink" data-act="weekprop">Proponi</button>' : ''}</div></li>`).join('')}</ul></div>
   ${fqCard()}
   <div class="card"><h2 class="ht">📋 Le tue giornate</h2><p class="vnote" style="margin:0 0 8px">Valutazione automatica dell’insieme di esercizi scelto per ogni giorno: tocca per la spiegazione.</p>
    ${(() => { const w = fqMode().mode === 'multi' ? null : proposeWeek(); return w && w.moves.length ? `<button class="ghost addmore" data-act="weekprop" style="margin:0 0 10px">🔀 Riorganizza i muscoli per giorno (${w.moves.length} spostamenti proposti)</button>` : ''; })()}
    ${DAYS.map(([x, , full]) => { const id = dayPid(x), pp = planOf(id), e = evalDay(id); return `<button class="dayrow ${e ? '' : 'off'} ${x === tid ? 'today' : ''}" data-act="${e ? 'evalday' : 'tab'}" data-pid="${id}" data-id="${x}"><span class="dn">${full.slice(0, 3)}</span><span class="t"><b>${esc(pp.nome)}${pp.sotto ? ' · ' + esc(pp.sotto) : ''}</b><small>${e ? `${pl(e.n, 'esercizio', 'esercizi')} · ${e.tot} serie · ~${e.mins} min · ${e.groups.map(g => GRUPPI[g]).join(', ')}` : 'riposo / nessun esercizio'}</small></span>${e ? `<span class="sc s${Math.round(e.score)}">${e.icon} ${e.score}</span>` : '<span class="chev">›</span>'}</button>`; }).join('')}</div>${OWNER}`;
}

// valutazione di una singola settimana: costanza, serie completate, progressione e volume rispetto alla settimana prima
function weekEval(key) {
  const end = weekKey(key, 1), inW = d => d >= key && d < end, prevKey = weekKey(key, -1), inP = d => d >= prevKey && d < key;
  const sess = allSess().filter(x => inW(x.d)), planned = plannedDays().length || 1, n = sess.length;
  const cost = Math.min(1, n / planned);
  const withSt = sess.filter(x => x.st), compl = withSt.length === sess.length && sess.length ? withSt.reduce((t, x) => t + Math.min(1, x.sd / Math.max(1, x.st)), 0) / withSt.length : complBetween(key, end);
  const mx = e => Math.max(0, ...e.sets.map(z => num(z.kg))), rp = e => Math.max(0, ...e.sets.map(z => num(z.reps))), vol = e => e.sets.reduce((t, z) => t + num(z.kg) * num(z.reps), 0);
  let imp = 0, cmp = 0, v = 0, vp = 0, nex = 0; const better = [];
  Object.entries(DB.hist).forEach(([k, h]) => { const id = k.split(':')[1]; if (!byId[id] || !h || byId[id].str) return;   /* lo stretching non conta nei progressi */
    h.forEach(e => { if (inW(e.d)) v += vol(e); else if (inP(e.d)) vp += vol(e); });
    const cur = h.filter(e => inW(e.d)); if (!cur.length) return; nex++;
    const last = cur[cur.length - 1], prev = h.filter(e => e.d < key).slice(-1)[0]; if (!prev) return; cmp++;
    if (mx(last) > mx(prev) || (mx(last) === mx(prev) && rp(last) > rp(prev)) || vol(last) > vol(prev)) { imp++; better.push(byId[id].n.split(' (')[0]); } });
  const prog = cmp ? imp / cmp : null;
  if (!n) return {n, planned, cost: 0, compl, prog, vol: v, volPrev: vp, score: null, grade: 'riposo', icon: '💤', notes: ['Nessuna seduta in questa settimana.'], better, nex};
  let score = cost * 4 + (compl === null ? 1.6 : compl * 2) + (prog === null ? 1.5 : prog * 3) + (vp ? (v >= vp * .95 ? 1 : .4) : .7);
  score = Math.max(1, Math.min(10, Math.round(score)));
  const notes = [];
  const extra = n - planned; notes.push(!plannedDays().length ? `${pl(n, 'seduta', 'sedute')} (nessun giorno programmato).` : n >= planned ? (planned === 1 ? 'La seduta programmata è stata fatta' : `Tutte le ${planned} sedute programmate fatte`) + (extra > 0 ? ` (${extra === 1 ? 'e una in più' : 'e ' + extra + ' in più'})` : '') + '.' : `${pl(n, 'seduta', 'sedute')} su ${planned} programmate.`);
  if (compl !== null) notes.push(compl >= .9 ? 'Serie completate quasi tutte.' : compl >= .7 ? `Serie completate: ${Math.round(compl * 100)}%.` : `Solo il ${Math.round(compl * 100)}% delle serie completate: scheda troppo lunga o poco tempo.`);
  if (prog !== null) notes.push(prog >= .5 ? `Progressi su ${pl(imp, 'esercizio', 'esercizi')} su ${cmp} (${better.slice(0, 3).join(', ')}${better.length > 3 ? '…' : ''}).` : imp ? `Progressi su ${pl(imp, 'esercizio', 'esercizi')} su ${cmp}.` : 'Nessun esercizio migliorato rispetto alla volta prima: prova +' + fmtKg(kgStep()) + ' kg dove chiudi tutte le ripetizioni.');
  else notes.push('Prima volta per questi esercizi: dalla prossima settimana si misura la progressione.');
  if (vp) notes.push(v >= vp * 1.05 ? `Volume totale in crescita (+${Math.round((v / vp - 1) * 100)}% rispetto alla settimana prima).` : v >= vp * .95 ? 'Volume totale stabile.' : `Volume totale in calo (${Math.round((1 - v / vp) * 100)}% in meno della settimana prima).`);
  const grade = score >= 9 ? 'ottima' : score >= 7 ? 'buona' : score >= 5 ? 'così così' : 'da rivedere', icon = score >= 9 ? '🏆' : score >= 7 ? '👍' : score >= 5 ? '🛠' : '⚠️';
  return {n, planned, cost, compl, prog, vol: v, volPrev: vp, score, grade, icon, notes, better, nex, imp, cmp};
}
function weekDetHtml(key) {
  const q = quality(), idx = q.weeks.findIndex(w => w.key === key), sess = allSess().filter(x => mondayOf(x.d) === key), end = weekKey(key, 1);
  const days = {}; sess.forEach(x => { (days[x.d] = days[x.d] || []).push(x); });
  const exOn = d => Object.entries(DB.hist).map(([k, h]) => { const id = k.split(':')[1], e = (h || []).find(z => z.d === d); return e && byId[id] ? {ex: byId[id], e} : null; }).filter(Boolean);
  const planned = q.planned, n = sess.length;
  const d6 = new Date(key + 'T12:00:00'); d6.setDate(d6.getDate() + 6); const endD = new Date(d6.getTime() - d6.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return `<h2 style="padding-right:44px">Settimana ${fmtD(key)} – ${fmtD(endD)}</h2>
   <div class="sbar" style="padding:0 0 8px"><button class="ghost" data-act="wk" data-w="${weekKey(key, -1)}"${idx <= 0 ? ' disabled' : ''}>← Precedente</button><button class="ghost" data-act="wk" data-w="${weekKey(key, 1)}"${idx >= q.weeks.length - 1 || idx < 0 ? ' disabled' : ''}>Successiva →</button></div>
   <div class="stats dark" style="margin:0 0 12px"><div class="stat"><b>${n}</b><span>${n === 1 ? 'seduta' : 'sedute'}</span></div><div class="stat"><b>${planned}</b><span>programmate</span></div><div class="stat"><b>${sess.reduce((t, x) => t + (x.sd || 0), 0)}</b><span>serie fatte</span></div></div>
   ${(() => { const w = weekEval(key); return `<div class="card" style="padding:12px 14px"><h3 style="margin:0 0 6px;font-size:18px">${w.icon} Valutazione settimana${w.score !== null ? `: ${w.score}/10, ${w.grade}` : ': ' + w.grade}</h3>
     ${w.n ? qbar('Costanza', w.cost, w.n + '/' + w.planned) + qbar('Serie completate', w.compl, w.compl === null ? '–' : Math.round(w.compl * 100) + '%') + qbar('Progressione', w.prog, w.prog === null ? '–' : w.imp + '/' + w.cmp) + qbar('Volume', w.volPrev ? Math.min(1, w.vol / w.volPrev / 1.2) : (w.vol ? .6 : 0), Math.round(w.vol) + ' kg') : ''}
     <ul class="evl ${w.score === null ? '' : w.score >= 7 ? 'ok' : 'no'}" style="margin-top:6px">${w.notes.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`; })()}
   ${n ? Object.keys(days).sort().map(d => `<div class="card" style="padding:10px 12px"><h3 style="margin:0 0 4px;font-size:17px">${esc(fmtLong(d))}</h3>${days[d].map(x => `<p class="vnote" style="margin:0 0 6px">${esc(x.name)}${x.tot ? ` · ${x.n}/${x.tot} esercizi` : ` · ${pl(x.n, 'esercizio', 'esercizi')}`}${x.st ? ` · ${x.sd}/${x.st} serie` : ''}</p>`).join('')}
     <table class="wkt">${exOn(d).map(({ex, e}) => `<tr><td>${esc(ex.n)}</td><td>${e.sets.map(s => `${esc(s.kg || '–')}×${esc(s.reps || '–')}`).join(' · ')}</td></tr>`).join('')}</table></div>`).join('') : '<p class="vnote">Nessuna seduta salvata in questa settimana.</p>'}`;
}

/* ---------- modali ---------- */
function ask(msg, label, cb, push) {   /* push: la conferma si apre sopra la finestra attuale (Annulla ci torna) */
  modal(`<h2 style="padding-right:44px">${esc(msg)}</h2><div class="sbar" style="padding:12px 0 0"><button class="ghost" data-act="no">Annulla</button><button class="primary" style="width:auto;padding:10px 18px" data-act="yes">${esc(label)}</button></div>`, push);
  $('#mbody [data-act=yes]').onclick = () => { closeModal(); cb(); };
  $('#mbody [data-act=no]').onclick = closeModal;
}
const MSTACK = [];   // finestre aperte una sopra l'altra (es. 3D di un esercizio dentro una proposta): la X torna a quella sotto
function modal(html, push) { if (push && !$('#modal').hidden) MSTACK.push({html: $('#mbody').innerHTML, y: $('.sheet').scrollTop}); else MSTACK.length = 0; $('#mbody').innerHTML = html; $('#modal').hidden = false; document.body.style.overflow = 'hidden'; $('.sheet').scrollTop = 0; $('#mx').textContent = MSTACK.length ? '←' : '✕'; }
function closeModal() {
  if (MSTACK.length) { const prev = MSTACK.pop(); $('#mbody').innerHTML = prev.html; $('.sheet').scrollTop = prev.y; $('#mx').textContent = MSTACK.length ? '←' : '✕'; const f = $('#mbody [data-fig]'); if (f) FIG3.mount(f, byId[f.dataset.fig], FIG.mount); loadMine($('#mbody')); return; }
  $('#modal').hidden = true; $('#mbody').innerHTML = ''; document.body.style.overflow = ''; $('#mx').textContent = '✕'; if (tab === 'lib') render(true); }
$('#mx').onclick = closeModal;
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); if (e.key === 'Enter' && e.target && (e.target.id === 'sbpass' || e.target.id === 'sbemail')) { const w = e.target.closest('#gbody, #mbody'), x = w && w.querySelector('[data-act=sblogin]'); if (x) { e.preventDefault(); x.click(); } } });

function openEx(id) {
  const ex = byId[id], k = pk('io', id);
  modal(`<h2 style="padding-right:44px">${esc(ex.n)}</h2><p style="color:var(--mut);margin:0 0 8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">${esc(GRUPPI[ex.g])} · ${esc(ex.a)} <button class="favb big ${DB.fav[id] ? 'on' : ''}" data-act="fav" data-id="${id}">${DB.fav[id] ? '⭐ Preferito' : '☆ Metti tra i preferiti'}</button></p>
   <div class="card" style="padding:8px">${techHtml(ex)}</div>
   <div class="card"><button class="ghost" data-act="mtog" data-id="${ex.id}">${inAny(id) ? '✓ Nelle tue schede · modifica' : '＋ Aggiungi a una scheda'}</button></div>
   <div class="card"><h2>I tuoi pesi</h2>${setsHtml(k, DB.cur[k] ? DB.cur[k].sets.length : ((planFind(k) || {}).s || 3), (planFind(k) || {}).r || '')}${lastLine(k)}</div>`, true);
  const f = $('#mbody [data-fig]'); if (f) FIG3.mount(f, ex, FIG.mount);
  loadMine($('#mbody'));
}
/* record personale: il peso della serie supera il massimo mai registrato per questo esercizio (stessa persona) */
function prCheck(k, s) {
  const kg = num(s.kg), r = num(s.reps); if (!(kg > 0)) return '';
  const h = DB.hist[k] || []; let best = 0, best1 = 0;
  h.forEach(e => e.sets.forEach(x => { const a = num(x.kg), b = num(x.reps); best = Math.max(best, a); if (a > 0 && b >= 1 && b <= 12) best1 = Math.max(best1, a * (1 + b / 30)); }));
  if (h.length && kg > best) return `🏆 Record personale: ${fmtKg(kg)} kg (prima ${fmtKg(best)} kg)`;
  if (h.length && r >= 1 && r <= 12 && kg * (1 + r / 30) > best1 + 0.5) return `🏆 Nuovo massimale stimato: ${Math.round(kg * (1 + r / 30))} kg`;
  return '';
}
/* grafico dello storico di un esercizio: peso massimo e massimale stimato per seduta, volume a barre */
function histChart(h) {
  const pts0 = h.filter(e => e.sets && e.sets.length).map(e => { let mx = 0, e1 = 0, vol = 0, rp = 0, rt = 0; e.sets.forEach(s => { const a = num(s.kg), b = num(s.reps); mx = Math.max(mx, a); rp = Math.max(rp, b); rt += b; vol += a * b; if (a > 0 && b >= 1 && b <= 12) e1 = Math.max(e1, a * (1 + b / 30)); }); return {d: e.d, mx, e1: Math.round(e1), vol, rp, rt}; });
  let pts = pts0.filter(p => p.mx > 0); const bw = !pts.length;   /* corpo libero o tenute: niente chili, si disegnano le ripetizioni (o i secondi) */
  if (bw) pts = pts0.filter(p => p.rp > 0).map(p => ({d: p.d, mx: p.rp, e1: 0, vol: p.rt}));
  if (pts.length < 2) return '';
  const hasE1 = pts.some(p => p.e1 > 0);
  const W = 320, H = 130, L = 34, Rm = 8, T = 10, B = 24, n = pts.length, top = Math.max(...pts.map(p => Math.max(p.mx, p.e1))) * 1.1 || 1, vmax = Math.max(...pts.map(p => p.vol)) || 1;
  const x = i => L + (W - L - Rm) * (n === 1 ? .5 : i / (n - 1)), y = v => T + (H - T - B) * (1 - v / top);
  const line = (key, col, dash, P = pts) => `<polyline fill="none" stroke="${col}" stroke-width="2.5" ${dash ? 'stroke-dasharray="5 4"' : ''} points="${P.map(p => x(pts.indexOf(p)) + ',' + y(p[key])).join(' ')}"/>` + P.map(p => `<circle cx="${x(pts.indexOf(p))}" cy="${y(p[key])}" r="3" fill="${col}"/>`).join('');
  const bars = pts.map((p, i) => `<rect x="${x(i) - 5}" y="${H - B - (H - T - B) * (p.vol / vmax) * .5}" width="10" height="${(H - T - B) * (p.vol / vmax) * .5}" fill="var(--acc)" opacity=".18"/>`).join('');
  const grid = [0, .5, 1].map(f => `<line x1="${L}" x2="${W - Rm}" y1="${y(top * f)}" y2="${y(top * f)}" stroke="var(--line)"/><text x="${L - 4}" y="${y(top * f) + 4}" font-size="10" text-anchor="end" fill="var(--mut)">${Math.round(top * f)}</text>`).join('');
  const labs = pts.map((p, i) => (n <= 6 || i === 0 || i === n - 1 || i % Math.ceil(n / 5) === 0) ? `<text x="${x(i)}" y="${H - 6}" font-size="10" text-anchor="${i === n - 1 && n > 1 ? 'end' : i === 0 && n > 1 ? 'start' : 'middle'}" fill="var(--mut)">${fmtD(p.d)}</text>` : '').join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento">${grid}${bars}${hasE1 ? line('e1', '#22c7ff', true, pts.filter(p => p.e1 > 0)) : ''}${line('mx', 'var(--acc)')}${labs}</svg>
   <div class="legend"><span><i style="background:var(--acc)"></i>${bw ? 'ripetizioni (o secondi) massime' : 'peso massimo'}</span>${hasE1 ? '<span><i style="background:#22c7ff"></i>massimale stimato</span>' : ''}<span><i style="background:var(--acc);opacity:.3"></i>${bw ? 'totale per seduta' : 'volume (kg × rip)'}</span></div>`;
}
/* serie fatte questa settimana per gruppo muscolare (dallo storico + serie segnate oggi non ancora archiviate) */
function weekSets() {
  const wk = mondayOf(today()), out = {}; const add = (id, n) => { const e = byId[id]; if (!e || !n) return; out[e.g] = (out[e.g] || 0) + n; (e.g2 || []).forEach(g => { out[g] = (out[g] || 0) + n * .5; }); };
  Object.entries(DB.hist).forEach(([k, h]) => (h || []).forEach(e => { if (e.d >= wk) add(k.split(':')[1], e.sets.filter(s => num(s.reps) > 0).length); }));
  Object.entries(DB.cur).forEach(([k, c]) => { const id = k.split(':')[1]; if (inAny(id)) add(id, (c.sets || []).filter(s => s.done && (!s.dd || s.dd >= wk)).length); });
  return out;
}
function weekSetsHtml() {
  const ws = weekSets(), main = ['petto', 'schiena', 'spalle', 'bicipiti', 'tricipiti', 'gambe', 'addome'], mx = Math.max(12, ...main.map(g => ws[g] || 0));
  if (!main.some(g => ws[g])) return '';
  return `<div class="card"><h2 class="ht">📊 Serie per muscolo · questa settimana</h2><p class="vnote" style="margin:0 0 8px">Obiettivo: 10-20 serie a settimana per gruppo. In chiaro quelle sotto le 10.</p>
   ${main.map(g => { const v = Math.round((ws[g] || 0) * 10) / 10; return `<div class="qrow"><span>${esc(GRUPPI[g])}</span><div class="qb"><i style="width:${Math.round(v / mx * 100)}%;background:${v >= 10 ? 'var(--ok)' : v >= 5 ? '#f59e0b' : 'var(--line)'}"></i></div><b>${fmtKg(v)}</b></div>`; }).join('')}</div>`;
}
function histView(k) {
  const [prof, id] = k.split(':'), ex = byId[id], h = (DB.hist[k] || []).slice().reverse();
  const best = h.reduce((m, e) => Math.max(m, ...e.sets.map(s => num(s.kg))), 0), bestR = h.reduce((m, e) => Math.max(m, ...e.sets.map(s => num(s.reps))), 0);
  modal(`<h2 style="padding-right:44px">Storico · ${esc(ex.n)}</h2>
   <p style="color:var(--mut)">${h.length ? `${best > 0 ? `Peso massimo registrato: <b>${fmtKg(best)} kg</b>` : `${ex.isom ? 'Tenuta più lunga' : 'Ripetizioni massime'}: <b>${bestR}${ex.isom ? ' s' : ''}</b>`}${est1RM(id) ? ` · massimale stimato <b>${Math.round(est1RM(id))} kg</b>` : ''} · ${pl(h.length, 'seduta', 'sedute')}` : 'Ancora nessuna sessione salvata. Usa “Fine allenamento” per archiviare la seduta.'}</p>
   ${histChart((DB.hist[k] || []))}
   ${DB.notes[id] ? `<p class="gn">📝 ${esc(DB.notes[id])}</p>` : ''}
   <div class="card hist">${h.map(e => `<div><b>${wdOf(e.d).slice(0, 3)} ${fmtD(e.d)}/${e.d.slice(2, 4)}</b> — ${e.sets.map(s => `${esc(s.kg || '–')}×${esc(s.reps || '–')}${ex.isom ? 's' : ''}${s.note ? ` <i>(${esc(s.note)})</i>` : ''}`).join(' · ')}</div>`).join('')}</div>`, true);
}
/* ---------- storico: stampa / PDF / condivisione ---------- */
function reportData() {
  const by = {};
  Object.entries(DB.hist).forEach(([k, arr]) => { const id = k.split(':')[1]; if (!byId[id]) return; (by[id] = by[id] || []).push(...arr.filter(h => h.sets && h.sets.length)); });
  return Object.entries(by).map(([id, arr]) => ({ex: byId[id], h: arr.sort((a, b) => a.d < b.d ? -1 : 1)})).filter(x => x.h.length)
    .sort((a, b) => (Object.keys(GRUPPI).indexOf(a.ex.g) - Object.keys(GRUPPI).indexOf(b.ex.g)) || a.ex.n.localeCompare(b.ex.n));
}
const fmtFull = d => d.split('-').reverse().join('/');
function reportText(data) {
  let t = 'STORICO ALLENAMENTI · ' + fmtFull(today()) + '\n';
  if (allSess().length) { t += '\nSEDUTE FATTE\n'; allSess().slice(-60).reverse().forEach(x => { t += '  ' + fmtWd(x.d) + ': ' + x.name + ' (' + pl(x.n, 'esercizio', 'esercizi') + ')\n'; }); }
  data.forEach(({ex, h}) => { t += '\n' + ex.n + ' (' + GRUPPI[ex.g] + ')\n'; if (DB.notes[ex.id]) t += '  Note: ' + DB.notes[ex.id] + '\n'; h.forEach(e => { t += '  ' + fmtFull(e.d) + ': ' + e.sets.map(s => (s.kg ? fmtKg(num(s.kg)) : '–') + ' kg × ' + (s.reps || '–') + (s.note ? ' (' + s.note + ')' : '')).join(' · ') + '\n'; }); });
  return t;
}
function reportHtml(data) {
  if (!data.length) return '<p>Nessun allenamento archiviato: usa “Fine allenamento” per salvarlo nello storico.</p>';
  const sess = allSess().slice(-60).reverse();
  return (sess.length ? `<section class="rp"><h3>Sedute fatte <small>data reale · scheda usata</small></h3><table>${sess.map(x => `<tr><td>${esc(fmtWd(x.d))}</td><td>${esc(x.name)} <small>· ${pl(x.n, 'esercizio', 'esercizi')}</small></td></tr>`).join('')}</table></section>` : '') + data.map(({ex, h}) => { const best = Math.max(0, ...h.flatMap(e => e.sets.map(s => num(s.kg))));
    return `<section class="rp"><h3>${esc(ex.n)} <small>${esc(GRUPPI[ex.g])}${best ? ' · massimo ' + fmtKg(best) + ' kg' : ''}</small></h3>${DB.notes[ex.id] ? `<p class="gn">📝 ${esc(DB.notes[ex.id])}</p>` : ''}<table>${h.map(e => `<tr><td>${esc(fmtWd(e.d))}</td><td>${e.sets.map(s => `${s.kg ? fmtKg(num(s.kg)) : '–'} kg × ${esc(s.reps || '–')}${s.note ? ` <i>(${esc(s.note)})</i>` : ''}`).join(' · ')}</td></tr>`).join('')}</table></section>`; }).join('');
}
/* storico per giorno: ogni data con gli esercizi fatti quel giorno (nell'ordine della scheda usata) e le serie */
let RPM = (() => { try { return localStorage.getItem('sks_rpmode') === 'ex' ? 'ex' : 'day'; } catch (e) { return 'day'; } })();   // vista scelta: resta su questo dispositivo
const rpSet = (ex, s) => (num(s.kg) > 0 ? fmtKg(num(s.kg)) + ' kg × ' + (s.reps || '–') : s.reps ? s.reps + (ex.isom ? ' s' : ' rip.') : '–');
function reportDays() {
  const by = {}, G = Object.keys(GRUPPI), ss = allSess();
  Object.entries(DB.hist).forEach(([k, arr]) => { const ex = byId[k.split(':')[1]]; if (!ex) return; (arr || []).forEach(e => { if (e && e.d && e.sets && e.sets.length) (by[e.d] = by[e.d] || []).push({ex, e}); }); });
  return Object.keys(by).sort().reverse().map(d => { const sess = ss.filter(x => x.d === d), ord = [];
    sess.forEach(x => (x.pid && DB.rt[x.pid] || []).forEach(r => { if (r && !ord.includes(r.e)) ord.push(r.e); }));   /* stesso ordine della scheda; gli altri dopo, per gruppo muscolare */
    const pos = r => { const i = ord.indexOf(r.ex.id); return i < 0 ? 1e3 : i; };
    const rows = by[d].sort((a, b) => pos(a) - pos(b) || G.indexOf(a.ex.g) - G.indexOf(b.ex.g) || (a.e.t || 0) - (b.e.t || 0) || a.ex.n.localeCompare(b.ex.n));
    return {d, names: [...new Set(sess.filter(x => x.pid && x.name).map(x => x.name))], rows, sd: rows.reduce((t, r) => t + r.e.sets.length, 0)}; });
}
const rpDayTitle = d => { const t = fmtLong(d); return t.charAt(0).toUpperCase() + t.slice(1) + (d.slice(0, 4) !== today().slice(0, 4) ? ' ' + d.slice(0, 4) : ''); };
function reportDayHtml(days) {
  if (!days.length) return '<p>Nessun allenamento archiviato: usa “Fine allenamento” per salvarlo nello storico.</p>';
  return days.map(x => `<section class="rp rpd"><h3>${esc(rpDayTitle(x.d))} <small>${x.names.length ? esc(x.names.join(' + ')) + ' · ' : ''}${pl(x.rows.length, 'esercizio', 'esercizi')} · ${x.sd} serie</small></h3><table>${x.rows.map(({ex, e}) => `<tr><td><b>${esc(ex.n)}</b> <small>${esc(GRUPPI[ex.g] || '')}</small><span>${e.sets.map(s => esc(rpSet(ex, s)) + (s.note ? ` <i>(${esc(s.note)})</i>` : '')).join(' · ')}</span></td></tr>`).join('')}</table></section>`).join('');
}
function reportDayText(days) {
  let t = 'STORICO ALLENAMENTI PER GIORNO · ' + fmtFull(today()) + '\n';
  days.forEach(x => { t += '\n' + rpDayTitle(x.d).toUpperCase() + (x.names.length ? ' (' + x.names.join(' + ') + ')' : '') + '\n'; x.rows.forEach(({ex, e}) => { t += '  ' + ex.n + ': ' + e.sets.map(s => rpSet(ex, s) + (s.note ? ' (' + s.note + ')' : '')).join(' · ') + '\n'; }); });
  return t;
}
const rpBody = () => RPM === 'day' ? reportDayHtml(reportDays()) : reportHtml(reportData());
function reportView() {
  const mb = m => `<button class="chip ${RPM === m[0] ? 'on' : ''}" data-act="rpmode" data-m="${m[0]}">${m[1]}</button>`;
  modal(`<h2 style="padding-right:44px">Storico da stampare o condividere</h2>
   <div class="chips modes wrap" style="padding-top:0">${[['day', '📅 Per giorno'], ['ex', '🏋️ Per esercizio']].map(mb).join('')}</div>
   <div class="sbar" style="padding:0 0 10px"><button class="ghost" data-act="rprint">🖨 Stampa / Salva PDF</button><button class="ghost" data-act="rshare">📤 Condividi</button><button class="ghost" data-act="rcopy">Copia testo</button></div>
   <p class="vnote" style="margin:0 0 10px">${RPM === 'day' ? 'Ogni giorno di allenamento, dal più recente, con gli esercizi fatti e le serie.' : 'Ogni esercizio, diviso per gruppo muscolare, con sotto le date e le serie.'} “Stampa / Salva PDF”: nella finestra che si apre scegli <b>Salva come PDF</b> (su telefono: Condividi → Salva in File) e poi invialo a chi vuoi.</p>
   <div class="rpbox">${rpBody()}</div>`);
}
/* ---------- piano della settimana ---------- */
function weekData() {
  return DAYS.map(([tid, , full]) => { const p = planOf(tabPlan(tid));
    return {name: p.nome === full ? (p.sotto || '') : p.nome + (p.sotto ? ' · ' + p.sotto : ''), day: full, rows: p.ex.map(x => { const ex = byId[x.e], c = DB.cur[pk(p.profilo, x.e)], kgs = c ? c.sets.map(s => s.kg).filter(Boolean) : [], h = lastHist(pk(p.profilo, x.e));
      const kg = kgs.length ? kgs.join(' / ') : (h ? h.sets.map(s => s.kg).filter(Boolean).join(' / ') : '');
      return {n: ex.n, t: (c ? c.sets.length : x.s) + ' × ' + x.r + (x.rec ? ' · rec. ' + x.rec : '') + (kg ? ' · ' + kg + ' kg' : ''), obj: x.obj ? FIN[x.obj] : ''}; })}; });
}
const weekHtml = () => weekData().map(d => `<section class="rp"><h3>${esc(d.day)} <small>${d.name ? esc(d.name) : ''}</small></h3>${d.rows.length ? `<table>${d.rows.map(r => `<tr><td>${esc(r.n)}${r.obj ? ` <small>(${esc(r.obj)})</small>` : ''}</td><td>${esc(r.t)}</td></tr>`).join('')}</table>` : '<p class="vnote">Riposo / nessun esercizio.</p>'}</section>`).join('');
const weekText = () => 'PIANO SETTIMANALE\n' + weekData().map(d => '\n' + d.day.toUpperCase() + (d.name ? ' (' + d.name + ')' : '') + '\n' + (d.rows.length ? d.rows.map(r => '  - ' + r.n + ': ' + r.t).join('\n') : '  riposo')).join('\n');
function weekView() {
  modal(`<h2 style="padding-right:44px">Piano della settimana</h2>
   <div class="sbar" style="padding:0 0 10px"><button class="ghost" data-act="wprint">🖨 Stampa / Salva PDF</button><button class="ghost" data-act="wshare">📤 Condividi</button></div>
   <p class="vnote" style="margin:0 0 10px">Esercizi, serie, ripetizioni e pesi di ogni giorno. Restano salvati finché non li modifichi tu.</p><div class="rpbox" style="max-height:55vh">${weekHtml()}</div>`);
}
function printHtml(title, html) {
  const pa = document.createElement('div'); pa.id = 'printarea';
  pa.innerHTML = `<h1>${esc(title)}</h1><p>Aggiornato al ${fmtFull(today())}</p>` + html;
  document.body.appendChild(pa); document.body.classList.add('printing');
  let fin = false; const done = () => { if (fin) return; fin = true; document.body.classList.remove('printing'); pa.remove(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  try { const mq = matchMedia('print'); const onc = e => { if (!e.matches) { done(); mq.removeEventListener('change', onc); } }; mq.addEventListener('change', onc); } catch (e) {}
  try { window.print(); } catch (e) { done(); flash('⚠ Stampa non disponibile qui: usa Condividi'); }
  setTimeout(done, 4000);   /* alcuni browser non emettono afterprint */
}
async function shareText(title, text) {
  if (navigator.share) { try { await navigator.share({title, text}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); flash('✓ Testo copiato: incollalo in un messaggio'); }
  catch (e) { modal(`<h2 style="padding-right:44px">Copia il testo</h2><textarea id="bk" readonly style="width:100%;height:50vh;font:12px monospace">${esc(text)}</textarea>`); $('#bk').select(); }
}
function reportPrint() { printHtml(RPM === 'day' ? 'Storico allenamenti per giorno' : 'Storico allenamenti', rpBody()); }
async function reportShare(copyOnly) {
  const text = RPM === 'day' ? reportDayText(reportDays()) : reportText(reportData());
  if (!copyOnly && navigator.share) { try { await navigator.share({title: 'Storico allenamenti', text}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); flash('✓ Testo copiato: incollalo in un messaggio'); }
  catch (e) { modal(`<h2 style="padding-right:44px">Copia il testo</h2><textarea id="bk" readonly style="width:100%;height:50vh;font:12px monospace">${esc(text)}</textarea>`); $('#bk').select(); }
}
/* ---- icona personalizzata (foto scelta da te, salvata solo su questo dispositivo) ---- */
const LOGO_KEY = 'sks_logo', logoEl = document.querySelector('.logo'), LOGO_SVG = logoEl ? logoEl.innerHTML : '';
function curLogo() { let d = DB.logo || null; if (!d) { try { d = localStorage.getItem(LOGO_KEY); } catch (e) {} } return d; }
function applyLogo() {
  const d = curLogo();
  if (logoEl) { logoEl.style.backgroundImage = d ? `url("${d}")` : ''; logoEl.classList.toggle('ph', !!d); logoEl.innerHTML = d ? '' : LOGO_SVG; }
  const pv = document.getElementById('logoprev'); if (pv) pv.innerHTML = d ? `<img src="${d}" alt="" width="64" height="64" style="border-radius:14px;object-fit:cover"> <span>Foto profilo personalizzata attiva</span>` : '<span>Foto originale (manubrio)</span>';
}
function logoMsg(t) { const m = document.getElementById('logost'); if (m) m.textContent = t; flash(t); }
async function setLogo(file) {
  if (!file) return;
  let src = null, close = null;
  try { const bmp = await createImageBitmap(file); src = bmp; close = () => bmp.close && bmp.close(); } catch (e) {}
  if (!src) {
    src = await new Promise(res => { const img = new Image(), url = URL.createObjectURL(file); img.onload = () => { res(img); }; img.onerror = () => res(null); img.src = url; });
  }
  if (!src) { logoMsg('⚠ Non riesco a leggere questa immagine (formato non supportato?). Prova con una foto JPG o PNG.'); return; }
  const w = src.width, h = src.height, m = Math.min(w, h), c = document.createElement('canvas'); c.width = c.height = 192;
  c.getContext('2d').drawImage(src, (w - m) / 2, (h - m) / 2, m, m, 0, 0, 192, 192);
  const data = c.toDataURL('image/jpeg', .85);
  DB.logo = data; try { localStorage.setItem(LOGO_KEY, data); } catch (e) {}
  if (close) close();
  save(); applyLogo(); logoMsg('✓ Foto profilo cambiata: la vedi in alto a sinistra');
}
applyLogo();
/* ---------- proposta automatica di esercizi ---------- */
const WZ = {step: 1, att: [], mus: [], fin: 'massa', lato: '', pid: null, keep: [], rejected: [], cur: [], extra: 0, abp: 'iso'};   // extra = quante proposte in più chieste con “+”
const WZ_MAX = 9;
const ATT_ALL = () => [...new Set(EX.map(e => e.a))];
const mkey = e => e.g + '|' + norm(e.m.split(',')[0].trim());
const station = e => { if (e.eq !== 'cable') return e.a; const an = e.an ? (Array.isArray(e.an[0]) ? e.an[0] : e.an) : null, y = an ? an[1] : 100; const att = /corda/i.test(e.set) ? 'corda' : /barra|triangolo|V\b/i.test(e.set) ? 'barra' : /cavigliera/i.test(e.set) ? 'cavigliera' : 'maniglia'; return 'Cavi ' + (y < 60 ? 'alto' : y > 160 ? 'basso' : 'medio') + ' ' + att; };
// esercizi "prioritari" (dal video sulle prese ai cavi): proposti per primi quando si chiede schiena o spalle ai cavi; si possono comunque togliere con "Altra proposta"
const wizPrio = e => !!e.prio && inG(e, 'schiena') && (!WZ.att.length || WZ.att.includes('Cavi')) && (!WZ.mus.length || WZ.mus.includes('schiena'));
// spalle ai cavi: prima gli esercizi con un solo cavo e due mani (corda, barra, maniglia doppia)
const wizPrioSp = e => e.g === 'spalle' && e.eq === 'cable' && !!e.unCavo && !e.one && WZ.mus.includes('spalle') && (!WZ.att.length || WZ.att.includes('Cavi'));
function wizPool() {
  return EX.filter(e => avail(e) && !e.str && (wizPrio(e) || (attOk(e, WZ.att) && (!WZ.mus.length || WZ.mus.some(g => inG(e, g))))) && (e.fin || []).includes(WZ.fin) && (!WZ.lato || latoOf(e) === WZ.lato) && !WZ.rejected.includes(e.id) && !WZ.keep.includes(e.id) && !(WZ.pid && inRt(WZ.pid, e.id)));
}
function wizPropose() {
  const onlyAb = WZ.mus.length === 1 && WZ.mus[0] === 'addome', base = onlyAb ? 3 : Math.min(4, Math.max(3, WZ.mus.length + 1)), out = WZ.keep.map(id => byId[id]);
  const want = Math.min(WZ_MAX, Math.max(base + (WZ.extra || 0), out.length + (WZ.extra ? 1 : 0)));
  const covAb = new Set(out.flatMap(e => e.ab || []));
  let pool = wizPool().filter(e => !out.some(o => mkey(o) === mkey(e)));
  if (!pool.length && WZ.rejected.length) { WZ.rejected = []; pool = wizPool().filter(e => !out.some(o => mkey(o) === mkey(e))); }
  const covered = new Set(out.map(e => e.g));
  while (out.length < want && pool.length) {
    const sc = e => { let s = Math.random() * .6; if (out.length) { const last = out[out.length - 1]; if (station(e) === station(last)) s += 3; else if (e.a === last.a) s += 1.6; if (out.some(o => station(o) === station(e))) s += .8; }
      if (!covered.has(e.g) && WZ.mus.length > 1) s += 4; if (e.tipo === 'comp') s += .7;
      if (e.ab) { const nuove = e.ab.filter(z => !covAb.has(z) && z !== 'profonda').length; s += nuove ? 6 + nuove : -4; if (!covAb.has('alta') && e.ab.includes('alta')) s += 1; s += abBonus(e, WZ.abp, 5); /* addome: preferenza tenute / movimento */ } /* addome: prima alta, bassa e obliqui, zone diverse tra loro */ if (e.due) s -= 2.5; if (e.unCavo) s += .6; if (wizPrio(e) && !out.some(o => o.g === e.g)) s += 100; if (wizPrioSp(e) && !out.some(o => o.g === 'spalle')) s += 50; if (DB.fav[e.id]) s += out.filter(o => DB.fav[o.id]).length < Math.ceil(want / 2) ? 7 : 0; /* preferiti avvantaggiati ma al massimo metà della proposta: così vedi anche altri esercizi */ if (profAtt().length && profAtt().includes(e.a)) s += 3; return s; };
    pool.sort((a, b) => sc(b) - sc(a)); const pick = pool.shift(); out.push(pick); covered.add(pick.g); (pick.ab || []).forEach(z => covAb.add(z)); pool = pool.filter(e => mkey(e) !== mkey(pick));
  }
  WZ.cur = out.map(e => e.id); return out;
}
function wizHtml() {
  const chip2 = (t, v, on, l) => `<button class="chip ${on ? 'on' : ''}" data-act="wzchip" data-t="${t}" data-v="${esc(v)}">${esc(l)}</button>`;
  if (WZ.step === 1) return `<h2 style="padding-right:44px">✨ Proponimi esercizi</h2>
    <p class="vnote">Prima domanda: <b>con quali attrezzi</b> vuoi allenarti oggi? Puoi sceglierne più di uno.${profOk() && profAtt().length ? ' Preimpostati i tuoi preferiti.' : ''}</p>
    <h3>Attrezzi</h3><div class="chips wrap">${chip2('att', '', !WZ.att.length, attAllLbl())}${ATT_AV().map(a => chip2('att', a, WZ.att.includes(a), a === 'Panca' ? attLabel(a) : a + ' (' + attCount(a) + ')')).join('')}</div>
    <p class="vnote">${EX.filter(e => avail(e) && attOk(e, WZ.att)).length} esercizi con questi attrezzi.${WZ.att.length && !WZ.att.includes('Panca') ? ' Senza la panca restano esclusi gli esercizi che la richiedono (panca piana/inclinata, press seduti…).' : ''} In ⚙ Impostazioni → Attrezzi disponibili scegli quali hai in palestra.</p>
    <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:10px 18px" data-act="wznext">Avanti: muscoli e obiettivo →</button></div>`;
  if (WZ.step === 2) return `<h2 style="padding-right:44px">✨ Proponimi esercizi</h2>
    <p class="vnote">Attrezzi: <b>${esc(WZ.att.length ? WZ.att.join(', ') : attAllLbl().toLowerCase())}</b> · <button class="tlink" data-act="wzback1">cambia</button>. Ora muscoli e obiettivo: ti propongo 3-4 esercizi che si fanno bene di seguito.${profOk() ? ' Preimpostati dal tuo profilo.' : ''}</p>
    <h3>Muscoli</h3><div class="chips wrap">${chip2('mus', '', !WZ.mus.length, 'Tutti')}${Object.entries(GRUPPI).map(([k, v]) => chip2('mus', k, WZ.mus.includes(k), v)).join('')}</div>
    <h3>Obiettivo</h3><div class="chips wrap">${Object.entries(FIN).map(([k, v]) => chip2('fin', k, WZ.fin === k, v)).join('')}</div>
    <h3>Un braccio o due</h3><div class="chips wrap">${chip2('lato', '', !WZ.lato, 'Indifferente')}${Object.entries(LATO).map(([k, v]) => chip2('lato', k, WZ.lato === k, v)).join('')}</div>
    ${!WZ.mus.length || WZ.mus.includes('addome') ? `<h3>Addome</h3><div class="chips wrap">${Object.entries(ABP).map(([k, v]) => chip2('abp', k, WZ.abp === k, v)).join('')}</div>` : ''}
    <p class="vnote">${wizPool().length} esercizi disponibili con questa scelta.</p>
    <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:10px 18px" data-act="wzgo" ${wizPool().length ? '' : 'disabled'}>Proponi</button></div>`;
  const list = WZ.cur.map(id => byId[id]);
  const day = id => { const p = planOf(id); return p.nome + (p.sotto ? ' · ' + p.sotto : ''); };
  return `<h2 style="padding-right:44px">Proposta</h2>
    <p class="vnote">Spunta quelli che vuoi tenere. “Altra proposta” cambia solo quelli non spuntati; “＋” tiene tutti questi e ne propone un altro (fino a ${WZ_MAX}).</p>
    ${list.map(e => `<label class="wzrow ${WZ.keep.includes(e.id) ? 'on' : ''}"><input type="checkbox" data-act="wzkeep" data-id="${e.id}" ${WZ.keep.includes(e.id) ? 'checked' : ''}>${cov(e.id, 'thumb') || ''}<span class="t"><b>${esc(e.n)}</b><small>${DB.fav[e.id] ? '⭐ preferito · ' : wizPrio(e) ? '⭐ dai tuoi video (schiena ai cavi) · ' : wizPrioSp(e) ? '⭐ un cavo, due mani · ' : ''}${esc(GRUPPI[e.g])}${e.isom ? ' · ⏱ tenuta' : ''}${e.ab ? ' · ' + esc(abTxt(e)) : ''} · ${esc(station(e))}${latoTxt(e) ? ' · ' + latoTxt(e) : ''}${presOf(e, WZ.fin) ? ' · ' + presOf(e, WZ.fin).sr + ' × ' + presOf(e, WZ.fin).r : ''}${startTxt(e, WZ.fin)}</small></span><button class="ghost" data-act="open" data-id="${e.id}" style="padding:6px 10px">3D</button></label>`).join('')}
    <div class="sbar" style="padding:10px 0 4px"><button class="ghost" data-act="wzagain">🔄 Altra proposta</button><button class="ghost" data-act="wzmore" ${list.length >= WZ_MAX || !wizPool().filter(e => !list.some(o => mkey(o) === mkey(e))).length ? 'disabled' : ''} title="Tieni questi e proponi un altro esercizio">＋ Un altro esercizio</button><button class="ghost" data-act="wzback">← Cambia scelta</button></div>
    <h3>In quale giorno?</h3><div class="chips wrap">${CUST.map(id => `<button class="chip ${WZ.pid === id ? 'on' : ''}" data-act="wzday" data-id="${id}">${esc(day(id))}</button>`).join('')}</div>
    <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:10px 18px" data-act="wzadd" ${WZ.keep.length && WZ.pid ? '' : 'disabled'}>Aggiungi${WZ.keep.length ? ' ' + WZ.keep.length : ''} a ${WZ.pid ? esc(planOf(WZ.pid).nome) : '…'}</button></div>`;
}

/* ---------- programmi pronti: allenamento completo (fino a 8-9 esercizi) per i gruppi muscolari scelti, con il core ---------- */
const PRESETS = [
  {key: 'forza', fin: 'forza', n: '💪 Forza', d: 'Multiarticolari pesanti, poche ripetizioni e recuperi lunghi.',
   seed: ['sm-panca', 'sm-row', 'sm-military', 'b-trazioni-neutra', 't-dip', 'c-curl-db', 'j-press-piedi']},
  {key: 'massa', fin: 'massa', n: '🏋️ Massa', d: '8-12 ripetizioni, 90 secondi di recupero.',
   seed: ['p-incl-db', 'b-row-barra-pro', 's-press-db', 'b-lat-larga', 'p-croci-alte-singolo', 's-laterali', 't-push-corda', 'c-curl-dietro']},
  {key: 'tonificare', fin: 'tonificare', n: '⚡ Tonificare', d: '12-15 ripetizioni e recuperi brevi.',
   seed: ['p-press-cavo-singolo', 'b-row-corda', 's-facepull', 'b-pulldown-braccia-tese', 's-laterali', 't-overhead-corda', 'c-hammer-singolo', 'a-pallof']}];
const PS = {step: 1, att: null, mus: [], pid: null, abp: 'iso'};   // step 1 attrezzi, 2 muscoli, 3 programmi; att null = non ancora chiesto; mus [] = corpo intero
const PS_MAX = 8;   // esercizi per programma (9 con tante scelte)
const psAtt = () => PS.att && PS.att.length ? PS.att : ATT_STD();
const sameAtt = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const attAllTxt = L => sameAtt(L, ATT_AV()) ? 'tutti' : OPTA.some(a => ATT_AV().includes(a)) && sameAtt(L, ATT_STD()) ? 'tutti quelli da palestra' : L.join(', ');
const PS_ALL = ['gambe', 'petto', 'schiena', 'spalle', 'bicipiti', 'tricipiti', 'addome'];
const psGroups = () => PS.mus.length ? PS_ALL.concat(['avambracci']).filter(g => PS.mus.includes(g)) : PS_ALL.slice();
const psLabel = () => PS.mus.length ? psGroups().map(gName).join(' + ') : 'corpo intero';
// quanti esercizi per gruppo: budget totale 8 (9 se si scelgono 6+ gruppi), gruppi grandi pesano di più; l'addome entra sempre (almeno 1 esercizio di core)
function psBudget(groups, fin) {
  const W = {gambe: 3.1, petto: 3, schiena: 3.2, spalle: 2, bicipiti: 1.5, tricipiti: 1.5, avambracci: 1, addome: 1.5}, CAP = {gambe: 5, petto: 4, schiena: 5, spalle: 4, bicipiti: 3, tricipiti: 3, avambracci: 3, addome: 2};   /* tetto per gruppo: niente "7 bicipiti" */
  const gs = groups.includes('addome') ? groups : groups.concat(['addome']);
  const N = eqRule() ? Math.max(gs.length, eqCfg().n) : Math.min(fin === 'forza' ? 7 : 9, Math.max(gs.length, groups.length >= 6 ? 9 : PS_MAX));
  const tot = gs.reduce((t, g) => t + W[g], 0), q = {}; let used = 0;
  gs.forEach(g => { q[g] = Math.max(1, Math.floor(N * W[g] / tot)); used += q[g]; });
  if (!groups.includes('addome') || (abRule() && groups.length > 1)) { q.addome = 1; CAP.addome = 1; used = gs.reduce((t, g) => t + q[g], 0); }
  const order = gs.slice().sort((a, b) => (N * W[b] / tot - q[b]) - (N * W[a] / tot - q[a]));
  for (let i = 0, guard = 0; used < N && guard < 60; i = (i + 1) % order.length, guard++) { if (order[i] === 'addome' && !groups.includes('addome')) continue; if (q[order[i]] >= (CAP[order[i]] || 3)) continue; q[order[i]]++; used++; }
  while (used > N) { const g = order.slice().reverse().find(x => q[x] > 1); if (!g) break; q[g]--; used--; }
  return q;
}
const W2 = {addome: 0, avambracci: 1, bicipiti: 2, tricipiti: 2, spalle: 3, petto: 4, schiena: 4, gambe: 4};
const psSets = (ex, fin) => { const pr = presOf(ex, fin) || presOf(ex, 'massa') || {s: 3}; return ex.tipo === 'iso' ? Math.min(pr.s, 3) : pr.s; };   /* negli isolamenti bastano 3 serie */   /* chi perde il posto per primo quando il programma e' troppo lungo */
function presetBuild(P, atts, groups) {
  groups = groups || psGroups();
  const ok = e => avail(e) && !e.str && attOk(e, atts) && (e.fin || []).includes(P.fin), ok2 = e => avail(e) && !e.str && attOk(e, atts);
  const pref = P.fin === 'tonificare' ? e => (e.eq === 'cable' ? 3 : 0) : P.fin === 'forza' ? e => (e.tipo === 'comp' ? 4 : 0) + (/smith|sbarra|parallele|jammer/i.test(e.a) ? 2 : 0) : e => (/manubri/i.test(e.a) ? 2 : 0);
  const score = e => (DB.fav[e.id] ? 12 : 0) + (profAtt().includes(e.a) ? 6 : 0) + (P.seed.includes(e.id) ? 10 : 0) + (e.prio ? 15 : 0) + (e.tipo === 'comp' ? 6 : e.tipo === 'semi' ? 2 : 0) + pref(e) + (e.unCavo ? 2 : 0) - (e.due ? 6 : 0) - (e.one ? 3 : 0);
  const q = psBudget(groups, P.fin), out = [], used = new Set(), keys = new Set(), covAb = new Set(); let knee = 0, post = 0;
  const pick = g => { const cand = (EX.filter(c => ok(c) && c.g === g && !used.has(c.id) && !keys.has(mkey(c))).length ? EX.filter(c => ok(c) && c.g === g && !used.has(c.id) && !keys.has(mkey(c))) : EX.filter(c => ok2(c) && c.g === g && !used.has(c.id) && !keys.has(mkey(c))));
    const sc = c => { let v = score(c);
      if (g === 'gambe') { const k = KNEE.test(c.n), p = POST.test(c.n); if (k && knee > post) v -= 12; if (p && post > knee) v -= 12; if (k && !knee) v += 5; if (p && !post && knee) v += 8; }   /* gambe: alterna quadricipiti e catena posteriore */
      if (c.ab) { const nuove = c.ab.filter(z => !covAb.has(z) && z !== 'profonda').length; v += nuove ? 8 + nuove : -6; if (!covAb.size && c.ab.includes('profonda')) v -= 3; v += abBonus(c, PS.abp, 10); }   /* addome: zone diverse (alta, bassa, obliqui) */
      return v; };
    cand.sort((a, b) => sc(b) - sc(a)); const c = cand[0]; if (!c) return null;
    used.add(c.id); keys.add(mkey(c)); (c.ab || []).forEach(z => covAb.add(z)); if (g === 'gambe') { if (KNEE.test(c.n)) knee++; if (POST.test(c.n)) post++; }
    out.push({ex: c, g}); return c; };
  // un giro per gruppo (così ogni gruppo scelto è coperto), poi i posti rimanenti
  const gs = Object.keys(q); gs.forEach(g => pick(g));
  gs.forEach(g => { for (let i = 1; i < q[g]; i++) pick(g); });
  const est = () => out.reduce((t, o) => { const pr = presOf(o.ex, P.fin) || presOf(o.ex, 'massa') || {s: 3, rec: '90 s'}; return t + psSets(o.ex, P.fin) * (40 + secs(pr.rec)); }, 0) / 60;   /* stessa stima della valutazione del giorno */
  const nser = () => out.reduce((t, o) => t + psSets(o.ex, P.fin), 0);
  while (out.length > (eqRule() ? eqCfg().n : 5) && (est() > 80 || nser() > 28)) { const cnt = {}; out.forEach(o => { cnt[o.g] = (cnt[o.g] || 0) + 1; }); const g = Object.keys(cnt).filter(x => !(x === 'addome' && cnt[x] === 1)).sort((a, b) => cnt[b] - cnt[a] || (W2[a] || 0) - (W2[b] || 0))[0]; let j = -1; out.forEach((o, i) => { if (o.g === g) j = i; }); if (j < 0) break; out.splice(j, 1); }   /* si toglie prima chi e' piu' rappresentato, poi i gruppi piccoli; l'unico esercizio di core resta */
  return out.sort((a, b) => TIER(a.ex) - TIER(b.ex));
}
function presetItems(P, atts) { return presetBuild(P, atts || psAtt()).map(({ex}) => { const pr = presOf(ex, P.fin) || presOf(ex, 'massa') || {s: 3, r: '8-12', rec: '90 s'}; return {e: ex.id, s: psSets(ex, P.fin), r: pr.r, rec: pr.rec, obj: (ex.fin || []).includes(P.fin) ? P.fin : undefined}; }); }
const psName = P => P.n + ' · ' + psLabel();
function presetAttHtml(pid) {
  const all = ATT_AV(), sel = psAtt();
  return `<h2 style="padding-right:44px">📋 Programmi pronti</h2>
   <p class="vnote">Prima domanda: <b>con quali attrezzi</b> vuoi fare il programma? Scegline uno o più: il programma viene costruito solo con questi.${profOk() && profAtt().length ? ' Preimpostati i tuoi preferiti.' : ''}</p>
   <div class="chips wrap">${all.map(a => `<button class="chip ${sel.includes(a) ? 'on' : ''}" data-act="psatt" data-a="${esc(a)}"${pid ? ` data-pid="${pid}"` : ''}>${a === 'Panca' ? esc(attLabel(a)) : esc(a) + ' (' + attCount(a) + ')'}</button>`).join('')}</div>
   <p class="vnote">${sel.length === all.length ? 'Tutti gli attrezzi disponibili.' : sameAtt(sel, ATT_STD()) ? 'Tutti gli attrezzi da palestra: il Reformer entra solo se lo tocchi.' : pl(sel.length, 'attrezzo scelto', 'attrezzi scelti') + '.'}${sel.includes('Panca') ? '' : ' Senza la panca: niente panca piana/inclinata né press seduti, solo esercizi in piedi' + (sel.includes('Cavi') ? ' o ai cavi' : '') + '.'} In ⚙ Impostazioni → Attrezzi disponibili scegli quali hai in palestra.</p>
   <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:10px 18px" data-act="psstep" data-s="2"${pid ? ` data-pid="${pid}"` : ''}>Avanti: quali muscoli →</button></div>`;
}
function presetMusHtml(pid) {
  const q = psBudget(psGroups()), n = Object.values(q).reduce((t, x) => t + x, 0);
  return `<h2 style="padding-right:44px">📋 Programmi pronti</h2>
   <p class="vnote">Attrezzi: <b>${esc(attAllTxt(psAtt()))}</b> · <button class="tlink" data-act="psstep" data-s="1"${pid ? ` data-pid="${pid}"` : ''}>cambia</button><br>Seconda domanda: <b>quali muscoli</b> vuoi allenare in questo programma? Puoi sceglierne uno o più (es. gambe + spalle): ti preparo un programma completo con massimo ${PS_MAX}-9 esercizi, e un esercizio per il core c’è sempre.</p>
   <div class="chips wrap"><button class="chip ${PS.mus.length ? '' : 'on'}" data-act="psmus" data-g=""${pid ? ` data-pid="${pid}"` : ''}>Corpo intero</button>${Object.entries(GRUPPI).map(([k, v]) => `<button class="chip ${PS.mus.includes(k) ? 'on' : ''}" data-act="psmus" data-g="${k}"${pid ? ` data-pid="${pid}"` : ''}>${esc(v)}</button>`).join('')}</div>
   <h3>Addome</h3><div class="chips wrap">${Object.entries(ABP).map(([k, v]) => `<button class="chip ${PS.abp === k ? 'on' : ''}" data-act="psabp" data-v="${k}"${pid ? ` data-pid="${pid}"` : ''}>${esc(v)}</button>`).join('')}</div>
   <p class="vnote">${esc(psLabel().replace(/^./, c => c.toUpperCase()))}: ${n} esercizi → ${Object.entries(q).map(([g, k]) => k + ' ' + gName(g)).join(', ')}.${PS.mus.length && !PS.mus.includes('addome') ? ' L’addome è aggiunto come lavoro per il core.' : ''}</p>
   <div class="sbar" style="padding:8px 0 0"><button class="primary" style="width:auto;padding:10px 18px" data-act="psstep" data-s="3"${pid ? ` data-pid="${pid}"` : ''}>Avanti: i programmi →</button></div>`;
}
function presetsHtml(pid) {
  const dayN = id => { const p = planOf(id); return p.nome + (p.sotto ? ' · ' + p.sotto : ''); };
  if (PS.step === 1) return presetAttHtml(pid);
  if (PS.step === 2) return presetMusHtml(pid);
  const atts = psAtt();
  return `<h2 style="padding-right:44px">📋 Programmi pronti</h2>
   <p class="vnote">Attrezzi: <b>${esc(attAllTxt(atts))}</b> · <button class="tlink" data-act="psstep" data-s="1"${pid ? ` data-pid="${pid}"` : ''}>cambia</button> · Muscoli: <b>${esc(psLabel())}</b> · <button class="tlink" data-act="psstep" data-s="2"${pid ? ` data-pid="${pid}"` : ''}>cambia</button><br>Tre programmi completi per questi muscoli, ordinati dai più pesanti ai più leggeri, con il core alla fine. ${pid ? 'Scegli il programma: sostituisce gli esercizi di <b>' + esc(dayN(pid)) + '</b>.' : 'Scegli il programma, poi il giorno in cui inserirlo (sostituisce gli esercizi di quel giorno).'}</p>
   ${PRESETS.slice().sort((a, b) => (b.fin === profFin()) - (a.fin === profFin())).map(P => { const items = presetBuild(P, atts); const mins = Math.round(items.reduce((t, {ex}) => { const pr = presOf(ex, P.fin) || presOf(ex, 'massa') || {s: 3, rec: '90 s'}; return t + psSets(ex, P.fin) * (40 + secs(pr.rec)); }, 0) / 60); return `<div class="card preset"><h3>${esc(psName(P))}${P.fin === profFin() && profOk() ? ' <small style="color:var(--ok);font-weight:600">· il tuo obiettivo</small>' : ''}</h3><p class="vnote">${esc(P.d)} ${(() => { const u = [...new Set(items.map(({ex}) => ex.a.toLowerCase()))]; return u.length ? 'Con ' + esc(u.join(', ')) + '. ' : ''; })()}${pl(items.length, 'esercizio', 'esercizi')}, circa ${Math.round(mins / 5) * 5} minuti.</p>${items.length ? `<ol>${items.map(({ex}) => { const pr = presOf(ex, P.fin) || presOf(ex, 'massa') || {s: 3, r: '8-12', rec: '90 s'}; return `<li>${DB.fav[ex.id] ? '⭐ ' : ''}${esc(ex.n)} <small>${esc(GRUPPI[ex.g])}${ex.ab ? ' · ' + esc(abTxt(ex)) : ''} · ${psSets(ex, P.fin)} × ${pr.r} · rec. ${pr.rec}${startTxt(ex, P.fin)}</small></li>`; }).join('')}</ol>` : '<p class="vnote">Nessun esercizio con questi attrezzi.</p>'}
     <div class="sbar" style="padding:6px 0 0"><button class="primary" style="width:auto;padding:9px 16px" data-act="preset" data-key="${P.key}"${pid ? ` data-pid="${pid}"` : ''}${items.length ? '' : ' disabled'}>${pid ? 'Usa questo programma' : 'Scegli il giorno…'}</button></div></div>`; }).join('')}`;
}
function presetDayHtml(key) {
  const P = PRESETS.find(p => p.key === key), dayN = id => { const p = planOf(id); return p.nome + (p.sotto ? ' · ' + p.sotto : ''); };
  return `<h2 style="padding-right:44px">In quale giorno?</h2><p class="vnote">${esc(psName(P))}: gli esercizi del giorno scelto verranno sostituiti.</p>
   <div class="chips wrap">${CUST.map(id => `<button class="chip" data-act="preset" data-key="${key}" data-pid="${id}">${esc(dayN(id))}${rtList(id).length ? ' (' + rtList(id).length + ')' : ''}</button>`).join('')}</div>
   <div class="sbar" style="padding:10px 0 0"><button class="ghost" data-act="psstep" data-s="3">← Programmi</button></div>`;
}
function presetApply(key, pid) {
  const P = PRESETS.find(p => p.key === key), items = presetItems(P, psAtt()), name = psName(P), run = () => { DB.rt[pid] = items; prepEdit = false; save(); closeModal(); go(pid === 'gA' ? 'giulia' : pid); flash('✓ ' + name + ' inserito (' + pl(items.length, 'esercizio', 'esercizi') + ')'); };
  if (rtList(pid).length) ask('Sostituire ' + (rtList(pid).length === 1 ? 'l’esercizio' : 'i ' + rtList(pid).length + ' esercizi') + ' di questo giorno con “' + name + '”? Pesi, note e storico degli esercizi restano salvati.', 'Sostituisci', run); else run();
}

function wizOpen(pid) { WZ.step = 1; WZ.pid = pid || WZ.pid; WZ.keep = []; WZ.rejected = []; WZ.cur = []; WZ.extra = 0; WZ.att = profAtt().slice(); WZ.mus = profMus().slice(); WZ.fin = profFin(); WZ.abp = abPref(); modal(wizHtml()); }
function wizRender() { $('#mbody').innerHTML = wizHtml(); }
function wizAdd() {
  const L = rtList(WZ.pid), added = [], removed = [];
  WZ.keep.forEach(id => { const e = byId[id];
    L.slice().forEach(x => { const o = byId[x.e]; if (o && o.id !== id && mkey(o) === mkey(e) && !WZ.keep.includes(o.id)) { removed.push(o.n); L.splice(L.indexOf(x), 1); } });
    if (!L.some(x => x.e === id)) { const p = presOf(e, WZ.fin) || {s: 3, r: '8-12', rec: '90 s'}; L.push({e: id, s: p.s, r: p.r, rec: p.rec, obj: presOf(e, WZ.fin) ? WZ.fin : undefined}); added.push(e.n); } });
  if (added.length && abRule()) DB.rt[WZ.pid] = abTail(L);
  save(); closeModal(); go(WZ.pid === 'gA' ? 'giulia' : WZ.pid);
  const msg = `<h2 style="padding-right:44px">Fatto</h2><p><b>Aggiunti a ${esc(planOf(WZ.pid).nome)}:</b></p><ul>${added.map(n => `<li>${esc(n)}</li>`).join('') || '<li>nessuno (erano già presenti)</li>'}</ul>${removed.length ? `<p><b>Tolti perché lavorano esattamente gli stessi muscoli:</b></p><ul>${removed.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<p class="vnote">Serie, ripetizioni e recupero sono impostati per l’obiettivo “${esc(FIN[WZ.fin])}”. Puoi cambiarli nella scheda.</p>`;
  setTimeout(() => modal(msg), 50);
}
/* ---------- avviso di fine recupero anche a schermo spento o con un'altra app: notifica push programmata online (funzione Supabase rest-timer) ---------- */
const RP = {sub: null, key: '', id: null, t: null, gen: 0};   /* gen: cresce a ogni Attiva/Disattiva, cosi' un controllo d'avvio ancora in corso non li annulla */
try { const p = JSON.parse(localStorage.getItem('sks_push') || 'null'); if (p && p.sub) { RP.sub = p.sub; RP.key = p.key || ''; } } catch (e) {}
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const pushCan = () => !!(!window.claude && (location.protocol === 'https:' || location.hostname === 'localhost') && window.SKS_CLOUD && SKS_CLOUD.url && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
const pushOk = () => pushCan() && !!RP.sub && !!RP.key && Notification.permission === 'granted';
const pushBell = () => { if (pushOk() || window.claude) return false; try { if (localStorage.getItem('sks_bellno')) return false; } catch (e) {} return pushCan() || (isIOS() && !isStandalone()); };
const pushBellNo = () => { try { localStorage.setItem('sks_bellno', '1'); } catch (e) {} };
const pushUrl = () => SKS_CLOUD.url.replace(/\/$/, '') + '/functions/v1/rest-timer';
const b64uBytes = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
const bytesB64u = buf => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
function pushPost(o) { try { return fetch(pushUrl(), {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(o), keepalive: true}).then(r => r.ok).catch(() => false); } catch (e) { return Promise.resolve(false); } }
async function pushKeyGet() { try { const r = await fetch(pushUrl(), {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{"op":"key"}'}); const j = r.ok ? await r.json() : null; return j && typeof j.key === 'string' && /^[A-Za-z0-9_-]{80,90}$/.test(j.key) ? j.key : ''; } catch (e) { return ''; } }   /* chiave pubblica VAPID: la crea e la tiene la funzione online */
function pushStore() { try { if (RP.sub) localStorage.setItem('sks_push', JSON.stringify({sub: RP.sub, key: RP.key})); else localStorage.removeItem('sks_push'); } catch (e) {} }
const PUSH_IOS_DATA = 'Attenzione: l’app della schermata Home non vede i dati salvati in Safari. Prima entra con l’account online (⚙ → ☁️ Account online), oppure esporta un backup qui (⚙ → ⬇ Esporta backup) e importalo nell’app appena aggiunta.';
const pushPermHelp = () => isIOS() ? 'Impostazioni dell’iPhone → Notifiche → Allenamento → Consenti notifiche.' : isStandalone() ? 'Impostazioni del telefono → App → Allenamento SKS → Notifiche → consenti.' : 'in Chrome tocca il lucchetto (o ⓘ) accanto all’indirizzo → Autorizzazioni → Notifiche → Consenti.';
function pushNoText() {
  if (window.claude) return 'In questa anteprima non si può attivare: apri l’app dal sito o dalla schermata Home del telefono.';
  if (isIOS() && !isStandalone()) return 'Su iPhone l’avviso a schermo spento funziona solo con l’app aggiunta alla schermata Home (iOS 16.4 o successivo): in Safari tocca Condividi → <b>Aggiungi alla schermata Home</b>, apri l’app da lì e attiva l’avviso in ⚙ Impostazioni. ' + PUSH_IOS_DATA;
  if (isIOS()) return 'Su iPhone l’avviso a schermo spento richiede iOS 16.4 o successivo: aggiorna da Impostazioni → Generali → Aggiornamento software. Intanto tieni l’app aperta durante il recupero.';
  return 'Questo browser non permette le notifiche, quindi a schermo spento il timer non può suonare. Prova con Chrome, oppure tieni l’app aperta durante il recupero.';
}
const pushInfo = html => modal(`<h2 style="padding-right:44px">🔔 Avviso a schermo spento</h2><p>${html}</p>`, true);
async function pushEnable(silent, gen) {   /* silent: riattivazione da sola all'avvio, senza chiedere nulla e senza messaggi; gen: quella del controllo d'avvio */
  if (!silent) gen = ++RP.gen;
  const stale = () => RP.gen !== gen;
  if (!pushCan()) { if (!silent) { pushBellNo(); pushInfo(pushNoText()); } return false; }
  let perm = Notification.permission;
  if (perm !== 'granted') { if (silent) return false; perm = await Notification.requestPermission(); }
  if (perm === 'default') { flash('Non hai risposto alla richiesta: tocca di nuovo 🔔 e scegli Consenti'); return false; }
  if (perm !== 'granted') { pushBellNo(); if (!$('#modal').hidden && $('#mbody [data-act=pushask]')) flash('Notifiche bloccate: qui sotto trovi come sbloccarle'); else pushInfo('Le notifiche per questa app sono bloccate, quindi l’avviso non può arrivare. Per sbloccarle: ' + pushPermHelp()); return false; }   /* dalle Impostazioni le istruzioni compaiono nella scheda, ridisegnata dal gestore */
  const key = await pushKeyGet(); if (stale()) return false;
  if (!key) { if (!silent) flash('Il servizio dell’avviso non risponde: controlla la connessione e riprova tra poco'); return false; }
  try {
    const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
    if (sub) { let k = ''; try { k = sub.options && sub.options.applicationServerKey ? bytesB64u(sub.options.applicationServerKey) : ''; } catch (e) {} if ((k && k !== key) || (!k && RP.key !== key)) { await sub.unsubscribe(); sub = null; } }   /* iscrizione con un'altra chiave: se ne fa una nuova */
    if (stale()) return false;
    if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64uBytes(key)});
    if (stale()) return false;   /* nel frattempo Attiva o Disattiva: decide quello */
    RP.sub = sub.toJSON(); RP.key = key; pushStore(); try { localStorage.removeItem('sks_bellno'); } catch (e) {} return true;
  } catch (e) { console.warn(e); if (!silent) flash(navigator.brave ? 'Brave blocca le notifiche push: Impostazioni → Privacy e sicurezza → «Usa i servizi Google per la messaggistica push», poi riprova' : isIOS() || /Chrome\//.test(navigator.userAgent) ? 'Non riesco ad attivare l’avviso: controlla la connessione e riprova tra poco' : 'Questo browser non riesce ad attivare le notifiche: prova con Chrome'); return false; }
}
async function pushDisable() { RP.gen++; pushCancel(); RP.sub = null; pushStore(); pushBellNo(); try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {} }
function pushSchedule(min) {   /* min: anticipo minimo in ms (3 s di norma; 0 quando lo schermo si spegne negli ultimi secondi) */
  clearTimeout(RP.t); pushCancel(); const left = TM.end - Date.now();
  if (!pushOk() || !TM.run || left < (min === undefined ? 3000 : min)) return;
  const id = RP.id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  /* left: i ms che mancano, cosi' un orologio del telefono avanti o indietro non sposta l'avviso */
  pushPost({op: 'schedule', id, at: Math.round(TM.end), left: Math.max(0, Math.round(left)), sub: RP.sub, title: '⏱ Recupero finito', body: 'Via con la prossima serie!' + (TM.lbl ? ' · ' + TM.lbl : '')})
    .then(ok => { if (!ok && RP.id === id) { RP.id = null; pushPost({op: 'cancel', id}); tmSave(); if (TM.run && !document.hidden) flash('📴 L’avviso a schermo spento non è partito (manca la rete?): per questo recupero tieni l’app aperta'); } });
  tmSave();
}
function pushLater() { clearTimeout(RP.t); RP.t = setTimeout(() => pushSchedule(), 800); }   /* +30/−30 toccati di fila: una sola nuova programmazione */
function pushCancel() { clearTimeout(RP.t); if (!RP.id) return; const id = RP.id; RP.id = null; pushPost({op: 'cancel', id}); tmSave(); }
/* all'avvio: l'iscrizione puo' essersi persa ("Ripristina app", il browser) o la chiave online essere cambiata: se il permesso c'e' si rifa' da sola */
if (pushCan() && RP.sub) { const g = RP.gen; navigator.serviceWorker.ready.then(r => r.pushManager.getSubscription()).then(async sub => {
  if (RP.gen !== g) return;
  const k = await pushKeyGet(); if (RP.gen !== g) return;
  if (sub && (!k || k === RP.key)) { RP.sub = sub.toJSON(); pushStore(); return; }
  if (await pushEnable(true, g)) { if (TM.run) pushSchedule(); return; }
  if (RP.gen !== g) return;
  RP.sub = null; pushStore(); try { localStorage.removeItem('sks_bellno'); } catch (e) {}
  const el = document.getElementById('timer'); if (el && !el.hidden) tmShow();
}).catch(() => {}); }
/* schermo acceso durante il recupero: il telefono non va in standby da solo mentre il timer conta */
const WL = {s: null};
const wlWant = () => { try { return localStorage.getItem('sks_wl') !== '0'; } catch (e) { return true; } };
async function wlOn() { if (WL.s || !wlWant() || document.hidden || !('wakeLock' in navigator)) return; try { const s = await navigator.wakeLock.request('screen'); if (!TM.run || WL.s) { s.release().catch(() => {}); return; } WL.s = s; s.addEventListener('release', () => { if (WL.s === s) WL.s = null; }); } catch (e) {} }
function wlOff() { const s = WL.s; WL.s = null; if (s) s.release().catch(() => {}); }
/* ---------- timer di recupero ---------- */
const TM = {end: 0, left: 0, total: 90, run: false, iv: null, ac: null, last: 90, k: null, rest: 0};   /* k: esercizio della serie che ha fatto partire il timer (v167) */
try { const t = JSON.parse(localStorage.getItem('sks_timer') || 'null'); if (t && t.end > Date.now()) { TM.end = t.end; TM.total = t.total; TM.run = true; TM.lbl = t.lbl || ''; RP.id = t.pid || null; } if (t && t.last) TM.last = t.last; } catch (e) {}
const tmSave = () => { try { localStorage.setItem('sks_timer', JSON.stringify({end: TM.run ? TM.end : 0, total: TM.total, last: TM.last, lbl: TM.lbl || '', pid: RP.id, k: TM.k, rest: TM.rest})); } catch (e) {} };
try { const t = JSON.parse(localStorage.getItem('sks_timer') || 'null'); if (t && t.k) { TM.k = t.k; TM.rest = +t.rest || 0; } } catch (e) {}
/* v167: il recupero cambiato dal timer (−30 / +30 o 1:00…3:00) resta salvato nella scheda per quell'esercizio e vale per tutte le serie e le sedute dopo */
const recCustom = x => !!x && CUST.some(r => Array.isArray(DB.rt[r]) && DB.rt[r].includes(x));
const recSec = (k, x) => { const id = k.split(':')[1], own = recCustom(x) ? secs(x.rec) : (DB.recEx && DB.recEx[id]) || (x ? secs(x.rec) : 0); return own > 0 ? own : 90; };
function tmKeep(sec) {
  if (!TM.k) return; const id = TM.k.split(':')[1], x = planFind(TM.k), s = Math.max(10, Math.round(sec / 5) * 5), txt = s + ' s'; TM.rest = s;
  if (recCustom(x)) { if (secs(x.rec) === s) return; x.rec = txt; } else { DB.recEx = DB.recEx || {}; if (DB.recEx[id] === s) return; DB.recEx[id] = s; }
  save(); document.querySelectorAll(`[data-rec="${id}"]`).forEach(el => { el.textContent = 'recupero ' + txt; }); document.querySelectorAll(`input[data-mf="rec"][data-id="${id}"]`).forEach(el => { el.value = txt; });
  const ex = byId[id]; flash('⏱ Recupero ' + tmFmt(s) + ' salvato' + (ex ? ' per ' + ex.n.split(' (')[0] : '') + ': vale per tutte le serie');
}
const tmFmt = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function tmAudio() { try { if (!TM.ac) TM.ac = new (window.AudioContext || window.webkitAudioContext)(); if (TM.ac.state === 'suspended') TM.ac.resume(); } catch (e) {} }
function tmBeep(n, f) { // n bip da 0.18 s, frequenza f
  tmAudio(); if (!TM.ac) return; const ac = TM.ac, t0 = ac.currentTime;
  for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = f || 880; g.gain.setValueAtTime(0.0001, t0 + i * .3); g.gain.exponentialRampToValueAtTime(.35, t0 + i * .3 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + i * .3 + .2); o.connect(g); g.connect(ac.destination); o.start(t0 + i * .3); o.stop(t0 + i * .3 + .22); }
  try { if (navigator.vibrate) navigator.vibrate(n === 1 ? 60 : [200, 100, 200, 100, 400]); } catch (e) {}
}
function tmEl() { let el = document.getElementById('timer'); if (el) return el;
  el = document.createElement('div'); el.id = 'timer'; el.innerHTML = `<div class="tbar"><i></i></div><div class="trow"><button data-act="tmadj" data-d="-30" aria-label="meno 30 secondi">−30</button><b class="tclock">0:00</b><button data-act="tmadj" data-d="30" aria-label="più 30 secondi">+30</button><button class="tplay" data-act="tmplay" aria-label="pausa / riprendi">⏸</button><button data-act="tmclose" aria-label="chiudi timer">✕</button></div><div class="tpre">${[60, 90, 120, 180].map(x => `<button data-act="tmset" data-s="${x}">${tmFmt(x)}</button>`).join('')}<button class="tbell" data-act="pushask" title="Avviso a fine recupero anche a schermo spento" hidden>🔔<i> Avviso</i></button><span>recupero</span></div>`;
  document.body.appendChild(el); return el; }
function tmStart(sec, label) { tmAudio(); TM.total = Math.max(5, Math.round(sec)); TM.last = TM.total; TM.end = Date.now() + TM.total * 1000; TM.run = true; TM.done = false; TM.pre = false; TM.lbl = label || ''; tmShow(); tmSave(); pushSchedule(); wlOn(); if (label) flash('⏱ Recupero ' + tmFmt(TM.total) + (label ? ' · ' + label : '')); }
function tmShow() { const el = tmEl(); el.hidden = false; const bell = el.querySelector('.tbell'); if (bell) bell.hidden = !pushBell(); document.body.classList.add('has-timer'); if (!TM.iv) TM.iv = setInterval(tmTick, 250); tmTick(); }
function tmHide() { const el = document.getElementById('timer'); if (el) el.hidden = true; document.body.classList.remove('has-timer'); TM.run = false; pushCancel(); wlOff(); if (TM.iv) { clearInterval(TM.iv); TM.iv = null; } tmSave(); }
function tmTick() {
  const el = document.getElementById('timer'); if (!el) return;
  const left = TM.run ? (TM.end - Date.now()) / 1000 : TM.left;
  el.querySelector('.tclock').textContent = tmFmt(left); el.querySelector('.tbar i').style.width = Math.max(0, Math.min(100, left / TM.total * 100)) + '%';
  el.querySelector('.tplay').textContent = TM.run ? '⏸' : '▶'; el.classList.toggle('warn', left <= 10 && left > 0); el.classList.toggle('over', left <= 0);
  if (TM.run && left <= 10.2 && left > 9.8 && !TM.pre) { TM.pre = true; tmBeep(1, 660); }
  if (TM.run && left <= 2 && left > 0 && RP.id && !document.hidden && TM.ac && TM.ac.state === 'running') pushCancel();   /* app aperta a fine recupero: suona qui, niente notifica doppia */
  if (TM.run && left <= 0 && !TM.done) { TM.done = true; TM.run = false; TM.left = 0; RP.id = null; wlOff(); tmBeep(3, 1046); flash('⏱ Recupero finito: via con la prossima serie!'); tmSave(); setTimeout(() => { if (!TM.run && document.getElementById('timer') && !document.getElementById('timer').hidden && TM.left <= 0) tmHide(); }, 15000); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && TM.run) { tmTick(); wlOn(); } else if (document.hidden && TM.run && !RP.id && TM.end > Date.now() && pushOk()) pushSchedule(0); });
if (TM.run) { setTimeout(() => { tmShow(); wlOn(); }, 50); document.addEventListener('pointerdown', () => tmAudio(), {once: true}); }   /* timer ripreso all'avvio: l'audio si sblocca al primo tocco */
const attlHtml = () => `<div class="attl">${ATT_ALL().map(a => `<button class="${DB.noatt[a] ? '' : 'on'}" data-act="atttog" data-a="${esc(a)}">${DB.noatt[a] ? '✕' : '✓'} ${esc(a)} <small>(${attCount(a)}${a === 'Panca' ? ' esercizi la usano' : ''})</small></button>`).join('')}</div>`;
const APP_URL = 'https://stimalti.github.io/allenamento-sks/';   /* indirizzo pubblico dell'app (GitHub Pages) */
async function appShare() {   /* menu di condivisione del telefono; se non c'e', copia il link */
  const data = {title: 'Allenamento SKS', text: 'L’app che uso per allenarmi: schede, pesi, timer di recupero e animazioni degli esercizi.', url: APP_URL};
  if (navigator.share) { try { await navigator.share(data); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(APP_URL); flash('🔗 Link copiato: incollalo dove vuoi'); } catch (e) { flash('Indirizzo dell’app: ' + APP_URL); }
}
function settings() {
  setTimeout(applyLogo, 0);
  modal(`${OWNER.replace('class="owner"', 'class="owner top"')}<h2 style="padding-right:44px">Condividi l’app</h2>
   <div class="card"><p>Manda l’app a un amico: si apre dal browser del telefono e si può aggiungere alla schermata Home. I tuoi dati non vengono condivisi.</p>
   <p><button class="primary" style="width:auto;padding:10px 18px" data-act="share">📤 Condividi</button></p>
   <p class="vnote" style="word-break:break-all">Indirizzo: <b>${APP_URL}</b></p></div>
   ${isAdmin() ? `<div class="card"><h2>👥 Chi usa l’app</h2><p>Sei l’amministratore: vedi gli account registrati, quando hanno usato l’app l’ultima volta, e puoi toglierla a chi non vuoi che la usi (e ridargliela).</p><p><button class="primary" style="width:auto;padding:10px 18px" data-act="admopen">👥 Gestisci gli accessi</button></p></div>` : ''}
   <h2>Dati e backup</h2>
   <div class="card"><p>I pesi si salvano a ogni modifica sul dispositivo e, se sei collegato, anche nel tuo spazio privato online. Esporta ogni tanto un backup.</p>
   <p><button class="ghost" data-act="export">⬇ Esporta backup</button> <button class="ghost" data-act="exportfull">⬇ Backup completo con video</button> <button class="ghost" data-act="import">⬆ Importa backup</button></p>
   <p class="vnote">Il backup normale contiene pesi, storico, schede, foto profilo e link ai video. Quello completo include anche i video caricati dal telefono (file grande: va bene fino a circa 250 MB di video). L’importazione riconosce entrambi.</p>
   <input type="file" id="imp" accept="application/json" hidden></div>
   <div class="card"><h2>Foto profilo</h2><p>Scegli una foto da mostrare in alto a sinistra nell'app (viene ritagliata al centro in un quadrato). Si salva con i tuoi dati e nel backup. L'icona dell'app sulla schermata Home non cambia.</p>
   <div id="logoprev" class="logoprev"></div><p id="logost" class="vnote"></p>
   <p><button class="ghost" data-act="logopick">🖼 Scegli la foto profilo</button> <button class="ghost" data-act="logoreset">↺ Foto originale</button></p><input type="file" id="logofile" accept="image/*" hidden></div>
   <div class="card"><h2>⏱ Timer a schermo spento</h2>${pushOk() ? `<p>Attivo su questo telefono: a fine recupero arriva una <b>notifica</b> anche con lo schermo spento o con un’altra app aperta, con il suono e la vibrazione delle notifiche del telefono (in silenzioso o con Non disturbare resta muta). Serve internet quando parte il recupero. Con l’app aperta suona il timer, come sempre.</p><p><button class="ghost" data-act="pushtest">🔔 Prova (6 secondi)</button> <button class="ghost" data-act="pushoff">Disattiva</button></p>` : pushCan() && Notification.permission === 'denied' ? `<p>Le notifiche per questa app sono bloccate, quindi con lo schermo spento il timer non può avvisarti. Per sbloccarle: ${pushPermHelp()} Poi torna qui e tocca il pulsante.</p><p><button class="primary" style="width:auto;padding:10px 18px" data-act="pushask">🔔 Attiva l’avviso</button></p>` : pushCan() ? `<p>Con lo schermo spento o con un’altra app aperta il telefono ferma l’app e il timer non può suonare. Attiva l’avviso: a fine recupero arriva una notifica, con il suono delle notifiche del telefono. La prima volta il telefono chiede il permesso.</p><p><button class="primary" style="width:auto;padding:10px 18px" data-act="pushask">🔔 Attiva l’avviso</button></p>` : `<p class="vnote">${pushNoText()}</p>`}
   ${'wakeLock' in navigator ? `<p class="vnote" style="margin-top:10px"><label style="display:flex;gap:9px;align-items:center"><input type="checkbox" data-act="wltog" ${wlWant() ? 'checked' : ''} style="width:18px;height:18px;flex:none"> Tieni lo schermo acceso durante il recupero, così il telefono non va in standby da solo</label></p>` : `<p class="vnote" style="margin-top:10px">Questo browser non può tenere lo schermo acceso durante il recupero: se serve, allunga lo spegnimento automatico dello schermo nelle impostazioni del telefono.</p>`}</div>
   <div class="card"><h2>Stato</h2><p class="vnote">Versione app ${APPV} · esercizi: ${EX.length} · video di riferimento disponibili: ${Object.values(typeof VIDEOS !== 'undefined' ? VIDEOS : {}).reduce((t, l) => t + l.length, 0)} link su ${Object.keys(typeof VIDEOS !== 'undefined' ? VIDEOS : {}).length} esercizi · ${DB.hideRef ? '<b style="color:#d33">tutti nascosti</b>' : 'nascosti: ' + Object.keys(DB.hiddenRef).length} · tuoi video: ${Object.values(DB.myv).reduce((t, l) => t + (Array.isArray(l) ? l.filter(x => !/^drv:/.test(x.k)).length : 0), 0)}</p><p><button class="ghost" data-act="sksreset">🔄 Ripristina app (svuota cache, i dati restano)</button></p>
</div>
   <div class="card"><h2>Video</h2><p>Elimina i video che hai aggiunto tu (file sul telefono e link) oppure togli i link ai video di riferimento (anche uno alla volta dentro ogni esercizio). Non tocca pesi e storico.</p>
   <p><button class="ghost danger" data-act="vwipe">🗑 Cancella tutti i miei video</button> <button class="ghost" data-act="vref">${DB.hideRef ? '👁 Mostra i video di riferimento' : '🙈 Togli tutti i video di riferimento'}</button>${DB.hideRef || Object.keys(DB.hiddenRef).length ? ' <button class="ghost" data-act="vrefall">↺ Ripristina i video tolti</button>' : ''}</p></div>
   <div class="card"><h2>Storico in PDF</h2><p>Crea un foglio con tutti gli esercizi, i chili e le ripetizioni fatte, <b>per giorno</b> (ogni data con gli esercizi di quel giorno) o <b>per esercizio</b> (ogni esercizio con sotto le date), da stampare, salvare in PDF o condividere.</p><p><button class="ghost" data-act="report">📄 Apri storico</button></p></div>
   ${sbOn() ? `<div class="card"><h2>☁️ Account online</h2><p class="vnote">${SB.user ? 'Collegato come <b>' + esc(SB.user.email) + '</b>' + (SB.choice ? ': <b>scelta dei dati in sospeso</b>, niente si salva online finché non scegli.' : ': i dati si salvano online.') : (accUser() ? 'In attesa di internet: i dati si salvano su questo telefono e vanno online appena torna la rete.' : 'Non collegato: i dati restano solo su questo telefono.')}</p><p><button class="ghost" data-act="sbopen">${SB.user ? 'Gestisci account' : 'Accedi o crea un account'}</button></p></div>` : ''}
   <div class="card"><h2>Il mio profilo</h2><p class="vnote">${profOk() ? esc(profTxt()) + '.' : 'Non ancora compilato.'}</p><p><button class="ghost" data-act="profopen">👤 ${profOk() ? 'Modifica' : 'Compila'} il profilo</button></p></div>
   <div class="card"><h2>Attrezzi disponibili</h2><p>Spegni gli attrezzi che non hai: i loro esercizi spariscono dalla libreria, dalle proposte e dai programmi pronti (quelli già nelle schede restano, segnalati). Powerrack Atletica SKS: safety, manubri, panca regolabile, jammer arms, doppia puleggia con corda/barra/maniglie/cavigliera, sbarra, parallele, Smith machine. Reformer (lettino Pilates): i suoi esercizi sono sempre in libreria, ma nelle proposte e nei programmi pronti entrano solo se scegli “Reformer” tra gli attrezzi.</p>${attlHtml()}</div>
   <div class="card"><h2>Crediti</h2><p style="font-size:15px"><b>Allenamento SKS</b> — Proprietà riservata di Ferdinando Lonardo.</p><p style="font-size:14px">Modello 3D “Male base muscular anatomy” di Harshit Prajapati, licenza CC BY 4.0 (<a href="https://sketchfab.com/3d-models/male-base-muscular-anatomy-0954aa04666d45aab9633009318f7b66" target="_blank" rel="noopener">Sketchfab</a>). Le icone degli esercizi sono disegnate con lo stesso modello 3D.</p></div>
   <div class="card"><button class="ghost danger" data-act="wipe">Cancella pesi e storico</button></div>`);
}

/* ---------- eventi ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, k = b.dataset.k, i = +b.dataset.i;
  if (a === 'tab') { if (Date.now() < NAVLOCK) return; go(b.dataset.id); }
  else if (a === 'sub') { giuliaSub = b.dataset.id; render(); }
  else if (a === 'open') openEx(b.dataset.id);
  else if (a === 'objset') { const x = rtList(b.dataset.pid).find(v => v.e === b.dataset.id), ex = byId[b.dataset.id], p = presOf(ex, b.dataset.f);
    if (x && p) { x.obj = b.dataset.f; x.s = p.s; x.r = p.r; x.rec = p.rec; const c = curFor(pk(planOf(b.dataset.pid).profilo, x.e), p.s); while (c.sets.length > p.s && !c.sets[c.sets.length - 1].kg && !c.sets[c.sets.length - 1].reps) c.sets.pop(); save(); render(true); flash('Impostato per ' + FIN[x.obj].toLowerCase()); } }
  else if (a === 'mtog') pickRt(b.dataset.id);
  else if (a === 'rtpick') { toggleRt(b.dataset.r, b.dataset.id); $('#rtrows').innerHTML = pickRt.rows(); MSTACK.forEach(m => { m.html = m.html.replace(/(<button class="ghost" data-act="mtog" data-id="[^"]+">)[^<]*(<\/button>)/, '$1' + (inAny(b.dataset.id) ? '✓ Nelle tue schede · modifica' : '＋ Aggiungi a una scheda') + '$2'); }); flash(inRt(b.dataset.r, b.dataset.id) ? '✓ Aggiunto' : 'Tolto'); }
  else if (a === 'mrm') { const id = b.dataset.id, pid = b.dataset.pid; ask('Togliere “' + byId[id].n + '” da questa scheda? I pesi già salvati restano nello storico.', 'Togli', () => { DB.rt[pid] = rtList(pid).filter(x => x.e !== id); save(); render(true); }); }
  else if (a === 'mup' || a === 'mdn') { const L = rtList(b.dataset.pid), j = L.findIndex(x => x.e === b.dataset.id), d = a === 'mup' ? -1 : 1; if (j >= 0 && L[j + d]) { [L[j], L[j + d]] = [L[j + d], L[j]]; save(); render(true); } }
  else if (a === 'chip') { const st = b.dataset.s === 'pk' ? pick : lib; st[b.dataset.t] = b.dataset.v; if (b.dataset.t === 'mode') { st.sm = ''; st.q = ''; } render(true); }
  else if (a === 'pstr') { prepEdit = true; pick.open = true; pick.mode = 'str'; pick.sm = strToday().length ? 'oggi' : ''; render(true); setTimeout(() => { const x = document.querySelector('.picker'); if (x) x.scrollIntoView({behavior: 'smooth', block: 'start'}); }, 60); }
  else if (a === 'ptoggle') { prepEdit = true; pick.open = !pick.open; render(true); }
  else if (a === 'popen') { prepEdit = true; pick.open = true; render(true); window.scrollTo(0, 0); }
  else if (a === 'ptog') { prepEdit = true; pick.open = true; toggleRt(b.dataset.r, b.dataset.id); flash(inRt(b.dataset.r, b.dataset.id) ? '✓ Aggiunto alla scheda' : 'Tolto dalla scheda'); render(true); }
  else if (a === 'ren') renameRt(b.dataset.id);
  else if (a === 'rensave') { const id = b.dataset.id, nn = $('#rn-n').value.trim(), nm = $('#rn-m').value.trim(); if (!nn && !nm) delete DB.names[id]; else DB.names[id] = {n: nn || dayName(id), m: nm}; save(); closeModal(); render(true); }
  else if (a === 'renreset') { const id = b.dataset.id; delete DB.names[id]; save(); closeModal(); render(true); }
  else if (a === 'done') { const s = curFor(k, i + 1).sets[i]; s.done = !s.done; if (s.done) { s.dd = today(); delete s.af; } else { delete s.dd; if (s.af) { const row = b.closest('.set'); ['kg', 'reps'].forEach(f => { if (s.af[f] !== undefined && s[f] === s.af[f]) { s[f] = ''; const inp = row && row.querySelector(`input[data-f="${f}"]`); if (inp) inp.value = ''; } }); delete s.af; } if (setFilled(s)) s.cd = today(); } let pr = '';   /* ✓ tolta: si svuota quello che la ✓ aveva riempito da sola */
    if (s.done) { const row = b.closest('.set'); ['kg', 'reps'].forEach(f => { if (s[f] === '' || s[f] === undefined) { const inp = row && row.querySelector(`input[data-f="${f}"]`); if (inp && inp.placeholder && num(inp.placeholder) > 0) { s[f] = String(num(inp.placeholder)); inp.value = s[f]; (s.af = s.af || {})[f] = s[f]; } } });   /* serie fatta senza scrivere nulla = come suggerito (ultima volta / peso di partenza) */
      pr = prCheck(k, s); if (pr) setTimeout(() => flash(pr), 900); }
    save(); b.classList.toggle('on', s.done); { const rw = b.closest('.set'); if (rw) rw.classList.toggle('old', !!s.old && !s.done); hintSync(k, b); } refreshProgress();
    if (s.done) { const x = planFind(k), ex = byId[k.split(':')[1]], sec = recSec(k, x); TM.k = k; TM.rest = sec; tmStart(sec, ex ? ex.n.split(' (')[0] : ''); }
    if (TR.on && s.done && DB.cur[k].sets.every(z => z.done)) setTimeout(() => flash('✓ Esercizio completato: quando sei pronto tocca Prossimo'), pr ? 3600 : 1200); }
  else if (a === 'tmadj') { const d = +b.dataset.d; if (TM.k) tmKeep((TM.rest || TM.total) + d); if (TM.run) TM.end += d * 1000; else TM.left = Math.max(0, TM.left + d); TM.total = Math.max(TM.total, TM.run ? (TM.end - Date.now()) / 1000 : TM.left); if (TM.run && TM.end - Date.now() > 10500) TM.pre = false; if (TM.run && TM.end <= Date.now()) pushCancel(); tmTick(); tmSave(); if (TM.run) pushLater(); }
  else if (a === 'tmplay') { tmAudio(); if (TM.run) { TM.left = Math.max(0, (TM.end - Date.now()) / 1000); TM.run = false; pushCancel(); wlOff(); } else { if (TM.left <= 0) TM.left = TM.last || 90; TM.end = Date.now() + TM.left * 1000; TM.run = true; TM.done = false; TM.pre = TM.left <= 10; pushSchedule(); wlOn(); } tmTick(); tmSave(); }
  else if (a === 'tmset') { TM.pre = false; if (TM.k) tmKeep(+b.dataset.s); tmStart(+b.dataset.s); }
  else if (a === 'tmclose') tmHide();
  else if (a === 'pushask') pushEnable().then(ok => { const el = document.getElementById('timer'); if (el && !el.hidden) tmShow(); if (ok) { flash('🔔 Avviso attivo: a fine recupero arriva una notifica anche a schermo spento o con un’altra app'); if (TM.run) pushSchedule(); } if (!$('#modal').hidden && $('#mbody [data-act=pushask]')) { const y = $('.sheet').scrollTop; settings(); $('.sheet').scrollTop = y; } });
  else if (a === 'pushtest') { if (!pushOk()) { flash('Prima attiva l’avviso'); return; } pushPost({op: 'test', delay: 6, sub: RP.sub, title: '⏱ Prova dell’avviso', body: 'Così suona a fine recupero, anche a schermo spento'}).then(ok => flash(ok ? 'Spegni lo schermo o apri un’altra app: tra 6 secondi arriva la prova' : 'Il servizio online non risponde: riprova tra poco')); }
  else if (a === 'pushoff') pushDisable().then(() => { flash('Avviso a schermo spento disattivato su questo telefono'); const el = document.getElementById('timer'); if (el && !el.hidden) tmShow(); const y = $('.sheet').scrollTop; settings(); $('.sheet').scrollTop = y; });
  else if (a === 'wltog') { try { localStorage.setItem('sks_wl', wlWant() ? '0' : '1'); } catch (e) {} if (wlWant() && TM.run) wlOn(); else wlOff(); const y = $('.sheet').scrollTop; settings(); $('.sheet').scrollTop = y; }
  else if (a === 'tmopen') { tmAudio(); TM.pre = false; TM.k = null; if (TR.on) { const p = planOf(TR.pid), x = p && p.ex[TR.i]; if (x) { TM.k = pk(p.profilo || 'io', x.e); TM.rest = recSec(TM.k, planFind(TM.k)); } } tmStart(TM.k ? TM.rest : (TM.last || 90)); }
  else if (a === 'stp') { const s = curFor(k, i + 1).sets[i], f = b.dataset.f, inp = b.parentElement.querySelector('input'), dir = +b.dataset.d < 0 ? -1 : 1, base = s[f] !== '' && s[f] !== undefined ? num(s[f]) : num(inp.placeholder); let v;
    if (f === 'kg') { const st = kgStep(); v = dir > 0 ? (Math.floor(base / st + 1e-6) + 1) * st : Math.max(0, (Math.ceil(base / st - 1e-6) - 1) * st); v = Math.round(v * 100) / 100; }   /* si sale e si scende di un disco: 4,5 · 9 · 13,5 · 18… */
    else v = Math.max(0, Math.round(base + dir));
    s[f] = String(v); delete s.old; s.cd = today(); b.closest('.set')?.classList.remove('old'); hintSync(k, b); inp.value = s[f]; save(); }
  else if (a === 'same') { const h = lastHist(k); if (h) { const c = curFor(k, h.sets.length); h.sets.forEach((hs, j) => { if (c.sets[j].done) return; c.sets[j].kg = hs.kg || ''; c.sets[j].reps = hs.reps || ''; delete c.sets[j].old; c.sets[j].cd = today(); }); save(); { const host = b.closest('#mbody'), holder = host && host.querySelector('[data-sets]'); if (holder) { const tmp = document.createElement('div'); tmp.innerHTML = setsHtml(k, c.sets.length, (planFind(k) || {}).r || ''); holder.replaceWith(tmp.querySelector('[data-sets]')); } } render(true); flash('↻ Copiati pesi e ripetizioni del ' + fmtD(h.d)); } }
  else if (a === 'addset' || a === 'delset') {
    const c = curFor(k, +b.dataset.n || 0), n = Math.max(1, c.sets.length + (a === 'addset' ? 1 : -1));   /* curFor: la voce di un esercizio fuori scheda puo' essere stata tolta da save() mentre la finestra e' aperta */
    if (a === 'delset') { const free = z => !z.done && !z.note && (z.old || (!z.kg && !z.reps) || !b.closest('.ex.prep')); while (c.sets.length > n && free(c.sets[c.sets.length - 1])) c.sets.pop(); if (c.sets.length > n) { const j = c.sets.map(free).lastIndexOf(true); if (j >= 0) c.sets.splice(j, 1); else { flash(b.closest('.ex.prep') ? 'Le serie hanno una ✓, una nota o valori scritti oggi: svuotane una prima di toglierla' : 'Le serie hanno già la ✓ o una nota: toglile prima di eliminare una serie'); return; } } } else curFor(k, n);
    { const eid = k.split(':')[1], pid0 = TR.on ? TR.pid : (CUST.includes(tabPlan(tab)) ? tabPlan(tab) : null); let px = pid0 ? rtList(pid0).find(v => v.e === eid) : null; if (!px) px = CUST.map(r => rtList(r).find(v => v.e === eid)).find(Boolean) || null; if (px) px.s = n; }   /* il numero di serie previsto dalla scheda segue i tasti +/− */
    save(); const host = b.closest('.ex, #mbody'); const holder = host.querySelector('[data-sets]');
    if (!holder) { render(true); return; }   // scheda in preparazione: basta ridisegnare il numero di serie
    const tgt = b.closest('.ex') ? (planFind(k)?.r || '') : '';
    const tmp = document.createElement('div'); tmp.innerHTML = setsHtml(k, n, tgt);
    holder.replaceWith(tmp.querySelector('[data-sets]')); const sb = b.closest('.sbar'); if (sb) sb.querySelectorAll('button').forEach(x => x.dataset.n = n);
    const pre = host.querySelector('.presc b'); if (pre) { const sp = pre.querySelector('.n'); if (sp) sp.textContent = n; else pre.textContent = n + ' × ' + (planFind(k)?.r || ''); } refreshProgress();
  }
  else if (a === 'vdel') { const id = b.dataset.id, key = b.dataset.k, root = b.closest('.tb, #mbody') || document; const x = (DB.myv[id] || []).find(v => v.k === key);
    DB.myv[id] = (DB.myv[id] || []).filter(v => v.k !== key); save(); (x && x.t === 'f' ? VDB.del(key).catch(() => {}) : Promise.resolve()).then(() => { flash('Video rimosso'); loadMine(root); }); }
  else if (a === 'vurl') { const id = b.dataset.id, inp = b.parentElement.querySelector('.vurlin'); let u = inp.value.trim(); if (!u) { flash('Incolla prima un link'); return; }
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u; let p; try { p = new URL(u); } catch (e) { p = null; }
    if (!p || !/^https?:$/.test(p.protocol) || !p.hostname.includes('.')) { flash('⚠ Link non valido'); return; }
    (DB.myv[id] = DB.myv[id] || []).push({t: 'u', k: 'u' + Date.now(), u: p.href, n: p.hostname.replace(/^www\./, '')}); save(); inp.value = ''; flash('✓ Link aggiunto'); loadMine(b.closest('.tb, #mbody') || document); }
  else if (a === 'hist') histView(k);
  else if (a === 'train') trainStart(b.dataset.pid);
  else if (a === 'evalday') modal(evalHtml(b.dataset.pid));
  else if (a === 'wk') modal(weekDetHtml(b.dataset.w));
  else if (a === 'weekprop') { modal(weekPropHtml()); const no = $('#mbody [data-act=no]'); if (no) no.onclick = closeModal; }
  else if (a === 'freqprev') fqOpen(b.dataset.m);
  else if (a === 'freqday') { if (b.dataset.m && Date.now() < FQLOCK) return; const pid = b.dataset.pid; if (!Array.isArray(DB.freqFix)) DB.freqFix = []; const f = DB.freqFix, i = f.indexOf(pid); if (i < 0) f.push(pid); else f.splice(i, 1); DB.freqFix = DB.freqFix.filter(p => fqActive().includes(p)); save(); const open = b.dataset.m && !$('#modal').hidden; render(true); if (open) fqOpen(b.dataset.m, true); const nb = document.querySelector((open ? '#mbody' : '#main') + ' [data-act=freqday][data-pid="' + pid + '"]'); if (nb) nb.focus(); }
  else if (a === 'freqapply') { const w = fqPlan(b.dataset.m); if (w.err) { closeModal(); flash(w.err); return; } if (w.noop) { closeModal(); flash('Niente da spostare'); return; } NAVLOCK = Date.now() + 600; fqApply(w); closeModal(); prepEdit = false; go('home'); flash(w.mode === 'ab' ? '✓ Addome a fine allenamento' : '✓ Rimodulata in ' + (w.mode === 'multi' ? 'multifrequenza' : 'monofrequenza')); }
  else if (a === 'eqday' || a === 'eqn') { if (!abOwner()) return; const q = eqCfg(); DB.eqDay = a === 'eqday' ? {on: q.on ? 0 : 1, n: q.n} : {on: 1, n: Math.max(EQ_MIN, Math.min(EQ_MAX, q.n + (+b.dataset.d || 0)))}; save(); render(true); flash(DB.eqDay.on ? '⚖️ ' + DB.eqDay.n + ' esercizi ogni giorno' : 'Numero di esercizi libero'); }
  else if (a === 'abday') { if (!abOwner()) return; DB.abDay = abRule() ? 0 : 1; save(); render(true); flash(DB.abDay ? '🎯 Regola dell’addome attiva' : 'Regola dell’addome spenta'); }
  else if (a === 'frequndo') { NAVLOCK = Date.now() + 600; ask('Ripristinare la scheda com’era prima dell’ultimo cambio di frequenza?', 'Ripristina', () => { NAVLOCK = Date.now() + 600; fqUndo(); prepEdit = false; go('home'); flash('✓ Scheda ripristinata'); }); }
  else if (a === 'weekapply') { const w = proposeWeek(); if (!w || !w.moves.length) { closeModal(); return; } ask('Spostare ' + pl(w.moves.length, 'esercizio', 'esercizi') + ' tra i giorni come proposto?', 'Sposta', () => { const n = applyWeek(w); prepEdit = false; go('home'); flash('✓ ' + pl(n, 'esercizio spostato', 'esercizi spostati') + ': settimana riorganizzata'); }); }
  else if (a === 'propapply') { const pid = b.dataset.pid, chosen = [...document.querySelectorAll('#mbody [data-prop]')].filter(c => c.checked).map(c => PROP.list[+c.dataset.prop]); if (!chosen.length) { flash('Nessuna modifica selezionata'); return; }
    ask('Applicare ' + chosen.length + (chosen.length === 1 ? ' modifica' : ' modifiche') + ' a ' + planOf(pid).nome + '? Pesi, note e storico restano salvati.', 'Applica', () => { const done = proposeApply(pid, chosen); prepEdit = false; go(pid === 'gA' ? 'giulia' : pid); flash('✓ ' + done.length + ' modifiche applicate'); setTimeout(() => modal(evalHtml(pid)), 80); }); }
  else if (a === 'godayedit') { closeModal(); go(b.dataset.id); prepEdit = true; render(); }
  else if (a === 'pedit') { prepEdit = !prepEdit; pick.open = false; render(true); }
  else if (a === 'trexit') trainExit();
  else if (a === 'trprev' || a === 'trnext') { TR.i += a === 'trnext' ? 1 : -1; trSave(); render(); window.scrollTo(0, 0); }
  else if (a === 'trgo') { TR.i = +b.dataset.i; trSave(); render(); window.scrollTo(0, 0); }
  else if (a === 'trhow') { TR.how = !TR.how; trSave(); render(true); if (TR.how) { const el = $('#main .howbox'); if (el) setTimeout(() => el.scrollIntoView({behavior: 'smooth', block: 'start'}), 30); } }
  else if (a === 'atttog') { const t = b.dataset.a; if (DB.noatt[t]) delete DB.noatt[t]; else DB.noatt[t] = 1; save(); const box = b.closest('.attl'); if (box) box.outerHTML = attlHtml(); flash(DB.noatt[t] ? t + ': non disponibile' : t + ': disponibile'); }
  else if (a === 'finish') finish(b.dataset.p, b.dataset.prof);
  else if (a === 'findate') { $('#findate').value = b.dataset.d; b.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); }
  else if (a === 'finsave') finishDo(b.dataset.p, b.dataset.prof, $('#findate').value, !!($('#finold') || {}).checked);
  else if (a === 'share') appShare();
  else if (a === 'export') exportData(false);
  else if (a === 'exportfull') exportData(true);
  else if (a === 'vwipe') { const mine = l => (Array.isArray(l) ? l : []).filter(x => !/^drv:/.test(x.k)), n = Object.values(DB.myv).reduce((t, l) => t + mine(l).length, 0);   /* i video 3D della libreria (drv:) non sono "tuoi" e restano */
    ask(n ? 'Cancellare tutti i tuoi ' + n + ' video (file e link)? I video 3D della libreria restano. Non si può annullare.' : 'Cancellare tutti i video salvati su questo dispositivo? Non si può annullare.', 'Cancella tutto', async () => { try { await VDB.clear(); } catch (e) {} Object.keys(DB.myv).forEach(id => { DB.myv[id] = (Array.isArray(DB.myv[id]) ? DB.myv[id] : []).filter(x => /^drv:/.test(x.k)); if (!DB.myv[id].length) delete DB.myv[id]; }); save(); flash('✓ Tutti i tuoi video sono stati cancellati'); render(true); }, true); }
  else if (a === 'vrefdel') { const box = b.closest('.vbox'), id = box.dataset.vid, root = box.parentElement; DB.hiddenRef[b.dataset.u] = 1; save(); box.outerHTML = videoBlock(byId[id]); loadMine(root); flash('Video tolto'); }
  else if (a === 'vrefall') { DB.hideRef = false; DB.hiddenRef = {}; save(); flash('Video di riferimento ripristinati'); const y = $('.sheet').scrollTop; settings(); $('.sheet').scrollTop = y; }
  else if (a === 'vref') { DB.hideRef = !DB.hideRef; save(); flash(DB.hideRef ? 'Video di riferimento nascosti' : 'Video di riferimento visibili'); const y = $('.sheet').scrollTop; settings(); $('.sheet').scrollTop = y; }
  else if (a === 'logopick') { const f = $('#logofile'); f.onchange = () => setLogo(f.files[0]); f.click(); }
  else if (a === 'logoreset') { delete DB.logo; try { localStorage.removeItem(LOGO_KEY); } catch (e) {} save(); applyLogo(); logoMsg('Foto originale ripristinata'); }
  else if (a === 'report') reportView();
  else if (a === 'rpmode') { RPM = b.dataset.m === 'ex' ? 'ex' : 'day'; try { localStorage.setItem('sks_rpmode', RPM); } catch (e) {} reportView(); }
  else if (a === 'week') weekView();
  else if (a === 'wiz') wizOpen(b.dataset.pid);
  else if (/^sb(login|signup|reset|newpass|keep|sync|logout)$/.test(a)) sbAct(a, b);
  else if (a === 'sbopen') modal(sbHtml(false), !$('#modal').hidden);
  else if (a === 'sbchoice') { if (SB.choice) sbFresh().then(() => { if (SB.choice) modal(sbChoiceHtml(SB.choice)); }); }
  else if (a === 'gretry') gateRetry();
  else if (a === 'gout') gateOut();
  else if (a === 'admopen') admOpen();
  else if (a === 'admset') { const u = b.dataset.u, blk = b.dataset.b === '1'; if (blk) ask(`Bloccare ${b.dataset.e || 'questo account'}? Non potrà più usare l’app né vedere i suoi dati online finché non lo sblocchi.`, 'Blocca', () => admSet(u, true), true); else admSet(u, false); }
  else if (a === 'profopen') modal(profHtml(!profOk()), !$('#modal').hidden);
  else if (a === 'pfchip') { profRead(); const t = b.dataset.t, v = b.dataset.v; if (t === 'step') DB.prof.step = parseFloat(v) || 4.5; else if (t === 'sex' || t === 'lvl' || t === 'fin' || t === 'tipo' || t === 'abp') DB.prof[t] = v; else { const arr = DB.prof[t]; if (!v) arr.length = 0; else { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); } } $('#mbody').innerHTML = profHtml(!profOk()); }
  else if (a === 'pfsave') { const kgRaw = num(($('#pfkg') || {}).value), hRaw = (($('#pfh') || {}).value || '').trim(); if (!(kgRaw >= 30 && kgRaw <= 250)) { flash(kgRaw ? 'Scrivi un peso tra 30 e 250 kg' : 'Scrivi il tuo peso corporeo'); if ($('#pfkg')) $('#pfkg').focus(); return; } if (hRaw && !(num(hRaw) >= 120 && num(hRaw) <= 230)) { flash('Scrivi un’altezza tra 120 e 230 cm'); if ($('#pfh')) $('#pfh').focus(); return; } profRead(); if (!DB.prof.sex) { flash('Scegli il genere'); return; } DB.prof.done = true; DB.prof.later = 0; save(); closeModal(); render(); if (!$('#modal').hidden && $('#mbody [data-act=profopen]')) { const y = $('.sheet').scrollTop; settings(); $('.sheet').scrollTop = y; } flash('✓ Profilo salvato: proposte e pesi di partenza tengono conto di te'); }
  else if (a === 'pflater') { DB.prof.later = 1; save(); closeModal(); render(); }
  else if (a === 'usekg') { const c = curFor(b.dataset.k, 0); c.sets.forEach(st => { if (!num(st.kg)) { st.kg = b.dataset.kg; delete st.old; st.cd = today(); } }); DB.cur[b.dataset.k] = c; save(); render(true); flash('✓ ' + b.dataset.kg + ' kg inseriti nelle serie'); }
  else if (a === 'presets') { PS.att = profAtt().length ? profAtt().slice() : null; PS.step = 1; PS.mus = profMus().slice(); PS.abp = abPref(); modal(presetsHtml(b.dataset.pid)); }
  else if (a === 'psatt') { const all = ATT_AV(), cur = psAtt().slice(), t = b.dataset.a, i = cur.indexOf(t); if (i >= 0) { if (cur.length > 1) cur.splice(i, 1); } else cur.push(t); PS.att = cur.filter(x => all.includes(x)); $('#mbody').innerHTML = presetAttHtml(b.dataset.pid); }
  else if (a === 'psabp') { PS.abp = b.dataset.v; $('#mbody').innerHTML = presetMusHtml(b.dataset.pid); }
  else if (a === 'psmus') { const g = b.dataset.g; if (!g) PS.mus = []; else { const i = PS.mus.indexOf(g); if (i >= 0) PS.mus.splice(i, 1); else PS.mus.push(g); } $('#mbody').innerHTML = presetMusHtml(b.dataset.pid); }
  else if (a === 'psstep') { if (PS.att === null) PS.att = ATT_STD(); PS.step = +b.dataset.s; $('#mbody').innerHTML = presetsHtml(b.dataset.pid); $('.sheet').scrollTop = 0; }
  else if (a === 'preset') { if (b.dataset.pid) presetApply(b.dataset.key, b.dataset.pid); else modal(presetDayHtml(b.dataset.key)); }
  else if (a === 'sksreset') window.sksReset();
  else if (a === 'fav') { const id = b.dataset.id; if (DB.fav[id]) delete DB.fav[id]; else DB.fav[id] = 1; save(); render(true); document.querySelectorAll('#mbody .favb[data-id="' + id + '"]').forEach(x => { x.classList.toggle('on', !!DB.fav[id]); x.textContent = x.classList.contains('big') ? (DB.fav[id] ? '⭐ Preferito' : '☆ Metti tra i preferiti') : (DB.fav[id] ? '⭐' : '☆'); }); flash(DB.fav[id] ? '⭐ Aggiunto ai preferiti' : 'Tolto dai preferiti'); }
  else if (a === 'wzchip') { const t = b.dataset.t, v = b.dataset.v; if (t === 'fin') WZ.fin = v; else if (t === 'lato') WZ.lato = v; else if (t === 'abp') WZ.abp = v; else { const arr = WZ[t]; if (!v) arr.length = 0; else { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); } } wizRender(); }
  else if (a === 'wzgo') { WZ.step = 3; WZ.keep = []; WZ.rejected = []; WZ.extra = 0; wizPropose(); wizRender(); }
  else if (a === 'wzmore') { WZ.cur.forEach(id => { if (!WZ.keep.includes(id)) WZ.keep.push(id); }); WZ.extra = (WZ.extra || 0) + 1; wizPropose(); wizRender(); }
  else if (a === 'wznext') { WZ.step = 2; wizRender(); }
  else if (a === 'wzback1') { WZ.step = 1; wizRender(); }
  else if (a === 'wzagain') { WZ.cur.forEach(id => { if (!WZ.keep.includes(id) && !WZ.rejected.includes(id)) WZ.rejected.push(id); }); wizPropose(); wizRender(); }
  else if (a === 'wzback') { WZ.step = 2; wizRender(); }
  else if (a === 'wzday') { WZ.pid = b.dataset.id; if (WZ.step === 3 && (WZ.cur || []).some(id => inRt(WZ.pid, id))) { WZ.keep = WZ.keep.filter(id => !inRt(WZ.pid, id)); wizPropose(); } wizRender(); }
  else if (a === 'wzadd') wizAdd();
  else if (a === 'wprint') printHtml('Piano settimanale', weekHtml());
  else if (a === 'wshare') shareText('Piano settimanale', weekText());
  else if (a === 'rprint') reportPrint();
  else if (a === 'rshare') reportShare(false);
  else if (a === 'rcopy') reportShare(true);
  else if (a === 'import') { const f = $('#imp'); f.onchange = () => importData(f.files[0]); f.click(); }
  else if (a === 'wipe') ask('Cancellare TUTTI i pesi e lo storico? Non si può annullare.', 'Cancella tutto', () => { DB = fixDB({cur: {}, hist: {}, rt: DB.rt, names: DB.names, myv: DB.myv, hideRef: DB.hideRef, hiddenRef: DB.hiddenRef, logo: DB.logo, notes: DB.notes, fav: DB.fav, seeds: DB.seeds, noatt: DB.noatt, prof: DB.prof, freq: DB.freq, freqFix: DB.freqFix, freqMono: DB.freqMono && {...DB.freqMono, nat: {h: {}, c: {}, cn: {}}}, sbSkip: DB.sbSkip, owner: DB.owner, v: 3}); save(); render(); flash('✓ Pesi e storico cancellati'); }, true)
});
$('#cfg').onclick = settings;
document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.mf && !t.value.trim()) { const x = rtList(t.dataset.pid).find(m => m.e === t.dataset.id); if (x) t.value = x[t.dataset.mf] || ''; return; } if (t.dataset && t.dataset.prop !== undefined) { const r = t.closest('.wzrow'); if (r) r.classList.toggle('on', t.checked); t.toggleAttribute('checked', t.checked); return; } if (t.dataset && t.dataset.act === 'wzkeep') { const id = t.dataset.id, i = WZ.keep.indexOf(id); if (t.checked && i < 0) WZ.keep.push(id); if (!t.checked && i >= 0) WZ.keep.splice(i, 1); wizRender(); } });
document.addEventListener('change', async e => {
  const t = e.target; if (!t.dataset || !t.dataset.vfile) return; const f = t.files && t.files[0]; if (!f) return;
  if (f.size > 400 * 1024 * 1024) { flash('⚠ Video troppo grande (max 400 MB)'); return; }
  try { const key = t.dataset.vfile + '#' + Date.now(); await VDB.set(key, f); (DB.myv[t.dataset.vfile] = DB.myv[t.dataset.vfile] || []).push({t: 'f', k: key, n: f.name.slice(0, 40)}); save(); flash('✓ Video salvato sul dispositivo'); t.value = ''; } catch (err) { flash('⚠ Non riesco a salvare il video'); }
  loadMine(t.closest('.tb, #mbody') || document);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('vurlin')) { e.preventDefault(); e.target.parentElement.querySelector('[data-act=vurl]').click(); } });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'findate') { document.querySelectorAll('[data-act=findate]').forEach(c => c.classList.toggle('on', c.dataset.d === t.value)); return; }
  if (t.id === 'pq') { pick.q = t.value; const r = $('#pkres'); if (r) r.innerHTML = pickRes(r.dataset.pid); return; } // aggiorna solo i risultati: la casella resta attiva (tastiera del telefono)
  if (t.id === 'q') { lib.q = t.value; const r = $('#libres'); if (r) r.innerHTML = libRes(); return; }
  if (t.dataset.mf) { const x = rtList(t.dataset.pid).find(m => m.e === t.dataset.id); const v = t.value.trim().slice(0, 12); if (x && v) { x[t.dataset.mf] = v; save(); } return; }   /* vuoto: non si salva (al blur torna il valore di prima) */
  if (t.dataset.gnote !== undefined) { DB.notes[t.dataset.gnote] = t.value.slice(0, 600); save(); return; }
  if (t.dataset.f) { const s = curFor(t.dataset.k, +t.dataset.i + 1).sets[+t.dataset.i]; if (t.dataset.f === 'note') { s.note = t.value.slice(0, 140); delete s.old; s.cd = today(); t.closest('.set')?.classList.remove('old'); hintSync(t.dataset.k, t); save(); return; } let v = t.value.replace(/[^\d.,]/g, ''); const sep = v.includes(',') ? ',' : '.', m = v.replace(/,/g, '.').match(/^\d*(?:\.\d*)?/); v = (m ? m[0] : '').replace('.', sep); s[t.dataset.f] = v; delete s.old; s.cd = today(); t.closest('.set')?.classList.remove('old'); hintSync(t.dataset.k, t); if (t.value !== v) t.value = v; save(); }
});
document.addEventListener('toggle', e => {
  const d = e.target; if (!d.matches || !d.matches('details.tech') || !d.open) return;
  document.querySelectorAll('details.tech[open]').forEach(o => { if (o !== d) o.open = false; });
  const f = d.querySelector('[data-fig]'); if (f) FIG3.mount(f, byId[f.dataset.fig], FIG.mount);
  loadMine(d);
}, true);

function planFind(k) { const [prof, id] = k.split(':'); if (TR.on) { const x = rtList(TR.pid).find(x => x.e === id); if (x) return x; } if (prof !== 'giulia') { for (const r of (prof === 'mia' ? ['mia'] : CUST)) { const x = rtList(r).find(x => x.e === id); if (x) return x; } return null; } { const x = rtList('gA').find(x => x.e === id); if (x) return x; } const ps = PLAN.filter(p => (p.profilo || 'io') === prof); for (const p of ps) { const x = p.ex.find(x => x.e === id); if (x) return x; } return null; }
function refreshProgress() {
  const p = planOf(tabPlan(tab)); if (!p) return;
  const prof = p.profilo || 'io'; let tot = 0, dn = 0;
  p.ex.forEach(x => { const c = DB.cur[pk(prof, x.e)]; if (c) { tot += c.sets.length; dn += c.sets.filter(s => s.done).length; } });
  const bar = document.querySelector('.prog i'); if (bar) { bar.style.width = (tot ? Math.round(dn / tot * 100) : 0) + '%'; const pn = document.querySelector('.progn, .tprog small'); if (pn) pn.textContent = dn + '/' + tot + ' serie completate'; }
  p.ex.forEach((x, i) => { const c = DB.cur[pk(prof, x.e)]; const n = document.querySelector('#c-' + pk(prof, x.e).replace(':', '-') + ' .num'); if (n && c) n.classList.toggle('done', c.sets.every(s => s.done));
    const d = document.querySelector('.tdot[data-i="' + i + '"]'); if (d && c) { const k = c.sets.filter(s => s.done).length; d.classList.toggle('done', k >= c.sets.length); d.classList.toggle('part', k > 0 && k < c.sets.length); } });
}
const WD = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const wdOf = d => WD[new Date(d + 'T12:00:00').getDay()];
const dShift = n => { const t = new Date(); t.setDate(t.getDate() - n); return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const fmtWd = d => wdOf(d).slice(0, 3) + ' ' + fmtD(d);
const setFilled = z => !!(z && (z.kg || z.reps || z.note));
const setChg = z => !!(z && !z.old && (z.reps || z.note));
const finSplit = (p, prof) => { let fresh = 0, stale = 0, tick = 0; p.ex.forEach(x => { const c = DB.cur[pk(prof, x.e)]; if (!c) return; const t = c.sets.some(z => z.done); if (t) tick++; if (t || c.sets.some(setChg)) fresh++; else if (c.sets.some(setFilled)) stale++; }); return {fresh, stale, tick}; };   /* per ogni esercizio: con ✓ si salvano le serie spuntate, senza ✓ ma cambiato oggi si salva intero, rimasto uguale = stale (solo con la casella) */
const finAnyDone = (p, prof) => p.ex.some(x => ((DB.cur[pk(prof, x.e)] || {sets: []}).sets).some(s => s.done));   /* se almeno una serie ha la ✓, si archiviano solo le serie spuntate (i valori restano per la prossima volta) */
function finish(pid, prof, via) {   // chiede quando è stata fatta la seduta (es. scheda del venerdì fatta di sabato → salvata per sabato)
  if (!via) { const o = openElsewhere(pid, prof); if (o) return finish(o.q, prof, o); }
  const p = planOf(pid), anyDone = finAnyDone(p, prof), {fresh: done, stale, tick} = finSplit(p, prof);
  if (!done && !stale) { flash(anyDone ? 'Nessuna serie spuntata in questa scheda' : 'Compila almeno una serie'); return; }
  const dds = p.ex.flatMap(x => { const ss = (DB.cur[pk(prof, x.e)] || {sets: []}).sets; return ss.some(z => z.done) ? ss.filter(z => z.done && z.dd).map(z => z.dd) : ss.filter(z => setChg(z) && z.cd).map(z => z.cd); }), d0 = via && via.d ? via.d : dds.length && dds.every(z => z === dds[0]) && dds[0] < today() ? dds[0] : today();   /* seduta chiusa il giorno dopo: si propone il giorno delle ✓ */
  const opt = n => { const d = dShift(n); return `<button class="chip ${d === d0 ? 'on' : ''}" data-act="findate" data-d="${d}">${n === 0 ? 'Oggi' : n === 1 ? 'Ieri' : wdOf(d)}<small style="margin-left:6px;opacity:.75">${fmtD(d)}</small></button>`; };
  modal(`<h2 style="padding-right:44px">🏁 Fine allenamento</h2><p class="vnote">${esc(p.nome)}${p.sotto ? ' · ' + esc(p.sotto) : ''}: ${done ? pl(done, 'esercizio', 'esercizi') + ' ' + (tick === done ? 'con serie spuntate ✓' : !tick ? (done === 1 ? 'compilato' : 'compilati') : 'da salvare (con ✓ o cambiati oggi)') + '.' : 'nessun valore cambiato rispetto alla volta scorsa.'} <b>Quando l'hai fatto?</b> Lo storico lo salva con questa data (anche se la scheda è di un altro giorno).</p>
   <div class="chips wrap">${[0, 1, 2, 3].map(opt).join('')}</div>
   <label class="fl" style="margin-top:10px">Oppure un'altra data<input type="date" id="findate" value="${d0}" max="${today()}"></label>${d0 !== today() ? `<p class="vnote" style="margin:6px 0 0">Le serie sono di ${wdOf(d0)} ${fmtD(d0)}: è proposta quella data.</p>` : ''}
   ${via ? `<p class="vnote" style="margin:8px 0 0">⚠ Questa scheda ha ancora le ✓ di ${fmtWd(via.d)}, mai salvate, e ${esc(via.ids.map(e => byId[e].n).join(', '))} ${via.ids.length > 1 ? 'sono' : 'è'} anche in «${esc(planOf(via.from).nome)}». Salvala prima con la sua data, poi torna a «${esc(planOf(via.from).nome)}».</p>` : ''}
   ${stale ? `<label class="finold"><input type="checkbox" id="finold"${done || DB.sess.some(z => z.d === d0 && z.pid === pid) ? '' : ' checked'}> Salva anche ${stale === 1 ? 'l’esercizio rimasto' : 'i ' + stale + ' esercizi rimasti'} con i valori della volta scorsa (quelli in grigio)</label>` : ''}
   <div class="sbar" style="padding:6px 0 0"><button class="ghost" data-act="no">Annulla</button><button class="primary" style="width:auto;padding:10px 18px" data-act="finsave" data-p="${pid}" data-prof="${prof}">Salva nello storico</button></div>`);
  $('#mbody [data-act=no]').onclick = closeModal;
}
function finishDo(pid, prof, d, withOld) {
  const p = planOf(pid); let n = 0, sd = 0; if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) d = today();
  const anyDone = finAnyDone(p, prof), keys = p.ex.map(x => pk(prof, x.e)); let dup = 0, pf = 0;
  keys.forEach(k => {
    const c = DB.cur[k]; if (!c) return;
    const tk = c.sets.some(z => z.done), all = tk ? c.sets.filter(z => z.done) : (c.sets.some(setChg) || (withOld && !(DB.hist[k] || []).some(e => e.d === d))) ? c.sets.filter(setFilled) : [];   /* senza ✓: un esercizio toccato oggi si salva intero, anche le serie rimaste uguali; con la sola casella, non se ha gia' una voce in quel giorno */
    const H = (DB.hist[k] = DB.hist[k] || []), e0 = H.find(e => e.d === d), inE0 = z => z.sv === d && e0 && z.si !== undefined && e0.sets[z.si] !== undefined;
    let fx = 0; all.forEach(z => { if (!inE0(z)) return; const o = e0.sets[z.si]; if (o.kg !== z.kg || o.reps !== z.reps || (o.note || '') !== (z.note || '')) { if (!tk) { pf++; return; } e0.sets[z.si] = {kg: z.kg, reps: z.reps, note: z.note || undefined}; fx++; } });   /* senza ✓ una serie gia' salvata e cambiata e' un peso preparato per la volta dopo: non tocca lo storico (pf conta i casi per il messaggio) */ if (fx) e0.u = Date.now();   /* serie gia' salvata e poi corretta: si corregge nella voce dello storico */
    const take = tk ? all.filter(z => !inE0(z)) : e0 && !c.sets.some(setChg) ? [] : all.filter(z => z.sv !== d && !(e0 && z.old));   /* esercizio gia' salvato oggi: le serie grigie rimaste non sono fatte */ if (all.length && !take.length) { if (fx) n++; else dup++; return; }   /* Fine ripremuto: le serie gia' salvate con questa data (sv) non si salvano due volte */
    const sets = take.map(s => ({kg: s.kg, reps: s.reps, note: s.note || undefined}));
    if (!sets.length) return;
    take.forEach((z, j) => { z.sv = d; z.si = (e0 ? e0.sets.length : 0) + j; }); if (e0) { e0.sets.push(...sets); e0.u = Date.now(); } else { H.push({d, sets, t: Date.now()}); H.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0); } n++; sd += sets.length;   /* secondo Fine nello stesso giorno: le serie nuove si aggiungono alla stessa voce */
  });
  const finReset = () => keys.forEach(k => ((DB.cur[k] || {}).sets || []).forEach(z => { z.done = false; delete z.dd; delete z.af; if (setFilled(z)) z.old = true; }));   /* solo la scheda chiusa: le ✓ degli altri giorni restano */
  if (!n) { if (dup) { finReset(); closeModal(); save(); render(true); flash(pf ? 'Seduta già salvata. Per correggere una serie già salvata oggi rimetti la ✓ su quella serie e premi di nuovo Fine' : 'Questa seduta era già nello storico con gli stessi valori: niente da salvare'); return; } flash(anyDone ? 'Nessuna serie spuntata in questa scheda' : 'Compila almeno una serie'); return; }
  finReset();   /* i valori restano come traccia della volta prima (in grigio), ma non contano come "fatti oggi" */
  const st = p.ex.reduce((t, x) => t + ((DB.cur[pk(prof, x.e)] || {sets: []}).sets.length || x.s), 0);
  { const same = DB.sess.find(z => z.d === d && z.pid === pid); if (same) { same.n = keys.filter(k => (DB.hist[k] || []).some(e => e.d === d)).length; same.sd = (same.sd || 0) + sd; same.st = Math.max(same.st || 0, st); same.tot = p.ex.length; } else if (sd) DB.sess.push({d, pid, n, tot: p.ex.length, sd, st, name: p.nome + (p.sotto ? ' · ' + p.sotto : '')}); }   /* secondo Fine nello stesso giorno: si aggiunge alla stessa seduta */ DB.sess.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0); if (DB.sess.length > 400) DB.sess.splice(0, DB.sess.length - 400);
  closeModal(); save(); if (TR.on) { TR.on = false; TR.i = 0; trSave(); render(); window.scrollTo(0, 0); } else render(true); flash('✓ Salvato per ' + wdOf(d) + ' ' + fmtD(d) + ' (' + pl(n, 'esercizio', 'esercizi') + '): pesi, ripetizioni e note restano per la prossima volta');
}
const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
async function exportData(full) {
  let data = DB, name = 'allenamento-backup-' + today() + '.json';
  if (full) { // backup completo: anche i file video salvati sul dispositivo (base64 dentro il JSON)
    const vids = {}; let tot = 0;
    for (const [id, l] of Object.entries(DB.myv)) { if (!Array.isArray(l)) continue; for (const x of l) { if (x.t !== 'f') continue;
      try { const b = await VDB.get(x.k); if (b) { tot += b.size; vids[x.k] = {ex: id, n: x.n || '', d: await blobToDataUrl(b)}; } } catch (e) {} } }
    if (!Object.keys(vids).length) { flash('Nessun video caricato: esporto solo i dati'); }
    else if (tot > 250 * 1024 * 1024) { flash('⚠ Video troppo grandi per un unico backup (' + Math.round(tot / 1048576) + ' MB): esporto solo i dati'); }
    else { data = Object.assign({}, DB, {vids}); name = 'allenamento-backup-con-video-' + today() + '.json'; flash('Backup con ' + Object.keys(vids).length + ' video (' + Math.round(tot / 1048576) + ' MB)…'); }
  }
  const txt = JSON.stringify(data, null, full ? 0 : 1);
  try { const d = window.claude && claude.use && await claude.use('downloads'); if (d) { await d.save({filename: name, data: txt}); flash('⬇ Backup esportato: ' + name); return; } } catch (e) { if (e && e.code === 'declined') return; }
  try {
    if (!window.claude) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], {type: 'application/json'})); a.download = name; a.click(); flash('⬇ Backup esportato: ' + name); return; }
  } catch (e) {}
  modal(`<h2 style="padding-right:44px">Backup</h2><p>Copia questo testo e conservalo: per ripristinare salvalo in un file .json e usa “Importa backup”.</p><textarea id="bk" readonly style="width:100%;height:40vh;font:12px monospace">${esc(txt)}</textarea>`);
  $('#bk').select();
}
function importData(f) {
  if (!f) return; const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!d.cur || !d.hist) throw 0; const vids = d.vids || null; delete d.vids; fixDB(d);
    const go2 = async () => { DB = d; if (SB.user) DB.owner = SB.user.id; else delete DB.owner; save(); render(); try { if (DB.logo) localStorage.setItem(LOGO_KEY, DB.logo); else localStorage.removeItem(LOGO_KEY); } catch (e) {} applyLogo(); if (vids) { let n = 0; for (const [k, v] of Object.entries(vids)) { try { const b = await (await fetch(v.d)).blob(); await VDB.set(k, b); n++; } catch (e) {} } flash('✓ Backup ripristinato con ' + n + ' video'); } }; ask('Sostituire i dati attuali con il backup?', 'Sostituisci', go2, true); } catch (e) { flash('⚠ File non valido'); } };
  r.readAsText(f);
}

let lastGo = 0;
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (!$('#modal').hidden && Date.now() - lastGo > 400 && h !== tab) { MSTACK.length = 0; closeModal(); history.replaceState(null, '', '#' + tab); return; }   /* tasto Indietro del telefono con una finestra aperta: chiude la finestra e resta sulla stessa scheda */
  if (h !== tab && TABS.some(t => t.id === h)) { if (TR.on && h !== (TR.pid === 'gA' ? 'giulia' : TR.pid)) { TR.on = false; trSave(); } tab = h; render(); } });
if (TR.on && CUST.includes(TR.pid)) { tab = TR.pid === 'gA' ? 'giulia' : TR.pid; location.hash = tab; }
try { render(); } catch (e) { window.dispatchEvent(new ErrorEvent('error', {message: 'Avvio: ' + (e && e.message)})); throw e; }
if (!sbOn() && !profOk() && !DB.prof.later && !TR.on) setTimeout(() => { if ($('#modal').hidden) modal(profHtml(true)); }, 500);
gateUpdate();   /* senza account si vede subito la schermata di accesso */
window.addEventListener('online', () => { if (sbOn() && !SB.client) sbInit(); });   /* primo accesso fallito per mancanza di rete: riprova da solo quando torna */
sbInit();   /* account online (se configurato), poi il profilo alla prima apertura */
initCloud();
if (!window.claude && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
