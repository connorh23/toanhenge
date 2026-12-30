// window's figures vs the full oversampled pedal model
const fs=require('fs');const {M,K}=new Function(fs.readFileSync(__dirname+'/../src/dsp.js','utf8')+fs.readFileSync(__dirname+'/../src/meter.js','utf8')+';const M=makeCore();return{M,K:()=>makeMeter(M)}')();
const FS=48000,base={volL:.6,toneL:.45,gainL:.4,cut:.5,blend:1/3,volH:.55,toneH:.6,gainH:.55,lo:1,hi:1,clipL:1,clipH:1};
const tones=[[82,1],[196,.7],[392,.5],[790,.3],[1570,.15],[3130,.08],[6270,.04]];
const db=x=>20*Math.log10(x);let worst={quiet:0,loud:0};
for(const [name,q,a] of[['quiet',{},.0003],['quiet max',{gainL:1,gainH:1,toneL:1,toneH:1},.0001],['quiet blend',{blend:1,cut:.3},.0003],['quiet gap',{blend:0},.0003],['loud gap',{blend:0},.12],['quiet low only',{hi:0},.0003],['loud defaults',{},.12],['loud LEDs',{clipL:0,clipH:0,gainL:.8,gainH:.8},.15],['loud thick only',{hi:0,clipL:2,cut:.7},.12],['loud smooth only',{lo:0,clipH:2,cut:.2},.12],['loud stacked',{blend:1,clipL:0,clipH:2},.15]]){
  const p={...base,...q},n=FS*2,x=new Float32Array(n),y=new Float32Array(n);for(let i=0;i<n;i++)for(const[f,g]of tones)x[i]+=a*g*Math.sin(2*Math.PI*f*i/FS+f);
  const c=new M.Core(FS);c.set({...p,cab:0,out:-20});c.snap();c.process(x,y,n);const k=K();let r;const t=process.hrtime.bigint();for(let j=0;j<12;j++)r=k.run({x:x.subarray(FS+j*3000,FS+j*3000+k.LEN),fs:FS,p});const ms=Number(process.hrtime.bigint()-t)/12e6;
  const H=(s,f)=>{let u=0,v=0;for(let i=FS;i<n;i++){u+=s[i]*Math.cos(2*Math.PI*f*i/FS);v+=s[i]*Math.sin(2*Math.PI*f*i/FS)}return Math.hypot(u,v)};
  const row=tones.map(([f])=>{const b=Math.round(3*Math.log2(f/50)),g=k.gains(f,p,{lo:r.lo?.b[b],hi:r.hi?.b[b]}),m=db(H(y,f)*10/H(x,f)),d=db(g.out);const w=name.split(' ')[0];worst[w]=Math.max(worst[w],Math.abs(d-m));return`${d.toFixed(1)}/${m.toFixed(1)}`});
  console.log(name.padEnd(17),row.join('  '),'| od',r.lo?.all.toFixed(1),r.hi?.all.toFixed(1),'|',ms.toFixed(1)+'ms')}
console.log('window/model dB. worst',worst);
