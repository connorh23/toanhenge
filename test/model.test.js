// Guards on the audio model. The numbers are the v0.6 design's, and the Slope's are its version 0.5 design page's; change them only when the design changes.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const src=f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8');
const {M,meter}=new Function(src('dsp.js')+src('meter.js')+';const M=makeCore();return{M,meter:()=>makeMeter(M)}')();
const FS=48000,TAU=2*Math.PI,db=x=>20*Math.log10(x);
const BASE={volL:.6,toneL:.45,gainL:.4,cut:.5,blend:1/3,volH:.55,toneH:.6,gainH:.55,lo:1,hi:1,clipL:1,clipH:1};
const near=(got,want,tol,what)=>assert.ok(Math.abs(got-want)<=tol,`${what}: got ${got.toFixed(2)}, want ${want} ± ${tol}`);
const level=(y,f,from)=>{let a=0,b=0;for(let i=from;i<y.length;i++){a+=y[i]*Math.cos(TAU*f*i/FS);b+=y[i]*Math.sin(TAU*f*i/FS)}return 2*Math.hypot(a,b)/(y.length-from)};
const run=(p,x,out=0)=>{const c=new M.Core(FS);c.set({...p,cab:0,out});c.snap();c.env=1;const y=new Float32Array(x.length);c.process(x,y,x.length);return y};
const sine=(f,a,n)=>Float32Array.from({length:n},(_,i)=>a*Math.sin(TAU*f*i/FS));
// force keeps the circuit in the path; with both channels off the pedal is otherwise in bypass
const clean=(p,f)=>db(level(run({...BASE,lo:0,hi:0,force:1,...p},sine(f,.05,FS*1.5)),f,FS/2)/.05);

test('cutoff knob covers the design range',()=>{
  near(M.cutoffHz(0),100,2,'minimum Hz');near(M.cutoffHz(.5),480,5,'middle Hz');near(M.cutoffHz(1),3165,30,'maximum Hz');
  near(M.cutoffHz(0,M.PEDALS.bedrock),47,1,'Bedrock minimum Hz');near(M.cutoffHz(1,M.PEDALS.bedrock),1490,20,'Bedrock maximum Hz')});

test('clean bands sum almost flat at Split and Full, and leave a gap at Gap',()=>{
  for(const blend of[1/3,1])for(const f of[60,480,3000,10000])near(clean({blend},f),-.6,.6,`blend ${blend.toFixed(2)} at ${f} Hz, dB`);
  near(clean({blend:0},480),-8.2,.3,'Gap at the cutoff, dB')});

test('drive gain spans 21 to 41 dB, 27 to 48 on the Tombstone, 15 to 35 on the Cairns, and 15 to 35 then 21 to 41 on the Bedrock',()=>{
  for(const[pedal,min,max]of[['henge',20.7,41],['tomb',27,47.5],['cairn',15,34.8],['bedrock']])for(const[ch,f]of[['lo',700],['hi',1500]])for(const[g,want]of min?[[0,min],[1,max]]:ch==='lo'?[[0,15],[1,34.8]]:[[0,20.7],[1,41]]){
    const c=new M.Core(FS);c.set({pedal,gainL:g,gainH:g,toneL:1,toneH:1,dL:'none',dH:'none'});c.snap(); // no diodes: a Schottky leaks enough to trim the gain
    const n=c.f*1.25|0,from=n-c.f;let a=0,b=0;
    for(let k=0;k<n;k++){const v=c[ch].run(1e-4*Math.sin(TAU*f*k/c.f));if(k>=from){a+=v*Math.cos(TAU*f*k/c.f);b+=v*Math.sin(TAU*f*k/c.f)}}
    near(db(2*Math.hypot(a,b)/c.f/1e-4),want,.5,`${pedal} ${ch} gain ${g}, dB`)}});

test('the pedal adds no more than 4 samples of delay',()=>{
  const x=new Float32Array(400);x[10]=.1;const y=run({...BASE,lo:0,hi:0,force:1},x);
  let top=0;y.forEach((v,i)=>{if(Math.abs(v)>Math.abs(y[top]))top=i});assert.ok(top-10<=4,`delay ${top-10} samples`)});

test('output stays finite and bounded under loud noise and random switching',()=>{
  let seed=1;const rnd=()=>(seed=seed*16807%2147483647)/2147483647; // fixed sequence, so a failure repeats
  const c=new M.Core(44100),x=new Float32Array(128),y=new Float32Array(128);
  for(let b=0;b<8000;b++){
    if(b%20===0)c.set({pedal:['henge','tomb','cairn','bedrock','slope'][rnd()*5|0],atk:rnd(),dec:rnd(),sus:rnd(),rel:rnd(),sens:rnd(),retrig:rnd(),start:rnd(),sweep:rnd(),peak:rnd(),clean:rnd(),level:rnd(),mode:rnd()>.5?1:0,on:rnd()>.2?1:0,lo:rnd()>.5?1:0,hi:rnd()>.5?1:0,clipL:rnd()*3|0,clipH:rnd()*3|0,gainL:rnd(),gainH:rnd(),cut:rnd(),blend:rnd(),volL:rnd(),toneH:rnd()});
    for(let k=0;k<128;k++)x[k]=(rnd()*2-1)*(b%7<3?8:.2);
    c.process(x,y,128);for(const v of y)assert.ok(Number.isFinite(v)&&Math.abs(v)<=1,`block ${b}: ${v}`)}});

test('the overdrive window agrees with the audio model',()=>{
  const tones=[[82,1],[196,.7],[392,.5],[790,.3],[1570,.15],[3130,.08],[6270,.04]],n=FS*2;
  for(const[name,q,a,tol]of[['quiet',{},.0003,.6],['quiet gap',{blend:0},.0003,.6],['loud',{},.12,1.2],['loud LEDs',{clipL:0,clipH:0,gainL:.8,gainH:.8},.15,1.2],['quiet Tombstone',{pedal:'tomb'},.0001,.6],['loud Tombstone',{pedal:'tomb'},.12,1.2],['quiet Cairns',{pedal:'cairn'},.0003,.6],['loud Cairns',{pedal:'cairn'},.12,1.2],['quiet Bedrock',{pedal:'bedrock'},.0003,.6],['loud Bedrock',{pedal:'bedrock'},.12,1.2]]){
    const p={...BASE,...q},x=new Float32Array(n);for(let i=0;i<n;i++)for(const[f,g]of tones)x[i]+=a*g*Math.sin(TAU*f*i/FS+f);
    const y=run(p,x,-20),k=meter();let r;for(let j=0;j<12;j++)r=k.run({x:x.subarray(FS+j*3000,FS+j*3000+k.LEN),fs:FS,p});
    for(const[f]of tones){const b=Math.round(3*Math.log2(f/50)),shown=db(k.gains(f,p,{lo:r.lo?.b[b],hi:r.hi?.b[b]}).out);near(shown,+db(level(y,f,FS)*10/level(x,f,FS)).toFixed(2),tol,`${name} at ${f} Hz, dB`)}}});

test('the variants clip as the design describes: Tombstone first, Cairns last',()=>{
  const thd=(pedal,ch,clip,a)=>{const f=ch==='lo'?110:1000,c=new M.Core(FS);c.set({pedal,gainL:.35,gainH:.35,clipL:clip,clipH:clip});c.snap();
    const d=c[ch],F=c.f,n=F/10,y=[];for(let k=0;k<n*3;k++){const v=a*Math.sin(TAU*f*k/F);d.run(v);if(k>=n*2)y.push(v+d.vf)}
    const h=m=>{let x=0,z=0;for(let k=0;k<n;k++){x+=y[k]*Math.cos(TAU*f*m*k/F);z+=y[k]*Math.sin(TAU*f*m*k/F)}return Math.hypot(x,z)};let t=0;for(let m=2;m<12;m++)t+=h(m)**2;return 100*Math.sqrt(t)/h(1)};
  // Harmonic distortion in %, light and hard pick, from the design's sound sheets. Its Gain scale differs, so .35 here stands for its 60%.
  for(const[pedal,ch,clip,light,hard]of[['tomb','lo',0,19,31],['tomb','lo',1,22,27],['tomb','lo',2,16,22],['tomb','hi',0,30,31],['tomb','hi',1,22,27],
    ['cairn','lo',0,0,0],['cairn','lo',1,0,7],['cairn','lo',2,1,19],['cairn','hi',0,0,0],['cairn','hi',1,0,1],['cairn','hi',2,1,19]]){
    near(thd(pedal,ch,clip,.02),light,6,`${pedal} ${ch} ${clip} light, %`);near(thd(pedal,ch,clip,.15),hard,6,`${pedal} ${ch} ${clip} hard, %`)}});

/* The Slope */
const SLOPE={pedal:'slope',atk:.2,dec:.45,sus:.12,rel:.3,sens:.65,retrig:.95,start:.3,sweep:.68,peak:.6,clean:0,level:1,mode:1,on:1};
const slope=(q,x)=>{const c=new M.Core(FS),y=new Float32Array(x.length),log=[];c.set({...SLOPE,cab:0,out:0,...q});c.snap();for(let i=0;i<x.length;i+=1200){c.process(x.subarray(i,i+1200),y.subarray(i,i+1200),Math.min(1200,x.length-i));log.push(...c.meters().s)}
  const rows=[];for(let i=0;i<log.length;i+=6)rows.push(log.slice(i,i+6));return{y,rows}};
// bass-like notes, damped for 30 ms before the next one
const notes=(at,f,len)=>{const x=new Float32Array(FS*len);at.forEach((a,i)=>{const end=Math.min(len-1,(at[i+1]??1e9)-.03);for(let k=Math.ceil(a*FS);k<end*FS;k++){const t=k/FS-a;for(let h=1;h<8;h++)x[k]+=.15/h*Math.sin(TAU*f[i]*h*t+h)*Math.exp(-t*(.6+.5*h))}});return x};

test('the Slope filter covers the design range',()=>{
  [104,228,499,1092,2367].forEach((want,i)=>near(M.slopeCut(i/4,.25,.7),want,want*.01,`envelope at ${i*25}%, Hz`));
  near(M.slopeCut(0,0,0),46,1,'lowest, Hz');near(M.slopeCut(0,1,0),1000,30,'highest START, Hz');near(M.slopeCut(1,1,1),5000,300,'ceiling, Hz');
  near(db(M.slopeVca(1)),2,.5,'envelope mode at the top, dB')});

test('the Slope sounds the way its graph says, in both modes',()=>{
  // full SUSTAIN and a steady tone hold the envelope still
  for(const q of[{},{peak:0},{peak:1},{clean:.25},{clean:1},{level:.65},{mode:0},{mode:0,clean:.4}])for(const f of[60,440,1500,4000]){
    const p={...SLOPE,sus:1,sens:1,...q},e=M.slopeSustain(1),{y}=slope(p,sine(f,.05,FS*2));
    near(db(level(y,f,FS)/.05),db(M.slopeGain(f,p,M.slopeCut(e,p.start,p.sweep),M.slopeVca(e))),.5,`${JSON.stringify(q)} at ${f} Hz, dB`)}});

test('the Slope catches every slow note once, then rests',()=>{
  const at=[.2,1,1.8,2.6],{rows}=slope({},notes(at,[82.4,98,110,82.4],5)),hit=rows.flatMap((r,i)=>r[5]?[(i+1)*.008]:[]);
  assert.equal(hit.length,4,`starts at ${hit.map(t=>t.toFixed(2))}`);hit.forEach((t,i)=>near(t,at[i],.02,`note ${i+1}, s`));
  const top=Math.max(...rows.map(r=>r[2]));near(top,M.slopeCut(1,.3,.68),60,'fully open, Hz');
  assert.equal(rows.at(-1)[4],0);near(rows.at(-1)[2],M.slopeCut(0,.3,.68),3,'at rest, Hz')});

test('the Slope gate opens near the level the design page gives',()=>{
  // 27 mV peak with SENS fully up. The note is scaled to 60% and 140% of it.
  const x=notes([.1],[82.4],2),pk=x.reduce((m,v)=>Math.max(m,Math.abs(v)),0);near(M.slopeGate(1)/2*1e3,27,1,'most sensitive, mV');
  for(const[k,want]of[[.6,false],[1.4,true]])assert.equal(slope({sens:1},x.map(v=>v/pk*M.slopeGate(1)/2*k)).rows.some(r=>r[4]===1),want,`${k} of the level`)});

test('the Slope attack takes as long as its knob says',()=>{
  const x=notes([.1],[110],4);for(const atk of[.4,.7]){const{rows}=slope({atk,sus:1},x),top=M.slopeCut(1,.3,.68),i=rows.findIndex(r=>r[2]>top*.98),s=rows.findIndex(r=>r[5]);
    const want=M.slopeR(atk)*2.2e-6*1.1;near((i-s)*.008,want,want*.12+.012,`ATTACK ${atk}, s`)}});

test('the Slope in bypass passes the input untouched',()=>{
  const x=notes([.1],[110],2),{y,rows}=slope({on:0},x);for(let i=0;i<x.length;i++)assert.ok(Math.abs(y[i]-x[i])<1e-6);assert.ok(rows.every(r=>r[4]===-1))});

test('the Bedrock clips as the design describes and keeps the low B',()=>{
  const thd=(ch,clip,a)=>{const f=ch==='lo'?50:400,c=new M.Core(FS);c.set({pedal:'bedrock',gainL:.35,gainH:.35,clipL:clip,clipH:clip});c.snap();
    const d=c[ch],F=c.f,n=F/10,y=[];for(let k=0;k<n*3;k++){const v=a*Math.sin(TAU*f*k/F);d.run(v);if(k>=n*2)y.push(v+d.vf)}
    const h=m=>{let x=0,z=0;for(let k=0;k<n;k++){x+=y[k]*Math.cos(TAU*f*m*k/F);z+=y[k]*Math.sin(TAU*f*m*k/F)}return Math.hypot(x,z)};let t=0;for(let m=2;m<12;m++)t+=h(m)**2;return 100*Math.sqrt(t)/h(1)};
  // Harmonic distortion in %, light and hard pick, from the design's sound sheet, with Gain at .35 for its 60%. The model's High drive runs a little hotter.
  for(const[ch,clip,light,hard,tol]of[['lo',0,0,15,4],['lo',1,0,20,4],['lo',2,10,21,4],['hi',0,0,18,8],['hi',1,0,22,8],['hi',2,9,26,8]]){
    near(thd(ch,clip,.04),light,tol,`${ch} ${clip} light, %`);near(thd(ch,clip,.3),hard,tol,`${ch} ${clip} hard, %`)}
  const low=f=>db(level(run({...BASE,pedal:'bedrock',hi:0,cut:1},sine(f,1e-4,FS*2)),f,FS)/1e-4);near(low(31)-low(100),-1,.3,'31 Hz against 100 Hz, dB')});
