// A successful submission requires a Base receipt. Drafts use a separate account-scoped store.
(function(root){
 let state={status:'idle',data:null,error:'',code:''},generation=0,sequence=0,sending=false,refreshing=false,confirmedHistory=[],hooks={};
 let reviewDepartment='',reviewTab='pending',returnPopupShown=false;
 let dashboard={status:'idle',data:null,round:'',error:''};
 const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const dimensionLabel=name=>name==='การสื่อสาร'?'การสื่อสารและมนุษยสัมพันธ์':name;
 const active=()=>root.GlowLogin.active(),admin=()=>root.GlowLogin.profile()?.role==='admin';
 const emit=()=>hooks.render?.();
 const numeric=v=>v===null||(typeof v==='number'&&Number.isFinite(v)&&v>=1&&v<=5);
 const validRound=r=>typeof r==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(r);
 const validCount=n=>Number.isInteger(n)&&n>=0;
 const validSummary=r=>r&&numeric(r.overall)&&Array.isArray(r.dims)&&r.dims.length===3&&r.dims.every(d=>numeric(d.mean));
 const validHistoryAnswers=answers=>Array.isArray(answers)&&answers.length===3&&new Set(answers.map(a=>a.dimension)).size===3&&answers.every(a=>['ความเร็ว','ความถูกต้อง','การสื่อสาร'].includes(a.dimension)&&Number.isInteger(a.score)&&a.score>=1&&a.score<=5&&typeof a.reason==='string');
 const validHistory=h=>h&&typeof h.target==='string'&&typeof h.name==='string'&&typeof h.department==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(h.round)&&Number.isFinite(Date.parse(h.created))&&(h.answers===undefined||validHistoryAnswers(h.answers))&&(h.context===undefined||typeof h.context==='string');
 const validFeedback=f=>f&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(f.round)&&Number.isFinite(Date.parse(f.created))&&Array.isArray(f.answers)&&f.answers.length>0&&f.answers.length<=3&&new Set(f.answers.map(a=>a.dimension)).size===f.answers.length&&f.answers.every(a=>['ความเร็ว','ความถูกต้อง','การสื่อสาร'].includes(a.dimension)&&Number.isInteger(a.score)&&a.score>=1&&a.score<=5);
 function history(){
  if(!active())return [];
  const merged=new Map();
  for(const h of [...confirmedHistory,...(state.data?.history||[])]){const key=h.round+'|'+h.target,previous=merged.get(key);merged.set(key,{...previous,...h,answers:h.answers??previous?.answers,context:h.context??previous?.context});}
  return [...merged.values()];
 }
 function reset(){reviewDepartment='';reviewTab='pending';returnPopupShown=false;generation++;sequence++;state={status:'idle',data:null,error:'',code:''};dashboard={status:'idle',data:null,round:'',error:''};sending=false;refreshing=false;confirmedHistory=[];}
 function ready(){return state.status==='ready'&&!state.data.setup_required&&state.data.storage_private!==false;}
 function round(){return state.data?.round||'2026-10';}
 function dateLabel(value){return new Date(value).toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric'});}
 function monthLabel(value){return new Date(value+'-01T12:00:00Z').toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok',month:'short',year:'numeric'});}
 function greeting(){
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
  const text=hour<5||hour>=23?'ยังไม่นอนอีกเหรอ':hour<11?'อรุณสวัสดิ์':hour<14?'สวัสดีตอนเที่ยง':hour<17?'สวัสดีตอนบ่าย':hour<18?'สวัสดีตอนเย็น':hour<20?'ได้เวลาเลิกงานแล้ว กลับบ้านกัน':'วันนี้เหนื่อยไหม';
  const nickname=String(root.GlowLogin.profile()?.nickname||'').trim();
  return e(text+(nickname?' '+nickname:''));
 }
 async function load({quiet=false}={}){
  if(!active()||(quiet&&refreshing))return;
  const g=generation,s=++sequence,background=quiet&&state.status==='ready';refreshing=true;
  if(!background){state={...state,status:'loading',error:'',code:''};emit();}
  try{
   const data=await root.GlowLogin.request(admin()?'/hr/state':'/me/state');
   if(g!==generation||s!==sequence||!active())return;
   if(typeof data.round!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(data.round)||!data.policy||!Number.isInteger(data.policy.minimum_raters))throw Error('ข้อมูลรอบประเมินไม่ถูกต้อง');
   if(admin()){
    if(!Array.isArray(data.reviews)||data.reviews.some(r=>typeof r.record_id!=='string'||!Number.isInteger(r.score)||r.score<1||r.score>5||typeof r.reason!=='string')||typeof data.setup_required!=='boolean'||typeof data.storage_private!=='boolean')throw Error('ข้อมูล HR ไม่ถูกต้อง');
   }else if(!Array.isArray(data.history)||data.history.some(h=>!validHistory(h))||(data.feedback!==undefined&&(!Array.isArray(data.feedback)||data.feedback.some(f=>!validFeedback(f))))||!Array.isArray(data.notifications)||data.notifications.some(n=>!Number.isInteger(n.count)||n.count<1||!Number.isFinite(Date.parse(n.created)))||!validSummary(data.summary)||!validSummary(data.previous)||!Number.isInteger(data.summary.received)||data.summary.received<0)throw Error('ข้อมูลคะแนนไม่ถูกต้อง');
   state={status:'ready',data,error:'',code:''};hooks.data?.(data);
  }catch(error){if(g!==generation||s!==sequence||!active())return;state={...state,status:background?'ready':'error',error:error.message||'โหลดคะแนนไม่สำเร็จ',code:error.code||'score_error'};}
  finally{if(g===generation&&s===sequence)refreshing=false;}
  emit();
  if(state.status==='ready'&&!admin()&&returnedCount()>0&&!returnPopupShown){returnPopupShown=true;hooks.returnedPopup?.();}
 }
 function notice(){
  if(state.status==='idle'||state.status==='loading')return '<p class="muted" role="status">กำลังโหลดคะแนน…</p>';
  if(state.status==='error'){
   if(admin())return '<div class="error" role="alert">'+e(state.error)+'</div><button class="secondary" data-score-reload type="button">ตรวจการเชื่อมต่ออีกครั้ง</button>';
   return '';
  }
  return '';
 }
 function compatibleAssessment(body,returnedIndices){
  if(state.data?.combined_reason===true)return body;
  // Legacy Workers require a nonempty timeline, even when the employee has no date.
  // Record that absence explicitly; never infer or invent an incident date.
  const timelines=[0,1,2].map(i=>body.timelines?.[i]||((returnedIndices?returnedIndices.has(i):body.scores[i]<=3)?'ไม่ได้ระบุวันที่แยก (รายละเอียดอยู่ในเหตุผล)':''));
  return {...body,timelines};
 }
 async function submit(body,recipient){
  if(sending)throw Error('กำลังส่งการประเมิน กรุณารอสักครู่');
  const g=generation;sending=true;
  try{
   if(!ready())await load();
   if(g!==generation||!active())throw Object.assign(Error('บัญชีที่ใช้งานเปลี่ยนแล้ว'),{code:'session_changed'});
   if(!ready())throw Object.assign(Error('ยังส่งไม่สำเร็จ กรุณาลองอีกครั้ง'),{code:state.code||'score_unavailable'});
   const receipt=await root.GlowLogin.request('/assessments',{method:'POST',body:compatibleAssessment(body)});
   if(g!==generation||!active())throw Object.assign(Error('บัญชีที่ใช้งานเปลี่ยนแล้ว'),{code:'session_changed'});
   if(receipt.persisted!==true||receipt.answers!==3||typeof receipt.assessment_id!=='string')throw Error('ยังยืนยันการบันทึกครบ 3 ด้านไม่ได้ กรุณาลองส่งอีกครั้ง');
   // Use the submitted answers only when Base confirms all three answers were saved.
   const entry=receipt.history_entry||(recipient&&{target:body.target_id,round:body.round,name:recipient.name,department:recipient.dept,created:receipt.created});
   if(validHistory(entry)&&entry.target===body.target_id&&entry.round===body.round){
    const answers=['ความเร็ว','ความถูกต้อง','การสื่อสาร'].map((dimension,i)=>({dimension,score:body.scores?.[i],reason:String(body.reasons?.[i]||'').trim()}));
    confirmedHistory.push({...entry,...(!entry.answers&&validHistoryAnswers(answers)?{answers,context:String(body.context||'').trim()}: {})});
   }
   await load();return receipt;
  }catch(error){
   if(['score_setup_required','score_field_type','score_configuration_missing','score_storage_not_private','score_api_missing','configuration_missing','invalid_score_configuration'].includes(error.code))throw Object.assign(Error('ยังส่งไม่สำเร็จ กรุณาลองอีกครั้ง'),{code:error.code});
   throw error;
  }finally{if(g===generation)sending=false;}
 }
 function setupNotice(){
  if(state.status!=='ready')return notice();
  const d=state.data,missing=Array.isArray(d.missing)?d.missing:[],invalid=Array.isArray(d.invalid_fields)?d.invalid_fields:[];let out='';
  if(!d.storage_private)out+='<div class="error">ก่อนเก็บคะแนนจริง ให้จำกัดลิงก์ Base เป็นเฉพาะผู้มีสิทธิ์ แล้วตั้ง SCORE_STORAGE_PRIVATE เป็น true ใน Worker ระบบจะยังไม่รับผลประเมินจนกว่าจะตั้งค่านี้</div>';
  if(d.setup_required)out+='<section class="card"><h2>เตรียมตารางคะแนนใน Base</h2>'+(d.score_table_id?'<p>รหัสตาราง <code>'+e(d.score_table_id)+'</code></p>':'')+(missing.length?'<h3>คอลัมน์ที่ยังขาด ('+missing.length+')</h3><ul>'+missing.map(name=>'<li>'+e(name)+'</li>').join('')+'</ul>':'')+(invalid.length?'<div class="error"><p>กรุณาตรวจชนิดข้อมูลของคอลัมน์เหล่านี้ใน Base</p><ul>'+invalid.map(name=>'<li>'+e(name)+'</li>').join('')+'</ul></div>':'<p class="muted">เพิ่มคอลัมน์ที่ระบบต้องใช้บันทึกผลประเมิน</p><button class="primary" id="setup-live-scores" type="button">เตรียมตารางคะแนน</button>')+'</section>';
  return out;
 }
 function feedbackView(){
  if(state.status!=='ready'||!Array.isArray(state.data?.feedback))return '';
  const minimum=Math.max(3,state.data.summary.minimum_raters||0,state.data.policy.minimum_raters);
  const items=state.data.feedback.filter(f=>f.round===round());
  if(items.length<minimum)return '';
  // Older Workers also return one entry per rater and round, but send scores before the gate.
  const counts=new Map();
  for(const {answers} of items)for(const {dimension} of answers)counts.set(dimension,(counts.get(dimension)||0)+1);
  const visible=items.map(f=>({...f,answers:f.answers.filter(a=>counts.get(a.dimension)>=minimum)})).filter(f=>f.answers.length);
  if(!visible.length)return '';
  return '<section class="card received-feedback"><div class="row"><h2>ฟีดแบ็กที่ได้รับ</h2><span class="pill">'+e(monthLabel(round()))+'</span></div><div class="received-feedback-list">'+visible.map(f=>'<article class="received-feedback-item"><p class="muted">'+e(dateLabel(f.created))+'</p><div class="received-feedback-scores">'+f.answers.map(a=>'<div><span>'+e(dimensionLabel(a.dimension))+'</span><strong><span aria-hidden="true">★</span> '+a.score+' / 5</strong></div>').join('')+'</div></article>').join('')+'</div></section>';
 }
 function home(ui){
  const d=state.data,r=d?.summary,p=d?.previous,usable=state.status==='ready',score=usable?r.overall:null;
  const empty=!usable?'รอแสดงผลประเมิน':r.state==='no_evaluations'?'ยังไม่ได้รับการประเมิน':r.state==='insufficient_data'?'ได้รับการประเมินแล้ว · รอข้อมูลครบเกณฑ์':'รอ HR ตรวจสอบ';
  const detail=!usable?'':r.state==='no_evaluations'?'เมื่อมีผลประเมินที่ผ่านเกณฑ์ คะแนนเฉลี่ยจะแสดงที่นี่':r.state==='insufficient_data'?'คะแนนแต่ละด้านต้องมีผู้ประเมินอย่างน้อย '+(r.minimum_raters||d.policy.minimum_raters)+' คน':'คะแนนที่ผ่านการตรวจสอบและครบเกณฑ์จะนำมาคำนวณ';
  const comparison=(label,value)=>'<div class="comparison-row"><div class="row"><span>'+e(label)+'</span><strong>'+(value===null?'—':Number(value).toFixed(1)+' / 5')+'</strong></div><div class="bar"><span style="width:'+(value===null?0:Number(value)/5*100)+'%"></span></div></div>';
  const delta=score!==null&&p?.overall!==null&&p?.overall!==undefined?score-p.overall:null;
  return ui.head(greeting(),'ทุกความคิดเห็น ช่วยให้เราเติบโตไปด้วยกัน','',false)+feedbackView()+'<div class="employee-home-layout"><section class="card score-home-card score-home-card-featured"><div class="row"><div><p class="eyebrow">คะแนนที่ผ่านเกณฑ์และการตรวจสอบ</p><h2>คะแนนเฉลี่ยของฉัน</h2></div>'+ui.mascot(score===null?3:Math.round(score)).replace('mascot-aura ','mascot-aura score-home-mascot ')+'</div>'+notice()+(score===null?'<div class="score-pending"><strong>'+e(empty)+'</strong><p class="muted">'+e(detail)+'</p></div>':'<div class="score-home-value">'+score.toFixed(1)+'<span> / 5</span></div><p class="muted">ค่าเฉลี่ยจากผู้ประเมินที่ไม่ระบุตัวตน</p>')+(usable&&r.received?ui.bars(r):'')+'</section><div class="employee-home-support"><section class="card hero"><div class="copy"><div class="eyebrow">CUBIC CONNECT · PEOPLE & CULTURE</div><h2><span class="hero-line-one">ฟังกันมากขึ้น</span><br><span class="hero-line-two">เข้าใจกันมากขึ้น</span></h2><p class="muted">ประเมินคนที่ได้ร่วมงานจริง<br>เลือกแผนก ผู้ร่วมงาน และโปรเจกต์ในขั้นตอนถัดไป</p><button class="primary" data-nav="rate" '+(d?.round_state&&d.round_state!=='open'?'disabled':'')+'>เริ่มประเมินผู้ร่วมงาน</button></div>'+ui.mascot(4,'mascot')+'</section><section class="card month-comparison"><div class="row"><h2>เทียบกับเดือนก่อน</h2><span class="pill">'+e(monthLabel(round()))+'</span></div><div class="comparison-chart">'+comparison(p?monthLabel(p.round):'เดือนก่อน',usable?p.overall:null)+comparison(monthLabel(round()),score)+'</div><p class="comparison-delta">'+(delta===null?'แสดงแนวโน้มเมื่อทั้งสองเดือนมีคะแนนครบเกณฑ์':delta>0?'เพิ่มขึ้น '+delta.toFixed(1)+' คะแนน':delta<0?'ลดลง '+Math.abs(delta).toFixed(1)+' คะแนน':'เท่ากับเดือนก่อน')+'</p></section></div></div>';
 }
 function pendingCount(){
  return admin()&&state.data?.round_state!=='released'
   ? (state.data?.reviews||[]).filter(r=>['รอ HR ตรวจสอบ','ผ่านอัตโนมัติ'].includes(r.status)).length : 0;
 }
 async function loadDashboard(selected='',quiet=false){
  if(!active()||!admin())return;
  const g=generation,previous=dashboard.data;
  const loading=dashboard={status:'loading',data:previous,round:selected,error:'',lastLoad:Date.now()};
  if(!quiet)emit();
  try{
   const data=await root.GlowLogin.request('/hr/heatmap'+(selected?'?round='+encodeURIComponent(selected):''));
   if(g!==generation||dashboard!==loading||!active())return;
   const ranked=row=>row&&typeof row.department==='string'&&row.overall!==null&&numeric(row.overall)&&validCount(row.raters)&&row.raters>0;
   if(!validRound(data.round)||(selected&&data.round!==selected)||!Array.isArray(data.rounds)||!data.rounds.every(validRound)||
      !Array.isArray(data.dimensions)||data.dimensions.length!==3||data.dimensions.some(name=>typeof name!=='string')||
      !Array.isArray(data.rows)||data.rows.some(row=>!row||typeof row.department!=='string'||!Array.isArray(row.means)||row.means.length!==3||!row.means.every(numeric))||
      !validCount(data.counts?.raters)||!validCount(data.counts?.recipients)||
      !Array.isArray(data.rankings?.people)||!data.rankings.people.every(row=>ranked(row)&&typeof row.name==='string')||
      !Array.isArray(data.rankings?.departments)||!data.rankings.departments.every(ranked)){
    throw Error('ข้อมูลแดชบอร์ดไม่ถูกต้อง');
   }
   data.rounds=[...new Set([...(previous?.rounds||[]),...data.rounds])].sort().reverse();
   dashboard={...loading,status:'ready',data,round:data.round};
  }catch(error){
   if(g!==generation||dashboard!==loading||!active())return;
   dashboard={...loading,status:quiet&&previous?'ready':'error',error:error.message};
  }
  emit();
 }
 function refreshDashboard(){
  if(!ready()||state.data.dashboard_available!==true||dashboard.status==='loading')return;
  if(Date.now()-(dashboard.lastLoad||0)>=60000)void loadDashboard(dashboard.round,dashboard.status==='ready');
 }
 function detailButton(label,kind,key='',dimension){
  const index=dimension===undefined?'':` data-detail-dimension="${e(dimensionLabel(dimension))}"`;
  return `<button type="button" class="dashboard-detail-link" data-dashboard-detail="${kind}" data-detail-key="${e(key)}"${index}>${label}</button>`;
 }
 function heatmapView(data){
  const table=data.rows.length?`<div class="heatmap-table-wrap"><table class="heatmap-table">
   <caption class="sr-only">คะแนนเฉลี่ยตามแผนกผู้รับและด้านที่ประเมิน</caption>
   <thead><tr><th scope="col">แผนกผู้รับ</th>${data.dimensions.map(name=>`<th scope="col">${e(dimensionLabel(name))}</th>`).join('')}</tr></thead>
   <tbody>${data.rows.map(row=>`<tr><th scope="row">${data.details_available?detailButton(e(row.department),'department',row.department):e(row.department)}</th>${row.means.map((mean,i)=>mean===null
    ? `<td class="heatmap-empty" aria-label="ยังไม่มีคะแนนที่ใช้คำนวณ">${data.details_available?detailButton('ดูข้อมูล','department',row.department,i):'—'}</td>`
    : `<td class="heatmap-value heatmap-band-${Math.floor(mean)}">${data.details_available?detailButton(mean.toFixed(2),'department',row.department,i):mean.toFixed(2)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`:'<p class="muted">ยังไม่มีผลประเมินในรอบนี้</p>';
  return `<section class="card hr-heatmap" aria-labelledby="dashboard-heatmap-title">
   <h2 id="dashboard-heatmap-title">Heatmap</h2><p class="muted">คะแนนเฉลี่ยรายด้านตามแผนกของผู้ถูกประเมิน</p>
   ${table}
   <div class="heatmap-legend" role="group" aria-label="ความหมายของสี">
    <p>ความหมายของสี</p>
    <ul>
     ${['1.00–1.99','2.00–2.99','3.00–3.99','4.00–4.99','5.00'].map((range,i)=>`<li><span class="heatmap-swatch heatmap-band-${i+1}" aria-hidden="true"></span>${range}</li>`).join('')}
     <li><span class="heatmap-swatch heatmap-empty" aria-hidden="true">—</span>ยังไม่มีคะแนนที่ใช้คำนวณ</li>
    </ul>
   </div>
  </section>`;
 }
 function rankingView(rows,byPerson,details){
  const title=byPerson?'อันดับบุคคล':'อันดับแผนก',id=byPerson?'person-ranking':'department-ranking';
  let rank=0,lastScore=null;
  const body=rows.map((row,i)=>{
   if(row.overall!==lastScore)rank=i+1;
   lastScore=row.overall;
   return `<tr><td class="rank-number">${rank}</td>
    <th scope="row">${details?detailButton(e(byPerson?row.name:row.department),byPerson?'person':'department',byPerson?row.target:row.department):e(byPerson?row.name:row.department)}${byPerson&&row.department?`<small>${e(row.department)}</small>`:''}</th>
    <td class="rank-score">${row.overall.toFixed(2)}</td><td class="rank-raters">${row.raters.toLocaleString('th-TH')}</td></tr>`;
  }).join('');
  return `<section class="card dashboard-ranking" aria-labelledby="${id}">
   <h2 id="${id}">${title}</h2>
   ${rows.length?`<div class="ranking-table-wrap"><table class="ranking-table">
    <thead><tr><th scope="col">อันดับ</th><th scope="col">${byPerson?'ผู้ถูกประเมิน':'แผนก'}</th><th scope="col">คะแนน / 5</th><th scope="col">ผู้ประเมิน</th></tr></thead>
    <tbody>${body}</tbody></table></div>`:'<p class="muted">ยังไม่มีคะแนนครบทั้ง 3 ด้านในรอบนี้</p>'}
  </section>`;
 }
 function dashboardView(ui){
  if(!ready())return setupNotice();
  if(state.data.dashboard_available!==true)return '<section class="card"><p class="muted">เผยแพร่ Worker รุ่น scores-v3 เพื่อเปิดแดชบอร์ด HR</p></section>';
  const data=dashboard.data,selected=dashboard.round||round();
  const months=[...new Set([round(),...(data?.rounds||[])])].sort();
  const summary=dashboard.status==='ready'?`
   <div class="dashboard-counts" role="group" aria-label="จำนวนคนไม่ซ้ำในรอบที่เลือก">
    <section class="card dashboard-count"><h2>ผู้ส่งการประเมิน</h2><p><strong>${data.counts.raters.toLocaleString('th-TH')}</strong> คน</p>${data.details_available?detailButton('ดูรายการที่ส่ง','raters'):''}</section>
    <section class="card dashboard-count"><h2>ผู้ถูกประเมิน</h2><p><strong>${data.counts.recipients.toLocaleString('th-TH')}</strong> คน</p>${data.details_available?detailButton('ดูรายชื่อและคะแนน','recipients'):''}</section>
   </div>
   ${heatmapView(data)}
   <div class="dashboard-rankings">${rankingView(data.rankings.people,true,data.details_available)}${rankingView(data.rankings.departments,false,data.details_available)}</div>`
   : dashboard.status==='error'?'<p class="error" role="alert">'+e(dashboard.error)+'</p>':'<p class="muted" role="status">กำลังโหลดแดชบอร์ด…</p>';
  return `<div class="hr-dashboard">
   <div class="card dashboard-toolbar">
    <div class="field history-filter" id="dashboard-round">${ui.monthButtons(months,selected,{labelId:'dashboard-round-label',attribute:'data-dashboard-round'})}</div>
    ${data?.details_available?'<button class="secondary" id="export-dashboard" type="button">ดาวน์โหลด Excel</button>':''}
    ${dashboard.status==='error'?'<button class="secondary" id="refresh-dashboard" type="button">ลองอีกครั้ง</button>':''}
   </div>
   ${summary}
  </div>`;
 }
 async function requestReport(scope){
  const result=await root.GlowLogin.request('/hr/dashboard-details?round='+encodeURIComponent(scope));
  if(result.scope!==scope||!Array.isArray(result.reports))throw Error('ข้อมูลรายงานไม่ถูกต้อง');
  return result.reports;
 }
 function assessmentDetails(reports,kind,key,dimension){
  const answers=reports[0]?.submissions||[];
  const groups=new Map();
  for(const a of answers){
   if(kind==='person'&&a.target!==key||kind==='department'&&a.department!==key)continue;
   const groupKey=kind==='raters'?a.rater:a.target;
   if(!groups.has(groupKey))groups.set(groupKey,[]);
   groups.get(groupKey).push(a);
  }
  if(!groups.size)return '<p class="muted">ยังไม่มีข้อมูลในรอบนี้</p>';
  return [...groups.values()].map(entries=>{
   const {name,department,rater}=entries.at(-1);
   return `<details class="dashboard-person-detail" ${groups.size===1?'open':''}>
    <summary>${kind==='raters'?e(rater):e(name)+(department?' · '+e(department):'')} <span class="muted"> · ${entries.length} แบบประเมิน</span></summary>
    ${entries.map(a=>`<article>
     <h3>${kind==='raters'?e(a.name)+' · '+e(a.department):e(a.rater)}</h3>
     <p class="muted">${e(dateLabel(a.created))}${a.context?' · '+e(a.context):''}</p>
     <ul>${a.answers.filter((_,i)=>dimension===undefined||i===Number(dimension)).map(answer=>`<li>
       <strong>${e(dimensionLabel(answer.dimension))} · ${e(answer.score)} / 5</strong> <span class="muted">· ${e(answer.status)}</span>
       ${answer.reason?`<p>${e(answer.reason)}</p>`:''}${answer.note?`<p>หมายเหตุ HR ${e(answer.note)}</p>`:''}
      </li>`).join('')}</ul>
    </article>`).join('')}
   </details>`;
  }).join('');
 }
 function openDashboardDetails(ui,button){
  const {dashboardDetail:kind,detailKey:key,detailDimension:dimension}=button.dataset;
  const selected=dashboard.data.round;
  const title=kind==='raters'?'ผู้ส่งการประเมิน':kind==='department'?key:'ผู้ถูกประเมิน';
  const dialog=ui.showDialog(`<h2 id="modal-title">${e(title)}</h2><p class="muted">${e(monthLabel(selected))}</p><div id="dashboard-detail-content" aria-live="polite">กำลังโหลดรายละเอียด…</div>`,null,'dashboard-dialog');
  const content=dialog.querySelector('#dashboard-detail-content');
  void requestReport(selected).then(reports=>{
   if(dialog.open&&active()&&admin())content.innerHTML=assessmentDetails(reports,kind,key,dimension);
  }).catch(error=>{if(dialog.open)content.textContent=error.message;});
 }
 function openDashboardExport(ui){
  const {round:selected,rounds}=dashboard.data;
  const months=[...new Set([selected,...rounds])].sort().reverse();
  ui.showDialog(`<h2 id="modal-title">ดาวน์โหลดรายงาน Excel</h2>
   <form id="dashboard-export-form"><div class="field"><label for="dashboard-export-round">ข้อมูลที่ต้องการ</label>
    <select id="dashboard-export-round">
     ${months.map(month=>`<option value="${month}" ${month===selected?'selected':''}>${e(monthLabel(month))}</option>`).join('')}
     <option value="all">ทุกรอบเดือน</option>
    </select></div>
    <p id="dashboard-export-error" role="alert" class="error" hidden></p>
    <button class="primary" type="submit">ดาวน์โหลด .xlsx</button>
   </form>`,dialog=>{
   const form=dialog.querySelector('#dashboard-export-form'),button=form.querySelector('button'),error=dialog.querySelector('#dashboard-export-error');
   form.onsubmit=async event=>{
    event.preventDefault();
    if(button.disabled)return;
    const scope=dialog.querySelector('#dashboard-export-round').value;
    button.disabled=true;error.hidden=true;
    try{
     const reports=await requestReport(scope);
     if(!dialog.open||!active()||!admin())return;
     const url=URL.createObjectURL(root.CubicExcel.report(reports));
     const link=document.createElement('a');
     link.href=url;link.download='CUBIC-CONNECT-HR-'+scope+'.xlsx';
     document.body.append(link);link.click();link.remove();
     setTimeout(()=>URL.revokeObjectURL(url),30000);
     dialog.close();
    }catch(err){if(dialog.open){error.textContent=err.message;error.hidden=false;}}
    finally{button.disabled=false;}
   };
  },'dashboard-dialog');
 }
 const bellIcon='<svg class="notice-bell" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>';
 const reviewTabs=[['pending','รอตรวจสอบ'],['returned','รอผู้ประเมินเพิ่มข้อมูล'],['resubmitted','ส่งข้อมูลเพิ่มแล้ว'],['reviewed','ตรวจสอบแล้ว']];
 function reviewStage(answer){return answer.status==='ส่งกลับเพื่อเพิ่มข้อมูล'?'returned':['รอ HR ตรวจสอบ','ผ่านอัตโนมัติ'].includes(answer.status)?answer.resubmitted?'resubmitted':'pending':'reviewed';}
 function reviewItems(){return state.data?.review_assessments??(state.data?.reviews||[]).map(({target,name,department,created,context,...answer})=>({target,name,department,created,context,answers:[answer]}));}
 function notificationCount(){return admin()?(state.data?.reviews||[]).filter(r=>['รอ HR ตรวจสอบ','ผ่านอัตโนมัติ','ส่งกลับเพื่อเพิ่มข้อมูล'].includes(r.status)).length:0;}
 function openReviewTab(tab){reviewTab=reviewTabs.some(([key])=>key===tab)?tab:'pending';reviewDepartment='';}
 async function openHrNotifications(ui){
  const g=generation;await load({quiet:true});if(g!==generation||!active()||!admin())return;
  const items=reviewItems(),rows=reviewTabs.slice(0,3).map(([key,label])=>({key,label,count:new Set(items.filter(a=>a.answers.some(r=>reviewStage(r)===key)).map(a=>a.target)).size})).filter(r=>r.count);
  const body=state.status==='error'?'<p>ยังตรวจสอบการแจ้งเตือนไม่ได้ กรุณาลองอีกครั้ง</p>':rows.length?rows.map(r=>`<button type="button" class="hr-notification-item" data-open-review-tab="${r.key}"><span>${e(r.label)}</span><strong>${r.count} คน</strong><span aria-hidden="true">→</span></button>`).join(''):'<p class="muted">ยังไม่มีรายการอัปเดต</p>';
  ui.showDialog(`<h2 id="modal-title" class="notification-title">${bellIcon}การแจ้งเตือน</h2>${body}<div class="notification-actions"><button type="button" class="danger" id="close-hr-notifications">ปิด</button></div>`,dialog=>{
   dialog.querySelector('#close-hr-notifications').onclick=()=>dialog.close();
   dialog.querySelectorAll('[data-open-review-tab]').forEach(button=>button.onclick=()=>{openReviewTab(button.dataset.openReviewTab);dialog.close();ui.openQueue();});
  },'notification-dialog',false);
 }
 function hrView(page,ui){
  if(page==='hr'&&state.status==='ready'&&state.data.hr_verified_only!==true)return '<section class="card"><h2>กำลังปรับการตรวจสอบข้อมูล</h2><p>ผู้ดูแลต้อง Deploy Worker รุ่น hr-review-returns ก่อนเปิดแดชบอร์ดที่ผ่านการตรวจสอบจาก HR</p></section>';
  if(page==='hr')return ui.head('แดชบอร์ด HR','','',false)+dashboardView(ui);
  const rows=state.data?.reviews||[];
  const allAssessments=reviewItems();
  const departments=[...new Set([...(state.data?.review_departments||[]),...allAssessments.map(a=>a.department).filter(Boolean)])];
  if(reviewDepartment&&!departments.includes(reviewDepartment))reviewDepartment='';
  const isPending=a=>a.answers.some(r=>['รอ HR ตรวจสอบ','ผ่านอัตโนมัติ'].includes(r.status));
  const pendingIn=dept=>new Set(allAssessments.filter(a=>(!dept||a.department===dept)&&isPending(a)).map(a=>a.target)).size;
  const assessments=allAssessments.filter(a=>!reviewDepartment||a.department===reviewDepartment);
  const pendingTargets=new Set(assessments.filter(isPending).map(a=>a.target));
  const people=reviewDepartment?{pending:pendingTargets.size,approved:new Set(assessments.filter(a=>!pendingTargets.has(a.target)&&!assessments.some(other=>other.target===a.target&&other.answers.some(r=>r.status==='ส่งกลับเพื่อเพิ่มข้อมูล'))&&a.answers.some(r=>r.status==='อนุมัติ')).map(a=>a.target)).size}:state.data?.review_people;
  const departmentPicker=`<section class="card hr-department-filter"><div class="field"><label for="hr-review-department">เลือกแผนก</label><select id="hr-review-department"><option value="">ทุกแผนก · รออนุมัติ ${pendingIn('')} คน</option>${departments.map(dept=>`<option value="${e(dept)}" ${reviewDepartment===dept?'selected':''}>${e(dept)} · รออนุมัติ ${pendingIn(dept)} คน</option>`).join('')}</select></div></section>`;
  const validCount=n=>Number.isSafeInteger(n)&&n>=0;
  const progress=validCount(people?.pending)&&validCount(people?.approved)
   ? `<section class="dashboard-counts" aria-label="ความคืบหน้าการอนุมัติรายคน">
       <div class="card dashboard-count"><h2>เหลือรออนุมัติ</h2><p><strong>${people.pending}</strong> คน</p></div>
       <div class="card dashboard-count"><h2>อนุมัติแล้ว</h2><p><strong>${people.approved}</strong> คน</p></div>
      </section><p class="muted">นับตามผู้ถูกประเมินในรอบ ${e(monthLabel(round()))} คนที่ยังมีคะแนนค้างจะอยู่ในกลุ่มรออนุมัติ</p>`
   : ready()?'<p class="muted">อัปเดต Worker เพื่อแสดงจำนวนผู้ถูกประเมินในคิวอนุมัติ</p>':'';
  const tabs=`<div class="hr-review-tabs" role="tablist" aria-label="สถานะการตรวจสอบ">${reviewTabs.map(([key,label])=>{const count=new Set(assessments.filter(a=>a.answers.some(r=>reviewStage(r)===key)).map(a=>a.target)).size;return `<button type="button" role="tab" id="review-tab-${key}" data-review-tab="${key}" aria-selected="${reviewTab===key}" aria-controls="hr-review-panel">${label}<span>${count} คน</span></button>`;}).join('')}</div>`;
  const filtered=assessments.map(a=>({...a,answers:a.answers.filter(r=>reviewStage(r)===reviewTab)})).filter(a=>a.answers.length);
  const ordered=[...filtered].sort((a,b)=>Date.parse(b.created)-Date.parse(a.created));
  const byPerson=new Map();
  for(const item of ordered){
   const key=item.target||Symbol();
   if(!byPerson.has(key))byPerson.set(key,[]);
   byPerson.get(key).push(item);
  }
  const order=['ความถูกต้อง','การสื่อสาร','ความเร็ว'];
  const queue=byPerson.size?`<div class="hr-review-list">${[...byPerson.values()].map(items=>{
   const {name,department,created}=items[0],multiple=items.length>1;
   return `<article class="card hr-review-card">
    <header><h2>${e(name)}${department?` <span class="muted">· ${e(department)}</span>`:''}</h2><p>${multiple?'วันที่ประเมินล่าสุด':'วันที่ประเมิน'} <time datetime="${e(created)}">${e(dateLabel(created))}</time></p></header>
    ${!multiple&&items[0].context?`<p class="muted">โปรเจกต์ ${e(items[0].context)}</p>`:''}
    ${order.map(dimension=>{
     const entries=items.flatMap(item=>item.answers.filter(r=>r.dimension===dimension).map(r=>({...r,created:item.created,context:item.context})));
     if(!entries.length)return '';
     return `<section class="hr-review-answer">
      <h3>${e(dimensionLabel(dimension))}</h3>
      ${entries.map(r=>`<div class="hr-review-entry">
       <div class="row"><p class="muted">${e(r.status)}</p><span class="pill rose">${r.score} / 5</span></div>
       ${multiple?`<p class="muted">วันที่ประเมิน <time datetime="${e(r.created)}">${e(dateLabel(r.created))}</time>${r.context?' · โปรเจกต์ '+e(r.context):''}</p>`:''}
       ${r.resubmitted?`<span class="pill green">ผู้ประเมินส่งข้อมูลเพิ่มแล้ว</span>${r.previous_request?`<p class="notice">ข้อมูลที่ HR ขอเพิ่ม: ${e(r.previous_request)}</p>`:''}${r.previous_reason?`<details><summary>สาเหตุที่แจ้งก่อนส่งกลับ</summary><blockquote>${e(r.previous_reason)}</blockquote></details>`:''}`:''}
       ${r.reason?`<blockquote>${e(r.reason)}</blockquote>`:''}${r.timeline?`<p>ช่วงวันที่ ${e(r.timeline)}</p>`:''}${r.evidence?`<ul class="evidence-list">${root.CubicEvidence.list(r.evidence)}</ul>`:''}
       ${['รอ HR ตรวจสอบ','ผ่านอัตโนมัติ'].includes(r.status)&&state.data.round_state!=='released'?`<div class="btn-group"><button type="button" class="secondary" data-live-review="${e(r.record_id)}" data-decision="approved">อนุมัติ</button><button type="button" class="danger" data-live-review="${e(r.record_id)}" data-decision="rejected">ไม่อนุมัติ</button></div>`:r.note?`<p class="muted">หมายเหตุ HR ${e(r.note)}</p>`:''}
      </div>`).join('')}
     </section>`;
    }).join('')}
   </article>`;
   }).join('')}</div>`:'<section class="card empty"><h3>ไม่มีรายการในสถานะนี้</h3></section>';
  return ui.head('อนุมัติคะแนน','ตรวจสอบคะแนนก่อนแสดงผล · เฉพาะ HR','',false)+setupNotice()+(ready()?departmentPicker:'')+progress+(ready()?tabs+`<div id="hr-review-panel" role="tabpanel" aria-labelledby="review-tab-${reviewTab}">${reviewTab==='returned'?'<p class="notice">ส่งคำขอให้ผู้ประเมินแล้ว กำลังรอข้อมูลเพิ่มเติม คะแนนเหล่านี้ยังไม่นำไปคำนวณ</p>':''}${queue}</div>`:'');
 }
 async function openNotifications(ui){
  const g=generation;
  await load({quiet:true});if(g!==generation||!active()||admin())return;
  const rows=state.status==='ready'?state.data?.notifications||[]:[],grouped={};
  for(const r of rows){const date=dateLabel(r.created);grouped[date]=(grouped[date]||0)+r.count;}
  const total=rows.reduce((sum,r)=>sum+r.count,0);
  const body=returnedNotice()+(state.status==='error'?'<p class="muted">การแจ้งเตือนจะแสดงที่นี่เมื่อพร้อม</p>':total?'<p class="muted">คุณได้รับฟีดแบ็ก '+total+' ชุดในช่วง 30 วันที่ผ่านมา</p>'+Object.entries(grouped).map(([day,count])=>'<div class="notification-item"><span>วันที่ส่ง '+e(day)+'</span><strong>ฟีดแบ็ก '+count+' ชุด</strong></div>').join(''):'<p class="muted">ยังไม่มีฟีดแบ็กใหม่ในช่วง 30 วันที่ผ่านมา</p>');
  if(state.status==='ready')try{localStorage.setItem(ui.notificationKey(),String(Date.now()));}catch{}
  ui.showDialog('<h2 id="modal-title" class="notification-title">'+bellIcon+'การแจ้งเตือน</h2>'+body+'<div class="notification-actions"><button class="danger" id="close-live-notifications" type="button">ปิด</button></div>',dialog=>{const returnedButton=dialog.querySelector('[data-open-return-details]');if(returnedButton)returnedButton.onclick=()=>openReturnedDetails(ui);dialog.querySelector('#close-live-notifications').onclick=()=>{dialog.close();emit();};},'notification-dialog',false);
 }
 function returnedCount(){return history().filter(h=>h.returns?.length).length;}
 function returnedNotice(){return returnedCount()?`<section class="card returned-notice"><h2 class="notification-title">${bellIcon}HR ขอข้อมูลเพิ่มเติม ${returnedCount()} รายการ</h2><p>HR ส่งคำขอให้เพิ่มรายละเอียด กรุณาเปิดดูสิ่งที่ต้องเพิ่มและทบทวนจากเหตุการณ์จริง</p><div class="returned-actions"><button class="primary" type="button" data-open-return-details="true">ดูรายละเอียดเพิ่มเติม</button></div></section>`:'';}
 function openReturnedPopup(ui){
  if(!active()||admin()||!returnedCount())return;
  ui.showDialog(`<h2 id="modal-title" class="notification-title">${bellIcon}HR ขอข้อมูลเพิ่มเติม</h2><p>คุณมีรายการที่ HR ส่งกลับให้เพิ่มรายละเอียด ${returnedCount()} รายการ</p><div class="returned-actions"><button type="button" class="primary" id="return-popup-details">ดูรายละเอียดเพิ่มเติม</button></div><div class="notification-actions"><button type="button" class="danger" id="return-popup-close">ปิด</button></div>`,dialog=>{
   dialog.querySelector('#return-popup-details').onclick=()=>openReturnedDetails(ui);
   dialog.querySelector('#return-popup-close').onclick=()=>dialog.close();
  },'notification-dialog',false);
 }
 function openReturnedDetails(ui){
  const entries=history().filter(h=>h.returns?.length);
  ui.showDialog(`<h2 id="modal-title" class="notification-title">${bellIcon}รายละเอียดที่ HR ขอเพิ่มเติม</h2>${entries.length?entries.map(h=>`<article class="return-detail-card"><h3>${e(h.name)} · ${e(h.department)}</h3><p class="muted">${e(monthLabel(h.round))}</p>${h.returns.map(r=>`<section><h4>${e(dimensionLabel(r.dimension))} · ${h.answers?.[r.index]?.score??'—'} ดาว</h4><p class="notice">HR ขอเพิ่ม: ${e(r.request)}</p></section>`).join('')}${h.round===round()&&state.data?.round_state!=='released'?`<div class="returned-actions"><button type="button" class="primary" data-return-detail-id="${e(h.assessment_id)}">เพิ่มข้อมูลและส่งใหม่</button></div>`:'<p class="muted">รอบนี้ปิดรับข้อมูลเพิ่มเติมแล้ว</p>'}</article>`).join(''):'<p>ไม่มีรายการที่ต้องเพิ่มข้อมูล</p>'}<div class="notification-actions"><button type="button" class="danger" id="return-details-close">ปิด</button></div>`,dialog=>{
   dialog.querySelector('#return-details-close').onclick=()=>dialog.close();
   dialog.querySelectorAll('[data-return-detail-id]').forEach(button=>button.onclick=()=>correctReturn(button.dataset.returnDetailId,ui));
  },'return-dialog',false);
 }
 function correctReturn(id,ui){
  const entry=history().find(h=>h.assessment_id===id&&h.returns?.length);
  if(!entry)return;
  const indices=new Set(entry.returns.map(r=>r.index));
  const reasonExamples=[
   'งานสรุปยอดสาขา ตกลงส่งก่อนประชุม แต่ส่งหลังประชุม 1 ครั้ง ทำให้ทีมเตรียมข้อมูลไม่ทัน',
   'งานตรวจสต็อก จำนวนสินค้าไม่ตรง 2 รายการ ต้องตรวจซ้ำและแก้ไขก่อนนำข้อมูลไปใช้',
   'ประสานงานโครงการเปิดสาขา ได้รับคำตอบไม่ครบตามคำถาม 2 ครั้ง ทำให้ต้องสอบถามซ้ำและเริ่มงานช้า'
  ];
  ui.showDialog(`<h2 id="modal-title">เพิ่มข้อมูลให้ HR ตรวจสอบ</h2><p>${e(entry.name)} · ${e(entry.department)}</p><p class="muted">เล่าชื่องาน สิ่งที่เกิดขึ้น จำนวนครั้ง และผลกระทบต่องาน โดยอ้างอิงเหตุการณ์จริง ไม่จำเป็นต้องระบุวันที่</p>
   ${entry.returns.map(r=>{const a=entry.answers[r.index];return `<section class="return-answer"><h3>${e(dimensionLabel(r.dimension))}</h3><p class="notice">HR ขอเพิ่ม ${e(r.request)}</p><div class="field"><label for="return-score-${r.index}">คะแนนที่ทบทวนแล้ว</label><select id="return-score-${r.index}">${[1,2,3,4,5].map(n=>`<option value="${n}" ${a.score===n?'selected':''}>${n} ดาว</option>`).join('')}</select></div><div class="field"><label for="return-reason-${r.index}">เหตุผลและรายละเอียดเหตุการณ์ *</label><textarea id="return-reason-${r.index}" maxlength="500" required aria-describedby="return-reason-help-${r.index}" placeholder="เช่น งานอะไร เกิดอะไรขึ้น กี่ครั้ง และส่งผลต่องานอย่างไร">${e(a.reason)}</textarea><p id="return-reason-help-${r.index}" class="muted reason-help">ระบุชื่องาน/โปรเจกต์ สิ่งที่เกิดขึ้น จำนวนครั้ง และผลกระทบให้ HR เข้าใจได้<br><strong>ตัวอย่าง:</strong> ${e(reasonExamples[r.index])}<br>ไม่จำเป็นต้องระบุวันที่ และควรเพิ่มรายละเอียดตามที่ HR ขอไว้ข้างบน</p></div>${root.CubicEvidence.field('return-evidence-'+r.index,a.evidence, state.data?.evidence_upload===true)}</section>`;}).join('')}
   <p id="return-error" class="error" role="alert" hidden></p><div class="form-actions"><button id="return-cancel" class="secondary">ยกเลิก</button><button id="return-send" class="primary">ส่งข้อมูลเพิ่มให้ HR</button></div>`,dialog=>{
   const savedEvidence=entry.answers.map(a=>a.evidence||'');let uploading=false;
   root.CubicEvidence.bind(dialog,{target:entry.target,round:entry.round,get:id=>savedEvidence[Number(id.slice(-1))],set:(id,value)=>savedEvidence[Number(id.slice(-1))]=value,busy:value=>{uploading=value;dialog.querySelectorAll('button,input[type="file"]').forEach(b=>b.disabled=value);}});
   dialog.querySelector('#return-cancel').onclick=()=>dialog.close();
   dialog.querySelector('#return-send').onclick=async()=>{
    if(uploading)return;
    const scores=entry.answers.map(a=>a.score),reasons=entry.answers.map(a=>a.reason),timelines=entry.answers.map(a=>a.timeline||''),evidence=[...savedEvidence];
    const error=dialog.querySelector('#return-error'),button=dialog.querySelector('#return-send');
    for(const i of indices){scores[i]=Number(dialog.querySelector('#return-score-'+i).value);reasons[i]=dialog.querySelector('#return-reason-'+i).value.trim();}
    if([...indices].some(i=>!reasons[i])){error.hidden=false;error.textContent='ระบุสาเหตุและรายละเอียดให้ครบทุกหัวข้อที่ถูกส่งกลับ';return;}
    button.disabled=true;
    try{
     const result=await root.GlowLogin.request('/me/returns/'+encodeURIComponent(id),{method:'POST',body:compatibleAssessment({target_id:entry.target,round:entry.round,context:entry.context||'',scores,reasons,timelines,evidence},indices)});
     if(!result.persisted||!validHistory(result.history_entry))throw Error('ยังยืนยันการบันทึกไม่ได้ กรุณาลองอีกครั้ง');
     confirmedHistory=confirmedHistory.filter(h=>h.target!==entry.target||h.round!==entry.round);confirmedHistory.push(result.history_entry);
     dialog.close();await load();ui.toast('ส่งข้อมูลเพิ่มให้ HR ตรวจสอบแล้ว');
    }catch(err){error.hidden=false;error.textContent=err.message;button.disabled=false;}
   };
  },'return-dialog',false);
 }
 function bind(ui){
  document.querySelectorAll('[data-review-tab]').forEach(button=>button.onclick=()=>{reviewTab=button.dataset.reviewTab;emit();document.querySelector('#review-tab-'+reviewTab)?.focus();});
  document.querySelectorAll('[data-open-return-details]').forEach(button=>button.onclick=()=>openReturnedDetails(ui));
  root.CubicEvidence?.bindDownloads();
  const departmentSelect=document.querySelector('#hr-review-department');
  if(departmentSelect)departmentSelect.onchange=()=>{reviewDepartment=departmentSelect.value;emit();};
  document.querySelectorAll('[data-return-id]').forEach(b=>b.onclick=()=>correctReturn(b.dataset.returnId,ui));
  const dashboardRound=document.querySelector('#dashboard-round');
  if(dashboardRound){
   document.querySelectorAll('[data-dashboard-round]').forEach(button=>button.onclick=()=>{
    const selected=button.dataset.dashboardRound;
    if(selected!==(dashboard.round||round())||dashboard.status==='error')void loadDashboard(selected);
   });
   document.querySelector('#refresh-dashboard')?.addEventListener('click',()=>void loadDashboard(dashboard.round));
   document.querySelector('#export-dashboard')?.addEventListener('click',()=>openDashboardExport(ui));
   document.querySelectorAll('[data-dashboard-detail]').forEach(button=>button.onclick=()=>openDashboardDetails(ui,button));
   if(dashboard.status==='idle')void loadDashboard();
  }
  document.querySelectorAll('[data-score-reload]').forEach(b=>b.onclick=()=>{if(['session_expired','directory_session_missing'].includes(state.code))ui.signOut();else void load();});
  document.querySelector('#setup-live-scores')?.addEventListener('click',async event=>{
   const b=event.currentTarget;b.disabled=true;b.textContent='กำลังเตรียมคอลัมน์…';
   try{await root.GlowLogin.request('/hr/setup',{method:'POST',body:{}});await load();if(state.status!=='ready'||state.data.setup_required)throw Error(state.error||'ยังตรวจยืนยันคอลัมน์ตารางคะแนนไม่ได้ กรุณาตรวจการเชื่อมต่ออีกครั้ง');ui.toast('เตรียมคอลัมน์ตารางคะแนนแล้ว');}catch(error){b.disabled=false;b.textContent='เตรียมตารางคะแนน';ui.toast(error.message);}
  });
  document.querySelectorAll('[data-live-review]').forEach(b=>b.onclick=()=>{
   const id=b.dataset.liveReview,decision=b.dataset.decision,row=state.data?.reviews.find(r=>r.record_id===id);
   if(!row||!['รอ HR ตรวจสอบ','ผ่านอัตโนมัติ'].includes(row.status))return;
   const rejected=decision==='rejected',needsNote=rejected;
   const label=rejected?'พิจารณาข้อมูล':'อนุมัติ';
   const noteField=rejected?`<fieldset class="rejection-types"><legend>ประเภทการปฏิเสธ</legend>
    <label><input type="radio" name="rejection-type" value="incomplete" required><span><strong>ข้อมูลไม่ครบถ้วน</strong><small>ส่งกลับให้ผู้ประเมินเพิ่มข้อมูล</small></span></label>
    <label><input type="radio" name="rejection-type" value="inaccurate" required><span><strong>ข้อเท็จจริงไม่ถูกต้อง</strong><small>เก็บผลไว้ภายใน HR ไม่ส่งกลับ</small></span></label></fieldset>
    <div class="field"><label id="review-note-label" for="live-review-note">เหตุผล / ข้อมูลที่ต้องการเพิ่ม</label><textarea id="live-review-note" maxlength="500" required placeholder="หากข้อมูลไม่ครบ ให้ระบุว่าต้องการชื่องาน ช่วงวันที่ เหตุการณ์ หรือจำนวนครั้งใดเพิ่มเติม"></textarea><p class="muted" id="review-return-help">กรณีข้อมูลไม่ครบ ผู้ประเมินจะเห็นข้อความนี้เพื่อแก้ไข ส่วนข้อเท็จจริงไม่ถูกต้องจะเก็บไว้ให้ HR</p></div>`:'';
   ui.showDialog('<h2 id="modal-title">'+label+' · '+e(dimensionLabel(row.dimension))+'</h2><p>'+e(row.name)+' · '+row.score+' ดาว</p>'+noteField+'<p id="live-review-error" class="error" role="alert" hidden></p><div class="form-actions"><button class="secondary" id="cancel-live-review" type="button">ยกเลิก</button><button class="'+(rejected?'danger':'primary')+'" id="save-live-review" type="button" '+(rejected?'disabled':'')+'>'+(rejected?'เลือกประเภทการดำเนินการ':'ยืนยันอนุมัติ')+'</button></div>',dialog=>{
    dialog.querySelectorAll('input[name="rejection-type"]').forEach(input=>input.onchange=()=>{
     dialog.querySelector('#save-live-review').disabled=false;
     dialog.querySelector('#save-live-review').textContent=input.value==='incomplete'?'ยืนยันส่งข้อมูลกลับไปหาผู้ประเมิน':'ยืนยันไม่อนุมัติ';
     dialog.querySelector('#modal-title').textContent=input.value==='incomplete'?'ส่งกลับให้เพิ่มข้อมูล · '+dimensionLabel(row.dimension):'ไม่อนุมัติ · '+dimensionLabel(row.dimension);
     dialog.querySelector('#review-note-label').textContent=input.value==='incomplete'?'ข้อมูลที่ต้องการให้ผู้ประเมินเพิ่ม *':'เหตุผลที่ข้อเท็จจริงไม่ถูกต้อง *';
     dialog.querySelector('#review-return-help').textContent=input.value==='incomplete'?'ข้อความนี้จะแสดงให้ผู้ประเมินเพื่อเพิ่มข้อมูลและส่งใหม่':'เก็บเหตุผลนี้ไว้ให้ HR ตรวจสอบ';
    });
    dialog.querySelector('#cancel-live-review').onclick=()=>dialog.close();
    dialog.querySelector('#save-live-review').onclick=async()=>{
     const rejectionType=dialog.querySelector('input[name="rejection-type"]:checked')?.value;
     const field=dialog.querySelector('#live-review-note'),note=field?.value.trim(),error=dialog.querySelector('#live-review-error'),button=dialog.querySelector('#save-live-review');
     if(rejected&&!rejectionType){error.hidden=false;error.textContent='กรุณาเลือกประเภทการปฏิเสธ';return;}
     if(needsNote&&!note){error.hidden=false;error.textContent=rejectionType==='incomplete'?'กรุณาระบุข้อมูลที่ต้องการให้ผู้ประเมินเพิ่ม':'กรุณาระบุเหตุผลที่ไม่อนุมัติ';field.focus();return;}
     button.disabled=true;
     try{await root.GlowLogin.request('/hr/reviews/'+encodeURIComponent(id),{method:'POST',body:rejected?{decision,note,rejection_type:rejectionType}:{decision}});dashboard={status:'idle',data:null,round:'',error:''};if(rejectionType==='incomplete')reviewTab='returned';dialog.close();await load();ui.toast(rejectionType==='incomplete'?'ส่งคำขอข้อมูลเพิ่มเติมให้ผู้ประเมินแล้ว':rejectionType==='inaccurate'?'บันทึกไม่อนุมัติไว้ภายใน HR แล้ว':'อนุมัติคะแนนแล้ว');}catch(err){button.disabled=false;error.hidden=false;error.textContent=err.message;}
    };
   });
  });
 }
 root.CubicScores={configure:value=>{hooks=value;},start:()=>{reset();return load();},reset,load,refreshDashboard,ready,round,notice,submit,home,hrView,bind,openNotifications,openHrNotifications,openReturnedPopup,openReturnedDetails,openReviewTab,notificationCount,pendingCount,returnedCount,status:()=>state.status,data:()=>state.data,sending:()=>sending,refreshing:()=>refreshing,history,historyAvailable:()=>Array.isArray(state.data?.history)||confirmedHistory.length>0};
})(window);
