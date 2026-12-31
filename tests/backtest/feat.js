// 신호 후보: 봉마다 +1/-1/0 (그 봉 마감에 알 수 있는 것만)
function feats(d, only) {
  const F = PACK.fn, N = d.N, z = () => new Int8Array(N), o = {}, fin = Number.isFinite;
  const atr = F.atr(d, 14), e200 = F.ema(d.C, 200), e50 = F.ema(d.C, 50), rsi = F.rsi(d.C, 14);
  const h = ADV.harmonics(d, {}); o.harm = z(); o.harmAcc = z(); for (const x of h) if (x.sig != null) { o.harm[x.sig] = x.dir; if (x.acc >= 0.7) o.harmAcc[x.sig] = x.dir; }
  const dv = ADV.divergence(d); o.div = z(); for (const x of dv.list) o.div[x.sig] = x.dir;
  const w = IND.wt(d.H, d.L, d.C, 10, 21); o.wt = z(); for (let i = 1; i < N; i++) { const a = w.wt1[i - 1] - w.wt2[i - 1], b = w.wt1[i] - w.wt2[i]; if (a <= 0 && b > 0 && w.wt1[i] < -53) o.wt[i] = 1; if (a >= 0 && b < 0 && w.wt1[i] > 53) o.wt[i] = -1; }
  const td = IND.td(d.H, d.L, d.C); o.td = z(); for (let i = 0; i < N; i++) { if (td.dn[i] === 9) o.td[i] = 1; if (td.up[i] === 9) o.td[i] = -1; }
  const s1 = ADV.stoch(d), g = ADV.group(d, 6), s2 = ADV.stoch(g), k2 = ADV.alignTf(d.T, d.tfSec, g.T, g.tfSec, s2.K, false);
  o.stoch = z(); for (let i = 1; i < N; i++) { if (s1.K[i] > s1.D[i] && s1.K[i - 1] <= s1.D[i - 1] && s1.D[i] < 25 && k2[i] < 30) o.stoch[i] = 1; if (s1.K[i] < s1.D[i] && s1.K[i - 1] >= s1.D[i - 1] && s1.D[i] > 75 && k2[i] > 70) o.stoch[i] = -1; }
  const bb = IND.bb(d.C, 20, 2); o.bb = z(); for (let i = 1; i < N; i++) { if (d.C[i - 1] < bb.lo[i - 1] && d.C[i] > bb.lo[i]) o.bb[i] = 1; if (d.C[i - 1] > bb.up[i - 1] && d.C[i] < bb.up[i]) o.bb[i] = -1; }
  const nw = IND.nweEndpoint(d.C, 8, 3); o.nwe = z(); for (const a of nw.arrows) o.nwe[a.i] = a.dir === 'up' ? 1 : -1;
  const sm = ADV.smc(d); o.choch = z(); o.bos = z(); for (const b of sm.brk) (b.k === 'BOS' ? o.bos : o.choch)[b.i] = b.dir;
  o.obk = z(); for (const x of sm.ob) for (let i = x.from + 1; i < Math.min(N, x.end ?? N); i++) if (d.L[i] <= x.hi && d.H[i] >= x.lo) { const c = d.C[i] - d.O[i]; if (Math.sign(c) === x.dir) { o.obk[i] = x.dir; } break; }
  o.vp = z(); let P = null; for (let i = 200; i < N; i++) { if (i % 3 === 0) P = ADV.profile(d, i - 150, i - 1, 24, 70); if (!P) continue; if (d.L[i] < P.val && d.C[i] > P.val) o.vp[i] = 1; else if (d.H[i] > P.vah && d.C[i] < P.vah) o.vp[i] = -1; }
  const sq = ADV.squeeze(d); o.sq = z(); for (let i = 1; i < N; i++) if (sq.on[i - 1] && !sq.on[i]) o.sq[i] = Math.sign(sq.v[i]) || 0;
  o.volx = z(); const va = F.sma(d.V, 20); for (let i = 1; i < N; i++) if (d.V[i] > 2.5 * va[i - 1]) { const r = d.H[i] - d.L[i], p = r ? (d.C[i] - d.L[i]) / r : 0.5; if (p > 0.6 && Math.min(d.O[i], d.C[i]) - d.L[i] > 0.45 * r) o.volx[i] = 1; if (p < 0.4 && d.H[i] - Math.max(d.O[i], d.C[i]) > 0.45 * r) o.volx[i] = -1; }
  o.rsiX = z(); for (let i = 1; i < N; i++) { if (rsi[i - 1] < 30 && rsi[i] >= 30) o.rsiX[i] = 1; if (rsi[i - 1] > 70 && rsi[i] <= 70) o.rsiX[i] = -1; }
  // 상태(필터)
  const st = { up: z(), up50: z(), rsiLow: z() }; for (let i = 1; i < N; i++) { st.up[i] = d.C[i] > e200[i] ? 1 : fin(e200[i]) ? -1 : 0; st.up50[i] = e50[i] > e200[i] ? 1 : fin(e200[i]) ? -1 : 0; }
  return { o, st, atr, h };
}
// 같은 거리 손절·익절 (k×ATR) → 동전 던지기 = 50%. 같은 봉에 둘 다 닿으면 손절로 셈. fee = 왕복 비용
function sim(d, atr, i, dir, k = 2, rr = 1, max = 120, fee = 0.001) {
  const e = d.C[i], r = k * atr[i]; if (!(r > 0) || i + 5 >= d.N) return null; const sl = e - dir * r, tp = e + dir * r * rr;
  for (let j = i + 1; j < Math.min(d.N, i + max); j++) { const L = dir > 0 ? d.L[j] <= sl : d.H[j] >= sl, W = dir > 0 ? d.H[j] >= tp : d.L[j] <= tp; if (L) return { w: 0, r: -1 - fee * e / r, j }; if (W) return { w: 1, r: rr - fee * e / r, j }; }
  if (i + max >= d.N) return null; const x = dir * (d.C[i + max - 1] - e) / r; return { w: x > 0 ? 1 : 0, r: x - fee * e / r, j: i + max };
}
