// Run: node --test tests/dashboard.test.cjs (set CHROME_BIN outside macOS).
const {test}=require('node:test'), assert=require('node:assert/strict');
const {createServer}=require('node:http'), {spawn}=require('node:child_process');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const publicDir=path.resolve(__dirname,'../public');
const store=`let rows=[], auth; window.reportStore={subscribeAuth(cb){auth=cb;cb(null)},login(){auth({uid:'test'})},logout(){auth(null)},list(){return rows},add(m){rows.push({...m,id:'test-entry'})},remove(id){rows=rows.filter(x=>x.id!==id)}};`;
const sample=[
 {id:'a',platform:'TFT',season:'S1',date:'2026-01-01',place:1,comp:'Alpha',storyZh:'中文复盘',storyEn:'English recap',featured:true},
 {id:'b',platform:'JCC',season:'S2',date:'2026-02-01',place:5,comp:'Beta'}
];

async function browser(t,work,records=[],width=375){
 const srv=createServer(async(req,res)=>{let file=new URL(req.url,'http://localhost').pathname;try{let body=file==='/scripts/store.js'?store:file==='/featured.json'?JSON.stringify(records):await fs.readFile(path.join(publicDir,file==='/'?'index.html':file));res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.json')?'application/json':'text/html');res.end(body)}catch{res.writeHead(404).end()}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));t.after(()=>srv.close());
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'journal-test-')); const chrome=spawn(process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--disable-gpu','--no-sandbox','--lang=en-US','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank']);
 t.after(async()=>{chrome.kill();await new Promise(r=>chrome.once('close',r));await fs.rm(dir,{recursive:true,force:true,maxRetries:4})});
 let port;for(let i=0;i<100&&!port;i++){try{port=(await fs.readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0]}catch{await new Promise(r=>setTimeout(r,50))}}assert.ok(port,'Chrome started');
 const tab=(await(await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page');const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);t.after(()=>ws.close());let id=0,pending=new Map();ws.onmessage=e=>{let msg=JSON.parse(e.data);if(msg.id)pending.get(msg.id)(msg.result)};
 function send(method,params={}){return new Promise(r=>{pending.set(++id,r);ws.send(JSON.stringify({id,method,params}))})}
 async function ev(expression){let v=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});assert.ok(!v.exceptionDetails,v.exceptionDetails?.exception?.description);return v.result.value}
 const url=`http://127.0.0.1:${srv.address().port}/`;
 async function load(){await send('Page.navigate',{url});for(let n=0;n<150;n++){if(await ev(`document.readyState==='complete' && location.protocol==='http:' && !!document.body.dataset.ready`))return;await new Promise(r=>setTimeout(r,30))}assert.fail('page did not finish rendering')}
 await send('Emulation.setDeviceMetricsOverride',{width,height:812,deviceScaleFactor:1,mobile:width<600});
 await load();
 await work(ev,load);
}
const text=sel=>`document.querySelector(${JSON.stringify(sel)}).textContent`;

test('keeps the class template structure and its visit counter',t=>browser(t,async ev=>{
 for(const id of ['section1','section2','section3','counter'])assert.ok(await ev(`!!document.querySelector('section#${id}.page-section')`),id);
 assert.match(await ev(text('#count')),/1/);
}));

test('empty mobile report is honest, single-language and fits the screen',t=>browser(t,async ev=>{
 assert.equal(await ev('document.documentElement.lang'),'en');
 assert.match(await ev(text('h1')),/TFT/);
 assert.doesNotMatch(await ev('document.body.innerText'),/[\u4e00-\u9fff].*·|·.*[\u4e00-\u9fff]/,'no doubled "English · 中文" labels');
 assert.match(await ev(text('#spotlight')),/No spotlight/i);
 assert.match(await ev(text('#recent')),/No matches/i);
 assert.ok(await ev('document.documentElement.scrollWidth<=375'));
}));

test('language switch translates the interface, keeps filters, and persists',t=>browser(t,async (ev,load)=>{
 await ev(`document.querySelector('[data-platform="TFT"]').click()`);
 assert.equal(await ev(text('#total')),'1');
 await ev(`document.querySelector('[data-lang="zh"]').click()`);
 assert.equal(await ev('document.documentElement.lang'),'zh-CN');
 assert.match(await ev(text('h1')),/金铲铲/);
 assert.match(await ev(text('#spotlight')),/中文复盘/);
 assert.doesNotMatch(await ev(text('#spotlight')),/English recap/);
 assert.equal(await ev(text('#total')),'1','language is not a data filter');
 assert.equal(await ev(`document.querySelector('[data-platform="TFT"]').getAttribute('aria-pressed')`),'true');
 await load();
 assert.equal(await ev('document.documentElement.lang'),'zh-CN','choice persists after reload');
 await ev(`document.querySelector('[data-lang="en"]').click()`);
 assert.match(await ev(text('#spotlight')),/English recap/);
},sample));

test('report shows placement badges, distribution and scoped stats',t=>browser(t,async ev=>{
 assert.match(await ev(text('#spotlight')),/Alpha/);
 assert.match(await ev(text('#recent')),/Beta.*Alpha/s);
 assert.equal(await ev(text('#average')),'3.0');
 assert.equal(await ev(`document.querySelectorAll('#placements .p').length`),2);
 assert.equal(await ev(`document.querySelector('#recent .place').dataset.place`),'5');
 assert.equal(await ev(`document.querySelectorAll('#distribution [data-place]').length`),8);
 await ev(`document.querySelector('[data-platform="JCC"]').click()`);
 assert.equal(await ev(text('#average')),'5.0');
 await ev(`const s=document.querySelector('#seasonFilter');s.value='S1';s.dispatchEvent(new Event('change'))`);
 assert.match(await ev(text('#recent')),/No matches/i);
},sample,1280));

test('a published match that is also in your private log is counted once',t=>browser(t,async ev=>{
 await ev(`rows.push({id:'p1',platform:'JCC',season:'S',date:'2026-12-03',place:1,comp:'Same',featured:true})`);
 await ev(`document.querySelector('#auth').click()`);
 for(let n=0;n<60&&await ev(`document.querySelector('#total').textContent`)==='0';n++)await new Promise(r=>setTimeout(r,35));
 await new Promise(r=>setTimeout(r,100));
 assert.equal(await ev(`document.querySelector('#total').textContent`),'1');
},[{id:'pub',platform:'JCC',season:'S',date:'2026-12-03',place:1,comp:'Same',featured:true}]));

test('Google session gates private journal; add JPEG, remove and sign out',t=>browser(t,async ev=>{
 assert.equal(await ev(`document.querySelector('#auth').disabled`),false);
 await ev(`document.querySelector('#auth').click()`);
 assert.equal(await ev(`document.querySelector('#editor').hidden`),false);
 await ev(`(async()=>{const f=document.querySelector('form'),e=f.elements;e.season.value='S1';e.date.value='2026-01-02';e.place.value='2';e.comp.value='Private lineup';e.featured.checked=true;const c=document.createElement('canvas');c.width=1400;c.height=980;let ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);for(let i=0;i<im.data.length;i++)im.data[i]=i%4===3?255:Math.random()*256;ctx.putImageData(im,0,0);const file=new File([await new Promise(r=>c.toBlob(r))],'screen.png',{type:'image/png'});const dt=new DataTransfer();dt.items.add(file);e.image.files=dt.files;f.requestSubmit()})()`);
 for(let n=0;n<100&&!await ev('rows.length');n++)await new Promise(r=>setTimeout(r,35));
 const entry=await ev('rows[0]');assert.equal(entry.place,2);assert.equal(entry.storyEn,'');assert.equal(entry.storyZh,'');assert.match(entry.image,/^data:image\/jpeg;base64,/);assert.ok(Buffer.from(entry.image.split(',')[1],'base64').length<=180*1024);
 for(let n=0;n<60&&!/Private lineup/.test(await ev(text('#spotlight')));n++)await new Promise(r=>setTimeout(r,35));
 assert.match(await ev(text('#spotlight')),/Private lineup/);
 await ev(`window.confirm=()=>true;document.querySelector('#recent button.delete').click()`);
 for(let n=0;n<60&&await ev('rows.length');n++)await new Promise(r=>setTimeout(r,35));
 assert.equal(await ev('rows.length'),0);
 await ev(`document.querySelector('#auth').click()`);assert.equal(await ev(`document.querySelector('#editor').hidden`),true);
}));
