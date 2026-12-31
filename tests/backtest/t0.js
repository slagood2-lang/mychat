// 계산 점검: 미래 봉을 안 보는지 + 무작위 시세에서 승률이 50% 근처인지
const fs=require('fs');const h=fs.readFileSync(__dirname + '/../../index.html','utf8');
const a=h.indexOf('const IND = (() =>'),b=h.indexOf('// ============================================================\n// FibScan');
const src=h.slice(a,b)+fs.readFileSync(__dirname+'/feat.js','utf8')+';({IND,PACK,ADV,feats,sim})';
module.exports=eval(src);
if(require.main===module){const {ADV,feats,sim}=module.exports;
function rnd(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function walk(N,seed){const r=rnd(seed),d={T:[],O:[],H:[],L:[],C:[],V:[],N,tfSec:3600};let p=30000;for(let i=0;i<N;i++){const o=p;let hi=o,lo=o;for(let k=0;k<12;k++){p*=Math.exp((r()+r()+r()-1.5)*0.004);hi=Math.max(hi,p);lo=Math.min(lo,p)}d.T.push(1.7e9+i*3600);d.O.push(o);d.H.push(hi);d.L.push(lo);d.C.push(p);d.V.push(50+r()*100)}return d}
const d=walk(5000,7);console.time('h');const H=ADV.harmonics(d,{});console.timeEnd('h');console.log(H.length,H.filter(x=>x.sig!=null).length,Object.entries(H.reduce((a,x)=>(a[x.pat+x.state]=(a[x.pat+x.state]||0)+1,a),{})).join(' '));
// 미래 안 보는지: 앞부분만 잘라 계산해도 같은 신호가 나와야 함
const cut=n=>{const o={...d,N:n};for(const k of 'TOHLCV')o[k]=d[k].slice(0,n);return o};
const f=feats(d);let bad={};for(const n of [1500,2222,3100,4000]){const g=feats(cut(n));for(const k in f.o)for(let i=0;i<n;i++)if(f.o[k][i]!==g.o[k][i])bad[k]=(bad[k]||0)+1}console.log('lookahead diffs',bad);
let R={};for(let s=1;s<=12;s++){const q=walk(5000,s*97),g=feats(q);for(const k in g.o)for(let i=250;i<q.N;i++)if(g.o[k][i]){const x=sim(q,g.atr,i,g.o[k][i],2,1,120,0);if(x){(R[k]||=[0,0]);R[k][0]+=x.w;R[k][1]++}}}
console.log('무작위 시세 승률 (50 근처여야 함)',Object.entries(R).map(([k,[w,n]])=>k+' '+(100*w/n).toFixed(1)+'/'+n).join('  '));
console.time('liq');const q=ADV.liquidation(d,{});console.timeEnd('liq');console.log(q.segs.length,q.n,q.up,q.dn);
for(const L of [8,13,21]){const e=ADV.elliott(d,L);console.log(L,e.waves.length,e.waves.filter(x=>x.kind=='imp').length,e.cur&&[e.cur.next,e.cur.targets,e.cur.inval])}
console.log(ADV.profile(d,4850,4999,24,70).poc)}
