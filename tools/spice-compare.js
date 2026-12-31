// Compares the app's audio core with an ngspice netlist traced from the schematic. needs ngspice. usage: node tools/spice-compare.js [gbw] [diodes|variants [pedal]]
const fs=require('fs'),{execFile}=require('child_process'),os=require('os');
const M=new Function(fs.readFileSync(__dirname+'/../src/dsp.js','utf8')+';return makeCore()')();
const GBW=+(process.argv[2]||3e6),FS=48000,aud=x=>(Math.pow(32.1,x)-1)/31.1;
const base={volL:.6,toneL:.45,gainL:.4,cut:.5,blend:1/3,volH:.55,toneH:.6,gainH:.55,lo:1,hi:1,clipL:1,clipH:1};
const DI={b41:[2.5e-8,.0285],b54:[2.12e-7,.0259],ss14:[4e-6,.027],ge:[2.6e-6,.0414],mos:[5.4e-10,.07],blu:[1.04e-14,.1],red:[9.32e-11,.0964],sil:[2.52e-9,.0453],s1m:[1.8e-8,.045],grn:[4.2e-12,.1],bat:[1e-7,.0285]};
const guitar=a=>[[110,1],[220,.6],[330,.5],[550,.25],[1010,.15],[2210,.07],[3310,.03]].map(([f,g],i)=>[f,g*a,i*1.3]);
const cases=[['defaults',{},guitar(.12)],['both, hot, max gain',{gainL:1,gainH:1,toneL:1,toneH:1},guitar(.25)],['min gain, quiet',{gainL:0,gainH:0},guitar(.02)],
 ['punch + clear',{clipL:0,clipH:0,gainL:.8,gainH:.8},guitar(.2)],['thick only',{hi:0,clipL:2,cut:.7,blend:0},guitar(.15)],['thick, max gain',{hi:0,clipL:2,gainL:1,toneL:1,cut:.7},guitar(.2)],['smooth only',{lo:0,clipH:2,cut:.2,blend:0},guitar(.15)],
 ['blend full, punch+smooth',{blend:1,clipL:0,clipH:2,volH:.85},guitar(.15)],['volumes full',{volL:1,volH:1},guitar(.12)],['very hot input, LEDs',{clipL:0,clipH:0,gainL:1,gainH:1,volL:1,volH:1},guitar(.6)],['cutoff min',{cut:0},guitar(.12)],['cutoff max',{cut:1},guitar(.12)],['gap',{blend:0},guitar(.12)],['gap, hot, low cutoff',{blend:0,cut:.3,gainL:.9,gainH:.9},guitar(.25)],['gap, high only',{blend:0,lo:0},guitar(.12)],['a tenth up from gap',{blend:.1},guitar(.12)]];
{let sd=11;const R=()=>(sd=sd*16807%2147483647)/2147483647;for(let i=0;i<8;i++){const q={};for(const k of['volL','toneL','gainL','cut','blend','volH','toneH','gainH'])q[k]=+R().toFixed(2);q.clipL=R()*3|0;q.clipH=R()*3|0;const st=R()*3|0;q.lo=st===1?0:1;q.hi=st===2?0:1;const a=.03*10**(R()*1.1);cases.push(['random '+(i+1)+' '+(q.lo?'L':'-')+(q.hi?'H':'-')+' '+a.toFixed(2)+'V',q,guitar(a)])}}
if(process.argv[3]==='diodes')cases.splice(0,99,...[['sil2','ge'],['red2','b54'],['blu','b41'],['none','ss14'],['mos','blu'],['ss14','none'],['s1m2','red2'],['ge','mos']].map(([a,b])=>[a+' + '+b,{dL:a,dH:b,gainL:.7,gainH:.7},guitar(.15)]));
if(process.argv[3]==='variants')cases.splice(0,99,...(process.argv[4]?[process.argv[4]]:['tomb','cairn','bedrock']).flatMap(pedal=>[['defaults',{},.12],['quiet',{},.01],['clips up',{clipL:0,clipH:0,gainL:.7,gainH:.7},.15],['clips down',{clipL:2,clipH:2,gainL:.7,gainH:.7},.15],['max gain',{gainL:1,gainH:1,toneL:1,toneH:1},.2],['low only, gap',{hi:0,blend:0},.12],['high only, full',{lo:0,blend:1},.12]].map(([n,q,a])=>[pedal+' '+n,{pedal,...q},guitar(a)])));
const FITTED={henge:{lo:['red','sil','s1m2'],hi:['grn','sil','bat'],rl:4700,rh:4700,cl:'470n',ch:'100n'},tomb:{lo:['sil/red','bat/sil','bat2'],hi:['bat/red','bat/sil','bat'],rl:2200,rh:2200,cl:'1u',ch:'220n'},cairn:{lo:['grn','red','sil2'],hi:['blu','red','sil/grn'],rl:10000,rh:10000,cl:'220n',ch:'47n'},bedrock:{lo:['grn','red','s1m2'],hi:['grn','red','sil'],rl:10000,rh:4700,cl:'1u',ch:'220n',xo:'10n',tl:'10n',th:'2.2n'}}; // a/b: a conducts as the output swings up
function net(p,sines){const F=FITTED[p.pedal||'henge'];
  const D=(n,a,b,k,s=1)=>{const[i,v]=DI[k];return`D${n} ${a} ${b} m${k}\n`};
  const mods=Object.entries(DI).map(([k,[i,v]])=>`.model m${k} D(IS=${i} N=${v/.025852} BV=1000)`).join('\n');
  const top=(1-p.cut)*1e5+.01,bot=p.cut*1e5+.01;
  const drive=(b,c,R1,C1,Cf,Ct,g,t,v,set)=>{let s=`XU${b} ${b} n${b} o${b} opa\nR17${b} n${b} c${b} ${b==='bl'?F.rl:F.rh}\nC5${b} c${b} 0 ${C1}\nC6${b} n${b} o${b} ${Cf}\nR18${b} n${b} o${b} ${47000+5e5*aud(g)}\n`;
    if(set==='none'){}else if(set.includes('/')){const[u,d]=set.split('/');s+=`D1${b} o${b} n${b} m${u}\nD2${b} n${b} o${b} m${d}\n`}else if(set.endsWith('2')||set==='s1m'){const k=set.replace('2','');s+=`D1${b} n${b} m${b} m${k}\nD2${b} m${b} o${b} m${k}\nD3${b} o${b} n${b} m${k}\n`}else s+=`D1${b} n${b} o${b} m${set}\nD2${b} o${b} n${b} m${set}\n`;
    const a=aud(v);return s+`R19${b} o${b} t${b} ${3300+1e5*aud(1-t)}\nC7${b} t${b} 0 ${Ct}\nXB${b} t${b} f${b} f${b} opa\nC8${b} f${b} g${b} 1u\nRV1${b} g${b} w${b} ${(1-a)*1e5+.01}\nRV2${b} w${b} 0 ${a*1e5+.01}\n`};
  return `* toanhenge
.options temp=26.85 reltol=1e-5 abstol=1e-13 vntol=1e-8 method=gear
.subckt opa p n o
G1 0 x p n 1m
R1 x 0 100meg
C1 x 0 ${1e-3/(2*Math.PI*GBW)}
B2 x 0 I=(V(x)>9)?(V(x)-9):((V(x)<-9)?(V(x)+9):0)
B1 o 0 V=3*tanh(V(x)/3)
.ends
${mods}
${sines.map(([f,a,ph],i)=>`V${i+1} s${i+1} ${i?'s'+i:0} SIN(0 ${a} ${f} 0 0 ${ph*180/Math.PI})`).join('\n')}
R2 s${sines.length} a 1k
C1 a 0 100p
C2 a b 10n
R3 b 0 2.2meg
XU1A b u u opa
R4 u i 10k
R5 i hp 10k
R6 i lp 10k
XU1B j i hp opa
R9 j bp 47k
RB9 j bp ${5e4*(1-aud(1-p.blend))+1}
R42 i 0 5.1k
R10 j 0 16k
RA1 hp wa ${top}
RA2 wa ra ${bot}
R7 ra 0 4.7k
R8 wa ia 10.7k
C3 ia bp ${F.xo||'4.7n'}
XU1C 0 ia bp opa
RB1 bp wb ${top}
RB2 wb rb ${bot}
R11 rb 0 4.7k
R12 wb ib 10.7k
C4 ib lp ${F.xo||'4.7n'}
XU1D 0 ib lp opa
R13 hp ih 10k
R14 ih hi 10k
XU2A 0 ih hi opa
R15 hi H 1.6k
R16 lp L 1.6k
RBL H L ${5e4*aud(1-p.blend)+1}
`.replace(/ H\b/g,' bh').replace(/ L\b/g,' bl')+drive('bl',0,0,F.cl,p.dL==='ss14'?'700p':'100p',F.tl||'4.7n',p.gainL,p.toneL,p.volL,p.dL||F.lo[p.clipL])+drive('bh',0,0,F.ch,p.dH==='ss14'?'647p':'47p',F.th||'1.5n',p.gainH,p.toneH,p.volH,p.dH||F.hi[p.clipH])+
`RL ${p.lo?'wbl':'bl'} mx 47k
RH ${p.hi?'wbh':'bh'} mx 47k
R27 mx out 47k
C13 mx out 47p
XU2B 0 mx out opa
C14 out q 10u
R28 q 0 100k
`}
fs.mkdirSync('/tmp/sp',{recursive:true});
const T=.8,W=.1,N=FS*W;
const spec=y=>{const X=[];for(let k=1;k<2000;k++){let a=0,b=0,w=2*Math.PI*k/N,c=1,s=0;const cw=Math.cos(w),sw=Math.sin(w);for(let i=0;i<N;i++){a+=y[i]*c;b-=y[i]*s;const t=c*cw-s*sw;s=s*cw+c*sw;c=t}X.push([a*2/N,b*2/N])}return X};
async function one([name,q,sines],i){
  const p={...base,...q},n=T*FS|0,x=new Float32Array(n),y=new Float32Array(n);
  for(let k=0;k<n;k++)for(const[f,a,ph]of sines)x[k]+=a*Math.sin(2*Math.PI*f*k/FS+ph);
  // drive the core; the limiter is not part of the pedal, so scale down its output and undo it here
  const c=new M.Core(FS);c.set({...p,cab:0,out:-20});c.snap();c.process(x,y,n);const Y=spec(y.subarray(n-N).map(v=>v*10));
  const f=`/tmp/sp/c${i}_${GBW}`;fs.writeFileSync(f+'.cir',net(p,sines)+`.control\nset wr_singlescale\nset wr_vecnames\ntran 2u ${T} ${T-W} 2u\nlinearize v(q)\nwrdata ${f}.txt v(q)\nquit\n.endc\n.end\n`);
  await new Promise(r=>execFile('ngspice',['-b',f+'.cir'],{maxBuffer:1e8},(e,o,se)=>{fs.writeFileSync(f+'.log',o+se);r()}));
  const d=fs.readFileSync(f+'.txt','utf8').trim().split('\n').slice(1).map(l=>+l.trim().split(/\s+/)[1]);
  // sampled every 2us -> 50000 points per window; DFT the same bins
  const D=d.slice(0,50000),L=D.length;const S=[];for(let k=1;k<2000;k++){let a=0,b=0,w=2*Math.PI*k/L,c=1,s=0;const cw=Math.cos(w),sw=Math.sin(w);for(let i=0;i<L;i++){a+=D[i]*c;b-=D[i]*s;const t=c*cw-s*sw;s=s*cw+c*sw;c=t}S.push([a*2/L,b*2/L])}
  let best=1e9,bd=0,P=S.reduce((a,v)=>a+v[0]**2+v[1]**2,0);
  const err=dl=>{let e=0;for(let k=0;k<S.length;k++){const t=2*Math.PI*(k+1)*dl/N,c=Math.cos(t),s=Math.sin(t),a=Y[k][0]*c-Y[k][1]*s,b=Y[k][0]*s+Y[k][1]*c;e+=(a-S[k][0])**2+(b-S[k][1])**2}return e/P};
  for(let dl=0;dl<8;dl+=.05){const e=err(dl);if(e<best){best=e;bd=dl}}
  const bands=[[4,30],[30,100],[100,400],[400,1000],[1000,1900]].map(([a,b])=>{let u=0,v=0;for(let k=a;k<b;k++){u+=Y[k][0]**2+Y[k][1]**2;v+=S[k][0]**2+S[k][1]**2}return(10*Math.log10(u/v)).toFixed(2)});
  const pk=Math.max(...D.map(Math.abs));
  return `${name.padEnd(26)} residual ${(10*Math.log10(best)).toFixed(1).padStart(6)} dB  delay ${bd.toFixed(2)}  level diff by band [40-300 -1k -4k -10k -19k]: ${bands.join(' ')}  spice peak ${pk.toFixed(2)}V`}
(async()=>{const r=[];let i=0;await Promise.all(Array.from({length:Math.min(os.cpus().length,6)},async()=>{while(i<cases.length){const k=i++;r[k]=await one(cases[k],k).catch(e=>cases[k][0]+' FAILED '+e.message)}}));console.log('GBW',GBW);console.log(r.join('\n'))})();
