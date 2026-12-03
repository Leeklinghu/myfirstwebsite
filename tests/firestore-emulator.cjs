// Run with firebase emulators:exec --project demo-reports --only firestore,auth "node tests/firestore-emulator.cjs"
const assert = require('node:assert/strict');
const {test} = require('node:test');
function localHost(name) {
  const host=process.env[name];
  assert.match(host||'',/^(127\.0\.0\.1|localhost):\d+$/, `Local ${name} required`);
  return `http://${host}`;
}
test('owner-only match collection and schema on local Firebase emulators',async()=>{
  const db=localHost('FIRESTORE_EMULATOR_HOST')+'/v1/projects/demo-reports/databases/(default)/documents';
  const auth=localHost('FIREBASE_AUTH_EMULATOR_HOST');
  async function account(){const res=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:signUp?key=local',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({returnSecureToken:true})});assert.equal(res.status,200);return res.json();}
  const alice=await account(),bob=await account(), coll=`/users/${alice.localId}/matches`,doc=coll+'/example';
  const match={platform:'TFT',season:'s',date:'2026-01-01',place:1,comp:'c',storyZh:'',storyEn:'',featured:true,image:'data:image/jpeg;base64,/9j/2Q=='};
  async function expect(status,user,method,path,data){
    const headers={'Content-Type':'application/json'};if(user)headers.Authorization=`Bearer ${user.idToken}`;
    const fields=data&&Object.fromEntries(Object.entries(data).map(([k,v])=>[k,typeof v==='string'?{stringValue:v}:typeof v==='number'?{integerValue:String(v)}:{booleanValue:v}]));
    const res=await fetch(db+path,{method,headers,body:fields?JSON.stringify({fields}):undefined});
    assert.equal(res.status,status,`${method} ${path}: ${(await res.text()).slice(0,200)}`);
  }
  await expect(200,alice,'PATCH',doc,match);await expect(200,alice,'GET',doc);await expect(200,alice,'GET',coll);
  for (const user of [bob,null]) {for(const [method,path,data] of [['GET',doc],['GET',coll],['PATCH',doc,match],['DELETE',doc]])await expect(403,user,method,path,data);}
  for(const change of [{platform:'other'},{place:9},{date:'not a date'},{featured:'yes'},{image:'data:image/png;base64,QQ=='},{image:'data:image/jpeg;base64,'+'A'.repeat(250000)},{extra:'field'}]) await expect(403,alice,'PATCH',doc,{...match,...change});
  const {storyZh,...missing}=match;await expect(403,alice,'PATCH',doc,missing);
  await expect(200,alice,'PATCH',doc,{...match,platform:'JCC',image:''});await expect(200,alice,'DELETE',doc);
});
