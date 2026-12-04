const L=GlowLogic,$=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={home:'<path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/>',rate:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h3"/>',results:'<path d="M5 20V9m7 11V4m7 16v-7"/>',praise:'<path d="M21 11a8 8 0 0 1-8 8H8l-5 3V11a9 9 0 0 1 18 0Z"/><path d="M8 11h8"/>',hr:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 9v12"/>',actions:'<path d="m4 12 5 5L20 6"/>',admin:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>'};
icons.calendar='<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m3 0h1M7 17h2m3 0h2"/>';
icons.undo='<path d="m9 14-5-5 5-5M4 9h9a6 6 0 0 1 0 12h-2"/>';
icons.logout='<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>';
const ico=id=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[id]||icons.home}</svg>`;
const mobileArt={
home:'<path d="M6 14h20v13a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3Z" fill="#f7bbb1"/><path d="M2.8 15.2a2 2 0 0 1 .4-2.8l10.4-9a3.6 3.6 0 0 1 4.8 0l10.4 9a2 2 0 0 1-1.3 3.5h-23a2 2 0 0 1-1.7-.7Z" fill="#ed795f"/><path d="M12 30v-8a4 4 0 0 1 8 0v8Z" fill="#bd4f65"/>',
rate:'<rect x="5" y="5" width="22" height="26" rx="5" fill="#87c5b3"/><rect x="11" y="2" width="10" height="7" rx="3" fill="#397e7b"/><rect x="10" y="14" width="9" height="3" rx="1.5" fill="#dcf2e6"/><rect x="10" y="20" width="12" height="3" rx="1.5" fill="#dcf2e6"/><path d="m25 9 1.6 3.3 3.7.5-2.7 2.6.6 3.7-3.2-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5Z" fill="#f3cb65"/>',
results:'<rect x="3" y="18" width="7" height="12" rx="3" fill="#eea2bf"/><rect x="12.5" y="11" width="7" height="19" rx="3" fill="#b799e0"/><rect x="22" y="3" width="7" height="27" rx="3" fill="#7961b6"/>',
hr:'<rect x="3" y="3" width="26" height="26" rx="6" fill="#e6dcf4"/><rect x="7" y="7" width="8" height="8" rx="2" fill="#a58ccc"/><rect x="17" y="7" width="8" height="8" rx="2" fill="#7255ab"/><rect x="7" y="17" width="8" height="8" rx="2" fill="#edb1bd"/><rect x="17" y="17" width="8" height="8" rx="2" fill="#c3afdf"/>',
praise:'<path d="M3 8a6 6 0 0 1 6-6h16a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H13l-7 5v-6a5 5 0 0 1-3-5Z" fill="#f2acc8"/><path d="M16.5 11c-5.8-6.5-12.3 2.8 0 10 12.3-7.2 5.8-16.5 0-10Z" fill="#c64985"/>'};
const mobileIco=id=>mobileArt[id]?`<svg class="nav-art" viewBox="0 0 32 32" aria-hidden="true">${mobileArt[id]}</svg>`:ico(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const mascot=(n,cls='mascot-reaction')=>`<span class="mascot-aura ${cls} ${n===5?'rocket-cutout':n===3?'neutral-cutout':''}"><img src="${n===5?'assets/rating-5-cutout.png':n===3?'assets/rating-3-cutout.png':`assets/rating-${n}.${reduced?'png':'gif'}`}" alt="${['','1 ดาว: ไม่ประทับใจอย่างมาก','2 ดาว: ควรปรับปรุง','3 ดาว: เป็นไปตามคาดหวัง','4 ดาว: ดีอย่างสม่ำเสมอ','5 ดาว: ยอดเยี่ยมและเหนือความคาดหวัง'][n]}"></span>`;
const ROUND='2026-10',KEY='cubic-connect-prototype-v2',eligible=[],Scores=window.CubicScores;
let storageKey=KEY,directoryGeneration=0,directory={status:'idle',people:[],departments:[],error:''};
const people=[{id:'me',name:'กี้',dept:'BA',initial:'ก'},{id:'non',name:'นนท์',dept:'OPL',initial:'น'},{id:'win',name:'วิน',dept:'OPL',initial:'ว'},{id:'mind',name:'มายด์',dept:'MKT',initial:'ม'},{id:'beam',name:'บีม',dept:'MKT',initial:'บ'},{id:'ploy',name:'พลอย',dept:'HR',initial:'พ'}];
const departmentNames=['Project Co','HR','MKT','ACC','PA','OPL','CS','BD','Sale','Warehouse','BA'];
// Demo people remain confined to seeded reports; the assessment picker uses the live directory.
const person=id=>directory.people.find(p=>p.id===id)||historyPerson(id)||people.find(p=>p.id===id)||{id,name:'ผู้ร่วมงาน',dept:'',initial:'พ'},fmt=v=>v===null?'—':Number(v).toFixed(1),roundName=r=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(r)?new Date(r+'-01T12:00:00Z').toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok',month:'short',year:'numeric'}):r;
function historyPerson(id){const row=Scores.history().find(h=>h.target===id);return row?{id,name:row.name,dept:row.department,initial:Array.from(row.name||'พ')[0]}:null}
function seed(){
 let seq=0;const records=[];
 function add(round,target,values){values.forEach((scores,j)=>records.push({id:'EV-'+String(++seq).padStart(3,'0'),round,target,rater:'anon-'+j,status:'submitted',scores,reasons:scores.map((s,i)=>s<=3?['ส่งมอบงานช้ากว่าเวลาที่ตกลง โดยไม่ได้แจ้งล่วงหน้า','ข้อมูลส่งต่อบางรายการไม่ครบ จึงต้องตรวจแก้อีกครั้ง','ระหว่างประสานงานมีถ้อยคำห้วน ทำให้ทีมไม่แน่ใจว่าจะดำเนินการต่ออย่างไร'][i]:''),context:'',decisions:scores.map(s=>s>=4?'auto':round===ROUND?'pending':'approved'),created:'2026-10-25T09:00:00+07:00'}))}
 add(ROUND,'non',[[3,4,2],[4,3,4],[4,4,4]]);
 add(ROUND,'win',[[4,5,4],[5,4,5],[4,4,5],[4,5,4]]);
 add(ROUND,'mind',[[5,5,4],[4,5,5],[5,4,5],[5,5,4]]);
 add(ROUND,'beam',[[4,4,4],[4,3,4],[5,4,4]]);
 add(ROUND,'ploy',[[2,3,4],[4,4,4]]);
 for(const m of ['2026-07','2026-08','2026-09'])for(const p of people){
  const defaults=[[4,4,4],[4,5,4],[5,4,5],[4,4,4]];
  const nonScores={'2026-07':[[2,4,3],[3,3,4],[4,4,3],[4,3,4]],'2026-08':[[3,4,4],[4,4,4],[4,4,4],[3,4,4]],'2026-09':[[3,3,3],[4,3,4],[3,4,4],[4,4,3]]};
  const values=p.id==='non'?nonScores[m]:p.id==='mind'?[[5,5,4],[4,5,5],[5,4,5],[5,5,5]]:p.id==='beam'&&m==='2026-08'?[[3,4,4],[4,3,4],[4,4,4],[4,4,4]]:defaults;
  add(m,p.id,values);
 }
 return {schema:2,round:'open',records,drafts:{},history:[],notWorked:[],decisionsAudit:[],reviewDays:3,closedAt:null,discarded:0,actions:[{id:'a1',title:'ทบทวนขั้นตอนส่งข้อมูลสต็อก',owner:'ทีม OPL',due:'2026-11-05',status:'กำลังดำเนินการ',outcome:''}]};
}
function readDatabase(key){
try{
 const saved=JSON.parse(localStorage.getItem(key));
 if(saved?.schema===2){
  const seededMeIds=new Set(['EV-001','EV-002','EV-003','EV-004']);
  saved.records=(saved.records||[]).filter(r=>!(r.target==='me'&&seededMeIds.has(r.id)&&r.created==='2026-10-25T09:00:00+07:00'&&String(r.rater||'').startsWith('anon-')));
  return saved;
 }else return seed();
}catch{return seed()}
}
let db=readDatabase(storageKey);
let page='home',role='employee',form=null,stage='edit',errors=[],tab='history',historyRound='all',analyticsRound='2026-09',drill=null,queueFilter='pending',formDept='',pickerTarget='',pickerContext='',pickerChecking=false,pickerCheckGeneration=0,storageOK=true,modalReturn=null,rocketShown=false;
let draftSave=null;
function save(){try{localStorage.setItem(storageKey,JSON.stringify(db));return true}catch{storageOK=false;toast('บันทึกร่างในเครื่องไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บ');return false}}
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('toast-visible');setTimeout(()=>$('#toast').classList.remove('toast-visible'),3200)}
const statusLabel=()=>({open:'เปิดรับการประเมิน',review:'HR กำลังตรวจสอบ',released:'เผยแพร่ผลแล้ว'}[db.round]);
const notificationKey=()=>`cubic-score-seen:${GlowLogin.profile?.()?.id||'employee'}`;
const receivedInLast30Days=()=>Scores.status()==='ready'?(Scores.data()?.notifications||[]):[];
const unseenRatings=()=>{let seen=0;try{seen=Number(localStorage.getItem(notificationKey())||0)}catch{}return receivedInLast30Days().filter(r=>new Date(r.created).getTime()>seen)};
const unseenRatingCount=()=>unseenRatings().reduce((sum,r)=>sum+r.count,0);
const currentRows=()=>db.records.filter(r=>r.round===ROUND),getResult=(id,round=ROUND)=>L.aggregate(db.records.filter(r=>r.target===id&&r.round===round)),submitted=id=>Scores.history().some(h=>h.target===id&&h.round===Scores.round()),remaining=()=>eligible.filter(id=>!submitted(id)&&!db.notWorked.includes(id));
function navigation(mobile=false){const items=role==='employee'?[['home','หน้าหลัก'],['rate','ประเมิน'],['results','ประวัติการประเมิน']]:[['queue','อนุมัติคะแนน'],['hr','แดชบอร์ด HR']];return `<nav class="${mobile?'mobile-nav':'nav'}" aria-label="เมนูหลัก">${items.map(([id,title])=>`<button data-nav="${id}" class="${page===id?'active':''}" ${page===id?'aria-current="page"':''}>${mobileIco(id==='queue'?'rate':id)}<span>${title}</span></button>`).join('')}</nav>`}
function head(title,sub,extra='',showRound=true){const roundLabel=showRound?`<div class="eyebrow">${role==='hr'?'HR ADMIN PORTAL · ':'รอบประเมิน '}${roundName(Scores.round())}</div>`:'';return `<div class="page-head"><div>${roundLabel}<h1>${title}</h1>${sub?`<p class="muted">${sub}</p>`: ''}</div>${extra}</div>`}
function go(p){invalidatePickerCheck();rocketShown=false;if(form&&page==='rate'){collect();db.drafts[form.target]=structuredClone(form);save()}page=p;errors=[];form=null;pickerTarget='';pickerContext='';drill=null;render();window.scrollTo(0,0)}
function resetDirectory(){invalidatePickerCheck();directoryGeneration++;eligible.splice(0);directory={status:'idle',people:[],departments:[],error:''};formDept='';pickerTarget=''}
function afterLogin(loginRole){
 resetDirectory();const id=GlowLogin.profile?.()?.id;
 storageKey=id?KEY+':employee:'+encodeURIComponent(id):KEY+':legacy-session:'+Date.now();
 db=id?readDatabase(storageKey):seed();storageOK=true;role=loginRole==='admin'?'hr':'employee';page=role==='hr'?'queue':'home';form=null;draftSave=null;historyRound='all';render();void Scores.start();
}
function signOut(reason=''){
 if(form){collect();db.drafts[form.target]=structuredClone(form);save()}
 $('#app-modal')?.remove();
 GlowLogin.logout(reason);Scores.reset();resetDirectory();db=seed();storageKey=KEY;role='employee';form=null;draftSave=null;page='home';pickerContext='';errors=[];drill=null;render();
}
async function loadDirectory(){
 if(!GlowLogin.active()||directory.status==='loading')return;
 const requestId=++directoryGeneration;directory={status:'loading',people:[],departments:[],error:''};eligible.splice(0);
 if(page==='rate'||page==='results')render();
 try{
  const data=await GlowLogin.employees();
  if(requestId!==directoryGeneration||!GlowLogin.active())return;
  const currentId=GlowLogin.profile?.()?.id,unique=new Map();
  for(const row of data.employees){
   if(!row||typeof row.id!=='string'||typeof row.nickname!=='string'||typeof row.department!=='string')throw Error('invalid_directory');
   const id=row.id.trim(),name=row.nickname.trim(),dept=row.department.trim();
   if(!id||!name||!dept||id===currentId)continue;
   if(unique.has(id))throw Error('invalid_directory');
   unique.set(id,{id,name,dept,initial:Array.from(name)[0]||'พ'});
  }
  const live=[...unique.values()];
  directory={status:'ready',people:live,departments:[...new Set(live.map(p=>p.dept))].sort((a,b)=>a.localeCompare(b,'th')),error:''};
  eligible.push(...live.map(p=>p.id));if(!directory.departments.includes(formDept))formDept='';
 }catch(error){
  if(requestId!==directoryGeneration||!GlowLogin.active())return;
  directory={status:'error',people:[],departments:[],error:error.message||'directory_unavailable'};
 }
 if(page==='rate'||page==='results')render();
}
function directoryNotice(){
 if(directory.status==='ready')return eligible.length?'':'<p class="muted">ยังไม่มีรายชื่อผู้ร่วมงานที่พร้อมให้ประเมิน กรุณาติดต่อ HR เพื่อตรวจทะเบียนพนักงาน</p>';
 if(directory.status==='idle'||directory.status==='loading')return '<p class="notice" role="status" aria-live="polite">กำลังโหลดรายชื่อพนักงาน…</p>';
 const relogin=['session_expired','directory_session_missing'].includes(directory.error);
 const message=relogin?'กรุณาเข้าสู่ระบบใหม่เพื่อโหลดรายชื่อพนักงาน':directory.error==='directory_timeout'?'โหลดรายชื่อใช้เวลานานเกินไป กรุณาลองใหม่':'โหลดรายชื่อพนักงานไม่สำเร็จ กรุณาลองใหม่หรือติดต่อ HR';
 return `<div class="error" role="alert">${message}</div><button id="${relogin?'directory-relogin':'retry-directory'}" class="secondary" type="button">${relogin?'เข้าสู่ระบบใหม่':'ลองโหลดรายชื่ออีกครั้ง'}</button>`;
}
function notificationButton(){
 const count=role==='hr'?Scores.pendingCount():unseenRatingCount()+Scores.returnedCount();
 const label=role==='hr'?`คะแนนรออนุมัติ ${count} รายการ`:'การแจ้งเตือนคะแนน';
 return `<button id="notifications" class="notification-button" type="button" aria-label="${label}" title="${label}">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>
  ${count?`<span class="notification-badge" id="notification-badge" aria-hidden="true">${count>99?'99+':count}</span>`:''}
 </button>`;
}
function render(){
 if(!GlowLogin.active()){GlowLogin.render(afterLogin);return}
 if(!GlowLogin.checkSession())return;
 if(role!=='hr'&&['queue','hr','admin','actions'].includes(page))page='home';
 const nickname=esc(GlowLogin.profile()?.nickname||'');
 $('#app').innerHTML=`<div class="shell">
  <aside class="sidebar"><div><div class="logo cubic-brand">CUBIC<br>CONNECT<span>✦</span></div><div class="brand-caption">BETTER TOGETHER</div></div>${navigation()}</aside>
  <main class="main">
   <header class="topbar">
    <div class="mobile-brand cubic-brand">CUBIC<br>CONNECT<span>✦</span></div>
    <div class="role"><span class="role-name" aria-label="บทบาทผู้ใช้งาน">${role==='hr'?'HR Admin':'พนักงาน'}${nickname?' · '+nickname:''}</span></div>
    <div class="header-actions">${notificationButton()}
     <button id="logout" class="logout-button" type="button" aria-label="ออกจากระบบ" title="ออกจากระบบ">${ico('logout')}<span>ออกจากระบบ</span></button>
    </div>
   </header>
   ${!storageOK?'<div class="error" role="alert">พื้นที่จัดเก็บไม่พร้อม การเปลี่ยนแปลงอาจไม่ถูกบันทึก</div>':''}
   <div id="content">${view()}</div>
  </main>${navigation(true)}
 </div>`;
 bind();Scores.bind({toast,showDialog,signOut});if(drill)openDrill(drill);if(role==='employee'&&['rate','results'].includes(page)&&directory.status==='idle')void loadDirectory();
}
function view(){if(role==='hr')return Scores.hrView(page,{head,monthButtons});return ({home:home,rate:assessment,results:myPortal}[page]||home)()}
function home(){return Scores.home({head,mascot,bars})}
function colleagueChat(){return '<span class="colleague-chat" aria-hidden="true"><img src="assets/colleagues-chat.webp" alt="" width="144" height="96"></span>'}
function canStartAssessment(id,dept=person(id).dept){return !pickerChecking&&GlowLogin.active()&&directory.status==='ready'&&Boolean(dept)&&eligible.includes(id)&&person(id).dept===dept&&!submitted(id)&&!db.notWorked.includes(id)&&db.round==='open'}
function draftPayload(draft){
 return {scores:draft.scores.map(score=>score||null),reasons:draft.reasons,context:draft.context,timelines:draft.timelines||['','',''],evidence:draft.evidence||['','','']};
}
const draftSignature=draft=>JSON.stringify(draftPayload(draft));
const draftPath=id=>'/me/drafts/'+encodeURIComponent(id);
async function readAccountDraft(id,round){
 const result=await GlowLogin.request(draftPath(id));
 if(result.round!==round)throw Error('รอบประเมินเปลี่ยนแล้ว กรุณาเลือกผู้ร่วมงานอีกครั้ง');
 if(!result.draft)return null;
 const {scores,reasons,context,revision,timelines=['','',''],evidence=['','','']}=result.draft;
 if(!Array.isArray(scores)||scores.length!==3||!Array.isArray(reasons)||reasons.length!==3||
    typeof context!=='string'||!Number.isSafeInteger(revision)||revision<1)throw Error('ยังเปิดร่างล่าสุดไม่ได้');
 const draft={target:id,round,scores:scores.map(s=>s??''),reasons,context,revision,timelines,evidence};
 return {...draft,saved:draftSignature(draft)};
}
function chooseDraft(remote){
 showDialog('<h2 id="modal-title">พบร่างจากอีกอุปกรณ์</h2><p>เลือกแบบร่างที่จะเปิดแก้ไข</p><div class="form-actions"><button class="secondary" id="keep-device-draft" type="button">ใช้ร่างในเครื่องนี้</button><button class="primary" id="use-account-draft" type="button">ใช้ร่างล่าสุด</button></div>',dialog=>{
  function choose(useRemote){
   if(form?.target!==remote.target||form.round!==remote.round){dialog.close();return;}
   collect();
   form=useRemote?structuredClone(remote):{...form,revision:remote.revision,saved:remote.saved};
   db.drafts[form.target]=structuredClone(form);save();dialog.close();render();
  }
  dialog.querySelector('#keep-device-draft').onclick=()=>choose(false);
  dialog.querySelector('#use-account-draft').onclick=()=>choose(true);
 },'draft-conflict-dialog',false);
}
async function start(id){
 if(!canStartAssessment(id)){toast('ไม่สามารถเริ่มการประเมินรายการนี้ได้');return;}
 const round=Scores.round(),previous=db.drafts[id];
 const local=previous&&(!previous.round||previous.round===round)?previous:null;
 const blank={target:id,round,context:'',scores:['','',''],reasons:['','',''],timelines:['','',''],evidence:['','',''],revision:0};
 const empty={...blank,context:pickerContext,saved:draftSignature(blank)};
 let remote=null,loadFailed=false;
 const sync=Scores.data()?.draft_sync===true;
 if(sync){
  const check=++pickerCheckGeneration,account=GlowLogin.profile()?.id;
  pickerChecking='draft';render();
  try{remote=await readAccountDraft(id,round);}catch{loadFailed=true;}
  if(check!==pickerCheckGeneration||!GlowLogin.active()||GlowLogin.profile()?.id!==account||page!=='rate')return;
  pickerChecking=false;
  if(!canStartAssessment(id)||round!==Scores.round()){render();return;}
 }
 if(local?.revision>0&&sync&&!loadFailed&&!remote){local.revision=0;delete local.saved;}
 const modified=local&&draftSignature(local)!==local.saved&&
  (local.revision>0||draftSignature(local)!==draftSignature(blank));
 const preferRemote=remote&&(!modified||draftSignature(local)===remote.saved);
 page='rate';formDept=person(id).dept;form=structuredClone(preferRemote?remote:local?{...local,round}:empty);
 stage='edit';errors=[];render();window.scrollTo(0,0);
 if(loadFailed)toast('ยังโหลดร่างล่าสุดไม่ได้ กรุณาลองเปิดแบบประเมินอีกครั้ง');
 if(remote&&!preferRemote&&local.revision!==remote.revision)chooseDraft(remote);
}
async function saveDraft(){
 if(!form||draftSave)return;
 collect();
 const draft=structuredClone(form),round=draft.round||Scores.round();
 db.drafts[draft.target]=draft;
 const backedUp=save();
 if(Scores.data()?.draft_sync!==true){
  if(backedUp)toast('บันทึกร่างในเครื่องแล้ว');
  return;
 }
 const operation=draftSave={target:draft.target,round};
 render();
 try{
  const result=await GlowLogin.request(draftPath(draft.target),{method:'POST',body:{...draftPayload(draft),round,revision:draft.revision||0}});
  if(draftSave!==operation)return;
  if(result.round!==round||!Number.isSafeInteger(result.revision)||result.revision<1)throw Error('ยังยืนยันการบันทึกร่างไม่ได้');
  const saved={revision:result.revision,saved:draftSignature(draft)};
  const current=form?.target===draft.target&&form.round===round?form:null;
  if(current)collect();
  const stored=current||db.drafts[draft.target];
  if(stored&&(!stored.round||stored.round===round)){
   Object.assign(stored,saved);
   db.drafts[draft.target]=structuredClone(stored);save();
  }
  toast('บันทึกร่างไว้ในบัญชีแล้ว');
 }catch(error){
  if(draftSave!==operation)return;
  if(error.code==='draft_conflict'){
   try{
    const latest=await readAccountDraft(draft.target,round);
    if(draftSave!==operation)return;
    if(latest&&form?.target===draft.target&&form.round===round&&stage==='edit')chooseDraft(latest);
    else toast('มีร่างล่าสุดในบัญชี กรุณาเปิดแบบประเมินอีกครั้ง');
   }catch{if(draftSave===operation)toast('ยังโหลดร่างล่าสุดไม่ได้ กรุณาลองอีกครั้ง');}
  }else toast(backedUp?'ซิงก์ร่างไม่สำเร็จ ร่างถูกเก็บไว้ในเครื่อง':'บันทึกร่างไม่สำเร็จ กรุณาลองอีกครั้ง');
 }finally{
  if(draftSave===operation){draftSave=null;if(form&&stage==='edit')collect();render();}
 }
}
function validateForm(){
 const problems=L.validate(form,db.round,[],eligible,Scores.round());
 for(let i=0;i<3;i++)if(Number.isInteger(form.scores[i])&&form.scores[i]<=3&&!form.timelines?.[i]?.trim())problems.push('กรุณาระบุวันที่หรือช่วงวันที่ '+L.displayDimension(L.dimensions[i]));
 return problems;
}
function collect(){if(!form||stage!=='edit')return;form.context=$('#context')?.value||'';form.reasons=form.reasons.map((s,i)=>$('#reason-'+i)?.value??s);form.timelines=[0,1,2].map(i=>$('#timeline-'+i)?.value??form.timelines?.[i]??'');form.evidence=[0,1,2].map(i=>$('#evidence-'+i)?.value??form.evidence?.[i]??'')}
function invalidatePickerCheck(){pickerCheckGeneration++;pickerChecking=false}
async function refreshPickerHistory(){
 const id=pickerTarget,account=GlowLogin.profile()?.id,check=++pickerCheckGeneration,alreadySubmitted=submitted(id);
 pickerChecking=Boolean(id&&eligible.includes(id)&&person(id).dept===formDept);render();if(alreadySubmitted)revealPickerStatus();
 if(!pickerChecking)return;
 try{await Scores.load()}finally{
  if(check===pickerCheckGeneration&&GlowLogin.profile()?.id===account&&page==='rate'&&!form&&pickerTarget===id){pickerChecking=false;render();if(!alreadySubmitted&&submitted(id))revealPickerStatus()}
 }
}
function pickerStatus(){
 const completed=Boolean(pickerTarget&&submitted(pickerTarget));
 return `<div id="target-status" class="picker-status ${completed?'is-complete':''}" role="status" aria-live="polite" aria-atomic="true" tabindex="-1" ${!pickerTarget||(!completed&&!pickerChecking)?'hidden':''}>${completed?`<strong>คุณส่งการประเมินคนนี้แล้วในรอบนี้</strong><p>${esc(person(pickerTarget).name)} · ${esc(person(pickerTarget).dept)} · ${roundName(Scores.round())}</p>`:pickerChecking==='draft'?'กำลังเปิดแบบร่าง…':pickerChecking?'กำลังตรวจสอบประวัติการประเมิน…':''}</div>`;
}
function revealPickerStatus(){
 if(page!=='rate'||form||!submitted(pickerTarget))return;
 const status=$('#target-status');status?.focus({preventScroll:true});status?.scrollIntoView?.({block:'center',behavior:'auto'});
}
function targetPicker(dept='',target=''){
 const ready=directory.status==='ready',departments=ready?directory.departments:[],ids=ready?eligible.filter(id=>person(id).dept===dept):[];
 return `<div class="target-picker"><div class="field"><label for="department">1. เลือกแผนก</label><select id="department" required aria-required="true" ${!ready||!departments.length||db.round!=='open'?'disabled':''}><option value="">${ready?'เลือกแผนก':'รอโหลดรายชื่อพนักงาน'}</option>${departments.map(d=>`<option value="${esc(L.displayDimension(d))}" ${dept===d?'selected':''}>${esc(L.displayDimension(d))}</option>`).join('')}</select></div><div class="field"><label for="target-person">2. เลือกคนที่จะประเมิน</label><select id="target-person" required aria-required="true" aria-describedby="target-help target-status" ${!ready||!dept||!ids.length||db.round!=='open'?'disabled':''}><option value="">${!dept?'เลือกแผนกก่อน':ids.length?'เลือกคนในแผนกนี้':'ยังไม่มีรายชื่อผู้ร่วมงานในแผนกนี้'}</option>${ids.map(id=>`<option value="${esc(id)}" ${target===id?'selected':''} ${db.notWorked.includes(id)?'disabled':''}>${esc(person(id).name)}${submitted(id)?' · ประเมินแล้วรอบนี้':db.notWorked.includes(id)?' · ไม่ได้ร่วมงาน':''}</option>`).join('')}</select><p id="target-help" class="muted">${!dept?'รายชื่อจะปรับตามแผนกที่เลือก':ids.length?'แสดงเฉพาะผู้ร่วมงานในแผนก '+esc(dept):'ยังไม่มีรายชื่อผู้ร่วมงานในทะเบียนของแผนก '+esc(dept)}</p></div></div>`;
}
function rememberTargetDraft(){
 if(!form||stage!=='edit')return true;collect();const id=form.target,previous=db.drafts[id];db.drafts[id]=structuredClone(form);
 if(save())return true;if(previous)db.drafts[id]=previous;else delete db.drafts[id];return false;
}
function assessment(){
 if(!form){return `${head('ให้ฟีดแบ็กข้ามแผนก','เลือกแผนก แล้วเลือกคนที่เคยประสานงานจริง')}<section class="card form-wrap"><div class="collaborator-heading"><h2>เลือกผู้ร่วมงาน</h2>${colleagueChat()}</div>${pickerStatus()}${db.round!=='open'?'<div class="notice">รอบนี้ปิดรับแล้ว ดูประวัติการส่งของคุณได้ที่เมนูประวัติการประเมิน</div>':''}<div class="feedback-guidance"><strong>ฟีดแบ็กที่ดี เริ่มจากสิ่งที่เห็น</strong><br>เล่าพฤติกรรมและผลต่องานอย่างสุภาพ ไม่ตัดสินตัวบุคคล ผู้รับจะไม่เห็นชื่อผู้ประเมิน<br><span>ใช้เพื่อพัฒนาความร่วมมือ</span></div>${directoryNotice()}${targetPicker(formDept,pickerTarget)}<div class="field"><label for="context">โปรเจกต์ / งานที่ทำร่วมกัน</label><textarea id="context" maxlength="180" placeholder="เช่น โปรเจกต์เปิดสาขาใหม่ หรือประสานงานสต็อก · เว้นว่างได้">${esc(pickerContext)}</textarea></div><p class="muted">เลือกคนที่ได้ร่วมงานจริง แล้วมาเริ่มฟีดแบ็กกัน</p><button class="primary" id="begin-person" ${canStartAssessment(pickerTarget,formDept)?'':'disabled'}>เริ่มประเมิน</button></section>`}
 const p=person(form.target);
 if(stage==='review')return `${head('ตรวจสอบก่อนส่ง','เมื่อยืนยันแล้วจะดูประวัติได้ แต่แก้ไขคะแนนไม่ได้')}<section class="card form-wrap"><h2>${esc(p.name)} · ${esc(p.dept)}</h2><p class="muted">หัวข้อ/โปรเจกต์: ${esc(form.context||'ไม่ได้ระบุ')}</p>${L.dimensions.map((d,i)=>`<div class="review-row"><div class="row"><strong>${L.displayDimension(d)}</strong><span class="pill">${form.scores[i]} / 5</span></div><p class="muted">${esc(form.reasons[i]||'ไม่ได้ระบุเหตุผล')+'<br>ช่วงวันที่ '+esc(form.timelines?.[i]||'ไม่ได้ระบุ')+(form.evidence?.[i]?'<br>หลักฐาน '+esc(form.evidence[i]):'')}</p></div>`).join('')}<div class="notice" role="status">ข้อมูลจะผ่านการตรวจสอบจาก HR ก่อนแสดงผล ผู้รับเห็นค่าเฉลี่ยเมื่อมีผู้ประเมินอย่างน้อย 3 คนในด้านนั้น โดยไม่แสดงชื่อคุณ</div>${errorBox()}<div class="form-actions"><button id="edit-form">กลับไปแก้ไข</button><button id="submit-form" class="primary" ${Scores.sending()?'disabled':''}>${Scores.sending()?'กำลังส่ง…':'ยืนยันส่งการประเมิน'}</button></div></section>`;
 return `<div class="assessment-heading">${head('ประเมินเพื่อนร่วมงาน','อ้างอิงประสบการณ์ในรอบ 30 วันที่ผ่านมา','<span class="assessment-heading-mascot" aria-hidden="true"><img src="assets/assessment-peek-top.webp" alt="" width="1024" height="768" decoding="async"></span>')}</div>
 <div class="form-wrap assessment-form">
  <section class="card assessment-card">
   <div class="assessment-person"><p class="assessment-context-label">คุณกำลังประเมินเพื่อนร่วมงาน</p><h2>${esc(p.name)} <span class="assessment-department">${esc(p.dept)}</span></h2><p class="muted">รอบประเมิน ${roundName(Scores.round())}</p></div>
   <div class="field assessment-project"><label for="context">โปรเจกต์ / งานที่ทำร่วมกัน</label><input id="context" maxlength="180" value="${esc(form.context)}" placeholder="ระบุได้เท่าที่สะดวก หรือเว้นว่างไว้"></div>
   <section class="assessment-rating-guide" aria-labelledby="rating-guide-title"><h3 id="rating-guide-title">เกณฑ์การให้คะแนน</h3><ol class="rating-scale"><li><span class="rating-level" aria-hidden="true">1</span> <span>ไม่ประทับใจอย่างมาก</span></li><li><span class="rating-level" aria-hidden="true">2</span> <span>ควรปรับปรุง</span></li><li><span class="rating-level" aria-hidden="true">3</span> <span>เป็นไปตามคาดหวัง</span></li><li><span class="rating-level" aria-hidden="true">4</span> <span>ดีอย่างสม่ำเสมอ</span></li><li><span class="rating-level" aria-hidden="true">5</span> <span>ยอดเยี่ยมและเหนือความคาดหวัง</span></li></ol><p class="muted">ให้คะแนนครบทั้ง 3 ด้าน หากให้ 1–3 ดาว กรุณาระบุเหตุผลพร้อมวันที่หรือช่วงวันที่ เลือก 5 ดาวเมื่อทำดีสม่ำเสมอและเหนือความคาดหวังจริง เช่น ส่งก่อนเวลาโดยไม่ต้องติดตาม</p></section>
   ${L.dimensions.map((d,i)=>`<section class="rating-block tone-${i}"><h3>${i+1}. ${L.displayDimension(d)} *</h3><p class="muted">${['ส่งมอบงานเสร็จภายในระยะเวลาที่ตกลงไว้','งานถูกต้อง เรียบร้อย และครบถ้วนพร้อมใช้งาน','มารยาท ความสุภาพ และความเหมาะสมในการสื่อสารกับเพื่อนร่วมงาน'][i]}</p><div class="stars" role="group" aria-label="คะแนน${L.displayDimension(d)}">${[1,2,3,4,5].map(n=>`<button type="button" data-score="${i}:${n}" class="${n<=form.scores[i]?'on':''}" aria-pressed="${form.scores[i]===n}" aria-label="${L.displayDimension(d)} ${n} ดาว">★</button>`).join('')}<span class="score-value">${form.scores[i]||'—'}/5</span></div><div class="field ${Number.isInteger(form.scores[i])&&form.scores[i]<=3?'reason':''}"><label for="reason-${i}">เหตุผล${L.displayDimension(d)} ${Number.isInteger(form.scores[i])&&form.scores[i]<=3?'* จำเป็นสำหรับคะแนน 1–3 ดาว':'(ไม่บังคับสำหรับ 4–5 ดาว)'}</label><textarea id="reason-${i}" maxlength="500" ${Number.isInteger(form.scores[i])&&form.scores[i]<=3?'required':''} aria-describedby="reason-help-${i}" placeholder="เกิดเหตุการณ์อะไร เมื่อไร อย่างไร และส่งผลต่องานอย่างไร">${esc(form.reasons[i])}</textarea><p id="reason-help-${i}" class="muted reason-help">ระบุชื่องาน/โปรเจกต์ วันที่หรือช่วงวันที่ เหตุการณ์ จำนวนครั้ง และผลต่องาน เช่น “ช่วง 10–12 พ.ย. งานเปิดสาขา ส่งไฟล์หลังเวลาที่ตกลง 2 ครั้ง ทำให้ทีมตรวจงานล่าช้า” ทบทวนจากข้อเท็จจริงที่สังเกตได้ และแยกสาเหตุจาก vendor หรือระบบภายนอก</p></div><div class="field"><label for="timeline-${i}">วันที่หรือช่วงวันที่เกิดเหตุการณ์ ${Number.isInteger(form.scores[i])&&form.scores[i]<=3?'*':''}</label><input id="timeline-${i}" maxlength="180" value="${esc(form.timelines?.[i]||'')}" placeholder="เช่น 10–12 พ.ย. 2569"></div><div class="field"><label for="evidence-${i}">ลิงก์รูป คลิป หรือแชท (ไม่บังคับ)</label><textarea id="evidence-${i}" maxlength="2000" placeholder="วางลิงก์ https ของหลักฐานที่ HR เปิดดูได้ หนึ่งลิงก์ต่อบรรทัด">${esc(form.evidence?.[i]||'')}</textarea><p class="muted">แนบได้สูงสุด 5 ลิงก์ กรุณาแชร์หลักฐานให้ผู้ตรวจสอบเข้าถึงได้</p></div></section>`).join('')}${errorBox()}<div class="form-actions"><button id="save-draft" type="button" ${draftSave?'disabled':''}>${draftSave?'กำลังบันทึก…':'บันทึกร่าง'}</button><button class="primary" id="review-form" ${draftSave?'disabled':''}>ตรวจสอบก่อนส่ง</button></div>
  </section>
  <div class="assessment-back-row"><button id="change-target" class="assessment-back" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg><span>กลับ</span></button></div>
 </div>`;
}
function errorBox(){return errors.length?`<div class="error" role="alert" tabindex="-1" id="form-errors">${errors.map(esc).join('<br>')}</div>`:''}
function bars(result){return `<div class="result-bars">${L.dimensions.map((d,i)=>`<div><span>${L.displayDimension(d)}</span><div class="bar"><span style="width:${(result.dims[i].mean||0)/5*100}%;background:${['#b89dd4','#79b4b3','#db9eaa'][i]}"></span></div><strong>${fmt(result.dims[i].mean)}</strong></div>`).join('')}</div>`}
function myPortal(){return `${head('ประวัติการประเมิน','ดูรายการที่คุณส่งในแต่ละรอบ','',false)}${Scores.notice()}${Scores.historyAvailable()?myHistory():''}`;}
function sentHistoryEntry(h){
 const name=h.name||person(h.target)?.name||'ผู้ร่วมงาน',dept=h.department||person(h.target)?.dept||'',answers=new Map((h.answers||[]).map(a=>[a.dimension,a]));
 const date=new Date(h.created).toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok'});
 const details=answers.size===3?`<div class="sent-history-scores" role="group" aria-label="คะแนนที่ส่งให้ ${esc(name)}">${L.dimensions.map(d=>{
  const a=answers.get(d);
  return `<section class="sent-history-dimension"><div><h4>${L.displayDimension(d)}</h4><strong class="sent-score"><span aria-hidden="true">★</span> ${a.score} / 5</strong></div>${a.reason?`<p class="sent-history-reason">${esc(a.reason)}</p>`:''}${a.timeline?`<p>ช่วงวันที่ ${esc(a.timeline)}</p>`:''}</section>`;
 }).join('')}</div>`:'';
 return `<article class="sent-history-entry"><header class="sent-history-person"><div class="sent-history-name"><h3>${esc(name)}</h3><p>${esc(dept)}</p><p class="muted">${roundName(h.round)} · ${date}</p></div><span class="pill green">ส่งแล้ว</span></header>${h.returns?.length?`<div class="notice returned-notice"><strong>HR ส่งกลับให้เพิ่มข้อมูล</strong>${h.returns.map(r=>`<p>${esc(L.displayDimension(r.dimension))} · ${esc(r.request)}</p>`).join('')}<button class="primary" type="button" data-return-id="${esc(h.assessment_id)}">เพิ่มข้อมูลและส่งใหม่</button></div>`:''}${h.context?`<p class="sent-history-context"><strong>โปรเจกต์ / งานที่ทำร่วมกัน</strong> ${esc(h.context)}</p>`:''}${details}</article>`;
}
function monthButtons(months,selected,{labelId,attribute,all=false}){
 const years=[...new Set(months.map(m=>m.slice(0,4)))].reverse();
 return `<div class="history-filter-heading">
  <span class="field-title" id="${labelId}">รอบประเมิน</span>
  ${all?`<button type="button" class="history-all-months" ${attribute}="all" aria-pressed="${selected==='all'}" aria-label="แสดงทุกรอบ" title="แสดงทุกรอบ">${ico('calendar')}</button>`:''}
 </div>
 <div class="history-month-slicer" role="group" aria-labelledby="${labelId}">
  ${years.map(year=>`<div class="history-month-year" role="group" aria-label="พ.ศ. ${Number(year)+543}">
   <span class="history-year-label" aria-hidden="true">พ.ศ. ${Number(year)+543}</span>
   <div class="history-year-months">${months.filter(m=>m.startsWith(year)).reverse().map(round=>{
    const month=new Date(round+'-01T12:00:00Z').toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok',month:'short'});
    return `<button type="button" class="history-month" ${attribute}="${round}" aria-pressed="${selected===round}" aria-label="${roundName(round)}" title="${roundName(round)}">${month}</button>`;
   }).join('')}</div>
  </div>`).join('')}
 </div>`;
}
function myHistory(){
 const allRows=[...Scores.history()].sort((a,b)=>new Date(b.created)-new Date(a.created));
 const rows=allRows.filter(h=>historyRound==='all'||h.round===historyRound);
 const months=[...new Set([Scores.round(),...allRows.map(h=>h.round)])].sort();
 const summaryMonths=historyRound==='all'?months:[historyRound];
 const deptCount=new Set(rows.map(h=>h.department).filter(Boolean)).size;
 const latest=rows[0];
 const latestDate=latest?new Date(latest.created).toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric'}):'—';
 const summaryTable='<div class="history-table-wrap"><table class="history-count-table"><caption class="sr-only">จำนวนแบบประเมินที่ส่งในแต่ละรอบ</caption><thead><tr><th scope="col">รอบประเมิน</th><th scope="col">จำนวนที่ส่ง (รายการ)</th></tr></thead><tbody>'+summaryMonths.map(m=>'<tr><th scope="row">'+roundName(m)+'</th><td>'+rows.filter(h=>h.round===m).length+'</td></tr>').join('')+'</tbody><tfoot><tr><th scope="row">รวม</th><td>'+rows.length+'</td></tr></tfoot></table></div>';
 const entries=rows.map(sentHistoryEntry).join('');
 return '<section class="card form-wrap history-filter"><div class="field">'+monthButtons(months,historyRound,{labelId:'history-round-label',attribute:'data-history-round',all:true})+'</div><p class="muted">ดูรายการที่คุณส่ง และเพิ่มข้อมูลเมื่อ HR ส่งกลับให้แก้ไข</p></section>'+
 (rows.length?'<section class="card history-summary-card"><div class="history-summary-heading"><div><p class="eyebrow">MY FEEDBACK SUMMARY</p><h2>สรุปประวัติการประเมิน</h2><p class="muted">'+(historyRound==='all'?'ทุกรอบ':roundName(historyRound))+'</p></div><div class="history-summary-total"><strong>'+rows.length+'</strong><span>รายการ</span></div></div><div class="history-summary-stats"><div><span>แผนกที่ร่วมประเมิน</span><strong>'+deptCount+'</strong></div><div><span>ส่งล่าสุด</span><strong>'+latestDate+'</strong></div></div>'+summaryTable+'<details class="history-details" open><summary>ดูรายการที่ส่ง ('+rows.length+')</summary><div class="history-entry-list">'+entries+'</div></details></section>':'<section class="card history-summary-empty"><div class="history-empty-mark" aria-hidden="true">✦</div><h2>ยังไม่มีประวัติในรอบนี้</h2><p class="muted">รายการที่คุณส่งจะสรุปให้ดูที่หน้านี้</p><button class="primary" data-nav="rate">เริ่มประเมิน</button></section>');
}
function myScore(){const result=getResult('me');if(db.round!=='released')return `<section class="card form-wrap empty">${mascot(3,'mascot-result')}<h2>รอการเผยแพร่ผล</h2><p class="muted">คะแนนรอบ ${roundName(Scores.round())} จะเปิดพร้อมกัน<br>หลัง HR ตรวจสอบเสร็จและมีข้อมูลผ่านเกณฑ์</p><span class="pill">${statusLabel()}</span></section><section class="card form-wrap" style="margin-top:18px"><h3>คะแนนเป็นเรื่องส่วนตัว</h3><p class="muted">คุณเห็นเฉพาะผลของตัวเอง ไม่เห็นคะแนนของเพื่อนร่วมงาน และไม่เห็นชื่อผู้ประเมิน</p></section>`;
 return `<section class="card form-wrap"><span class="pill green">ผ่านรอบการตรวจสอบแล้ว</span><div class="row" style="margin-top:20px"><div><h2>ภาพรวมความร่วมมือของฉัน</h2><div class="num">${fmt(result.overall)}<span class="muted"> / 5</span></div></div>${mascot(result.overall===null?3:Math.round(result.overall))}</div>${bars(result)}${result.overall===null?'<div class="notice">ข้อมูลไม่เพียงพอในบางด้าน จึงไม่แสดงคะแนนรวม</div>':'<p class="muted">คะแนนเฉลี่ย 3 ด้าน น้ำหนักเท่ากัน</p>'}<div class="notice">ชื่อผู้ประเมินไม่แสดงในผลลัพธ์ ข้อความด้านล่างเป็นข้อสรุปจาก HR ไม่ใช่ความคิดเห็นดิบ</div>${result.overall===null?'':`<h3>จุดแข็งที่อยากให้รักษา</h3><p class="muted">${result.dims[1].mean>=4?'ความถูกต้องของงานช่วยให้ทีมทำขั้นตอนถัดไปได้ราบรื่น':'ตั้งใจร่วมมือและพร้อมรับฟังสิ่งที่ทีมต้องการ'}</p><h3>ชวนพัฒนาร่วมกัน</h3><p class="muted">ตกลงเวลาส่งมอบและแจ้งความคืบหน้าให้ชัดเจน เพื่อให้ทุกทีมวางแผนได้ง่ายขึ้น</p>`}</section><section class="card form-wrap" style="margin-top:18px"><h3>แนวโน้มของฉัน</h3>${trend('me',false)}<button class="secondary" id="rocket-demo">ลองดูน้องดาว 5 ดาว · ตัวอย่าง</button></section>`;
}

function reviewItems(){return L.eligibleRows(currentRows()).flatMap(r=>r.scores.map((s,i)=>({record:r,dimension:i,score:s})).filter(x=>x.score<=3))}
function verification(){
 const all=reviewItems(),items=all.filter(x=>queueFilter==='all'||x.record.decisions[x.dimension]===queueFilter);const due=db.closedAt?new Date(new Date(db.closedAt).getTime()+db.reviewDays*86400000):null,late=due&&Date.now()>due.getTime();
 return `${head('คิวตรวจสอบข้อเท็จจริง','เฉพาะคะแนน 1–3 ดาว ของผู้รับที่มีผู้ประเมินอย่างน้อย 3 คน')}<div class="stats"><div class="card"><p class="muted">รอตรวจสอบ</p><div class="num">${all.filter(x=>x.record.decisions[x.dimension]==='pending').length}</div><p class="muted">คะแนนรายด้าน</p></div><div class="card"><p class="muted">กำหนดตรวจสอบ</p><strong>${due?due.toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok'}):'เริ่มนับเมื่อปิดรอบ'}</strong><p class="muted">${late?'เกิน SLA ทดลอง':'SLA ทดลอง '+db.reviewDays+' วันปฏิทิน'}</p></div><div class="card"><p class="muted">สถานะรอบ</p><strong>${statusLabel()}</strong><button class="section-link" data-nav="admin">จัดการรอบ</button></div></div>${db.round==='open'?'<div class="notice">ปิดรอบก่อนเริ่ม Approve / Reject เพื่อให้จำนวนผู้ประเมินครบตามรอบ ข้อมูลไม่ครบ 3 คนจะถูกตัดออกตอนปิดรอบ</div>':''}<section class="card"><div class="field"><label for="queue-filter">สถานะตรวจสอบ · เฉพาะ HR</label><select id="queue-filter">${[['pending','รอตรวจสอบ'],['approved','อนุมัติแล้ว'],['rejected','Reject แล้ว'],['all','ทั้งหมด']].map(([v,l])=>`<option value="${v}" ${queueFilter===v?'selected':''}>${l}</option>`).join('')}</select></div>${items.length?items.map(x=>{const r=x.record,i=x.dimension,decision=r.decisions[i];return `<article class="review-case"><div class="row"><div><span class="eyebrow">${r.id} · ${L.dimensions[i]}</span><h3>${esc(person(r.target).name)} · ${esc(person(r.target).dept)}</h3></div><span class="pill ${decision==='pending'?'rose':'green'}">${x.score} / 5</span></div><blockquote>${esc(r.reasons[i])}</blockquote>${r.context?`<p class="muted">บริบทงาน: ${esc(r.context)}</p>`:''}<p class="muted">${{pending:'รอตรวจสอบข้อเท็จจริง',approved:'Approve · นำคะแนนด้านนี้ไปคำนวณ',rejected:'Silent Reject · ไม่นำคะแนนด้านนี้ไปคำนวณ'}[decision]}</p>${decision==='pending'?`<div class="btn-group"><button class="secondary" data-review="${r.id}:${i}:approved" ${db.round!=='review'?'disabled':''}>Approve</button><button class="danger" data-review="${r.id}:${i}:rejected" ${db.round!=='review'?'disabled':''}>Reject</button></div>`:''}</article>`}).join(''):'<div class="empty"><h3>ไม่มีรายการในสถานะนี้</h3><p class="muted">รายการไม่ครบ 3 ผู้ประเมินจะไม่ปรากฏในคิว</p></div>'}<div class="notice">ไม่แสดงตัวตนผู้ประเมิน · เหตุผลเป็นข้อมูลจำกัดเฉพาะ HR · การ Reject ไม่ส่งข้อความหรือสถานะให้พนักงานทั้งสองฝ่าย</div></section>`;
}
function trend(id,hr=true){
 const months=['2026-07','2026-08','2026-09',...(db.round==='released'?['2026-10']:[])],values=months.map(m=>getResult(id,m).overall),points=values.map((v,i)=>v===null?null:[30+i*250/(months.length-1),140-v*22]);
 return `<div class="trend"><svg viewBox="0 0 320 170" role="img" aria-label="แนวโน้มคะแนนของ${hr?esc(person(id).name):'ฉัน'}">${[1,3,5].map(n=>`<line x1="24" x2="302" y1="${140-n*22}" y2="${140-n*22}" stroke="#e4dce8"/><text x="5" y="${144-n*22}" font-size="10" fill="#81768c">${n}</text>`).join('')}${points.map((p,i)=>p?`${i&&points[i-1]?`<line x1="${points[i-1][0]}" y1="${points[i-1][1]}" x2="${p[0]}" y2="${p[1]}" stroke="#8570ba" stroke-width="3"/>`:''}<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#8570ba"/><text x="${p[0]}" y="${p[1]-10}" text-anchor="middle" font-size="11" fill="#67509e">${fmt(values[i])}</text>`:'').join('')}${months.map((m,i)=>`<text x="${30+i*250/(months.length-1)}" y="158" text-anchor="middle" font-size="11" fill="#81768c">${roundName(m).split(' ')[0]}</text>`).join('')}</svg><p class="muted">ก.ค.–${db.round==='released'?'ต.ค.':'ก.ย.'} 2569 · ช่องที่ข้อมูลไม่เพียงพอไม่แสดงจุดหรือเชื่อมเส้น</p></div>`;
}
function deptResult(dept,round){const results=people.filter(p=>p.dept===dept).map(p=>getResult(p.id,round));return [0,1,2].map(i=>{const vals=results.map(r=>r.dims[i].mean).filter(v=>v!==null);return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null})}
function analytics(){
 if(analyticsRound===ROUND&&db.round!=='released')analyticsRound='2026-09';
 const qualified=people.filter(p=>L.quarterEligible(['2026-07','2026-08','2026-09'].map(m=>getResult(p.id,m))));
 return `${head('ภาพรวมความร่วมมือ','ใช้ข้อมูลที่ผ่านการตรวจสอบ เพื่อชวนทีมพัฒนาอย่างเข้าใจ')}<section class="card"><div class="field"><label for="analytics-round">รอบรายงานที่เผยแพร่แล้ว</label><select id="analytics-round">${['2026-10','2026-09','2026-08','2026-07'].map(m=>`<option value="${m}" ${m===analyticsRound?'selected':''} ${m===ROUND&&db.round!=='released'?'disabled':''}>${roundName(m)}${m===ROUND&&db.round!=='released'?' · ยังไม่เผยแพร่':''}</option>`).join('')}</select></div><h2>Department Heatmap</h2><p class="muted">ค่าเฉลี่ยคะแนนรายบุคคลที่ผ่านเกณฑ์ในแผนก · แต่ละคนมีน้ำหนักเท่ากัน</p><div class="table-scroll"><table class="heatmap dept-table"><thead><tr><th>แผนก</th>${L.dimensions.map(d=>`<th>${L.displayDimension(d)}</th>`).join('')}</tr></thead><tbody>${departmentNames.map(d=>{const vals=deptResult(d,analyticsRound);return `<tr><th scope="row"><button class="section-link" data-dept="${L.displayDimension(d)}">${L.displayDimension(d)} ↗</button></th>${vals.map(v=>`<td class="${v===null?'insufficient':v<3?'low':v<4?'mid':''}">${fmt(v)}</td>`).join('')}</tr>`}).join('')}</tbody></table></div><div class="legend"><span>สีเขียว 4–5</span><span>สีเหลือง 3–3.9</span><span>สีชมพู ต่ำกว่า 3</span><span>— ข้อมูลไม่เพียงพอ</span></div><div class="notice">กดชื่อแผนกเพื่อเจาะลึกรายบุคคลและแนวโน้ม คะแนนนี้สรุปจากบุคคลที่เข้าเกณฑ์ ไม่ใช่ผลประเมินบริการของทั้งแผนก</div></section><div class="grid" style="margin-top:22px"><section class="card"><h2>Reward Highlight · Q3 / 2569</h2><p class="muted">รายชื่อสำหรับ HR พิจารณา · ไม่ใช่การจัดอันดับ</p><p class="muted">เกณฑ์ทดลอง: ค่าเฉลี่ยทุกด้าน 4–5 ดาว ครบ 3 เดือน ก.ค.–ก.ย. และผ่านเกณฑ์ข้อมูลทุกเดือน</p>${qualified.map(p=>`<div class="task"><span class="avatar">${esc(p.initial)}</span><div class="details"><h3>${esc(p.name)}</h3><p class="muted">${esc(p.dept)} · ครบ 3 เดือน</p></div><span class="pill green">รอพิจารณา</span></div>`).join('')||'<p class="muted">ไม่มีผู้ผ่านเกณฑ์ในไตรมาสนี้</p>'}<div class="notice">สิทธิ์วันลาหรือแต้มสะสมต้องยืนยันนโยบายกับ HR ก่อน ไม่มีการให้สิทธิ์อัตโนมัติ และแยกจากค่าเฉลี่ยคะแนนประเมิน</div></section><section class="card"><h2>ชวนคุยก่อนสรุป</h2><p class="muted">คลิกแผนกเพื่อดูส่วนที่ควรติดตาม ใช้คะแนนร่วมกับข้อเท็จจริงและบริบทของงาน</p><h3>แนวโน้มแผนก OPL</h3>${departmentTrend('OPL')}<button class="secondary" data-nav="actions">ติดตามแผนพัฒนา</button></section></div>`;
}
function departmentTrend(dept){
 const months=['2026-07','2026-08','2026-09',...(db.round==='released'?['2026-10']:[])];
 const values=months.map(m=>{const a=deptResult(dept,m);return a.every(v=>v!==null)?a.reduce((x,y)=>x+y)/3:null});
 const pts=values.map((v,i)=>v===null?null:[30+i*250/(months.length-1),140-v*22]);
 return `<div class="trend"><svg viewBox="0 0 320 170" role="img" aria-label="แนวโน้มแผนก ${dept}">${[1,3,5].map(v=>`<line x1="24" x2="302" y1="${140-v*22}" y2="${140-v*22}" stroke="#e4dce8"/><text x="5" y="${144-v*22}" font-size="10" fill="#81768c">${v}</text>`).join('')}${pts.map((p,i)=>p?`${i&&pts[i-1]?`<line x1="${pts[i-1][0]}" y1="${pts[i-1][1]}" x2="${p[0]}" y2="${p[1]}" stroke="#69a4a2" stroke-width="3"/>`:''}<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#69a4a2"/><text x="${p[0]}" y="${p[1]-10}" text-anchor="middle" font-size="11" fill="#397b7c">${fmt(values[i])}</text>`:'').join('')}${months.map((m,i)=>`<text x="${30+i*250/(months.length-1)}" y="158" text-anchor="middle" font-size="11" fill="#81768c">${roundName(m).split(' ')[0]}</text>`).join('')}</svg><p class="muted">เฉพาะรอบเผยแพร่แล้ว · ข้อมูลไม่เพียงพอไม่แสดงจุดหรือเชื่อมเส้น</p></div>`;
}
function openDrill(dept){if(role!=='hr')return;showDialog(`<h2 id="modal-title">${esc(dept)}</h2><p class="muted">${roundName(analyticsRound)} · ผลรายบุคคลที่ผ่านเกณฑ์</p>${people.filter(p=>p.dept===dept).map(p=>{const r=getResult(p.id,analyticsRound);return `<section class="drill-person"><div class="row"><h3>${esc(p.name)}</h3><span class="pill ${r.overall!==null&&r.overall<4?'rose':'green'}">${r.overall===null?'ข้อมูลไม่เพียงพอ':fmt(r.overall)+' / 5'}</span></div>${bars(r)}${r.overall!==null&&r.overall<4?'<p class="muted">ควรทบทวนบริบทเพิ่มเติมกับทีม โดยไม่ตัดสินจากคะแนนเพียงอย่างเดียว</p>':''}${trend(p.id)}</section>`}).join('')}<div class="notice">ไม่แสดงชื่อผู้ประเมินหรือข้อมูลไม่ครบเกณฑ์ ใช้แนวโน้มเป็นสัญญาณ ไม่ใช่ข้อสรุปสาเหตุ</div>`,null,'drawer')}
function admin(){const pending=L.pending(currentRows()).length;return `${head('จัดการรอบประเมิน','ปิดรอบ ตรวจสอบ และเผยแพร่คะแนนพร้อมกัน')}<div class="grid"><section class="card"><div class="row"><h2>ต.ค. 2569 · Policy v2</h2><span class="pill green">${statusLabel()}</span></div><div class="policy-line">พนักงานประจำ · ประเมินต่างแผนกที่ได้ร่วมงานจริง</div><div class="policy-line">ช่วงสังเกต 24 ก.ย.–23 ต.ค. 2569</div><div class="policy-line">1–5 ดาว · บังคับครบ 3 ด้าน · น้ำหนัก 1 : 1 : 1</div><div class="policy-line">คะแนน ≤ 3 ต้องมีเหตุผลแยกแต่ละด้าน</div><div class="policy-line">อย่างน้อย 3 ผู้ประเมินต่อคนก่อนเข้าคิว HR</div><div class="policy-line">คะแนนรายด้านหลังตรวจสอบต้องยังมีอย่างน้อย 3 ผู้ประเมิน จึงแสดงด้านนั้นได้</div><label for="sla-days">SLA ทดลอง (วันปฏิทิน)</label><input id="sla-days" type="number" min="1" max="30" value="${db.reviewDays}" ${db.round!=='open'?'disabled':''}><p class="muted">ค่าทดลอง 3 วันนับจากปิดรอบ ต้องให้ HR ยืนยัน SLA จริง</p><div class="btn-group">${db.round==='open'?'<button class="primary" id="close-round">ปิดรับและส่งต่อ HR</button>':db.round==='review'?`<button class="secondary" data-nav="queue">ตรวจสอบ ${pending} รายการ</button><button class="primary" id="release-round" ${pending?'disabled':''}>เผยแพร่ผลพร้อมกัน</button>`:'<span class="pill green">เผยแพร่แล้ว · ไม่สามารถแก้ไขย้อนหลัง</span>'}</div>${db.round==='review'?`<p class="muted" style="margin-top:15px">${pending?'ต้องตรวจสอบทุกรายการก่อนเผยแพร่':'ตรวจสอบครบแล้ว พร้อมเผยแพร่ผลของคนที่ผ่านเกณฑ์'}</p>`:''}<div class="notice">${db.discarded?`ตัดออก ${db.discarded} คำตอบที่มีผู้ประเมินไม่ครบ 3 คนแล้ว · `:''}ตัดข้อมูลไม่ครบเกณฑ์เมื่อปิดรอบ ไม่ใช่ระหว่างเก็บคำตอบ</div></section><section class="card"><h2>Process Flow</h2><ol class="process-list"><li>พนักงานประจำเลือกแผนก → ผู้ร่วมงานใน 30 วัน</li><li>ให้คะแนนครบ 3 ด้าน → เหตุผลสำหรับคะแนน 1–3</li><li>ตรวจสอบและส่ง → ประเมินคนถัดไปจนครบ</li><li>ปิดรอบ → ตัดข้อมูลผู้ประเมินไม่ครบ 3 คน</li><li>คะแนน 4–5 ผ่านเข้าเกณฑ์คำนวณ · คะแนน 1–3 ให้ HR ตรวจสอบ</li><li>Approve → นำมาคำนวณ / Reject → ตัดคะแนนด้านนั้น เงียบทั้งสองฝ่าย</li><li>ตรวจจำนวนผู้ประเมินรายด้านอีกครั้ง → เผยแพร่พร้อมกัน</li></ol><h3>ก่อนใช้กับข้อมูลจริง</h3><p class="muted">ต้องเชื่อมบัญชีพนักงานประจำและสิทธิ์ HR ฝั่งเซิร์ฟเวอร์ แยกและเข้ารหัสข้อมูลระบุตัวตน กำหนดการเก็บข้อมูล และทบทวนข้อความที่อาจบอกใบ้ผู้ประเมิน</p><p class="muted">ต้นแบบนี้ใช้ข้อมูลสมมติในเบราว์เซอร์ จึงไม่รับรอง anonymity หรือการเข้ารหัสฐานข้อมูลสำหรับการใช้งานจริง</p><details><summary>บันทึกการตรวจสอบ (จำลอง)</summary>${db.decisionsAudit.map(a=>`<p class="muted">${esc(a.event)} · ${new Date(a.at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})}${a.note?' · '+esc(a.note):''}</p>`).join('')||'ยังไม่มีรายการ'}</details></section></div>`}
function actions(){return `${head('ติดตามการพัฒนา','เปลี่ยนข้อค้นพบเป็นสิ่งที่ช่วยทีมได้จริง')}<section class="card">${db.actions.map(a=>`<article class="action"><h3>${esc(a.title)}</h3><p class="muted">${esc(a.owner)} · กำหนด ${esc(a.due)}</p><select aria-label="สถานะงาน ${esc(a.title)}" data-action-status="${a.id}">${['ยังไม่เริ่ม','กำลังดำเนินการ','เสร็จแล้ว'].map(v=>`<option ${v===a.status?'selected':''}>${v}</option>`).join('')}</select><label for="outcome-${a.id}">ผลการติดตาม</label><textarea id="outcome-${a.id}" data-outcome="${a.id}" maxlength="500" placeholder="บันทึกสิ่งที่เปลี่ยนแปลงหลังปรับขั้นตอน">${esc(a.outcome)}</textarea></article>`).join('')}<button class="secondary" id="save-actions" style="margin-top:15px">บันทึกการติดตาม</button></section>`}
function showDialog(content,setup,cls='',showClose=true){document.querySelector('#app-modal')?.remove();const d=document.createElement('dialog');d.id='app-modal';d.className=cls;d.setAttribute('aria-labelledby','modal-title');d.innerHTML=(showClose?'<button class="ghost modal-close" aria-label="ปิด">✕</button>':'')+content;document.body.append(d);if(showClose)d.querySelector('.modal-close').onclick=()=>d.close();d.addEventListener('close',()=>d.remove());d.showModal();if(setup)setup(d);return d}
function audit(event,note=''){db.decisionsAudit.unshift({event,note,at:new Date().toISOString()})}
function bind(){
 $('#retry-directory')?.addEventListener('click',()=>void loadDirectory());
 $('#directory-relogin')?.addEventListener('click',signOut);
 document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>go(b.dataset.nav));
 $('#notifications')?.addEventListener('click',()=>{
  if(role!=='hr'){void Scores.openNotifications({showDialog,notificationKey,openHistory:()=>go('results')});return;}
  if(Scores.ready()&&Scores.pendingCount()>0){go('queue');return;}
  const status=Scores.status();
  const message=status==='ready'&&Scores.ready()?'ยังไม่มีรายการอัปเดต'
   :status==='loading'||status==='idle'?'กำลังโหลดการแจ้งเตือน…':'ยังตรวจสอบการแจ้งเตือนไม่ได้';
  showDialog(`<h2 id="modal-title">การแจ้งเตือน</h2><p class="muted">${message}</p><div class="notification-actions"><button class="danger" id="close-hr-notifications" type="button">ปิด</button></div>`,dialog=>{
   dialog.querySelector('#close-hr-notifications').onclick=()=>dialog.close();
  },'notification-dialog',false);
 });
 $('#logout').onclick=()=>showDialog(`<h2 id="modal-title">ยืนยันออกจากระบบ?</h2><p class="muted">ต้องการออกจาก CUBIC CONNECT ใช่ไหม</p>
  <div class="form-actions"><button class="secondary" id="cancel-logout" type="button">${ico('undo')}<span>ยกเลิก</span></button>
  <button class="danger" id="confirm-logout" type="button">${ico('logout')}<span>ออกจากระบบ</span></button></div>`,d=>{
   d.querySelector('#cancel-logout').onclick=()=>d.close();
   d.querySelector('#confirm-logout').onclick=()=>{d.close();signOut()};
  },'logout-dialog',false);
 document.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>start(b.dataset.start));
 $('[data-open-score]')?.addEventListener('click',()=>{tab='score';go('results')});
 $('#department')?.addEventListener('change',e=>{const next=e.target.value;if(!rememberTargetDraft()){e.target.value=form?person(form.target).dept:formDept;return}invalidatePickerCheck();formDept=next;pickerTarget='';form=null;stage='edit';errors=[];render()});
 $('#target-person')?.addEventListener('change',async e=>{if(!form){pickerContext=$('#context')?.value??pickerContext;pickerTarget=e.target.value;await refreshPickerHistory();return;}const next=e.target.value;if(!next||next===form.target){if(!next)e.target.value=form.target;return}const previous=form.target;if(rememberTargetDraft())start(next);else e.target.value=previous});
 $('#context')?.addEventListener('input',e=>{if(!form)pickerContext=e.target.value});
 $('#begin-person')?.addEventListener('click',()=>{const dept=$('#department')?.value,id=$('#target-person')?.value;if(directory.status!=='ready'||!dept||!id||!eligible.includes(id)||person(id)?.dept!==dept){toast('กรุณาเลือกแผนกและคนที่จะประเมินให้ครบ');return}pickerContext=$('#context')?.value||'';if(submitted(id)){pickerTarget=id;render();revealPickerStatus();return}start(id)});
 document.querySelectorAll('[data-no-work]').forEach(b=>b.onclick=()=>showDialog('<h2 id="modal-title">ไม่ได้ร่วมงานในรอบนี้?</h2><p class="muted">ยืนยันเฉพาะกรณีที่ไม่ได้ประสานงานจริง จะไม่ให้คะแนนและไม่คิดเป็น 0</p><button id="confirm-no-work" class="secondary">ยืนยันไม่ได้ร่วมงาน</button>',d=>d.querySelector('#confirm-no-work').onclick=()=>{db.notWorked.push(b.dataset.noWork);delete db.drafts[b.dataset.noWork];save();d.close();render()}));
 document.querySelectorAll('[data-score]').forEach(b=>b.onclick=()=>{collect();const [i,n]=b.dataset.score.split(':').map(Number);form.scores[i]=n;render();if(n<=3)$('#reason-'+i)?.focus({preventScroll:true})});
 $('#save-draft')?.addEventListener('click',()=>void saveDraft());
 $('#change-target')?.addEventListener('click',()=>go('rate'));
 $('#review-form')?.addEventListener('click',()=>{collect();errors=validateForm();if(!errors.length)stage='review';render();$('#form-errors')?.focus()});
 $('#edit-form')?.addEventListener('click',()=>{stage='edit';render()});
 $('#submit-form')?.addEventListener('click',async()=>{
  if(Scores.sending())return;
  errors=validateForm();if(errors.length){render();return}
  const identity=GlowLogin.profile()?.id,submittedForm=form,target=form.target,button=$('#submit-form');button.disabled=true;button.textContent='กำลังส่ง…';
  try{
   await Scores.submit({target_id:target,round:form.round||Scores.round(),scores:[...form.scores],reasons:[...form.reasons],context:form.context,timelines:form.timelines,evidence:form.evidence},person(target));
   if(!GlowLogin.active()||GlowLogin.profile()?.id!==identity)return;
   delete db.drafts[target];save();
   if(form!==submittedForm){toast('บันทึกผลประเมินครบ 3 ด้านแล้ว');return;}
   form=null;render();
   showDialog('<h2 id="modal-title">ขอบคุณสำหรับการประเมินนะคะ</h2><p>บันทึกผลประเมินครบ 3 ด้านแล้ว</p>'+'<div class="form-actions"><button class="primary" id="next-person">ประเมินคนถัดไป</button><button class="secondary" id="view-sent-history">ดูประวัติการประเมิน</button><button class="ghost" id="back-home">กลับหน้าหลัก</button></div>',d=>{d.querySelector('#next-person').onclick=()=>{d.close();go('rate')};d.querySelector('#view-sent-history').onclick=()=>{d.close();go('results')};d.querySelector('#back-home').onclick=()=>{d.close();go('home')}});
  }catch(error){
   if(!GlowLogin.active()||GlowLogin.profile()?.id!==identity)return;
   if(form!==submittedForm){toast(error.message);return;}
   db.drafts[target]=structuredClone(form);save();
   errors=[error.message||'ยังยืนยันการบันทึกไม่ได้ กรุณาลองส่งอีกครั้ง'];render();$('#form-errors')?.focus();
  }
 });
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render()});
 document.querySelectorAll('[data-history-round]').forEach(b=>b.onclick=()=>{historyRound=b.dataset.historyRound;render();document.querySelector('[data-history-round="'+historyRound+'"]')?.focus()});
 $('#rocket-demo')?.addEventListener('click',showRocket);
 $('#queue-filter')?.addEventListener('change',e=>{queueFilter=e.target.value;render()});
 document.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>{
  if(role!=='hr'||db.round!=='review')return;const [id,iRaw,decision]=b.dataset.review.split(':'),i=Number(iRaw),r=db.records.find(x=>x.id===id);if(!r||r.decisions[i]!=='pending'||!L.eligibleRows(currentRows()).includes(r))return;
  showDialog(`<h2 id="modal-title">${decision==='approved'?'Approve':'Silent Reject'} · ${L.dimensions[i]}</h2><p>${esc(person(r.target).name)} · ${r.scores[i]} ดาว</p><div class="field"><label for="review-note">สรุปข้อเท็จจริงที่ตรวจสอบ / เหตุผลการตัดสินใจ *</label><textarea id="review-note" maxlength="500" placeholder="บันทึกเฉพาะ HR ไม่แสดงต่อพนักงาน"></textarea></div><p class="muted">${decision==='rejected'?'ไม่นำคะแนนด้านนี้ไปคำนวณ ไม่แจ้งทั้งผู้ประเมินและผู้รับ':'อนุมัติเฉพาะคะแนนด้านนี้ ให้นำไปคำนวณหลังจบการตรวจสอบ'}</p><button class="primary" id="confirm-review">ยืนยัน ${decision==='approved'?'Approve':'Reject'}</button>`,d=>d.querySelector('#confirm-review').onclick=()=>{const note=d.querySelector('#review-note').value.trim();if(!note){d.querySelector('#review-note').focus();toast('กรุณาบันทึกผลตรวจสอบก่อนยืนยัน');return}if(role!=='hr'||db.round!=='review'||r.decisions[i]!=='pending')return;const old=structuredClone(db);r.decisions[i]=decision;audit((decision==='approved'?'Approve':'Reject')+' '+r.id+' / '+L.dimensions[i],note);if(!save()){db=old;return}d.close();render();toast('บันทึกผลตรวจสอบแล้ว')});
 });
 $('#analytics-round')?.addEventListener('change',e=>{analyticsRound=e.target.value;render()});
 document.querySelectorAll('[data-dept]').forEach(b=>b.onclick=()=>openDrill(b.dataset.dept));
 $('#sla-days')?.addEventListener('change',e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=30){db.reviewDays=n;save()}else{e.target.value=db.reviewDays;toast('SLA ต้องอยู่ระหว่าง 1–30 วัน')}});
 $('#close-round')?.addEventListener('click',()=>{if(role!=='hr'||db.round!=='open')return;const keep=L.eligibleRows(currentRows()),drop=currentRows().length-keep.length;showDialog(`<h2 id="modal-title">ปิดรอบเดือนตุลาคม?</h2><p>จะตัด ${drop} คำตอบที่มีผู้ประเมินไม่ครบ 3 คน และเปิดให้ HR ตรวจสอบคะแนน 1–3 ดาว</p><p class="muted">ประวัติการส่งยังแสดงว่าเคยประเมินใคร โดยไม่เก็บคะแนนหรือเหตุผลที่ตัดออกในประวัติ</p><button class="primary" id="confirm-close">ยืนยันปิดรอบ</button>`,d=>d.querySelector('#confirm-close').onclick=()=>{const old=structuredClone(db);db.records=db.records.filter(r=>r.round!==ROUND||keep.includes(r));db.discarded=drop;db.drafts={};db.round='review';db.closedAt=new Date().toISOString();audit('ปิดรอบและตัดคำตอบไม่ครบเกณฑ์ '+drop+' รายการ');if(!save()){db=old;return}d.close();go('queue')})});
 $('#release-round')?.addEventListener('click',()=>{if(role!=='hr'||db.round!=='review'||!L.canRelease(currentRows())){toast('ยังมีรายการรอตรวจสอบ');return}showDialog('<h2 id="modal-title">เผยแพร่ผลพร้อมกัน?</h2><p>เปิดให้พนักงานดูเฉพาะคะแนนของตัวเองที่ผ่านเกณฑ์รายด้าน ข้อมูลไม่เพียงพอจะแสดงเป็นขีด</p><button class="primary" id="confirm-release">ยืนยันเผยแพร่</button>',d=>d.querySelector('#confirm-release').onclick=()=>{if(role!=='hr'||db.round!=='review'||!L.canRelease(currentRows()))return;const old=structuredClone(db);db.round='released';db.releasedAt=new Date().toISOString();audit('เผยแพร่ผลรอบ ต.ค. 2569');if(!save()){db=old;return}d.close();render();toast('เผยแพร่ผลที่ผ่านเกณฑ์พร้อมกันแล้ว')})});
 $('#save-actions')?.addEventListener('click',()=>{db.actions.forEach(a=>{a.status=$(`[data-action-status="${a.id}"]`).value;a.outcome=$(`[data-outcome="${a.id}"]`).value});save();toast('บันทึกการติดตามแล้ว')});
}
GlowLogin.onExpired(reason=>signOut(reason));
Scores.configure({render:()=>{if(form&&stage==='edit')collect();if(GlowLogin.active())render();},data:data=>{if(data.round_state)db.round=data.round_state;}});
const refreshScoresWhenVisible=()=>{if(!GlowLogin.active()||document.visibilityState!=='visible'||!GlowLogin.checkSession())return;if(page!=='rate'&&!Scores.sending()&&!Scores.refreshing())void Scores.load({quiet:true});if(role==='hr'&&page==='hr')Scores.refreshDashboard();};
document.addEventListener('visibilitychange',refreshScoresWhenVisible);
window.addEventListener?.('focus',refreshScoresWhenVisible);
if(typeof setInterval==='function')setInterval(refreshScoresWhenVisible,15000);

render();
function showRocket(){
 document.querySelector('#rocket-celebration')?.remove();
 const dialog=document.createElement('dialog');dialog.id='rocket-celebration';dialog.setAttribute('aria-labelledby','rocket-title');
 const bursts=Array.from({length:5},(_,b)=>`<span class="depth-burst burst-${b}" aria-hidden="true">${Array.from({length:12},(_,i)=>`<i style="--ray:${i*30}deg"></i>`).join('')}</span>`).join('');
 dialog.innerHTML=`<div class="rocket-scene"><div class="depth-stage"><div class="depth-rocket"><img src="assets/rocket-flight.png" alt="น้องดาวขี่จรวดจากระยะไกลเข้ามาด้านหน้า"></div>${bursts}</div><h2 id="rocket-title">5 ดาวเต็ม! เก่งมากเลย ✨</h2><p>ทุกความตั้งใจของคุณ มีคนมองเห็นนะ</p><span class="pill">ตัวอย่างผล 5 ดาว · ข้อมูลสมมติ</span><div style="margin-top:22px"><button class="primary" autofocus>ดูผลของฉัน →</button></div></div>`;
 document.body.append(dialog);dialog.showModal();
 let timer;const dismiss=()=>{clearTimeout(timer);dialog.close();dialog.remove();};
 dialog.querySelector('button').onclick=dismiss;dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
 if(!reduced)timer=setTimeout(dismiss,7000);
}

// A short decorative star trail on deliberate button taps, including the login screen.
document.addEventListener('click',e=>{
 const button=e.target.closest?.('button');if(!button||button.disabled||reduced)return;
 const box=button.getBoundingClientRect();const x=e.detail?e.clientX:box.left+box.width/2,y=e.detail?e.clientY:box.top+box.height/2;
 const colors=['#e8b352','#c17b9c','#8780c7','#70a7a2'];
 for(let i=0;i<5;i++){const star=document.createElement('span');star.className='tap-star';star.textContent='✦';star.setAttribute('aria-hidden','true');
 const angle=(i*72-110)*Math.PI/180,reach=26+(i%2)*15;
 star.style.cssText=`left:${x}px;top:${y}px;color:${colors[i%4]};--sx:${Math.cos(angle)*reach}px;--sy:${Math.sin(angle)*reach-12}px;--spin:${i%2?40:-35}deg;font-size:${10+i%3*3}px`;
 document.body.append(star);star.addEventListener('animationend',()=>star.remove(),{once:true});setTimeout(()=>star.remove(),900);
 }
},true);

