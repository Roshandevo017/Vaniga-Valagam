import {initializeApp} from 'firebase-admin/app'
import {getDataConnect} from 'firebase-admin/data-connect'
import assert from 'node:assert/strict'
const env=process.env
const app=initializeApp({projectId:env.NEXT_PUBLIC_FIREBASE_PROJECT_ID})
const dc=getDataConnect({serviceId:env.FIREBASE_DATACONNECT_SERVICE_ID,location:env.FIREBASE_DATACONNECT_LOCATION},app)
async function query(q,variables={}) {
 const r=await dc.executeGraphql(q,{variables})
 if(r.errors?.length) throw Error(r.errors[0].message)
 return r.data
}
const pairs=[['Parlor and Salon','Sarav'],['Fresh Garden Vegetables','Roshan']]
async function exclusion(){
 const {userRoles}=await query(`query CapacityExclusions {
 userRoles(where:{role:{code:{eq:"BUSINESS_OWNER"}},business:{name:{in:["Parlor and Salon","Fresh Garden Vegetables"]}}}) {
 business{id name} user{fullName}
 }}`)
 const ids=new Set()
 for(const [name,owner] of pairs){
 const rows=userRoles.filter(r=>r.business.name===name)
 console.log(name,'owner rows',rows.length,'exact match',rows.some(r=>r.user.fullName.trim().toLowerCase()===owner.toLowerCase()))
 assert(rows.length===1 && rows[0].user.fullName.trim().toLowerCase()===owner.toLowerCase()); ids.add(rows[0].business.id)
 }
 return ids
}



import {getAuth} from 'firebase-admin/auth'
import {randomUUID as uuid} from 'node:crypto'
import {writeFileSync,appendFileSync} from 'node:fs'
import {fork} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {once} from 'node:events'
const auth=getAuth(app), norm=s=>s.toLowerCase().replaceAll('-','')
const blocked=new Set([...(await exclusion())].map(norm))
assert.equal(blocked.size,2)
if(!process.argv.includes('--run')) process.exit()
const plans=await query('query Phase6Plans {subscriptionPlans{code featuresJson isActive}}')
assert(plans.subscriptionPlans.some(p=>p.isActive&&p.code==='GOLD_5150'&&/ONLINE_SHOP/i.test(p.featuresJson)))
const types=['business','branch','userProfile','role','businessMembership','userRole','businessSubscription','product','customer','onlineShop']
const ids=Object.fromEntries(types.map(k=>[k,uuid()]))
const tag='qa-p6-'+ids.business, email=tag+'@example.com',password=uuid()+uuid()
const file=tag+'.jsonl'
function log(data){appendFileSync(file,JSON.stringify({at:Date.now(),...data})+'\n')}
function guard(id){
 assert(id && norm(id)===norm(ids.business) && !blocked.has(norm(id)),'tenant guard')
}
async function mutation(q){
 guard(ids.business)
 return query(q)
}
const b='businessId:"'+ids.business+'"',u='userId:"'+ids.userProfile+'"',branch='branchId:"'+ids.branch+'"'
const fields=[
 'name:"QA Phase6 '+tag+'" slug:"'+tag+'" email:"'+email+'"',
 b+' name:"QA Main" code:"P6" addressLine1:"QA Road" city:"Chennai" state:"Tamil Nadu" postalCode:"600001" country:"IN" timezone:"Asia/Kolkata"',
 'authUid:"'+ids.userProfile+'" fullName:"QA Phase6" email:"'+email+'"',
 b+' code:"BUSINESS_OWNER" name:"Business Owner" isSystem:false',
 [b,u,branch].join(' '),
 [b,u,branch,'roleId:"'+ids.role+'" membershipId:"'+ids.businessMembership+'"'].join(' '),
 b+' planCode:"GOLD_5150" billingCycle:"MONTHLY" status:"TRIAL" startsAt:"'+new Date().toISOString()+'" trialEndsAt:"'+new Date(Date.now()+86400000).toISOString()+'"',
 b+' name:"QA sample" sku:"QA-P6" sellingPrice:10 isPublished:true',
 b+' fullName:"QA Customer" authUserId:"'+ids.userProfile+'" email:"'+email+'" phone:"0000000000"',
 b+' slug:"'+tag+'" shopName:"QA Phase 6 - test only" fulfillmentBranchId:"'+ids.branch+'" isEnabled:true isPublished:true'
]
async function setup(){
 guard(ids.business)
 await mutation('mutation SeedP6 @transaction { '+types.map((k,i)=>k+'_insert(data:{id:"'+ids[k]+'" '+fields[i]+'})').join(' ')+' }')
 seeded=true
 guard(ids.business)
 await auth.createUser({uid:ids.userProfile,email,password,emailVerified:true})
 created=true
 const x=await query('query VerifyP6 {businessMemberships(where:{'+u.replace(':"',':{eq:"')+'}}){business{id slug} user{authUid}}}')
 assert.equal(x.businessMemberships.length,1)
 const m=x.businessMemberships[0]
 guard(m.business.id)
 assert(m.business.slug===tag&&m.user.authUid===ids.userProfile)
 log({verified:true})
}
async function cleanup(){
 guard(ids.business)
 if(created){
 assert.equal((await auth.getUser(ids.userProfile)).email,email)
 await auth.deleteUser(ids.userProfile)
 await auth.getUser(ids.userProfile).then(()=>assert.fail(),e=>assert.equal(e.code,'auth/user-not-found'))
 log({authRemoved:true})
 }
 if(!seeded)return
 const inspect=()=>query('query VerifyCleanup {business(id:"'+ids.business+'"){id slug} expenseCategories(where:{businessId:{eq:"'+ids.business+'"}},limit:1000){id name}}')
 let x=await inspect()
 guard(x.business.id)
 assert.equal(x.business.slug,tag)
 while(x.expenseCategories.length){
 const batch=x.expenseCategories.slice(0,40)
 assert(batch.every(c=>names.has(c.name)))
 await mutation('mutation RemoveP6Categories @transaction { '+batch.map((c,i)=>'c'+i+':expenseCategory_delete(id:"'+c.id+'")').join(' ')+' }')
 log({categoriesRemoved:batch.length})
 x=await inspect()
 }
 await mutation('mutation RemoveP6 @transaction { '+[...types].reverse().map(k=>k+'_delete(id:"'+ids[k]+'")').join(' ')+' }')
 const check=await query('query VerifyRemoved { '+types.map(k=>k+'(id:"'+ids[k]+'"){id}').join(' ')+' }')
 assert(Object.values(check).every(v=>v===null))
 log({removed:true})
}
let seeded=false,created=false,server,stop='',latest,stage=0,active=0,inflight=0
const names=new Set(),tokens=new Set()
function halt(reason){if(!stop){stop=reason;log({stop,stage,active,inflight});console.log('STOP',stage,stop,active)}}
process.on('SIGINT',()=>halt('interrupt'))
const base='http://127.0.0.1:8080/api/v1/'
const paths={store:'public/shop/'+tag,browse:'public/shop/'+tag+'/products',account:'public/shop/'+tag+'/account',b2b:'public/shop/'+tag+'/b2b',khata:'khata/accounts/'+ids.customer+'/statement?format=csv',write:'expenses/categories',selection:'customers?q=QA',bill:'products?q=QA'}
const flows=[
 ['dashboard','products','inventory'],['sales','selection','bill'],['purchases','suppliers','inventory'],
 ['reports','gst/reports','accounting'],['shop','store','browse','customer-auth/login','account','b2b'],
 ['branches','employees','hr'],['customers','khata','expenses'],['notifications','offers','shop'],
 ['expenses','write','expenses'],['products','sales','customers']
]
const pct=(rows,p)=>rows.map(r=>r.ms).sort((a,b)=>a-b)[Math.ceil(rows.length*p)-1]
let windowRows=[],bad5=0,slow=0,authFails=0,hot=0,hold=0,end=0,admitted=0
async function request(v,key){
 guard(v.id)
 const owner=key==='auth/login',cust=key==='customer-auth/login'
 let body=owner?{identifier:email,password}:cust?{email,password}:undefined
 if(!owner)guard(v.bound)
 if(key==='write'){
 const name=tag+'-'+stage+'-'+v.i
 assert(!names.has(name))
 names.add(name)
 body={name}
 }
 const t=performance.now()
 inflight++
 let status=0,code,gate=false,timeout=false,ok=false
 try{
 const res=await fetch(base+(paths[key]||key),{redirect:'manual',method:body?'POST':'GET',headers:{'Content-Type':'application/json',cookie:key==='account'||key==='b2b'?v.customer||'':v.cookie||''},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
 status=res.status
 const raw=await res.text()
 if([...blocked].some(id=>norm(raw).includes(id))) throw Error('protected data')
 const json=res.headers.get('content-type')?.includes('json')?JSON.parse(raw):null
 code=json?.error?.code
 gate=status===403&&(key==='store'||/plan|subscription|entitlement/i.test(json?.error?.message||''))
 ok=res.ok&&(key==='khata'?raw.length>0:!!json&&json.success!==false)
 if(/too many connections|connection pool exhausted|remaining connection slots|quota exceeded|RESOURCE_EXHAUSTED/i.test(raw)) halt('database or quota signal')
 if(ok&&(owner||cust)){
 const cookie=res.headers.getSetCookie().find(c=>c.startsWith(cust?'vv_customer_session=':'vv_session='))?.split(';')[0]
 assert(cookie&&!tokens.has(cookie)&&norm(json.data.user.id)===norm(ids.userProfile))
 tokens.add(cookie)
 if(owner){
 guard(json.data.business.id)
 assert.equal(json.data.user.role,'BUSINESS_OWNER')
 v.bound=json.data.business.id
 v.cookie=cookie
 }else v.customer=cookie
 }
 if(ok&&key==='b2b'&&(!json.data?.signedIn||!norm(raw).includes(norm(ids.product))))ok=false
 if(ok&&key==='account'&&json.customer?.email!==email)ok=false
 if(ok&&key==='selection'&&!norm(raw).includes(norm(ids.customer)))ok=false
 if(ok&&key==='bill'&&!norm(raw).includes(norm(ids.product)))ok=false
 }catch(e){
 ok=false
 timeout=e.name==='TimeoutError'
 if(e.name==='AssertionError'||e.message==='protected data')halt(e.message==='protected data'?e.message:'identity check')
 code=e.name
 }finally{
 const row={stage,i:v.i,key,status,ok,gate,timeout,code,ms:Math.round(performance.now()-t),active,inflight,hold:!!hold}
 log(row)
 windowRows.push(row)
 inflight--
 }
 if((owner||cust||status===401)&&!ok&&++authFails>=Math.min(3,Math.ceil(stage*.1)))halt('authentication failures')
 return ok?'ok':gate?'gate':'fail'
}
const running=()=>!stop&&(!end||Date.now()<end)
async function pause(ms){
 const until=Date.now()+ms
 while(running()&&Date.now()<until)await sleep(Math.max(1,Math.min(500,until-Date.now())))
}
async function vu(i){
 const v={i,id:ids.business}
 guard(v.id)
 if(await request(v,'auth/login')!=='ok')return
 active++
 admitted++
 log({stage,active,admitted})
 if(active===stage&&!stop){
 hold=Date.now()
 end=hold+300000
 log({stage,holdStart:hold})
 }
 try{
 let cycle=0,wrote=false
 while(running()){
 const flow=cycle===2&&!wrote?8:(i+cycle)%flows.length
 cycle++
 log({stage,i,start:flow})
 let outcome='ok'
 for(let key of flows[flow]){
 if(!running())return
 if(key==='write'){
 if(wrote)continue
 wrote=true
 }
 if(key==='customer-auth/login'&&v.customer)continue
 const r=await request(v,key)
 if(r!=='ok'){outcome=r;break}
 if(key!==flows[flow].at(-1)||flow===8&&key==='expenses'&&!wrote)await pause(11000+Math.random()*10000)
 }
 log({stage,i,finish:flow,outcome})
 await pause(15000+Math.random()*10000)
 }
 }finally{active--}
}
function evaluate(){
 const rows=windowRows
 windowRows=[]
 if(!rows.length)return
 const rate=rows.filter(r=>r.status>=500).length/rows.length,p95=pct(rows,.95)
 log({stage,samples:rows.length,rate,p95,active})
 bad5=rate>.02?bad5+1:0
 slow=p95>5000?slow+1:0
 if(bad5>=2||slow>=2)halt([bad5>=2?'5xx >2%':'',slow>=2?'p95 >5s':''].filter(Boolean).join(', '))
}
async function run(n){
 stage=n
 hold=end=admitted=slow=bad5=authFails=0
 windowRows=[]
 log({stage,ramp:true})
 const monitor=setInterval(evaluate,15000)
 const jobs=[]
 for(let i=0;i<n&&running();i++){
 jobs.push(vu(i).catch(()=>halt('worker error')))
 await pause(1200)
 }
 const deadline=Date.now()+18000
 while(running()){
 if(!hold&&Date.now()>deadline)halt('target not authenticated')
 await sleep(250)
 }
 const reduced=Date.now()
 clearInterval(monitor)
 await Promise.all(jobs)
 evaluate()
 log({stage,reduced,drained:Date.now(),admitted})
 let good=0
 for(let j=0;j<30;j++){
 await sleep(2000)
 good=latest?.cpu<30&&latest.free>600&&latest.lag<50?good+1:0
 if(good===3){log({stage,recovery:Date.now()-reduced});break}
 }
 if(good<3)halt('no recovery')
 if(!stop)await sleep(24000)
}
writeFileSync(file,JSON.stringify({ids})+'\n',{flag:'wx'})
console.log(file)
try{
 server=fork('node_modules/next/dist/bin/next',['start','-H','127.0.0.1','-p','8080'],{
 execArgv:['--require','./scripts/phase6-server.cjs'],env:{...env,AUTH_SESSION_SECRET:uuid()+uuid()},silent:true})
 server.on('message',m=>{
 if(m.exhausted)halt('database or quota signal')
 if(!m.rss)return
 if(m.calls>=4800)halt('shared daily quota safety budget')
 latest=m
 log({stage,resource:m})
 hot=m.cpu>95?hot+1:0
 if(hot>=5||m.free<512||m.rss>3000)halt('CPU or memory')
 })
 server.stderr.on('data',d=>{
 if(/too many connections|connection pool exhausted|remaining connection slots|quota exceeded|RESOURCE_EXHAUSTED/i.test(String(d)))halt('database or quota signal')
 })
 server.stdout.resume()
 server.on('exit',()=>{if(server)halt('server exit')})
 await sleep(5000)
 assert(latest&&!stop)
 await setup()
 for(const n of [25,50,100,250,500,1000]){
 if(stop)break
 const before=latest.calls
 await run(n)
 const cost=latest.calls-before
 const next={25:50,50:100,100:250,250:500,500:1000}[n]
 log({stage:n,cost,next})
 if(!stop && (!cost || (next && latest.calls+cost*next/n*1.15>4800)))halt('insufficient shared daily quota headroom')
 }
}finally{
 if(server){const s=server;server=null;s.kill()}
 await cleanup()
 console.log('cleanup verified')
}


