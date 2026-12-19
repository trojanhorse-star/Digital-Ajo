import Fastify from "fastify";
import { Pool } from "pg";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { AjoService, type GroupConfig } from "../../../packages/core/src/index.js";

const database = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false }, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 10_000 }) : null;
async function migrateDatabase() {
  if (!database) return;
  await database.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  for (const name of ["0001_initial.sql", "0002_ledger_immutability.sql", "0003_ledger_balance_check.sql", "0004_group_invitations.sql", "0005_persistent_cycles.sql", "0006_auth_sessions.sql", "0007_trust_features.sql"]) {
    const done = await database.query("SELECT 1 FROM schema_migrations WHERE name = $1", [name]);
    if (done.rowCount) continue;
    const sql = await readFile(resolve(process.cwd(), "apps/api/migrations", name), "utf8");
    const client = await database.connect();
    try { await client.query("BEGIN"); await client.query(sql); await client.query("INSERT INTO schema_migrations(name) VALUES ($1)", [name]); await client.query("COMMIT"); }
    catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
  }
}

const app = Fastify({ logger: true });

app.get("/app", async (_request, reply) => {
  const html = await readFile(resolve(process.cwd(), "apps/api/public/app.html"), "utf8");
  return reply.type("text/html; charset=utf-8").header("cache-control", "no-store").send(html);
});

app.get("/", async (_request, reply) => reply.type("text/html; charset=utf-8").send("<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"theme-color\" content=\"#0b3b2c\">\n<title>Digital Ajo</title>\n<style>\n:root{font-family:Inter,system-ui,sans-serif;color:#17372b;background:#f4f7f2;font-synthesis:none}*{box-sizing:border-box}body{margin:0;background:radial-gradient(circle at 90% 0,#d9eddf 0,transparent 34%),#f4f7f2;min-height:100vh}.shell{max-width:900px;margin:auto;padding:20px 16px 64px}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:26px}.brand{display:flex;align-items:center;gap:12px}.logo{width:46px;height:46px;border-radius:16px;background:linear-gradient(145deg,#16865c,#063b2b);color:#fff5d8;display:grid;place-items:center;font-size:25px;font-weight:800;box-shadow:0 8px 20px #0b58352b}.brand h1{font-size:21px;margin:0}.brand p{margin:2px 0 0;color:#708176;font-size:12px}.tag{font-size:11px;font-weight:800;letter-spacing:.08em;color:#93621a;background:#fff0cc;border:1px solid #f0dfb6;padding:8px 10px;border-radius:99px}.hero{background:linear-gradient(135deg,#0a3829,#126447);color:white;padding:24px;border-radius:24px;box-shadow:0 16px 35px #0a392522;position:relative;overflow:hidden}.hero:after{content:\"\";position:absolute;width:190px;height:190px;border:1px solid #ffffff1c;border-radius:50%;right:-70px;top:-85px;box-shadow:0 0 0 24px #ffffff08,0 0 0 48px #ffffff06}.hero h2{font-size:27px;line-height:1.13;margin:0 0 9px;max-width:440px}.hero p{margin:0;color:#d1e5d7;line-height:1.5;max-width:520px;font-size:14px}.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}.btn{border:0;border-radius:13px;padding:12px 16px;background:#d8f1df;color:#10452f;font-weight:750;font-size:14px;cursor:pointer}.btn.alt{background:#ffffff18;color:white;border:1px solid #ffffff40}.section{margin-top:26px}.section-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.section h3{margin:0;font-size:17px}.muted{color:#77877c;font-size:13px}.group-list{display:grid;gap:11px}.group{background:#fff;border:1px solid #e1e9e1;border-radius:17px;padding:16px;display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;box-shadow:0 5px 15px #17372b08}.group strong{display:block;font-size:15px}.group small{display:block;color:#7a887e;margin-top:5px}.pill{font-size:11px;border-radius:99px;padding:6px 9px;background:#e5f3e8;color:#17623e;font-weight:800;text-transform:uppercase}.empty{padding:22px;border:1px dashed #cbd9cd;border-radius:16px;color:#748278;text-align:center;background:#ffffff8a;font-size:13px}.panel{display:none;background:white;border:1px solid #e0e8df;border-radius:20px;padding:18px;margin-top:18px;box-shadow:0 12px 28px #193b2810}.panel.show{display:block}.panel h3{margin:0 0 14px;font-size:18px}.formgrid{display:grid;grid-template-columns:1fr 1fr;gap:11px}.field{display:flex;flex-direction:column;gap:6px}.field.full{grid-column:1/-1}.field label{font-size:12px;color:#627367;font-weight:700}.field input,.field select{width:100%;border:1px solid #d7e1d8;border-radius:11px;padding:12px;background:#fbfdfb;color:#17372b;font:inherit;font-size:14px;min-width:0}.submit{margin-top:14px;background:#0e6847;color:white;width:100%;border:0;border-radius:12px;padding:13px;font-weight:800;font-size:14px}.notice{font-size:12px;color:#87611d;background:#fff7e6;border:1px solid #f1e1bd;border-radius:11px;padding:11px;margin:12px 0}.status{font-size:13px;margin-top:12px;color:#17623e;white-space:pre-wrap}.members,.cycles{display:grid;gap:8px}.item{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #edf1ed;font-size:13px}.item:last-child{border-bottom:0}.back{border:0;background:transparent;color:#17623e;font-weight:800;padding:0;margin-bottom:12px}.footer{text-align:center;color:#89958b;font-size:11px;margin-top:28px}@media(max-width:560px){.shell{padding:15px 13px 45px}.hero{padding:21px}.hero h2{font-size:24px}.formgrid{grid-template-columns:1fr}.field.full{grid-column:auto}.tag{font-size:9px}.group{padding:14px}}\n</style></head><body><div class=\"shell\">\n<header class=\"top\"><div class=\"brand\"><div class=\"logo\">₦</div><div><h1>Digital Ajo</h1><p>Save together. Build trust together.</p></div></div><span class=\"tag\">SANDBOX PREVIEW</span></header>\n<section class=\"hero\"><h2>Your people. Your savings circle.</h2><p>Create a rotating savings group, invite members and follow every cycle from one simple dashboard.</p><div class=\"actions\"><button class=\"btn\" id=\"newGroup\">＋ Create a group</button><button class=\"btn alt\" id=\"joinToggle\">Join with invite code</button></div></section>\n<section class=\"section\"><div class=\"section-head\"><h3>Your savings groups</h3><span class=\"muted\" id=\"groupCount\">Loading…</span></div><div id=\"groups\" class=\"group-list\"><div class=\"empty\">Loading your groups…</div></div></section>\n<section class=\"panel\" id=\"createPanel\"><h3>Create a savings group</h3><form id=\"createForm\"><div class=\"formgrid\">\n<div class=\"field full\"><label>Group name</label><input name=\"name\" placeholder=\"e.g. Family weekly ajo\" maxlength=\"100\" required></div>\n<div class=\"field\"><label>Contribution (₦)</label><input name=\"amount\" type=\"number\" min=\"500\" max=\"500000\" step=\"1\" value=\"5000\" required></div>\n<div class=\"field\"><label>Members (including you)</label><input name=\"members\" type=\"number\" min=\"3\" max=\"30\" value=\"5\" required></div>\n<div class=\"field\"><label>Frequency</label><select name=\"frequency\"><option value=\"weekly\">Weekly</option><option value=\"daily\">Daily</option><option value=\"biweekly\">Every two weeks</option><option value=\"monthly\">Monthly</option></select></div>\n<div class=\"field\"><label>Payout order</label><select name=\"order\"><option value=\"fixed\">Fixed order</option><option value=\"random\">Random draw (planned)</option><option value=\"swap\">Member swap (planned)</option></select></div>\n<div class=\"field\"><label>Start date</label><input name=\"startDate\" type=\"date\" required></div>\n<div class=\"field\"><label>Grace period (hours)</label><input name=\"grace\" type=\"number\" min=\"0\" max=\"168\" value=\"24\"></div>\n<div class=\"field full\"><label>Your name</label><input name=\"fullName\" maxlength=\"120\" placeholder=\"Your full name\" required></div>\n<div class=\"field full\"><label>Your phone number (international format)</label><input name=\"phone\" type=\"tel\" placeholder=\"+2348012345678\" required></div>\n</div><div class=\"notice\">This preview uses simulated payments only. It does not collect or move real money. Phone verification is not active yet.</div><button class=\"submit\" type=\"submit\">Create group</button></form><div class=\"status\" id=\"createStatus\"></div></section>\n<section class=\"panel\" id=\"joinPanel\"><h3>Join a savings group</h3><form id=\"joinForm\"><div class=\"formgrid\">\n<div class=\"field full\"><label>Group ID</label><input name=\"groupId\" id=\"joinGroupId\" required placeholder=\"Paste group ID\"></div>\n<div class=\"field full\"><label>Invitation code</label><input name=\"inviteCode\" id=\"joinInvite\" required placeholder=\"Paste invite code\"></div>\n<div class=\"field full\"><label>Your full name</label><input name=\"fullName\" required maxlength=\"120\"></div>\n<div class=\"field full\"><label>Your phone number (international format)</label><input name=\"phone\" required type=\"tel\" placeholder=\"+2348012345678\"></div>\n</div><label style=\"display:flex;gap:8px;align-items:flex-start;font-size:12px;margin-top:13px\"><input type=\"checkbox\" required> I have reviewed and accept the current group rules.</label><button class=\"submit\" type=\"submit\">Join group</button></form><div class=\"status\" id=\"joinStatus\"></div></section>\n<section class=\"panel\" id=\"detailPanel\"><button class=\"back\" id=\"back\">← All groups</button><div id=\"detail\"></div></section>\n<div class=\"footer\">Digital Ajo · Preview environment · Sandbox only · No real deposits or payouts</div>\n</div>\n<script>\nconst $=id=>document.getElementById(id);let selectedGroup=null;\nfunction panel(id){for(const p of [\"createPanel\",\"joinPanel\",\"detailPanel\"])$(p).classList.remove(\"show\");if(id)$(id).classList.add(\"show\");}\nfunction naira(kobo){return \"₦\"+(Number(kobo)/100).toLocaleString(\"en-NG\",{maximumFractionDigits:2});}\nasync function api(path,method=\"GET\",body){const r=await fetch(path,{method,headers:{\"content-type\":\"application/json\"},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok)throw new Error(d.error||\"Request failed\");return d;}\nasync function loadGroups(){try{const d=await api(\"/v1/groups\");$(\"groupCount\").textContent=d.groups.length+\" groups\";$(\"groups\").innerHTML=d.groups.length?d.groups.map(g=>'<div class=\"group\" data-id=\"'+g.id+'\"><div><strong>'+escapeHtml(g.name)+'</strong><small>'+naira(g.contribution_kobo)+' · '+g.frequency+' · '+g.joined_members+'/'+g.member_count+' members</small></div><span class=\"pill\">'+g.status+'</span></div>').join(\"\"):'<div class=\"empty\">No savings groups yet. Create your first group to get started.</div>';document.querySelectorAll(\".group\").forEach(el=>el.addEventListener(\"click\",()=>openGroup(el.dataset.id)));}catch(e){$(\"groups\").innerHTML='<div class=\"empty\">'+escapeHtml(e.message)+'</div>';}}\nfunction escapeHtml(s){return String(s).replace(/[&<>\"']/g,c=>({\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"}[c]));}\nasync function openGroup(id){panel(\"detailPanel\");$(\"detail\").textContent=\"Loading group…\";try{const d=await api(\"/v1/groups/\"+id);selectedGroup=d.group;$(\"detail\").innerHTML='<h3>'+escapeHtml(d.group.name)+'</h3><p class=\"muted\">'+naira(d.group.contribution_kobo)+' per member · '+d.group.frequency+' · '+d.members.length+'/'+d.group.member_count+' members</p><div class=\"actions\"><button class=\"btn\" id=\"makeInvite\">Create invite link</button><button class=\"btn alt\" id=\"refreshDetail\">Refresh</button></div><div class=\"notice\">Invite creation currently checks the organizer phone number. OTP and signed-in member permissions are not enabled in this preview.</div><div id=\"inviteOutput\" class=\"status\"></div><h3 style=\"margin-top:22px\">Members</h3><div class=\"members\">'+d.members.map(m=>'<div class=\"item\"><span>'+escapeHtml(m.full_name||\"Member\")+' · position '+m.position+'</span><b>'+m.status+'</b></div>').join(\"\")+'</div><h3 style=\"margin-top:22px\">Cycles</h3><div class=\"cycles\">'+(d.cycles.length?d.cycles.map(c=>'<div class=\"item\"><span>Cycle '+c.cycle_number+' · recipient '+escapeHtml(c.recipient_name||\"Member\")+'<br><small>'+new Date(c.opens_at).toLocaleDateString()+' · '+c.paid_members+'/'+d.group.member_count+' paid</small></span><b>'+c.status+'</b></div>').join(\"\"):'<div class=\"muted\">Cycles are generated when the group is full.</div>')+'</div>'; $(\"makeInvite\").addEventListener(\"click\",()=>makeInvite(id));$(\"refreshDetail\").addEventListener(\"click\",()=>openGroup(id));}catch(e){$(\"detail\").textContent=e.message;}}\nasync function makeInvite(id){const phone=prompt(\"Enter the organizer phone number in international format:\");if(!phone)return;try{const d=await api(\"/v1/groups/\"+id+\"/invitations\",\"POST\",{createdByPhoneE164:phone,maxUses:10,expiresInHours:72});const link=location.origin+\"/?group=\"+encodeURIComponent(id)+\"&invite=\"+encodeURIComponent(d.invitation.inviteCode);$(\"inviteOutput\").textContent=\"Share this invitation link (expires \"+new Date(d.invitation.expiresAt).toLocaleString()+\"):\\n\"+link+\"\\nCode: \"+d.invitation.inviteCode; if(navigator.clipboard)navigator.clipboard.writeText(link).catch(()=>{});}catch(e){$(\"inviteOutput\").textContent=e.message;}}\n$(\"newGroup\").onclick=()=>panel(\"createPanel\");$(\"joinToggle\").onclick=()=>panel(\"joinPanel\");$(\"back\").onclick=()=>{panel(null);selectedGroup=null;loadGroups();};\n$(\"createForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const amount=Math.round(Number(f.get(\"amount\"))*100);const n=Number(f.get(\"members\"));const order=Array.from({length:n},(_,i)=>i+1);const payload={config:{name:f.get(\"name\"),contributionKobo:amount,frequency:f.get(\"frequency\"),memberCount:n,startDate:new Date(f.get(\"startDate\")+\"T00:00:00Z\").toISOString(),payoutMethod:\"fixed\",platformFeeKobo:0,gracePeriodHours:Number(f.get(\"grace\")),lateFeeKobo:0,defaultPolicy:\"delay_payout\"},payoutOrder:order,organizer:{phoneE164:f.get(\"phone\"),fullName:f.get(\"fullName\")}};try{const d=await api(\"/v1/groups\",\"POST\",payload);$(\"createStatus\").textContent=\"Group created. Group ID: \"+d.group.id; e.target.reset();panel(null);await loadGroups();await openGroup(d.group.id);}catch(err){$(\"createStatus\").textContent=err.message;}};\n$(\"joinForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const d=await api(\"/v1/groups/\"+encodeURIComponent(f.get(\"groupId\"))+\"/join\",\"POST\",{phoneE164:f.get(\"phone\"),fullName:f.get(\"fullName\"),inviteCode:f.get(\"inviteCode\"),acceptedRulesVersion:1});$(\"joinStatus\").textContent=\"You joined at member position \"+d.membership.position;await loadGroups();await openGroup(f.get(\"groupId\"));}catch(err){$(\"joinStatus\").textContent=err.message;}};\nconst params=new URLSearchParams(location.search);if(params.has(\"group\")&&params.has(\"invite\")){$(\"joinGroupId\").value=params.get(\"group\");$(\"joinInvite\").value=params.get(\"invite\");panel(\"joinPanel\");}\nconst date=new Date();$(\"createForm\").elements.startDate.value=date.toISOString().slice(0,10);loadGroups();\n</script></body></html>"));



app.get("/health", async (_request, reply) => {
  if (!database) return reply.code(503).send({ status: "degraded", service: "digital-ajo-api", database: "not_configured", mode: "sandbox" });
  try { await database.query("SELECT 1"); return { status: "ok", service: "digital-ajo-api", database: "connected", mode: "sandbox" }; }
  catch { return reply.code(503).send({ status: "degraded", service: "digital-ajo-api", database: "unavailable", mode: "sandbox" }); }
});
app.addHook("onClose", async () => { await database?.end(); });


const authSecret = process.env.AUTH_OTP_SECRET;
const termiiApiKey = process.env.TERMII_API_KEY;
const termiiSenderId = process.env.TERMII_SENDER_ID || "N-Alert";
const termiiBaseUrl = (process.env.TERMII_BASE_URL || "https://api.ng.termii.com/api").replace(/\/$/, "");
const otpDigest = (phone: string, code: string) => createHmac("sha256", authSecret ?? "").update(phone + ":" + code).digest("hex");
const safeHexEqual = (left: string, right: string) => {
  if (!/^[a-f0-9]{64}$/i.test(left) || !/^[a-f0-9]{64}$/i.test(right)) return false;
  return timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
};

type SessionUser = { id: string; phone_e164: string; full_name: string | null; verification_tier: number };
async function getSessionUser(authorization: string | undefined): Promise<SessionUser | null> {
  if (!database) return null;
  const token = authorization?.match(/^Bearer ([A-Za-z0-9_-]{32,})$/)?.[1];
  if (!token) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const result = await database.query(
    "SELECT u.id,u.phone_e164,u.full_name,u.verification_tier FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now()",
    [hash]
  );
  return result.rowCount ? result.rows[0] as SessionUser : null;
}
async function requireSession(authorization: string | undefined, reply: { code: (status: number) => { send: (body: unknown) => unknown } }): Promise<SessionUser | null> {
  const user = await getSessionUser(authorization);
  if (!user) { reply.code(401).send({ error: "A valid signed-in session is required" }); return null; }
  return user;
}

app.post<{ Body: { phoneE164: string } }>("/v1/auth/otp/request", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database unavailable" });
  const phone = request.body?.phoneE164;
  if (typeof phone !== "string" || !/^\+[1-9]\d{7,14}$/.test(phone)) return reply.code(400).send({ error: "Valid phoneE164 required" });
  if (!authSecret || !termiiApiKey || !termiiSenderId) return reply.code(503).send({ error: "Termii SMS is not configured. Add the API key and approved sender ID in deployment secrets." });
  const recent = await database.query("SELECT count(*)::int AS count FROM auth_challenges WHERE phone_e164=$1 AND created_at > now()-interval '1 hour'",[phone]);
  if (Number(recent.rows[0].count) >= 5) return reply.code(429).send({ error: "Too many codes requested. Try again later." });
  const code = String(randomInt(100000, 1000000));
  const codeHash = otpDigest(phone, code);
  const challenge = await database.query("INSERT INTO auth_challenges(phone_e164,code_hash,expires_at) VALUES ($1,$2,now()+interval '5 minutes') RETURNING id",[phone,codeHash]);
  try {
    const termiiPhone = phone.replace(/^\+/, "");
    const delivery = await fetch(termiiBaseUrl + "/sms/send", {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        api_key: termiiApiKey,
        to: termiiPhone,
        from: termiiSenderId,
        sms: "Your Digital Ajo verification code is " + code + ". It expires in 5 minutes. Do not share this code.",
        type: "plain",
        channel: "generic"
      })
    });
    const providerResult = await delivery.json().catch(() => ({})) as { message?: string; message_id?: string; code?: string };
    if (!delivery.ok || !providerResult.message_id) {
      request.log.warn({ status: delivery.status, providerCode: providerResult.code, providerMessage: providerResult.message }, "Termii SMS delivery rejected");
      throw new Error("Termii did not accept the SMS request");
    }
    return reply.code(202).send({challengeId:challenge.rows[0].id,expiresInSeconds:300,message:"Verification code sent."});
  } catch (error) {
    await database.query("DELETE FROM auth_challenges WHERE id=$1",[challenge.rows[0].id]);
    request.log.error(error);
    return reply.code(502).send({error:"Could not deliver verification code"});
  }
});

app.post<{ Body: { challengeId:string; phoneE164:string; code:string } }>("/v1/auth/otp/verify",async(request,reply)=>{
  if(!database)return reply.code(503).send({error:"Database unavailable"});
  const {challengeId,phoneE164,code}=request.body||{};
  if(typeof challengeId!=="string"||typeof phoneE164!=="string"||typeof code!=="string"||!/^\d{6}$/.test(code))return reply.code(400).send({error:"Challenge, phone and six-digit code required"});
  if(!authSecret)return reply.code(503).send({error:"Authentication is not configured"});
  const client=await database.connect();
  try{
    await client.query("BEGIN");
    const result=await client.query("SELECT * FROM auth_challenges WHERE id=$1 AND phone_e164=$2 FOR UPDATE",[challengeId,phoneE164]);
    if(!result.rowCount){await client.query("ROLLBACK");return reply.code(400).send({error:"Invalid or expired code"});}
    const challenge=result.rows[0];
    if(challenge.consumed_at||new Date(challenge.expires_at).getTime()<Date.now()||Number(challenge.attempts)>=5){await client.query("ROLLBACK");return reply.code(400).send({error:"Invalid or expired code"});}
    const supplied=otpDigest(phoneE164,code);
    if(!safeHexEqual(supplied,String(challenge.code_hash).trim())){await client.query("UPDATE auth_challenges SET attempts=attempts+1 WHERE id=$1",[challengeId]);await client.query("COMMIT");return reply.code(400).send({error:"Invalid or expired code"});}
    await client.query("UPDATE auth_challenges SET consumed_at=now() WHERE id=$1",[challengeId]);
    const user=await client.query("INSERT INTO users(phone_e164) VALUES ($1) ON CONFLICT(phone_e164) DO UPDATE SET updated_at=now() RETURNING id,phone_e164,full_name,verification_tier",[phoneE164]);
    const token=randomBytes(32).toString("base64url");
    const tokenHash=createHash("sha256").update(token).digest("hex");
    await client.query("INSERT INTO auth_sessions(user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '30 days')",[user.rows[0].id,tokenHash]);
    await client.query("COMMIT");
    return reply.send({user:user.rows[0],accessToken:token,tokenType:"Bearer",expiresInSeconds:2592000});
  }catch(error){await client.query("ROLLBACK");request.log.error(error);return reply.code(500).send({error:"Could not verify code"});}
  finally{client.release();}
});

app.get("/v1/auth/me",async(request,reply)=>{
  if(!database)return reply.code(503).send({error:"Database unavailable"});
  const token=request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if(!token)return reply.code(401).send({error:"Authentication required"});
  const hash=createHash("sha256").update(token).digest("hex");
  const result=await database.query("SELECT u.id,u.phone_e164,u.full_name,u.verification_tier FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now()",[hash]);
  if(!result.rowCount)return reply.code(401).send({error:"Session expired"});
  return {user:result.rows[0]};
});

app.get("/v1/system/readiness", async (_request, reply) => {
  const checks = {
    database: !!database,
    otp: !!(authSecret && termiiApiKey && termiiSenderId),
    payments: !!(process.env.PAYMENTS_PROVIDER && process.env.PAYMENTS_API_KEY && process.env.PAYMENTS_WEBHOOK_SECRET),
    kyc: !!(process.env.KYC_PROVIDER && process.env.KYC_API_KEY),
    admin: !!process.env.ADMIN_API_TOKEN
  };
  const blockers = Object.entries(checks).filter(([key, ready]) => key !== "database" && !ready).map(([key]) => key);
  if (!checks.database) blockers.unshift("database");
  return reply.send({ mode: "sandbox", readyForLiveMoney: false, checks, blockers, note: "Live money remains disabled until licensed payment, KYC, SMS and operational controls are configured and verified." });
});

app.post<{ Params: { groupId: string }; Body: { cycleId: string; subject: string; description: string } }>("/v1/groups/:groupId/disputes", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database unavailable" });
  const user = await requireSession(request.headers.authorization, reply); if (!user) return;
  const { cycleId, subject, description } = request.body || {};
  if (typeof cycleId !== "string" || typeof subject !== "string" || subject.trim().length < 5 || subject.length > 120 || typeof description !== "string" || description.trim().length < 20 || description.length > 4000) return reply.code(400).send({ error: "A cycleId, subject (5–120 characters) and description (20–4000 characters) are required" });
  const member = await database.query("SELECT m.id FROM memberships m JOIN cycles c ON c.group_id=m.group_id WHERE m.group_id=$1 AND c.id=$2 AND m.user_id=$3 AND m.status='joined'", [request.params.groupId, cycleId, user.id]);
  if (!member.rowCount) return reply.code(404).send({ error: "Group cycle or membership not found" });
  const created = await database.query("INSERT INTO disputes(cycle_id,raised_by,subject,description,evidence) VALUES ($1,$2,$3,$4,'[]'::jsonb) RETURNING id,status,subject,description,created_at", [cycleId,user.id,subject.trim(),description.trim()]);
  await database.query("INSERT INTO audit_log(actor_user_id,action,entity_type,entity_id,after_state) VALUES ($1,'dispute.created','dispute',$2,$3::jsonb)", [user.id,created.rows[0].id,JSON.stringify({groupId:request.params.groupId,cycleId})]);
  await database.query("INSERT INTO notifications(user_id,type,title,body) SELECT organizer_id,'dispute.opened','New group dispute',$2 FROM groups WHERE id=$1", [request.params.groupId,`A member opened a dispute: ${subject.trim()}`]);
  return reply.code(201).send({ dispute: created.rows[0] });
});

app.get("/v1/groups/:groupId/disputes", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database unavailable" });
  const user = await requireSession(request.headers.authorization, reply); if (!user) return;
  const member = await database.query("SELECT 1 FROM memberships WHERE group_id=$1 AND user_id=$2 AND status='joined'", [ (request.params as {groupId:string}).groupId, user.id ]);
  if (!member.rowCount) return reply.code(404).send({ error: "Group not found" });
  const rows = await database.query("SELECT d.id,d.cycle_id,d.subject,d.description,d.status,d.resolution,d.created_at,d.resolved_at,u.full_name AS raised_by_name FROM disputes d JOIN cycles c ON c.id=d.cycle_id JOIN users u ON u.id=d.raised_by WHERE c.group_id=$1 ORDER BY d.created_at DESC LIMIT 100", [(request.params as {groupId:string}).groupId]);
  return { disputes: rows.rows };
});

app.post<{ Params: { disputeId: string }; Body: { status: "resolved" | "rejected"; resolution: string } }>("/v1/disputes/:disputeId/resolve", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database unavailable" });
  const user = await requireSession(request.headers.authorization, reply); if (!user) return;
  const { status, resolution } = request.body || {};
  if (!["resolved","rejected"].includes(status) || typeof resolution !== "string" || resolution.trim().length < 10 || resolution.length > 2000) return reply.code(400).send({ error: "Choose resolved or rejected and provide a 10–2000 character explanation" });
  const dispute = await database.query("SELECT d.id,d.status,g.organizer_id FROM disputes d JOIN cycles c ON c.id=d.cycle_id JOIN groups g ON g.id=c.group_id WHERE d.id=$1", [request.params.disputeId]);
  if (!dispute.rowCount) return reply.code(404).send({ error: "Dispute not found" });
  if (dispute.rows[0].organizer_id !== user.id) return reply.code(403).send({ error: "Only the group organizer can resolve this dispute" });
  if (["resolved","rejected"].includes(dispute.rows[0].status)) return reply.code(409).send({ error: "This dispute has already been closed" });
  const updated = await database.query("UPDATE disputes SET status=$2,resolution=$3,resolved_at=now(),updated_at=now() WHERE id=$1 RETURNING id,status,resolution,resolved_at", [request.params.disputeId,status,resolution.trim()]);
  await database.query("INSERT INTO audit_log(actor_user_id,action,entity_type,entity_id,before_state,after_state) VALUES ($1,'dispute.resolved','dispute',$2,$3::jsonb,$4::jsonb)", [user.id,request.params.disputeId,JSON.stringify({status:dispute.rows[0].status}),JSON.stringify(updated.rows[0])]);
  await database.query("INSERT INTO notifications(user_id,type,title,body) SELECT raised_by,'dispute.updated','Dispute updated',$2 FROM disputes WHERE id=$1", [request.params.disputeId,`Your dispute has been ${status}. ${resolution.trim()}`]);
  return { dispute: updated.rows[0] };
});

app.get("/v1/reliability/me", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database unavailable" });
  const user = await requireSession(request.headers.authorization, reply); if (!user) return;
  const rows = await database.query("SELECT event_type,points_delta,explanation,created_at FROM reliability_events WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100", [user.id]);
  if (!rows.rowCount) return { label: "New member", score: null, explanation: "A reliability score appears after eligible contribution history exists.", events: [] };
  const total = rows.rows.reduce((n: number, e: {points_delta:number}) => n + Number(e.points_delta), 0);
  const score = Math.max(0,Math.min(100,70+total));
  return { label: "Reliability score", score, explanation: "Calculated from recorded contribution and dispute events. You can challenge an incorrect event through a group dispute.", events: rows.rows };
});

app.get("/v1/notifications", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database unavailable" });
  const user = await requireSession(request.headers.authorization, reply); if (!user) return;
  const rows = await database.query("SELECT id,type,title,body,read_at,created_at FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100", [user.id]);
  return { notifications: rows.rows };
});
app.post<{ Params: { notificationId: string } }>("/v1/notifications/:notificationId/read", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database unavailable" });
  const user = await requireSession(request.headers.authorization, reply); if (!user) return;
  const result = await database.query("UPDATE notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND user_id=$2 RETURNING id,read_at", [request.params.notificationId,user.id]);
  if (!result.rowCount) return reply.code(404).send({ error: "Notification not found" });
  return { notification: result.rows[0] };
});

app.get("/v1/dashboard", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database unavailable" });
  const signedIn = await requireSession(request.headers.authorization, reply);
  if (!signedIn) return;
  const [groupStats, contributionStats, payoutStats, recent, upcoming] = await Promise.all([
    database.query("SELECT count(*)::int AS total,count(*) FILTER (WHERE g.status='active')::int AS active FROM memberships m JOIN groups g ON g.id=m.group_id WHERE m.user_id=$1 AND m.status='joined'",[signedIn.id]),
    database.query("SELECT count(*)::int AS count,COALESCE(sum(c.amount_kobo),0)::text AS total_kobo FROM contributions c JOIN memberships m ON m.id=c.membership_id WHERE m.user_id=$1 AND c.status='confirmed'",[signedIn.id]),
    database.query("SELECT count(*)::int AS count,COALESCE(sum(p.amount_kobo),0)::text AS total_kobo FROM payouts p JOIN memberships m ON m.id=p.membership_id WHERE m.user_id=$1 AND p.status IN ('simulated','sent','confirmed')",[signedIn.id]),
    database.query(`SELECT * FROM (
      SELECT 'contribution' AS kind,c.amount_kobo,c.paid_at AS occurred_at,c.payment_reference AS reference,g.name AS group_name
        FROM contributions c JOIN memberships m ON m.id=c.membership_id JOIN cycles cy ON cy.id=c.cycle_id JOIN groups g ON g.id=cy.group_id
       WHERE m.user_id=$1 AND c.status='confirmed'
      UNION ALL
      SELECT 'payout' AS kind,p.amount_kobo,p.sent_at AS occurred_at,p.partner_reference AS reference,g.name AS group_name
        FROM payouts p JOIN memberships m ON m.id=p.membership_id JOIN cycles cy ON cy.id=p.cycle_id JOIN groups g ON g.id=cy.group_id
       WHERE m.user_id=$1
    ) activity ORDER BY occurred_at DESC NULLS LAST LIMIT 20`,[signedIn.id]),
    database.query(`SELECT g.id AS group_id,g.name AS group_name,c.cycle_number,c.due_at,c.status,
      (c.recipient_membership_id=m.id) AS is_my_payout
      FROM memberships m JOIN groups g ON g.id=m.group_id JOIN cycles c ON c.group_id=g.id
      WHERE m.user_id=$1 AND m.status='joined' AND c.status IN ('scheduled','open','collecting','held')
      ORDER BY c.due_at LIMIT 10`,[signedIn.id])
  ]);
  return { user: { id:signedIn.id,phoneE164:signedIn.phone_e164,fullName:signedIn.full_name }, groups:groupStats.rows[0], contributions:contributionStats.rows[0], payouts:payoutStats.rows[0], recent:recent.rows, upcoming:upcoming.rows, sandbox:true };
});

app.post("/v1/auth/logout",async(request,reply)=>{
  if(!database)return reply.code(503).send({error:"Database unavailable"});
  const token=request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if(!token)return reply.code(401).send({error:"Authentication required"});
  const hash=createHash("sha256").update(token).digest("hex");
  await database.query("UPDATE auth_sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL",[hash]);
  return reply.code(204).send();
});

type CreateGroupBody = { config: Omit<GroupConfig, "startDate"> & { startDate: string }; payoutOrder: number[]; organizer: { phoneE164: string; fullName?: string } };

app.post<{ Body: CreateGroupBody }>("/v1/groups", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database is required" });
  const signedIn = await requireSession(request.headers.authorization, reply);
  if (!signedIn) return;
  const body = request.body;
  try {
    if (!body?.organizer || body.organizer.phoneE164 !== signedIn.phone_e164) {
      return reply.code(403).send({ error: "Organizer phone must match the verified signed-in account" });
    }
    if (body.organizer.fullName && body.organizer.fullName.length > 120) {
      return reply.code(400).send({ error: "Organizer name is too long" });
    }
    if (!body.config || typeof body.config !== "object" || typeof body.config.startDate !== "string") {
      return reply.code(400).send({ error: "A valid group config and startDate are required" });
    }
    const config: GroupConfig = { ...body.config, startDate: new Date(body.config.startDate) };
    if (Number.isNaN(config.startDate.getTime())) {
      return reply.code(400).send({ error: "A valid startDate is required" });
    }
    // Validate the full group configuration and payout order before any database writes.
    const preview = new AjoService().createGroup(config, body.payoutOrder);
    const client = await database.connect();
    try {
      await client.query("BEGIN");
      const userId = signedIn.id;
      if (body.organizer.fullName && !signedIn.full_name) await client.query("UPDATE users SET full_name=$2,updated_at=now() WHERE id=$1", [userId, body.organizer.fullName]);
      const inserted = await client.query(
        `INSERT INTO groups(organizer_id, name, contribution_kobo, frequency, member_count, start_date, payout_method, payout_order, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,'draft') RETURNING id, created_at`,
        [userId, config.name.trim(), config.contributionKobo, config.frequency, config.memberCount,
         config.startDate.toISOString().slice(0,10), config.payoutMethod, JSON.stringify(body.payoutOrder)]
      );
      const groupId = inserted.rows[0].id as string;
      await client.query(
        `INSERT INTO group_rules(group_id, version, grace_period_hours, late_fee_kobo, default_policy, platform_fee_kobo)
         VALUES ($1,1,$2,$3,$4,$5)`,
        [groupId, config.gracePeriodHours, config.lateFeeKobo, config.defaultPolicy, config.platformFeeKobo]
      );
      await client.query(
        `INSERT INTO memberships(group_id, user_id, position, status, joined_at, accepted_rules_version)
         VALUES ($1,$2,1,'joined',now(),1)`,
        [groupId, userId]
      );
      await client.query(
        `INSERT INTO audit_log(actor_user_id, action, entity_type, entity_id, after_state)
         VALUES ($1,'group.created','group',$2,$3::jsonb)`,
        [userId, groupId, JSON.stringify({ name: config.name.trim(), memberCount: config.memberCount, frequency: config.frequency })]
      );
      await client.query("COMMIT");
      return reply.code(201).send({ group: { ...preview, id: groupId, status: "draft" }, persisted: true, sandbox: true });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return reply.code(400).send({ error: error instanceof Error ? error.message : "Invalid group" });
  }
});

app.get("/v1/groups", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database is required" });
  const signedIn = await requireSession(request.headers.authorization, reply);
  if (!signedIn) return;
  const result = await database.query(
    `SELECT g.id, g.name, g.contribution_kobo, g.frequency, g.member_count, g.start_date,
            g.payout_method, g.status, g.created_at, u.full_name AS organizer_name,
            r.grace_period_hours, r.late_fee_kobo, r.default_policy, r.platform_fee_kobo,
            (SELECT count(*)::int FROM memberships m WHERE m.group_id = g.id AND m.status = 'joined') AS joined_members
       FROM groups g JOIN users u ON u.id = g.organizer_id
       JOIN group_rules r ON r.group_id = g.id AND r.version = g.rules_version
       JOIN memberships mine ON mine.group_id=g.id AND mine.user_id=$1 AND mine.status='joined'
      ORDER BY g.created_at DESC LIMIT 100`,[signedIn.id]
  );
  return { groups: result.rows, persisted: true, sandbox: true };
});

app.get<{ Params: { groupId: string } }>("/v1/groups/:groupId", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database is required" });
  const signedIn = await requireSession(request.headers.authorization, reply);
  if (!signedIn) return;
  const access = await database.query("SELECT 1 FROM memberships WHERE group_id=$1 AND user_id=$2 AND status='joined'",[request.params.groupId,signedIn.id]);
  if (!access.rowCount) return reply.code(404).send({ error: "Group not found" });
  const group = await database.query(
    `SELECT g.id,g.name,g.contribution_kobo,g.frequency,g.member_count,g.start_date,g.payout_method,g.payout_order,g.status,g.rules_version,
            r.grace_period_hours,r.late_fee_kobo,r.default_policy,r.platform_fee_kobo,u.full_name AS organizer_name,(g.organizer_id=$2) AS is_organizer
       FROM groups g JOIN users u ON u.id=g.organizer_id
       JOIN group_rules r ON r.group_id=g.id AND r.version=g.rules_version WHERE g.id=$1`,
    [request.params.groupId,signedIn.id]);
  if (!group.rowCount) return reply.code(404).send({ error: "Group not found" });
  const [members,cycles] = await Promise.all([
    database.query(`SELECT m.id,m.position,m.status,m.joined_at,m.accepted_rules_version,u.full_name,(m.user_id=$2) AS is_current_user
      FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.group_id=$1 ORDER BY m.position`,[request.params.groupId,signedIn.id]),
    database.query(`SELECT c.id,c.cycle_number,c.opens_at,c.due_at,c.grace_ends_at,c.status,
       u.full_name AS recipient_name,m.position AS recipient_position,
       (SELECT count(*)::int FROM contributions x WHERE x.cycle_id=c.id AND x.status='confirmed') AS paid_members,
       (SELECT COALESCE(sum(x.amount_kobo),0)::text FROM contributions x WHERE x.cycle_id=c.id AND x.status='confirmed') AS paid_kobo,
       p.amount_kobo AS payout_kobo,p.status AS payout_status
      FROM cycles c JOIN memberships m ON m.id=c.recipient_membership_id JOIN users u ON u.id=m.user_id
      LEFT JOIN payouts p ON p.cycle_id=c.id WHERE c.group_id=$1 ORDER BY c.cycle_number`,[request.params.groupId])
  ]);
  return { group:group.rows[0],members:members.rows,cycles:cycles.rows,persisted:true,sandbox:true };
});

app.get<{ Params: { groupId: string } }>("/v1/groups/:groupId/ledger", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database is required" });
  const signedIn = await requireSession(request.headers.authorization, reply);
  if (!signedIn) return;
  const access = await database.query("SELECT 1 FROM memberships WHERE group_id=$1 AND user_id=$2 AND status='joined'",[request.params.groupId,signedIn.id]);
  if (!access.rowCount) return reply.code(404).send({ error: "Group not found" });
  const result = await database.query(
    `SELECT t.reference,t.occurred_at,e.side,e.amount_kobo,a.account_code
       FROM ledger_transactions t JOIN ledger_entries e ON e.transaction_id=t.id
       JOIN ledger_accounts a ON a.id=e.account_id
      WHERE a.owner_id=$1 OR a.account_code LIKE $2
      ORDER BY t.occurred_at DESC,e.side`,
    [request.params.groupId,`%:${request.params.groupId}`]);
  return { entries:result.rows,persisted:true,sandbox:true };
});

type InvitationBody = { createdByPhoneE164: string; expiresInHours?: number; maxUses?: number };
type JoinGroupBody = { phoneE164: string; fullName?: string; inviteCode: string; acceptedRulesVersion: number };

app.post<{ Params: { groupId: string }; Body: InvitationBody }>("/v1/groups/:groupId/invitations", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database is required" });
  const signedIn = await requireSession(request.headers.authorization, reply);
  if (!signedIn) return;
  const body = request.body;
  if (!body || body.createdByPhoneE164 !== signedIn.phone_e164) return reply.code(403).send({ error: "Organizer phone must match the verified signed-in account" });
  const hours = body.expiresInHours ?? 72;
  const maxUses = body.maxUses ?? 1;
  if (!Number.isInteger(hours) || hours < 1 || hours > 720 || !Number.isInteger(maxUses) || maxUses < 1 || maxUses > 29) return reply.code(400).send({ error: "Invalid expiry or use limit" });
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const group = await client.query("SELECT g.member_count,u.id AS organizer_id FROM groups g JOIN users u ON u.id=g.organizer_id WHERE g.id=$1 AND g.organizer_id=$2 FOR UPDATE OF g", [request.params.groupId, signedIn.id]);
    if (!group.rowCount) { await client.query("ROLLBACK"); return reply.code(403).send({ error: "Only the organizer can invite members" }); }
    const count = await client.query("SELECT count(*)::int AS joined FROM memberships WHERE group_id=$1 AND status='joined'", [request.params.groupId]);
    const remaining = Number(group.rows[0].member_count) - Number(count.rows[0].joined);
    if (remaining <= 0) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "Group is full" }); }
    const inviteCode = randomBytes(24).toString("base64url");
    const tokenHash = createHash("sha256").update(inviteCode).digest("hex");
    const expiry = new Date(Date.now() + hours * 3600000);
    const allowedUses = Math.min(maxUses, remaining);
    await client.query("INSERT INTO group_invitations(group_id,token_hash,created_by,expires_at,max_uses) VALUES ($1,$2,$3,$4,$5)", [request.params.groupId, tokenHash, group.rows[0].organizer_id, expiry, allowedUses]);
    await client.query("COMMIT");
    return reply.code(201).send({ invitation: { groupId: request.params.groupId, inviteCode, expiresAt: expiry.toISOString(), maxUses: allowedUses }, sandbox: true });
  } catch (error) { await client.query("ROLLBACK"); request.log.error(error); return reply.code(500).send({ error: "Could not create invitation" }); }
  finally { client.release(); }
});

app.post<{ Params: { groupId: string }; Body: JoinGroupBody }>("/v1/groups/:groupId/join", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database is required" });
  const signedIn = await requireSession(request.headers.authorization, reply);
  if (!signedIn) return;
  const body = request.body;
  if (!body || body.phoneE164 !== signedIn.phone_e164 || typeof body.inviteCode !== "string" || body.inviteCode.length < 20 || !Number.isInteger(body.acceptedRulesVersion) || (body.fullName !== undefined && (typeof body.fullName !== "string" || body.fullName.length > 120))) return reply.code(400).send({ error: "Signed-in phone, invite code and accepted rules version required" });
  const tokenHash = createHash("sha256").update(body.inviteCode).digest("hex");
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query("SELECT i.id,i.max_uses,i.uses,i.expires_at,g.member_count,g.rules_version,g.status FROM group_invitations i JOIN groups g ON g.id=i.group_id WHERE i.group_id=$1 AND i.token_hash=$2 AND i.revoked_at IS NULL FOR UPDATE OF i,g", [request.params.groupId, tokenHash]);
    if (!found.rowCount) { await client.query("ROLLBACK"); return reply.code(404).send({ error: "Invitation not found or revoked" }); }
    const invite = found.rows[0];
    if (new Date(invite.expires_at).getTime() <= Date.now() || Number(invite.uses) >= Number(invite.max_uses)) { await client.query("ROLLBACK"); return reply.code(410).send({ error: "Invitation expired or fully used" }); }
    if (Number(invite.rules_version) !== body.acceptedRulesVersion) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "Accept the current group rules", currentRulesVersion: Number(invite.rules_version) }); }
    if (["completed","cancelled"].includes(invite.status)) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "Group is not accepting members" }); }
    const userId = signedIn.id;
    if (body.fullName && !signedIn.full_name) await client.query("UPDATE users SET full_name=$2,updated_at=now() WHERE id=$1", [userId, body.fullName]);
    const existing = await client.query("SELECT id,status FROM memberships WHERE group_id=$1 AND user_id=$2", [request.params.groupId, userId]);
    if (existing.rowCount && existing.rows[0].status === "joined") { await client.query("ROLLBACK"); return reply.code(409).send({ error: "Already a member" }); }
    const count = await client.query("SELECT count(*)::int AS joined FROM memberships WHERE group_id=$1 AND status='joined'", [request.params.groupId]);
    if (Number(count.rows[0].joined) >= Number(invite.member_count)) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "Group is full" }); }
    const slot = await client.query("SELECT n AS position FROM generate_series(1,$2::int) n WHERE NOT EXISTS (SELECT 1 FROM memberships m WHERE m.group_id=$1 AND m.position=n AND m.status='joined') ORDER BY n LIMIT 1", [request.params.groupId, invite.member_count]);
    if (!slot.rowCount) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "No member position available" }); }
    const position = Number(slot.rows[0].position);
    let membershipId: string;
    if (existing.rowCount) {
      const updated = await client.query("UPDATE memberships SET position=$2,status='joined',joined_at=now(),accepted_rules_version=$3 WHERE id=$1 RETURNING id", [existing.rows[0].id, position, body.acceptedRulesVersion]);
      membershipId = updated.rows[0].id;
    } else {
      const inserted = await client.query("INSERT INTO memberships(group_id,user_id,position,status,joined_at,accepted_rules_version) VALUES ($1,$2,$3,'joined',now(),$4) RETURNING id", [request.params.groupId, userId, position, body.acceptedRulesVersion]);
      membershipId = inserted.rows[0].id;
    }
    await client.query("UPDATE group_invitations SET uses=uses+1 WHERE id=$1", [invite.id]);
    await client.query("INSERT INTO audit_log(actor_user_id,action,entity_type,entity_id,after_state) VALUES ($1,'group.member_joined','membership',$2,$3::jsonb)", [userId, membershipId, JSON.stringify({ groupId: request.params.groupId, position, acceptedRulesVersion: body.acceptedRulesVersion })]);
    const allMembers = await client.query("SELECT count(*)::int AS joined FROM memberships WHERE group_id=$1 AND status='joined'", [request.params.groupId]);
    let activated = false;
    if (Number(allMembers.rows[0].joined) === Number(invite.member_count)) {
      await client.query(`INSERT INTO cycles(group_id,cycle_number,opens_at,due_at,grace_ends_at,recipient_membership_id,status)
        SELECT g.id, n,
          (g.start_date::timestamptz + ((n-1) * CASE g.frequency WHEN 'daily' THEN interval '1 day' WHEN 'weekly' THEN interval '7 days' WHEN 'biweekly' THEN interval '14 days' ELSE interval '1 month' END)),
          (g.start_date::timestamptz + ((n-1) * CASE g.frequency WHEN 'daily' THEN interval '1 day' WHEN 'weekly' THEN interval '7 days' WHEN 'biweekly' THEN interval '14 days' ELSE interval '1 month' END)),
          (g.start_date::timestamptz + ((n-1) * CASE g.frequency WHEN 'daily' THEN interval '1 day' WHEN 'weekly' THEN interval '7 days' WHEN 'biweekly' THEN interval '14 days' ELSE interval '1 month' END) + make_interval(hours => r.grace_period_hours)),
          m.id, 'scheduled'
        FROM groups g JOIN group_rules r ON r.group_id=g.id AND r.version=g.rules_version
        JOIN LATERAL generate_series(1,g.member_count) n ON true
        JOIN memberships m ON m.group_id=g.id AND m.position=(g.payout_order->>(n-1))::int AND m.status='joined'
        WHERE g.id=$1 ON CONFLICT(group_id,cycle_number) DO NOTHING`, [request.params.groupId]);
      await client.query("UPDATE groups SET status='active' WHERE id=$1", [request.params.groupId]);
      activated = true;
    }
    await client.query("COMMIT");
    return reply.code(201).send({ membership: { id: membershipId, groupId: request.params.groupId, userId, position, status: "joined", acceptedRulesVersion: body.acceptedRulesVersion }, groupActivated: activated, sandbox: true });
  } catch (error) { await client.query("ROLLBACK"); request.log.error(error); return reply.code(500).send({ error: "Could not join group" }); }
  finally { client.release(); }
});

app.post<{
  Params: { groupId: string };
  Body: { cycleNumber: number; memberPosition: number; amountKobo: number; idempotencyKey: string };
}>("/v1/groups/:groupId/contributions/mock", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database is required" });
  const signedIn = await requireSession(request.headers.authorization, reply);
  if (!signedIn) return;
  const body = request.body;
  if (!body || !Number.isInteger(body.cycleNumber) || body.cycleNumber < 1 ||
      !Number.isInteger(body.memberPosition) || body.memberPosition < 1 ||
      !Number.isSafeInteger(body.amountKobo) || body.amountKobo < 1 ||
      typeof body.idempotencyKey !== "string" || body.idempotencyKey.length < 8 || body.idempotencyKey.length > 160) {
    return reply.code(400).send({ error: "Valid cycleNumber, memberPosition, amountKobo and idempotencyKey are required" });
  }
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [body.idempotencyKey]);
    const requestFingerprint = [signedIn.id,request.params.groupId,body.cycleNumber,body.amountKobo].join(":");
    const previous = await client.query("SELECT operation,response FROM idempotency_keys WHERE key=$1 FOR UPDATE", [body.idempotencyKey]);
    if (previous.rowCount) {
      if (previous.rows[0].operation !== "mock_contribution" || previous.rows[0].response?.requestFingerprint !== requestFingerprint) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "Idempotency key was already used for a different request" }); }
      const replay = { ...previous.rows[0].response };
      delete replay.requestFingerprint;
      await client.query("COMMIT");
      return reply.code(200).send({ ...replay, replayed: true });
    }
    const cycle = await client.query(
      `SELECT c.id AS cycle_id,c.status AS cycle_status,c.opens_at,c.due_at,g.contribution_kobo,m.id AS membership_id
         FROM cycles c JOIN groups g ON g.id=c.group_id
         JOIN memberships m ON m.group_id=g.id AND m.user_id=$3 AND m.status='joined'
        WHERE c.group_id=$1 AND c.cycle_number=$2
        FOR UPDATE OF c,m`,
      [request.params.groupId, body.cycleNumber, signedIn.id]
    );
    if (!cycle.rowCount) { await client.query("ROLLBACK"); return reply.code(404).send({ error: "Active cycle or joined member position not found" }); }
    const row = cycle.rows[0];
    const ownPosition = await client.query("SELECT position FROM memberships WHERE id=$1",[row.membership_id]);
    if (Number(body.memberPosition) !== Number(ownPosition.rows[0]?.position)) { await client.query("ROLLBACK"); return reply.code(403).send({ error: "Contribution must belong to your own membership" }); }
    if (row.cycle_status === "closed" || row.cycle_status === "paid") { await client.query("ROLLBACK"); return reply.code(409).send({ error: "Cycle is closed" }); }
    if (new Date(row.opens_at).getTime() > Date.now()) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "Contribution window has not opened" }); }
    if (BigInt(body.amountKobo) !== BigInt(row.contribution_kobo)) { await client.query("ROLLBACK"); return reply.code(400).send({ error: "Contribution must match the agreed group amount" }); }
    const reference = "MOCK-PAY-" + randomBytes(12).toString("hex").toUpperCase();
    const inserted = await client.query(
      `INSERT INTO contributions(cycle_id,membership_id,amount_kobo,status,paid_at,payment_reference,idempotency_key)
       VALUES ($1,$2,$3,'confirmed',now(),$4,$5) RETURNING id,cycle_id,membership_id,amount_kobo,status,paid_at,payment_reference`,
      [row.cycle_id,row.membership_id,body.amountKobo,reference,body.idempotencyKey]
    );
    const reliabilityType = Date.now() <= new Date(row.due_at).getTime() ? "on_time_contribution" : "late_contribution";
    await client.query("INSERT INTO reliability_events(user_id,group_id,cycle_id,event_type,points_delta,explanation) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING", [signedIn.id,request.params.groupId,row.cycle_id,reliabilityType,reliabilityType === "on_time_contribution" ? 2 : -2,reliabilityType === "on_time_contribution" ? "Contribution confirmed by the cycle due date." : "Contribution confirmed after the cycle due date."]);
    await client.query("INSERT INTO notifications(user_id,type,title,body) VALUES ($1,'contribution.confirmed','Contribution recorded',$2)", [signedIn.id,`Your sandbox contribution of ${body.amountKobo} kobo was recorded for cycle ${body.cycleNumber}.`]);
    await client.query("INSERT INTO ledger_accounts(account_code,owner_type,owner_id) VALUES ($1,'group',$2),($3,'system',NULL) ON CONFLICT(account_code) DO NOTHING",
      [`group_funds:${request.params.groupId}`,request.params.groupId,`mock_partner_clearing:${request.params.groupId}`]);
    const transaction = await client.query("INSERT INTO ledger_transactions(reference,occurred_at) VALUES ($1,now()) RETURNING id",[reference]);
    await client.query(
      `INSERT INTO ledger_entries(transaction_id,account_id,side,amount_kobo)
       SELECT $1::uuid,id,'debit',$3 FROM ledger_accounts WHERE account_code=$2
       UNION ALL
       SELECT $1::uuid,id,'credit',$3 FROM ledger_accounts WHERE account_code=$4`,
      [transaction.rows[0].id,`mock_partner_clearing:${request.params.groupId}`,body.amountKobo,`group_funds:${request.params.groupId}`]);
    const response = { contribution: inserted.rows[0], ledgerReference: reference, requestFingerprint, sandbox: true };
    await client.query("INSERT INTO idempotency_keys(key,operation,response) VALUES ($1,'mock_contribution',$2::jsonb)",[body.idempotencyKey,JSON.stringify(response)]);
    await client.query("INSERT INTO audit_log(action,entity_type,entity_id,after_state) VALUES ('contribution.mock_confirmed','contribution',$1,$2::jsonb)",[inserted.rows[0].id,JSON.stringify({ groupId:request.params.groupId,cycleNumber:body.cycleNumber,memberPosition:body.memberPosition,amountKobo:body.amountKobo,reference })]);
    await client.query("COMMIT");
    return reply.code(201).send(response);
  } catch (error) {
    await client.query("ROLLBACK");
    request.log.error(error);
    const message = error instanceof Error ? error.message : "Contribution failed";
    if (message.includes("contributions_cycle_id_membership_id_key")) return reply.code(409).send({ error: "Member already contributed to this cycle" });
    return reply.code(400).send({ error: message });
  } finally { client.release(); }
});

app.post<{
  Params: { groupId: string };
  Body: { cycleNumber: number };
}>("/v1/groups/:groupId/cycles/close", async (request, reply) => {
  if (!database) return reply.code(503).send({ error: "Database is required" });
  const signedIn = await requireSession(request.headers.authorization, reply);
  if (!signedIn) return;
  const organizer = await database.query("SELECT 1 FROM groups WHERE id=$1 AND organizer_id=$2",[request.params.groupId,signedIn.id]);
  if (!organizer.rowCount) return reply.code(403).send({ error: "Only the group organizer can close a cycle" });
  if (!request.body || !Number.isInteger(request.body.cycleNumber) || request.body.cycleNumber < 1) return reply.code(400).send({ error: "Valid cycleNumber required" });
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query(
      `SELECT c.id,c.status,c.grace_ends_at,c.recipient_membership_id,g.member_count,r.default_policy,r.platform_fee_kobo,g.contribution_kobo
         FROM cycles c JOIN groups g ON g.id=c.group_id
         JOIN group_rules r ON r.group_id=g.id AND r.version=g.rules_version
        WHERE c.group_id=$1 AND c.cycle_number=$2 FOR UPDATE OF c`,
      [request.params.groupId,request.body.cycleNumber]);
    if (!found.rowCount) { await client.query("ROLLBACK"); return reply.code(404).send({ error: "Cycle not found" }); }
    const cycle = found.rows[0];
    const already = await client.query("SELECT id,amount_kobo,status FROM payouts WHERE cycle_id=$1",[cycle.id]);
    if (already.rowCount) { await client.query("COMMIT"); return reply.send({ payout:already.rows[0],replayed:true,sandbox:true }); }
    const paid = await client.query("SELECT count(*)::int AS paid,COALESCE(sum(amount_kobo),0)::text AS total FROM contributions WHERE cycle_id=$1 AND status='confirmed'",[cycle.id]);
    const paidCount = Number(paid.rows[0].paid);
    const totalKobo = BigInt(paid.rows[0].total);
    const complete = paidCount === Number(cycle.member_count);
    if (!complete && new Date(cycle.grace_ends_at).getTime() > Date.now()) {
      await client.query("COMMIT");
      return reply.send({ outcome:"collection_open",reason:"The contribution grace period is still open.",paidMembers:paidCount,requiredMembers:Number(cycle.member_count),graceEndsAt:cycle.grace_ends_at,sandbox:true });
    }
    if (!complete && cycle.default_policy !== "reduced_pot") {
      await client.query("UPDATE cycles SET status='held' WHERE id=$1",[cycle.id]);
      await client.query("COMMIT");
      return reply.send({ outcome:"payout_held",reason:"Not all contributions are confirmed; the configured policy requires resolution before payout.",paidMembers:paidCount,requiredMembers:Number(cycle.member_count),sandbox:true });
    }
    const fee = BigInt(cycle.platform_fee_kobo);
    const payoutKobo = totalKobo > fee ? totalKobo-fee : 0n;
    if (payoutKobo <= 0n) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "No payable pot is available" }); }
    const reference = "MOCK-OUT-" + randomBytes(12).toString("hex").toUpperCase();
    const payout = await client.query("INSERT INTO payouts(cycle_id,membership_id,amount_kobo,status,partner_reference) VALUES ($1,$2,$3,'simulated',$4) RETURNING id,cycle_id,membership_id,amount_kobo,status,partner_reference",
      [cycle.id,cycle.recipient_membership_id,payoutKobo.toString(),reference]);
    await client.query("INSERT INTO ledger_accounts(account_code,owner_type,owner_id) VALUES ($1,'group',$2),($3,'system',NULL) ON CONFLICT(account_code) DO NOTHING",
      [`group_funds:${request.params.groupId}`,request.params.groupId,`mock_payouts:${request.params.groupId}`]);
    const transaction = await client.query("INSERT INTO ledger_transactions(reference,occurred_at) VALUES ($1,now()) RETURNING id",[reference]);
    await client.query(
      `INSERT INTO ledger_entries(transaction_id,account_id,side,amount_kobo)
       SELECT $1::uuid,id,'debit',$3 FROM ledger_accounts WHERE account_code=$2
       UNION ALL
       SELECT $1::uuid,id,'credit',$3 FROM ledger_accounts WHERE account_code=$4`,
      [transaction.rows[0].id,`group_funds:${request.params.groupId}`,payoutKobo.toString(),`mock_payouts:${request.params.groupId}`]);
    await client.query("UPDATE cycles SET status='closed' WHERE id=$1",[cycle.id]);
    const recipient = await client.query("SELECT user_id FROM memberships WHERE id=$1",[cycle.recipient_membership_id]);
    if (recipient.rowCount) await client.query("INSERT INTO notifications(user_id,type,title,body) VALUES ($1,'payout.simulated','Payout recorded',$2)",[recipient.rows[0].user_id,`A simulated payout of ${payoutKobo.toString()} kobo was recorded for cycle ${request.body.cycleNumber}. No real money was moved.`]);
    await client.query("INSERT INTO audit_log(action,entity_type,entity_id,after_state) VALUES ('payout.simulated','payout',$1,$2::jsonb)",[payout.rows[0].id,JSON.stringify({ groupId:request.params.groupId,cycleNumber:request.body.cycleNumber,amountKobo:payoutKobo.toString(),reference })]);
    await client.query("COMMIT");
    return reply.send({ payout:payout.rows[0],complete,paidMembers:paidCount,requiredMembers:Number(cycle.member_count),sandbox:true });
  } catch (error) {
    await client.query("ROLLBACK");
    request.log.error(error);
    return reply.code(400).send({ error:error instanceof Error?error.message:"Cycle close failed" });
  } finally { client.release(); }
});

// Read-only sandbox admin view. A separate secret is required; it is disabled by default.
const adminApiToken = process.env.ADMIN_API_TOKEN;
app.get("/v1/admin/snapshot", async (request, reply) => {
  if (!adminApiToken) return reply.code(503).send({ error: "Admin access is disabled until ADMIN_API_TOKEN is configured." });
  const supplied = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1] ?? "";
  const expected = Buffer.from(adminApiToken);
  const actual = Buffer.from(supplied);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return reply.code(401).send({ error: "Admin authentication required" });
  if (!database) return reply.code(503).send({ error: "Database is required" });
  const [groups,payments,payouts,ledger] = await Promise.all([
    database.query("SELECT id,name,status,member_count FROM groups ORDER BY created_at DESC LIMIT 100"),
    database.query("SELECT c.id,c.amount_kobo,c.status,c.paid_at,c.payment_reference,cy.cycle_number FROM contributions c JOIN cycles cy ON cy.id=c.cycle_id ORDER BY c.paid_at DESC NULLS LAST LIMIT 100"),
    database.query("SELECT id,amount_kobo,status,partner_reference,sent_at FROM payouts ORDER BY sent_at DESC NULLS LAST LIMIT 100"),
    database.query("SELECT t.id,t.reference,t.occurred_at,count(e.id)::int AS entries,COALESCE(sum(e.amount_kobo) FILTER (WHERE e.side='debit'),0)::text AS debits_kobo,COALESCE(sum(e.amount_kobo) FILTER (WHERE e.side='credit'),0)::text AS credits_kobo FROM ledger_transactions t LEFT JOIN ledger_entries e ON e.transaction_id=t.id GROUP BY t.id ORDER BY t.occurred_at DESC LIMIT 100")
  ]);
  return { sandbox:true,persisted:true,groups:groups.rows,payments:payments.rows,payouts:payouts.rows,ledger:ledger.rows };
});

app.get("/admin", async (_request, reply) => reply.type("text/html; charset=utf-8").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Digital Ajo · Sandbox Admin</title>
  <style>
    :root { color-scheme: light; font-family: Inter, system-ui, sans-serif; background: #f4f7f4; color: #172a20; }
    body { margin: 0; padding: 28px 16px; }
    main { max-width: 900px; margin: auto; }
    header { display: flex; align-items: center; gap: 14px; margin-bottom: 24px; }
    .mark { width: 48px; height: 48px; border-radius: 14px; background: #0f6b4a; color: #f4ebd0; display:grid; place-items:center; font-size:25px; font-weight:700; }
    h1 { margin: 0; font-size: 23px; } p { color:#64746a; margin:5px 0 0; }
    .notice { background:#fff4d9; border:1px solid #f0d89c; padding:13px 15px; border-radius:12px; margin:18px 0; }
    .stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:12px; }
    .card { background:white; border:1px solid #e1e9e2; border-radius:14px; padding:16px; }
    .value { font-size:28px; font-weight:700; margin-top:8px; }
    pre { background:#14271d; color:#e2f1e6; padding:16px; border-radius:14px; overflow:auto; font-size:12px; line-height:1.5; }
    button { border:0; border-radius:10px; padding:10px 14px; background:#0f6b4a; color:white; font-weight:650; cursor:pointer; }
  </style>
</head>
<body><main>
  <header><div class="mark">₦</div><div><h1>Digital Ajo</h1><p>Sandbox administration</p></div></header>
  <div class="notice"><strong>Sandbox only.</strong> All payments and payouts shown here are simulated. No customer funds are moved.</div>
  <button id="refresh">Refresh snapshot</button>
  <section class="stats" style="margin:16px 0">
    <div class="card">Groups<div class="value" id="groups">—</div></div>
    <div class="card">Mock contributions<div class="value" id="payments">—</div></div>
    <div class="card">Simulated payouts<div class="value" id="payouts">—</div></div>
    <div class="card">Ledger transactions<div class="value" id="ledger">—</div></div>
  </section>
  <h2>Latest sandbox state</h2><pre id="snapshot">Loading…</pre>
</main>
<script>
async function refresh() {
  const target = document.getElementById("snapshot");
  target.textContent = "Loading…";
  try {
    const response = await fetch("/v1/admin/snapshot", { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    for (const key of ["groups", "payments", "payouts", "ledger"]) {
      document.getElementById(key).textContent = String(data[key].length);
    }
    target.textContent = JSON.stringify(data, null, 2);
  } catch (error) {
    target.textContent = "Could not load sandbox data: " + String(error);
  }
}
document.getElementById("refresh").addEventListener("click", refresh);
refresh();
</script>
</body></html>`));

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";
await migrateDatabase();
await app.listen({ port, host });
