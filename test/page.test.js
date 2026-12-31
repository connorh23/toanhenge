// Opens the built page in Chrome, plays the demo riff and checks that sound comes out of the pedal.
const test=require('node:test'),assert=require('node:assert/strict'),http=require('http');
const {chromium}=require('playwright-core'),build=require('../build.js');
test('the built page has no include marks left',()=>assert.doesNotMatch(build(),/@include/));
test('the page loads, plays the riff and reacts to the pedal',{timeout:60000},async t=>{
  const html=build(),server=http.createServer((q,r)=>{const ok=q.url==='/toanhenge/';r.writeHead(ok?200:404,{'content-type':'text/html'});r.end(ok?html:'')});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.text().includes('AudioWorklet unavailable'))errors.push(m.text())});
  await page.route(u=>u.hostname!=='127.0.0.1',r=>r.abort()); // fonts are optional; keep the test off the network
  await page.goto(`http://127.0.0.1:${server.address().port}/toanhenge/`);
  assert.equal(await page.title(),'Play the Toanhenge');
  const moving=id=>page.waitForFunction(i=>{const m=/scaleX\(([\d.e-]+)\)/.exec(document.getElementById(i).style.transform);return m&&+m[1]>.05},id,{timeout:15000});
  await page.locator('#src-riff').check({force:true});
  await page.locator('#go').click();
  await moving('mi');await moving('mo');
  // Each bass line takes over from the one before while it plays
  for(const[id,name]of[['garage','UK garage'],['disco','disco'],['dub','dub reggae'],['rock','rock'],['bass','funky']]){
    await page.locator('#riff-'+id).check({force:true});
    await page.waitForFunction(n=>document.getElementById('msg').textContent.startsWith(`Playing the ${n} bass line`),name,{timeout:15000});
    await page.waitForTimeout(500);await moving('mi');await moving('mo')}
  await page.locator('#pre button').first().click();
  await moving('mo');
  assert.equal(await page.locator('#pre button').first().getAttribute('aria-pressed'),'true');
  const size=await page.evaluate(()=>[document.documentElement.scrollHeight,innerHeight]);
  assert.ok(size[0]<=size[1],`desktop page scrolls: ${size}`);
  // Pedal picker: each pedal has its own face, knobs and settings, and keeps them
  const knob=()=>page.locator('#k-gainL').getAttribute('aria-valuenow'),face=()=>page.locator('#pedal').getAttribute('aria-label'),was=await knob();
  for(const[id,name,gain]of[['tomb','Toanhenge Tombstone','70'],['bedrock','Toanhenge Bedrock','45'],['cairn','Toanhenge Cairns','30']]){
    await page.locator('#pd-'+id).check({force:true});
    assert.equal(await face(),name+' pedal');assert.equal(await knob(),gain);
    await page.locator('#pre button').first().click();await moving('mo');
    assert.equal(await page.locator('#pre button').first().getAttribute('aria-pressed'),'true')}
  await page.locator('#k-gainL').press('End');await page.waitForTimeout(400);
  await page.locator('#pd-henge').check({force:true});assert.equal(await knob(),was);
  await page.locator('#pd-cairn').check({force:true});assert.equal(await knob(),'100');
  await page.waitForTimeout(400);await page.reload();
  assert.equal(await face(),'Toanhenge Cairns pedal');assert.equal(await knob(),'100');assert.ok(await page.locator('#riff-bass').isChecked());
  // The Slope has its own graphs in place of the drives' ones
  await page.locator('#pd-slope').check({force:true});assert.equal(await face(),'Slope pedal');
  assert.ok(await page.locator('#sv').isVisible());assert.ok(!await page.locator('#ov').isVisible());
  await page.locator('#src-riff').check({force:true});if(await page.locator('#go').textContent()==='Start')await page.locator('#go').click();await moving('mo');
  await page.waitForFunction(()=>document.getElementById('sg').textContent==='Open'&&/Hz$/.test(document.getElementById('sc').textContent),null,{timeout:15000});
  // Its two foot switches: the other one takes over, the lit one bypasses
  const lit=()=>page.evaluate(()=>['env','filt'].map(k=>document.getElementById('k-'+k).getAttribute('aria-checked')).join());assert.equal(await lit(),'false,true');
  await page.locator('#k-env').click();assert.equal(await lit(),'true,false');await page.waitForFunction(()=>/dB$/.test(document.getElementById('sc').textContent),null,{timeout:5000});
  await page.locator('#pre button').first().click();assert.equal(await page.locator('#v-mode').textContent(),'Filter');
  const fits=await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight);assert.ok(fits,'desktop page scrolls with the Slope');
  await page.locator('#k-filt').click();assert.equal(await lit(),'false,false');assert.equal(await page.locator('#v-mode').textContent(),'Bypass');await page.waitForFunction(()=>document.getElementById('sg').textContent==='Bypassed',null,{timeout:5000});
  await page.locator('#k-atk').press('End');await page.waitForTimeout(400);await page.reload();
  assert.equal(await face(),'Slope pedal');assert.equal(await page.locator('#k-atk').getAttribute('aria-valuenow'),'100');
  await page.locator('#pd-henge').check({force:true});assert.equal(await knob(),was);assert.ok(await page.locator('#ov').isVisible());
  assert.deepEqual(errors,[]);
});
// Stands in for the two iPhone rules that silence a page: audio may only be started during the tap itself, and the silent switch mutes any page that isn't a player.
test('on a phone, the first tap starts the sound',{timeout:60000},async t=>{
  const html=build(),server=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(html)});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route(u=>u.hostname!=='127.0.0.1',r=>r.abort());
  await page.addInitScript(()=>{
    let tap=false,type='auto';const allowed=new WeakSet(),resume=AudioContext.prototype.resume,gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    addEventListener('click',()=>{tap=true;const c=new MessageChannel();c.port1.onmessage=()=>tap=false;c.port2.postMessage(0)},true);
    window.AudioContext=class extends AudioContext{constructor(o){super(o);this.suspend()}};
    AudioContext.prototype.resume=function(){if(tap)allowed.add(this);return allowed.has(this)?resume.call(this):new Promise(()=>{})};
    Object.defineProperty(navigator,'audioSession',{value:{get type(){return type},set type(v){type=v}}});
    navigator.mediaDevices.getUserMedia=c=>type==='playback'?Promise.reject(new DOMException('Not while playing','InvalidStateError')):gum(c)});
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const says=x=>page.waitForFunction(v=>document.getElementById('msg').textContent.startsWith(v),x,{timeout:15000}),type=()=>page.evaluate(()=>navigator.audioSession.type);
  await page.locator('#src-riff').check({force:true});await page.locator('#go').tap();
  await says('Playing the demo riff');assert.equal(await type(),'playback');
  await page.waitForFunction(()=>{const m=/scaleX\(([\d.e-]+)\)/.exec(document.getElementById('mo').style.transform);return m&&+m[1]>.05},null,{timeout:15000});
  await page.locator('#src-live').check({force:true});await says('Live:');assert.equal(await type(),'auto');
  await page.locator('#src-riff').check({force:true});await says('Playing the demo riff');assert.equal(await type(),'playback');
  assert.deepEqual(errors,[]);
});
