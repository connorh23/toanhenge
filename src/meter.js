// Overdrive meter. Runs in a Web Worker on copies of the input, never in the audio path.
// It replays a short snapshot through each drive with and without its diodes. The gain the diodes take away is the overdrive.
function makeMeter(M){
  const N=4096,WARM=1024,BANDS=Array.from({length:24},(_,i)=>50*2**(i/3)),hann=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
  function fft(re,im){
    for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
    for(let n=2;n<=N;n<<=1){const h=n>>1,a=-2*Math.PI/n;for(let k=0;k<h;k++){const c=Math.cos(a*k),s=Math.sin(a*k);
      for(let i=k;i<N;i+=n){const j=i+h,x=re[j]*c-im[j]*s,y=re[j]*s+im[j]*c;re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y}}}}
  const spec=y=>{const re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<N;i++)re[i]=y[WARM+i]*hann[i];fft(re,im);return[re,im]};
  const blank=()=>({e:new Float64Array(24),ar:new Float64Array(24),ai:new Float64Array(24),lr:new Float64Array(24),li:new Float64Array(24),ll:0,la:0});
  // Both drives are always worked out, so the window can show what a switched-off one would do
  const acc={lo:blank(),hi:blank()};
  function run({x,fs,p}){                               // x: WARM+N input samples in volts; p: control settings
    const u=M.pedal(p),n=WARM+N,g=Math.tan(Math.PI*M.cutoffHz(p.cut,u)/fs),dq=M.damp(p.blend),a=1/(1+g*(g+dq)),gs=1/1600,gb=1/M.blendR(p.blend);
    const A=gs+gb+(p.lo?0:1/47000),B=gs+gb+(p.hi?0:1/47000),D=gs/(A*B-gb*gb),vl=new Float64Array(n),vh=new Float64Array(n);let s1=0,s2=0;
    for(let i=0;i<n;i++){const h=(x[i]-(dq+g)*s1-s2)*a,b=g*h+s1;s1=b+g*h;const l=g*b+s2;s2=l+g*b;vl[i]=(-l*B+h*gb)*D;vh[i]=(h*A-l*gb)*D}
    const out={};
    for(const [k,v,rf,set,cin,cfb,rin]of[['lo',vl,M.gainR(p.gainL),M.setOf(p,'lo'),u.lo,100e-12,u.rl],['hi',vh,M.gainR(p.gainH),M.setOf(p,'hi'),u.hi,47e-12,u.rh]]){
      const d=new M.Drive(fs,rin,cin,cfb),act=new Float64Array(n),lin=new Float64Array(n);d.set(rf,set,1000,1);
      const gr=d.gr;let s=0,vf=0;
      for(let i=0;i<n;i++){d.run(v[i]);act[i]=Math.max(-3,Math.min(3,v[i]+d.vf));
        vf=((v[i]-s)*gr+d.gc*vf)/d.G;const lp=(d.g*v[i]+s)/(1+d.g);s=2*lp-s;lin[i]=v[i]+vf}
      const V=spec(v),Y=spec(act),L=spec(lin),q=acc[k],keep=.65;q.ll*=keep;q.la*=keep;
      for(let b=0;b<24;b++){
        const f=BANDS[b]*N/fs,i0=Math.max(1,Math.ceil(f*2**(-1/6))),i1=Math.min(N/2-1,Math.max(i0,Math.floor(f*2**(1/6))));
        for(const w of['e','ar','ai','lr','li'])q[w][b]*=keep;
        for(let i=i0;i<=i1;i++){const r=V[0][i],m=V[1][i];q.e[b]+=r*r+m*m;
          q.ar[b]+=r*Y[0][i]+m*Y[1][i];q.ai[b]+=r*Y[1][i]-m*Y[0][i];q.lr[b]+=r*L[0][i]+m*L[1][i];q.li[b]+=r*L[1][i]-m*L[0][i];
          q.ll+=L[0][i]**2+L[1][i]**2;q.la+=L[0][i]*Y[0][i]+L[1][i]*Y[1][i]}}
      const lost=r=>Math.max(0,Math.min(60,-20*Math.log10(Math.max(r,1e-3)))),quiet=q.ll<1e-3*N,all=quiet?0:lost(q.la/q.ll);let e=0;for(const w of q.e)e+=w;
      // A band with almost no signal of its own takes the channel's overall figure: the diodes turn everything down together.
      out[k]={all,b:Array.from(q.e,(w,b)=>quiet?0:w<e*1e-5?all:lost(Math.hypot(q.ar[b],q.ai[b])/Math.hypot(q.lr[b],q.li[b])))}}
    return out}
  /* Gain set by the knobs. Complex arithmetic as [re, im]. */
  const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],div=(a,b)=>{const m=b[0]**2+b[1]**2;return[(a[0]*b[0]+a[1]*b[1])/m,(a[1]*b[0]-a[0]*b[1])/m]};
  function gains(f,p,od){                               // od: {lo,hi} dB lost to clipping at f
    const u=M.pedal(p),r=f/M.cutoffHz(p.cut,u),den=[1-r*r,r*M.damp(p.blend)],l=div([-1,0],den),h=div([-r*r,0],den),gs=1/1600,gb=1/M.blendR(p.blend);
    const A=gs+gb+(p.lo?0:1/47000),B=gs+gb+(p.hi?0:1/47000),D=gs/(A*B-gb*gb),o={lo:0,hi:0,cl:0};let t=[0,0];
    for(const [k,v,rf,cin,cfb,ct,tone,vol,rin]of[['lo',[(l[0]*B+h[0]*gb)*D,(l[1]*B+h[1]*gb)*D],M.gainR(p.gainL),u.lo,100e-12+M.setOf(p,'lo').c,u.tl,p.toneL,p.volL,u.rl],['hi',[(h[0]*A+l[0]*gb)*D,(h[1]*A+l[1]*gb)*D],M.gainR(p.gainH),u.hi,47e-12+M.setOf(p,'hi').c,u.th,p.toneH,p.volH,u.rh]]){
      if(!p[k]){t=[t[0]+v[0],t[1]+v[1]];continue}
      const w=2*Math.PI*f,z=div([rf,0],[1,w*rf*cfb]),q=div(z,[rin,-1/(w*cin)]),dr=mul(v,[1+q[0],q[1]]);
      o[k]=Math.hypot(dr[0],dr[1]);const c=10**(-(od?.[k]||0)/20)*M.volume(vol),y=div([dr[0]*c,dr[1]*c],[1,f/M.toneHz(tone,ct)]);t=[t[0]+y[0],t[1]+y[1]]}
    o.out=p.lo||p.hi?Math.hypot(t[0],t[1]):1;return o}
  return{run,gains,BANDS,LEN:WARM+N}}
