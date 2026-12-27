import assert from 'node:assert/strict';
const base = process.env.APP_URL || 'http://localhost:8000';
function client() {
  const cookies = new Map(); let csrf = '';
  return async (path, method = 'GET', body, protect = true) => {
    const res = await fetch(`${base}/api/${path}`, { method, headers: { Accept:'application/json', Cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join('; '), ...(protect&&method!=='GET'?{'X-CSRF-TOKEN':csrf}:{}), ...(body!==undefined?{'Content-Type':'application/json'}:{}) }, ...(body!==undefined?{body:JSON.stringify(body)}:{}) });
    for (const raw of res.headers.getSetCookie()) { const pair=raw.split(';')[0]; const i=pair.indexOf('='); cookies.set(pair.slice(0,i),pair.slice(i+1)); }
    const data=res.status===204?null:await res.json();
    if(data?.csrf_token)csrf=data.csrf_token;
    return { status:res.status,data };
  };
}
const a=client(), b=client();
const boot=await a('bootstrap'); assert.equal(boot.status,200); assert.equal('tags' in boot.data,false);
assert.equal((await a('tasks','POST',{},false)).status,419,'CSRF must reject missing token');
const payload={title:'API検証専用',due_at:new Date(Date.now()+3600000).toISOString(),minutes:5,importance:5,weight:1,device:'phone',notes:'自動テストで作成し削除'};
assert.equal((await a('tasks','POST',{...payload,minutes:8})).status,422);
let id;
try {
  const created=await a('tasks','POST',payload);assert.equal(created.status,201);id=created.data.data.id;
  assert.equal((await a('tasks')).data.data.length,1);
  assert.equal('tag_id' in created.data.data,false);
  assert.equal('tag' in created.data.data,false);
  assert.equal((await a('recommendation?minutes=5&posture=standing&device=phone')).data.data.id,id);
  assert.equal((await a('recommendation?minutes=1&posture=standing&device=phone')).data.data,null);
  await b('bootstrap');assert.equal((await b('tasks')).data.data.length,0);assert.equal((await b(`tasks/${id}`)).status,404);
  assert.equal((await b(`tasks/${id}`,'PATCH',{title:'unauthorized'})).status,404);
  assert.equal((await a(`tasks/${id}`,'PATCH',{status:'in_progress'})).data.data.status,'in_progress');
  assert.equal((await a(`tasks/${id}`,'PATCH',{status:'completed'})).data.data.status,'completed');
  assert.equal((await a('recommendation?minutes=5&posture=standing&device=phone')).data.data,null);
  assert.equal((await a(`tasks/${id}`,'PATCH',{status:'todo'})).data.data.completed_at,null);
  assert.equal((await a('demo','POST')).status,409);
  assert.equal((await a('tags','POST',{name:'unused'})).status,404);
} finally {
  if(id) assert.equal((await a(`tasks/${id}`,'DELETE')).status,204);
}
console.log('PASS: live PostgreSQL API, session isolation, CSRF, validation, ranking, CRUD without tags, completion.');
