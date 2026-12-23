import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker from './worker.mjs';
const F={submission:'รหัสแบบประเมิน',round:'รอบประเมิน',name:'ผู้ถูกประเมิน',department:'แผนกผู้ถูกประเมิน',dimension:'หัวข้อประเมิน',score:'คะแนนดาว',reason:'เหตุผลประกอบ',status:'สถานะตรวจสอบ',note:'หมายเหตุ HR',reviewedAt:'วันที่ตรวจสอบ',target:'CC_รหัสผู้รับ',rater:'CC_รหัสผู้ประเมิน',context:'CC_โปรเจกต์',manifest:'CC_ข้อมูลยืนยัน',reviewer:'CC_รหัสผู้ตรวจสอบ',created:'วันที่ประเมิน'};
const env={LARK_APP_ID:'unit-test-app',LARK_APP_SECRET:'unit-test-secret-not-real',LARK_APP_TOKEN:'unit-test-base',LARK_TABLE_ID:'tblEmployees',LARK_SCORE_TABLE_ID:'tblScores',SCORE_STORAGE_PRIVATE:'true',EVALUATION_ROUND:'2026-10'};
const employees=[...['A','B','C','D'].map((key,i)=>({record_id:'rec'+key,fields:{เลขบัตรประชาชน:'111111111111'+i,ชื่อเล่น:'ทดสอบ'+key,แผนก:key==='B'?'HR':'BA',สถานะการเป็นพนักงาน:'พนักงาน',Role:'User'}})),{record_id:'recHR',fields:{เลขบัตรประชาชน:'0000912345678',ชื่อเล่น:'ผู้ทดสอบ HR',แผนก:'HR',สถานะการเป็นพนักงาน:'พนักงาน',Role:'Admin'}},{record_id:'recDual',fields:{เลขบัตรประชาชน:'0000987654321',ชื่อเล่น:'ผู้ทดสอบสองบทบาท',แผนก:'HR',สถานะการเป็นพนักงาน:'พนักงาน',Role:['Admin','User']}}];
const db=new DatabaseSync(':memory:');
const draftEnv={...env,DRAFTS_DB:{prepare(sql){
  const statement=db.prepare(sql);
  return {
    async run(){return statement.run();},
    bind(...args){return {async first(){return statement.get(...args)??null;},async run(){return statement.run(...args);}};}
  };
}}};
let fields=new Map(),records=[],tokens=new Map(),seq=0,failDimension='',omitCreatedFields=false,hideCreatedField=false;
for(const [k,n] of Object.entries(F))fields.set(n,{field_id:'fld'+k,field_name:n,type:k==='score'?2:['created','reviewedAt'].includes(k)?5:1});
const ok=data=>Response.json({code:0,data}),nativeFetch=globalThis.fetch;
globalThis.fetch=async(input,options={})=>{
 const u=new URL(input),method=options.method||'GET',b=options.body?JSON.parse(options.body):null;
 assert.equal(u.origin,'https://open.larksuite.com');
 if(u.pathname.endsWith('/tenant_access_token/internal'))return Response.json({code:0,tenant_access_token:'unit-test-tenant',expire:7200});
 const table=u.pathname.includes('/tblEmployees/')?'employee':'score';
 if(u.pathname.endsWith('/fields')){
  if(table==='employee'&&method==='GET')return ok({items:[{field_name:'แผนก',type:3,property:{options:[{name:'BA'},{name:'HR'},{name:'Finance'}]}}],has_more:false});
  if(method==='GET')return ok({items:[...fields.values()],has_more:false});
  const f={...b,field_id:'fld'+(++seq)};if(hideCreatedField)hideCreatedField=false;else fields.set(f.field_name,f);return ok({field:f});
 }
 const id=u.pathname.endsWith('/records/search')?null:u.pathname.match(/\/records\/([^/]+)$/)?.[1];
 if(id){
  const row=(table==='employee'?employees:records).find(r=>r.record_id===id);
  if(!row)return Response.json({code:1254040},{status:404});
  if(method==='PUT'){
   const key=u.searchParams.get('client_token');
   if(!tokens.has(key)){Object.assign(row.fields,b.fields);tokens.set(key,structuredClone(row));}
   return ok({record:structuredClone(tokens.get(key))});
  }
  return ok({record:structuredClone(row)});
 }
 if(u.pathname.endsWith('/records/search'))return ok({items:structuredClone((table==='employee'?employees:records).filter(r=>(b.filter?.conditions||[]).every(c=>String(r.fields[c.field_name]??'')===c.value[0])).slice(0,Number(u.searchParams.get('page_size'))||500)),has_more:false});
 if(u.pathname.endsWith('/records')&&method==='POST'){
  assert.ok(!Object.hasOwn(b.fields,'เลขบัตรประชาชน'));assert.match(u.searchParams.get('client_token'),/^[a-f0-9-]{36}$/);
  if(failDimension&&b.fields[F.dimension]===failDimension){failDimension='';throw Error('simulated lost network');}
  const key=u.searchParams.get('client_token');
  if(!tokens.has(key)){const record={record_id:'recScore'+(++seq),fields:structuredClone(b.fields)};records.push(record);tokens.set(key,structuredClone(record));}
  if(omitCreatedFields){omitCreatedFields=false;return ok({record:{record_id:tokens.get(key).record_id}});}
  return ok({record:structuredClone(tokens.get(key))});
 }
 throw Error('Unhandled API '+method+' '+u.pathname);
};
let checks=0;function eq(a,b){assert.deepEqual(a,b);checks++;}function yes(v){assert.ok(v);checks++;}
async function api(path,{token,body,method=body?'POST':'GET',settings=env}={}){
 const r=await worker.fetch(new Request('https://unit-test.workers.dev'+path,{method,headers:{Origin:'https://bd-ctrl.github.io',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),settings);
 return {status:r.status,data:await r.json()};
}
async function login(key){const id=employees.find(e=>e.record_id===key).fields.เลขบัตรประชาชน;const r=await api('/login',{body:key==='recHR'?{admin_code:id}:{national_id:id}});eq(r.status,200);return r.data.session_token;}

const objects=new Map();let failPut=false;
const bucket={
 async put(key,value,options){if(failPut)throw Error('simulated R2 outage');objects.set(key,{bytes:Uint8Array.from(value),...structuredClone(options)});},
 async head(key){const o=objects.get(key);return o?{customMetadata:o.customMetadata,httpMetadata:o.httpMetadata}:null;},
 async get(key){const o=objects.get(key);return o?{customMetadata:o.customMetadata,httpMetadata:o.httpMetadata,body:o.bytes}:null;}
};
const settings={...env,EVIDENCE_BUCKET:bucket,PUBLIC_API_ORIGIN:'https://unit-test.workers.dev'};
async function upload(token,{bytes=new Uint8Array([137,80,78,71,13,10,26,10,0]),type='image/png',target='recB',dimension='0',round='2026-10',settings:configuration=settings}={}){
 const f=new FormData();f.append('file',new Blob([bytes],{type}),'chat.png');f.append('target_id',target);f.append('round',round);f.append('dimension',dimension);
 const response=await worker.fetch(new Request('https://unit-test.workers.dev/evidence/upload',{method:'POST',headers:{Origin:'https://bd-ctrl.github.io',...(token?{Authorization:'Bearer '+token}:{})},body:f}),configuration);
 return {status:response.status,data:await response.json()};
}
async function download(token,id){return worker.fetch(new Request('https://unit-test.workers.dev/evidence/'+id,{headers:{Origin:'https://bd-ctrl.github.io',...(token?{Authorization:'Bearer '+token}:{})}}),settings);}
try {
 const a=await login('recA'),b=await login('recB'),c=await login('recC'),hr=await login('recHR');
 eq((await upload()).status,401);
 eq((await upload(a,{settings:env})).status,503);
 eq((await upload(a,{target:'recA'})).status,403);
 eq((await upload(a,{round:'2026-09'})).status,400);
 eq((await upload(a,{dimension:'3'})).status,400);
 eq((await upload(a,{bytes:new TextEncoder().encode('<script>bad()</script>')})).status,415);
 eq((await upload(a,{type:'image/svg+xml'})).status,415);
 eq((await upload(a,{bytes:new Uint8Array(10*1024*1024+1)})).status,413);
 failPut=true;eq((await upload(a)).status,500);eq(objects.size,0);failPut=false;
 const file=await upload(a);eq(file.status,200);eq(objects.size,1);
 eq((await download(null,file.data.id)).status,401);
 eq((await download(b,file.data.id)).status,404);
 eq((await download(hr,file.data.id)).status,404); // Uploaded draft is private until submission.
 const own=await download(a,file.data.id);eq(own.status,200);eq(own.headers.get('Cache-Control'),'no-store');yes(own.headers.get('Content-Disposition').startsWith('attachment;'));eq(new Uint8Array(await own.arrayBuffer()).slice(0,8),new Uint8Array([137,80,78,71,13,10,26,10]));
 const payload={target_id:'recB',round:'2026-10',scores:[3,4,4],reasons:['ทำงานช้า ช่วงต้นเดือน ส่งงานเกินเวลาที่ตกลง 1 ครั้ง','',''],evidence:[file.data.url,'','']};
 eq((await api('/assessments',{token:c,settings,body:payload})).status,403);
 eq((await api('/assessments',{token:a,settings,body:{...payload,target_id:'recC'}})).status,403);
 eq((await api('/assessments',{token:a,settings,body:{...payload,evidence:['',file.data.url,'']}})).status,403);
 eq((await api('/assessments',{token:a,settings,body:{...payload,evidence:['https://example.com/image.png','','']}})).status,400);
 const saved=await api('/assessments',{token:a,settings,body:payload});eq(saved.status,200);eq(saved.data.persisted,true);eq(saved.data.history_entry.answers[0].timeline,'');eq(saved.data.history_entry.answers[0].evidence,file.data.url);
 yes(records.every(r=>JSON.parse(r.fields[F.manifest]).details.evidence[0]===file.data.url));
 const hrFile=await download(hr,file.data.id);eq(hrFile.status,200);eq(hrFile.headers.get('Content-Type'),'image/png');
 eq((await download(b,file.data.id)).status,404);yes(!JSON.stringify((await api('/me/state',{token:b,settings})).data).includes(file.data.id));
 const hrState=(await api('/hr/state',{token:hr,settings})).data;eq(hrState.review_departments,['BA','HR','Finance']);
 const row=hrState.reviews.find(r=>r.dimension==='ความเร็ว');
 eq((await api('/hr/reviews/'+row.record_id,{token:hr,settings,body:{decision:'rejected',rejection_type:'incomplete',note:'ขอกำหนดส่งที่ชัดเจน'}})).status,200);
 const h=(await api('/me/state',{token:a,settings})).data.history[0];
 eq((await api('/me/returns/'+h.assessment_id,{token:a,settings,body:{...payload,reasons:['กำหนดส่ง 2 ต.ค. ส่งจริง 3 ต.ค. ทำให้งานตรวจล่าช้า 1 วัน','','']}})).status,200);
 eq((await download(hr,file.data.id)).status,200);
 const health=(await api('/health',{settings})).data;yes(health.capabilities.includes('private-evidence-upload'));yes(health.capabilities.includes('combined-reason'));
 console.log('Private uploads: '+checks+' assertions passed; mocked R2 and Base, no live data written.');
}finally{globalThis.fetch=nativeFetch;}
