// Toanhenge v0.6 audio model, with its Tombstone, Cairns and Bedrock variants, and the Slope envelope filter. Component values come from the schematic; signals are in volts.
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
  // The pedals share one board. rl and rh = R17 and R20, lo and hi = C5 and C9: each drive's gain and bass corner.
  // xo = C3 and C4, the crossover. tl and th = C7 and C11, the Tone controls.
  // sets = diodes as fitted: toggle up, middle, down.
  const PEDALS={
    henge:{rl:4700, rh:4700, lo:470e-9,hi:100e-9,xo:4.7e-9,tl:4.7e-9,th:1.5e-9,sets:{lo:['red','sil','s1m2'],         hi:['grn','sil','b46']}},
    tomb: {rl:2200, rh:2200, lo:1e-6,  hi:220e-9,xo:4.7e-9,tl:4.7e-9,th:1.5e-9,sets:{lo:['redsil','silb46','b462'],   hi:['redb46','silb46','b46']}},
    cairn:{rl:10000,rh:10000,lo:220e-9,hi:47e-9, xo:4.7e-9,tl:4.7e-9,th:1.5e-9,sets:{lo:['grn','red','sil2'],         hi:['blu','red','grnsil']}},
    bedrock:{rl:10000,rh:4700,lo:1e-6,hi:220e-9,xo:10e-9,tl:10e-9,th:2.2e-9,sets:{lo:['grn','red','s1m2'],hi:['grn','red','sil']}}};
  const pedal=p=>PEDALS[p.pedal]||PEDALS.henge;
  const setOf=(p,ch)=>DIODES[ch==='lo'?p.dL:p.dH]||DIODES[pedal(p).sets[ch][ch==='lo'?p.clipL:p.clipH]];
  const cutoffHz=(x,u=PEDALS.henge)=>{                                   // VR1 divider with R7, loaded by R8, into C3
    const top=(1-x)*1e5, bot=x*1e5+4700, sum=top+bot;
    return bot/sum/(10700+top*bot/sum)/(TAU*u.xo)};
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

  // The Slope, version 0.5: a detector turns each note into a gate and an ADSR envelope, which sweeps a resonant low-pass or sets the volume.
  // The detector and envelope run once per sample and the audio path at four times that. Voltages are relative to VREF, half the supply.
  const VT2=.0517, VS=12, logPot=x=>(Math.pow(10,2*x)-1)/99; // twice the thermal voltage; the regulated supply; the design page's log track
  const slopeR=x=>1e6*logPot(x)+1150;                   // ATTACK, DECAY or RELEASE, with its 1k and U6's on-resistance
  const slopeCut=(e,start,sweep)=>{                     // envelope position 0 to 1, to Hz: the expression from the design page
    const a=1/(1e4+1e3*sweep),w=start*1e3,b=1/(1e4+w*(17e3-w)/17e3); // R53 and R54, each with its pot
    const I=VS/2/91e4*Math.exp((.5*e*sweep*a+VS/2/17*start*b)/(a+b+1/4700)/(VT2/2)),q=I/7.574e-4,z=q*q; // Q8, Q9; R52 is the ceiling
    return I/Math.sqrt(Math.sqrt(1+z*z))/2/VT2*470/47470/2.2e-9/TAU};
  const slopeQ=x=>.68+2.5*x;                            // R43 and Q against R42
  const slopeGate=x=>VS/2/113e3*(1e3+5e4*logPot(1-x));   // SENS: detector volts that open the gate
  const slopeSustain=x=>x*10/15.1*1.5, slopeJump=x=>x*100/122;
  const slopeVca=e=>2e4*(8/16e3)*470/68470/VT2*e;     // R10, R34, R6 and R7: 2 dB at the top of the envelope
  const slopeMix=(c,l)=>{const g=audio(l)*1e5/(1e5+25e3*c*(1-c));return[(1-c)*g,c*g]}; // DRY pans from the effect to the dry signal, then WET loads it
  const slopeRail=v=>{const a=Math.abs(v);return a<4.5?v:Math.sign(v)*(4.5+.15*Math.tanh((a-4.5)/.15))}; // the op amps on 12 V
  const slopeGain=(f,p,fc,vca)=>{                       // whole pedal, input to output, with the envelope held where the cutoff is fc or the volume stage's gain is vca
    if(!p.on)return 1;const[w,c]=slopeMix(p.clean,p.level);let re=vca,im=0;
    if(p.mode){const d=1/slopeQ(p.peak),r=f/fc,a=1-r*r,b=r*d,k=.4*(2+d)/(a*a+b*b);re=k*a;im=-k*b}
    return Math.hypot(w*re+c,w*im)};
  class Slope{
    constructor(fs){
      this.fs=fs;this.f=fs*OS;const k=t=>1-Math.exp(-1/(t*fs));this.k=k;
      this.u1=new Up(HB1);this.u2=new Up(HB2);this.d2=new Down(HB2);this.d1=new Down(HB1);
      this.kh=TAU*3.3/fs;this.kt=k(2.72e-3);this.ka=k(.47e-3);this.kd=k(.047);this.ks=k(.099);this.kf=k(4.7e-3); // C3; C6 with R12 and RT2 at 25k, where the gate opens closest to the design page's levels; C8 up, down; C9; C9 through D6
      this.kg=k(.012);this.every=Math.round(fs*.008);
      this.p={atk:.2,dec:.45,sus:.12,rel:.3,sens:.65,retrig:.95,start:.3,sweep:.68,peak:.6,clean:.25,level:.65,mode:1};
      this.v={...this.p};this.log=[];this.rest();this.set({})}
    rest(){this.hp=this.c6=this.det=this.slow=this.c10=this.c11=this.e=this.s1=this.s2=this.h=this.b=0;this.gate=this.onset=this.pulse=this.att=0;this.n=this.pi=this.po=this.trig=0}
    set(p){const q=this.p;for(const k in q)if(k in p)q[k]=p[k];
      this.th=slopeGate(q.sens);this.kr=slopeJump(q.retrig);
      const up=22e3+1e5*(1-q.retrig),dn=1e5*q.retrig;this.hy=VS/2*up*dn/(up+dn)/4.7e6; // R23
      const C=2.2e-6*this.fs,leg=(r,t)=>{const g=1/slopeR(r);return[[t,1-Math.exp(-g/C)],[0,1-Math.exp(-1/220/C)]]}; // second entry: Q11 cuts the knobs off while Q3 empties C13 through R29
      this.legs=[leg(q.rel,0),leg(q.dec,slopeSustain(q.sus)),leg(q.atk,1.5)]} // attack heads for the supply and is cut off at two thirds of it
    snap(){Object.assign(this.v,this.p)}
    envelope(x){                                        // one input sample, in volts, to envelope position
      this.c6+=(x-this.c6)*this.kt;const y=Math.min(3.95,Math.abs(x+1.73*(x-this.c6))); // U2A, then U2B and U9 follow both halves, up to what they can put out through D2 and D5
      let d=this.det;if(y>d)d+=(y-d)*this.ka;d-=d*this.kd;this.det=d;
      const gate=d>(this.gate?this.th/2:this.th)?1:0;   // U4A, with Q1 halving the threshold
      this.slow+=(d+.06-this.slow)*this.ks;if(this.slow>d+.2)this.slow+=(d+.2-this.slow)*this.kf; // R22's offset; D6
      const on=gate&&this.kr*d+(this.onset?this.hy:-this.hy)>this.slow?1:0; // U4B
      // C10 and C11 pass the rising edges on as a pulse of up to 2 ms
      const a=(gate?VS:0)-this.c10,b=(on?VS:0)-this.c11,q=1/(10e-9*this.fs),lead=a>b;
      this.c10+=q*(a/22e4+(lead&&a>.6?(a-.6)/1e5:0));this.c11+=q*(b/6.8e6+(!lead&&b>.6?(b-.6)/1e5:0));
      const pulse=Math.max(a,b)-.6>1.6?1:0;if(pulse&&!this.pulse)this.trig=1;
      if(pulse)this.att=1;else if(this.e>=1)this.att=0; // U5
      if(!gate)this.att=0;
      const[t,k]=this.legs[gate?1+this.att:0][pulse];this.e=Math.min(1,this.e+(t-this.e)*k);
      this.gate=gate;this.onset=on;this.pulse=pulse;return this.e}
    circuit(x){                                         // one oversampled step, buffer output to WET
      const v=this.v,m=v.mode;let y=0;
      if(m<1){const z=.006864/VT2*x;y=(1-m)*slopeRail(this.gv*VT2/.006864*Math.tanh(z))} // U3A; C4's 36 kHz corner is left out
      if(m>0){                                          // U7 and U8: state-variable filter. Each OTA flattens a little with level, as judged from the step before
        const sat=u=>{const z=u*.0099/VT2,w=z*z;return 1-w/3+w*w*2/15},g1=this.g*sat(this.h),g2=this.g*sat(this.b),r=g2+this.r;
        const h=slopeRail((.4*(2+this.r)*x-this.s2-r*this.s1)/(1+g1*r)),b=slopeRail(g1*h+this.s1),l=slopeRail(g2*b+this.s2);
        this.s1=2*b-this.s1;this.s2=2*l-this.s2;this.h=h;this.b=b;y+=m*l}
      return this.wet*y+this.dry*x}                     // the dry signal is mixed in here, so both paths have the same delay
    step(raw,on){                                       // on: 0 to 1, how far the relay connects the input
      const p=this.p,v=this.v;for(const k of SLOPE_GLIDE)v[k]+=(p[k]-v[k])*this.kg;if(Math.abs(p.mode-v.mode)<1e-4)v.mode=p.mode;
      const x=raw*on-this.hp;this.hp+=x*this.kh;
      const e=this.envelope(x),fc=slopeCut(e,v.start,v.sweep);this.g=Math.tan(Math.PI*fc/this.f);this.r=1/slopeQ(v.peak);this.gv=slopeVca(e);[this.wet,this.dry]=slopeMix(v.clean,v.level);
      this.u1.run(x);const x0=this.u1.a,x1=this.u1.b;
      this.u2.run(x0);let a=this.circuit(this.u2.a),b=this.circuit(this.u2.b);const y0=this.d2.run(a,b);
      this.u2.run(x1);a=this.circuit(this.u2.a);b=this.circuit(this.u2.b);
      const y=raw+(this.d1.run(y0,this.d2.run(a,b))-raw)*on;
      this.pi=Math.max(this.pi,Math.abs(raw));this.po=Math.max(this.po,Math.abs(y));
      // For the displays: peak in, peak out, cutoff, volume-stage gain, gate (-1 in bypass) and whether a note started
      if(++this.n>=this.every){if(this.log.length<6e3)this.log.push(this.pi,this.po,fc,this.gv,on>.5?this.gate:-1,this.trig);this.n=this.pi=this.po=this.trig=0}
      return y}
    take(){const l=this.log;this.log=[];return l}}
  const SLOPE_GLIDE=['start','sweep','peak','clean','level','mode'];

  const KNOBS=['volL','toneL','gainL','cut','blend','volH','toneH','gainH','out'];
  class Core{
    constructor(fs){
      this.fs=fs;const f=fs*OS;this.f=f;
      this.u1=new Up(HB1);this.u2=new Up(HB2);this.d2=new Down(HB2);this.d1=new Down(HB1);
      const v=PEDALS.henge;this.lo=new Drive(f,v.rl,v.lo,100e-12);this.hi=new Drive(f,v.rh,v.hi,47e-12);
      this.s1=this.s2=this.hpx=0;this.kh=TAU*7/fs;
      this.cab=[rbj(fs,'hp',75,.8),rbj(fs,'pk',120,1,3),rbj(fs,'pk',420,.9,-4),rbj(fs,'pk',2600,1.1,4),rbj(fs,'lp',4600,.75),rbj(fs,'lp',5600,.9)];
      this.env=1;this.k=0;this.slope=new Slope(fs);this.sm=0;this.fx=1;
      this.p={pedal:'henge',volL:.6,toneL:.45,gainL:.4,cut:.5,blend:1/3,volH:.55,toneH:.6,gainH:.55,lo:1,hi:1,clipL:1,clipH:1,cab:1,out:-6,mute:0,force:0,on:1};
      this.v={...this.p};this.sl=this.sh=1;this.by=0;this.cb=1;this.m=0;
      this.ks=1-Math.exp(-STEP/(.012*fs));this.kx=1-Math.exp(-1/(.003*fs));
      this.peakIn=0;this.peakOut=0;this.tick()}
    set(p){Object.assign(this.p,p);this.slope.set(p);this.still=false}
    snap(){this.still=false;this.slope.snap();this.sm=this.p.pedal==='slope'?1:0;this.fx=+this.p.on;for(const k in this.p)this.v[k]=this.p[k];this.sl=+this.p.lo;this.sh=+this.p.hi;this.by=this.sl||this.sh||this.p.force?0:1;this.cb=+this.p.cab;this.m=this.p.mute?0:dB(this.p.out);this.tick()}
    tick(){                                             // glide the knobs, then rest once they have settled
      if(this.still)return;
      const p=this.p,v=this.v;let far=0;
      for(const k of KNOBS){const e=p[k]-v[k];if(e>1e-5||e<-1e-5){v[k]+=e*this.ks;far=1}else v[k]=p[k]}
      this.still=!far;
      const u=pedal(p);this.g=Math.tan(Math.PI*cutoffHz(v.cut,u)/this.f);const q=damp(v.blend);this.q=q;this.a=1/(1+this.g*(this.g+q));
      this.gb=1/blendR(v.blend);
      this.lo.voice(u.rl,u.lo);this.hi.voice(u.rh,u.hi);
      this.lo.set(gainR(v.gainL),setOf(p,'lo'),toneHz(v.toneL,u.tl),v.volL);
      this.hi.set(gainR(v.gainH),setOf(p,'hi'),toneHz(v.toneH,u.th),v.volH);
      this.vl=volume(v.volL);this.vh=volume(v.volH);this.mt=p.mute?0:dB(v.out)}
    circuit(x){                                         // one oversampled step, buffer output to mixer output
      const g=this.g,h=(x-(this.q+g)*this.s1-this.s2)*this.a,b=g*h+this.s1;this.s1=b+g*h;
      const l=g*b+this.s2;this.s2=l+g*b;
      // Bands reach the Blend pot through 1.6k each; a clean band is also loaded by its 47k mixer resistor.
      const gs=1/1600,gb=this.gb,A=gs+gb+(1-this.sl)/47000,B=gs+gb+(1-this.sh)/47000,D=1/(A*B-gb*gb);
      const L=(-l*B+h*gb)*gs*D,H=(h*A-l*gb)*gs*D;
      const dl=this.sl>1e-5?this.lo.run(L):0,dh=this.sh>1e-5?this.hi.run(H):0; // a drive that is switched out costs nothing
      return rail(-(this.sl*dl*this.vl+(1-this.sl)*L+this.sh*dh*this.vh+(1-this.sh)*H))}
    process(inp,out,n,tap){                             // tap: also gets the pedal's own output, before the cabinet and Mute
      const p=this.p,kx=this.kx,off=p.lo||p.hi||p.force?0:1,alt=p.pedal==='slope'?1:0;
      for(let i=0;i<n;i++){
        if(!(this.k++%STEP))this.tick();
        const raw=(inp?inp[i]||0:0)+(Math.random()-.5)*1e-12; // the trace of noise avoids slow denormals
        let a=Math.abs(raw);if(a>this.peakIn)this.peakIn=a;
        this.sl+=(p.lo-this.sl)*kx;this.sh+=(p.hi-this.sh)*kx;this.by+=(off-this.by)*kx;
        this.cb+=(p.cab-this.cb)*kx;this.m+=(this.mt-this.m)*kx;
        this.hpx+=(raw-this.hpx)*this.kh;this.sm+=(alt-this.sm)*kx;this.fx+=(p.on-this.fx)*kx;
        let y=raw;
        if((!off||this.by<.99999)&&this.sm<.99999){ // in true bypass the circuit rests and the input goes straight out
          this.u1.run(raw-this.hpx);const x0=this.u1.a,x1=this.u1.b;
          this.u2.run(x0);let q0=this.circuit(this.u2.a),q1=this.circuit(this.u2.b);const y0=this.d2.run(q0,q1);
          this.u2.run(x1);q0=this.circuit(this.u2.a);q1=this.circuit(this.u2.b);const y1=this.d2.run(q0,q1);
          y=this.d1.run(y0,y1);y+=(raw-y)*this.by}
        if(this.sm>1e-5)y+=(this.slope.step(raw,this.fx)-y)*this.sm; // the pedal in use; the other one rests
        if(tap)tap[i]=y;
        let c=y;if(this.cb>1e-5)for(let f=0;f<6;f++)c=this.cab[f].run(c);
        y=(y+(c-y)*this.cb)*this.m;
        a=Math.abs(y);const need=a>.9?.9/a:1;           // safety limiter: protects ears and converters
        this.env=need<this.env?need:this.env+(1-this.env)*.0004;y*=this.env;
        if(!(y<=1&&y>=-1)){y=0;this.reset()}
        out[i]=y;a=Math.abs(y);if(a>this.peakOut)this.peakOut=a}}
    reset(){this.s1=this.s2=this.hpx=0;this.slope.rest();for(const d of[this.lo,this.hi])d.s=d.vf=d.t=d.dc=0;for(const f of this.cab)f.x=f.y=0;
      for(const o of[this.u1,this.u2,this.d2,this.d1,this.slope.u1,this.slope.u2,this.slope.d2,this.slope.d1]){o.p.z.fill(0);o.q.z.fill(0)};this.env=1}
    meters(){const m={i:this.peakIn,o:this.peakOut,g:this.env,s:this.slope.take()};this.peakIn=this.peakOut=0;return m}}
  return{Core,Drive,Slope,slopeCut,slopeR,slopeQ,slopeGate,slopeSustain,slopeJump,slopeVca,slopeMix,slopeGain,PEDALS,DIODES,pedal,setOf,cutoffHz,blendR,damp,gainR,toneHz,volume}}
