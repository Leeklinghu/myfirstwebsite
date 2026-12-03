const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function load(failed = false) {
  const config = {apiKey:'local', projectId:'demo-test',authDomain:'local.test',appId:'local'};
  const documents = new Map(), alerts = [];
  let listener;
  const auth = {currentUser:null, onAuthStateChanged(cb){listener=cb;cb(null);}, async signInWithPopup(){this.currentUser={uid:'alice'}; listener(this.currentUser);return {user:this.currentUser};},async signOut(){this.currentUser=null; listener(null);}};
  const collection = {async add(data){documents.set('one',data);return {id:'one'};},async get(){return {docs:[...documents].map(([id,v])=>({id,data:()=>v}))};},doc(id){return {delete:()=>documents.delete(id)};}};
  const app = {auth:()=>auth,firestore:()=>({collection(p){assert.equal(p,'users/alice/matches');return collection;}})};
  const firebase = {initializeApp:()=>app,apps:[],auth:Object.assign(()=>auth,{GoogleAuthProvider:class {}}),firestore:()=>app.firestore()};
  const document = {body:{appendChild:el=>alerts.push(el)},createElement:()=>({setAttribute(){}})};
  const ctx = {firebase,document,fetch:async()=>({ok:!failed,json:async()=>config}),console,queueMicrotask,window:null}; ctx.window=ctx;
  const file = path.join(__dirname,'../public/scripts/store.js');
  if(fs.existsSync(file)) vm.runInNewContext(fs.readFileSync(file,'utf8'),ctx);
  assert.ok(ctx.reportStore,'reportStore must exist synchronously');
  return {s:ctx.reportStore,alerts};
}
const match={platform:'TFT',season:'Set 1',date:'2026-01-01',place:1,comp:'Test',storyZh:'好',storyEn:'',image:'',featured:false};
test('private adapter follows auth, validates and round-trips matches',async()=>{
  const {s}=load();const observed=[];const stop=s.subscribeAuth(u=>observed.push(u?.uid??null));
  await assert.rejects(s.list(),/sign in/i);await s.login();
  assert.equal(await s.add(match),'one'); assert.deepEqual(JSON.parse(JSON.stringify(await s.list())),[{...match,id:'one'}]);
  for(const changes of [{platform:'other'},{place:9},{featured:1},{date:'01/02/2026'},{image:'data:image/png;base64,AAAA'}]) await assert.rejects(s.add({...match,...changes}));
  await assert.rejects(s.remove('two/three'));await s.remove('one');assert.equal((await s.list()).length,0);await s.logout();stop();assert.deepEqual(observed,[null,'alice',null]);
});
test('missing configuration resolves auth to signed out and surfaces a setup error',async()=>{
  const {s,alerts}=load(true);const reported=new Promise(resolve=>s.subscribeAuth(resolve));await assert.rejects(s.login(),/config/i);assert.equal(await reported,null);assert.equal(alerts.length,1);
});
