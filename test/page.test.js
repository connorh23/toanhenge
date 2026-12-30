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
  await page.locator('#pre button').first().click();
  await moving('mo');
  assert.equal(await page.locator('#pre button').first().getAttribute('aria-pressed'),'true');
  const size=await page.evaluate(()=>[document.documentElement.scrollHeight,innerHeight]);
  assert.ok(size[0]<=size[1],`desktop page scrolls: ${size}`);
  assert.deepEqual(errors,[]);
});
