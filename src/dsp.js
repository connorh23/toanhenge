// Toanhenge v0.6 audio model, with its Toantomb and Toancairn variants. Component values come from the schematic; signals are in volts.
// Plain function so that the same source runs in the AudioWorklet, in a ScriptProcessor fallback and in tests.
function makeCore(){
  const TAU=2*Math.PI, OS=4, RAIL=3, STEP=16;
  const audio=x=>(Math.pow(32.1,x)-1)/31.1;            // log ("A") pot track, 15% at the middle
  const dB=v=>Math.pow(10,v/20);
  // Diode sets: forward current Is*(exp(v/a)-1); p = output swinging up, n = output swinging down.
  // The fitted parts and the alternatives in the design overview. c = capacitance across the pair, where it is large enough to hear.
  const pair=(i,a,c=0)=>({ip:i,ap:a,in:i,an:a,c}),uneven=(i,a)=>({ip:i,ap:a,in:i,an:2*a,c:0}); // uneven: one against two in series
  const mixed=([i,a],[j,b])=>({ip:i,ap:a,in:j,an:b,c:0}),SIL=[2.52e-9,.0453],B46=[1e-7,.0285],RED=[9.32e-11,.0964],GRN=[4.2e-12,.1]; // mixed: two different diodes, the lower-voltage one swinging up
  const DIODES={
    sil:pair(2.52e-9,.0453),  same:pair(2.52e-9,.0453), sil2:uneven(2.52e-9,.0453),
    s1m:pair(1.8e-8,.045),    s1m2:uneven(1.8e-8,.045),
    red:pair(9.32e-11,.0964), red2:uneven(9.32e-11,.0964),
    grn:pair(4.2e-12,.1),     blu:pair(1.04e-14,.1),
    b46:pair(1e-7,.0285),     b41:pair(2.5e-8,.0285),   b54:pair(2.12e-7,.0259),
    ss14:pair(4e-6,.027,6e-10), ge:pair(2.6e-6,.0414),
    b462:uneven(...B46),       redsil:mixed(SIL,RED),   redb46:mixed(B46,RED),   silb46:mixed(B46,SIL), grnsil:mixed(SIL,GRN),
    mos:pair(5.4e-10,.07),    none:pair(1e-30,.1)};     // none: the op amp meets its supply first
  // The pedals share one board. r = R17 and R20, lo and hi = C5 and C9, which set each drive's gain and bass corner.
  // sets = diodes as fitted: toggle up, middle, down.
  const PEDALS={
    henge:{r:4700, lo:470e-9,hi:100e-9,sets:{lo:['red','sil','s1m2'],         hi:['grn','sil','b46']}},
    tomb: {r:2200, lo:1e-6,  hi:220e-9,sets:{lo:['redsil','silb46','b462'],   hi:['redb46','silb46','b46']}},
    cairn:{r:10000,lo:220e-9,hi:47e-9, sets:{lo:['grn','red','sil2'],         hi:['blu','red','grnsil']}}};
  const pedal=p=>PEDALS[p.pedal]||PEDALS.henge;
  const setOf=(p,ch)=>DIODES[ch==='lo'?p.dL:p.dH]||DIODES[pedal(p).sets[ch][ch==='lo'?p.clipL:p.clipH]];
  const cutoffHz=x=>{                                   // VR1 divider with R7, loaded by R8, into C3
    const top=(1-x)*1e5, bot=x*1e5+4700, sum=top+bot;
    return bot/sum/(10700+top*bot/sum)/(TAU*4.7e-9)};
  const blendR=x=>5e4*audio(1-x)+1;                     // VR2a, reverse-log, bridges the two bands
  const damp=x=>{const v=5e4*(1-audio(1-x))+1,r=1/(1/47000+1/v);return(3+1e4/5100)*16000/(16000+r)}; // VR2b across R9, with R10 and R42: 1/Q is 5 at Gap, 2 from Split up
  const gainR=x=>47000+5e5*audio(x);
  const toneHz=(x,c)=>1/(TAU*(3300+1e5*audio(1-x))*c);
  const volume=x=>{const a=audio(x);return a*47/(47+100*a*(1-a))}; // wiper loaded by the 47k mixer resistor

  // Oversampling uses elliptic half-band filters built from all-pass chains. They delay the signal by a few samples,
  // where linear-phase filters of the same quality took 34. Design: Valenzuela and Constantinides, 1983.
  function halfband(n,tb){                              // n coefficients; pass band ends at 1/4 - tb/2 of the doubled rate
    let k=Math.tan((1-2*tb)*Math.PI/4)**2;const t=(1-k*k)**.25,e=.5*(1-t)/(1+t),e4=e**4,q=e*(1+e4*(2+e4*(15+150*e4))),o=2*n+1,c=[];
    for(let m=1;m<=n;m++){let a=0,d=.5;
      for(let i=0;i<8;i++)a+=(i%2?-1:1)*q**(i*(i+1))*Math.sin((2*i+1)*m*Math.PI/o);
      for(let i=1;i<8;i++)d+=(i%2?-1:1)*q**(i*i)*Math.cos(2*i*m*Math.PI/o);
      const w=(a*q**.25/d)**2,x=Math.sqrt((1-w*k)*(1-w/k))/(1+w);c.push((1-x)/(1+x))}
    return c}
  class Chain{                                          // first-order all-passes in series
    constructor(c){this.c=Float64Array.from(c);this.n=c.length;this.z=new Float64Array(c.length+1)}
    run(x){const c=this.c,z=this.z,n=this.n;let p=z[0];z[0]=x;for(let i=0;i<n;i++){const o=z[i+1];x=(x-o)*c[i]+p;p=o;z[i+1]=x}return x}}
  const split=c=>[c.filter((_,i)=>i%2===0),c.filter((_,i)=>i%2)];
  class Up{constructor(c){const[a,b]=split(c);this.p=new Chain(a);this.q=new Chain(b);this.a=0;this.b=0}
    run(x){this.a=this.p.run(x);this.b=this.q.run(x)}}
  class Down{constructor(c){const[a,b]=split(c);this.p=new Chain(a);this.q=new Chain(b)}
    run(a,b){return .5*(this.p.run(b)+this.q.run(a))}}
  const HB1=halfband(6,.0833),HB2=halfband(3,.29);

  const rail=v=>{const a=Math.abs(v);return a<2.85?v:Math.sign(v)*(2.85+.15*Math.tanh((a-2.85)/.15))};
  class Drive{                                          // one channel: op amp + diodes, then Tone
    constructor(fs,r,cin,cfb){this.fs=fs;this.voice(r,cin);this.cfb=cfb;this.gc=cfb*fs;this.s=0;this.vf=0;this.t=0;this.dc=0}
    voice(r,cin){this.g=1/(2*this.fs*r*cin);this.gr=1/(r*(1+this.g))} // gr: R17 with the coupling capacitor behind it
    set(rf,d,tone,vol){const a=audio(vol);this.kd=1/(this.fs*1e-6*(1e5*(1-a)+1/(1/(1e5*a+1)+1/47000))); // C8 into the Volume pot and mixer
      const gc=(this.cfb+d.c)*this.fs;this.gc=gc;this.G=1/rf+gc;this.d=d;const g=Math.tan(Math.min(1.5,Math.PI*tone/this.fs));this.kt=g/(1+g)}
    solve(G,I){                                         // x*G + diode(x) = I, by Newton
      // Both starting guesses lie outside the root, so the steps close in from one side.
      const d=this.d;let x;
      if(I>=0)x=Math.min(I/G,d.ap*Math.log(1+I/d.ip));else x=Math.max(I/G,-d.an*Math.log(1-I/d.in));
      for(let k=0;k<12;k++){
        const p=d.ip*(x>-.5?Math.exp(x/d.ap):0),n=d.in*(x<.5?Math.exp(-x/d.an):0);
        const dx=(x*G+(p-d.ip)-(n-d.in)-I)/(G+p/d.ap+n/d.an);x-=dx;
        if(dx<1e-6&&dx>-1e-6)break}
      return x}
    run(v){
      const gr=this.gr,h=this.gc*this.vf;
      let x=this.solve(this.G,(v-this.s)*gr+h),o=v+x,vn=v;
      if(o>2.85||o<-2.85){                              // output at the rail: the inverting input is no longer held at v
        o=rail(o);x=this.solve(this.G+gr,(o-this.s)*gr+h);vn=o-x}
      this.vf=x;const lp=(this.g*vn+this.s)/(1+this.g);this.s=2*lp-this.s;
      const w=(o-this.t)*this.kt,y=w+this.t;this.t=y+w;
      this.dc+=(y-this.dc)*this.kd;return y-this.dc}}
  class Biquad{constructor(b0,b1,b2,a0,a1,a2){this.c=[b0/a0,b1/a0,b2/a0,a1/a0,a2/a0];this.x=0;this.y=0}
    run(v){const c=this.c,o=c[0]*v+this.x;this.x=c[1]*v-c[3]*o+this.y;this.y=c[2]*v-c[4]*o;return o}}
  const rbj=(fs,type,f,q,g=0)=>{const w=TAU*f/fs,c=Math.cos(w),a=Math.sin(w)/2/q,A=Math.pow(10,g/40);
    return type==='lp'?new Biquad((1-c)/2,1-c,(1-c)/2,1+a,-2*c,1-a):type==='hp'?new Biquad((1+c)/2,-1-c,(1+c)/2,1+a,-2*c,1-a)
      :new Biquad(1+a*A,-2*c,1-a*A,1+a/A,-2*c,1-a/A)};

  const KNOBS=['volL','toneL','gainL','cut','blend','volH','toneH','gainH','out'];
  class Core{
    constructor(fs){
      this.fs=fs;const f=fs*OS;this.f=f;
      this.u1=new Up(HB1);this.u2=new Up(HB2);this.d2=new Down(HB2);this.d1=new Down(HB1);
      const v=PEDALS.henge;this.lo=new Drive(f,v.r,v.lo,100e-12);this.hi=new Drive(f,v.r,v.hi,47e-12);
      this.s1=this.s2=this.hpx=0;this.kh=TAU*7/fs;
      this.cab=[rbj(fs,'hp',75,.8),rbj(fs,'pk',120,1,3),rbj(fs,'pk',420,.9,-4),rbj(fs,'pk',2600,1.1,4),rbj(fs,'lp',4600,.75),rbj(fs,'lp',5600,.9)];
      this.env=1;this.k=0;
      this.p={pedal:'henge',volL:.6,toneL:.45,gainL:.4,cut:.5,blend:1/3,volH:.55,toneH:.6,gainH:.55,lo:1,hi:1,clipL:1,clipH:1,cab:1,out:-6,mute:0,force:0};
      this.v={...this.p};this.sl=this.sh=1;this.by=0;this.cb=1;this.m=0;
      this.ks=1-Math.exp(-STEP/(.012*fs));this.kx=1-Math.exp(-1/(.003*fs));
      this.peakIn=0;this.peakOut=0;this.tick()}
    set(p){Object.assign(this.p,p);this.still=false}
    snap(){this.still=false;for(const k in this.p)this.v[k]=this.p[k];this.sl=+this.p.lo;this.sh=+this.p.hi;this.by=this.sl||this.sh||this.p.force?0:1;this.cb=+this.p.cab;this.m=this.p.mute?0:dB(this.p.out);this.tick()}
    tick(){                                             // glide the knobs, then rest once they have settled
      if(this.still)return;
      const p=this.p,v=this.v;let far=0;
      for(const k of KNOBS){const e=p[k]-v[k];if(e>1e-5||e<-1e-5){v[k]+=e*this.ks;far=1}else v[k]=p[k]}
      this.still=!far;
      this.g=Math.tan(Math.PI*cutoffHz(v.cut)/this.f);const q=damp(v.blend);this.q=q;this.a=1/(1+this.g*(this.g+q));
      this.gb=1/blendR(v.blend);
      const u=pedal(p);this.lo.voice(u.r,u.lo);this.hi.voice(u.r,u.hi);
      this.lo.set(gainR(v.gainL),setOf(p,'lo'),toneHz(v.toneL,4.7e-9),v.volL);
      this.hi.set(gainR(v.gainH),setOf(p,'hi'),toneHz(v.toneH,1.5e-9),v.volH);
      this.vl=volume(v.volL);this.vh=volume(v.volH);this.mt=p.mute?0:dB(v.out)}
    circuit(x){                                         // one oversampled step, buffer output to mixer output
      const g=this.g,h=(x-(this.q+g)*this.s1-this.s2)*this.a,b=g*h+this.s1;this.s1=b+g*h;
      const l=g*b+this.s2;this.s2=l+g*b;
      // Bands reach the Blend pot through 1.6k each; a clean band is also loaded by its 47k mixer resistor.
      const gs=1/1600,gb=this.gb,A=gs+gb+(1-this.sl)/47000,B=gs+gb+(1-this.sh)/47000,D=1/(A*B-gb*gb);
      const L=(-l*B+h*gb)*gs*D,H=(h*A-l*gb)*gs*D;
      const dl=this.sl>1e-5?this.lo.run(L):0,dh=this.sh>1e-5?this.hi.run(H):0; // a drive that is switched out costs nothing
      return rail(-(this.sl*dl*this.vl+(1-this.sl)*L+this.sh*dh*this.vh+(1-this.sh)*H))}
    process(inp,out,n){
      const p=this.p,kx=this.kx,off=p.lo||p.hi||p.force?0:1;
      for(let i=0;i<n;i++){
        if(!(this.k++%STEP))this.tick();
        const raw=(inp?inp[i]||0:0)+(Math.random()-.5)*1e-12; // the trace of noise avoids slow denormals
        let a=Math.abs(raw);if(a>this.peakIn)this.peakIn=a;
        this.sl+=(p.lo-this.sl)*kx;this.sh+=(p.hi-this.sh)*kx;this.by+=(off-this.by)*kx;
        this.cb+=(p.cab-this.cb)*kx;this.m+=(this.mt-this.m)*kx;
        this.hpx+=(raw-this.hpx)*this.kh;
let y=raw;
        if(!off||this.by<.99999){                       // in true bypass the circuit rests and the input goes straight out
          this.u1.run(raw-this.hpx);const x0=this.u1.a,x1=this.u1.b;
          this.u2.run(x0);let q0=this.circuit(this.u2.a),q1=this.circuit(this.u2.b);const y0=this.d2.run(q0,q1);
          this.u2.run(x1);q0=this.circuit(this.u2.a);q1=this.circuit(this.u2.b);const y1=this.d2.run(q0,q1);
          y=this.d1.run(y0,y1);y+=(raw-y)*this.by}
        let c=y;if(this.cb>1e-5)for(let f=0;f<6;f++)c=this.cab[f].run(c);
        y=(y+(c-y)*this.cb)*this.m;
        a=Math.abs(y);const need=a>.9?.9/a:1;           // safety limiter: protects ears and converters
        this.env=need<this.env?need:this.env+(1-this.env)*.0004;y*=this.env;
        if(!(y<=1&&y>=-1)){y=0;this.reset()}
        out[i]=y;a=Math.abs(y);if(a>this.peakOut)this.peakOut=a}}
    reset(){this.s1=this.s2=this.hpx=0;for(const d of[this.lo,this.hi])d.s=d.vf=d.t=d.dc=0;for(const f of this.cab)f.x=f.y=0;
      for(const o of[this.u1,this.u2,this.d2,this.d1]){o.p.z.fill(0);o.q.z.fill(0)};this.env=1}
    meters(){const m={i:this.peakIn,o:this.peakOut,g:this.env};this.peakIn=this.peakOut=0;return m}}
  return{Core,Drive,PEDALS,DIODES,pedal,setOf,cutoffHz,blendR,damp,gainR,toneHz,volume}}
