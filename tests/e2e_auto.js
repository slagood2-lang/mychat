// 7차 자동 분석 점검 (가짜 시세): 지표 14종 오류 · 켜고 끄기 · 회원 잠금 · 한 번만 추가 · 미래 안 봄 · 준비: npm i playwright lightweight-charts@5.2.1
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/npm-tools/node_modules/playwright'); }
const fs = require('fs'), path = require('path'), HTML = __dirname + '/../index.html';
const LWC = fs.readFileSync(path.join(path.dirname(require.resolve('lightweight-charts/package.json')), 'dist/lightweight-charts.standalone.production.js'), 'utf8');
const TF = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '8h': 28800, '12h': 43200, '1d': 86400, '3d': 259200, '1w': 604800, '1M': 2592000 };
const mem = {}; // 간격마다 고정된 무작위 걸음
function series(iv) { if (mem[iv]) return mem[iv]; const sec = TF[iv] || 3600, last = Math.floor(Date.now() / 1000 / sec) * sec, n = 2600, o = []; let s = 12345 + sec, p = 60000; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < n; i++) { const a = p; let h = a, l = a; for (let k = 0; k < 8; k++) { p *= Math.exp((r() + r() + r() - 1.5) * 0.006); h = Math.max(h, p); l = Math.min(l, p); } const v = 100 + r() * 200, t = (last - (n - 1 - i) * sec) * 1000; o.push([t, a.toFixed(1), h.toFixed(1), l.toFixed(1), p.toFixed(1), v.toFixed(3), t + sec * 1000 - 1, (v * p).toFixed(1), 100, (v * r()).toFixed(3), '3000000', '0']); } return mem[iv] = o; }
const kl = u => { const q = u.searchParams, e = +q.get('endTime') || Infinity, s = +q.get('startTime') || 0; return series(q.get('interval')).filter(x => x[0] <= e && x[0] >= s).slice(-(+q.get('limit') || 500)); };
const sym = (s, b) => ({ symbol: s, baseAsset: b, quoteAsset: 'USDT', status: 'TRADING', contractType: 'PERPETUAL', underlyingType: 'COIN', pricePrecision: 1, onboardDate: 1569398400000, filters: [{ filterType: 'PRICE_FILTER', tickSize: '0.10' }] });
let pass = 0, fail = 0; const ok = (n, v, x = '') => { v ? pass++ : fail++; console.log((v ? '통과 ' : '실패 ') + n, v ? '' : x); };
(async () => {
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [];
  async function open(lvl, store) {
    const ctx = await b.newContext({ viewport: { width: 1600, height: 950 } }), page = await ctx.newPage();
    page.on('pageerror', e => errs.push('PAGE ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); });
    await page.addInitScript(([lvl, store]) => { if (localStorage.t) return; localStorage.t = 1; if (lvl) localStorage.setItem('top2.member', JSON.stringify({ h: 'x', lvl })); if (store) localStorage.setItem('mc.v1', JSON.stringify(store)); }, [lvl, store]);
    await page.routeWebSocket(/.*/, ws => { if (/@kline_/.test(ws.url())) page.feed = ws; });
    await page.route('**/*', async route => {
      const u = new URL(route.request().url()), json = o => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
      if (u.host === 'app.test' && u.pathname.endsWith('.html')) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(HTML) });
      if (u.href.includes('lightweight-charts')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: LWC });
      if (u.pathname.endsWith('/exchangeInfo')) return json({ symbols: [sym('BTCUSDT', 'BTC'), sym('ETHUSDT', 'ETH')] });
      if (u.pathname.endsWith('/klines')) return json(kl(u));
      if (u.pathname.endsWith('/ticker/24hr')) return json(['BTCUSDT', 'ETHUSDT'].map(s => ({ symbol: s, lastPrice: '60000', priceChangePercent: '1.23', quoteVolume: '5000000000', openPrice: '59000' })));
      if (u.pathname.endsWith('/v5/market/tickers')) { page.oiCalls = (page.oiCalls || 0) + 1; return json({ retCode: 0, time: Date.now(), result: { list: [{ symbol: 'BTCUSDT', openInterest: String(page.oiNow || 91000) }] } }); }
      if (u.pathname.endsWith('/open-interest')) return json({ retCode: 0, result: { list: Array.from({ length: 200 }, (_, i) => ({ openInterest: String(90000 + 3000 * Math.sin(i / 5)), timestamp: String(Math.floor(Date.now() / 144e5) * 144e5 - i * 144e5) })), nextPageCursor: '' } });
      if (u.pathname.endsWith('/hashrate/all')) return json({ hashrates: Array.from({ length: 1500 }, (_, i) => ({ timestamp: Math.floor(Date.now() / 864e5) * 86400 - (1500 - i) * 86400, avgHashrate: 6e20 * (1 + 0.2 * Math.sin(i / 45)) + i * 1e17 })) });
      if (u.pathname.endsWith('/v1/nvts')) return json(Array.from({ length: 1400 }, (_, i) => ({ unixTs: Math.floor(Date.now() / 864e5) * 86400 - (1407 - i) * 86400, nvts: 100 + 60 * Math.sin(i / 60) })));
      return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
    });
    await page.goto('http://app.test/index.html?symbol=BTCUSDT.P&tf=4h'); await page.waitForFunction(() => typeof CH !== 'undefined' && CH.data && CH.data.N > 100, null, { timeout: 30000 }); await page.waitForTimeout(1500); return page;
  }
  let p = await open(2, { tf: '4h', key: 'BINANCE:BTCUSDT', layoutId: 'live', layout: [{ id: 'vol_1', type: 'vol', visible: true, p: {} }, { id: 'ema_1', type: 'ema', visible: true, p: { len: 77 } }] });
  let lay = await p.evaluate(() => CH.layout.map(x => x.type + (x.p.len || '')));
  ok('쓰던 지표 그대로 + 자동 분석 6종 한 번 추가', lay[0] === 'vol' && lay[1] === 'ema77' && ['harmpro', 'elliott', 'liq', 'combo', 'chartpat', 'overlap'].every(t => lay.filter(x => x === t).length === 1), lay.join());
  await p.screenshot({ path: '/tmp/auto1.png' });
  const T = ['combo', 'harmpro', 'harm', 'elliott', 'chartpat', 'overlap', 'liq', 'vpfr', 'vplux', 'smc', 'rsidiv', 'cmstoch', 'squeeze', 'cvd', 'hashrib', 'nvts'];
  for (const t of T) { const r = await p.evaluate(async t => { for (const x of [...CH.layout]) CH.removeIndicator(x); const i = CH.addIndicator(t); await new Promise(r => setTimeout(r, 900)); const e = document.querySelector(`#legend .lg-row[data-id="${i.id}"]`); return { err: e.classList.contains('err'), v: e.querySelector('.vals').textContent.trim() }; }, t); ok(t + ' · ' + r.v.slice(0, 90), !r.err && r.v && !/못함|불러오는/.test(r.v), JSON.stringify(r)); await p.screenshot({ path: `/tmp/a_${t}.png` }); }
  // 실시간: 0.2초마다 쉬지 않고 시세가 와도 지표가 약 1초마다 다시 계산되는지 · 미결제약정이 늘면 히트맵에 들어가는지
  { await p.evaluate(() => { for (const x of [...CH.layout]) CH.removeIndicator(x); CH.addIndicator('liq'); }); await p.waitForTimeout(1500);
    const k = series('4h'), last = k[k.length - 1], px = +last[4], send = c => p.feed && p.feed.send(JSON.stringify({ e: 'kline', s: 'BTCUSDT', k: { t: last[0], T: last[6], i: '4h', o: last[1], h: String(Math.max(+last[2], c)), l: String(Math.min(+last[3], c)), c: String(c), v: last[5], q: last[7], n: 100, V: last[9], Q: last[10], x: false } }));
    const sum = () => p.evaluate(() => { const q = CH.debugInd('liq'); return { s: [...q.mL].reduce((a, b) => a + b, 0) + [...q.mS].reduce((a, b) => a + b, 0), oi: q.liveOi && q.liveOi.oi, px: CH.data.C.at(-1), info: document.querySelector('#legend').textContent }; });
    await p.evaluate(() => { window.__n = 0; window.__q = null; window.__i = setInterval(() => { const q = CH.debugInd('liq'); if (q !== window.__q) { window.__q = q; window.__n++; } }, 50); });
    for (let i = 0; i < 20; i++) { send(px * (1 + (i % 5) * 1e-4)); await p.waitForTimeout(200); } const s1 = await sum(), n = await p.evaluate(() => window.__n); ok('시세가 쉬지 않고 와도 지표를 약 1초마다 다시 계산 (4초에 ' + n + '번)', n >= 4 && n <= 9 && s1.px !== px, JSON.stringify(s1));
    p.oiNow = 140000; for (let i = 0; i < 60; i++) { send(px * (1 + (i % 5) * 1e-4)); await p.waitForTimeout(200); } const s2 = await sum(); ok('미결제약정이 늘면 히트맵에 바로 쌓임', s2.oi === 140000 && s2.s > s1.s * 1.02 && /실시간 \d\d:\d\d:\d\d/.test(s2.info), JSON.stringify([s1.s, s2.s, s2.oi, s2.info.slice(0, 200)]));
    const c0 = await p.evaluate(() => CH.debugInd('liq').up[0].p); send(c0 * 1.003); await p.waitForTimeout(1600); ok('가격이 지나간 청산 자리는 바로 사라짐', await p.evaluate(c => { const q = CH.debugInd('liq'); return !q.up.some(x => Math.abs(x.p / c - 1) < 1e-3); }, c0)); }
  // 매물대: 중요한 구간만
  { const r = await p.evaluate(async () => { const o = {}; for (const t of ['vpfr', 'vplux']) { const i = CH.addIndicator(t); await new Promise(r => setTimeout(r, 400)); const q = CH.debugInd(t); o[t] = { n: q.nd.length, poc: q.r.poc >= q.nd[0].lo && q.r.poc <= q.nd[0].hi, rows: q.nd.reduce((a, x) => a + x.b - x.a + 1, 0) / q.r.rows, sep: q.nd.every((x, k) => q.nd.every((y, j) => j === k || x.a > y.b || x.b < y.a)) }; CH.removeIndicator(i); } return o; }); ok('매물대는 중요한 구간만 (1~3곳 · POC 포함 · 안 겹침)', ['vpfr', 'vplux'].every(t => r[t].n >= 1 && r[t].n <= 3 && r[t].poc && r[t].sep && r[t].rows < 0.62), JSON.stringify(r)); }
  const names = await p.evaluate(() => [...ADV.PAT, ...ADV.PAT2].map(x => x.n).join()); ok('하모닉 26종', names.split(',').length === 26); ok('가틀리 → 대틀릭 이름', /대틀릭/.test(names) && !/가틀/.test(names));
  // 켜고 끄기 메뉴
  const click = async n => { await p.click('#autoBtn'); await p.click(`.menu button:has-text("${n}")`); await p.waitForTimeout(300); };
  await p.evaluate(() => { for (const x of [...CH.layout]) CH.removeIndicator(x); });
  await click('청산 히트맵'); ok('메뉴로 켜기', await p.evaluate(() => CH.layout.some(x => x.type === 'liq' && x.visible)));
  await click('청산 히트맵'); ok('메뉴로 끄기 (설정은 남음)', await p.evaluate(() => CH.layout.some(x => x.type === 'liq' && !x.visible)));
  await p.reload(); await p.waitForFunction(() => typeof CH !== 'undefined' && CH.data && CH.data.N > 100); await p.waitForTimeout(800);
  ok('새로 열어도 꺼진 채 · 다시 추가 안 함', await p.evaluate(() => CH.layout.filter(x => x.type !== 'vol').length === 1 && !CH.layout.find(x => x.type === 'liq').visible), JSON.stringify(await p.evaluate(() => CH.layout.map(x => x.type + x.visible))));
  // 미래를 안 보는지: 잘라서 계산해도 같은 신호
  ok('미래 봉을 안 봄 (종합 · 하모닉 · 다이버전스 · 엘리엇 · 차트 패턴 · 겹침)', await p.evaluate(() => { const D = CH.data, mk = n => ({ T: D.T.slice(0, n), O: D.O.slice(0, n), H: D.H.slice(0, n), L: D.L.slice(0, n), C: D.C.slice(0, n), V: D.V.slice(0, n), N: n, tfSec: 14400 }), f = (d, n) => JSON.stringify([ADV.combo(d).filter(x => x.i < n).map(x => [x.i, x.dir]), ADV.harmonics(d).filter(h => h.sig != null && h.sig < n).map(h => [h.sig, h.pat]), ADV.divergence(d).list.filter(x => x.sig < n).map(x => [x.sig, x.dir]), ADV.waveSignals(d).filter(x => x.sig < n).map(x => [x.sig, x.k]), ADV.chartPatterns(d).filter(x => x.sig != null && x.sig < n).map(x => [x.sig, x.k]), ADV.overlaps(d).filter(x => x.i < n).map(x => [x.i, x.k])]); const full = mk(D.N); return [700, 1001, 1313, 1400].every(n => n >= D.N || f(full, n) === f(mk(n), n)); }));
  // 묶음째 켜고 끄기: 끌 때 켜져 있던 것만 되돌림 · 새로 열어도 유지 · 거래량 등 아래 칸은 그대로
  { await p.evaluate(() => { for (const x of [...CH.layout]) CH.removeIndicator(x); for (const t of ['ema', 'ma', 'vol', 'harmpro', 'elliott', 'overlap']) CH.addIndicator(t); CH.toggleIndicator(CH.layout.find(x => x.type === 'elliott')); });
    const vis = () => p.evaluate(() => CH.layout.filter(x => x.visible).map(x => x.type).join()), rows = () => p.evaluate(() => [...document.querySelectorAll('#legend .lg-pane[data-pane="0"] .lg-row')].length);
    await p.waitForTimeout(300); const v0 = await vis(), r0 = await rows(); await p.click('.lg-grp[data-g="auto"]'); await p.waitForTimeout(300); const v1 = await vis(), r1 = await rows();
    ok('아래 묶음(자동 분석)만 한 번에 끄기 + 줄 접힘', v0 === 'ema,ma,vol,harmpro,overlap' && v1 === 'ema,ma,vol' && r1 === r0 - 3, [v0, v1, r0, r1].join(' | '));
    await p.reload(); await p.waitForFunction(() => typeof CH !== 'undefined' && CH.data && CH.data.N > 100); await p.waitForTimeout(800); await p.click('.lg-grp[data-g="base"]'); await p.waitForTimeout(300); const v2 = await vis();
    await p.click('.lg-grp[data-g="auto"]'); await p.waitForTimeout(300); const v3 = await vis(); ok('새로 연 뒤 위 묶음 끄기 · 아래 묶음은 켜져 있던 것만 되돌림', v2 === 'vol' && v3 === 'vol,harmpro,overlap', v2 + ' | ' + v3);
    await p.click('#autoBtn'); await p.click('.menu button:has-text("기본 지표 모두 켜기")'); await p.waitForTimeout(300); ok('⚡ 메뉴에서 묶음 켜기', await vis() === v0, await vis());
    await p.click('#indOffBtn'); await p.waitForTimeout(200); const a = await vis(); await p.click('#indOffBtn'); await p.waitForTimeout(300); ok('모두 끄기 · 다시 켜기와 함께 써도 그대로', a === '' && await vis() === v0, a + ' | ' + await vis()); await p.screenshot({ path: '/tmp/grp.png' }); }
  // 간격 바꾸기 · 로그/일반
  for (const tf of ['1h', '1d', '1w', '1M']) { await p.evaluate(tf => { for (const t of ['combo', 'harmpro', 'elliott', 'vpfr', 'smc', 'cmstoch']) if (!CH.layout.some(x => x.type === t)) CH.addIndicator(t); return CH.load('BINANCE:BTCUSDT', tf); }, tf); await p.waitForTimeout(700); ok(tf + ' 봉에서 오류 없음', await p.evaluate(() => !document.querySelector('#legend .lg-row.err'))); }
  await p.click('#indBtn'); await p.click('#icat button[data-c="auto"]'); ok('지표 창 자동 분석 16종', await p.evaluate(() => document.querySelectorAll('#il .ind-item[data-t]').length) === 16);
  // 회원 (승인 전): 종합·PRO는 잠김
  p = await open(1); ok('일반 회원: 종합·PRO 숨김, 나머지는 보임', await p.evaluate(() => { const t = [...document.querySelectorAll('#legend .lg-row')].map(x => x.textContent).join(); return !/종합 신호|하모닉 PRO|겹침 자리/.test(t) && /엘리엇/.test(t); }));
  await p.click('#autoBtn'); ok('일반 회원 메뉴에 🔒', await p.evaluate(() => [...document.querySelectorAll('.menu button')].filter(x => x.textContent.includes('🔒')).length === 3));
  p = await open(0); await p.click('#autoBtn'); ok('회원 아님: 구독 창', await p.evaluate(() => !!document.querySelector('dialog[open] #gTg')));
  ok('화면 오류 0', !errs.length, errs.slice(0, 5).join('\n')); console.log(`${pass} 통과 · ${fail} 실패`); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
