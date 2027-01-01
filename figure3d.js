/* Figure 3D (three.js): stessa logica di posa di figure.js, ma il manichino è un vero modello 3D
   che si può ruotare col dito/mouse. Se three.js non è disponibile, si usa la figura 2D. */
const FIG3 = (() => {
  const R = Math.PI / 180, FLOOR = 222, esc3 = s => String(s).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  let UA = 36, FA = 38, TH = 52, SH = 52;
  const dir = a => [Math.sin(a * R), Math.cos(a * R)];
  const add = (p, l, a) => { const d = dir(a); return [p[0] + l * d[0], p[1] + l * d[1]]; };
  const C = {body:'#d7dfec', far:'#8190aa', acc:'#ff7a30', plate:'#5d6b85', cable:'#2fc4f5', tower:'#3a4764', bench:'#4a5876', skin:'#e9c9a8'};
  const ST = {
    stand:{h:[150,118],t:180,th:0,sh:0}, hinge:{h:[130,120],t:115,th:18,sh:-8},
    seat:{h:[120,172],t:180,th:90,sh:0,bench:'seat'}, lie:{h:[215,178],t:-90,th:100,sh:2,bench:'flat'},
    inc:{h:[190,170],t:225,th:95,sh:2,bench:'inc'}, kneel:{h:[150,162],t:180,th:0,sh:-90,bench:'kneel'},
    hang:{h:[150,150],t:180,th:6,sh:-28}, floor:{h:[112,210],t:180,th:90,sh:82,bench:'floor'}
  };
  const ST_PRIM = JSON.parse(JSON.stringify(ST));
  const ST_RIG = JSON.parse(JSON.stringify(ST)); ST_RIG.seat.h = [120, 165]; ST_RIG.lie.h = [215, 172]; ST_RIG.kneel.h = [150, 168]; ST_RIG.hang.h = [150, 146.6];
  function rigMode(on) { UA = on ? 35 : 36; FA = on ? 34 : 38; /* nel 3D il punto 'mano' e' l'attrezzo stretto nel pugno: gomito->pugno = 34 (polso a 28.5 + 5.5 dentro la mano) */ TH = on ? 46 : 52; SH = on ? 48 : 52; const src = on ? ST_RIG : ST_PRIM; Object.keys(src).forEach(k => { ST[k].h = src[k].h.slice(); }); }
  const KEYS = ['t','th','sh','tl','lift','ft','hd','ua','fa','ab','tw','zs','cu','sb','roll','lz','pitch','yaw','rlx','rly','th2','sh2','ft2','nk','nkl','nkr','cx','dbr'];   // nk/nkl/nkr = testa: flessione avanti (+) o indietro, inclinazione laterale, rotazione (gradi)   // rlx/rly = caviglia della gamba lontana fotogramma per fotogramma (piede sul carrello che scorre); th2/sh2/ft2 = angoli della gamba lontana quando si muove da sola (ex.leg2: footwork e ponte su una gamba)   // pitch = inclinazione di tutto il corpo (dopo il roll) attorno all'asse laterale: testa su/giù; roll = rotazione di tutto il corpo sull'asse lungo (gradi: 90 = sdraiato su un fianco), lz = spostamento laterale delle gambe   // sb = flessione laterale del busto (gradi, + verso destra)   // tw = rotazione del busto (gradi, + verso destra), zs = spostamento laterale delle mani, cu = flessione della colonna (il bacino resta fermo)
  const resolve = (ex, fr) => { const r = Object.assign({tl:58, lift:0, ft:0, hd:0, ab:0}, ST[ex.st], fr[2] || {}, {ua:fr[0], fa:fr[1]}); if (ex.st === 'inc' && ex.inc && !(fr[2] && fr[2].t !== undefined)) r.t = 270 - ex.inc; return r; };   // ex.inc = inclinazione della panca in gradi dall'orizzontale: il busto la segue
  const lerp = (a, b, k) => { const r = {h:[a.h[0]+(b.h[0]-a.h[0])*k, a.h[1]+(b.h[1]-a.h[1])*k]}; KEYS.forEach(n => r[n] = (a[n]??0) + ((b[n]??0)-(a[n]??0))*k); r.k = k; return r; };
  function ik(h, t, l1, l2) {
    let dx = t[0]-h[0], dy = t[1]-h[1], d0 = Math.hypot(dx, dy), d = Math.min(d0, l1+l2-0.5);
    const a = (l1*l1 - l2*l2 + d*d)/(2*d), hh = Math.sqrt(Math.max(0, l1*l1 - a*a)), ux = dx/d0, uy = dy/d0;
    const c1 = [h[0]+a*ux-hh*uy, h[1]+a*uy+hh*ux], c2 = [h[0]+a*ux+hh*uy, h[1]+a*uy-hh*ux];
    return c1[1] > c2[1] ? c1 : c2;
  }

  /* ---- costruzione primitive (coordinate "px" 2D + profondità z) ---- */
  const SK = '#d9a27e', SKF = '#b98560', TOP = '#1d2742', SHO = '#2c3658', SHOE = '#f4f6fa', HAIR = '#2b1f19', STEEL = '#8b96ac', BLK = '#1b2030', TW = '#8f9ab1';
  const cyl = (a, b, r, col, rx, rz) => ({k:'c', a, b, rx: rx ?? r, rz: rz ?? r, rr: 1, col});
  const seg = (a, b, r0, r1, col, zs) => ({k:'c', a, b, rx: r0, rz: r0 * (zs || 1), rr: r1 / r0, col});
  const sph = (p, r, col) => ({k:'s', p, r, col});
  const lerp3 = (a, b, t) => [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, (a[2]||0) + ((b[2]||0)-(a[2]||0))*t];
  const ell = (a, b, t, rw, rl, col) => { const c = lerp3(a, b, t), d = [b[0]-a[0], b[1]-a[1], (b[2]||0)-(a[2]||0)]; return {k:'e', a: c, b: [c[0]+d[0], c[1]+d[1], c[2]+d[2]], rw, rl, col}; };
  const box = (a, b, th, dp, col) => ({k:'b', a, b, th, dp, col});
  const pt3 = (p, z) => [p[0], p[1], z];

  function arm(P, S, E, W, col, handCol) {
    P.push(seg(S, E, 6.2, 4.9, col), seg(E, W, 4.9, 3.5, col), sph(E, 4.9, col), sph(S, 7.2, col));
    P.push(ell(S, E, .38, 6.9, 15, col), ell(E, W, .28, 5.4, 15, col), sph(W, 4.3, handCol || col));
  }
  function leg(P, H, K, A, F, col, shortsCol, z) {
    const zz = Array.isArray(z) ? z : [z, z, z, z], h = pt3(H, zz[0]), k = pt3(K, zz[1]), a = pt3(A, zz[2]), f = pt3(F, zz[3]);
    P.push(seg(h, k, 10.2, 6.6, col), sph(k, 6.5, col), seg(k, a, 6.5, 4.3, col), ell(h, k, .38, 10.6, 22, col), ell(k, a, .3, 6.6, 18, col));
    P.push(seg(h, lerp3(h, k, .55), 11, 9, shortsCol), sph(h, 10.4, shortsCol));
    P.push(seg(a, f, 5.4, 4.8, SHOE), sph(f, 4.8, SHOE), sph(a, 5.2, SHOE));
  }

  /* ---- vettori 3D, IK del braccio con gomito che si apre di lato ---- */
  const vs = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], va = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], vm = (a, k) => [a[0]*k, a[1]*k, a[2]*k];
  const sl3 = (v, k) => { const n = v.length - 1, x = Math.max(0, Math.min(1, k || 0)) * n, i = Math.min(Math.max(0, n - 1), Math.floor(x)), f = x - i, a = vn(v[i]), b = vn(v[Math.min(n, i + 1)]), om = Math.acos(Math.max(-1, Math.min(1, vd(a, b)))), so = Math.sin(om); return so < 1e-4 ? a : va(vm(a, Math.sin((1 - f) * om) / so), vm(b, Math.sin(f * om) / so)); };   // direzione interpolata sull'arco tra i fotogrammi
  const vl = a => Math.hypot(a[0], a[1], a[2]), vn = a => { const l = vl(a) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
  const vd = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], vc = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  // memoria del gomito per lato: il polo dell'IK viene miscelato con la posizione precedente, così il gomito non "salta" di lato
  let EL = {};
  const ikReset = () => { EL = {}; };
  function ik3(S, W, l1, l2, pole, key, hint) {   // hint: gomito 2D già coerente; usato quando la mano passa vicinissima alla spalla (direzione S->W instabile)
    const dv = vs(W, S); let d = vl(dv); const dc = Math.min(d, l1 + l2 - .5), u = d > 1e-6 ? vn(dv) : [0, -1, 0];
    const a = (l1*l1 - l2*l2 + dc*dc) / (2*dc), h = Math.sqrt(Math.max(0, l1*l1 - a*a));
    let pv = vs(pole, vm(u, vd(pole, u))); const pl = vl(pv); pv = pl > 1e-6 ? vm(pv, 1 / pl) : [0, -1, 0];
    if (key && EL[key]) { const pe = vs(EL[key], S), pp = vs(pe, vm(u, vd(pe, u))), ppl = vl(pp); if (ppl > 1e-3) { const mix = va(pv, vm(pp, 1.4 / ppl)); const ml = vl(mix); if (ml > 1e-6) pv = vm(mix, 1 / ml); } }
    const Ei = va(va(S, vm(u, a)), vm(pv, h)); let E = Ei;
    if (hint && d < 30) { const w = Math.min(1, (30 - d) / 16); E = va(vm(Ei, 1 - w), vm(hint, w)); }
    if (key) EL[key] = Ei;   // la memoria segue la soluzione IK pura, cosi' il suggerimento non la perturba
    return E;
  }

  /* ---- muscoli in rosso con fibre ---- */
  const MUS = '#e11d2e', FIB = '#ff9aa2';
  const musOf = ex => {
    const t = String(ex.m).toLowerCase(), r = [], first = String(ex.m).split(/[,;(]/)[0].toLowerCase();   /* solo i muscoli dichiarati: il nome puo' citare parti del corpo che non lavorano ("al petto", "alle spalle") */   // 'core' conta solo se è il muscolo principale
    const has = (...k) => k.some(x => t.includes(x));
    if (has('pettoral', 'petto')) r.push('pecs');
    if (has('deltoid', 'spalle', 'cuffia')) r.push('delts');
    if (has('bicipit', 'brachiale')) r.push('biceps');
    if (has('tricip')) r.push('triceps');
    if (has('avambracc', 'polso', 'brachioradiale', 'flessori delle dita')) r.push('forearms');
    if (has('dorsal', 'romboid')) r.push('lats');
    if (has('trapez')) r.push('traps');
    if (has('erettori', 'lombar', 'quadrato dei lombi')) r.push('lowerback');
    if (has('addominal', 'addome', 'retto dell', 'obliqui', 'trasverso') || first.includes('core')) r.push('abs');
    if (has('obliqui')) r.push('obliques');
    if (has('quadric')) r.push('quads');
    if (has('femoral')) r.push('hams');
    if (has('glute', 'gluteo')) r.push('glutes');
    if (has('polpacc', 'gastrocn')) r.push('calves');
    if (has('adduttori')) r.push('quads');
    return [...new Set(r)];
  };
  const mpatch = (P, c, axis, rw, rl) => P.push({k:'e', a:c, b:va(c, axis), rw, rl, col:MUS, m:1});
  const fib = (P, a, b, r) => P.push({k:'c', a, b, rx: r || .85, rz: r || .85, rr: 1, col:FIB, m:2});
  function limbMus(P, a, b, fwd, off, rw, rl, t0, nf) {
    t0 = t0 ?? .5; nf = nf || 3;
    const ax = vn(vs(b, a)), c0 = va(a, vm(vs(b, a), t0)), c = va(c0, vm(fwd, off));
    mpatch(P, c, ax, rw, rl);
    const lat = vn(vc(ax, fwd));
    for (let i = 0; i < nf; i++) {
      const o = (i - (nf - 1) / 2) * (rw * 1.15 / Math.max(nf - 1, 1));
      const base = va(c0, vm(fwd, off + rw * .92));
      fib(P, va(va(base, vm(ax, -rl * .86)), vm(lat, o)), va(va(base, vm(ax, rl * .86)), vm(lat, o * .5)));
    }
  }
  function torsoMus(P, m, F) {       // F: {H,S,fwd,lat,z}
    const tv = vs(F.S, F.H), tn = vn(tv), L = t => va(F.H, vm(tv, t)), fw = F.fwd, bk = vm(fw, -1), z = F.lat;
    const sides = [1, -1];
    if (m.includes('pecs')) sides.forEach(sg => {
      mpatch(P, va(va(L(.77), vm(fw, 10)), vm(z, sg * 11)), z, 10.5, 8.5);
      for (let i = 0; i < 4; i++) fib(P, va(va(L(.70 + .05 * i), vm(fw, 13.2)), vm(z, sg * 2)), va(va(F.S, vm(tn, -i * 3.2)), va(vm(fw, 8.5), vm(z, sg * 20))));
    });
    if (m.includes('lats')) sides.forEach(sg => {
      mpatch(P, va(va(L(.52), vm(bk, 9)), vm(z, sg * 12)), tn, 7.5, 17);
      for (let i = 0; i < 4; i++) fib(P, va(va(L(.16 + .03 * i), vm(bk, 12)), vm(z, sg * 3)), va(va(L(.78 + .03 * i), vm(bk, 9.5)), vm(z, sg * (15 + i))));
    });
    if (m.includes('traps')) {
      mpatch(P, va(L(.95), vm(bk, 7)), z, 6.5, 19);
      sides.forEach(sg => { for (let i = 0; i < 3; i++) fib(P, va(va(L(1.04), vm(bk, 6.5)), vm(z, sg * 2)), va(va(L(.85 - i * .06), vm(bk, 8.5)), vm(z, sg * 18))); });
    }
    if (m.includes('abs')) {
      mpatch(P, va(L(.3), vm(fw, 10)), tn, 8.5, 15);
      [-5, 0, 5].forEach(o => fib(P, va(va(L(.14), vm(fw, 12)), vm(z, o)), va(va(L(.46), vm(fw, 12)), vm(z, o))));
    }
    if (m.includes('obliques')) sides.forEach(sg => { mpatch(P, va(va(L(.36), vm(fw, 4)), vm(z, sg * 14)), tn, 6, 13); for (let i = 0; i < 3; i++) fib(P, va(va(L(.22 + .06 * i), vm(fw, 4)), vm(z, sg * 17)), va(va(L(.42 + .06 * i), vm(fw, 4)), vm(z, sg * 11))); });
    if (m.includes('lowerback')) sides.forEach(sg => { mpatch(P, va(va(L(.22), vm(bk, 8)), vm(z, sg * 5)), tn, 5, 12); [-1.5, 1.5].forEach(o => fib(P, va(va(L(.1), vm(bk, 11)), vm(z, sg * 5 + o)), va(va(L(.36), vm(bk, 11)), vm(z, sg * 5 + o)))); });
    if (m.includes('glutes')) sides.forEach(sg => {
      const c = va(va(F.H, vm(bk, 8)), vm(z, sg * 8.5)); P.push({k:'s', p:c, r:10.5, col:MUS, m:1});
      for (let i = 0; i < 3; i++) fib(P, va(va(F.H, vm(bk, 12 - i)), va(vm(z, sg * 2), vm(tn, -2 + i * 3))), va(va(F.H, vm(bk, 10)), va(vm(z, sg * 14), vm(tn, -8 + i * 2))));
    });
    if (m.includes('delts')) sides.forEach(sg => {
      const c = va(F.S, vm(z, sg * (F.dz || 17))); P.push({k:'s', p:c, r:8.8, col:MUS, m:1});
      for (let i = 0; i < 3; i++) fib(P, va(c, va(vm(tn, 7), vm(z, (i - 1) * 3))), va(c, va(vm(tn, -8), vm(z, (i - 1) * 3.5))));
    });
  }
  function limbsMus(P, m, arms, legs) {   // arms/legs: [{a,b,c?, fwd}]
    arms.forEach(A => {
      if (m.includes('biceps')) limbMus(P, A.S, A.E, A.fwd, 5.4, 5.8, 14.5);
      if (m.includes('triceps')) limbMus(P, A.S, A.E, vm(A.fwd, -1), 5.4, 5.8, 14.5);
      if (m.includes('forearms')) limbMus(P, A.E, A.W, A.ffwd || A.fwd, 4, 4.5, 14, .35);
    });
    legs.forEach(Lg => {
      if (m.includes('quads')) limbMus(P, Lg.H, Lg.K, Lg.fwd, 6, 9.4, 21);
      if (m.includes('hams')) limbMus(P, Lg.H, Lg.K, vm(Lg.fwd, -1), 6, 9.4, 21);
      if (m.includes('calves')) limbMus(P, Lg.K, Lg.A, vm(Lg.sfwd || Lg.fwd, -1), 4.4, 6.3, 15, .3);
    });
  }

  function benchPrims(P, ex) {
    const st = ex.benchSt || ST[ex.st].bench, h = ST[ex.st].h, c = '#8792a9', pad = '#4f5973', D = 40;
    const padBox = (a, b) => { P.push(box(a, b, 9, D, pad)); };
    if (st === 'ht') { padBox(pt3([56,190],0), pt3([140,190],0)); P.push(cyl(pt3([68,195],-12), pt3([68,FLOOR],-12), 2.5, c), cyl(pt3([128,195],12), pt3([128,FLOOR],12), 2.5, c)); }
    else if (st === 'seat') { padBox(pt3([h[0]-26,h[1]+10],0), pt3([h[0]+46,h[1]+10],0)); padBox(pt3([h[0]-14,h[1]+8],0), pt3([h[0]-14,h[1]-(ex.bk || 74)],0)); P.push(cyl(pt3([h[0]+8,h[1]+15],0), pt3([h[0]+8,FLOOR],0), 3, c)); }
    else if (st === 'edge') { padBox(pt3([h[0]-76,h[1]+10],0), pt3([h[0]+44,h[1]+10],0)); P.push(cyl(pt3([h[0]-64,h[1]+15],-12), pt3([h[0]-64,FLOOR],-12), 2.5, c), cyl(pt3([h[0]+32,h[1]+15],12), pt3([h[0]+32,FLOOR],12), 2.5, c)); }   // seduto sul bordo di una panca piana, senza schienale
    else if (st === 'flat') { padBox(pt3([100,h[1]+11],0), pt3([250,h[1]+11],0)); P.push(cyl(pt3([120,h[1]+16],-12), pt3([120,FLOOR],-12), 2.5, c), cyl(pt3([230,h[1]+16],12), pt3([230,FLOOR],12), 2.5, c)); }
    else if (st === 'inc') { const a = [h[0]-4, h[1]+10]; padBox(pt3(a,0), pt3(add(a,88,270 - (ex.inc || 45)),0)); padBox(pt3([h[0]-20,h[1]+12],0), pt3([h[0]+44,h[1]+12],0)); P.push(cyl(pt3([h[0]+10,h[1]+17],0), pt3([h[0]+10,FLOOR],0), 3, c)); }
    else if (st === 'floor') { P.push(box(pt3([50,FLOOR-2],0), pt3([230,FLOOR-2],0), 4, 46, '#2a7fb8')); if (ex.eq === 'cable' && !ex.cp) P.push(box(pt3([218,FLOOR-34],0), pt3([218,FLOOR],0), 5, 46, pad)); }   // pedana solo per i rematori seduti a terra
    else if (st === 'kneel') { P.push(box(pt3([60,FLOOR-2],0), pt3([200,FLOOR-2],0), 4, 46, '#2a7fb8')); }
    if (ex.wall !== undefined) P.push(Object.assign(box(pt3([ex.wall, FLOOR], 0), pt3([ex.wall, 40], 0), 6, 150, '#a9b3c6'), {m: 3}));   // muro dietro la schiena (wall sit), semitrasparente: da dietro non copre la figura
    if (ex.blk) P.push(box(pt3([ex.blk[0], (ex.blk[2] + FLOOR) / 2], 0), pt3([ex.blk[1], (ex.blk[2] + FLOOR) / 2], 0), FLOOR - ex.blk[2], ex.blk[3] || 90, ex.blk[4] || '#5b6680'));   // blocco pieno fino a terra (muretto, cubo): [x inizio, x fine, altezza del piano, larghezza, colore]
    if (ex.door) { const [dx, dz] = ex.door; [-1, 1].forEach(sg => P.push(Object.assign(box(pt3([dx, FLOOR], (dz + 13) * sg), pt3([dx, 18], (dz + 13) * sg), 7, 26, '#a9b3c6'), {m: 3}))); P.push(Object.assign(box(pt3([dx - 3.5, 13], 0), pt3([dx + 3.5, 13], 0), 10, 2 * dz + 52, '#a9b3c6'), {m: 3})); }   // vano di una porta: [x, meta' larghezza], semitrasparente
    const bb = ex.bench === 'bulg' ? [36, 90, 188] : Array.isArray(ex.bench) ? ex.bench : null;   // panca in un punto preciso: [x inizio, x fine, altezza del piano]
    if (bb) { P.push(box(pt3([bb[0],bb[2]],0), pt3([bb[1],bb[2]],0), 9, bb[3] || D, pad)); P.push(cyl(pt3([bb[0]+12,bb[2]+5],-12), pt3([bb[0]+12,FLOOR],-12), 2.5, c), cyl(pt3([bb[1]-10,bb[2]+5],12), pt3([bb[1]-10,FLOOR],12), 2.5, c)); }
  }

  /* ---- reformer (lettino Pilates) ----
     ex.ref = {x: posizione dei montanti con le pulegge (px), d: +1 se la barra dei piedi sta a destra dei montanti, -1 a sinistra,
               on: parte del corpo appoggiata sul carrello ('H' bacino, 'S' spalle, 'K' ginocchio, 'A' caviglia, 'A2' caviglia lontana), off: distanza di quella parte dal bordo del carrello verso i montanti,
               fix: parte del corpo ferma nello spazio mentre il carrello scorre ('A' piedi sulla barra, 'W' mani sulla barra, 'K' ginocchio),
               box: box lungo sul carrello (prono), bar: altezza della barra dei piedi (y), py: altezza delle pulegge, cap: testo della posizione sotto l'animazione}
     coordinate lungo il lettino (u): montanti a 0, carrello lungo 92 (poggiatesta 0-16, poggiaspalle a 20), barra dei piedi a 207, pedana 212-246 */
  const RF = {cl: 92, fb: 207, z: 30};
  function refPart(q, part) {   // posizione 2D di una parte del corpo, senza IK 3D
    const H = [q.h[0], q.h[1] - q.lift], S = q.cu ? add(add(H, q.tl * .5, q.t + q.cu), q.tl * .5, q.t) : add(H, q.tl, q.t), K = add(H, TH, q.th), A = add(K, SH, q.sh);
    return part === 'W' ? add(add(S, UA, q.ua), FA, q.fa) : part === 'K' ? K : part === 'S' ? S : part === 'H' ? H : part === 'F' ? add(A, 15, q.sh + 74 + q.ft) : A;   // F = avampiede (polpacci: si ruota sulla barra)
  }
  function anchorRef(ex, p) {   // la parte ex.ref.fix resta dov'era nel primo fotogramma: si sposta tutto il corpo (e con lui il carrello)
    const f = (ex.ref && ex.ref.fix) || ex.fix; if (!f) return p;
    const a0 = refPart(resolve(ex, ex.fr[0]), f), a1 = refPart(p, f);
    return Object.assign({}, p, {h: [p.h[0] + a0[0] - a1[0], p.h[1] + a0[1] - a1[1]]});
  }
  function refPrims(P, ex, B) {   // B: punti del corpo nella posa attuale
    const R = ex.ref, d = R.d || 1, X = u => R.x + d * u, Z = RF.z, FR = '#7d879b', PAD = '#3b4766', CAR = '#5b6783';
    [-Z, Z].forEach(z => { P.push(cyl(pt3([X(-12), 200], z), pt3([X(248), 200], z), 3.2, FR)); [-8, 243].forEach(u => P.push(cyl(pt3([X(u), 200], z), pt3([X(u), FLOOR], z), 3, FR))); });
    [[-12, -6], [242, 248]].forEach(([a, b]) => P.push(box(pt3([X(a), 200], 0), pt3([X(b), 200], 0), 8, 2 * Z + 6, FR)));
    // carrello: segue la parte del corpo appoggiata
    const on = B[R.on || 'H'] || B.H, uc = Math.max(4, Math.min(RF.fb - RF.cl - 8, (on[0] - R.x) * d - (R.off || 0))), u1 = uc + RF.cl;
    P.push(box(pt3([X(uc), 195], 0), pt3([X(u1), 195], 0), 6, 2 * Z - 6, CAR), box(pt3([X(uc + 1), 190], 0), pt3([X(u1 - 1), 190], 0), 5, 2 * Z - 10, PAD));
    P.push(box(pt3([X(uc + 1), 187], 0), pt3([X(uc + 15), 185], 0), 5, 26, PAD));   // poggiatesta
    [-1, 1].forEach(sg => P.push(box(pt3([X(uc + 20), 187.5], 15 * sg), pt3([X(uc + 20), 171], 15 * sg), 8, 9, PAD)));   // poggiaspalle
    if (R.box === 'short') P.push(box(pt3([X(uc + 36), 176], 0), pt3([X(uc + 76), 176], 0), 23, 2 * Z - 2, '#8a6a4f'), box(pt3([X(uc + 37), 163.5], 0), pt3([X(uc + 75), 163.5], 0), 2, 2 * Z - 4, PAD));   // box corto messo di traverso
    else if (R.box) P.push(box(pt3([X(uc + 10), 179], 0), pt3([X(u1 - 4), 179], 0), 17, 46, '#8a6a4f'), box(pt3([X(uc + 11), 170.5], 0), pt3([X(u1 - 5), 170.5], 0), 2, 44, PAD));   // box lungo
    // molle: dal carrello alla barra delle molle, si allungano quando il carrello si allontana
    ['#f2c230', '#e4473b', '#3b82f6', '#22a35a'].forEach((c, i) => P.push(cyl(pt3([X(u1 - 4), 198], -15 + i * 10), pt3([X(RF.fb - 4), 198], -15 + i * 10), 1.7, c)));
    // barra dei piedi e pedana
    const fy = R.bar || 160;
    [-Z, Z].forEach(z => P.push(cyl(pt3([X(RF.fb - 6), 200], z), pt3([X(RF.fb), fy], z), 2.6, STEEL)));
    P.push(cyl(pt3([X(RF.fb), fy], -Z - 2), pt3([X(RF.fb), fy], Z + 2), 3.6, '#2a3146'));
    P.push(box(pt3([X(212), 191], 0), pt3([X(246), 191], 0), 8, 2 * Z + 2, PAD));
    if (R.strap) { const s0 = [B.A[0] + d * 7, B.A[1] - 8]; P.push(cyl(pt3(s0, -24), pt3(s0, 24), 2.6, BLK)); [-1, 1].forEach(sg => P.push(cyl(pt3(s0, 24 * sg), pt3([X(RF.fb - 2), fy + 6], Z * sg), 1.6, BLK))); }   // cinghia sopra i piedi, agganciata alla barra (short box)
    // montanti con le pulegge e cinghie (alle mani o ai piedi)
    const top = R.py || 150;
    [-Z, Z].forEach(z => P.push(cyl(pt3([X(-4), 200], z), pt3([X(-4), top], z), 2.6, STEEL), sph(pt3([X(-4), top], z), 4.6, '#b5bfd2')));
    (B.straps || []).forEach(g => { const z = g[2] >= 0 ? Z : -Z; P.push(cyl(pt3([X(-4), top], z), g, 1.15, '#d8dde8'), cyl([g[0], g[1], g[2] - 4.5], [g[0], g[1], g[2] + 4.5], 2.6, BLK)); });
  }

  /* torre del cavo ai lati del corpo (z), cavo dalla mano alla puleggia: non attraversa mai il corpo */
  function cableTo(P, from, an, tz) {
    const t = pt3(an, tz);
    P.push(cyl(pt3([an[0], 4], tz), pt3([an[0], FLOOR], tz), 3.4, TW));
    P.push(box(pt3([an[0] - 9, FLOOR - 62], tz - 14), pt3([an[0] + 9, FLOOR - 62], tz - 14), 110, 20, '#8a95ad'));
    P.push(sph(t, 6.5, '#b5bfd2'));
    P.push(cyl(from, t, 1.2, STEEL));
    P.push(cyl([from[0], from[1], from[2] - 4], [from[0], from[1], from[2] + 4], 2.6, BLK));
  }
  const sideZ = (z, one) => z >= 0 ? 62 : -62;

  const W3 = p => new THREE.Vector3((p[0] - 150) / 100, (FLOOR - p[1]) / 100, (p[2] || 0) / 100);
  const Wv = (x, y, z) => new THREE.Vector3(x, y, z);
  const spineTxt = (ex, tilt) => { const c = (ex.fr || []).map(f => f[2] && f[2].cu || 0), a = Math.min(0, ...c), b = Math.max(0, ...c), up = a <= -15, dn = b >= 15; return up && dn ? 'la schiena si arrotonda e si inarca' : up ? 'schiena alta che si inarca (petto aperto)' : dn ? 'la schiena si arrotonda' : tilt > 5 ? 'schiena dritta (neutra)' : 'schiena dritta'; };   // dice il vero anche quando il movimento piega la schiena (cu)
  function bendFront(S, E, Wr, fb) {   // lato verso cui si piega l'avambraccio (= lato del bicipite); a braccio quasi teso sfuma verso fb senza scatti
    const u = E.clone().sub(S).normalize(), w = Wr.clone().sub(S), perp = w.sub(u.clone().multiplyScalar(w.dot(u)));
    const L = perp.length(), k = Math.max(0, Math.min(1, (L - .02) / .06));
    let f2 = fb.clone().sub(u.clone().multiplyScalar(fb.dot(u))); if (f2.lengthSq() < 1e-8) f2 = new THREE.Vector3(0, 0, 1); f2.normalize();
    if (k <= 0) return f2; const pn = perp.clone().normalize(); if (f2.dot(pn) < 0) f2.negate();
    const out = pn.multiplyScalar(k).add(f2.multiplyScalar(1 - k)); return out.lengthSq() < 1e-8 ? pn : out.normalize();
  }
  const fw2 = a => { const d = dir(a); return [d[0], -d[1], 0]; };
  const tzSide = (an, sg) => an[1] < 60 ? 0 : 80 * sg;
  const ankleOf = q => [q.h[0] + TH * Math.sin(q.th * R) + SH * Math.sin(q.sh * R), q.h[1] + TH * Math.cos(q.th * R) + SH * Math.cos(q.sh * R)];
  function anchorFeet(ex, p, rig) {
    if (!rig || !['stand', 'hinge'].includes(ex.st) || ex.legs || ex.cp === 'ankle' || ex.jump || ex.ref || ex.leg2 || ex.fix || ex.toe || ex.ank) return p;   /* reformer: la parte ferma la decide ex.ref.fix */   // ex.jump: salto che si sposta (box jump), i piedi lasciano il punto di partenza
    const a0 = ankleOf(resolve(ex, ex.fr[0])), a1 = ankleOf(p);
    return Object.assign({}, p, {h: [p.h[0] + (a0[0] - a1[0]), p.h[1] + (a0[1] - a1[1])]});
  }
  // bilanciere su binari (Smith) o stacco/squat ben eseguiti: la barra sale e scende in verticale. Con i piedi fermi, il busto si inclina quanto serve per tenere le mani sulla stessa verticale della partenza
  function verticalBar(ex, p, rig) {
    if (!rig || !ex.vbar || (ex.lin && ex.vref === undefined)) return p;
    const p0 = anchorFeet(ex, resolve(ex, ex.fr[ex.vref || 0]), rig), H0 = [p0.h[0], p0.h[1] - p0.lift], S0 = add(H0, p0.tl, p0.t), W0 = add(add(S0, UA, p0.ua), FA, p0.fa);
    const H = [p.h[0], p.h[1] - p.lift], armX = UA * Math.sin(p.ua * R) + FA * Math.sin(p.fa * R), v = Math.max(-1, Math.min(1, (W0[0] - armX - H[0]) / p.tl));
    let t = 180 - Math.asin(v) / R;   // sin(t) = v: t < 180 inclina avanti, t > 180 indietro
    t = Math.max(p.t - 45, Math.min(p.t + 45, t));
    return Object.assign({}, p, {t});
  }
  /* ---- appoggi (solo col modello 3D) ----
     ex.fix = parte del corpo che non si sposta ('K' ginocchia, 'S' spalle, 'A' caviglie): si muove il resto
     ex.toe = [x, y]  punte dei piedi piantate a terra: gamba tesa, la caviglia ruota sull'avampiede (plank, flessioni)
     ex.ank = [x, y, angolo del piede]  caviglia piantata: il ginocchio si piega quanto serve (ponte, hip thrust, step-up); ex.ank2 = gamba lontana (con ex.leg2)
     ex.rtoe = [x, y]  punta del piede lontano piantata: con ex.rl la caviglia segue i fotogrammi, senza rl la gamba lontana e' tesa
     ex.palm = [x, y] o un punto per fotogramma: palmi appoggiati (polso in quel punto, dita verso ex.pdir gradi: 90 avanti, 180 in su); ex.palmS = 'n' | 'f' solo un braccio
     ex.hold3 = {h: [su, avanti, fuori], p: polo del gomito, d: direzione delle dita (con d i pollici guardano in basso e i palmi stanno contro la nuca)}: mani ferme rispetto al busto (alla testa, al petto), nelle coordinate del busto
     ex.g3 = {n: {a: [caviglia...], p: [polo del ginocchio...], w: [direzione del piede...]}, f: ... | 'm' (specchio)}: gambe in 3D, un valore per fotogramma */
  const FOOT = 25, angOf = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / R;
  function legTo(H, A, dirK) {   // ginocchio dal lato dirK (+1 = avanti rispetto alla linea anca-caviglia vista da destra)
    const dx = A[0] - H[0], dy = A[1] - H[1], d0 = Math.hypot(dx, dy), d = Math.max(Math.min(d0, TH + SH - .3), Math.abs(TH - SH) + .5), a = (TH*TH - SH*SH + d*d) / (2*d), h = Math.sqrt(Math.max(0, TH*TH - a*a)), ux = dx / d0, uy = dy / d0;
    const K = [H[0] + a*ux + dirK*h*uy, H[1] + a*uy - dirK*h*ux]; return {th: angOf(H, K), sh: angOf(K, d0 > d ? [H[0] + ux*d, H[1] + uy*d] : A)};
  }
  function toeLeg(H, T) {   // gamba tesa con la punta in T: caviglia all'incrocio tra il cerchio della gamba e quello del piede, dietro la punta
    const L = TH + SH - .6, dx = T[0] - H[0], dy = T[1] - H[1], d = Math.min(Math.hypot(dx, dy), L + FOOT - .2), a = (L*L - FOOT*FOOT + d*d) / (2*d), h = Math.sqrt(Math.max(0, L*L - a*a)), ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
    const c = [[H[0] + a*ux - h*uy, H[1] + a*uy + h*ux], [H[0] + a*ux + h*uy, H[1] + a*uy - h*ux]], A = c[0][1] < c[1][1] ? c[0] : c[1]; return Object.assign(legTo(H, A, 1), {A});
  }
  const keyAt = (v, k) => { if (!Array.isArray(v[0])) return v; const n = v.length - 1, x = Math.max(0, Math.min(1, k || 0)) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i; return n < 1 ? v[0] : v[i].map((c, j) => c + (v[i + 1][j] - c) * f); };
  function supports(ex, p, rig) {
    if (!rig || !(ex.toe || ex.ank || ex.ank2)) return p;
    const H = [p.h[0], p.h[1] - p.lift], o = {};
    if (ex.toe) { const r = toeLeg(H, ex.toe); o.th = r.th; o.sh = r.sh; o.ft = angOf(r.A, ex.toe) - r.sh - 74; }
    if (ex.ank) { const a = keyAt(ex.ank, p.k), r = legTo(H, a, ex.kdir || 1); o.th = r.th; o.sh = r.sh; o.ft = (a[2] ?? 74) - r.sh - 74; }
    if (ex.ank2) { const a = keyAt(ex.ank2, p.k), r = legTo(H, a, ex.kdir || 1); o.th2 = r.th; o.sh2 = r.sh; o.ft2 = (a[2] ?? 74) - r.sh - 74; }
    return Object.assign({}, p, o);
  }
  // il piede non entra mai nel pavimento: se la punta finirebbe sotto, il piede si stende (in ginocchio: dorso a terra) o si appiattisce
  const footUpFloor = (A, F) => { if (F[1] <= 221 || A[1] >= 221) return F; const c = (221 - A[1]) / FOOT; if (c >= 1) return F; return [A[0] + FOOT * Math.sqrt(1 - c*c) * (F[0] >= A[0] ? 1 : -1), 221]; };
  function geoSide(ex, p, rig) {
    p = verticalBar(ex, anchorFeet(ex, p, rig), rig); if (ex.ref || (rig && ex.fix)) p = anchorRef(ex, p); p = supports(ex, p, rig);
    const P = [], B = rig ? [] : P, ZN = rig ? 25 : 17, ZF = -ZN, LN = rig ? 14 : 11, LF = -LN;
    const H = [p.h[0], p.h[1] - p.lift], Pm2 = p.cu ? add(H, p.tl * .5, p.t + p.cu) : null, S = Pm2 ? add(Pm2, p.tl * .5, p.t) : add(H, p.tl, p.t), head = add(S, 22, p.t);
    const K = add(H, TH, p.th), A = add(K, SH, p.sh), foot = rig ? footUpFloor(A, add(A, 25, p.sh + 90 + p.ft - 16)) : add(A, 17, p.sh + 90 + p.ft);
    const sbr = (p.sb || 0) * R, SZ = Math.sin(sbr) * p.tl * .85; if (p.sb) { const dy = (1 - Math.cos(sbr)) * p.tl * .6; S[1] += dy; head[1] += dy; }   // flessione laterale: le spalle scendono e si spostano di lato
    const dyn = Math.sin(sbr) * ZN * 1.15;   /* flessione laterale: la spalla del lato verso cui ci si piega scende, l'altra sale */
    const twr = (p.tw || 0) * R, ZS = (p.zs || 0) + SZ, fwd2 = dir(p.t - 90), SN0 = [S[0] - ZN * Math.sin(twr) * fwd2[0], S[1] - ZN * Math.sin(twr) * fwd2[1] + dyn, ZN * Math.cos(twr) + SZ], SF0 = [S[0] + ZN * Math.sin(twr) * fwd2[0], S[1] + ZN * Math.sin(twr) * fwd2[1] - dyn, -ZN * Math.cos(twr) + SZ];
    /* p.yaw: il busto gira sul bacino attorno alla verticale (gradi, + = verso il lato vicino); le braccia vanno date con palm, hold3 o arm3 */
    const yw = rig ? (p.yaw || 0) * R : 0, spinV = v => yw ? [v[0] * Math.cos(yw) - v[2] * Math.sin(yw), v[1], v[2] * Math.cos(yw) + v[0] * Math.sin(yw)] : v, spin = v => { if (!yw) return v; const r = spinV([v[0] - H[0], v[1], v[2] || 0]); return [r[0] + H[0], r[1], r[2]]; }, SN = spin(SN0), SF = spin(SF0);   // spalle ruotate dalla torsione del busto
    let E = add(S, UA, p.ua), W = add(E, FA, p.fa);
    let grip = ex.hand ? add(add(E, FA * .84, p.fa), rig ? 6 : 14, p.fa + p.hd) : W;   // polso flesso: l'impugnatura sta poco oltre il polso, nella direzione della mano
    const GZ0 = ex.gz ?? (rig ? (ex.eq === 'bar' ? 40 : ex.eq === 'hb' ? 30 : 30) : (ex.eq === 'bar' ? 27 : 21)), GZ = ex.gz2 !== undefined && p.k !== undefined ? GZ0 + (ex.gz2 - GZ0) * p.k : GZ0, presses = ['lie', 'inc'].includes(ex.st) || (ex.st === 'seat' && p.ua > 120), latW = ex.lat ?? (presses ? 2.1 : 1.0);
    if (ex.eq === 'hb') { W = [150, ex.hby ?? 20]; grip = W;   // sbarra: il gomito va sempre davanti al busto (mai dietro), anche quando la mano e' esattamente sopra la spalla
      const dx = W[0] - S[0], dy = W[1] - S[1], d0 = Math.hypot(dx, dy), d = Math.max(Math.abs(UA - FA) + .5, Math.min(d0, UA + FA - .5)), a0 = (UA*UA - FA*FA + d*d) / (2*d), hh = Math.sqrt(Math.max(0, UA*UA - a0*a0)), ux = dx / d0, uy = dy / d0;
      const c1 = [S[0] + a0*ux - hh*uy, S[1] + a0*uy + hh*ux], c2 = [S[0] + a0*ux + hh*uy, S[1] + a0*uy - hh*ux]; E = c1[0] >= c2[0] ? c1 : c2; }
    const pe = vn([E[0] - S[0], E[1] - S[1], 0]);
    let E3n, W3n, E3f, W3f, g3n, g3f;
    if (ex.eq === 'barh') { E = ik(S, H, UA, FA); W = H; grip = H; E3n = pt3(E, ZN); W3n = pt3(W, ZN); E3f = pt3(E, ZF); W3f = pt3(W, ZF); g3n = pt3(grip, ZN); g3f = pt3(grip, ZF); }
    else {
      W3n = [W[0], W[1] + dyn, GZ + ZS]; g3n = [grip[0], grip[1] + dyn, GZ + ZS];
      let Wf0 = [W[0], W[1] - dyn, -GZ + ZS], gf0 = [grip[0], grip[1] - dyn, -GZ + ZS];
      if (rig && !['hb', 'dip', 'jam'].includes(ex.eq) && ex.sm !== true) {   // la mano non va oltre la lunghezza del braccio: si avvicina alla spalla (due mani sullo stesso attrezzo: insieme)
        const mx = UA + FA - .4, near = (w, g, sh) => { const d = vs(w, sh), l = vl(d); if (l <= mx) return [w, g]; const m = vm(d, mx / l - 1); return [va(w, m), va(g, m)]; };
        const pair = !ex.one && (GZ <= 14 || ex.eq === 'bar' || (ex.eq === 'cable' && !ex.due));
        if (!pair) { [W3n, g3n] = near(W3n, g3n, SN); [Wf0, gf0] = near(Wf0, gf0, SF); }
        else { const mid = vm(va(SN, SF), .5), c = vm(va(W3n, Wf0), .5), dv = vs(mid, c); let t = 0; while (t < .9 && Math.max(vl(vs(va(W3n, vm(dv, t)), SN)), vl(vs(va(Wf0, vm(dv, t)), SF))) > mx) t += .01; if (t > 0) { const m = vm(dv, t); W3n = va(W3n, m); g3n = va(g3n, m); Wf0 = va(Wf0, m); gf0 = va(gf0, m); } }
      }
      E3n = ik3(SN, W3n, UA, FA, [pe[0], pe[1], latW], 'n', pt3(E, ZN + 6 * latW));
      if (ex.one && ex.fhip) { const hz = -(LN + (rig ? 9 : 7)); E3f = [(S[0] + H[0]) / 2 + 2, (S[1] - dyn + H[1]) / 2, ZF - (rig ? 16 : 12) + SZ * .5]; W3f = [H[0], H[1] - 6, hz + SZ * .15]; g3f = g3n; if (rig) E3f = ik3(SF, W3f, UA, FA, [-.25, 0, -1], 'f'); }   /* braccio libero: mano sul fianco, gomito in fuori */
      else if (ex.one) { const So2 = rig ? [SF[0], SF[1]] : [S[0], S[1] - dyn], zf = rig ? SF[2] : ZF + SZ, Ef = add(So2, UA, 5), Wf = add(Ef, FA, 5); E3f = pt3(Ef, zf); W3f = pt3(Wf, zf); g3f = g3n; }
      else { W3f = Wf0; g3f = gf0; E3f = ik3(SF, W3f, UA, FA, [pe[0], pe[1], -latW], 'f', pt3(E, ZF - 6 * latW)); }
    }
    if (ex.arm3) {   /* braccia date in 3D: [direzione spalla→gomito, direzione gomito→polso] (x lungo il busto, y verso il pavimento, z laterale) */
      const off = (b, d, L) => { const n = Math.hypot(d[0], d[1], d[2]) || 1; return [b[0] + d[0] / n * L, b[1] + d[1] / n * L, b[2] + d[2] / n * L]; };
      const A3 = ex.arm3, seq = (v, k = p.k) => Array.isArray(v[0][0]) ? [sl3(v.map(x => x[0]), k), sl3(v.map(x => x[1]), k)] : v;   // una coppia di direzioni, oppure una coppia per fotogramma (arco nello spazio)
      if (A3.n) { const v = seq(A3.n); E3n = off(SN, v[0], UA); W3n = off(E3n, v[1], FA); g3n = W3n; }
      if (A3.f) { const v = A3.f === 'm' || A3.f === 'alt' ? seq(A3.n, A3.f === 'alt' ? 1 - (p.k || 0) : p.k).map(x => [x[0], x[1], -x[2]]) : seq(A3.f); E3f = off(SF, v[0], UA); W3f = off(E3f, v[1], FA); g3f = W3f; }
    }
    /* ex.hand3 = {t: direzioni del pollice, d: direzioni delle dita} del lato vicino, una per fotogramma (coordinate di arm3); l'altro lato segue arm3.f: 'm' specchiato, 'alt' specchiato e in controtempo; fist: pugno chiuso con il pollice fuori */
    if (ex.hold3 && rig) {   // mani ferme rispetto al busto
      const uT = dir(p.t), up3 = [uT[0], uT[1], 0], f3 = [fwd2[0] * Math.cos(twr), fwd2[1] * Math.cos(twr), Math.sin(twr)], o3 = [-fwd2[0] * Math.sin(twr), -fwd2[1] * Math.sin(twr), Math.cos(twr)];
      const at = (v, sg) => spinV(va(va(vm(up3, v[0]), vm(f3, v[1])), vm(o3, v[2] * sg))), So = spin([S[0], S[1], SZ]), h = keyAt(ex.hold3.h, p.k), q3 = keyAt(ex.hold3.p || [.2, .3, 1], p.k);
      W3n = va(So, at(h, 1)); E3n = ik3(SN, W3n, UA, FA, at(q3, 1), 'n'); g3n = W3n; if (!ex.one) { W3f = va(So, at(ex.hold3.hf || h, -1)); E3f = ik3(SF, W3f, UA, FA, at(q3, -1), 'f'); g3f = W3f; }
      grip = [W3n[0], W3n[1]];
    }
    let tipN = ex.hand, tipF = ex.hand && !ex.one, thumb = null;
    let th3 = null;
    if (ex.hand3 && ex.arm3 && rig) {
      const k2 = ex.arm3.f === 'alt' ? 1 - (p.k || 0) : p.k, mz = v => [v[0], v[1], -v[2]], Q = ex.hand3;
      th3 = {R: sl3(Q.t, p.k), L: mz(sl3(Q.t, k2))};
      if (Q.d) { g3n = va(lerp3(E3n, W3n, .84), vm(sl3(Q.d, p.k), 8)); g3f = va(lerp3(E3f, W3f, .84), vm(mz(sl3(Q.d, k2)), 8)); tipN = tipF = true; }
    }
    if (ex.hold3 && ex.hold3.d && rig) {   // direzione delle dita, nelle coordinate del busto (es. mani dietro la testa: verso il centro)
      const uT = dir(p.t), v = keyAt(ex.hold3.d, p.k), at = sg => spinV(vn([uT[0] * v[0] + fwd2[0] * v[1], uT[1] * v[0] + fwd2[1] * v[1], v[2] * sg]));
      thumb = spinV([-uT[0], -uT[1], 0]); g3n = va(lerp3(E3n, W3n, .84), vm(at(1), 8)); tipN = true; if (!ex.one) { g3f = va(lerp3(E3f, W3f, .84), vm(at(-1), 8)); tipF = true; }
    }
    if (ex.palm && rig) {   // palmi piantati: il polso non si muove, il gomito si adatta
      const pm = keyAt(ex.palm, p.k), F2 = FA * .84, pd = dir(ex.pdir ?? 90), pu = vn([pe[0], pe[1], 0]), put = (Sx, sg, key) => {
        const Pw = [pm[0], pm[1], sg * GZ], Ex = ik3(Sx, Pw, UA, F2, [pu[0], pu[1], sg * latW], key), v = vs(Pw, Ex); return [Ex, va(Ex, vm(v, 1 / .84)), [Pw[0] + pd[0] * 8, Pw[1] + pd[1] * 8, Pw[2]]]; };
      if (ex.palmS !== 'f') { [E3n, W3n, g3n] = put(SN, 1, 'n'); tipN = true; }
      if (ex.palmS !== 'n') { [E3f, W3f, g3f] = put(SF, -1, 'f'); tipF = true; }
    }
    benchPrims(P, ex);
    // gamba lontana
    let K2, A2, f2;
    const fl = rig ? (a => { if (!ex.rtoe) return footUpFloor(a, add(a, 25, 74)); const d = angOf(a, ex.rtoe); return add(a, 25, d); }) : (a => add(a, 17, 90));
    const rl = p.rlx ? [p.rlx, p.rly] : ex.rl;
    if (ex.leg2) { K2 = add(H, TH, p.th2); A2 = add(K2, SH, p.sh2); f2 = rig ? footUpFloor(A2, add(A2, 25, p.sh2 + 74 + (p.ft2 || 0))) : add(A2, 17, p.sh2 + 90); }
    else if (ex.rtoe && !rl) { const r = toeLeg(H, ex.rtoe); K2 = add(H, TH, r.th); A2 = add(K2, SH, r.sh); f2 = ex.rtoe; }
    else if (rl) { K2 = ik(H, rl, TH, SH); A2 = rl; f2 = fl(A2); }
    else if (ex.sup) { K2 = add(H, TH, 0); A2 = add(K2, SH, 0); f2 = fl(A2); }
    else { K2 = K; A2 = A; f2 = foot; }
    const amt0 = Math.min(1, Math.abs(p.th) / 80), kz0 = (ex.ko || 0) * amt0, lz = p.lz || 0, planted = rig && ex.ko && ['stand', 'hinge'].includes(ex.st) && !ex.rl && !ex.sup && !ex.leg2 && !ex.legs, stz = ex.stance ?? (ex.ko || 0) * .6;   // ex.stance: quanto stanno larghi i piedi
    leg(B, H, K2, A2, f2, SKF, '#1f2742', (ex.rl || ex.sup || ex.leg2) ? LF : [LF, LF - kz0, LF - kz0 * .6, LF - kz0 * 1.25]);
    if (ex.ref) refPrims(P, ex, {H, S, K, A, K2, A2, straps: ex.cp === 'ankle' ? [pt3(A, ex.sz ?? LN), pt3(A2, -(ex.sz ?? LN))] : ex.eq === 'cable' ? [g3n].concat(ex.one ? [] : [g3f]) : []});
    // braccio lontano
    arm(B, pt3(S, ZF), E3f, W3f, SKF);
    // tronco: bacino (pantaloncini), addome e torace (canotta), collo, testa, capelli
    const mid = lerp3(pt3(H, 0), pt3(S, 0), .5);
    B.push(seg(pt3(H, 0), mid, 10.5, 10.8, SHO, 1.75));
    B.push(seg(mid, pt3(S, 0), 11, 12.4, TOP, 1.62));
    B.push(ell(pt3(H, 0), pt3(S, 0), .78, 13, 11, TOP));
    B.push(seg(pt3(S, ZF - 1), pt3(S, ZN + 1), 7.4, 7.4, TOP));
    B.push(seg(pt3(S, 0), pt3(head, 0), 5.2, 4.6, SK));
    B.push(sph(pt3([head[0] + 1.5, head[1] + 1.5], 0), 10.6, SK));
    B.push(sph(pt3([head[0] - 2.6, head[1] - 2.8], 0), 11.6, HAIR));
    // gamba vicina e braccio vicino
    const amt = Math.min(1, Math.abs(p.th) / 80), kz = (ex.ko || 0) * amt, cx = p.cx || 0, zK = planted ? stz * .5 + Math.max(0, (ex.ko || 0) - stz * .5) * amt : kz, zA = planted ? stz : kz * .6, zT = planted ? stz + (ex.ko || 0) * .6 : kz * 1.25;   /* cx: la gamba vicina si incrocia verso l'altro lato (ginocchio dietro l'altro ginocchio) */
    leg(B, H, K, A, foot, SK, SHO, [LN, LN + kz + cx, LN + kz * .6 + cx, LN + kz * 1.25 + cx]);
    arm(B, pt3(S, ZN), E3n, W3n, SK);
    if (ex.hand) B.push(seg(W3n, g3n, 3.6, 3.2, SK));
    // attrezzi
    const g1 = g3n, g2 = ex.one ? g3n : g3f;
    if (ex.eq === 'cable' && ex.an && !ex.ref) {
      const an = Array.isArray(ex.an[0]) ? ex.an[0] : ex.an;
      if (ex.cp === 'ankle') { cableTo(P, pt3(A, LN), an, tzSide(an, 1)); P.push(cyl(pt3(A, LN - 4), pt3(A, LN + 4), 6.6, BLK)); }
      else if (ex.one) cableTo(P, g1, an, tzSide(an, 1));
      else if (ex.tzf !== undefined) { const m = [(g1[0] + g2[0]) / 2, (g1[1] + g2[1]) / 2, (g1[2] + g2[2]) / 2]; cableTo(P, m, an, ex.tzf); P.push(cyl(g1, g2, 1.4, BLK)); }   // una sola torre di lato (woodchop, Pallof): le due mani sulla stessa maniglia
      else { const zs = sg => ex.tzs !== undefined ? ex.tzs * sg : tzSide(an, sg); cableTo(P, g1, an, zs(1)); cableTo(P, g2, an, zs(-1)); if (!ex.due) P.push(cyl(g1, g2, 1.4, BLK)); }   // due cavi = una maniglia per mano, niente barra tra le mani; ex.tzs = torri ai lati anche con le pulegge alte (chest press dall'alto)
    } else if (ex.eq === 'jam' && ex.an) {
      const pv = pt3(ex.an, 0);
      [ZN, ex.one ? null : ZF].forEach(z => { if (z === null) return; P.push(cyl(pt3(ex.an, z * 1.6), pt3(grip, z), 3.6, TW), sph(pt3(ex.an, z * 1.6), 6.5, '#8d99b3')); });
      P.push(cyl(pt3(ex.an, -40), pt3(ex.an, 40), 2.6, TW));
      P.push(cyl(pt3(grip, ZN - 6), pt3(grip, ZN + 6), 8.5, BLK), cyl(pt3(grip, ZN - 7), pt3(grip, ZN - 5), 9.4, '#6b7693'));
    } else if (ex.eq === 'bar' || ex.eq === 'barh') {
      const gw = Math.max(GZ, rig ? 40 : 27); P.push(cyl(pt3(grip, -gw - 26), pt3(grip, gw + 26), 2.4, STEEL));
      [[-gw - 24, -gw - 17], [gw + 17, gw + 24]].forEach(([z0, z1]) => { P.push(cyl(pt3(grip, z0), pt3(grip, z1), 12.5, BLK), cyl(pt3(grip, z0 - .3), pt3(grip, z1 + .3), 4.5, '#5b6580')); });
      if (ex.sm) { // Smith machine: due binari verticali, la barra scorre su carrelli
        const rx = ex._rx !== undefined ? ex._rx : grip[0], zs = [-gw - 34, gw + 34];   /* binari fermi: posizione fissata all'avvio dell'esercizio, non seguono la barra */
        zs.forEach(z => { P.push(cyl(pt3([rx, FLOOR], z), pt3([rx, FLOOR - 285], z), 3.4, TW), cyl(pt3([rx - 7, FLOOR], z), pt3([rx + 7, FLOOR], z), 5, BLK), cyl(pt3(grip, z > 0 ? gw + 26 : -gw - 26), pt3([rx, grip[1]], z), 3, TW), cyl(pt3([rx, grip[1] - 7], z), pt3([rx, grip[1] + 7], z), 6, BLK)); });
        P.push(cyl(pt3([rx, FLOOR - 285], zs[0]), pt3([rx, FLOOR - 285], zs[1]), 3.4, TW));
      }
    } else if (ex.eq === 'db') {
      const zs = ex.one ? [ZN] : [ZN, ZF];
      if (ex.dbn) {   // ex.dbn: manubri paralleli al busto e affiancati (presa neutra, squeeze press): l'asse e' perpendicolare all'avambraccio, nel piano laterale
        const u = [Math.sin((p.fa + 90) * R), Math.cos((p.fa + 90) * R)], at0 = (g, k) => [g[0] + u[0] * k, g[1] + u[1] * k];
        zs.forEach(zz => { const g = zz === ZN ? g3n : g3f, z = g[2], at = k => at0(g, k); P.push(cyl(pt3(at(-9), z), pt3(at(9), z), 2.2, STEEL), cyl(pt3(at(-11), z), pt3(at(-5), z), 7.4, BLK), cyl(pt3(at(5), z), pt3(at(11), z), 7.4, BLK)); });
      } else if (ex.dba !== undefined || ex.dbrot) {   // ex.dba: manubrio inclinato (gradi): 0 = di traverso (presa supina), 90 = come dbn (martello); 45 = presa a 45°, estremita' esterna piu' alta. ex.dbrot: angolo per fotogramma (p.dbr, prono-supinazione: 0 supina, 90 martello, 180 prona). ex.dbh: il manubrio segue anche la flessione del polso
        const fa2 = p.fa + (ex.dbh ? p.hd || 0 : 0), u = [Math.sin((fa2 + 90) * R), Math.cos((fa2 + 90) * R)], a = (ex.dbrot ? p.dbr : ex.dba) * R;
        zs.forEach(zz => { const g = zz === ZN ? g3n : g3f, z = g[2], sz = zz === ZN ? 1 : -1, at = k => [g[0] + u[0] * Math.sin(a) * k, g[1] + u[1] * Math.sin(a) * k, z + sz * Math.cos(a) * k];
          P.push(cyl(at(-9), at(9), 2.2, STEEL), cyl(at(-11), at(-5), 7.4, BLK), cyl(at(5), at(11), 7.4, BLK)); });
      } else zs.forEach(zz => { const g = zz === ZN ? g3n : g3f, z = g[2]; P.push(cyl(pt3(g, z - 9), pt3(g, z + 9), 2.2, STEEL), cyl(pt3(g, z - 11), pt3(g, z - 5), 7.4, BLK), cyl(pt3(g, z + 5), pt3(g, z + 11), 7.4, BLK)); });
    } else if (ex.eq === 'hb') {
      const by = ex.hby ?? 20; P.push(cyl(pt3([150, by], -62), pt3([150, by], 62), 3, STEEL), cyl(pt3([150, by], -62), pt3([150, FLOOR], -62), 4, TW), cyl(pt3([150, by], 62), pt3([150, FLOOR], 62), 4, TW));
    } else if (ex.eq === 'dip') {   // parallele per i dip: due barre all'altezza delle mani, ai lati del corpo
      const y = ex.dipY || 131; [-GZ, GZ].forEach(z => { P.push(cyl(pt3([112, y], z), pt3([196, y], z), 2.6, STEEL), cyl(pt3([120, y], z), pt3([120, FLOOR], z), 3.2, TW), cyl(pt3([188, y], z), pt3([188, FLOOR], z), 3.2, TW)); });
    } else if (ex.eq === 'pad') {
      P.push(cyl(pt3(A, LN - 14), pt3(A, LN + 14), 6.5, BLK));
    }
    const tilt = Math.abs((((p.t % 360) + 360) % 360) - 180);
    if (rig && !window.FIG3_ICON && !ex.ref && !ex.str && tilt > 5 && tilt < 80) {   // guida: verticale + asse del busto + arco dell'angolo, accanto al corpo
      // su panca inclinata il riferimento e' l'orizzontale (l'angolo mostrato e' quello della panca, es. 30°); in piedi e' la verticale
      const GZ2 = 48, ORG = '#ff6b35', ref = ex.st === 'inc' ? 270 : 180; P.push(cyl(pt3(H, GZ2), pt3(add(H, 78, ref), GZ2), .8, ORG));
      P.push(cyl(pt3(H, GZ2), pt3(add(H, 78, p.t), GZ2), 1.1, ORG));
      let prev = add(H, 54, ref); for (let i = 1; i <= 10; i++) { const a = ref + (p.t - ref) * i / 10, pt = add(H, 54, a); P.push(cyl(pt3(prev, GZ2), pt3(pt, GZ2), .8, ORG)); prev = pt; }
      P.tilt = ex.st === 'inc' ? Math.round(Math.abs(270 - p.t)) : Math.round(tilt);
    }
    P.tiltAll = Math.round(tilt); P.st = ex.st;
    P.gp = ex.cp === 'ankle' ? pt3(A, LN) : (ex.one ? g3n : [g3n[0], g3n[1], 0]);
    if (rig) {
      const fT = Wv(...fw2(p.t - 90)).applyAxisAngle(Wv(0, 1, 0), -yw), up = W3(spin(pt3(S, SZ))).sub(W3(pt3(H, 0))).normalize(), fwd = a => Wv(...fw2(a + 90));
      const fS = (Sx, Ex, Wx, fb) => bendFront(W3(Sx), W3(Ex), W3(Wx), fb);
      const aimF = (a, b) => { const d = W3(b).sub(W3(a)).normalize(); return Wv(-d.y, d.x, 0); };
      const thF = Wv(...fw2(p.th + 90)), shF = Wv(...fw2(p.sh + 90)), up0 = Wv(0, 1, 0), thF2 = Wv(...fw2(angOf(H, K2) + 90)), shF2 = Wv(...fw2(angOf(K2, A2) + 90));
      const sFar = ex.one ? 5 : p.ua, fFar = ex.one ? 5 : p.fa;
      const far1 = ex.rl || ex.sup || ex.leg2 || ex.rtoe;
      const J = {H: W3(pt3(H, 0)), S: W3(spin(pt3(S, SZ))), up, front: fT, Pm: Pm2 ? W3(spin(pt3(Pm2, 0))) : null, frontCh: p.tw ? fT.clone().applyAxisAngle(up, -twr) : null,
        sh: {R: W3(SN), L: W3(SF)}, el: {R: W3(E3n), L: W3(E3f)}, wr: {R: W3(W3n), L: W3(W3f)},
        armF: {R: fS(SN, E3n, W3n, fwd(p.ua)), L: fS(SF, E3f, W3f, fwd(sFar))},
        presa: ex.presa, psr: ex.dbrot ? p.dbr : undefined,
        hip: {R: W3(pt3(H, LN)), L: W3(pt3(H, LF))}, kn: {R: W3(pt3(K, LN + zK + lz + cx)), L: W3(pt3(K2, (far1 ? LF : LF - zK) + lz))}, an: {R: W3(pt3(A, LN + zA + lz * 1.3 + cx)), L: W3(pt3(A2, (far1 ? LF : LF - zA) + lz * 1.3))},
        toe: {R: W3(pt3(foot, LN + zT + lz * 1.3 + cx)), L: W3(pt3(f2, (far1 ? LF : LF - zT) + lz * 1.3))}, legF: {R: thF, L: far1 ? thF2 : thF}, legFL: {R: shF, L: far1 ? shF2 : shF},
        footUp: {R: aimF(A, foot), L: aimF(A2, f2)}};
      const holds = ['bar', 'db', 'jam', 'hb', 'dip'].includes(ex.eq) || (ex.eq === 'cable' && ex.cp !== 'ankle');
      if (holds) { J.obj = {R: W3(g3n)}; if (!ex.one) J.obj.L = W3(g3f); }
      if (tipN || tipF) { J.tip = {}; if (tipN) J.tip.R = W3(g3n); if (tipF) J.tip.L = W3(g3f); } if (th3) { J.thumb = {R: Wv(th3.R[0], -th3.R[1], th3.R[2]), L: Wv(th3.L[0], -th3.L[1], th3.L[2])}; J.thumbF = true; J.fist = !!ex.hand3.fist; }
      if (thumb) J.thumb = {R: Wv(thumb[0], -thumb[1], thumb[2]), L: Wv(thumb[0], -thumb[1], thumb[2])};   // polso flesso/esteso: la mano punta verso l'impugnatura (o sta appoggiata di palmo)
      if (ex.ko && !ex.g3) [['R', 1], ['L', -1]].forEach(([sd, sg]) => { if (sd === 'L' && far1) return; const hp = [H[0], H[1], sg * LN], a3 = [A[0], A[1], sg * (LN + zA) + lz * 1.3], md = vm(va(hp, a3), .5), pl = vs([K[0], K[1], sg * (LN + zK) + lz], md); if (vl(pl) > 2) J.kn[sd] = W3(ik3(hp, a3, TH, SH, pl)); });
      ['R', 'L'].forEach((sd, i) => {   // mano libera che arriva a terra: si appoggia di palmo, le dita non entrano nel pavimento
        if ((J.obj && J.obj[sd]) || (J.tip && J.tip[sd])) return; const w = J.el[sd].clone().lerp(J.wr[sd], .84), u = J.wr[sd].clone().sub(J.el[sd]).normalize(); if (w.y + u.y * .216 > .012 || w.y < .012) return;
        const dy = .012 - w.y, h = Math.sqrt(Math.max(0, .216 * .216 - dy * dy)), f = Wv(u.x, 0, u.z); if (f.length() < .12) f.add(Wv(.25, 0, 0)); f.normalize(); J.tip = J.tip || {}; J.tip[sd] = w.clone().add(Wv(f.x * h, dy, f.z * h)); });
      if (ex.g3) {   // gambe in 3D: caviglia, lato del ginocchio e direzione del piede
        const leg3 = (g, sg, sd) => { const hp = [H[0], H[1], sg * LN], m = v => [v[0], v[1], v[2] * (ex.g3.f === 'm' && sd === 'L' ? -1 : 1)], a = m(keyAt(g.a, p.k)), pl = m(sl3([].concat(Array.isArray(g.p[0]) ? g.p : [g.p]), p.k)), w = m(sl3([].concat(Array.isArray(g.w[0]) ? g.w : [g.w]), p.k));
          const k3 = ik3(hp, a, TH, SH, pl), dl = vs(a, hp), a2 = vl(dl) > TH + SH - .5 ? va(hp, vm(vn(dl), TH + SH - .5)) : a, u = vn(vs(k3, hp)), v = vn(vs(a2, k3)), pr = (x, ax) => vs(x, vm(ax, vd(x, ax))), V = x => Wv(x[0], -x[1], x[2]);
          const n1 = pr(vm(v, -1), u), n2 = pr(u, v), fb = pr(pl, u); J.hip[sd] = W3(hp); J.kn[sd] = W3(k3); J.an[sd] = W3(a2); J.toe[sd] = W3(va(a2, vm(w, FOOT)));
          J.legF[sd] = V(vn(vl(n1) > .12 ? n1 : fb)); J.legFL[sd] = V(vn(vl(n2) > .12 ? n2 : pr(pl, v))); J.footUp[sd] = V(vn(pr(vm(v, -1), w))); };
        if (ex.g3.n) leg3(ex.g3.n, 1, 'R'); if (ex.g3.f) leg3(ex.g3.f === 'm' ? ex.g3.n : ex.g3.f, -1, 'L');
      }
      if (p.roll) {   /* rotazione di tutto il corpo attorno all'asse bacino→spalle (es. plank laterale: 90° = sdraiato sul fianco) */
        const r = p.roll * R, ax = J.up.clone(), O = J.H.clone(), rp = v => v ? v.sub(O).applyAxisAngle(ax, r).add(O) : v, rd = v => v ? v.applyAxisAngle(ax, r) : v;
        J.S = rp(J.S); J.Pm = rp(J.Pm); J.front = rd(J.front); J.frontCh = rd(J.frontCh);
        ['sh', 'el', 'wr', 'hip', 'kn', 'an', 'toe', 'obj', 'tip'].forEach(k => { if (J[k]) ['R', 'L'].forEach(s => { if (J[k][s]) J[k][s] = rp(J[k][s]); }); });
        ['armF', 'legF', 'legFL', 'footUp'].forEach(k => ['R', 'L'].forEach(s => { if (J[k] && J[k][s]) J[k][s] = rd(J[k][s]); }));
      }
      if (p.pitch) {   /* inclinazione del corpo intero attorno all'asse laterale passante per il bacino (es. plank laterale: spalle più alte dei piedi) */
        const r = p.pitch * R, ax = Wv(0, 0, 1), O = J.H.clone(), rp = v => v ? v.sub(O).applyAxisAngle(ax, r).add(O) : v, rd = v => v ? v.applyAxisAngle(ax, r) : v;
        J.S = rp(J.S); J.Pm = rp(J.Pm); J.up = rd(J.up); J.front = rd(J.front); J.frontCh = rd(J.frontCh);
        ['sh', 'el', 'wr', 'hip', 'kn', 'an', 'toe', 'obj', 'tip'].forEach(k => { if (J[k]) ['R', 'L'].forEach(s => { if (J[k][s]) J[k][s] = rp(J[k][s]); }); });
        ['armF', 'legF', 'legFL', 'footUp'].forEach(k => ['R', 'L'].forEach(s => { if (J[k] && J[k][s]) J[k][s] = rd(J[k][s]); }));
      }
      if (p.nk || p.nkl || p.nkr) {   /* collo: la testa si piega in avanti, di lato o ruota (stretching del collo) */
        const lat = J.up.clone().cross(J.front).normalize(), nu = J.up.clone().applyAxisAngle(lat, (p.nk || 0) * R).applyAxisAngle(J.front, (p.nkl || 0) * R);
        J.neckUp = nu.normalize(); J.headFront = (J.frontCh || J.front).clone().applyAxisAngle(lat, (p.nk || 0) * R).applyAxisAngle(nu, (p.nkr || 0) * R);
      }
      P.J = J;
    }
    if (p.showM && !rig) {
      const m = musOf(ex), fwT = [...dir(p.t - 90), 0], fwD = th => [...dir(th + 90), 0];
      torsoMus(P, m, {H: pt3(H, 0), S: pt3(S, 0), fwd: fwT, lat: [0, 0, 1], dz: ZN});
      limbsMus(P, m,
        [{S: pt3(S, ZN), E: E3n, W: W3n, fwd: fwD(p.ua), ffwd: fwD(p.fa)}, {S: pt3(S, ZF), E: E3f, W: W3f, fwd: fwD(ex.one ? 5 : p.ua), ffwd: fwD(ex.one ? 5 : p.fa)}],
        [{H: pt3(H, LN), K: pt3(K, LN), A: pt3(A, LN), fwd: fwD(p.th), sfwd: fwD(p.sh)}, {H: pt3(H, LF), K: pt3(K2, LF), A: pt3(A2, LF), fwd: fwD(ex.rl || ex.sup ? 0 : p.th), sfwd: fwD(ex.rl || ex.sup ? 0 : p.sh)}]);
    }
    return P;
  }

  function geoFront(ex, p, rig) {
    const P = [], B = rig ? [] : P, seatF = ex.st === 'seat', sy = seatF ? (rig ? 107 : 114) : 62, hy = sy + 58, cx = 150, SW = rig ? 25 : 27, HW = rig ? 14 : 10;
    const Ls = [cx - SW, sy + 4], Rs = [cx + SW, sy + 4];
    const armF = (S, sg, ua, fa) => { const E = [S[0] + sg*UA*Math.sin(ua*R), S[1] + UA*Math.cos(ua*R)]; return {E, W: [E[0] + sg*FA*Math.sin(fa*R), E[1] + FA*Math.cos(fa*R)]}; };
    const rA = armF(Rs, 1, p.ua, p.fa), lA = ex.one ? armF(Ls, -1, 5, 5) : armF(Ls, -1, p.ua, p.fa);
    // ex.hs = {a, b, r}: la mano si muove su un arco di sfera attorno alla spalla (direzione a -> b, vettori relativi alla spalla destra, x>0 = verso l'esterno), quindi il gomito resta sempre alla stessa flessione
    const hsp = ex.hs && rig && p.k !== undefined ? (() => { const n = v => { const l = Math.hypot(...v); return v.map(c => c / l); }, a = n(ex.hs.a), b = n(ex.hs.b), k = p.k, dt = Math.max(-1, Math.min(1, a[0]*b[0] + a[1]*b[1] + a[2]*b[2])), om = Math.acos(dt), so = Math.sin(om) || 1;
      const w0 = Math.sin((1 - k) * om) / so, w1 = Math.sin(k * om) / so, d = [0, 1, 2].map(i => w0 * a[i] + w1 * b[i]), r = ex.hs.r || 71;
      const hp = (S, sg) => [S[0] + sg * r * d[0], S[1] + r * d[1], r * d[2]]; return {R: hp(Rs, 1), L: hp(Ls, -1)}; })() : null;
    if (hsp) { rA.W = [hsp.R[0], hsp.R[1]]; if (!ex.one) lA.W = [hsp.L[0], hsp.L[1]]; }
    // ex.he = {a, b}: il gomito resta fermo (angolo ua) e la mano percorre un arco attorno al gomito, con profondita' (x>0 esterno, y giu', z avanti)
    const hep = ex.he && rig && p.k !== undefined ? (() => { const n = v => { const l = Math.hypot(...v); return v.map(c => c / l); }, a = n(ex.he.a), b = n(ex.he.b), k = p.k, dt = Math.max(-1, Math.min(1, a[0]*b[0] + a[1]*b[1] + a[2]*b[2])), om = Math.acos(dt), so = Math.sin(om) || 1;
      const w0 = Math.sin((1 - k) * om) / so, w1 = Math.sin(k * om) / so, d = [0, 1, 2].map(i => w0 * a[i] + w1 * b[i]);
      const hp = (A, sg) => ({E: [A.E[0], A.E[1], 0], W: [A.E[0] + sg * FA * d[0], A.E[1] + FA * d[1], FA * d[2]]}); return {R: hp(rA, 1), L: hp(lA, -1)}; })() : null;
    // mani con profondità reale (croci, alzate posteriori, upright row, lat): il gomito si piega con IK 3D e le mani passano DAVANTI al corpo
    const hz = ex.hz || [0, 0];
    const hand3 = (A, S, sg) => {
      const xh = Math.abs(A.W[0] - cx), t = Math.max(0, Math.min(1, (SW + 12 - xh) / (SW + 12))), z = hsp ? hsp.R[2] : hz[0] + hz[1] * t;
      const Wp = [A.W[0], A.W[1], z]; return {E: ik3([S[0], S[1], 0], Wp, UA, FA, ex.pole ? [sg * ex.pole[0], ex.pole[1], ex.pole[2]] : [sg, .55, -.25], 'F' + sg, [A.E[0], A.E[1], z * .5 - 6]), W: Wp};
    };
    const R3 = hep ? hep.R : (ex.hz || hsp) && rig ? hand3(rA, Rs, 1) : {E: [rA.E[0], rA.E[1], 0], W: [rA.W[0], rA.W[1], 0]};
    const L3 = ex.one ? {E: [lA.E[0], lA.E[1], 0], W: [lA.W[0], lA.W[1], 0]} : hep ? hep.L : ((ex.hz || hsp) && rig ? hand3(lA, Ls, -1) : {E: [lA.E[0], lA.E[1], 0], W: [lA.W[0], lA.W[1], 0]});
    let rAnk = [cx + 14, hy + 104];
    const frontLeg = (hip, knee, ank, toe, col) => { leg(P, hip, knee, ank, toe, col, SHO, 0); };
    if (seatF) {
      P.push(box(pt3([cx - 46, hy + 7], 0), pt3([cx + 46, hy + 7], 0), 9, 44, '#232b42'));
      P.push(cyl(pt3([cx - 30, hy + 12], 0), pt3([cx - 30, FLOOR], 0), 3, '#3b4668'), cyl(pt3([cx + 30, hy + 12], 0), pt3([cx + 30, FLOOR], 0), 3, '#3b4668'));
      leg(B, [cx - 14, hy, 0], [cx - 18, hy + 14, 26], [cx - 26, FLOOR - 2, 40], [cx - 26, FLOOR - 2, 56], SK, SHO, 0);
      leg(B, [cx + 14, hy, 0], [cx + 18, hy + 14, 26], [cx + 26, FLOOR - 2, 40], [cx + 26, FLOOR - 2, 56], SK, SHO, 0);
      rAnk = [cx + 26, FLOOR - 2];
    } else if (ex.legs) {
      const hip = [cx + 10, hy], a = add(hip, rig ? 94 : 104, p.ab), km = [(hip[0] + a[0]) / 2, (hip[1] + a[1]) / 2];
      const lz = -(ex.lb || 0) * Math.min(1, Math.abs(p.ab) / 35);
      leg(B, [cx - 10, hy, 0], [cx - 12, hy + 52, 0], [cx - 14, FLOOR - 2, 0], [cx - 14, FLOOR - 2, 17], SK, SHO, 0);
      leg(B, [hip[0], hip[1], 0], [km[0], km[1], lz * .45], [a[0], a[1], lz], [a[0], a[1], lz + 17], SK, SHO, 0); rAnk = [a[0], a[1], lz];
    } else {
      leg(B, [cx - 10, hy, 0], [cx - 18, hy + 52, 0], [cx - 26, FLOOR - 2, 0], [cx - 26, FLOOR - 2, 17], SK, SHO, 0);
      leg(B, [cx + 10, hy, 0], [cx + 18, hy + 52, 0], [cx + 26, FLOOR - 2, 0], [cx + 26, FLOOR - 2, 17], SK, SHO, 0);
    }
    const hc = [cx, hy, 0], sc = [cx, sy + 2, 0], md = lerp3(hc, sc, .5);
    B.push(seg(hc, md, 15, 14, SHO, .62));
    B.push(seg(md, sc, 14.5, 22, TOP, .58));
    B.push(seg([cx - 25, sy + 3, 0], [cx + 25, sy + 3, 0], 8.6, 8.6, TOP));
    B.push(seg(sc, [cx, sy - 8, 0], 5.4, 4.8, SK));
    B.push(sph([cx, sy - 21, 1], 10.8, SK), sph([cx, sy - 24, -2.5], 11.7, HAIR));
    arm(B, [Ls[0], Ls[1], 0], [lA.E[0], lA.E[1], 0], [lA.W[0], lA.W[1], 0], ex.one ? SKF : SK);
    arm(B, [Rs[0], Rs[1], 0], [rA.E[0], rA.E[1], 0], [rA.W[0], rA.W[1], 0], SK);
    const an = ex.an || [], wr = R3.W, wl = L3.W;
    if (ex.bar) {
      P.push(cyl(wl, wr, 2.8, STEEL)); const m = [(wl[0] + wr[0]) / 2, (wl[1] + wr[1]) / 2, (wl[2] + wr[2]) / 2]; cableTo(P, m, an[0], 78);
      if (seatF) { P.push(cyl([cx - 34, hy - 8, 20], [cx + 34, hy - 8, 20], 7.5, BLK)); P.push(cyl([cx - 30, hy - 8, 20], [cx - 30, hy + 7, 4], 2.5, TW), cyl([cx + 30, hy - 8, 20], [cx + 30, hy + 7, 4], 2.5, TW)); }
    } else if (ex.eq === 'cable') {
      const rg = ex.cp === 'ankle' ? (rAnk.length > 2 ? rAnk : pt3(rAnk, 0)) : wr;
      if (an.length === 1) cableTo(P, rg, an[0], ex.tzf ?? (Math.abs(an[0][0] - 150) < 40 ? 78 : 0));
      else if (ex.cross) { cableTo(P, wr, an[0], ex.tzf ?? 0); cableTo(P, wl, an[1], ex.tzf ?? 0); }
      else { cableTo(P, wl, an[0], 0); cableTo(P, wr, an[1], 0); }
    } else if (ex.eq === 'db') {
      (ex.one ? [wr] : [wr, wl]).forEach(w => { const z = w[2] || 0; P.push(cyl([w[0], w[1], z - 9], [w[0], w[1], z + 9], 2.2, STEEL), cyl([w[0], w[1], z - 11], [w[0], w[1], z - 5], 7.4, BLK), cyl([w[0], w[1], z + 5], [w[0], w[1], z + 11], 7.4, BLK)); });
    }
    P.gp = ex.cp === 'ankle' ? (rAnk.length > 2 ? rAnk : pt3(rAnk, 0)) : (ex.bar ? [(wl[0] + wr[0]) / 2, (wl[1] + wr[1]) / 2, (wl[2] + wr[2]) / 2] : wr);
    if (!ex.one && !ex.bar && ex.cp !== 'ankle') P.gp2 = wl;
    if (rig) {
      const Fz = Wv(0, 0, 1), up0 = Wv(0, 1, 0), p3 = (x, y, z) => W3([x, y, z || 0]);
      const fa = (S, E, Wr) => bendFront(p3(...S), p3(...E), p3(...Wr), Fz);
      const toe = (a, dz) => p3(a[0], a[1] + 7, (a[2] || 0) + dz);
      let hipL, hipR, knL, knR, anL, anR, tL, tR;
      hipL = [cx + HW, hy, 0]; hipR = [cx - HW, hy, 0];
      if (seatF) { knL = [cx + 18, hy, 46]; knR = [cx - 18, hy, 46]; anL = [cx + 22, hy + SH, 46]; anR = [cx - 22, hy + SH, 46]; }
      else if (ex.legs) { const lz2 = -(ex.lb || 0) * Math.min(1, Math.abs(p.ab) / 35); anL = add(hipL, TH + SH, p.ab).concat(lz2); knL = [(hipL[0] + anL[0]) / 2, (hipL[1] + anL[1]) / 2, lz2 * .45]; knR = [cx - 19, hy + TH, 0]; anR = [cx - 26, hy + TH + SH, 0]; }
      else { knL = [cx + 19, hy + TH, 0]; knR = [cx - 19, hy + TH, 0]; anL = [cx + 26, hy + TH + SH, 0]; anR = [cx - 26, hy + TH + SH, 0]; }
      if (!anL[2] && anL[2] !== 0) anL[2] = 0;
      const J = {H: p3(cx, hy, 0), S: p3(cx, sy + 4, 0), up: up0, front: Fz,
        sh: {L: p3(Rs[0], Rs[1], 0), R: p3(Ls[0], Ls[1], 0)}, el: {L: p3(...R3.E), R: p3(...L3.E)}, wr: {L: p3(...R3.W), R: p3(...L3.W)},
        armF: {L: fa([Rs[0], Rs[1], 0], R3.E, R3.W), R: fa([Ls[0], Ls[1], 0], L3.E, L3.W)},
        presa: ex.presa,
        hip: {L: p3(...hipL), R: p3(...hipR)}, kn: {L: p3(...knL), R: p3(...knR)}, an: {L: p3(...anL), R: p3(...anR)},
        toe: {L: toe(anL, 25), R: toe(anR, 25)}, legF: {L: Fz, R: Fz}, footUp: {L: up0, R: up0}};
      if (seatF) { J.legF = {L: Wv(0, 1, 0), R: Wv(0, 1, 0)}; }
      if (['bar', 'db', 'jam'].includes(ex.eq) || ex.bar || (ex.eq === 'cable' && ex.cp !== 'ankle')) { J.obj = {L: p3(...R3.W)}; if (!ex.one) J.obj.R = p3(...L3.W); }
      P.J = J;
    }
    if (p.showM && !rig) {
      const m = musOf(ex), F = [0, 0, 1], Z = v => [v[0], v[1], 0];
      torsoMus(P, m, {H: [cx, hy, 0], S: [cx, sy + 2, 0], fwd: F, lat: [1, 0, 0], dz: 26});
      limbsMus(P, m,
        [{S: [Rs[0], Rs[1], 0], E: [rA.E[0], rA.E[1], 0], W: [rA.W[0], rA.W[1], 0], fwd: F}, {S: [Ls[0], Ls[1], 0], E: [lA.E[0], lA.E[1], 0], W: [lA.W[0], lA.W[1], 0], fwd: F}],
        [{H: [cx + 10, hy, 0], K: [cx + 18, hy + 52, 0], A: [cx + 26, FLOOR - 2, 0], fwd: F}, {H: [cx - 10, hy, 0], K: [cx - 18, hy + 52, 0], A: [cx - 26, FLOOR - 2, 0], fwd: F}]);
    }
    return P;
  }
  const geo = (ex, p, rig) => ex.v === 'f' ? geoFront(ex, p, rig) : geoSide(ex, p, rig);
  // punto su cui inquadrare all'inizio: il primo gruppo muscolare che lavora, ricavato dalle articolazioni posate
  function focusOf(groups, J) {
    const g = groups[0]; if (!g || !J) return null; const mid = (a, b, t) => a.clone().lerp(b, t === undefined ? .5 : t);
    const R = s => J[s].R, up = J.up;
    switch (g) {
      case 'pecs': return mid(J.sh.L, J.sh.R).addScaledVector(up, -.12);
      case 'abs': case 'obliques': return mid(J.H, J.S, .45);
      case 'delts': return R('sh');
      case 'biceps': case 'triceps': return mid(R('sh'), R('el'));
      case 'forearms': return mid(R('el'), R('wr'));
      case 'traps': return J.S.clone().addScaledVector(up, .08);
      case 'lats': case 'lowerback': return mid(J.H, J.S, .6);
      case 'glutes': return J.H.clone();
      case 'quads': case 'hams': case 'adductors': return mid(R('hip'), R('kn'));
      case 'calves': return mid(R('kn'), R('an'));
      default: return J.S.clone();
    }
  }

  /* ---- rendering three.js ---- */
  let active = null;
  const S3 = 100;
  function destroy(o) {
    if (!o) return; o.dead = true; cancelAnimationFrame(o.raf);
    try { if (o.rig) o.rig.dispose(); o.renderer.dispose(); o.renderer.forceContextLoss(); } catch (e) {}
  }
  const mats = {};
  const matM = () => new THREE.MeshStandardMaterial({color: 0xd6121f, emissive: 0xff1030, emissiveIntensity: .55, roughness: .5, transparent: true, opacity: .6, depthWrite: false});
  const mat = col => mats[col] || (mats[col] = new THREE.MeshStandardMaterial({color: col, roughness: .55, metalness: .08}));

  function mount(el, ex, fallback) {
    ikReset();
    if (!window.THREE) return fallback(el, ex);
    destroy(active);
    let renderer;
    try {
      const cv = document.createElement('canvas');
      renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true});
    } catch (e) { return fallback(el, ex); }
    el.innerHTML = '<div class="stage"><span class="hint3d">trascina per ruotare</span></div><div class="figcap"></div><div class="figbtns"><button data-k="0">1 Partenza</button><button data-k="1">2 Arrivo</button><button data-k="a" class="on">▶ Animazione</button></div><div class="figbtns"><button data-k="m" class="on mbtn">● Muscoli</button><button data-k="t" class="on tbtn">↗ Traiettoria</button></div><div class="figbtns views"><button data-w="s" class="on">Di lato</button><button data-w="f">Di fronte</button><button data-w="q">3/4</button><button data-w="b">Dietro</button><button data-w="r">⟳ Ruota</button></div><div class="legend3d"></div>';
    { const tag = document.createElement('div'); tag.className = 'figtag'; const mus = (ex.m || '').split(/[,;(]/)[0].trim(); tag.innerHTML = '<b>' + esc3(mus) + '</b>' + (el.dataset.sr ? '<span>' + esc3(el.dataset.sr) + '</span>' : ''); el.querySelector('.stage').appendChild(tag); }
    const stage = el.querySelector('.stage'); stage.prepend(renderer.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 50);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // studio: luce chiave calda, riempimento freddo, controluce, pavimento scuro con ombra morbida
    const lu = ex.cam && ex.cam.luce || 1;   // visto dall'alto il busto prono prende tutta la luce: si abbassa
    scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3142, .6 * lu));
    const dl = new THREE.DirectionalLight(0xfff4e6, 1.15 * lu); dl.position.set(2.4, 5, 3.2); dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048);
    Object.assign(dl.shadow.camera, {left: -2.6, right: 2.6, top: 3, bottom: -2, near: .5, far: 14}); dl.shadow.bias = -.0006; dl.shadow.radius = 4; scene.add(dl);
    const dl2 = new THREE.DirectionalLight(0xa9bdff, .35); dl2.position.set(-3, 2, -2); scene.add(dl2);
    const dl3 = new THREE.DirectionalLight(0xffffff, .55 * lu * lu); dl3.position.set(0, 3.5, -4); scene.add(dl3);   // controluce: stacca il manichino dallo sfondo
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.0, 64), new THREE.MeshStandardMaterial({color: 0x303850, roughness: .92}));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -.005; floor.receiveShadow = true; scene.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.97, 2.0, 64), new THREE.MeshBasicMaterial({color: 0xff6b35, transparent: true, opacity: .55})); ring.rotation.x = -Math.PI / 2; scene.add(ring);
    const mM = matM(), mF = new THREE.MeshBasicMaterial({color: 0xff9aa2, transparent: true, opacity: .95}), mW = new THREE.MeshStandardMaterial({color: 0xa9b3c6, roughness: .9, transparent: true, opacity: .3, depthWrite: false});
    const cylG = {}; const gCylR = rr => { const k = Math.round(rr * 20); return cylG[k] || (cylG[k] = new THREE.CylinderGeometry(k / 20, 1, 1, 16)); };
    const gSph = new THREE.SphereGeometry(1, 16, 12), gBox = new THREE.BoxGeometry(1, 1, 1);
    const group = new THREE.Group(); scene.add(group); const pool = [];
    let pose = null, rigInst = null;
    const trail = new THREE.Group(); scene.add(trail);
    if (window.FIG3_ICON) { floor.visible = false; ring.visible = false; trail.visible = false; }
    if (ex.str || ex.notrail) trail.visible = false;   // stretching e sequenze di piu' movimenti (ex.notrail): niente traiettoria (si accende con il tasto)
    const tMat = new THREE.MeshBasicMaterial({color: 0x22c7ff, depthTest: false, transparent: true, opacity: .95}), sMat = new THREE.MeshBasicMaterial({color: 0x22c55e, depthTest: false}), eMat = new THREE.MeshBasicMaterial({color: 0xff6b35, depthTest: false});
    function buildTrail() {
      while (trail.children.length) trail.remove(trail.children[0]);
      const N = 28, lines = [[], []];
      for (let i = 0; i <= N; i++) {
        const k = i / N, pp = poseAt(k); pp.showM = false; if (ex.lin && o.lw) linearize(pp, k);
        const P = geo(ex, pp, !!rigInst); if (P.gp) lines[0].push(P.gp); if (P.gp2) lines[1].push(P.gp2);
      }
      if (lines[0].length > 1) { const p0 = V(lines[0][0]), pl = new THREE.Mesh(gCylR(1), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .75, depthTest: false})); pl.position.set(p0.x, 1.1, p0.z); pl.scale.set(.55 / S3, 2.4, .55 / S3); pl.renderOrder = 18; trail.add(pl); }
      ikReset(); o.lastUa = undefined;   // la memoria del gomito non deve passare dalla traiettoria al primo fotogramma
      lines.forEach(L => { if (L.length < 2) return;
        for (let i = 0; i < L.length; i++) { const m = new THREE.Mesh(gSph, i === 0 ? sMat : i === L.length - 1 ? eMat : tMat); m.position.copy(V(L[i])); m.scale.setScalar((i === 0 || i === L.length - 1 ? 3.4 : 1.7) / S3 * 1.0); m.renderOrder = 20; trail.add(m); }
        for (let i = 0; i < L.length - 1; i++) { const a = V(L[i]), b = V(L[i + 1]), d = b.clone().sub(a), len = d.length(); if (len < 1e-4) continue; const c = new THREE.Mesh(gCylR(1), tMat); c.position.copy(a).add(b).multiplyScalar(.5); c.quaternion.setFromUnitVectors(up, d.normalize()); c.scale.set(.9 / S3, len, .9 / S3); c.renderOrder = 20; trail.add(c); }
      });
    }
    // ex.cam = {el: altezza di partenza della camera, alto: true = inquadra solo busto, testa e braccia, luce: intensita'}
    // inquadratura: testa, mani e piedi restano visibili per tutto il movimento (si allontana e si centra solo se serve)
    function autoFrame() {
      if (!rigInst || !o.ct) return; resize(); const pts = [];
      for (let i = 0; i <= 12; i++) { const k = i / 12, pp = poseAt(k); pp.showM = false; if (ex.lin && o.lw) linearize(pp, k); const J = geo(ex, pp, true).J; if (!J) continue;
        pts.push(J.S.clone().addScaledVector(J.up, .066).addScaledVector(J.neckUp || J.up, .37)); ['L', 'R'].forEach(s => { if (!(ex.cam && ex.cam.alto)) pts.push(J.toe[s].clone()); pts.push(J.wr[s].clone().add(J.wr[s].clone().sub(J.el[s]).normalize().multiplyScalar(J.obj ? .05 : .13))); }); }
      ikReset(); o.lastUa = undefined; const ct = o.ct.slice(), tg = Math.tan(16 * Math.PI / 180);
      for (let n = 0; n < 60; n++) {
        cam.position.set(ct[0] + Math.sin(o.base) * Math.cos(o.el2) * ct[2], ct[1] + .05 + Math.sin(o.el2) * ct[2] * .6, Math.cos(o.base) * Math.cos(o.el2) * ct[2]); cam.lookAt(ct[0], ct[1], 0); cam.updateMatrixWorld();
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach(v => { const q2 = v.clone().project(cam); x0 = Math.min(x0, q2.x); x1 = Math.max(x1, q2.x); y0 = Math.min(y0, q2.y); y1 = Math.max(y1, q2.y); });
        if (x0 > -.96 && x1 < .96 && y0 > -.96 && y1 < .93) break;
        if (y1 > .93 || y0 < -.96) ct[1] += (y0 + y1) / 2 * ct[2] * tg * .5; if (x0 < -.96 || x1 > .96) ct[0] += (x0 + x1) / 2 * ct[2] * tg * cam.aspect * Math.cos(o.base) * .5;
        ct[2] *= 1.015;
      }
      o.ct = ct;
    }
    // traiettoria della mano in linea retta (panca, military...): la posizione del polso si interpola in linea
    // e le braccia si adattano con un IK piano, così il bilanciere non disegna un arco
    const sOf = p => ex.v === 'f' ? [175, (ex.st === 'seat' ? 107 : 62) + 4] : add([p.h[0], p.h[1] - p.lift], p.tl, p.t);
    const handOf = p => { const S = sOf(p), E = add(S, UA, p.ua); return {S, E, W: add(E, FA, p.fa)}; };
    /* fotogrammi chiave multipli: k in [0,1] scorre i segmenti fr[0]->fr[1]->...->fr[n-1] (2 fotogrammi = come prima) */
    const segOf = k => { const n = pose.length; if (n <= 2) return [0, k]; const s = Math.min(n - 2, Math.max(0, Math.floor(k * (n - 1)))); return [s, k * (n - 1) - s]; };
    const poseAt = k => { const [s, kk] = segOf(k); const p = lerp(pose[s], pose[s + 1], kk); p.k = k; return p; };   /* k globale (0..1 sull'intero movimento), anche con piu' fotogrammi */
    function linearize(pp, k) {
      const [sg, kk] = segOf(k), S = sOf(pp), W0 = o.lw[sg].W, W1 = o.lw[sg + 1].W, Wt = [W0[0] + (W1[0] - W0[0]) * kk, W0[1] + (W1[1] - W0[1]) * kk];
      const dx = Wt[0] - S[0], dy = Wt[1] - S[1]; let d = Math.min(Math.hypot(dx, dy), UA + FA - .5); d = Math.max(d, Math.abs(UA - FA) + .5);
      const base = Math.atan2(dx, dy) / R, cosA = Math.max(-1, Math.min(1, (UA * UA + d * d - FA * FA) / (2 * UA * d))), A = Math.acos(cosA) / R;
      const Er = add(S, UA, o.lastUa === undefined ? pp.ua + 3 * Math.sign(pose[sg + 1].ua - pose[sg].ua) * (kk < .02 ? 1 : 0) : o.lastUa), ea = add(S, UA, base + A), eb = add(S, UA, base - A);   // il gomito resta sul ramo del fotogramma precedente: niente salti
      const ua = Math.hypot(ea[0] - Er[0], ea[1] - Er[1]) <= Math.hypot(eb[0] - Er[0], eb[1] - Er[1]) ? base + A : base - A, E = add(S, UA, ua);
      o.lastUa = ua; pp.ua = ua; pp.fa = Math.atan2(Wt[0] - E[0], Wt[1] - E[1]) / R;
    }
    const cap = el.querySelector('.figcap'), btns = el.querySelectorAll('.figbtns button[data-k]:not([data-k=m]):not([data-k=t])'), mb = el.querySelector('.mbtn'), tb = el.querySelector('.tbtn'), vbtn = el.querySelectorAll('.views button'), leg = el.querySelector('.legend3d');
    const legTxt = 'In arancione i muscoli che lavorano: ' + ex.m + '. Linea azzurra: percorso della mano, della barra o del piede (verde = partenza, arancione = arrivo). Linea bianca: verticale di riferimento, per capire se il movimento è dritto, in diagonale o ad arco.';
    leg.textContent = legTxt;
    const o = {el, renderer, showM: true, hold: null, t0: performance.now(), az: 0, el2: ex.cam && ex.cam.el || .22, drag: false, idle: 0, dead: false, lastW: 0};
    active = o;
    const V = (p) => new THREE.Vector3((p[0] - 150) / S3, (FLOOR - p[1]) / S3, (p[2] || 0) / S3);
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), d = new THREE.Vector3();
    function place(i, pr) {
      let m = pool[i];
      const type = pr.k;
      if (m && type === 'c') { const g = gCylR(pr.rr); if (m.geometry !== g) m.geometry = g; }
      if (!m || m.userData.k !== type) {
        if (m) group.remove(m);
        m = new THREE.Mesh(type === 'c' ? gCylR(pr.rr) : (type === 's' || type === 'e') ? gSph : gBox, mat(pr.col)); m.userData.k = type; m.castShadow = true; group.add(m); pool[i] = m;
      }
      m.material = pr.m === 1 ? mM : pr.m === 2 ? mF : pr.m === 3 ? mW : mat(pr.col);
      if (pr.k === 'c') {
        const a = V(pr.a), b = V(pr.b); d.subVectors(b, a); const len = Math.max(d.length(), 1e-4);
        m.position.copy(a).add(b).multiplyScalar(.5); q.setFromUnitVectors(up, d.normalize()); m.quaternion.copy(q); m.scale.set(pr.rx / S3, len, pr.rz / S3);
      } else if (pr.k === 'e') {
        const a = V(pr.a), b = V(pr.b); d.subVectors(b, a); m.position.copy(a); q.setFromUnitVectors(up, d.normalize()); m.quaternion.copy(q); m.scale.set(pr.rw / S3, pr.rl / S3, pr.rw / S3);
      } else if (pr.k === 's') { m.position.copy(V(pr.p)); m.quaternion.identity(); m.scale.setScalar(pr.r / S3); }
      else { const a = V(pr.a), b = V(pr.b); d.subVectors(b, a); const len = d.length(); m.position.copy(a).add(b).multiplyScalar(.5); m.rotation.set(0, 0, Math.atan2(d.y, d.x)); m.scale.set(len, pr.th / S3, pr.dp / S3); }
    }
    function resize() {
      const w = stage.clientWidth || 320, h = Math.round(Math.min(w * .9, 360));
      if (w === o.lastW) return; o.lastW = w; stage.style.height = h + 'px';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
      cam.aspect = w / h; cam.updateProjectionMatrix();
    }
    // interazione
    let lx = 0, ly = 0;
    stage.addEventListener('pointerdown', e => { o.drag = true; lx = e.clientX; ly = e.clientY; stage.setPointerCapture(e.pointerId); stage.querySelector('.hint3d').style.opacity = 0; });
    stage.addEventListener('pointermove', e => { if (!o.drag) return; o.az -= (e.clientX - lx) * .012; o.el2 = Math.max(-.1, Math.min(1.1, o.el2 + (e.clientY - ly) * .01)); lx = e.clientX; ly = e.clientY; o.idle = performance.now(); });
    const end = () => { o.drag = false; o.idle = performance.now(); };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
    btns.forEach(b => b.onclick = () => { btns.forEach(x => x.classList.remove('on')); b.classList.add('on'); o.hold = b.dataset.k === 'a' ? null : +b.dataset.k; o.t0 = performance.now(); });
    let lastK = -1;
    mb.onclick = () => { o.showM = !o.showM; mb.classList.toggle('on', o.showM); lastK = -1; };
    tb.onclick = () => { trail.visible = !trail.visible; tb.classList.toggle('on', trail.visible); };
    if (ex.str || ex.notrail) tb.classList.remove('on');
    function frame(t) {
      if (o.dead) return;
      o.raf = requestAnimationFrame(frame);
      if (!el.isConnected) { destroy(o); return; }
      if (el.offsetParent === null) return;
      resize();
      let k;
      if (o.hold !== null) k = o.hold;
      else if (ex.isom) { const ph = ((t - o.t0) / 1000) % 5.6; k = ph < .4 ? 0 : ph < 1.4 ? (ph - .4) : ph < 4.6 ? 1 : 1 - (ph - 4.6); k = k*k*(3-2*k); if (ph >= 1.4 && ph < 4.6) k = 1 - .015 * (1 - Math.cos((ph - 1.4) * 2 * Math.PI / 1.6)); }   /* isometria: entra in posizione, tieni (lieve respiro), torna */
      else { const T = ex.tempo || [1.4, .5, 2.2], a = .5, b = a + T[0], c = b + T[1], d = c + T[2]; const ph = ((t - o.t0) / 1000) % d; k = ph < a ? 0 : ph < b ? (ph - a) / T[0] : ph < c || ex.jump ? 1 : 1 - (ph - c) / T[2]; k = k*k*(3-2*k); }   /* tempo reale della ripetizione: ex.tempo = [secondi di andata, pausa, ritorno] */
      if (k !== lastK) {
        if (lastK >= 0 && Math.abs(k - lastK) > .25) { ikReset(); o.lastUa = undefined; }   // salto (pulsanti Partenza/Arrivo): si riparte da una soluzione pulita
        lastK = k; const pp = poseAt(k); pp.showM = o.showM; if (ex.lin && o.lw) linearize(pp, k); const prims = geo(ex, pp, !!rigInst); o.J = prims.J; prims.forEach((pr, i) => place(i, pr));
        if (rigInst && prims.J) {
          rigInst.pose(prims.J);
          if (o.intro === undefined && !window.FIG3_ICON) { const F = focusOf(musOf(ex), prims.J); o.intro = F ? {p: [F.x, F.y], t: performance.now()} : null; }
          const act = {}; if (o.showM) musOf(ex).forEach(g => { act[g] = .35 + .65 * k; }); rigInst.setMuscles(act);
        }
        while (pool.length > prims.length) group.remove(pool.pop());
        const PR = ex.presaTxt || {pro: 'prona (palmi in giù / in avanti, pollici verso l’interno)', sup: 'supina (palmi in su / verso di te, pollici verso l’esterno)', neu: 'neutra (palmi che si guardano)'}[ex.eq || ex.a !== 'Corpo libero' ? ex.presa : null];   // ex.presaTxt: descrizione su misura (es. braccia lungo i fianchi: «palmi in avanti»)
        const back = ex.ref && ex.ref.cap ? ex.ref.cap : ex.st === 'inc' ? 'schiena appoggiata alla panca inclinata a ' + (ex.inc || 45) + '° (angolo arancione)' : ex.benchSt === 'ht' ? 'scapole appoggiate al bordo della panca' : ex.st === 'lie' ? 'schiena appoggiata alla panca piana' : (prims.tiltAll >= 84 && prims.tiltAll <= 96 ? 'busto orizzontale' : prims.tiltAll > 5 ? 'busto inclinato di circa ' + prims.tiltAll + '° dalla verticale' : 'busto verticale') + ', ' + spineTxt(ex, prims.tiltAll);
        cap.innerHTML = '<b>' + esc3((k < .5 ? ex.cap[0] : ex.cap[1]) ?? ex.cap[0] ?? '') + '</b><br>' + (PR ? 'Presa ' + esc3(PR) + ' · ' : '') + esc3(back);
      }
      if (!rigInst) { mM.opacity = .28 + .34 * k; mM.emissiveIntensity = .35 + .5 * k; }
      if (o.spin && !o.drag) o.az += .006;
      let ct = o.ct;
      if (o.intro && !o.drag) { const e = (performance.now() - o.intro.t) / 1000; if (e > 2.6) o.intro = null; else { const w = e < 1.0 ? 0 : Math.min(1, (e - 1.0) / 1.4), ws = w * w * (3 - 2 * w), cl = [o.intro.p[0] * .85, o.intro.p[1], o.ct[2] * .5]; ct = [cl[0] + (o.ct[0] - cl[0]) * ws, cl[1] + (o.ct[1] - cl[1]) * ws, cl[2] + (o.ct[2] - cl[2]) * ws]; } }
      const r = ct[2], cx = ct[0], cy = ct[1]; cam.position.set(cx + Math.sin(o.az) * Math.cos(o.el2) * r, cy + .05 + Math.sin(o.el2) * r * .6, Math.cos(o.az) * Math.cos(o.el2) * r);
      cam.lookAt(cx, cy, 0); renderer.render(scene, cam);
    }
    const CT = ex.ct || {lie:[.42,.4,4.1], inc:[.3,.65,4.0], kneel:[.05,.78,4.0], hang:[0,1.05,4.5], seat:[.05,.85,4.0], floor:[.05,.45,3.7]}[ex.st] || [0,1.0,4.3];
    const over = ex.fr.some(f => f[0] > 125);
    const climb = ex.st === 'stand' && ex.sup && Array.isArray(ex.bench);   // step-up: il corpo sale sulla panca, la testa non deve uscire dall'inquadratura
    const air = ex.fr.some(f => ((f[2] || {}).lift || 0) > 20);   // salto alto (jump squat): la testa non deve uscire dall'inquadratura
    o.ct = ex.ct ? ex.ct : over ? [CT[0], CT[1] + .3, CT[2] * 1.3] : air && !ex.jump ? [CT[0], CT[1] + .22, CT[2] * 1.18] : ex.jump ? [CT[0] + .3, CT[1] + .22, CT[2] * 1.28] : climb ? [CT[0], CT[1] + .15, CT[2] * 1.12] : CT;   // box jump: la figura si sposta in avanti e in alto sulla panca
    const towerFront = ex.v === 'f' && (ex.bar || (ex.an && ex.an.length === 1 && Math.abs(ex.an[0][0] - 150) < 40));
    o.base = ex.az ?? (ex.v === 'f' ? (towerFront ? .9 : 0) : (ex.eq === 'hb' ? .95 : 0));
    const sideAz = ex.v === 'f' ? 1.5708 : 0, frontAz = ex.v === 'f' ? 0 : 1.5708;
    o.spin = false;
    vbtn.forEach(b => b.onclick = () => { vbtn.forEach(x => x.classList.remove('on')); b.classList.add('on'); const w = b.dataset.w; o.spin = w === 'r'; if (w === 's') o.az = o.tgt = sideAz; else if (w === 'f') o.az = o.tgt = frontAz; else if (w === 'b') o.az = o.tgt = frontAz + Math.PI; else if (w === 'q') o.az = o.tgt = (sideAz + frontAz) / 2 + (ex.v === 'f' ? 0 : .15); o.el2 = .22; o.idle = performance.now(); });
    o.az = o.base;
    cap.textContent = 'Carico il modello 3D…';
    (async () => {
      if (typeof RIG !== 'undefined' && THREE.GLTFLoader) { try { rigInst = await RIG.create({plain: true}); } catch (e) { rigInst = null; } }
      if (o.dead) { if (rigInst) rigInst.dispose(); return; }
      rigMode(!!rigInst); pose = ex.fr.map(f => resolve(ex, f)); if (ex.lin) o.lw = pose.map(handOf);
      if (ex.sm) {   /* Smith: posizione dei binari = media della barra a inizio e fine movimento, calcolata una volta */
        ex._rx = undefined;
        const xs = [1, 0].map(k => { const pp = poseAt(k); pp.showM = false; if (ex.lin && o.lw) linearize(pp, k); const pr = geo(ex, pp, !!rigInst); return pr && pr.gp ? pr.gp[0] : null; }).filter(x => x !== null);
        ikReset(); o.lastUa = undefined; if (xs.length) ex._rx = (xs[0] + xs[xs.length - 1]) / 2;
      }
      buildTrail(); autoFrame();
      if (rigInst) { scene.add(rigInst.root); rigInst.meshes.forEach(m => { m.castShadow = true; }); o.rig = rigInst; }
      o.raf = requestAnimationFrame(frame);
    })();
    return o;
  }
  // analisi della traiettoria della mano (px): scostamento massimo dalla retta / lunghezza della retta
  function path(ex) {
    rigMode(true); ikReset();
    const pose = [resolve(ex, ex.fr[0]), resolve(ex, ex.fr[ex.fr.length - 1])], pts = [];
    const sOf = p => add([p.h[0], p.h[1] - p.lift], p.tl, p.t);
    const hand = p => { const S = sOf(p), E = add(S, UA, p.ua); return add(E, FA, p.fa); };
    const W0 = hand(pose[0]), W1 = hand(pose[1]);
    for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push(ex.lin ? [W0[0] + (W1[0] - W0[0]) * k, W0[1] + (W1[1] - W0[1]) * k] : hand(poseAt(k))); }
    const ch = Math.hypot(W1[0] - W0[0], W1[1] - W0[1]); let dev = 0;
    pts.forEach(p => { const d = Math.abs((W1[0] - W0[0]) * (W0[1] - p[1]) - (W0[0] - p[0]) * (W1[1] - W0[1])) / (ch || 1); dev = Math.max(dev, d); });
    return {chord: ch, dev, ratio: ch ? dev / ch : 0, W0, W1};
  }
  // controllo geometrico: il cavo attraversa il corpo?
  function cableCheck(ex) {
    rigMode(true); ikReset();
    const pose = [resolve(ex, ex.fr[0]), resolve(ex, ex.fr[ex.fr.length - 1])], hits = [];
    const toPx = v => [v.x * 100 + 150, 222 - v.y * 100, v.z * 100];
    const dseg = (p, a, b) => { const ab = vs(b, a), ap = vs(p, a), t = Math.max(0, Math.min(1, vd(ap, ab) / (vd(ab, ab) || 1))); return vl(vs(ap, vm(ab, t))); };
    for (let i = 0; i <= 10; i++) {
      const k = i / 10, pp = poseAt(k); pp.showM = false;
      const P = geo(ex, pp, true), J = P.J; if (!J) continue;
      const H = toPx(J.H), S = toPx(J.S), up = vs(S, H);
      const caps = [['torso', H, S, 14], ['testa', va(S, vm(up, .3)), va(S, vm(up, .55)), 11]];
      ['L', 'R'].forEach(sd => caps.push(['braccio' + sd, toPx(J.sh[sd]), toPx(J.el[sd]), 6], ['gamba' + sd, toPx(J.hip[sd]), toPx(J.kn[sd]), 9], ['stinco' + sd, toPx(J.kn[sd]), toPx(J.an[sd]), 6.5]));
      P.filter(p => p.k === 'c' && p.rx === 1.2 && p.col === STEEL).forEach(c => {
        const L = vl(vs(c.b, c.a)); let worst = null;
        for (let t = 0; t <= 1; t += .04) {
          if (t * L < 16) continue; const pt = va(c.a, vm(vs(c.b, c.a), t));
          caps.forEach(cp => { const dd = dseg(pt, cp[1], cp[2]) - cp[3]; if (dd < -1 && (!worst || dd < worst.d)) worst = {part: cp[0], d: Math.round(dd)}; });
        }
        if (worst) hits.push({k, part: worst.part, pen: -worst.d});
      });
    }
    return hits;
  }
  // angoli (gradi) di una posa, per il confronto con i video: busto da verticale, spalla, gomito, anca, ginocchio
  const wrap = a => ((a + 540) % 360) - 180;
  function feat(ex) {
    rigMode(true);
    return [0, 1].map(i => {
      const p = resolve(ex, ex.fr[i]);
      return {lean: Math.abs(wrap(p.t - 180)), S: Math.abs(wrap(p.ua - (p.t + 180))), E: 180 - Math.abs(wrap(p.fa - p.ua)), H: Math.abs(wrap(p.th - p.t)), K: 180 - Math.abs(wrap(p.sh - p.th)),
        sgn: {t: Math.sign(wrap(p.t - 180)) || 1, S: Math.sign(wrap(p.ua - (p.t + 180))) || 1, E: Math.sign(wrap(p.fa - p.ua)) || 1, H: Math.sign(wrap(p.th - p.t)) || 1, K: Math.sign(wrap(p.sh - p.th)) || 1}};
    });
  }
  return {mount, path, cableCheck, feat};
})();
