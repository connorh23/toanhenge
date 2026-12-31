// Works out the preset volumes in src/presets.js: plays the demo riff through every setting and finds the volumes that make
// each one as loud as the Toanhenge's own settings are on average. The Bedrock is judged on a bass line, against the same average.
// usage: node tools/loud.js [tomb|cairn|bedrock]
const fs=require('fs'),src=f=>fs.readFileSync(__dirname+'/../src/'+f,'utf8'),html=src('index.html');
const {M,PRE,PD,riff,bassline}=new Function(`${src('dsp.js')}${src('presets.js')}
const M=makeCore();${html.slice(html.indexOf('const DARK='),html.indexOf('// Alternatives named'))}${/function riff\(ctx\)\{[^]*?return buf\}/.exec(html)[0]}
${html.slice(html.indexOf('const VOICES='),html.indexOf('/* Controls */'))}
return{M,PD,PRE:makePresets(M),riff,bassline}`)();
const FS=48000,buf={},ids=process.argv[2]?[process.argv[2]]:['tomb','cairn','bedrock'];
for(const bass of[false,true])if(ids.some(i=>(i==='bedrock')===bass)){
(bass?c=>bassline(c,'bass'):riff)({sampleRate:FS,createBuffer:(c,n)=>(buf.y=new Float32Array(n),{getChannelData:()=>buf.y})});
const x=buf.y.filter((_,i)=>(i/FS/.5|0)%2===0); // every other half second is enough to judge loudness, in half the time
const k=[[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585],[1,-2,1,-1.99004745483398,.99007225036621]]; // BS.1770 weighting at 48 kHz
function loud(p){const c=new M.Core(FS),y=new Float32Array(x.length);c.set({...p,cab:1,out:-12});c.snap();c.process(x,y,x.length);let s=0;const z=[0,0,0,0];
  for(let v of y){k.forEach((q,j)=>{const o=q[0]*v+z[2*j];z[2*j]=q[1]*v-q[3]*o+z[2*j+1];z[2*j+1]=q[2]*v-q[4]*o;v=o});s+=v*v}return 10*Math.log10(s/y.length)}
const all=id=>PRE[id].flatMap(c=>c[1]).map(([n,,q])=>[n,{...PD[id].DEF,...q,pedal:id}]);
const now=all('henge').map(([n,p])=>[n,loud(p)]),set=now.filter(([n])=>n!=='Faceplate defaults'),aim=set.reduce((a,b)=>a+b[1],0)/set.length;
console.log('henge as shipped:',now.map(([n,l])=>`${n} ${(l-aim).toFixed(1)}`).join(', '));
for(const id of ids.filter(i=>(i==='bedrock')===bass)){const v=[];
  for(const[n,p]of all(id)){if(n==='Faceplate defaults'){v.push(null);console.log(id,n,'as printed',(loud(p)-aim).toFixed(1),'dB');continue}
    let a=.05,b=1;for(let i=0;i<7;i++){const m=(a+b)/2;loud({...p,volL:m,volH:m-.05})<aim?a=m:b=m}
    const m=+((a+b)/2).toFixed(2),e=loud({...p,volL:m,volH:m-.05})-aim;v.push([m,+(m-.05).toFixed(2)]);if(Math.abs(e)>.7)console.log(id,n,'misses by',e.toFixed(1),'dB')}
  console.log(id+':'+JSON.stringify(v))}}
