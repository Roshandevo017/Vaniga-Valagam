// Run with Node 26 and isolated demo-vv-qa Firebase Auth and Data Connect emulators.
// Invoke the Next route handlers directly. Only the Next cookie transport is substituted.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
Object.assign(process.env, {
  AUTH_SESSION_SECRET: randomUUID(), NODE_ENV: "development", PAYMENT_MODE: "MOCK", ENABLE_MOCK_PAYMENTS: "true",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-vv-qa", GCLOUD_PROJECT: "demo-vv-qa",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:19099", DATA_CONNECT_EMULATOR_HOST: "127.0.0.1:19399",
  FIREBASE_CLIENT_EMAIL: "", FIREBASE_PRIVATE_KEY: "",
});
const root = new URL("../src/", import.meta.url);
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "next/headers") return {shortCircuit:true,url:"data:text/javascript,export const cookies=async()=>({get:()=>({value:globalThis.qaToken})})"};
    if (spec.startsWith("@/")) spec = new URL(spec.slice(2), root).href;
    if (spec === "next/server") spec += ".js";
    if ((spec.startsWith(".") || spec.startsWith("file:")) && (spec.startsWith(root.href) || ctx.parentURL?.startsWith(root.href))) {
      const url = new URL(spec, ctx.parentURL);
      for (const suffix of [".js", "/index.js"]) {
        if (existsSync(new URL(url.href + suffix))) return next(url.href + suffix, ctx);
      }
    }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (url.endsWith(".js") && url.startsWith(root.href) && !url.includes("dataconnect-generated")) {
      return next(url, {...ctx, format:"module"});
    }
    return next(url,ctx);
  }
});
const { executeAdminGraphql: db } = await import("@/lib/firebase/dataconnectAdmin");
const id = randomUUID(), tag = id.slice(0,8);
const { signSessionToken } = await import("@/lib/auth/crypto");
const { getAdminAuth } = await import("@/lib/firebase/admin");
await getAdminAuth().createUser({uid:id,email:"qa-admin-"+tag+"@example.com",emailVerified:true});
const token = jti => signSessionToken({authUid:id,jti,role:"SUPER_ADMIN",exp:Math.floor(Date.now()/1000)+600});
const mainToken = token(randomUUID());
globalThis.qaToken = mainToken;
await db(`mutation Seed($id: UUID!, $uid: String!) { userProfile_insert(data:{id:$id, authUid:$uid, fullName:"QA Admin", isSuperAdmin:true}) }`,{id,uid:id});
async function check(path, method, body, status, params={}) {
  const route = await import("@/app/api/v1/admin/"+path.split("?")[0]+"/route.js");
  const res = await route[method](new Request("http://localhost/api/v1/admin/"+path, {method, body:JSON.stringify(body)}), {params:Promise.resolve(params)});
  const json = await res.json();
  if (status===422) assert.equal(json.error?.code,"VALIDATION_ERROR");
  if (status===404) assert.equal(json.error?.code,"NOT_FOUND");
  assert.equal(res.status,status,method+" "+path+" "+res.status+" "+JSON.stringify(json.error));
  console.log(method,path,res.status,json.error?.code || "OK");
  return json.data;
}
const post=(path,body,status=422)=>check(path,"POST",body,status);
const patch=(path,body,status=422,params)=>check(path,"PATCH",body,status,params);
await post("businesses",{});
const business = {name:"QA "+tag,ownerName:"QA Owner",email:tag+"@example.com",phone:"9"+String(Date.now()).slice(-9),addressLine1:"QA Road",city:"Chennai",state:"Tamil Nadu",postalCode:"600001",businessType:"QA Retail"};
await post("businesses",{...business,email:"bad-email"});
const detail = await post("businesses",business,201);
assert.equal(detail.business.businessType,"QA Retail");
const businessId=detail.business.id, sub=detail.subscriptions[0];
assert.equal(sub.status,"TRIAL");
assert.ok(sub.trialEndsAt && !sub.endsAt);

const edited = await patch("businesses/[businessId]",{name:"Edited "+tag},200,{businessId});
assert.equal(edited.business.name,"Edited "+tag);
await patch("subscriptions",{action:"EXTEND_TRIAL",subscriptionId:sub.id,extendDays:2},200);
const updated = await db('query Check($id:UUID!){businessSubscription(id:$id){trialEndsAt}}',{id:sub.id});
assert.equal(Date.parse(updated.businessSubscription.trialEndsAt)-Date.parse(sub.trialEndsAt),172800000);
await post("roles",{});
await post("roles",{roleCode:"SUPER_ADMIN"},403);
const roleCode="QA_"+tag.toUpperCase();
await post("roles",{roleCode,roleName:"QA role"},200);
await check("roles?roleCode="+roleCode,"DELETE",undefined,200);
await patch("security/[eventId]",{status:"RESOLVED"},404,{eventId:randomUUID()});
const backup=await check("backups","GET",undefined,200);
for (const body of [{},{action:"BOGUS_ACTION"},{actionType:"BOGUS_ACTION"}]) await post("backups",body);
assert.deepEqual((await check("backups","GET",undefined,200)).schedule,backup.schedule);
const plan = {name:"QA Plan",code:roleCode,monthlyPrice:100,yearlyPrice:900};
await post("plans",{...plan,monthlyPrice:-50});
await post("plans",{...plan,yearlyPrice:-1});
const created = (await post("plans",plan,201)).plans.find(p=>p.code===roleCode);
assert.equal(created.price,100);
assert.equal(created.annualPrice,900);
await post("plans",plan,409);
const planParams={planId:created.id};
await patch("plans/[planId]",{price:-1},422,planParams);
await patch("plans/[planId]",{price:120},200,planParams);
await patch("plans/[planId]",{action:"ARCHIVE"},200,planParams);
for(const warningThresholdPercent of [-10,150,0,100,80]){
  const limits=await patch("usage-limits",{warningThresholdPercent},warningThresholdPercent<0||warningThresholdPercent>100?422:200);
  if (limits) assert.equal(limits.policy.warningThresholdPercent,warningThresholdPercent);
}
await patch("settings",{supportEmail:"not-an-email"});
await patch("settings",{supportEmail:"support@vanigavalagam.local"},200);
await patch("localization",{});
await patch("localization",{defaultCurrency:"INR"},200);
const promo={name:"QA Promo",code:roleCode,discountType:"PERCENTAGE"};
await post("promotions",{});
for(const discountValue of [-20,150]) await post("promotions",{...promo,discountValue});
const promotion=(await post("promotions",{...promo,discountValue:15},201)).promotions.find(p=>p.code===roleCode);
const toggled=await patch("promotions/[promoId]",{isActive:false},200,{promoId:promotion.id});
assert.equal(toggled.promotions.find(p=>p.id===promotion.id).isActive,false);

const recordId=randomUUID(), jti=randomUUID(), paymentId=randomUUID();
await db(`mutation QaRecords($record:UUID!, $user:UUID!, $jti:String!, $pid:UUID!, $biz:UUID!, $sid:UUID!){
  userSessionRecord_insert(data:{id:$record,userId:$user,sessionJti:$jti,roleCode:"SUPER_ADMIN"})
  subscriptionPayment_insert(data:{id:$pid,businessId:$biz,subscriptionId:$sid,planCode:"BASIC",billingCycle:"MONTHLY",amount:100,provider:"MOCK_SANDBOX",status:"VERIFIED"})
}`,{record:recordId,user:id,jti,pid:paymentId,biz:businessId,sid:sub.id});
const secondToken=token(jti);
globalThis.qaToken=secondToken;
await check("sessions","GET",undefined,200);
globalThis.qaToken=mainToken;
await check("sessions/[recordId]","DELETE",undefined,200,{recordId});
globalThis.qaToken=secondToken;
await check("sessions","GET",undefined,401);
globalThis.qaToken=mainToken;
await check("sessions","GET",undefined,200);
const record=await db("query Session($id:UUID!){userSessionRecord(id:$id){status}}",{id:recordId});
assert.equal(record.userSessionRecord.status,"REVOKED");
const before=await check("revenue","GET",undefined,200);
const request=await post("refunds",{paymentId,refundAmount:25,reason:"QA simulation"},201);
const refundId=request.refunds.find(r=>r.paymentId.replaceAll("-","")===paymentId.replaceAll("-","")).id;
const review=(decision,status)=>patch("refunds/[refundId]",{decision},status,{refundId});
await review("PROCESS",409);
await review("APPROVE",200);
process.env.NODE_ENV="production";
await review("PROCESS",409);
process.env.NODE_ENV="development";
const processed=(await review("PROCESS",200)).refunds.find(r=>r.id===refundId);
assert.equal(processed.status,"PROCESSED");
assert.match(processed.gatewayRefundId,/^mock_refund_/);
await review("PROCESS",409);
const after=await check("revenue","GET",undefined,200);
assert.equal(after.summary.refundedTotal,before.summary.refundedTotal);
assert.equal(after.summary.collectedRevenue,before.summary.collectedRevenue);
console.log("Mock refund excluded from real revenue");
const rejectRequest=await post("refunds",{paymentId,refundAmount:10,reason:"QA reject"},201);
const pending=rejectRequest.refunds.find(r=>r.paymentId===processed.paymentId && r.status==="PENDING");
await patch("refunds/[refundId]",{decision:"REJECT",note:"QA rejection"},200,{refundId:pending.id});

// V2 validation checks run only against the local emulator fixtures above.
const missing = randomUUID();
const trialExpiry = async () => (await db(
  "query Trial($id:UUID!){businessSubscription(id:$id){trialEndsAt}}", { id: sub.id }
)).businessSubscription.trialEndsAt;
const beforeZero = await trialExpiry();
await patch("subscriptions", {action:"EXTEND_TRIAL", subscriptionId:sub.id, extendDays:0});
assert.equal(await trialExpiry(), beforeZero);
await post("announcements", {title:"QA draft", message:"Local test", mode:"DRAFT", startsAt:"not-a-date"});
await post("announcements", {title:"QA draft", message:"Local test", mode:"DRAFT", startsAt:"2027-01-01T09:00"}, 201);

const feature = {mode:"TOGGLE_PLAN_FEATURE", planCode:roleCode, featureKey:"POS_BILLING"};
await post("categories", {name:"QA "+tag,isActive:"false"});
const categoryName = "Category "+tag;
const category = (await post("categories",{name:categoryName,isActive:false},201)).categories.find(c=>c.name===categoryName);
assert.equal(category.isActive,false);
await patch("categories/[categoryId]",{isActive:"false"},422,{categoryId:category.id});
for (const [path, data] of [
  ["gateways",{gatewayId:"MOCK_SANDBOX",isActive:"false"}],
  ["features",{...feature,enabled:"false"}],
  ["usage-limits",{warningThresholdPercent:80,enforceHardLimits:"false"}],
  ["settings",{allowPublicRegistration:"false"}],
  ["messaging",{sms:{enabled:"false"}}],
  ["pickup",{enabled:"false"}],
  ["ai",{enabled:"false"}],
]) await patch(path,data);
await patch("promotions/[promoId]",{isActive:"false"},422,{promoId:promotion.id});
await patch("features",{...feature,enabled:false},200);
await patch("gateways",{gatewayId:"MOCK_SANDBOX",isActive:false},200);
await patch("gateways",{gatewayId:"MOCK_SANDBOX",isActive:true},200);
await patch("settings",{allowPublicRegistration:false},200);
await patch("messaging",{sms:{enabled:false}},200);
await patch("pickup",{enabled:false},200);
await patch("ai",{enabled:false},200);

const tax = {label:"QA tax",ratePercent:15,effectiveFrom:"2027-02-01"};
for(const effectiveFrom of ["invalid-date","2027-02-29"]) await post("taxes",{...tax,effectiveFrom});
await post("taxes",{...tax,ratePercent:""});
await post("taxes",{...tax,ratePercent:0},201);
const schedule = {actionType:"SCHEDULE_UPDATE",enabled:false,frequency:"DAILY",retentionDays:7};
await post("backups",schedule,201);
for(const change of [{enabled:"false"},{frequency:"BOGUS"},{retentionDays:-8},{retentionDays:366}]) {
  await post("backups",{...schedule,...change});
}
const savedSchedule = (await check("backups","GET",undefined,200)).schedule;
assert.equal(savedSchedule.retentionDays,7);
assert.equal(savedSchedule.enabled,false);
for (const change of [{validityDays:0},{maxBranches:-3},{maxEmployees:1.5},{maxCustomers:null}]) {
  await patch("plans/[planId]",change,422,planParams);
}
const templateId = (await check("notification-templates","GET",undefined,200)).templates[0].id;
await patch("notification-templates/[templateId]",{subject:" ",bodyHtml:"",bodyText:""},422,{templateId});
await patch("notification-templates/[templateId]",{subject:"QA",bodyHtml:"<p> </p>",bodyText:" "},422,{templateId});
await patch("notification-templates/[templateId]",{subject:" ",bodyText:"Local content"},422,{templateId});
await patch("notification-templates/[templateId]",{subject:"QA message",bodyText:"Local content"},200,{templateId});
await patch("localization",{defaultCurrency:"QQQ"});
assert.equal((await check("localization","GET",undefined,200)).settings.defaultCurrency,"INR");

await patch("reviews/[reviewId]",{status:"APPROVED"},404,{reviewId:missing});
await patch("knowledge-base/[articleId]",{title:"Missing"},404,{articleId:missing});
await patch("promotions/[promoId]",{isActive:false},404,{promoId:missing});
const audit = await db("query Logs($id:UUID!){platformAuditLogs(where:{targetId:{eq:$id}}){action}}",{id:missing});
assert.equal(audit.platformAuditLogs.length,0);
const draft = {title:"QA "+tag,content:"QA article body",status:"DRAFT"};
const articleId = (await post("knowledge-base",draft,201)).articles.find(a=>a.title===draft.title).id;
await patch("knowledge-base/[articleId]",{title:"",content:""},422,{articleId});
await patch("knowledge-base/[articleId]",{content:"  "},422,{articleId});
const saved = await patch("knowledge-base/[articleId]",{title:"Updated"},200,{articleId});
assert.equal(saved.articles.find(a=>a.id===articleId).content,draft.content);
const campaign = {...promo,code:"BAD_"+tag,discountValue:10};
for(const change of [{startsAt:"bad-date"},{endsAt:"2027-02-30"},{startsAt:"2027-02-01",endsAt:"2027-01-01"},{discountType:"OTHER"}]) {
  await post("promotions",{...campaign,...change});
}
await post("promotions",{...campaign,startsAt:"2027-01-01",endsAt:"2027-02-01",discountType:"FIXED"},201);
console.log("V2 validation and negative checks passed");

const archived=await check("businesses/[businessId]","DELETE",{reason:"QA complete"},200,{businessId});
assert.equal(archived.detail.business.status,"ARCHIVED");
console.log("Super Admin regression passed on demo-vv-qa");


