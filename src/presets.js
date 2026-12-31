// Settings to try. The Toanhenge's start from the design overview; the variants' were written for this app around their own diodes.
// The Slope's six are the design page's, with Level turned up full: the pedal is much quieter than bypass at the design's own 65 to 70%.
// Each is [name, what it sounds like, changes from the printed knob settings].
function makePresets(M){
const at=(f,u)=>{let a=0,b=1;for(let i=0;i<30;i++){const m=(a+b)/2;M.cutoffHz(m,u)<f?a=m:b=m}return a},deep=f=>at(f,M.PEDALS.bedrock); // Cutoff knob position for a frequency
const PRESETS={
henge:[
 ['Light',[
  ['Edge of breakup','Clean until you dig in',{blend:.5,gainL:0,gainH:.05,toneL:.6,toneH:.6,clipL:0,clipH:0}],
  ['Glassy top','Sparkle over clean lows',{cut:at(1200),lo:0,gainH:.1,toneH:.85,clipH:0}],
  ['Warm push','Soft lows, open highs',{cut:at(1000),hi:0,gainL:.15,toneL:.45,clipL:1}],
  ['Faint grit','A little of both drives',{blend:.8,gainL:.05,gainH:.1,toneL:.5,toneH:.45,clipL:1,clipH:1}]]],
 ['Rhythm',[
  ['Tight rhythm','Clean lows under a driven top',{cut:at(200),lo:0,gainH:.6,toneH:.5,clipH:1}],
  ['Crunch chords','Both bands bite, notes stay apart',{cut:at(500),gainL:.25,gainH:.4,toneL:.6,toneH:.55,clipL:0,clipH:0}],
  ['Growl, clear attack','The note breaks up, the pick stays clean',{cut:at(800),hi:0,gainL:.6,toneL:.65,clipL:2}],
  ['Faceplate defaults','Both bands on, everything mid-way',{}]]],
 ['Lead',[
  ['Singing lead','Long sustain, soft top',{blend:1,lo:0,gainH:.85,toneH:.4,clipH:2}],
  ['Cutting solo','Bright and forward',{cut:at(400),lo:0,gainH:.75,toneH:.85,clipH:0}],
  ['Dark and round','Tone rolled off, gain up',{blend:1,hi:0,gainL:.85,toneL:.15,clipL:2}],
  ['Layered lead','Warm low drive under a hot high one',{cut:at(600),blend:.4,gainL:.3,gainH:.8,toneL:.4,toneH:.6,clipL:1,clipH:2}]]],
 ['Heavy',[
  ['Stacked drives','Both drives get the whole guitar',{blend:1,clipL:0,clipH:2,gainL:.55,gainH:.6,toneL:.55,toneH:.55}],
  ['Palm-mute chug','Firm lows, saturated top',{cut:at(250),gainL:.3,gainH:.85,toneL:.7,toneH:.6,clipL:0,clipH:1}],
  ['Wall of sound','Everything up',{blend:.7,gainL:1,gainH:1,toneL:.6,toneH:.6,clipL:2,clipH:1}],
  ['Scooped and separate','Heavy lows, bright top, a gap between',{cut:at(500),blend:0,gainL:.65,gainH:.65,toneL:.3,toneH:.85,clipL:1,clipH:1}]]],
 ['Bass',[
  ['Clean lows, dirty top','Keeps the bottom end solid',{cut:at(350),lo:0,gainH:.55,toneH:.45,clipH:1}],
  ['Pick clank','Drive only on the attack',{cut:at(1600),lo:0,gainH:.8,toneH:.75,clipH:0}],
  ['Low growl','Thick drive on the fundamentals',{cut:at(300),hi:0,gainL:.7,toneL:.5,clipL:2}],
  ['Full-range drive','Both bands warm and even',{cut:at(400),gainL:.35,gainH:.35,toneL:.5,toneH:.4,clipL:0,clipH:2}]]]],
tomb:[
 ['Light',[
  ['Rough edge','As clean as it gets, still gritty',{blend:.5,gainL:0,gainH:0,toneL:.5,toneH:.5,clipL:0,clipH:2}],
  ['Dusty top','Grit over clean lows',{cut:at(900),lo:0,gainH:.1,toneH:.5,clipH:2}]]],
 ['Rhythm',[
  ['Gritty rhythm','Clean lows, rough top',{cut:at(250),lo:0,gainH:.4,toneH:.5,clipH:1}],
  ['Lopsided chords','Uneven bite on both bands',{cut:at(400),gainL:.2,gainH:.3,toneL:.55,toneH:.5,clipL:0,clipH:1}],
  ['Faceplate defaults','Both bands rough, gain up',{}]]],
 ['Lead',[
  ['Fuzzy lead','Squashed, long sustain',{blend:1,lo:0,gainH:.9,toneH:.4,clipH:2}],
  ['Raspy solo','Breaks up on every note',{cut:at(400),lo:0,gainH:.7,toneH:.7,clipH:0}]]],
 ['Heavy',[
  ['Doom','Dark fuzz over the whole guitar',{blend:1,gainL:.9,gainH:.5,toneL:.35,toneH:.35,clipL:2,clipH:2}],
  ['Heavy chug','Loud lows, saturated top',{cut:at(220),gainL:.35,gainH:.85,toneL:.7,toneH:.6,clipL:0,clipH:1}],
  ['Buried mids','A gap between thick lows and a raspy top',{cut:at(500),blend:0,gainL:.7,gainH:.7,toneL:.3,toneH:.75,clipL:2,clipH:0}]]],
 ['Bass',[
  ['Solid lows, filthy top','Keeps the bottom end clean',{cut:at(350),lo:0,gainH:.5,toneH:.4,clipH:1}],
  ['Fuzz bass','Squashed fundamentals',{cut:at(400),hi:0,gainL:.7,toneL:.4,clipL:2}]]]],
cairn:[
 ['Light',[
  ['Clean lift','Louder and open, hardly clips',{blend:.5,gainL:.1,gainH:.1,toneL:.6,toneH:.7,clipL:0,clipH:0}],
  ['Dew on top','Sparkle over clean lows',{cut:at(1200),lo:0,gainH:.3,toneH:.85,clipH:0}],
  ['Soft lows','Gentle warmth under clean highs',{cut:at(900),hi:0,gainL:.3,toneL:.5,clipL:2}]]],
 ['Rhythm',[
  ['Dig in','Clean until you hit hard',{cut:at(500),gainL:.5,gainH:.5,toneL:.6,toneH:.6,clipL:1,clipH:1}],
  ['Sweet strum','A little warmth on both bands',{blend:.7,gainL:.2,gainH:.2,toneL:.55,toneH:.55,clipL:2,clipH:2}],
  ['Faceplate defaults','Clean and full, gain low',{}]]],
 ['Lead',[
  ['Gentle lead','Warm, clear sustain',{blend:1,lo:0,gainH:.8,toneH:.5,clipH:2}],
  ['Clear solo','Bright, breaks up at the peaks',{cut:at(400),lo:0,gainH:.8,toneH:.8,clipH:1}]]],
 ['Heavy',[
  ['All the way up','The most this one has',{blend:.7,gainL:1,gainH:1,toneL:.6,toneH:.6,clipL:2,clipH:2}],
  ['Split crunch','Firm lows, warm top, a gap between',{cut:at(500),blend:0,gainL:.8,gainH:.8,toneL:.5,toneH:.7,clipL:1,clipH:2}]]],
 ['Bass',[
  ['Clean lows, soft top','Light drive on the attack only',{cut:at(400),lo:0,gainH:.5,toneH:.5,clipH:2}],
  ['Round and warm','Soft drive on the fundamentals',{cut:at(400),hi:0,gainL:.5,toneL:.5,clipL:2}]]]],
bedrock:[
 ['Light',[
  ['Warm preamp','Full and clean, a little edge on hard notes',{blend:.6,gainL:.3,gainH:.25,toneL:.55,toneH:.5}],
  ['Clear fingers','Clean lows, open top',{cut:deep(500),lo:0,gainH:.2,toneH:.7,clipH:0}],
  ['Thick thumb','Soft fuzz low down, clean above',{cut:deep(250),hi:0,gainL:.25,toneL:.4,clipL:2}]]],
 ['Rhythm',[
  ['Faceplate defaults','Clean until you dig in, on both bands',{}],
  ['Picked eighths','Tight lows, hard attack',{cut:deep(300),gainL:.35,gainH:.6,toneL:.55,toneH:.65,clipL:0,clipH:1}],
  ['Fingers with grind','Clean lows under steady grit',{cut:deep(250),lo:0,gainH:.45,toneH:.45,clipH:2}]]],
 ['Lead',[
  ['Forward line','Sings above the band',{blend:1,lo:0,gainH:.75,toneH:.5,clipH:1}],
  ['Strings and all','Bright clank, every fret heard',{cut:deep(700),lo:0,gainH:.8,toneH:.85,clipH:0}]]],
 ['Heavy',[
  ['Fuzzy foundations','Lopsided lows, dense top',{cut:deep(200),gainL:.8,gainH:.7,toneL:.45,toneH:.45,clipL:2,clipH:2}],
  ['Split in two','Heavy lows, gritty top, a gap between',{cut:deep(350),blend:0,gainL:.7,gainH:.75,toneL:.35,toneH:.65,clipL:1,clipH:2}],
  ['Everything drives','Both drives get the whole bass',{blend:1,gainL:.8,gainH:.8,toneL:.5,toneH:.5}]]]]};
// [Low, High] volume for each setting in order, so that all of them play about as loud. node tools/loud.js works them out. null keeps the printed volumes.
const VOLS={
henge:[[0.54,0.49],[0.56,0.51],[0.75,0.7],[0.66,0.61],[0.68,0.63],[0.43,0.38],[0.61,0.56],null,[0.9,0.85],[0.34,0.29],[0.83,0.78],[0.77,0.72],[0.5,0.45],[0.59,0.54],[0.54,0.49],[0.65,0.6],[0.69,0.64],[0.32,0.27],[0.62,0.57],[0.7,0.65]],
tomb:[[0.69,0.64],[0.86,0.81],[0.73,0.68],[0.6,0.55],null,[0.85,0.8],[0.46,0.41],[0.8,0.75],[0.57,0.52],[0.49,0.44],[0.74,0.69],[0.83,0.78]],
cairn:[[0.72,0.67],[0.65,0.6],[0.82,0.77],[0.53,0.48],[0.72,0.67],null,[0.48,0.43],[0.42,0.37],[0.41,0.36],[0.51,0.46],[0.6,0.55],[0.78,0.73]],
bedrock:[[0.52,0.47],[0.49,0.44],[0.69,0.64],null,[0.46,0.41],[0.68,0.63],[0.41,0.36],[0.25,0.2],[0.65,0.6],[0.54,0.49],[0.4,0.35]]};
for(const k in PRESETS)PRESETS[k].flatMap(c=>c[1]).forEach((p,i)=>{const v=VOLS[k][i];if(v)[p[2].volL,p[2].volH]=v});
const sl=(n,t,...v)=>[n,t,Object.fromEntries(['atk','dec','sus','rel','sens','retrig','start','sweep','peak','clean','mode'].map((k,i)=>[k,v[i]]).concat([['level',1],['on',1]]))];
PRESETS.slope=[
 ['Filter',[
  sl('Funk quack','Snaps open and shut on every note',.2,.45,.12,.3,.65,.95,.3,.68,.6,.25,1),
  sl('Synth pluck','Instant, wide sweep from very dark',0,.5,.15,.35,.65,.95,.12,.8,.45,0,1),
  sl('Slow open','Each note brightens as it rings',.8,.5,.85,.5,.7,.6,.1,.75,.4,.15,1),
  sl('Dark and round','A small, soft movement down low',.1,.3,.5,.4,.65,.8,.35,.25,.1,0,1)]],
 ['Envelope',[
  sl('Volume swell','Notes fade in with no pick attack',.65,.5,.9,.45,.65,.9,.3,.68,.6,0,0),
  sl('Tight stab','Cuts every note short',0,.36,.05,.15,.6,.95,.3,.68,.6,.1,0)]]];
return PRESETS}
