// 1) 신호별 승률: 고르는 구간(앞 60%) / 검증 구간(뒤 40%)
window.BT1=async function(tfs=['4h','1h']){const out={};BT.f||={};
for(const key of Object.keys(BT.data)){const [s,tf]=key.split('|');if(!tfs.includes(tf))continue;const d=BT.data[key];BT.f[key]||=feats(d);await new Promise(r=>setTimeout(r));}
return 'ok '+Object.keys(BT.f).length};
window.BTS=function(tf,sig,opt={}){const {k=2,rr=1,fee=0.001,cd=3}=opt;const R={tr:[0,0,0],te:[0,0,0]};let mon=new Set();
for(const key in BT.f){if(!key.endsWith('|'+tf))continue;const d=BT.data[key],f=BT.f[key],a=sig(f,d),cut=Math.floor(d.N*.6);let last=-99;
for(let i=250;i<d.N;i++){if(!a[i]||i-last<cd)continue;last=i;const x=sim(d,f.atr,i,a[i],k,rr,120,fee);if(!x)continue;if(i<cut&&x.j>=cut)continue;const r=i<cut?R.tr:R.te;r[0]+=x.w;r[1]++;r[2]+=x.r}}
const p=r=>r[1]?(100*r[0]/r[1]).toFixed(1)+'%/'+r[1]+' R'+(r[2]/r[1]).toFixed(3):'-';return p(R.tr)+' | '+p(R.te)};
window.vote=(keys,win,min,filt)=>(f)=>{const N=f.atr.length,o=new Int8Array(N),L=keys.map(()=>[-999,-999]);let was=0;for(let i=0;i<N;i++){let u=0,n=0;keys.forEach((k,j)=>{const v=f.o[k][i];if(v>0)L[j][0]=i;if(v<0)L[j][1]=i;if(i-L[j][0]<win)u++;if(i-L[j][1]<win)n++});let c=u>=min&&u>n?1:n>=min&&n>u?-1:0;if(c&&filt&&!filt(f,i,c))c=0;o[i]=c&&c!==was?c:0;was=c}return o};
