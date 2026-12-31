// ============================================================
// adv.js — 자동 분석 (하모닉 · 엘리엇 · 매물대 · 청산 추정 · 다이버전스 · SMC · 종합 신호) · 순수 계산만
// 규칙: 봉 i의 결과는 봉 i까지의 값만 씀 (미래 봉을 보고 과거에 신호를 찍지 않음)
// ============================================================
const ADV = (() => {
  const F = PACK.fn, fin = Number.isFinite, nan = n => new Array(n).fill(NaN);

  // ---- 지그재그: 최근 L봉 최고·최저가 나올 때 방향이 바뀜. onFlip(i, 전환점들) = 바로 앞 전환점이 확정된 순간 ----
  function zigzag(d, L, onBar) {
    const P = [], N = d.N, H = d.H, Lo = d.L, qh = [], ql = []; let dir = 0, a = 0, b = 0;
    for (let i = 0; i < N; i++) {
      while (qh.length > a && H[qh[qh.length - 1]] <= H[i]) qh.pop(); qh.push(i); while (qh[a] <= i - L) a++;
      while (ql.length > b && Lo[ql[ql.length - 1]] >= Lo[i]) ql.pop(); ql.push(i); while (ql[b] <= i - L) b++;
      let flip = false;
      if (i >= L - 1) {
        const ph = qh[a] === i, pl = ql[b] === i, nd = ph && !pl ? 1 : pl && !ph ? -1 : dir || (ph ? 1 : 0);
        if (nd && (ph || pl)) {
          if (nd !== dir) { P.push({ i, p: nd > 0 ? H[i] : Lo[i], t: nd }); dir = nd; flip = P.length > 1; }
          else { const q = P[P.length - 1], v = dir > 0 ? H[i] : Lo[i]; if (dir > 0 ? (ph && v >= q.p) : (pl && v <= q.p)) { q.i = i; q.p = v; } }
        }
      }
      onBar && onBar(i, flip, P);
    }
    return P;
  }

  // ---- 하모닉 비율표 (Scott Carney 공개 비율). b = AB/XA, c = BC/AB, k = CD/BC, d = AD/XA (xc: CD/XC) ----
  const PAT = [
    { k: 'dae', n: '대틀릭', en: 'Gartley', b: [0.618, 0.618], c: [0.382, 0.886], q: [1.13, 1.618], d: [0.786, 0.786] },
    { k: 'dae2', n: '대틀릭 0.786B', en: 'Gartley B0.786', b: [0.786, 0.786], c: [0.382, 0.886], q: [1.13, 2.24], d: [0.886, 0.886] },
    { k: 'bat', n: '배트', en: 'Bat', b: [0.382, 0.5], c: [0.382, 0.886], q: [1.618, 2.618], d: [0.886, 0.886] },
    { k: 'abat', n: '얼터 배트', en: 'Alt Bat', b: [0.382, 0.382], c: [0.382, 0.886], q: [2, 3.618], d: [1.13, 1.13] },
    { k: 'fly', n: '버터플라이', en: 'Butterfly', b: [0.786, 0.786], c: [0.382, 0.886], q: [1.618, 2.24], d: [1.272, 1.272] },
    { k: 'crab', n: '크랩', en: 'Crab', b: [0.382, 0.618], c: [0.382, 0.886], q: [2.24, 3.618], d: [1.618, 1.618] },
    { k: 'dcrab', n: '딥 크랩', en: 'Deep Crab', b: [0.886, 0.886], c: [0.382, 0.886], q: [2, 3.618], d: [1.618, 1.618] },
    { k: 'shark', n: '샤크', en: 'Shark', b: [0.382, 0.618], c: [1.13, 1.618], q: [1.618, 2.24], d: [0.886, 1.13], xc: 1 },
    { k: 'cyph', n: '사이퍼', en: 'Cypher', b: [0.382, 0.618], cx: [1.272, 1.414], q: [1.272, 2.24], d: [0.786, 0.786], xc: 1 },
  ];
  const inR = (v, r, t) => v >= r[0] * (1 - t) && v <= r[1] * (1 + t);
  const off = (v, r) => v < r[0] ? (r[0] - v) / r[0] : v > r[1] ? (v - r[1]) / r[1] : 0;

  // 하모닉 찾기. X·A·B·C 가 확정되면 D 자리(PRZ)를 미리 계산해 두고, 가격이 닿으면 완성으로 봄
  // confirm: 닿은 뒤 되돌림 봉이 나와야 신호 (PRO) · 결과 = {pat, dir, X,A,B,C,D, lo,hi(PRZ), state, sig(신호 봉), entry, stop, t1, t2, q(점수)}
  function harmonics(d, { lens = [8, 13, 21, 34], tol = 0.05, dtol = 0.03, only = null, confirm = true, wait = 12, minAtr = 0 } = {}) {
    const out = [], seen = new Set(), atr = minAtr ? F.atr(d, 14) : null, pats = PAT.filter(p => only ? only.includes(p.k) : p.k !== 'dae2');
    for (const L of lens) {
      let live = [];
      zigzag(d, L, (i, flip, P) => {
        if (flip && P.length >= 5) {
          const [X, A, B, C] = P.slice(-5, -1).map(x => ({ i: x.i, p: x.p, t: x.t })), s = C.t, x = s * X.p, a = s * A.p, b = s * B.p, c = s * C.p, xa = a - x, ab = a - b, bc = c - b;
          if (xa > 0 && ab > 0 && bc > 0 && b > x && (!atr || xa >= minAtr * atr[i])) {
            for (const pt of pats) {
              const rb = ab / xa, rc = bc / ab, cx = (c - x) / xa;
              if (!inR(rb, pt.b, tol) || (pt.cx ? !inR(cx, pt.cx, tol) : !inR(rc, pt.c, tol)) || (!pt.xc && c > a * (1 + 1e-9 * Math.sign(a)))) continue;
              const base = pt.xc ? c : a, u = pt.xc ? c - x : xa, dHi = base - pt.d[0] * u, dLo = base - pt.d[1] * u;
              const q1 = (c - dHi) / bc, q2 = (c - dLo) / bc; if (q2 < pt.q[0] * (1 - tol) || q1 > pt.q[1] * (1 + tol)) continue;
              const top = dHi + dtol * u, bot = dLo - dtol * u, stop = dLo - 0.13 * u;
              if (s < 0 ? -stop <= 0 : stop <= 0) { /* 0 아래로 가는 자리 */ if (s > 0) continue; }
              const key = pt.k + s + '|' + X.i + '|' + A.i + '|' + B.i + '|' + C.i; if (seen.has(key)) continue; seen.add(key);
              // 비율이 얼마나 정확한지 (0~1): B·C 비율 오차 + AB=CD 가까움
              const dMid = (dHi + dLo) / 2, eB = off(rb, pt.b) / tol, eC = (pt.cx ? off(cx, pt.cx) : off(rc, pt.c)) / tol, abcd = Math.abs(Math.log(Math.max(1e-9, (c - dMid) / ab)) / Math.log(1.618));
              const h = { pat: pt.k, n: pt.n, dir: s, X, A, B, C, L, born: i, lo: s > 0 ? bot : -top, hi: s > 0 ? top : -bot, d0: s * dHi, d1: s * dLo, stop: s * stop, state: 'wait', D: null, sig: null,
                rb, rc: pt.cx ? cx : rc, acc: Math.max(0, 1 - (eB * 0.45 + eC * 0.25 + Math.min(1, Math.abs(abcd)) * 0.3)), _t: top, _s: stop, _c: c, _a: a, bars: C.i - X.i };
              let ext = Infinity, ei = i; for (let j = C.i + 1; j < i; j++) { const v = s > 0 ? d.L[j] : -d.H[j]; if (v < ext) { ext = v; ei = j; } }
              if (ext <= stop) continue;
              if (ext <= top) { h.state = 'touch'; h.hit = i; h.D = { i: ei, p: s * ext }; }
              live.push(h); out.push(h);
            }
          }
        }
        if (!live.length) return;
        live = live.filter(h => {
          const s = h.dir, lo = s > 0 ? d.L[i] : -d.H[i], hi = s > 0 ? d.H[i] : -d.L[i], cl = s * d.C[i], op = s * d.O[i];
          if (h.state === 'wait') {
            if (hi > h._c || i - h.C.i > Math.max(20, h.bars * 1.6)) { h.state = 'dead'; h.end = i; return false; }
            if (lo > h._t) return true;
            h.state = 'touch'; h.hit = i; h.D = { i, p: s * lo };
          }
          if (lo < s * h.D.p) h.D = { i, p: s * lo };
          if (lo <= h._s) { h.state = 'fail'; h.end = i; return false; }
          const ph = i ? (s > 0 ? d.H[i - 1] : -d.L[i - 1]) : Infinity, pc = i ? s * d.C[i - 1] : 0, rng = hi - lo;
          if (!confirm || (cl > op && cl > pc && (cl > ph || (rng > 0 && (cl - lo) / rng > 0.6)))) {
            const D = s * h.D.p, ad = h._a - D; h.state = 'done'; h.sig = i; h.entry = d.C[i]; h.t1 = s * (D + 0.382 * ad); h.t2 = s * (D + 0.618 * ad); return false;
          }
          if (i - h.hit > wait) { h.state = 'fail'; h.end = i; return false; }
          return true;
        });
      });
    }
    // 같은 자리에서 여러 크기·이름으로 겹친 것은 먼저 나온 것 하나만 (같은 봉이면 비율이 더 정확한 것) — 나중에 신호가 바뀌지 않게
    const tm = h => h.sig ?? h.hit ?? h.born; out.sort((p, q) => tm(p) - tm(q) || q.acc - p.acc); const keep = [];
    for (const h of out) { const ref = h.D ? h.D.i : h.C.i; if (!keep.some(k => k.dir === h.dir && (k.D && h.D ? Math.abs(k.D.i - ref) <= 3 : !k.D && !h.D && k.C.i === h.C.i && k.pat === h.pat))) keep.push(h); }
    return keep.sort((p, q) => (p.sig ?? p.hit ?? p.born) - (q.sig ?? q.hit ?? q.born));
  }

  // ---- 엘리엇: 3가지 절대 규칙(2파는 1파 시작을 안 넘음 · 3파는 가장 짧지 않음 · 4파는 1파 끝과 안 겹침) + 피보 비율 점수 ----
  function impulse(w, s) {   // w = 0..5 (진행 중이면 3~5개만)
    const q = w.map(x => s * x.p), n = q.length, L = (i) => q[i] - q[i - 1];
    if (n >= 2 && L(1) <= 0) return 0; if (n >= 3 && q[2] <= q[0]) return 0; if (n >= 4 && q[3] <= q[1]) return 0;
    if (n >= 5 && q[4] <= q[1]) return 0; if (n >= 6 && q[5] <= q[3]) return 0;
    const w1 = L(1); let sc = 0.4;
    if (n >= 3) { const r = (q[1] - q[2]) / w1; sc += r >= 0.382 && r <= 0.786 ? 0.15 : r > 0.95 ? -0.1 : 0; }
    if (n >= 4) { const r = (q[3] - q[2]) / w1; sc += r >= 1.5 && r <= 2.8 ? 0.2 : r >= 1 ? 0.08 : -0.1; }
    if (n >= 5) { const r = (q[3] - q[4]) / (q[3] - q[2]); sc += r >= 0.2 && r <= 0.5 ? 0.15 : 0; }
    if (n >= 6) { const w3 = q[3] - q[2], w5 = q[5] - q[4]; if (w3 < w1 && w3 < w5) return 0; sc += w5 / w1 >= 0.5 && w5 / w1 <= 1.7 ? 0.1 : 0; }
    return Math.max(0.05, Math.min(1, sc));
  }
  function elliott(d, L = 13, minScore = 0.55) {
    const P = zigzag(d, L).map(x => ({ ...x })), N = P.length, waves = [];
    let i = 0, lastEnd = 0;
    while (i + 5 < N) {
      const s = P[i + 1].t, w = P.slice(i, i + 6), sc = impulse(w, s);
      if (sc < minScore) { i++; continue; }
      const o = { kind: 'imp', dir: s, w, score: sc, lab: ['0', '1', '2', '3', '4', '5'], done: i + 6 < N }; waves.push(o);
      const c = P.slice(i + 5, i + 9), q = c.map(x => s * x.p), z = s * w[0].p;
      let used = 5;
      if (c.length === 4 && q[1] < q[0] && q[2] < q[0] && q[3] < q[1] && q[3] > z) { waves.push({ kind: 'abc', dir: -s, w: c, score: sc, lab: ['', 'A', 'B', 'C'], done: i + 9 < N }); used = 8; }
      i += used; lastEnd = i;
    }
    // 아직 끝나지 않은 마지막 파동: 4파까지 → 5파, 2파까지 → 3파 … 가장 많이 진행된 셈을 고름
    let cur = null;
    for (const n of [5, 4, 3]) {
      const st = N - n; if (st < lastEnd - 0 || st < 0) continue;
      const w = P.slice(st), s = w[1].t, sc = impulse(w, s); if (sc < 0.5) continue;
      const q = w.map(x => s * x.p), w1 = q[1] - q[0], t = [];
      if (n === 5) t.push(['5파 = 1파', q[4] + w1], ['5파 0.618', q[4] + 0.618 * (q[3] - q[0])]);
      if (n === 4) t.push(['4파 0.382', q[3] - 0.382 * (q[3] - q[2])], ['4파 0.5', q[3] - 0.5 * (q[3] - q[2])]);
      if (n === 3) t.push(['3파 1.618', q[2] + 1.618 * w1], ['3파 1.0', q[2] + w1]);
      cur = { kind: 'now', dir: s, w, score: sc, lab: ['0', '1', '2', '3', '4'].slice(0, n), next: n, targets: t.map(([l, p]) => ({ l, p: s * p })).filter(x => x.p > 0), inval: s * (n === 5 ? q[1] : q[0]) }; break;
    }
    return { P, waves, cur };
  }

  // ---- 매물대: from~to 봉의 거래량을 가격 칸에 고르게 나눠 담음. POC = 가장 많은 칸, VA = POC에서 넓혀 va% ----
  function profile(d, from, to, rows = 24, va = 70) {
    let hi = -Infinity, lo = Infinity; for (let i = from; i <= to; i++) { if (d.H[i] > hi) hi = d.H[i]; if (d.L[i] < lo) lo = d.L[i]; }
    if (!(hi > lo)) return null;
    const st = (hi - lo) / rows, up = new Float64Array(rows), dn = new Float64Array(rows);
    for (let i = from; i <= to; i++) {
      const h = d.H[i], l = d.L[i], v = d.V[i] || 0, a = d.C[i] >= d.O[i] ? up : dn; if (!v) continue;
      const k0 = Math.max(0, Math.min(rows - 1, Math.floor((l - lo) / st))), k1 = Math.max(k0, Math.min(rows - 1, Math.floor((h - lo) / st)));
      if (k0 === k1 || h === l) { a[k0] += v; continue; }
      for (let k = k0; k <= k1; k++) a[k] += v * Math.max(0, Math.min(h, lo + (k + 1) * st) - Math.max(l, lo + k * st)) / (h - l);
    }
    let poc = 0, tot = 0; const t = new Float64Array(rows); for (let k = 0; k < rows; k++) { t[k] = up[k] + dn[k]; tot += t[k]; if (t[k] > t[poc]) poc = k; }
    if (!tot) return null;
    let a = poc, b = poc, s = t[poc]; while (s < tot * va / 100 && (a > 0 || b < rows - 1)) { const x = a > 0 ? t[a - 1] : -1, y = b < rows - 1 ? t[b + 1] : -1; if (y >= x) s += t[++b]; else s += t[--a]; }
    return { from, to, lo, hi, st, rows, up, dn, t, tot, max: t[poc], poc: lo + (poc + 0.5) * st, vah: lo + (b + 1) * st, val: lo + a * st, a, b };
  }

  // ---- 청산 위치 추정: 봉마다 새로 생긴 포지션(미결제약정 증가분, 없으면 거래대금)을 배율별 청산가에 쌓고, 가격이 지나가면 지움 ----
  const LEV = [[100, 0.18], [50, 0.27], [25, 0.32], [10, 0.23]], MMR = 0.005;
  function liquidation(d, { bars = 500, step = 0, oi = null, lev = LEV } = {}) {
    const N = d.N, from = Math.max(1, N - bars), px = d.C[N - 1]; if (N < 30 || !(px > 0)) return null;
    let hi = -Infinity, lo = Infinity; for (let i = from; i < N; i++) { hi = Math.max(hi, d.H[i]); lo = Math.min(lo, d.L[i]); }
    hi = Math.min(hi * 1.12, px * 2.5); lo = Math.max(lo * 0.88, px * 0.3);
    const sp = step || Math.min(0.012, Math.max(0.001, Math.log(hi / lo) / 170)), l0 = Math.log(lo), n = Math.ceil((Math.log(hi) - l0) / sp), bin = p => Math.floor((Math.log(p) - l0) / sp);
    const mL = new Float64Array(n), mS = new Float64Array(n), t0 = new Int32Array(n).fill(from), segs = [], vavg = F.sma(d.V.map((v, i) => v * d.C[i]), 50);
    const flush = (k, i, v) => { if (v > 0 && i > t0[k]) segs.push([k, t0[k], i, v]); t0[k] = i; };
    let used = 0;
    for (let i = from; i < N; i++) {
      const a = Math.max(0, bin(d.L[i])), b = Math.min(n - 1, bin(d.H[i]));
      for (let k = a; k <= b; k++) { const v = mL[k] + mS[k]; if (v) { flush(k, i, v); mL[k] = mS[k] = 0; } }
      // 닿은 값보다 안쪽에 남은 것 정리 (갭)
      let usd = d.V[i] * d.C[i], w = NaN;
      if (oi && fin(oi[i]) && fin(oi[i - 1])) { w = Math.max(0, oi[i] - oi[i - 1]) * d.C[i]; used++; }
      if (!fin(w)) w = usd * Math.min(3, usd / (vavg[i] || usd)) * 0.08;
      if (!(w > 0)) continue;
      const r = d.H[i] - d.L[i], up = r > 0 ? 0.5 + 0.3 * (d.C[i] - d.O[i]) / r : 0.5, e = (d.H[i] + d.L[i] + d.C[i] * 2) / 4;
      for (const [x, q] of lev) for (const [arr, p, ww] of [[mL, e * (1 - 1 / x + MMR), up], [mS, e * (1 + 1 / x - MMR), 1 - up]]) {
        const c = bin(p); for (const [o, g] of [[-1, 0.25], [0, 0.5], [1, 0.25]]) { const k = c + o; if (k < 0 || k >= n) continue; flush(k, i, mL[k] + mS[k]); arr[k] += w * q * ww * g; }
      }
    }
    for (let k = 0; k < n; k++) flush(k, N, mL[k] + mS[k]);
    let max = 0; for (const s of segs) if (s[3] > max) max = s[3];
    const price = k => Math.exp(l0 + (k + 0.5) * sp), edge = k => Math.exp(l0 + k * sp), kp = bin(px);
    // 중요 위치: 주변보다 많이 쌓인 봉우리를 위·아래에서 큰 순으로
    const peaks = (arr, f) => { const o = []; for (let k = 0; k < n; k++) { if (!arr[k] || !f(k)) continue; let ok = true, sum = 0; for (let j = Math.max(0, k - 3); j <= Math.min(n - 1, k + 3); j++) { if (arr[j] > arr[k]) ok = false; sum += arr[j]; } if (ok) o.push({ p: price(k), usd: sum }); } return o.sort((x, y) => y.usd - x.usd); };
    return { segs, max, sp, edge, n, from, src: used > (N - from) * 0.3 ? 'oi' : 'vol', oiBars: used, up: peaks(mS, k => k > kp).slice(0, 5), dn: peaks(mL, k => k < kp).slice(0, 5), mL, mS };
  }

  // ---- RSI 다이버전스: 확정된 두 저점(고점) 비교. 확정은 오른쪽 k봉 뒤 → 신호는 그 봉에 찍음 ----
  function divergence(d, { len = 14, l = 5, r = 3, max = 60, hidden = false } = {}) {
    const R = F.rsi(d.C, len), out = []; let pl = null, ph = null;
    for (let i = l + r; i < d.N; i++) {
      const m = i - r; let lo = true, hi = true; for (let j = m - l; j <= i; j++) { if (d.L[j] < d.L[m]) lo = false; if (d.H[j] > d.H[m]) hi = false; }
      if (!fin(R[m])) continue;
      if (lo) { if (pl != null && m - pl <= max && m > pl) { if (d.L[m] < d.L[pl] && R[m] > R[pl] && R[pl] < 40) out.push({ dir: 1, a: pl, b: m, sig: i, k: 'reg' }); else if (hidden && d.L[m] > d.L[pl] && R[m] < R[pl]) out.push({ dir: 1, a: pl, b: m, sig: i, k: 'hid' }); } if (pl == null || m > pl) pl = m; }
      if (hi) { if (ph != null && m - ph <= max && m > ph) { if (d.H[m] > d.H[ph] && R[m] < R[ph] && R[ph] > 60) out.push({ dir: -1, a: ph, b: m, sig: i, k: 'reg' }); else if (hidden && d.H[m] < d.H[ph] && R[m] > R[ph]) out.push({ dir: -1, a: ph, b: m, sig: i, k: 'hid' }); } if (ph == null || m > ph) ph = m; }
    }
    return { R, list: out };
  }

  // ---- 세력 구조(SMC): 고점·저점 돌파(BOS·CHoCH), 오더블록, FVG(빈 가격) ----
  function smc(d, { L = 5, fvgAtr = 0.3 } = {}) {
    const A = F.atr(d, 14), H = d.H, Lo = d.L, C = d.C, N = d.N, brk = [], ob = [], fvg = []; let sh = null, sl = null, trend = 0;
    for (let i = 0; i < N; i++) {
      const m = i - L;
      if (m >= L) { let h = true, l = true; for (let j = m - L; j <= i; j++) { if (H[j] > H[m]) h = false; if (Lo[j] < Lo[m]) l = false; } if (h) sh = { i: m, p: H[m] }; if (l) sl = { i: m, p: Lo[m] }; }
      const mk = (pv, dir) => { brk.push({ i0: pv.i, i, p: pv.p, dir, k: trend === dir ? 'BOS' : 'CHoCH' }); trend = dir;
        let b = -1; for (let j = i - 1; j >= Math.max(0, pv.i - L); j--) if (dir > 0 ? C[j] < d.O[j] : C[j] > d.O[j]) { if (b < 0 || (dir > 0 ? Lo[j] < Lo[b] : H[j] > H[b])) b = j; }
        if (b >= 0 && !ob.some(o => o.i === b)) ob.push({ i: b, from: i, lo: Lo[b], hi: H[b], dir, end: null }); };
      if (sh && C[i] > sh.p) { mk(sh, 1); sh = null; } if (sl && C[i] < sl.p) { mk(sl, -1); sl = null; }
      if (i >= 2 && fin(A[i])) { if (Lo[i] - H[i - 2] > fvgAtr * A[i]) fvg.push({ i: i - 1, from: i, lo: H[i - 2], hi: Lo[i], dir: 1, end: null }); else if (Lo[i - 2] - H[i] > fvgAtr * A[i]) fvg.push({ i: i - 1, from: i, lo: H[i], hi: Lo[i - 2], dir: -1, end: null }); }
      for (const o of ob) if (o.end == null && i > o.from && (o.dir > 0 ? C[i] < o.lo : C[i] > o.hi)) o.end = i;
      for (const o of fvg) if (o.end == null && i > o.from && (o.dir > 0 ? Lo[i] <= o.lo : H[i] >= o.hi)) o.end = i;
    }
    return { brk, ob, fvg, trend };
  }
  // 스퀴즈 모멘텀: 볼린저가 켈트너 안으로 들어가면 눌림(변동성 축소), 막대 = 모멘텀(선형회귀)
  function squeeze(d, len = 20, bm = 2, km = 1.5) {
    const m = F.sma(d.C, len), sd = F.stdev(d.C, len), rg = F.sma(F.tr(d), len), hh = F.hh(d.H, len), ll = F.ll(d.L, len);
    const on = m.map((x, i) => fin(x) && fin(rg[i]) ? bm * sd[i] < km * rg[i] : false);
    return { on, v: F.linreg(d.C.map((c, i) => c - ((hh[i] + ll[i]) / 2 + m[i]) / 2), len) };
  }
  function stoch(d, k = 14, sk = 3, sd = 3) {
    const H = F.hh(d.H, k), L = F.ll(d.L, k), K = F.sma(d.C.map((c, i) => H[i] > L[i] ? 100 * (c - L[i]) / (H[i] - L[i]) : fin(H[i]) ? 50 : NaN), sk); return { K, D: F.sma(K, sd) };
  }
  // 큰 간격 봉의 값을 작은 간격 봉에 맞춤: 그 봉이 끝난 시각까지 「끝난」 큰 봉의 값만 (마지막 진행 봉은 live면 포함)
  function alignTf(T, sec, hT, hSec, arr, live = true) {
    const out = nan(T.length); let j = -1;
    for (let i = 0; i < T.length; i++) { const e = T[i] + sec; while (j + 1 < hT.length && hT[j + 1] + hSec <= e) j++; const u = live && i === T.length - 1 ? hT.length - 1 : j; if (u >= 0) out[i] = arr[u]; }
    return out;
  }
  function group(d, n) {   // n봉씩 묶기 (시각 기준)
    const sec = d.tfSec * n, o = { T: [], O: [], H: [], L: [], C: [], V: [], N: 0, tfSec: sec };
    for (let i = 0; i < d.N; i++) { const t = Math.floor(d.T[i] / sec) * sec, k = o.N - 1; if (k < 0 || o.T[k] !== t) { o.T.push(t); o.O.push(d.O[i]); o.H.push(d.H[i]); o.L.push(d.L[i]); o.C.push(d.C[i]); o.V.push(d.V[i]); o.N++; } else { o.H[k] = Math.max(o.H[k], d.H[i]); o.L[k] = Math.min(o.L[k], d.L[i]); o.C[k] = d.C[i]; o.V[k] += d.V[i]; } }
    return o;
  }
  return { zigzag, PAT, harmonics, impulse, elliott, profile, liquidation, divergence, smc, squeeze, stoch, alignTf, group, LEV };
})();
