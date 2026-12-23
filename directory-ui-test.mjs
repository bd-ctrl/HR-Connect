import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
let checks = 0;
const ok = value => {assert.ok(value);checks++;};

function fixture(mode = 'success', accountDrafts = new Map()) {
  const elements = new Map(), storage = new Map(), calls = [];
  const q = selector => {
    if (!elements.has(selector)) elements.set(selector, {
      innerHTML:'',value:'',textContent:'',hidden:true,disabled:false,
      handlers:{},classList:{add(){},remove(){}},
      addEventListener(name, fn){this.handlers[name]=fn;},
      setAttribute(){},removeAttribute(){},remove(){},focus(){this.focused=true;},scrollIntoView(){this.scrolled=true;}
    });
    return elements.get(selector);
  };
  let clock = Date.now(), resolveDirectory, resolveSave, resolveHistory, historyReads=0, history=mode==='already-assessed'?[{target:'rec-project',name:'โครงการใหม่',department:'Project Co',round:'2026-10',created:'2026-10-29T08:00:00Z'}]:[],setupPrepared=false;
  if(mode==='sent-details')history=[
    {target:'rec-hr',name:'ผู้ร่วมงานสมมติ HR',department:'HR & Admin',round:'2026-10',created:'2026-10-29T08:00:00Z',context:'งานประสานสมมติ',answers:['ความเร็ว','ความถูกต้อง','การสื่อสาร'].map((dimension,i)=>({dimension,score:[3,4,5][i],reason:i===0?'<img src=x onerror="bad()">':''}))},
    {target:'rec-project',name:'ผู้ร่วมงานสมมติ Project',department:'Project Co',round:'2025-10',created:'2025-10-29T08:00:00Z',context:'',answers:['ความเร็ว','ความถูกต้อง','การสื่อสาร'].map(dimension=>({dimension,score:4,reason:''}))}
  ];
  if(mode==='returned-request')history=[{assessment_id:'CC-synthetic-return',target:'rec-hr',name:'เพื่อนร่วมงานทดสอบ',department:'HR',round:'2026-10',created:'2026-10-29T08:00:00Z',context:'',answers:['ความเร็ว','ความถูกต้อง','การสื่อสาร'].map((dimension,i)=>({dimension,score:i===0?3:4,reason:i===0?'งานล่าช้า':'',timeline:'',evidence:''})),returns:[{record_id:'rec-return',index:0,dimension:'ความเร็ว',request:'ขอชื่องานและวันกำหนดส่ง <script>bad()</script>'}]}];
  const isHR=mode.startsWith('hr-');
  const reviewAnswers=[
    {record_id:'rec-review',dimension:'ความเร็ว',score:2,reason:'เหตุผลจำลอง',status:'รอ HR ตรวจสอบ'},
    {record_id:'rec-review2',dimension:'ความถูกต้อง',score:5,reason:'',status:'ผ่านอัตโนมัติ'},
    {record_id:'rec-review3',dimension:'การสื่อสาร',score:4,reason:'',status:'ผ่านอัตโนมัติ'}
  ];
  const reviewPerson={target:'rec-person1',name:'ผู้รับตัวอย่าง',department:'BA',created:'2026-11-01T12:00:00Z',context:''};
  const reviewAssessments=mode==='hr-pending'?[{...reviewPerson,answers:reviewAnswers},
   {...reviewPerson,created:'2026-11-02T12:00:00Z',answers:[{...reviewAnswers[0],record_id:'rec-extra'}]},
   {...reviewPerson,target:'rec-person2',name:'ผู้รับอีกคน',answers:[{...reviewAnswers[0],record_id:'rec-other'}]}]:[];
  const feedbackSize={'instant-feedback':1,'two-feedback':2,'three-feedback':3}[mode]||0;
  const feedback=Array.from({length:feedbackSize},(_,i)=>({
    round:'2026-10',created:`2026-10-${27+i}T08:00:00Z`,
    answers:[{dimension:'ความถูกต้อง',score:4},{dimension:'การสื่อสาร',score:5},...(i===0?[{dimension:'ความเร็ว',score:5}]:[])]
  }));
  if(['hr-dashboard','hr-legacy','hr-pending'].includes(mode))setupPrepared=true;
  class TestDate extends Date {constructor(...args){super(...(args.length?args:[clock]));}static now(){return clock;}}
  const context = {
    document:{
      querySelector:selector=>selector==='#dashboard-round'&&!q('#app').innerHTML.includes('id="dashboard-round"')?null:q(selector),
      querySelectorAll(selector){
        if(!/^\[data-[a-z-]+\]$/.test(selector))return [];
        const attribute=selector.slice(1,-1);
        return [...q('#app').innerHTML.matchAll(new RegExp('<[^>]*\\b'+attribute+'="([^"]*)"[^>]*>','g'))].map(([tag,value])=>{
          const button=q('['+attribute+'="'+value+'"]');button.dataset={};
          for(const [,key,val] of tag.matchAll(/data-([a-z-]+)="([^"]*)"/g))button.dataset[key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=val;
          return button;
        });
      },
      addEventListener(){}
    },
    window:{scrollTo(){}},
    localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
    matchMedia:()=>({matches:true}),Date:TestDate,
    AbortSignal,Response,structuredClone,setTimeout:()=>0,clearTimeout(){},
    fetch:async (url, options) => {
      calls.push({url,options});
      if(url.endsWith('/login')&&mode==='dual-role'){
        const body=JSON.parse(options.body);
        assert.equal(body.admin_code,'0000911111111');
        if(!body.role)return Response.json({ok:true,role_selection_required:true,roles:['employee','admin']});
        return Response.json({ok:true,employee:{id:'rec-self',nickname:'ทดสอบบทบาท',department:'HR',role:body.role},session_token:'test-session-token',expires_in:900});
      }
      if(url.endsWith('/login'))return Response.json({
        ok:true,employee:{id:'rec-self',nickname:isHR?'ADMIN':mode==='nickname-escape'?'<img src=x onerror="bad()">':'ผู้ทดสอบ',department:isHR?'HR':'BA',role:isHR?'admin':'employee'},
        ...(mode==='no-session'?{}:{session_token:'test-session-token',expires_in:900})
      });
      if(url.includes('/hr/reviews/')){
        const body=JSON.parse(options.body),id=url.split('/').at(-1);
        const row=reviewAssessments.flatMap(a=>a.answers).find(a=>a.record_id===id);
        row.status=body.decision==='approved'?'อนุมัติ':body.rejection_type==='incomplete'?'ส่งกลับเพื่อเพิ่มข้อมูล':'ไม่อนุมัติ';row.note=body.note||'';
        return Response.json({ok:true});
      }
      if(url.includes('/me/returns/')){
        const body=JSON.parse(options.body);history=history.map(h=>({...h,assessment_id:h.assessment_id+'-r1',returns:[],answers:h.answers.map((a,i)=>({...a,score:body.scores[i],reason:body.reasons[i]}))}));
        return Response.json({ok:true,persisted:true,answers:3,assessment_id:history[0].assessment_id,history_entry:history[0]});
      }
      if(url.endsWith('/hr/state'))return Response.json({ok:true,round:'2026-10',policy:{version:'test',minimum_raters:3},reviews:reviewAssessments.map(({answers,...person})=>({...person,...answers[0]})),review_assessments:reviewAssessments,storage_private:true,dashboard_available:mode==='hr-dashboard',hr_verified_only:mode==='hr-dashboard',review_returns:true,score_table_id:'tblScores',setup_required:mode==='hr-wrong-type'||!setupPrepared||mode==='hr-setup-stale',missing:setupPrepared&&mode!=='hr-setup-stale'?[]:['CC_รหัสผู้รับ'],invalid_fields:mode==='hr-wrong-type'?['คะแนนดาว']:[]});
      if(new URL(url).pathname==='/hr/heatmap'){
        const round=new URL(url).searchParams.get('round')||'2026-10',current=round==='2026-10';
        return Response.json({
          ok:true,round,rounds:['2026-10','2025-10'],dimensions:['ความเร็ว','ความถูกต้อง','การสื่อสาร'],
          counts:current?{raters:1,recipients:2}:{raters:0,recipients:0},
          rows:current?[{department:'BA',means:[4,4,4]},{department:'HR',means:[5,5,4]}]:[],
          rankings:{
            people:current?[{name:'ชื่อทดสอบ',department:'HR',overall:4.67,raters:1},{name:'<img src=x>',department:'BA',overall:4,raters:1}]:[],
            departments:current?[{department:'HR',overall:4.67,raters:1},{department:'BA',overall:4,raters:1}]:[]
          }
        });
      }
      if(url.endsWith('/hr/setup')){setupPrepared=true;return Response.json({ok:true,created:['CC_รหัสผู้รับ'],storage_private:true,ready:true});}
      if(url.includes('/me/drafts/')){
        const target=url.split('/').at(-1),draft=accountDrafts.get(target);
        if(options.method==='GET')return Response.json({ok:true,round:'2026-10',draft:draft||null});
        const body=JSON.parse(options.body);
        if(body.revision!==(draft?.revision||0))return Response.json({ok:false,error:'draft_conflict'},{status:409});
        const saved={...body,revision:body.revision+1};
        accountDrafts.set(target,saved);
        return Response.json({ok:true,round:'2026-10',revision:saved.revision});
      }
      if(url.endsWith('/me/state')){
        historyReads++;
        if(mode==='pending-history'&&historyReads>1)await new Promise(resolve=>{resolveHistory=resolve;});
        if(mode==='late-history'&&historyReads>1)history=[{target:'rec-project',name:'โครงการใหม่',department:'Project Co',round:'2026-10',created:'2026-10-29T08:00:00Z'}];
        if(mode==='history-read-fails'&&history.length)return Response.json({ok:false,error:'lark_unavailable',message:'simulated read failure'},{status:502});
        if(mode==='score-unauthorized')return new Response('Session expired',{status:401});
        if(mode==='api-missing')return Response.json({ok:false,error:'not_found'},{status:404});
        if(mode==='score-setup-required')return Response.json({ok:false,error:'score_setup_required',message:'HR ต้องเตรียมคอลัมน์ตารางคะแนนก่อนใช้งาน'},{status:503});
        if(mode==='score-private')return Response.json({ok:false,error:'score_storage_not_private',message:'ระบบคะแนนยังไม่พร้อมใช้งาน กรุณาให้ HR ตรวจการจำกัดสิทธิ์ Base'},{status:503});
        return Response.json({ok:true,round:'2026-10',round_state:mode==='closed-round'?'review':'open',draft_sync:mode==='draft-sync',policy:{version:'test',minimum_raters:3},summary:{round:'2026-10',received:feedbackSize,state:feedbackSize===3?'awaiting_review':feedbackSize?'insufficient_data':'no_evaluations',overall:null,dims:[0,1,2].map(()=>({mean:null}))},previous:{round:'2026-09',overall:null,dims:[0,1,2].map(()=>({mean:null}))},feedback,history,notifications:[]});
      }
      if(url.endsWith('/assessments')){
        assert.equal(options.headers.Authorization,'Bearer test-session-token');
        const body=JSON.parse(options.body);
        assert.ok(!('national_id' in body)&&!('rater' in body));
        if(mode==='pending-save')await new Promise(resolve=>{resolveSave=resolve;});
        if(mode==='save-error')return Response.json({ok:false,error:'save_unconfirmed',message:'ยังยืนยันการบันทึกไม่ได้'},{status:502});
        if(mode==='save-setup-required')return Response.json({ok:false,error:'score_setup_required',message:'ระบบบันทึกคะแนนยังตั้งค่าไม่ครบ กรุณาติดต่อผู้ดูแลระบบ'},{status:503});
        if(mode==='invalid-receipt')return Response.json({ok:true});
        history.push({target:body.target_id,name:'ผู้ทดสอบรับ',department:'HR & Admin',round:body.round,created:new Date().toISOString()});
        return Response.json({ok:true,persisted:true,answers:3,assessment_id:'test-assessment',history_entry:history.at(-1)});
      }
      assert.ok(url.endsWith('/employees'));
      assert.equal(options.headers.Authorization,'Bearer test-session-token');
      if(mode==='pending')await new Promise(resolve=>{resolveDirectory=resolve;});
      if(mode==='unauthorized')return Response.json({ok:false},{status:401});
      if(mode==='error')throw new TypeError('network unavailable');
      if(mode==='invalid')return Response.json({ok:true,employees:[{id:'missing-data'}]});
      const employees=mode==='empty'?[]:[
        {id:'rec-self',nickname:'ผู้ทดสอบ',department:'BA'},
        {id:'rec-project',nickname:'โครงการใหม่',department:'Project Co'},
        {id:'rec-hr',nickname:'<img src=x onerror="bad()">',department:'HR & Admin'}
      ];
      return Response.json({ok:true,employees});
    }
  };
  vm.createContext(context);
  vm.runInContext(read('login.js'),context);
  context.GlowLogin=context.window.GlowLogin;
  vm.runInContext(read('evidence.js'),context);
  vm.runInContext(read('live-scores.js'),context);
  vm.runInContext(read('logic.js'),context);
  context.GlowLogic=context.window.GlowLogic;
  vm.runInContext(read('app.js'),context);
  return {
    context,q,calls,storage,
    captureDialogs(){
      const dialogs=[];
      context.captureDialog=(html,setup)=>{
        const nodes=new Map(),get=selector=>{if(!nodes.has(selector))nodes.set(selector,{value:'',textContent:'',hidden:true,disabled:false,handlers:{},classList:{add(){},remove(){}},addEventListener(name,fn){this.handlers[name]=fn;},focus(){this.focused=true;}});return nodes.get(selector);};
        const dialog={html,closed:false,close(){this.closed=true;},querySelector(selector){return selector==='input[name="rejection-type"]:checked'?this.querySelectorAll('input[name="rejection-type"]').find(n=>n.checked):get(selector);},querySelectorAll(selector){
          if(selector==='input[name="rejection-type"]')return ['incomplete','inaccurate'].map(value=>{const n=get('radio-'+value);n.value=value;return n;});
          if(!/^\[data-[a-z-]+\]$/.test(selector))return [];
          const attr=selector.slice(1,-1);
          return [...html.matchAll(new RegExp('<[^>]*\\b'+attr+'="([^"]*)"[^>]*>','g'))].map(([tag,value])=>{const n=get('['+attr+'="'+value+'"]');n.dataset={};for(const [,key,val] of tag.matchAll(/data-([a-z-]+)="([^"]*)"/g))n.dataset[key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=val;return n;});
        }};
        dialogs.push(dialog);if(setup)setup(dialog);return dialog;
      };
      vm.runInContext('showDialog=captureDialog',context);return dialogs;
    },
    run:code=>vm.runInContext(code,context),
    async login(){
      q('#employee-code').value=mode==='dual-role'?'0000911111111':'1111111111111';
      await q('#employee-login').onsubmit({preventDefault(){}});
    },
    expire(){clock+=16*60000;},
    setTime(iso){clock=Date.parse(iso);},
    finish(){resolveDirectory?.();resolveSave?.();resolveHistory?.();}
  };
}

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const beginDisabled=f=>/<button[^>]*id="begin-person"[^>]*\sdisabled/.test(f.q('#app').innerHTML);
const f=fixture();
ok(f.calls.length===0);
await f.login();
ok(f.run('GlowLogin.profile().id')==='rec-self');
ok(f.run('storageKey')==='cubic-connect-prototype-v2:employee:rec-self');
f.run("go('rate')");
ok(f.run('directory.status')==='loading');
ok(f.q('#app').innerHTML.includes('กำลังโหลดรายชื่อพนักงาน'));
await tick();
ok(f.run('directory.status')==='ready');
ok(f.run('eligible.length')===2 && !f.run("eligible.includes('rec-self')"));
ok(f.calls.filter(call=>call.url.endsWith('/employees')).length===1);
const picker=f.run("targetPicker('Project Co')");
ok(picker.includes('โครงการใหม่') && !picker.includes('นนท์') && !picker.includes('พลอย'));
ok(!picker.includes('<option value="rec-hr"'));
const escapedPicker=f.run("targetPicker('HR & Admin')");
ok(escapedPicker.includes('HR &amp; Admin') && escapedPicker.includes('&lt;img'));
ok(!escapedPicker.includes('<img src=x'));
f.run("start('rec-hr')");
ok(f.run('form.target')==='rec-hr' && !f.q('#app').innerHTML.includes('<img src=x'));
ok(f.q('#app').innerHTML.includes('&lt;img'));
ok(!f.q('#app').innerHTML.includes('id="collaborated"'));
f.run("form.scores=[4,4,5];form.reasons=['','',''];form.collaborated=false");
await f.q('#review-form').handlers.click();
ok(f.run('stage')==='review');
ok(f.q('#app').innerHTML.includes('ผู้รับเห็นค่าเฉลี่ยเมื่อมีผู้ประเมินอย่างน้อย 3 คนในด้านนั้น'));
ok(f.q('#app').innerHTML.includes('ยืนยันส่งการประเมิน'));
f.run('showDialog=content=>{globalThis.savedDialog=content}');
await f.q('#submit-form').handlers.click();
ok(f.run("Scores.history().some(row=>row.target==='rec-hr')"));
ok(f.run('savedDialog').includes('บันทึกผลประเมินครบ 3 ด้านแล้ว'));
ok(f.run("GlowLogic.validate({target:'rec-project',scores:[4,4,5],reasons:['','','']},'open',[],eligible,ROUND).length")===0);
ok(f.run("GlowLogic.validate({target:'rec-project',scores:[3,4,5],reasons:['','','']},'open',[],eligible,ROUND).length")===1);
ok(f.run("GlowLogic.validate({target:'rec-project',scores:[3,4,5],reasons:['ตัวอย่างสถานการณ์','','']},'open',[],eligible,ROUND).length")===0);
f.run('save()');
ok([...f.storage.values()].every(value=>!value.includes('test-session-token')&&!value.includes('1111111111111')));
f.run('signOut()');
ok(f.run('directory.people.length')===0 && f.run('eligible.length')===0 && f.run('GlowLogin.profile()')===null);
await assert.rejects(f.context.GlowLogin.employees(),/session_expired/);checks++;

for(const mode of ['error','unauthorized','no-session','invalid','empty']){
  const g=fixture(mode);await g.login();g.run("go('rate')");await tick();
  if(mode==='empty'){
    ok(g.run('directory.status')==='ready' && g.q('#app').innerHTML.includes('ยังไม่มีรายชื่อผู้ร่วมงานที่พร้อมให้ประเมิน'));
  }else if(mode==='unauthorized'||mode==='no-session'){
    ok(g.run('GlowLogin.active()')===false && g.run('eligible.length')===0);
    ok(g.q('#app').innerHTML.includes('id="employee-login"'));
    ok(g.q('#app').innerHTML.includes(mode==='unauthorized'?'เซสชันหมดอายุแล้ว':'เชื่อมต่อบัญชี'));
  }else{
    ok(g.run('directory.status')==='error' && g.run('eligible.length')===0);
    ok(g.q('#app').innerHTML.includes('retry-directory'));
  }
  ok(!g.run('targetPicker()').includes('พลอย'));
}

const expired=fixture();await expired.login();expired.expire();
await assert.rejects(expired.context.GlowLogin.employees(),/session_expired/);checks++;
ok(expired.calls.length===2);

const pending=fixture('pending');await pending.login();pending.run("go('rate')");
await tick();pending.run('signOut()');pending.finish();await tick();
ok(pending.run('directory.status')==='idle' && pending.run('eligible.length')===0);
ok(!pending.q('#app').innerHTML.includes('โครงการใหม่'));


for(const mode of ['save-error','invalid-receipt']){
 const g=fixture(mode);await g.login();await tick();g.run("go('rate')");await tick();g.run("start('rec-hr');form.scores=[4,4,5];stage='review';showDialog=content=>{globalThis.savedDialog=content}");g.run('render()');
 const count=g.run('db.records.length');await g.q('#submit-form').handlers.click();
 ok(g.run('form')!==null && g.run('typeof savedDialog')==='undefined');
 ok(g.run('db.records.length')===count && g.run('Scores.history().length')===0);
 ok(g.q('#app').innerHTML.includes('ยังยืนยัน'));
}
const noApi=fixture('api-missing');await noApi.login();await tick();
ok(noApi.run('Scores.status()')==='error');ok(noApi.q('#app').innerHTML.includes('รอแสดงผลประเมิน'));
ok(!noApi.q('#app').innerHTML.includes('ยังโหลดคะแนนไม่ได้')&&!noApi.q('#app').innerHTML.includes('โหลดคะแนนล่าสุด'));
ok(!noApi.q('#app').innerHTML.includes('ยังไม่ได้รับการประเมิน'));
for(const mode of ['score-setup-required','score-private','api-missing']){
 const g=fixture(mode);await g.login();await tick();g.run("go('rate')");await tick();
 ok(g.run("directory.status==='ready'&&!Scores.ready()"));
 const picker=g.run("targetPicker('Project Co')");
 ok(picker.includes('โครงการใหม่')&&picker.includes('<option value="Project Co"'));
 ok(!/<select id="department"[^>]*\sdisabled/.test(picker)&&!/<select id="target-person"[^>]*\sdisabled/.test(picker));
 ok(!g.q('#app').innerHTML.includes("class='demo'>BASE"));
 g.q('#department').value='Project Co';await g.q('#department').handlers.change({target:g.q('#department')});g.q('#target-person').value='rec-project';
 await g.q('#target-person').handlers.change({target:g.q('#target-person')});
 ok(!beginDisabled(g));
 g.run('render()');
 ok(g.q('#app').innerHTML.includes('value="rec-project" selected'));
 await g.q('#begin-person').handlers.click();ok(g.run('form.target')==='rec-project');
 g.run("form.scores=[4,4,5];stage='review';render()");
 await g.q('#submit-form').handlers.click();
 ok(g.run('form.target')==='rec-project'&&g.q('#app').innerHTML.includes('ยังส่งไม่สำเร็จ กรุณาลองอีกครั้ง'));
 ok(!g.q('#app').innerHTML.includes('ตั้งค่าไม่ครบ')&&!g.q('#app').innerHTML.includes('ติดต่อผู้ดูแลระบบ'));
 ok(g.run("db.drafts['rec-project'].scores.join(',')")==='4,4,5');
 ok(!g.q('#app').innerHTML.includes('HR ต้องเตรียมคอลัมน์')&&!g.q('#app').innerHTML.includes('ลองโหลดคะแนนอีกครั้ง'));
 ok(!g.calls.some(call=>call.url.endsWith('/assessments')));
}
// A schema failure that arrives only after POST also stays out of employee copy and saves the draft.
const lateSetup=fixture('save-setup-required');await lateSetup.login();await tick();lateSetup.run("go('rate')");await tick();lateSetup.run("start('rec-project');form.scores=[5,5,5];stage='review';render()");
await lateSetup.q('#submit-form').handlers.click();
ok(lateSetup.q('#app').innerHTML.includes('ยังส่งไม่สำเร็จ กรุณาลองอีกครั้ง'));
ok(!lateSetup.q('#app').innerHTML.includes('ตั้งค่าไม่ครบ')&&!lateSetup.q('#app').innerHTML.includes('ติดต่อผู้ดูแลระบบ'));
ok(lateSetup.run("db.drafts['rec-project'].scores.join(',')")==='5,5,5');
ok(lateSetup.run('Scores.history().length')===0&&lateSetup.run('form.target')==='rec-project');

// HR sees the actual missing names; incompatible fields block preparation before mutation.
const hrSetup=fixture('hr-setup-required');await hrSetup.login();await tick();
ok(!hrSetup.q('#app').innerHTML.includes('เชื่อมต่อ Base'));
ok(hrSetup.q('#app').innerHTML.includes('คอลัมน์ที่ยังขาด (1)')&&hrSetup.q('#app').innerHTML.includes('CC_รหัสผู้รับ'));
ok(hrSetup.q('#app').innerHTML.includes('tblScores')&&hrSetup.q('#app').innerHTML.includes('id="setup-live-scores"'));
await hrSetup.q('#setup-live-scores').handlers.click({currentTarget:hrSetup.q('#setup-live-scores')});
ok(!hrSetup.q('#app').innerHTML.includes('id="setup-live-scores"')&&hrSetup.run('Scores.ready()'));
ok(hrSetup.calls.filter(call=>call.url.endsWith('/hr/setup')).length===1);
const wrongTypeUI=fixture('hr-wrong-type');await wrongTypeUI.login();await tick();wrongTypeUI.run("go('queue')");
ok(wrongTypeUI.q('#app').innerHTML.includes('กรุณาตรวจชนิดข้อมูล')&&wrongTypeUI.q('#app').innerHTML.includes('คะแนนดาว'));
ok(!wrongTypeUI.q('#app').innerHTML.includes('id="setup-live-scores"')&&!wrongTypeUI.run('Scores.ready()'));
const staleSetup=fixture('hr-setup-stale');await staleSetup.login();await tick();
await staleSetup.q('#setup-live-scores').handlers.click({currentTarget:staleSetup.q('#setup-live-scores')});
ok(!staleSetup.run('Scores.ready()')&&staleSetup.q('#toast').textContent.includes('ยังตรวจยืนยัน'));

const race=fixture('pending-save');await race.login();await tick();race.run("go('rate')");await tick();race.run("start('rec-hr');form.scores=[4,4,5];stage='review';showDialog=content=>{globalThis.savedDialog=content}");race.run('render()');
const waiting=race.q('#submit-form').handlers.click();await tick();await race.q('#submit-form').handlers.click();
ok(race.calls.filter(c=>c.url.endsWith('/assessments')).length===1);
race.run('signOut()');race.finish();await waiting;ok(race.run('Scores.status()')==='idle');ok(race.run('typeof savedDialog')==='undefined');

// A valid selection enables the form; mismatched, self, completed and closed targets stay blocked.
const selection=fixture();await selection.login();await tick();selection.run("go('rate')");await tick();
selection.q('#department').value='Project Co';await selection.q('#department').handlers.change({target:selection.q('#department')});selection.q('#target-person').value='rec-hr';
await selection.q('#target-person').handlers.change({target:selection.q('#target-person')});ok(beginDisabled(selection));
selection.q('#target-person').value='rec-project';await selection.q('#target-person').handlers.change({target:selection.q('#target-person')});ok(!beginDisabled(selection));
selection.run('render()');ok(selection.q('#app').innerHTML.includes('value="rec-project" selected'));
selection.run("start('rec-self')");ok(selection.run('form')===null);
selection.run("db.notWorked.push('rec-project');start('rec-project')");ok(selection.run('form')===null);
const closed=fixture('closed-round');await closed.login();await tick();closed.run("go('rate')");await tick();closed.run("start('rec-project')");ok(closed.run('form')===null);

// Catch completed assessments at selection, including history updated since login.
for(const mode of ['already-assessed','late-history']){
 const g=fixture(mode);await g.login();await tick();g.run("go('rate')");await tick();
 g.q('#department').value='Project Co';await g.q('#department').handlers.change({target:g.q('#department')});
 g.q('#context').value='โปรเจกต์ที่กรอกไว้';g.q('#context').handlers.input({target:g.q('#context')});
 g.q('#target-person').value='rec-project';await g.q('#target-person').handlers.change({target:g.q('#target-person')});
 ok(g.q('#app').innerHTML.includes('คุณส่งการประเมินคนนี้แล้วในรอบนี้')&&beginDisabled(g));
 const selectedPage=g.q('#app').innerHTML;
 ok(selectedPage.indexOf('<h2>เลือกผู้ร่วมงาน</h2>')<selectedPage.indexOf('id="target-status"')&&selectedPage.indexOf('id="target-status"')<selectedPage.indexOf('id="department"'));
 ok(!/<div id="target-status"[^>]*hidden/.test(selectedPage)&&selectedPage.includes('โครงการใหม่ · Project Co'));
 ok(g.q('#target-status').focused&&g.q('#target-status').scrolled);
 ok(g.q('#app').innerHTML.includes('โปรเจกต์ที่กรอกไว้')&&g.run('form')===null);
 ok(!/<option value="rec-project"[^>]*disabled/.test(g.q('#app').innerHTML));
 await g.q('#begin-person').handlers.click();ok(g.run('form')===null);
 ok(!g.calls.some(c=>c.url.endsWith('/assessments')));
 g.q('#department').value='HR & Admin';await g.q('#department').handlers.change({target:g.q('#department')});
 g.q('#target-person').value='rec-hr';await g.q('#target-person').handlers.change({target:g.q('#target-person')});
 ok(!beginDisabled(g)&&!g.q('#app').innerHTML.includes('คุณส่งการประเมินคนนี้แล้วในรอบนี้'));
 await g.q('#begin-person').handlers.click();ok(g.run('form.target')==='rec-hr'&&g.run('form.context')==='โปรเจกต์ที่กรอกไว้');
}
// Block starting during the fresh read, and discard a late selection check after navigating away.
const checking=fixture('pending-history');await checking.login();await tick();checking.run("go('rate')");await tick();
checking.q('#department').value='Project Co';await checking.q('#department').handlers.change({target:checking.q('#department')});
checking.q('#target-person').value='rec-project';const checkPending=checking.q('#target-person').handlers.change({target:checking.q('#target-person')});await tick();
ok(checking.run('pickerChecking')&&beginDisabled(checking)&&checking.q('#app').innerHTML.includes('กำลังตรวจสอบประวัติการประเมิน'));
await checking.q('#begin-person').handlers.click();ok(checking.run('form')===null);
checking.run("go('home')");checking.finish();await checkPending;
ok(checking.run("page==='home'&&!pickerChecking&&form===null&&pickerTarget===''")&&!checking.q('#app').innerHTML.includes('id="target-person"'));

// Expired sessions leave the authenticated screen and retain the current account's draft.
const draft=fixture();await draft.login();await tick();draft.run("go('rate')");await tick();draft.run("start('rec-project');form.scores=[4,4,5]");draft.q('#context').value='งานที่กำลังกรอก';draft.expire();
await assert.rejects(draft.context.GlowLogin.request('/me/state'),error=>error.code==='session_expired');checks++;
ok(!draft.run('GlowLogin.active()')&&draft.q('#app').innerHTML.includes('เซสชันหมดอายุแล้ว'));
ok(!draft.q('#app').innerHTML.includes('HR ADMIN PORTAL')&&!draft.q('#app').innerHTML.includes('ประวัติการประเมิน'));
const savedDraft=JSON.parse(draft.storage.get('cubic-connect-prototype-v2:employee:rec-self')).drafts['rec-project'];
ok(savedDraft.context==='งานที่กำลังกรอก'&&savedDraft.scores.join(',')==='4,4,5');
await draft.login();await tick();draft.run("go('rate')");await tick();draft.run("start('rec-project')");ok(draft.run('form.context')==='งานที่กำลังกรอก');
const denied=fixture('score-unauthorized');await denied.login();await tick();ok(!denied.run('GlowLogin.active()')&&denied.q('#app').innerHTML.includes('เซสชันหมดอายุแล้ว'));

// Rendered greetings follow Bangkok time even when the host clock uses UTC.
for(const [iso,text] of [
 ['2026-11-04T17:00:00Z','ยังไม่นอนอีกเหรอ'],['2026-11-04T22:00:00Z','อรุณสวัสดิ์'],
 ['2026-11-05T04:00:00Z','สวัสดีตอนเที่ยง'],['2026-11-05T07:00:00Z','สวัสดีตอนบ่าย'],
 ['2026-11-05T10:00:00Z','สวัสดีตอนเย็น'],['2026-11-05T11:00:00Z','ได้เวลาเลิกงานแล้ว กลับบ้านกัน'],
 ['2026-11-05T13:00:00Z','วันนี้เหนื่อยไหม'],['2026-11-05T16:00:00Z','ยังไม่นอนอีกเหรอ']
]){const g=fixture();g.setTime(iso);await g.login();await tick();ok(g.q('#app').innerHTML.includes(text+' ผู้ทดสอบ'));}
const greetingRefresh=fixture();greetingRefresh.setTime('2026-11-05T10:59:00Z');await greetingRefresh.login();await tick();
greetingRefresh.setTime('2026-11-05T11:01:00Z');greetingRefresh.run("document.visibilityState='visible';refreshScoresWhenVisible()");await tick();ok(greetingRefresh.q('#app').innerHTML.includes('ได้เวลาเลิกงานแล้ว กลับบ้านกัน ผู้ทดสอบ'));
const escapedGreeting=fixture('nickname-escape');await escapedGreeting.login();await tick();ok(escapedGreeting.q('#app').innerHTML.includes('&lt;img')&&!escapedGreeting.q('#app').innerHTML.includes('<img src=x'));
const instant=fixture('instant-feedback');await instant.login();await tick();
ok(!instant.q('#app').innerHTML.includes('ฟีดแบ็กที่ได้รับ'));
ok(instant.run('Scores.data().summary.overall')===null);
ok(!instant.calls.some(c=>c.url.includes('/hr/')));
instant.run("document.visibilityState='visible';refreshScoresWhenVisible()");
ok(instant.run("Scores.status()==='ready'")&&!instant.q('#app').innerHTML.includes('ฟีดแบ็กที่ได้รับ'));
await tick();
ok(instant.calls.filter(c=>c.url.endsWith('/me/state')).length===2);
const twoFeedback=fixture('two-feedback');await twoFeedback.login();await tick();
ok(!twoFeedback.q('#app').innerHTML.includes('ฟีดแบ็กที่ได้รับ'));
const threeFeedback=fixture('three-feedback');await threeFeedback.login();await tick();
const section=threeFeedback.q('#app').innerHTML.match(/<section class="card received-feedback">.*?<\/section>/)?.[0];
ok(section?.includes('ฟีดแบ็กที่ได้รับ')&&section.includes('★</span> 4 / 5')&&section.includes('★</span> 5 / 5'));
ok(section.includes('ความถูกต้อง')&&section.includes('การสื่อสาร')&&!section.includes('ความเร็ว'));

const receiptHistory=fixture('history-read-fails');await receiptHistory.login();await tick();
receiptHistory.run("go('rate')");await tick();
receiptHistory.run("start('rec-project');form.scores=[4,5,4];stage='review';showDialog=content=>{globalThis.savedDialog=content};render()");
await receiptHistory.q('#submit-form').handlers.click();
ok(receiptHistory.run("Scores.status()==='error'&&Scores.history().length===1&&Scores.history()[0].target==='rec-project'"));
ok(receiptHistory.run('savedDialog').includes('ดูประวัติการประเมิน'));
receiptHistory.run("go('results')");
ok(receiptHistory.q('#app').innerHTML.includes('ผู้ทดสอบรับ')&&receiptHistory.q('#app').innerHTML.includes('ส่งแล้ว')&&receiptHistory.q('#app').innerHTML.includes('history-details" open'));
ok(!receiptHistory.q('#app').innerHTML.includes('simulated read failure'));
ok(receiptHistory.run("Scores.history()[0].answers.map(a=>a.score).join(',')")==='4,5,4');
receiptHistory.run('signOut()');
ok(receiptHistory.run('Scores.history().length')===0);
// Month buttons filter actual sent records and keep all three submitted dimensions visible.
const sentDetails=fixture('sent-details');await sentDetails.login();await tick();sentDetails.run("go('results')");
let historyHtml=sentDetails.q('#app').innerHTML;
ok(historyHtml.includes('data-history-round="all" aria-pressed="true"')&&!historyHtml.includes('<select id="history-round"'));
ok((historyHtml.match(/class="sent-history-entry"/g)||[]).length===2&&(historyHtml.match(/class="sent-history-dimension"/g)||[]).length===6);
ok(historyHtml.includes('3 / 5')&&historyHtml.includes('4 / 5')&&historyHtml.includes('5 / 5'));
ok(!historyHtml.includes('assets/avatars/')&&!historyHtml.includes('class="avatar"'));
ok(historyHtml.includes('aria-label="พ.ศ. 2569"')&&historyHtml.includes('aria-label="พ.ศ. 2568"'));
ok(/data-history-round="all"[^>]+><svg/.test(historyHtml)&&!historyHtml.includes('ทุกเดือน'));
ok(historyHtml.includes('งานประสานสมมติ')&&historyHtml.includes('&lt;img src=x')&&!historyHtml.includes('<img src=x'));
await sentDetails.q('[data-history-round="2025-10"]').onclick();historyHtml=sentDetails.q('#app').innerHTML;
ok(historyHtml.includes('data-history-round="2025-10" aria-pressed="true"')&&!historyHtml.includes('ผู้ร่วมงานสมมติ HR')&&historyHtml.includes('ผู้ร่วมงานสมมติ Project'));
ok((historyHtml.match(/class="sent-history-dimension"/g)||[]).length===3);
await sentDetails.q('[data-history-round="all"]').onclick();ok(sentDetails.q('#app').innerHTML.includes('ผู้ร่วมงานสมมติ HR'));
const oldHistory=fixture('already-assessed');await oldHistory.login();await tick();oldHistory.run("go('results')");
ok(oldHistory.q('#app').innerHTML.includes('ส่งแล้ว')&&!oldHistory.q('#app').innerHTML.includes('sent-score'));
ok(oldHistory.q('#app').innerHTML.includes('aria-hidden="true">พ.ศ. 2569</span>'));
sentDetails.run("showDialog=html=>{globalThis.logoutHtml=html};$('#logout').onclick()");
ok(/id="cancel-logout"[^>]*><svg/.test(sentDetails.run('logoutHtml'))&&/id="confirm-logout"[^>]*><svg/.test(sentDetails.run('logoutHtml')));
ok(!sentDetails.run('directoryNotice()').includes('รายชื่อจากทะเบียนพนักงาน'));

const hrDashboard=fixture('hr-dashboard');await hrDashboard.login();await tick();hrDashboard.run("go('hr')");await tick();
const dashboardHtml=hrDashboard.q('#app').innerHTML;
ok(dashboardHtml.includes('แดชบอร์ด HR')&&!dashboardHtml.includes('เชื่อมต่อ Base'));
ok(dashboardHtml.includes('ผู้ส่งการประเมิน</h2><p><strong>1</strong>')&&dashboardHtml.includes('ผู้ถูกประเมิน</h2><p><strong>2</strong>'));
ok(dashboardHtml.includes('Heatmap')&&dashboardHtml.includes('4.00</td>')&&dashboardHtml.includes('อันดับบุคคล')&&dashboardHtml.includes('อันดับแผนก'));
ok(dashboardHtml.includes('&lt;img src=x&gt;')&&!dashboardHtml.includes('<img src=x>'));
ok(dashboardHtml.includes('data-dashboard-round="2026-10" aria-pressed="true"')&&dashboardHtml.includes('พ.ศ. 2568'));
await hrDashboard.q('[data-dashboard-round="2025-10"]').onclick();await tick();
ok(hrDashboard.q('#app').innerHTML.includes('data-dashboard-round="2025-10" aria-pressed="true"'));
hrDashboard.run("showDialog=html=>{globalThis.notificationHtml=html};$('#notifications').handlers.click()");await tick();
ok(hrDashboard.run("page==='hr'&&notificationHtml.includes('ยังไม่มีรายการอัปเดต')"));
const hrPending=fixture('hr-pending');await hrPending.login();await tick();
hrPending.run("showDialog=html=>{globalThis.notificationHtml=html};$('#notifications').handlers.click()");await tick();
ok(hrPending.run("page==='queue'"));
const queueHtml=hrPending.q('#app').innerHTML;
ok(!queueHtml.includes('<span>หน้าหลัก</span>'));
ok((queueHtml.match(/class="card hr-review-card"/g)||[]).length===2);
ok(queueHtml.includes('ผู้รับอีกคน')&&queueHtml.includes('วันที่ประเมินล่าสุด'));
ok((queueHtml.match(/ผู้รับตัวอย่าง/g)||[]).length===1&&queueHtml.includes('วันที่ประเมิน'));
ok(queueHtml.indexOf('ความถูกต้อง')<queueHtml.indexOf('การสื่อสาร')&&queueHtml.indexOf('การสื่อสาร')<queueHtml.indexOf('ความเร็ว'));
ok((queueHtml.match(/data-decision="approved"/g)||[]).length===5);
ok(hrDashboard.calls.some(c=>c.url.endsWith('/hr/heatmap?round=2025-10')));
ok(hrDashboard.q('#app').innerHTML.includes('ผู้ส่งการประเมิน</h2><p><strong>0</strong>')&&!hrDashboard.q('#app').innerHTML.includes('ชื่อทดสอบ'));
const legacyDashboard=fixture('hr-legacy');await legacyDashboard.login();await tick();legacyDashboard.run("go('hr')");await tick();
ok(legacyDashboard.q('#app').innerHTML.includes('Worker รุ่น hr-review-returns')&&!legacyDashboard.calls.some(c=>c.url.includes('/hr/heatmap')));

const rolePicker=fixture('dual-role');
await rolePicker.login();
ok(!rolePicker.run('GlowLogin.active()')&&rolePicker.q('#app').innerHTML.includes('เลือกรูปแบบการเข้าสู่ระบบ'));
ok(!rolePicker.q('#app').innerHTML.includes('0000911111111'));
ok(rolePicker.q('#app').innerHTML.includes('id="login-heading" class="sr-only"')&&rolePicker.q('#app').innerHTML.indexOf('id="role-back"')<rolePicker.q('#app').innerHTML.indexOf('class="role-picker-brand"'));
rolePicker.q('#role-employee').onclick();
await tick();
ok(rolePicker.run('GlowLogin.profile().role')==='employee'&&rolePicker.calls.some(call=>call.url.endsWith('/me/state')));
rolePicker.run('signOut()');
await rolePicker.login();
rolePicker.q('#role-admin').onclick();
await tick();
ok(rolePicker.run('GlowLogin.profile().role')==='admin'&&rolePicker.calls.some(call=>call.url.endsWith('/hr/state')));
ok(![...rolePicker.storage.values()].some(v=>v.includes('0000911111111')));

const syncedDrafts=new Map();
const firstDevice=fixture('draft-sync',syncedDrafts),otherDevice=fixture('draft-sync',syncedDrafts);
for(const device of [firstDevice,otherDevice]){
 await device.login();await tick();device.run("go('rate')");await tick();
 await device.run("start('rec-project')");
}
firstDevice.q('#context').value='โปรเจกต์ข้ามอุปกรณ์';
firstDevice.run('form.scores=[4,"",3]');
await firstDevice.run('saveDraft()');
ok(firstDevice.q('#toast').textContent.includes('บันทึกร่างไว้ในบัญชีแล้ว'));
otherDevice.run("go('rate')");
await otherDevice.run("start('rec-project')");
ok(otherDevice.run('form.context')==='โปรเจกต์ข้ามอุปกรณ์'&&otherDevice.run('form.scores.join(",")')==='4,,3');
ok(firstDevice.calls.filter(call=>call.url.includes('/me/drafts/')).length===2);

const conditional=fixture();await conditional.login();await tick();conditional.run("go('rate')");await tick();conditional.run("start('rec-hr');form.scores=[4,5,4];render()");
ok(!conditional.q('#app').innerHTML.includes('id="reason-'));
conditional.run("form.scores=[3,2,1];render()");
ok((conditional.q('#app').innerHTML.match(/กรณีให้ 1–3 ดาว กรุณาระบุสาเหตุ/g)||[]).length===3);
ok(!conditional.q('#app').innerHTML.includes('id="timeline-')&&!conditional.q('#app').innerHTML.includes('ไม่บังคับสำหรับ 4'));
conditional.run("form.reasons=['ช้า','ข้อมูลขาด','สื่อสารไม่ชัด'];form.timelines=['','',''];collect=()=>{};");
ok(conditional.run('validateForm().length')===0);
hrPending.run("window.CubicScores.data().review_departments=['BA','HR','Finance'];window.CubicScores.data().review_assessments[2].department='HR';render()");
ok(hrPending.q('#app').innerHTML.includes('Finance · รออนุมัติ 0 คน'));
hrPending.q('#hr-review-department').value='BA';hrPending.q('#hr-review-department').onchange();
ok(hrPending.q('#app').innerHTML.includes('ผู้รับตัวอย่าง')&&!hrPending.q('#app').innerHTML.includes('ผู้รับอีกคน'));
hrPending.q('#hr-review-department').value='HR';hrPending.q('#hr-review-department').onchange();
ok(hrPending.q('#app').innerHTML.includes('ผู้รับอีกคน')&&!hrPending.q('#app').innerHTML.includes('ผู้รับตัวอย่าง'));
hrPending.q('#hr-review-department').value='Finance';hrPending.q('#hr-review-department').onchange();
ok(hrPending.q('#app').innerHTML.includes('ไม่มีรายการในสถานะนี้'));

// Follow-up requests must have distinct actions and working detail navigation.
const followup=fixture('hr-pending'),hrDialogs=followup.captureDialogs();await followup.login();await tick();
followup.q('[data-live-review="rec-review"]').onclick();
let dialog=hrDialogs.at(-1),types=dialog.querySelectorAll('input[name="rejection-type"]');
types[0].checked=true;types[0].onchange();
ok(dialog.querySelector('#save-live-review').textContent==='ยืนยันส่งข้อมูลกลับไปหาผู้ประเมิน');
ok(dialog.querySelector('#modal-title').textContent.startsWith('ส่งกลับให้เพิ่มข้อมูล'));
await dialog.querySelector('#save-live-review').onclick();
ok(dialog.querySelector('#live-review-error').textContent.includes('ข้อมูลที่ต้องการ'));
dialog.querySelector('#live-review-note').value='ขอวันกำหนดส่งและวันที่ส่งจริง';
await dialog.querySelector('#save-live-review').onclick();
ok(JSON.parse(followup.calls.find(c=>c.url.includes('/hr/reviews/')).options.body).rejection_type==='incomplete');
followup.q('[data-review-tab="returned"]').onclick();
ok(followup.q('#app').innerHTML.includes('กำลังรอข้อมูลเพิ่มเติม')&&followup.q('#app').innerHTML.includes('ขอวันกำหนดส่งและวันที่ส่งจริง'));
ok((followup.q('#app').innerHTML.match(/class="hr-review-entry"/g)||[]).length===1);
followup.q('#notifications').handlers.click();await tick();dialog=hrDialogs.at(-1);
ok(dialog.html.includes('data-open-review-tab="returned"')&&dialog.html.includes('notice-bell'));
dialog.querySelectorAll('[data-open-review-tab]').find(b=>b.dataset.openReviewTab==='returned').onclick();
ok(dialog.closed&&followup.q('#app').innerHTML.includes('id="review-tab-returned" data-review-tab="returned" aria-selected="true"'));
followup.run("window.CubicScores.data().review_assessments[0].answers[0].status='รอ HR ตรวจสอบ';window.CubicScores.data().review_assessments[0].answers[0].resubmitted=true;window.CubicScores.data().review_assessments[0].answers[0].previous_request='ขอวันกำหนดส่ง';render()");
followup.q('[data-review-tab="resubmitted"]').onclick();
ok(followup.q('#app').innerHTML.includes('ผู้ประเมินส่งข้อมูลเพิ่มแล้ว')&&followup.q('#app').innerHTML.includes('ข้อมูลที่ HR ขอเพิ่ม: ขอวันกำหนดส่ง'));
const inaccurate=fixture('hr-pending'),rejectedDialogs=inaccurate.captureDialogs();await inaccurate.login();await tick();inaccurate.q('[data-live-review="rec-review"]').onclick();
dialog=rejectedDialogs.at(-1);types=dialog.querySelectorAll('input[name="rejection-type"]');types[1].checked=true;types[1].onchange();
ok(dialog.querySelector('#save-live-review').textContent==='ยืนยันไม่อนุมัติ');
ok(dialog.querySelector('#review-return-help').textContent.includes('เก็บเหตุผลนี้ไว้ให้ HR'));
dialog.querySelector('#live-review-note').value='ตรวจแล้วเป็นระบบภายนอกขัดข้อง';await dialog.querySelector('#save-live-review').onclick();
ok(JSON.parse(inaccurate.calls.find(c=>c.url.includes('/hr/reviews/')).options.body).rejection_type==='inaccurate');
inaccurate.q('[data-review-tab="reviewed"]').onclick();ok(inaccurate.q('#app').innerHTML.includes('ตรวจแล้วเป็นระบบภายนอกขัดข้อง'));
const employeeReturn=fixture('returned-request'),employeeDialogs=employeeReturn.captureDialogs();await employeeReturn.login();await tick();
ok(employeeDialogs.length===1&&employeeDialogs[0].html.includes('HR ขอข้อมูลเพิ่มเติม'));
ok(!employeeReturn.q('#app').innerHTML.includes('returned-notice')&&!employeeReturn.q('#app').innerHTML.includes('data-open-return-details'));
ok(employeeDialogs[0].html.includes('return-popup-details')&&employeeDialogs[0].html.includes('ดูรายละเอียดเพิ่มเติม'));
await employeeReturn.run('window.CubicScores.load({quiet:true})');ok(employeeDialogs.length===1);
employeeDialogs[0].querySelector('#return-popup-details').onclick();dialog=employeeDialogs.at(-1);
ok(dialog.html.includes('เพื่อนร่วมงานทดสอบ')&&dialog.html.includes('3 ดาว'));
ok(dialog.html.includes('&lt;script&gt;')&&!dialog.html.includes('<script>'));
dialog.querySelector('#return-details-close').onclick();
employeeReturn.q('#notifications').handlers.click();await tick();dialog=employeeDialogs.at(-1);dialog.querySelector('[data-open-return-details]').onclick();ok(employeeDialogs.length===4);
dialog=employeeDialogs.at(-1);dialog.querySelectorAll('[data-return-detail-id]')[0].onclick();dialog=employeeDialogs.at(-1);
ok(dialog.html.includes('เหตุผลและรายละเอียดเหตุการณ์')&&!dialog.html.includes('return-timeline-'));
ok(dialog.html.includes('ตัวอย่าง:')&&dialog.html.includes('งานสรุปยอดสาขา')&&dialog.html.includes('ไม่จำเป็นต้องระบุวันที่'));
ok(dialog.html.includes('aria-describedby="return-reason-help-0"'));
dialog.querySelector('#return-score-0').value='3';dialog.querySelector('#return-reason-0').value='งาน A กำหนดส่ง 1 ต.ค. ส่งจริง 2 ต.ค. ทำให้ตรวจงานช้า 1 วัน';
await dialog.querySelector('#return-send').onclick();
ok(employeeReturn.calls.some(c=>c.url.includes('/me/returns/'))&&employeeReturn.run('window.CubicScores.returnedCount()')===0);
ok(JSON.parse(employeeReturn.calls.find(c=>c.url.includes('/me/returns/')).options.body).timelines[0]==='ไม่ได้ระบุวันที่แยก (รายละเอียดอยู่ในเหตุผล)');
const legacySubmit=fixture();await legacySubmit.login();await tick();legacySubmit.run("go('rate')");await tick();legacySubmit.run("start('rec-hr');form.scores=[3,4,5];form.reasons=['งานส่งหลังประชุม 1 ครั้ง ทำให้เตรียมข้อมูลไม่ทัน','',''];stage='review';showDialog=()=>{};render()");await legacySubmit.q('#submit-form').handlers.click();
ok(JSON.parse(legacySubmit.calls.find(c=>c.url.endsWith('/assessments')).options.body).timelines[0]==='ไม่ได้ระบุวันที่แยก (รายละเอียดอยู่ในเหตุผล)');
const modernSubmit=fixture();await modernSubmit.login();await tick();modernSubmit.run("window.CubicScores.data().combined_reason=true;go('rate')");await tick();modernSubmit.run("start('rec-hr');form.scores=[3,4,5];form.reasons=['ส่งงานช้า 1 ครั้ง','',''];stage='review';showDialog=()=>{};render()");await modernSubmit.q('#submit-form').handlers.click();
ok(JSON.parse(modernSubmit.calls.find(c=>c.url.endsWith('/assessments')).options.body).timelines[0]==='');
console.log(`Directory and scores UI: ${checks} checks passed with synthetic responses; no live employee data used.`);

