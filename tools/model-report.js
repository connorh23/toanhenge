const fs=require('fs');const M=new Function(fs.readFileSync(process.argv[2]||__dirname+'/../src/dsp.js','utf8')+';return makeCore()')();
const FS=48000,N=48000;
function tone(p,f,amp,raw){const c=new M.Core(FS);c.set({cab:0,out:0,...p});c.snap();const n=N*1.5|0,i=new Float32Array(n),o=new Float32Array(n);for(let k=0;k<n;k++)i[k]=amp*Math.sin(2*Math.PI*f*k/FS);c.env=1;c.process(i,o,n);const y=o.subarray(n-N);if(raw)return y;return h(y,f)}
function h(y,f){let a=0,b=0;for(let k=0;k<N;k++){a+=y[k]*Math.cos(2*Math.PI*f*k/FS);b+=y[k]*Math.sin(2*Math.PI*f*k/FS)}return 2*Math.hypot(a,b)/N}
const db=x=>(20*Math.log10(x)).toFixed(2);
const flat={lo:0,hi:0,force:1};
console.log('cutoff',[0,.5,1].map(M.cutoffHz));
for(const bl of [0,1/3,.5,1])for(const cut of[0,.5,1])console.log('clean sum bl',bl,'cut',cut,[60,200,480,1000,3000,10000].map(f=>db(tone({...flat,cut,blend:bl},f,.05)/.05)).join(' '));
// drive stage alone
const core=new M.Core(FS);
const D=(ch,x,set,amp,f,t=1)=>{const c=new M.Core(FS);c.set({[ch==='lo'?'gainL':'gainH']:x,clipL:set,clipH:set,toneL:t,toneH:t});c.snap();const d=c[ch],F=c.f,n=F*1.25|0,y=new Float64Array(F);for(let k=0;k<n;k++){const v=d.run(amp*Math.sin(2*Math.PI*f*k/F));if(k>=n-F)y[k-(n-F)]=v}
 const H=m=>{let a=0,b=0;for(let k=0;k<F;k++){a+=y[k]*Math.cos(2*Math.PI*f*m*k/F);b+=y[k]*Math.sin(2*Math.PI*f*m*k/F)}return 2*Math.hypot(a,b)/F};
 let mx=-9,mn=9;for(const v of y){mx=Math.max(mx,v);mn=Math.min(mn,v)}const h1=H(1);let t2=0;for(let m=2;m<12;m++)t2+=H(m)**2;return{gain:db(h1/amp),max:mx.toFixed(2),min:mn.toFixed(2),rms:db(Math.sqrt(y.reduce((a,b)=>a+b*b,0)/F)),h2:(H(2)/h1*100).toFixed(1),thd:(Math.sqrt(t2)/h1*100).toFixed(1)}};
console.log('small-signal gain lo min/max @700',D('lo',0,0,1e-4,700).gain,D('lo',1,0,1e-4,700).gain,'hi @1500',D('hi',0,0,1e-4,1500).gain,D('hi',1,0,1e-4,1500).gain);
for(const ch of['lo','hi'])for(const s of[0,1,2])for(const a of[.02,.13])console.log(ch,'set',s,'amp',a,JSON.stringify(D(ch,.5,s,a,ch==='lo'?200:1000)));
// aliasing: 5 kHz hot tone, inharmonic energy
{const y=tone({lo:0,hi:1,gainH:1,volH:1,toneH:1,clipH:1,cut:.3},4999,.3,1);let tot=0;for(const v of y)tot+=v*v;tot/=N;let harm=0;for(let m=1;m*4999<24000;m++)harm+=h(y,4999*m)**2/2;console.log('alias/total dB',(10*Math.log10(Math.abs(tot-harm)/tot)).toFixed(1))}
{const c=new M.Core(FS);const i=new Float32Array(128),o=new Float32Array(128);const t=process.hrtime.bigint();for(let b=0;b<3750;b++){for(let k=0;k<128;k++)i[k]=.3*Math.sin((b*128+k)*.05)+.1*(Math.random()-.5);c.process(i,o,128)}console.log('CPU % of realtime',(Number(process.hrtime.bigint()-t)/1e9/10*100).toFixed(1))}
// latency
{const c=new M.Core(FS);c.set({...flat,cab:0,out:0});c.snap();const i=new Float32Array(400),o=new Float32Array(400);i[10]=.1;c.process(i,o,400);let b=0;for(let k=0;k<400;k++)if(Math.abs(o[k])>Math.abs(o[b]))b=k;console.log('latency samples',b-10)}
// robustness: random switching with loud noise
{const c=new M.Core(44100);let bad=0,mx=0;const i=new Float32Array(128),o=new Float32Array(128);for(let b=0;b<20000;b++){if(b%20==0)c.set({lo:Math.random()>.5?1:0,hi:Math.random()>.5?1:0,clipL:Math.random()*3|0,clipH:Math.random()*3|0,gainL:Math.random(),gainH:Math.random(),cut:Math.random(),blend:Math.random(),volL:Math.random(),toneH:Math.random()});for(let k=0;k<128;k++)i[k]=(Math.random()*2-1)*(b%7<3?8:.2);c.process(i,o,128);for(const v of o){if(!isFinite(v))bad++;mx=Math.max(mx,Math.abs(v))}}console.log('stress non-finite',bad,'max',mx)}
