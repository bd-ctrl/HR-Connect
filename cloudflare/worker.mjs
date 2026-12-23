const LARK_API = "https://open.larksuite.com/open-apis";
const SESSION_SECONDS = 15 * 60;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
let tokenCache = { key: "", token: "", until: 0 };

class APIError extends Error {
  constructor(status, code, message, larkCode) {
    super(message);
    Object.assign(this, { status, code, larkCode });
  }
}

function config(env) {
  for (const name of ["LARK_APP_ID", "LARK_APP_SECRET", "LARK_APP_TOKEN", "LARK_TABLE_ID"]) {
    if (!env[name]) throw new APIError(503, "configuration_missing", `ยังไม่ได้ตั้งค่า ${name}`);
  }
  return {
    id: env.FIELD_NATIONAL_ID || "เลขบัตรประชาชน",
    nickname: env.FIELD_NICKNAME || "ชื่อเล่น",
    department: env.FIELD_DEPARTMENT || "แผนก",
    status: env.FIELD_STATUS || "สถานะการเป็นพนักงาน",
    active: env.ACTIVE_STATUS_VALUE || "พนักงาน",
    employeeId: env.FIELD_EMPLOYEE_ID || "",
    role: env.FIELD_ROLE || "Role"
  };
}

function reply(request, env, body, status = 200) {
  const origin = env.ALLOWED_ORIGIN || "https://bd-ctrl.github.io";
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "X-Content-Type-Options": "nosniff"
  };
  if (request.headers.get("Origin") === origin) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
}

function textValue(value) {
  if (value == null) return "";
  if (typeof value !== "object") return String(value).trim();
  if (Array.isArray(value)) {
    const richText = value.every(item => item && typeof item === "object" && "text" in item);
    return value.map(textValue).filter(Boolean).join(richText ? "" : ", ").trim();
  }
  return textValue(value.text ?? value.name ?? value.value ?? "");
}

function accountRoles(value) {
  const labels = textValue(value).toLowerCase().split(/[,;/|+]|\s+และ\s+|\s+and\s+/).map(label => label.trim());
  const admin = labels.includes("admin");
  return { admin, employee: !admin || labels.includes("user") || labels.includes("employee") };
}

async function larkJSON(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const data = await response.json();
    if (!response.ok || data.code !== 0) {
      throw new APIError(502, "lark_api_error", "อ่านข้อมูลจาก Lark ไม่สำเร็จ กรุณาตรวจสิทธิ์และชื่อตาราง/คอลัมน์", data.code);
    }
    return data;
  } catch (error) {
    if (error instanceof APIError) throw error;
    throw new APIError(502, "lark_unavailable", "เชื่อมต่อ Lark ไม่สำเร็จ กรุณาลองใหม่");
  } finally {
    clearTimeout(timer);
  }
}

async function tenantToken(env) {
  const key = `${env.LARK_APP_ID}:${env.LARK_APP_SECRET}`;
  if (tokenCache.key === key && tokenCache.until > Date.now()) return tokenCache.token;
  const data = await larkJSON(`${LARK_API}/auth/v3/tenant_access_token/internal`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ app_id: env.LARK_APP_ID, app_secret: env.LARK_APP_SECRET })
  });
  if (!data.tenant_access_token) throw new APIError(502, "invalid_lark_response", "Lark ไม่ได้ส่ง token กลับมา");
  tokenCache = {
    key, token: data.tenant_access_token,
    until: Date.now() + Math.max(0, Number(data.expire || 7200) - 60) * 1000
  };
  return tokenCache.token;
}

async function searchRecords(env, fields, conditions, limit = 10000, tableId = env.LARK_TABLE_ID) {
  const token = await tenantToken(env);
  const records = [];
  const seenPages = new Set();
  let pageToken = "";
  do {
    const url = new URL(`${LARK_API}/bitable/v1/apps/${encodeURIComponent(env.LARK_APP_TOKEN)}/tables/${encodeURIComponent(tableId)}/records/search`);
    url.searchParams.set("page_size", String(Math.min(500, limit - records.length)));
    if (pageToken) url.searchParams.set("page_token", pageToken);
    const data = await larkJSON(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        field_names: [...new Set(fields)],
        automatic_fields: false,
        ...(conditions.length ? { filter: { conjunction: "and", conditions } } : {})
      })
    });
    if (!Array.isArray(data.data?.items)) {
      throw new APIError(502, "invalid_lark_response", "ข้อมูลที่ Lark ส่งกลับมาไม่ถูกต้อง");
    }
    records.push(...data.data.items);
    if (records.length >= limit || !data.data.has_more) return records;
    pageToken = data.data.page_token;
    if (!pageToken || seenPages.has(pageToken)) {
      throw new APIError(502, "invalid_pagination", "อ่านข้อมูลพนักงานไม่ครบ กรุณาลองใหม่");
    }
    seenPages.add(pageToken);
  } while (records.length < limit);
  return records;
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function unbase64url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
}

async function sessionKey(env) {
  return crypto.subtle.importKey(
    "raw", encoder.encode(`CUBIC_CONNECT_SESSION_V1|${env.SESSION_SECRET || env.LARK_APP_SECRET}`),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]
  );
}

async function makeSession(recordId, role, env) {
  const now = Math.floor(Date.now() / 1000);
  const payload = base64url(encoder.encode(JSON.stringify({
    sub: recordId, role, iat: now, exp: now + SESSION_SECONDS, aud: "cubic-connect"
  })));
  const signature = await crypto.subtle.sign("HMAC", await sessionKey(env), encoder.encode(payload));
  return `${payload}.${base64url(new Uint8Array(signature))}`;
}

async function readSession(request, env) {
  try {
    const header = request.headers.get("Authorization") || "";
    if (!/^Bearer\s+/i.test(header) || header.length > 4096) return null;
    const parts = header.replace(/^Bearer\s+/i, "").split(".");
    if (parts.length !== 2 || parts.some(part => !/^[\w-]+$/.test(part))) return null;
    const [payload, signature] = parts;
    const valid = await crypto.subtle.verify("HMAC", await sessionKey(env), unbase64url(signature), encoder.encode(payload));
    if (!valid) return null;
    const session = JSON.parse(decoder.decode(unbase64url(payload)));
    const now = Math.floor(Date.now() / 1000);
    return session.aud === "cubic-connect" && typeof session.sub === "string" && session.sub &&
      ["employee", "admin"].includes(session.role) && Number.isInteger(session.exp) && Number.isInteger(session.iat) &&
      session.iat <= now + 60 && session.exp > now && session.exp > session.iat && session.exp - session.iat <= SESSION_SECONDS
      ? session : null;
  } catch { return null; }
}

async function login(request, env, cfg) {
  if (!(request.headers.get("Content-Type") || "").includes("application/json")) {
    throw new APIError(415, "invalid_content_type", "กรุณาส่งข้อมูลแบบ JSON");
  }
  if (Number(request.headers.get("Content-Length") || 0) > 4096) throw new APIError(413, "request_too_large", "ข้อมูลยาวเกินไป");
  const raw = await request.text();
  if (raw.length > 4096) throw new APIError(413, "request_too_large", "ข้อมูลยาวเกินไป");
  let body;
  try { body = JSON.parse(raw); } catch { throw new APIError(400, "invalid_json", "รูปแบบข้อมูลไม่ถูกต้อง"); }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new APIError(400, "invalid_json", "รูปแบบข้อมูลไม่ถูกต้อง");
  const admin = typeof body.admin_code === "string";
  const code = String(admin ? body.admin_code : body.national_id || "").trim();
  if (admin ? !/^00009\d{8}$/.test(code) : !/^\d{13}$/.test(code)) {
    throw new APIError(400, "invalid_national_id", "กรุณาตรวจสอบข้อมูลที่กรอก");
  }
  const lookupField = admin && cfg.employeeId ? cfg.employeeId : cfg.id;
  const lookupValue = admin && cfg.employeeId ? code.slice(5) : code;
  const fields = [lookupField, cfg.nickname, cfg.department, cfg.status, cfg.role];
  const records = await searchRecords(env, fields, [{ field_name: lookupField, operator: "is", value: [lookupValue] }], 2);
  if (records.length === 0) throw new APIError(401, "not_found", "ไม่สามารถยืนยันข้อมูลได้ กรุณาตรวจสอบหรือติดต่อ HR");
  if (records.length > 1) throw new APIError(409, "duplicate_employee", "ข้อมูลซ้ำ กรุณาติดต่อ HR ตรวจสอบ");
  const record = records[0], fieldsData = record.fields || {};
  if (!record.record_id) throw new APIError(502, "invalid_lark_response", "ไม่พบรหัสรายการพนักงาน");
  if (textValue(fieldsData[lookupField]) !== lookupValue || textValue(fieldsData[cfg.status]) !== cfg.active) {
    throw new APIError(403, "inactive_employee", "ไม่สามารถใช้งานบัญชีนี้ได้ กรุณาติดต่อ HR");
  }
  const roles = accountRoles(fieldsData[cfg.role]);
  const role = body.role === undefined ? (admin ? "admin" : "employee") : body.role;
  if ((admin && !roles.admin) || (!admin && role !== "employee") ||
      !["admin", "employee"].includes(role) || !roles[role]) {
    throw new APIError(403, "forbidden", "ไม่สามารถใช้งานบัญชีนี้ได้ กรุณาติดต่อ HR");
  }
  if (admin && roles.employee && body.role === undefined) {
    return { ok: true, role_selection_required: true, roles: ["employee", "admin"] };
  }
  return {
    ok: true,
    employee: { id: record.record_id, nickname: textValue(fieldsData[cfg.nickname]), department: textValue(fieldsData[cfg.department]), role },
    session_token: await makeSession(record.record_id, role, env),
    expires_in: SESSION_SECONDS
  };
}

async function employeeList(request, env, cfg) {
  const who = await actor(request, env, cfg);
  const records = await searchRecords(env, [cfg.nickname, cfg.department, cfg.status, cfg.role], [
    { field_name: cfg.status, operator: "is", value: [cfg.active] }
  ]);
  if (records.length >= 10000) throw new APIError(502, "directory_too_large", "รายชื่อมีจำนวนมากเกินขอบเขตที่ตั้งไว้");
  const employees = records
    .filter(record => record.record_id && record.record_id !== who.id &&
      textValue(record.fields?.[cfg.status]) === cfg.active && accountRoles(record.fields?.[cfg.role]).employee)
    .map(record => ({ id: record.record_id, nickname: textValue(record.fields?.[cfg.nickname]), department: textValue(record.fields?.[cfg.department]) }))
    .filter(person => person.nickname && person.department)
    .sort((a, b) => a.department.localeCompare(b.department, "th") || a.nickname.localeCompare(b.nickname, "th"));
  return { ok: true, departments: [...new Set(employees.map(person => person.department))], employees };
}

// Score fields are separate from the employee registry; no citizen ID is written here.
const DIMENSIONS = ['ความเร็ว', 'ความถูกต้อง', 'การสื่อสาร'];
const ROUND_PATTERN = /^20\d{2}-(0[1-9]|1[0-2])$/;
const REVIEW = {auto:'ผ่านอัตโนมัติ', pending:'รอ HR ตรวจสอบ', approved:'อนุมัติ', rejected:'ไม่อนุมัติ', returned:'ส่งกลับเพื่อเพิ่มข้อมูล'};
const SCORE_FIELDS = {
  submission:['รหัสแบบประเมิน',1,[1]], round:['รอบประเมิน',1,[1,3]],
  name:['ผู้ถูกประเมิน',1,[1]], department:['แผนกผู้ถูกประเมิน',1,[1,3]],
  dimension:['หัวข้อประเมิน',1,[1,3]], score:['คะแนนดาว',2,[1,2]], reason:['เหตุผลประกอบ',1,[1]],
  status:['สถานะตรวจสอบ',1,[1,3]], note:['หมายเหตุ HR',1,[1]], reviewedAt:['วันที่ตรวจสอบ',5,[1,5]],
  target:['CC_รหัสผู้รับ',1,[1]], rater:['CC_รหัสผู้ประเมิน',1,[1]],
  context:['CC_โปรเจกต์',1,[1]], manifest:['CC_ข้อมูลยืนยัน',1,[1]],
  reviewer:['CC_รหัสผู้ตรวจสอบ',1,[1]], created:['วันที่ประเมิน',5,[1,5]]
};
const sf = key => SCORE_FIELDS[key][0];
function scoreConfig(env) {
  if (!/^[A-Za-z0-9_-]{5,80}$/.test(env.LARK_SCORE_TABLE_ID || '') || env.LARK_SCORE_TABLE_ID === env.LARK_TABLE_ID) {
    throw new APIError(503,'score_configuration_missing','ยังไม่ได้ตั้งค่าตารางคะแนน กรุณาติดต่อ HR');
  }
  const round = env.EVALUATION_ROUND || '2026-10';
  const minimum = Number(env.MIN_RATERS || 3);
  const state = env.ROUND_STATE || 'open';
  if (!ROUND_PATTERN.test(round) || !Number.isInteger(minimum) || minimum < 1 || minimum > 20 || !['open','review','released'].includes(state)) {
    throw new APIError(503,'invalid_score_configuration','ค่ารอบประเมินไม่ถูกต้อง กรุณาติดต่อ HR');
  }
  return {round, minimum, state, policy:'base-v2/min-'+Math.max(3,minimum), private:env.SCORE_STORAGE_PRIVATE === 'true'};
}
function requirePrivate(cfg) {
  if (!cfg.private) throw new APIError(503,'score_storage_not_private','ระบบคะแนนยังไม่พร้อมใช้งาน กรุณาให้ HR ตรวจการจำกัดสิทธิ์ Base');
}
async function bodyJSON(request, max = 12000) {
  if (!(request.headers.get('Content-Type') || '').includes('application/json')) throw new APIError(415,'invalid_content_type','กรุณาส่งข้อมูลแบบ JSON');
  const raw = await request.text();
  if (raw.length > max) throw new APIError(413,'request_too_large','ข้อมูลยาวเกินไป');
  let body;
  try { body = JSON.parse(raw); } catch { throw new APIError(400,'invalid_json','รูปแบบข้อมูลไม่ถูกต้อง'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new APIError(400,'invalid_json','รูปแบบข้อมูลไม่ถูกต้อง');
  return body;
}
function recordURL(env, tableId, suffix = '') {
  return `${LARK_API}/bitable/v1/apps/${encodeURIComponent(env.LARK_APP_TOKEN)}/tables/${encodeURIComponent(tableId)}${suffix}`;
}
async function baseCall(env, url, method = 'GET', body) {
  return larkJSON(url, {method, headers:{Authorization:`Bearer ${await tenantToken(env)}`, 'Content-Type':'application/json'}, ...(body === undefined ? {} : {body:JSON.stringify(body)})});
}
async function employeeById(env, cfg, id) {
  if (!/^[\w-]{3,100}$/.test(id || '')) throw new APIError(400,'invalid_employee','รหัสพนักงานไม่ถูกต้อง');
  const data = await baseCall(env, recordURL(env, env.LARK_TABLE_ID, '/records/'+encodeURIComponent(id)));
  const r = data.data?.record;
  if (!r?.record_id || textValue(r.fields?.[cfg.status]) !== cfg.active) throw new APIError(403,'inactive_employee','บัญชีไม่อยู่ในสถานะใช้งาน กรุณาติดต่อ HR');
  return {id:r.record_id, nickname:textValue(r.fields[cfg.nickname]), department:textValue(r.fields[cfg.department]), roles:accountRoles(r.fields[cfg.role])};
}
async function actor(request, env, cfg, admin = false) {
  const session = await readSession(request, env);
  if (!session) throw new APIError(401,'unauthorized','กรุณาเข้าสู่ระบบใหม่');
  const employee = await employeeById(env, cfg, session.sub);
  const role = admin ? 'admin' : 'employee';
  if (session.role !== role || !employee.roles[role]) {
    throw new APIError(403, 'forbidden', admin ? 'เฉพาะ HR Admin เท่านั้น' : 'กรุณาเข้าสู่ระบบในโหมดพนักงาน');
  }
  return employee;
}
async function schema(env) {
  const map = new Map(), pages = new Set(); let page = '';
  do {
    const u = new URL(recordURL(env, env.LARK_SCORE_TABLE_ID, '/fields'));
    u.searchParams.set('page_size','100'); if (page) u.searchParams.set('page_token',page);
    const d = await baseCall(env,u);
    if (!Array.isArray(d.data?.items)) throw new APIError(502,'invalid_lark_response','อ่านคอลัมน์ตารางคะแนนไม่สำเร็จ');
    for (const f of d.data.items) map.set(f.field_name,f);
    if (!d.data.has_more) return map;
    page = d.data.page_token;
    if (!page || pages.has(page)) throw new APIError(502,'invalid_pagination','อ่านคอลัมน์ไม่ครบ');
    pages.add(page);
  } while (pages.size < 20);
  throw new APIError(502,'schema_too_large','ตารางคะแนนมีคอลัมน์เกินขอบเขต');
}
function missingFields(map) { return Object.values(SCORE_FIELDS).filter(([name])=>!map.has(name)).map(([name])=>name); }
function invalidFields(map) { return Object.values(SCORE_FIELDS).filter(([name,,types])=>map.has(name)&&!types.includes(map.get(name).type)).map(([name])=>name); }
function validateExistingFields(map) {
  const invalid=invalidFields(map);
  if (invalid.length) throw new APIError(503,'score_field_type','ชนิดข้อมูลของคอลัมน์ '+invalid.join(' · ')+' ไม่รองรับ กรุณาให้ผู้ดูแลตรวจสอบ ระบบยังไม่เปลี่ยนคอลัมน์หรือข้อมูลเดิม');
}
function validateSchema(map) {
  if (missingFields(map).length) throw new APIError(503,'score_setup_required','ระบบบันทึกคะแนนยังตั้งค่าไม่ครบ กรุณาติดต่อผู้ดูแลระบบ');
  validateExistingFields(map);
}
function fieldValue(map, key, value) {
  const f = map.get(sf(key));
  if (f.type === 2) return Number(value);
  if (f.type === 5) return typeof value === 'number' ? value : Date.parse(value);
  return String(value);
}
async function hash(value) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value)))).map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function uuid(value) {
  const chars=(await hash(value)).slice(0,32).split(''); chars[12]='4'; chars[16]=((parseInt(chars[16],16)&3)|8).toString(16);
  const h=chars.join(''); return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
}
async function raterKey(env,id) { return hash('CUBIC_RATER_V1|'+env.LARK_APP_TOKEN+'|'+id); }
async function setupScores(request,env,cfg) {
  await actor(request,env,cfg,true); const sc=scoreConfig(env); const map=await schema(env); const created=[];
  // Detect incompatible existing columns before creating anything.
  validateExistingFields(map);
  // Add missing columns only; do not rename, delete, or change existing field types.
  for (const [name,type] of Object.values(SCORE_FIELDS)) if (!map.has(name)) {
    const u=new URL(recordURL(env,env.LARK_SCORE_TABLE_ID,'/fields')); u.searchParams.set('client_token',await uuid('field|'+env.LARK_APP_TOKEN+'|'+env.LARK_SCORE_TABLE_ID+'|'+name));
    const d=await baseCall(env,u,'POST',{field_name:name,type});
    const f=d.data?.field;
    if (!f?.field_id) throw new APIError(502,'invalid_lark_response','ยังยืนยันการเพิ่มคอลัมน์ไม่ได้ กรุณาลองเตรียมตารางอีกครั้ง');
    map.set(name,f); created.push(name);
  }
  validateSchema(map);
  const employees=await searchRecords(env,[cfg.department],[{field_name:cfg.status,operator:'is',value:[cfg.active]}]);
  const allowed = {
    round:[sc.round], dimension:DIMENSIONS, status:Object.values(REVIEW),
    department:[...new Set(employees.map(r=>textValue(r.fields?.[cfg.department])).filter(Boolean))]
  };
  for (const [key,values] of Object.entries(allowed)) {
    const f=map.get(sf(key)); if (f.type !== 3) continue;
    const options=f.property?.options || [], extra=values.filter(v=>!options.some(o=>o.name===v));
    if (extra.length) await baseCall(env,recordURL(env,env.LARK_SCORE_TABLE_ID,'/fields/'+encodeURIComponent(f.field_id)),'PUT',{field_name:f.field_name,type:f.type,property:{...f.property,options:[...options,...extra.map(name=>({name}))]}});
  }
  // Re-read the live schema instead of trusting only the field-create response.
  validateSchema(await schema(env));
  return {ok:true,created,storage_private:sc.private,round:sc.round,ready:sc.private};
}
async function scoreRows(env, conditions) {
  const rows=await searchRecords(env,Object.values(SCORE_FIELDS).map(([n])=>n),conditions,10000,env.LARK_SCORE_TABLE_ID);
  if (rows.length >= 10000) throw new APIError(502,'score_data_too_large','ข้อมูลคะแนนมากเกินขอบเขต กรุณาติดต่อ HR');
  return rows;
}
function manifestOf(r) {
  try { const m=JSON.parse(textValue(r.fields?.[sf('manifest')]));return m?.v===1 && /^base-v[12]\/min-(?:[1-9]|1\d|20)$/.test(m.policy||'') && typeof m.hash==='string' && /^[a-f0-9]{64}$/.test(m.hash) && Number.isFinite(Date.parse(m.created)) ? m : null; } catch {return null;}
}
function canonical(a) {
  const values=[a.round,a.target,a.rater,a.name,a.department,a.context,a.scores,a.reasons];
  if(a.details)values.push(a.details);
  return JSON.stringify(values);
}
function evidenceLinks(value) {
  if(typeof value!=='string'||value.length>2000)throw new APIError(400,'invalid_evidence','ลิงก์หลักฐานยาวเกินไป');
  const links=value.trim().split(/\s+/).filter(Boolean);
  if(links.length>5||links.some(link=>{try{return new URL(link).protocol!=='https:';}catch{return true;}}))throw new APIError(400,'invalid_evidence','ใช้ลิงก์ https ของรูป คลิป หรือแชท ไม่เกิน 5 ลิงก์');
  return value.trim();
}
function assessmentDetails(body) {
  const timelines=body.timelines??['','',''], evidence=body.evidence??['','',''];
  if(!Array.isArray(timelines)||timelines.length!==3||timelines.some(t=>typeof t!=='string'||t.length>180)||!Array.isArray(evidence)||evidence.length!==3)throw new APIError(400,'invalid_details','กรุณาระบุช่วงวันที่และหลักฐานให้ถูกต้อง');
  return {timelines:timelines.map(t=>t.trim()),evidence:evidence.map(evidenceLinks)};
}
async function groups(rows) {
  const buckets=new Map(), out=[];
  for (const r of rows) {
    const id=textValue(r.fields?.[sf('submission')]); if (!id) continue;
    if (!buckets.has(id)) buckets.set(id,[]); buckets.get(id).push(r);
  }
  for (const [id,all] of buckets) {
    const sorted=all.slice().sort((a,b)=>String(a.record_id).localeCompare(String(b.record_id))), chosen=[];
    let invalid=false;
    for (let i=0;i<3;i++) {
      const candidates=sorted.filter(r=>textValue(r.fields?.[sf('dimension')])===DIMENSIONS[i]);
      if (!candidates.length) {invalid=true;break;}
      // Identical duplicate rows never increase the rater count. Conflicting rows fail closed.
      const relevant=r=>JSON.stringify([r.fields?.[sf('manifest')],textValue(r.fields?.[sf('score')]),textValue(r.fields?.[sf('reason')]),textValue(r.fields?.[sf('status')])]);
      if (candidates.some(r=>relevant(r)!==relevant(candidates[0]))) {invalid=true;break;}
      chosen.push(candidates[0]);
    }
    if (invalid) continue;
    const first=chosen[0],f=first.fields,m=manifestOf(first);
    if (!m || chosen.some(r=>JSON.stringify(manifestOf(r))!==JSON.stringify(m))) continue;
    const a={id,round:textValue(f[sf('round')]),target:textValue(f[sf('target')]),rater:textValue(f[sf('rater')]),name:textValue(f[sf('name')]),department:textValue(f[sf('department')]),context:textValue(f[sf('context')]),created:m.created,policy:m.policy,...(m.details?{details:m.details}:{}),scores:chosen.map(r=>Number(textValue(r.fields?.[sf('score')]))),reasons:chosen.map(r=>textValue(r.fields?.[sf('reason')])),rows:chosen};
    if (!a.target || !a.rater || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(a.round) || a.scores.some(s=>!Number.isInteger(s)||s<1||s>5) || a.scores.some((s,i)=>s<=3&&!a.reasons[i])) continue;
    if (chosen.some(r=>['round','target','rater','name','department','context'].some(k=>textValue(r.fields?.[sf(k)])!==textValue(f[sf(k)])))) continue;
    if (await hash(canonical(a)) !== m.hash) continue;
    out.push(a);
  }
  const unique=new Map();
  for (const a of out.sort((a,b)=>(Number(b.details?.revision)||0)-(Number(a.details?.revision)||0)||a.created.localeCompare(b.created)||a.id.localeCompare(b.id))) {
    const key=a.round+'|'+a.target+'|'+a.rater;
    if (!unique.has(key)) unique.set(key,a);
  }
  return [...unique.values()];
}
function validateAssessment(body) {
  if (Object.keys(body).some(k=>!['target_id','round','scores','reasons','context','timelines','evidence'].includes(k))) throw new APIError(400,'invalid_assessment','ข้อมูลแบบประเมินไม่ถูกต้อง');
  if (typeof body.target_id!=='string' || !/^[\w-]{3,100}$/.test(body.target_id) || typeof body.round!=='string') throw new APIError(400,'invalid_assessment','กรุณาเลือกผู้รับและรอบประเมิน');
  if (!Array.isArray(body.scores) || body.scores.length!==3 || body.scores.some(s=>!Number.isInteger(s)||s<1||s>5)) throw new APIError(400,'invalid_scores','กรุณาให้คะแนนครบ 3 ด้าน ตั้งแต่ 1–5 ดาว');
  if (!Array.isArray(body.reasons) || body.reasons.length!==3 || body.reasons.some(r=>typeof r!=='string'||r.length>500) || body.scores.some((s,i)=>s<=3&&!body.reasons[i].trim())) throw new APIError(400,'reason_required','คะแนน 1–3 ดาวต้องมีเหตุผลแยกแต่ละด้าน');
  if (body.context!==undefined && (typeof body.context!=='string'||body.context.length>180)) throw new APIError(400,'invalid_context','รายละเอียดโปรเจกต์ยาวเกินไป');
}

async function eligibleTarget(env, cfg, who, id) {
  if (id === who.id) throw new APIError(403, 'self_assessment', 'ไม่สามารถประเมินตัวเองได้');
  const target = await employeeById(env, cfg, id);
  if (!target.nickname || !target.department || !target.roles.employee) {
    throw new APIError(403, 'ineligible_target', 'ไม่สามารถเลือกบัญชีนี้เป็นผู้รับการประเมินได้');
  }
  return target;
}

const draftSchemas = new WeakMap();
async function draftDatabase(env) {
  const db = env.DRAFTS_DB;
  if (!db) throw new APIError(503, 'draft_sync_unavailable', 'ยังซิงก์แบบร่างไม่ได้ กรุณาลองใหม่');
  if (!draftSchemas.has(db)) {
    draftSchemas.set(db, db.prepare(`CREATE TABLE IF NOT EXISTS assessment_drafts (
      owner TEXT NOT NULL,
      round TEXT NOT NULL,
      target TEXT NOT NULL,
      payload TEXT NOT NULL,
      revision INTEGER NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (owner, round, target)
    )`).run().catch(error => { draftSchemas.delete(db); throw error; }));
  }
  await draftSchemas.get(db);
  return db;
}

async function assessmentDraft(request, env, cfg, target) {
  const who = await actor(request, env, cfg), sc = scoreConfig(env);
  requirePrivate(sc);
  if (target === who.id) throw new APIError(403, 'self_assessment', 'ไม่สามารถประเมินตัวเองได้');
  const owner = await raterKey(env, who.id);
  const db = await draftDatabase(env);
  if (request.method === 'GET') {
    const row = await db.prepare(`SELECT payload, revision, updated_at FROM assessment_drafts
      WHERE owner = ? AND round = ? AND target = ?`).bind(owner, sc.round, target).first();
    return { ok: true, round: sc.round, draft: row ? { ...JSON.parse(row.payload), revision: row.revision, updated_at: row.updated_at } : null };
  }

  const body = await bodyJSON(request);
  if (sc.state !== 'open' || body.round !== sc.round) throw new APIError(409, 'round_closed', 'รอบประเมินเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่');
  const { scores, reasons, context, revision } = body;
  const details=assessmentDetails(body);
  if (!Array.isArray(scores) || scores.length !== 3 || scores.some(s => s !== null && (!Number.isInteger(s) || s < 1 || s > 5)) ||
      !Array.isArray(reasons) || reasons.length !== 3 || reasons.some(r => typeof r !== 'string' || r.length > 500) ||
      typeof context !== 'string' || context.length > 180 || !Number.isSafeInteger(revision) || revision < 0 || revision === Number.MAX_SAFE_INTEGER) {
    throw new APIError(400, 'invalid_draft', 'ข้อมูลแบบร่างไม่ถูกต้อง');
  }
  await eligibleTarget(env, cfg, who, target);
  await verifyEvidence(env,details,owner,target,sc.round);
  const payload = JSON.stringify({ scores, reasons, context, ...details });
  const updatedAt = new Date().toISOString();
  const row = revision === 0
    ? await db.prepare(`INSERT INTO assessment_drafts (owner, round, target, payload, revision, updated_at)
        VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT (owner, round, target) DO NOTHING RETURNING revision`)
        .bind(owner, sc.round, target, payload, updatedAt).first()
    : await db.prepare(`UPDATE assessment_drafts SET payload = ?, revision = revision + 1, updated_at = ?
        WHERE owner = ? AND round = ? AND target = ? AND revision = ? RETURNING revision`)
        .bind(payload, updatedAt, owner, sc.round, target, revision).first();
  if (!row) throw new APIError(409, 'draft_conflict', 'แบบร่างมีการแก้ไขจากอุปกรณ์อื่น');
  return { ok: true, round: sc.round, revision: row.revision, updated_at: updatedAt };
}

async function submitAssessment(request,env,cfg) {
  const who=await actor(request,env,cfg),sc=scoreConfig(env); requirePrivate(sc);
  const body=await bodyJSON(request);validateAssessment(body);
  if (sc.state!=='open' || body.round!==sc.round) throw new APIError(409,'round_closed','รอบนี้ปิดรับหรือรอบประเมินเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่');
  const target=await eligibleTarget(env,cfg,who,body.target_id);
  const map=await schema(env);validateSchema(map);
  const rk=await raterKey(env,who.id),id='CC-'+(await hash('submission|'+env.LARK_APP_TOKEN+'|'+body.round+'|'+who.id+'|'+target.id)).slice(0,40);
  const conditions=[{field_name:sf('submission'),operator:'is',value:[id]}];
  const existing=await scoreRows(env,conditions),first=existing.find(manifestOf);
  const snap=first?.fields;
  const details=first&&!manifestOf(first).details?undefined:{...assessmentDetails(body),revision:0};
  await verifyEvidence(env,details,rk,target.id,sc.round,first?manifestOf(first)?.details:undefined);
  const a={id,round:sc.round,target:target.id,rater:rk,name:snap?textValue(snap[sf('name')]):target.nickname,department:snap?textValue(snap[sf('department')]):target.department,context:(body.context||'').trim(),scores:body.scores,reasons:body.reasons.map(r=>r.trim()),created:first?manifestOf(first).created:new Date().toISOString(),policy:sc.policy,...(details?{details}:{})};
  const digest=await hash(canonical(a));
  if (existing.some(r=>manifestOf(r)?.hash!==digest)) throw new APIError(409,'already_assessed','มีผลประเมินของคุณสำหรับคนนี้ในรอบนี้แล้ว คะแนนเดิมจะไม่ถูกเขียนทับ');
  let m=JSON.stringify({v:1,hash:digest,created:a.created,policy:a.policy,...(a.details?{details:a.details}:{})});
  for (let i=0;i<3;i++) {
    const found=existing.filter(r=>textValue(r.fields?.[sf('dimension')])===DIMENSIONS[i]);
    if (found.length) {
      if (found.some(r=>Number(textValue(r.fields?.[sf('score')]))!==a.scores[i]||textValue(r.fields?.[sf('reason')])!==a.reasons[i])) throw new APIError(409,'conflicting_assessment','ข้อมูลการส่งครั้งก่อนขัดกัน กรุณาติดต่อ HR');
      continue;
    }
    const vals={submission:id,round:a.round,target:a.target,rater:a.rater,name:a.name,department:a.department,dimension:DIMENSIONS[i],score:a.scores[i],reason:a.reasons[i],context:a.context,status:REVIEW.pending,manifest:m,created:a.created};
    const fields=Object.fromEntries(Object.entries(vals).map(([k,v])=>[sf(k),fieldValue(map,k,v)]));
    const u=new URL(recordURL(env,env.LARK_SCORE_TABLE_ID,'/records'));u.searchParams.set('client_token',await uuid('answer|'+id+'|'+i));
    const d=await baseCall(env,u,'POST',{fields});
    if (!d.data?.record?.record_id) throw new APIError(502,'save_unconfirmed','ยังยืนยันการบันทึกไม่ได้ กรุณากดส่งอีกครั้ง ระบบจะตรวจรายการเดิมก่อนบันทึก');
    const verified=d.data.record.fields?d.data.record:(await baseCall(env,recordURL(env,env.LARK_SCORE_TABLE_ID,'/records/'+encodeURIComponent(d.data.record.record_id)))).data?.record;
    const returned=manifestOf(verified);
    if (!returned || returned.hash!==digest) throw new APIError(409,'conflicting_assessment','ข้อมูลการส่งครั้งก่อนขัดกัน กรุณาติดต่อ HR');
    if (i===0) {a.created=returned.created;m=JSON.stringify(returned);}
  }
  const saved=(await groups(await scoreRows(env,conditions))).find(x=>x.id===id);
  if (!saved) throw new APIError(502,'save_unconfirmed','ยังยืนยันการบันทึกครบ 3 ด้านไม่ได้ กรุณากดส่งอีกครั้ง');
  if (env.DRAFTS_DB) {
    try {
      const db = await draftDatabase(env);
      await db.prepare('DELETE FROM assessment_drafts WHERE owner = ? AND round = ? AND target = ?').bind(rk, sc.round, target.id).run();
    } catch {
      // A cleanup failure must not turn a confirmed Base submission into a failed send.
    }
  }
  return {ok:true,assessment_id:id,persisted:true,answers:3,created:saved.created,history_entry:historyEntry(saved)};
}
function historyEntry(a) {
  // Only returned items expose the HR request to their authenticated author.
  const returns=a.rows.flatMap((row,i)=>textValue(row.fields?.[sf('status')])===REVIEW.returned?
    [{record_id:row.record_id,index:i,dimension:DIMENSIONS[i],request:textValue(row.fields?.[sf('note')])}]:[]);
  return {assessment_id:a.id,target:a.target,name:a.name,department:a.department,round:a.round,created:a.created,context:a.context,
    answers:DIMENSIONS.map((dimension,i)=>({dimension,score:a.scores[i],reason:a.reasons[i],timeline:a.details?.timelines?.[i]||'',evidence:a.details?.evidence?.[i]||''})),
    returns};
}
function visibleAnswer(a,i) {
  const fields=a.rows[i].fields;
  return textValue(fields?.[sf('status')])===REVIEW.approved &&
    Boolean(textValue(fields?.[sf('reviewer')])&&textValue(fields?.[sf('reviewedAt')]));
}
function receivedFeedback(all, minimum) {
  const rounds = new Map(), visible = [];
  for (const a of all) {
    if (!rounds.has(a.round)) rounds.set(a.round, {minimum:Math.max(3, minimum), raters:DIMENSIONS.map(()=>new Set())});
    const cohort = rounds.get(a.round);
    cohort.minimum = Math.max(cohort.minimum, Number(a.policy.split('min-')[1]));
    const scores = a.scores.map((score, i) => visibleAnswer(a, i) ? score : null);
    scores.forEach((score, i) => { if (score !== null) cohort.raters[i].add(a.rater); });
    if (scores.some(score=>score!==null)) visible.push({round:a.round, created:a.created, scores});
  }

  const now = Date.now(), cutoff = now - 30 * 86400000, notices = new Map(), feedback = [];
  for (const {round, created, scores} of visible) {
    const time = Date.parse(created);
    if (time >= cutoff && time <= now) notices.set(created, (notices.get(created) || 0) + 1);
    // Count distinct raters independently for each dimension and round.
    const cohort = rounds.get(round);
    const answers = DIMENSIONS.flatMap((dimension, i) =>
      scores[i] !== null && cohort.raters[i].size >= cohort.minimum ? [{dimension, score:scores[i]}] : []);
    if (answers.length) feedback.push({round, created, answers});
  }
  return {
    feedback: feedback.sort((a,b)=>b.created.localeCompare(a.created)),
    notifications: [...notices].map(([created,count])=>({created,count})).sort((a,b)=>b.created.localeCompare(a.created))
  };
}
function previousRound(round) {const [y,m]=round.split('-').map(Number);return m===1?(y-1)+'-12':y+'-'+String(m-1).padStart(2,'0');}
function summary(all,round,minimum) {
  const rows=all.filter(a=>a.round===round),n=new Set(rows.map(a=>a.rater)).size;
  // Keep the stored policy for historical feedback; mixed versions use the stricter gate.
  if (rows.length) minimum=Math.max(3,minimum,...rows.map(a=>Number(/^base-v[12]\/min-(\d+)$/.exec(a.policy||'')?.[1]||3)));
  const dims=DIMENSIONS.map((name,i)=>{
    const valid=rows.filter(a=>visibleAnswer(a,i));
    const count=new Set(valid.map(a=>a.rater)).size;
    return {name,mean:n>=minimum&&count>=minimum?valid.reduce((sum,a)=>sum+a.scores[i],0)/valid.length:null};
  });
  const overall=dims.every(d=>d.mean!==null)?dims.reduce((sum,d)=>sum+d.mean,0)/3:null;
  return {round,minimum_raters:minimum,received:n,state:!n?'no_evaluations':n<minimum?'insufficient_data':overall===null?'awaiting_review':'ready',overall,dims};
}
async function employeeState(request,env,cfg) {
  const who=await actor(request,env,cfg),sc=scoreConfig(env);requirePrivate(sc);
  validateSchema(await schema(env));
  const ownKey=await raterKey(env,who.id);
  const rows=await scoreRows(env,[{field_name:sf('target'),operator:'is',value:[who.id]}]);
  // Separate server-side lookups: never send another person's raw feedback to this client.
  const mine=await scoreRows(env,[{field_name:sf('rater'),operator:'is',value:[ownKey]}]);
  const received=await groups(rows),sent=await groups(mine);
  const {feedback,notifications}=receivedFeedback(received,sc.minimum);
  return {ok:true,round:sc.round,round_state:sc.state,draft_sync:Boolean(env.DRAFTS_DB),evidence_upload:Boolean(env.EVIDENCE_BUCKET),combined_reason:true,policy:{version:sc.policy,minimum_raters:sc.minimum},summary:summary(received,sc.round,sc.minimum),previous:summary(received,previousRound(sc.round),sc.minimum),feedback,history:sent.map(historyEntry),notifications};
}
async function registryDepartments(env,cfg){
  const names=[],seen=new Set();let page='';
  do{
    const u=new URL(recordURL(env,env.LARK_TABLE_ID,'/fields'));u.searchParams.set('page_size','100');if(page)u.searchParams.set('page_token',page);
    const data=(await baseCall(env,u)).data;
    const field=data?.items?.find(f=>f.field_name===cfg.department);
    if(field?.property?.options)return [...new Set(field.property.options.map(o=>o.name).filter(n=>typeof n==='string'&&n.trim()))];
    if(!data?.has_more)break;
    page=data.page_token;if(!page||seen.has(page))throw new APIError(502,'invalid_department_fields','อ่านตัวเลือกแผนกจาก Base ไม่สำเร็จ');seen.add(page);
  }while(page);
  const records=await searchRecords(env,[cfg.department,cfg.status],[{field_name:cfg.status,operator:'is',value:[cfg.active]}]);
  for(const row of records){const name=textValue(row.fields?.[cfg.department]);if(name)names.push(name);}
  return [...new Set(names)].sort((a,b)=>a.localeCompare(b,'th'));
}
async function hrState(request,env,cfg) {
  await actor(request,env,cfg,true);const sc=scoreConfig(env),map=await schema(env),missing=missingFields(map),invalid=invalidFields(map);
  const state = {ok:true,setup_required:!!(missing.length||invalid.length),missing,invalid_fields:invalid,score_table_id:env.LARK_SCORE_TABLE_ID,storage_private:sc.private,round:sc.round,round_state:sc.state,policy:{version:sc.policy,minimum_raters:sc.minimum},approval_note_optional:true,heatmap_available:true,dashboard_available:true,review_returns:true,hr_verified_only:true,review_departments:await registryDepartments(env,config(env))};
  if (state.setup_required || !sc.private) return {...state,reviews:[]};
  validateSchema(map);
  const raw=await scoreRows(env,[{field_name:sf('round'),operator:'is',value:[sc.round]}]);
  const all=await groups(raw);
  const pendingPeople=new Set(),approvedPeople=new Set(),returnedPeople=new Set();
  const review_assessments=all.map(a=>{
    const {target,name,department,context,created}=a;
    const previous=a.details?.previous?raw.filter(r=>textValue(r.fields?.[sf('submission')])===a.details.previous):[];
    const answers=a.rows.map((r,i)=>{
      const status=textValue(r.fields?.[sf('status')]);
      if([REVIEW.pending,REVIEW.auto].includes(status))pendingPeople.add(a.target);
      if(status===REVIEW.approved)approvedPeople.add(a.target);
      if(status===REVIEW.returned)returnedPeople.add(a.target);
      const prior=previous.find(row=>textValue(row.fields?.[sf('dimension')])===DIMENSIONS[i]&&textValue(row.fields?.[sf('status')])===REVIEW.returned);
      return {resubmitted:Boolean(prior),...(prior?{previous_request:textValue(prior.fields?.[sf('note')]),previous_reason:textValue(prior.fields?.[sf('reason')])}:{}),record_id:r.record_id,dimension:DIMENSIONS[i],score:a.scores[i],reason:a.reasons[i],timeline:a.details?.timelines?.[i]||'',evidence:a.details?.evidence?.[i]||'',status,note:textValue(r.fields?.[sf('note')])};
    });
    return {assessment_id:a.id,revision:a.details?.revision||0,target,name,department,context,created,answers};
  });
  const reviews=review_assessments.flatMap(({answers,...assessment})=>answers.map(a=>({...assessment,...a})));
  for (const target of [...pendingPeople,...returnedPeople]) approvedPeople.delete(target);
  return {...state,reviews,review_assessments,review_people:{pending:pendingPeople.size,approved:approvedPeople.size}};
}

function dashboardScores(assessments) {
  const contributors = new Set();
  const means = DIMENSIONS.map((_, i) => {
    const raters = new Map();
    for (const a of assessments) {
      if (!visibleAnswer(a, i)) continue;
      const total = raters.get(a.rater) || {sum:0, count:0};
      total.sum += a.scores[i];
      total.count++;
      raters.set(a.rater, total);
      contributors.add(a.rater);
    }
    // Each rater has equal weight, even when rating several people in a department.
    return raters.size ? [...raters.values()].reduce((sum,rater)=>sum+rater.sum/rater.count,0)/raters.size : null;
  });
  const overall = means.every(mean=>mean!==null) ? means.reduce((sum,mean)=>sum+mean,0)/means.length : null;
  const rounded = mean => mean===null ? null : Math.round(mean*100)/100;
  return {means:means.map(rounded), overall:rounded(overall), raters:contributors.size};
}

async function hrDashboardAssessments(request, env, cfg, round) {
  await actor(request, env, cfg, true);
  const sc = scoreConfig(env);
  requirePrivate(sc);
  validateSchema(await schema(env));
  const all = await groups(await scoreRows(env, round ? [{field_name:sf('round'),operator:'is',value:[round]}] : []));
  return {current:sc.round,all:all.filter(a=>a.rows.some((_,i)=>visibleAnswer(a,i)))};
}

function dashboardSummary(assessments) {
  const departments = new Map(), people = new Map();
  const add = (map, key, a) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(a);
  };
  for (const a of assessments) {
    add(people, a.target, a);
    if (a.department) add(departments, a.department, a);
  }
  const departmentScores = [...departments].sort(([a],[b])=>a.localeCompare(b,'th')).map(([department, entries])=>({
    department, ...dashboardScores(entries)
  }));
  const personScores = [...people].map(([target,entries])=>{
    const {name, department} = entries.at(-1);
    return {target, name, department, ...dashboardScores(entries)};
  });
  const rank = (scores, label) => scores.filter(entry=>entry.overall!==null)
    .sort((a,b)=>b.overall-a.overall||a[label].localeCompare(b[label],'th'))
    .map(({means,...entry})=>entry);
  return {
    counts:{raters:new Set(assessments.map(a=>a.rater)).size, recipients:people.size},
    rows:departmentScores.map(({department, means})=>({department, means})),
    rankings:{people:rank(personScores,'name'), departments:rank(departmentScores,'department')},
    people:personScores, departments:departmentScores
  };
}

async function hrDashboard(request, env, cfg, round) {
  const {current,all}=await hrDashboardAssessments(request,env,cfg,round);
  const rounds=[...new Set([current,...all.map(a=>a.round)])].sort().reverse();
  round ||= current;
  const {counts,rows,rankings}=dashboardSummary(all.filter(a=>a.round===round));
  return {ok:true,round,rounds,dimensions:DIMENSIONS,counts,rows,rankings,details_available:true};
}

async function hrDashboardDetails(request, env, cfg, scope) {
  const {all}=await hrDashboardAssessments(request,env,cfg,scope==='all'?null:scope);
  const byRound=new Map();
  for(const assessment of all){
    if(scope!=='all'&&assessment.round!==scope)continue;
    if(!byRound.has(assessment.round))byRound.set(assessment.round,[]);
    byRound.get(assessment.round).push(assessment);
  }
  if(scope!=='all'&&!byRound.has(scope))byRound.set(scope,[]);
  return {ok:true,scope,reports:[...byRound].sort(([a],[b])=>b.localeCompare(a)).map(([round,assessments])=>{
    const {counts,people,departments}=dashboardSummary(assessments);
    const aliases=new Map([...new Set(assessments.map(a=>a.rater))].map((key,i)=>[key,'ผู้ประเมิน '+String(i+1).padStart(3,'0')]));
    const submissions=assessments.map(({id,target,rater,name,department,created,context,scores,reasons,rows})=>({
      id,target,rater:aliases.get(rater),name,department,created,context,
      answers:rows.flatMap((row,i)=>{
        const assessment={scores,rows};
        if(!visibleAnswer(assessment,i))return [];
        const f=row.fields||{};
        const reviewed=textValue(f[sf('reviewedAt')]),timestamp=/^\d+$/.test(reviewed)?Number(reviewed):Date.parse(reviewed);
        const date=new Date(timestamp);
        return {dimension:DIMENSIONS[i],score:scores[i],reason:reasons[i],status:textValue(f[sf('status')]),
          note:textValue(f[sf('note')]),reviewedAt:Number.isFinite(date.getTime())?date.toISOString():null};
      })
    }));
    return {round,counts,people,departments,submissions};
  })};
}

async function reviewScore(request,env,cfg,id) {
  const who=await actor(request,env,cfg,true),sc=scoreConfig(env);requirePrivate(sc);
  const b=await bodyJSON(request);
  if (Object.keys(b).some(k=>!['decision','note','rejection_type'].includes(k)) || !['approved','rejected'].includes(b.decision) ||
      (b.note !== undefined && (typeof b.note !== 'string' || b.note.length > 500))) {
    throw new APIError(400, 'invalid_review', 'ข้อมูลการตรวจสอบไม่ถูกต้อง');
  }
  const note = b.note?.trim() || '';
  if(b.decision==='rejected'&&!['incomplete','inaccurate'].includes(b.rejection_type))throw new APIError(400,'rejection_type_required','เลือกประเภทการปฏิเสธก่อนยืนยัน');
  if(b.decision==='approved'&&b.rejection_type!==undefined)throw new APIError(400,'invalid_review','ประเภทการปฏิเสธใช้เฉพาะรายการปฏิเสธ');
  if (b.decision === 'rejected' && !note) throw new APIError(400, 'review_note_required', 'กรุณาระบุเหตุผลที่ไม่อนุมัติ');
  const map=await schema(env);validateSchema(map);
  const result=await baseCall(env,recordURL(env,env.LARK_SCORE_TABLE_ID,'/records/'+encodeURIComponent(id))),r=result.data?.record;
  if (!r?.record_id || !manifestOf(r)) throw new APIError(404,'review_not_found','ไม่พบรายการที่ตรวจสอบได้');
  const all=await groups(await scoreRows(env,['target','rater','round'].map(key=>({field_name:sf(key),operator:'is',value:[textValue(r.fields[sf(key)])]}))));
  const a=all.find(a=>a.rows.some(x=>x.record_id===id)),index=a?.rows.findIndex(x=>x.record_id===id);
  if (!a || index<0 ) throw new APIError(404,'review_not_found','ไม่พบรายการที่ตรวจสอบได้');
  if (a.round!==sc.round || sc.state==='released') throw new APIError(409,'review_round_closed','รอบนี้เผยแพร่ผลแล้วหรือไม่ได้อยู่ในรอบที่เปิดตรวจสอบ');
  const expected=b.rejection_type==='incomplete'?REVIEW.returned:REVIEW[b.decision],current=textValue(r.fields[sf('status')]);
  if (![REVIEW.pending,REVIEW.auto].includes(current)) {
    if (current===expected&&textValue(r.fields[sf('note')])===note) return {ok:true,record_id:id,decision:b.decision};
    throw new APIError(409,'review_conflict','รายการนี้ถูกตรวจสอบแล้ว กรุณาโหลดข้อมูลใหม่');
  }
  const values={status:expected,note,reviewer:who.id,reviewedAt:new Date().toISOString()};
  const statusField=map.get(sf('status'));
  if(statusField.type===3&&!statusField.property?.options?.some(option=>option.name===expected)){
    await baseCall(env,recordURL(env,env.LARK_SCORE_TABLE_ID,'/fields/'+encodeURIComponent(statusField.field_id)),'PUT',{
      field_name:statusField.field_name,type:statusField.type,
      property:{...statusField.property,options:[...(statusField.property?.options||[]),{name:expected}]}
    });
  }
  const fields=Object.fromEntries(Object.entries(values).map(([k,v])=>[sf(k),fieldValue(map,k,v)]));
  const u=new URL(recordURL(env,env.LARK_SCORE_TABLE_ID,'/records/'+encodeURIComponent(id)));u.searchParams.set('client_token',await uuid('review|'+id+'|'+expected+'|'+note));
  const saved=await baseCall(env,u,'PUT',{fields});
  const confirmed = record => {
    const fields = record?.fields;
    return textValue(fields?.[sf('status')]) === expected &&
      textValue(fields?.[sf('note')]) === note && textValue(fields?.[sf('reviewer')]) === who.id &&
      Boolean(textValue(fields?.[sf('reviewedAt')]));
  };
  if (!confirmed(saved.data?.record) && !confirmed((await baseCall(env,u)).data?.record)) {
    throw new APIError(502,'review_unconfirmed','ยังยืนยันผลตรวจสอบไม่ได้ กรุณาโหลดข้อมูลใหม่');
  }
  return {ok:true,record_id:id,decision:b.decision};
}
async function resubmitReturned(request,env,cfg,previousId) {
  const who=await actor(request,env,cfg),sc=scoreConfig(env);requirePrivate(sc);
  const body=await bodyJSON(request);validateAssessment(body);
  if(sc.state==='released'||body.round!==sc.round)throw new APIError(409,'round_closed','รอบนี้ปิดการแก้ไขแล้ว');
  const rk=await raterKey(env,who.id),map=await schema(env);validateSchema(map);
  const mine=await scoreRows(env,[{field_name:sf('rater'),operator:'is',value:[rk]}]);
  const current=(await groups(mine)).find(a=>a.target===body.target_id&&a.round===body.round);
  if(!current)throw new APIError(404,'return_not_found','ไม่พบรายการที่ส่งกลับให้คุณแก้ไข');
  if(current.id!==previousId){
    if(current.details?.previous===previousId){
      const details={...assessmentDetails(body),revision:current.details.revision,previous:previousId};
      const same={...current,scores:body.scores,reasons:body.reasons.map(r=>r.trim()),context:(body.context||'').trim(),details};
      if(await hash(canonical(same))===await hash(canonical(current)))return {ok:true,persisted:true,answers:3,assessment_id:current.id,history_entry:historyEntry(current)};
    }
    throw new APIError(409,'return_conflict','รายการนี้มีข้อมูลใหม่แล้ว กรุณาเปิดประวัติอีกครั้ง');
  }
  const returned=current.rows.map(r=>textValue(r.fields[sf('status')])===REVIEW.returned);
  if(!returned.some(Boolean))throw new APIError(409,'return_conflict','รายการนี้ยังไม่ได้ถูกส่งกลับให้แก้ไข');
  const details={...assessmentDetails(body),revision:(current.details?.revision||0)+1,previous:previousId};
  for(let i=0;i<3;i++){
    if(!returned[i]&&(body.scores[i]!==current.scores[i]||body.reasons[i].trim()!==current.reasons[i]||details.timelines[i]!==String(current.details?.timelines?.[i]||'')||details.evidence[i]!==String(current.details?.evidence?.[i]||'')))throw new APIError(400,'unchanged_answer_required','แก้ไขได้เฉพาะหัวข้อที่ HR ส่งกลับ');
    if(returned[i]&&!body.reasons[i].trim())throw new APIError(400,'reason_required','กรุณาระบุสาเหตุและรายละเอียดที่ HR ขอเพิ่มเติม');
  }
  await verifyEvidence(env,details,rk,current.target,current.round,current.details);
  const id=previousId.replace(/-r\d+$/,'')+'-r'+details.revision;
  const a={...current,id,scores:body.scores,reasons:body.reasons.map(r=>r.trim()),details};
  if((body.context||'').trim()!==current.context)throw new APIError(400,'unchanged_answer_required','โปรเจกต์ของรายการเดิมแก้ไขไม่ได้');
  const digest=await hash(canonical(a)),m=JSON.stringify({v:1,hash:digest,created:a.created,policy:a.policy,details});
  const existing=await scoreRows(env,[{field_name:sf('submission'),operator:'is',value:[id]}]);
  if(existing.some(r=>manifestOf(r)?.hash!==digest))throw new APIError(409,'return_conflict','มีข้อมูลการแก้ไขอีกฉบับแล้ว กรุณาเปิดประวัติอีกครั้ง');
  for(let i=0;i<3;i++){
    if(existing.some(r=>textValue(r.fields[sf('dimension')])===DIMENSIONS[i]))continue;
    const prior=current.rows[i].fields;
    const vals={submission:id,round:a.round,target:a.target,rater:a.rater,name:a.name,department:a.department,dimension:DIMENSIONS[i],score:a.scores[i],reason:a.reasons[i],context:a.context,manifest:m,created:a.created,
      status:returned[i]?REVIEW.pending:textValue(prior[sf('status')]),note:returned[i]?'':textValue(prior[sf('note')]),reviewer:returned[i]?'':textValue(prior[sf('reviewer')])};
    const fields=Object.fromEntries(Object.entries(vals).map(([k,v])=>[sf(k),fieldValue(map,k,v)]));
    if(!returned[i]&&prior[sf('reviewedAt')])fields[sf('reviewedAt')]=prior[sf('reviewedAt')];
    const u=new URL(recordURL(env,env.LARK_SCORE_TABLE_ID,'/records'));u.searchParams.set('client_token',await uuid('answer|'+id+'|'+i));
    await baseCall(env,u,'POST',{fields});
  }
  const saved=(await groups(await scoreRows(env,[{field_name:sf('submission'),operator:'is',value:[id]}]))).find(a=>a.id===id);
  if(!saved)throw new APIError(502,'save_unconfirmed','ยังยืนยันข้อมูลเพิ่มไม่ครบ กรุณาส่งข้อมูลเดิมอีกครั้ง');
  return {ok:true,persisted:true,answers:3,assessment_id:id,history_entry:historyEntry(saved)};
}
// Private evidence storage. Only the author and an authenticated HR account can read a file.
const EVIDENCE_MAX_BYTES=10*1024*1024;
const evidenceOrigin=env=>env.PUBLIC_API_ORIGIN||'https://cubic-connect-api.ba-bd5.workers.dev';
function evidenceId(value,env){try{const u=new URL(value);return u.origin===evidenceOrigin(env)&&!u.search&&!u.hash?u.pathname.match(/^\/evidence\/([a-f0-9-]{36})$/)?.[1]:null;}catch{return null;}}
function evidenceBucket(env){if(!env.EVIDENCE_BUCKET)throw new APIError(503,'evidence_unavailable','ยังไม่พร้อมรับไฟล์แนบ กรุณาลองใหม่ภายหลัง');return env.EVIDENCE_BUCKET;}
async function limitedBytes(request,limit){
  if(Number(request.headers.get('Content-Length')||0)>limit)throw new APIError(413,'file_too_large','ไฟล์ต้องไม่เกิน 10 MB');
  const reader=request.body?.getReader();if(!reader)throw new APIError(400,'file_required','กรุณาเลือกไฟล์');
  const chunks=[];let size=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new APIError(413,'file_too_large','ไฟล์ต้องไม่เกิน 10 MB');}chunks.push(value);}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}return bytes;
}
function evidenceType(bytes,type){
  const starts=(signature,offset=0)=>signature.every((n,i)=>bytes[offset+i]===n);
  const text=(s,offset=0)=>starts([...s].map(c=>c.charCodeAt(0)),offset);
  return type==='image/png'&&starts([137,80,78,71,13,10,26,10])||type==='image/jpeg'&&starts([255,216,255])||type==='image/gif'&&(text('GIF87a')||text('GIF89a'))||type==='image/webp'&&text('RIFF')&&text('WEBP',8)||type==='application/pdf'&&text('%PDF-')||['video/mp4','video/quicktime'].includes(type)&&text('ftyp',4)||['image/heic','image/heif'].includes(type)&&text('ftyp',4)&&['heic','heix','hevc','hevx','mif1','msf1'].some(brand=>text(brand,8))||type==='video/webm'&&starts([26,69,223,163]);
}
async function uploadEvidence(request,env,cfg){
  const who=await actor(request,env,cfg),sc=scoreConfig(env);requirePrivate(sc);
  const bucket=evidenceBucket(env);
  if(sc.state==='released')throw new APIError(409,'round_closed','รอบนี้ปิดการแก้ไขแล้ว');
  const type=request.headers.get('Content-Type')||'';
  if(!type.startsWith('multipart/form-data;'))throw new APIError(415,'invalid_content_type','กรุณาแนบไฟล์');
  const bytes=await limitedBytes(request,EVIDENCE_MAX_BYTES+65536);
  let form;try{form=await new Response(bytes,{headers:{'Content-Type':type}}).formData();}catch{throw new APIError(400,'invalid_file','อ่านไฟล์แนบไม่สำเร็จ');}
  if([...form.keys()].length!==4||['file','target_id','round','dimension'].some(k=>!form.has(k)))throw new APIError(400,'invalid_file','ข้อมูลไฟล์แนบไม่ถูกต้อง');
  const file=form.get('file'),target=form.get('target_id'),round=form.get('round'),dimension=form.get('dimension');
  if(typeof target!=='string'||!/^[\w-]{3,100}$/.test(target)||round!==sc.round||!['0','1','2'].includes(dimension))throw new APIError(400,'invalid_file','ข้อมูลผู้รับหรือรอบประเมินไม่ถูกต้อง');
  await eligibleTarget(env,cfg,who,target);
  if(!file||typeof file==='string'||!file.size)throw new APIError(400,'file_required','กรุณาเลือกไฟล์');
  if(file.size>EVIDENCE_MAX_BYTES)throw new APIError(413,'file_too_large','ไฟล์ต้องไม่เกิน 10 MB');
  const data=new Uint8Array(await file.arrayBuffer());
  if(!evidenceType(data,file.type))throw new APIError(415,'unsupported_file','รองรับรูป JPG PNG GIF WEBP HEIC HEIF คลิป MP4 MOV WEBM และ PDF เท่านั้น');
  const id=crypto.randomUUID(),name=file.name.replace(/[\r\n\x00-\x1f]/g,'').slice(0,180)||'หลักฐาน';
  await bucket.put('evidence/'+id,data,{httpMetadata:{contentType:file.type},customMetadata:{owner:await raterKey(env,who.id),target,round,dimension,name,created:new Date().toISOString()}});
  return {ok:true,id,name,size:file.size,url:evidenceOrigin(env)+'/evidence/'+id};
}
async function readEvidence(request,env,cfg,id){
  const session=await readSession(request,env);
  const who=await actor(request,env,cfg,session?.role==='admin');requirePrivate(scoreConfig(env));
  const object=await evidenceBucket(env).get('evidence/'+id);
  if(!object||session.role!=='admin'&&object.customMetadata?.owner!==await raterKey(env,who.id))throw new APIError(404,'evidence_not_found','ไม่พบไฟล์แนบที่คุณเปิดได้');
  if(session.role==='admin'){
    const m=object.customMetadata;
    const submitted=await groups(await scoreRows(env,[{field_name:sf('round'),operator:'is',value:[m.round]},{field_name:sf('target'),operator:'is',value:[m.target]}]));
    if(!submitted.some(a=>a.details?.evidence?.some(value=>value.split(/\s+/).some(link=>evidenceId(link,env)===id))))throw new APIError(404,'evidence_not_found','ไม่พบไฟล์แนบในรายการที่ส่งแล้ว');
  }
  const headers=new Headers(reply(request,env,{}).headers);headers.set('Content-Type',object.httpMetadata.contentType);headers.set('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(object.customMetadata.name));headers.set('Content-Security-Policy',"default-src 'none'; sandbox");
  return new Response(object.body,{headers});
}
async function verifyEvidence(env,details,owner,target,round,prior){
  for(let i=0;i<3;i++)for(const link of details?.evidence?.[i]?.split(/\s+/).filter(Boolean)||[]){
    // Preserve immutable historical external references, but new evidence must be an owned upload.
    if(prior?.evidence?.[i]?.split(/\s+/).includes(link))continue;
    const id=evidenceId(link,env);if(!id)throw new APIError(400,'upload_required','กรุณาแนบไฟล์จากอุปกรณ์');
    const object=await evidenceBucket(env).head('evidence/'+id),m=object?.customMetadata;
    if(!m||m.owner!==owner||m.target!==target||m.round!==round||m.dimension!==String(i))throw new APIError(403,'invalid_evidence_owner','ไฟล์แนบไม่ตรงกับแบบประเมินนี้');
  }
}

export default {
  async fetch(request,env) {
    const url=new URL(request.url),origin=request.headers.get('Origin');
    if (origin&&origin!==(env.ALLOWED_ORIGIN||'https://bd-ctrl.github.io')) return reply(request,env,{ok:false,error:'origin_not_allowed',message:'ไม่อนุญาตให้เรียกจากเว็บไซต์นี้'},403);
    if (request.method==='OPTIONS') return reply(request,env,null,204);
    try {
      if (['/','/health'].includes(url.pathname)&&request.method==='GET') return reply(request,env,{ok:true,service:'CUBIC CONNECT API',version:'scores-v3',capabilities:['employees','assessments','results','hr-review','feedback-threshold','sent-history-receipt','sent-history-details','role-selection','hr-heatmap','hr-dashboard','approval-note-optional','hr-review-person-counts','hr-dashboard-details','hr-excel-export','hr-review-assessments','hr-review-person-groups','hr-review-returns','hr-verified-results','combined-reason',...(env.EVIDENCE_BUCKET?['private-evidence-upload']:[]),...(env.DRAFTS_DB?['account-drafts']:[])]});
      const methods={'/login':'POST','/employees':'GET','/me/state':'GET','/hr/state':'GET','/hr/heatmap':'GET','/hr/dashboard-details':'GET','/hr/setup':'POST','/assessments':'POST'};
      const evidence=url.pathname.match(/^\/evidence\/([a-f0-9-]{36})$/);
      const returned=url.pathname.match(/^\/me\/returns\/([\w-]{3,100})$/);
      const review=url.pathname.match(/^\/hr\/reviews\/([\w-]{3,100})$/);
      const draft=url.pathname.match(/^\/me\/drafts\/([\w-]{3,100})$/);
      const method=url.pathname==='/evidence/upload'?'POST':evidence?'GET':review||returned?'POST':draft&&request.method==='POST'?'POST':draft?'GET':methods[url.pathname];
      if (!method) throw new APIError(404,'not_found','ไม่พบ API นี้');
      if (request.method!==method) throw new APIError(405,'method_not_allowed','วิธีเรียก API ไม่ถูกต้อง');
      const heatmap = url.pathname === '/hr/heatmap';
      const details = url.pathname === '/hr/dashboard-details';
      const round = heatmap || details ? url.searchParams.get('round') : null;
      if ((url.search || details) && ((!heatmap && !details) || [...url.searchParams].length !== 1 ||
        !(ROUND_PATTERN.test(round || '') || (details && round==='all')))) {
        throw new APIError(400,'unexpected_query','รอบประเมินไม่ถูกต้อง');
      }
      const cfg=config(env);let body;
      if (url.pathname==='/login') body=await login(request,env,cfg);
      else if (url.pathname==='/evidence/upload') body=await uploadEvidence(request,env,cfg);
      else if (evidence) return await readEvidence(request,env,cfg,evidence[1]);
      else if (url.pathname==='/employees') body=await employeeList(request,env,cfg);
      else if (url.pathname==='/me/state') body=await employeeState(request,env,cfg);
      else if (url.pathname==='/hr/state') body=await hrState(request,env,cfg);
      else if (heatmap) body=await hrDashboard(request,env,cfg,round);
      else if (details) body=await hrDashboardDetails(request,env,cfg,round);
      else if (url.pathname==='/hr/setup') body=await setupScores(request,env,cfg);
      else if (url.pathname==='/assessments') body=await submitAssessment(request,env,cfg);
      else if (returned) body=await resubmitReturned(request,env,cfg,returned[1]);
      else if (draft) body=await assessmentDraft(request,env,cfg,draft[1]);
      else body=await reviewScore(request,env,cfg,review[1]);
      return reply(request,env,body);
    } catch(error) {
      const known=error instanceof APIError;
      return reply(request,env,{ok:false,error:known?error.code:'internal_error',message:known?error.message:'ระบบขัดข้อง กรุณาลองใหม่',...(known&&error.larkCode!=null?{lark_code:error.larkCode}:{})},known?error.status:500);
    }
  }
};

