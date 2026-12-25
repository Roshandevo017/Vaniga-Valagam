import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
const output=[]
const line=s=>output.push(s)
const num=x=>Number(x.toFixed(2))
const pct=(a,n)=>a.length?[...a].sort((x,y)=>x-y)[Math.ceil(a.length*n/100)-1]:'–'
const rates=a=>[50,95,99].map(n=>pct(a,n)).join(' / ')
const share=(x,y)=>y?num(100*x/y)+'%':'–'
const files=readdirSync('phase6-evidence').map(f=>'phase6-evidence/'+f).filter(f=>/qa-p6-.*jsonl$/.test(f)).sort((a,b)=>readFileSync(a,'utf8').split('\n')[1]?.localeCompare(readFileSync(b,'utf8').split('\n')[1]))
for(const file of files){
const data=readFileSync(file,'utf8').trim().split('\n').map(JSON.parse)
const basic=file.includes('dcdd0d82')
line('## '+(basic?'Initial BASIC run':'Storefront-enabled run')+'\n')
line('Evidence in ['+file+'](./'+file+'). The log uses QA identifiers only.\n')
for(const n of [25,50,100,250,500,1000]){
const rows=data.filter(r=>r.stage===n)
if(!rows.some(r=>r.ramp))continue
const find=k=>rows.find(r=>r[k]!==undefined)||{}
const start=find('ramp').at,hold=find('holdStart').at,stop=find('reduced').reduced||rows.at(-1).at
const drained=find('drained').drained||stop
const req=rows.filter(r=>r.key)
const gate=r=>r.gate||(r.key==='store'&&r.status===403&&r.code==='SHOP_ERROR')
const metrics=a=>[a.length,a.filter(r=>r.ok).length,a.filter(gate).length,a.filter(r=>r.status>=400&&r.status<500&&!gate(r)).length,a.filter(r=>r.status>=500).length,a.filter(r=>r.timeout).length,rates(a.map(r=>r.ms))].join(' | ')
const resources=rows.filter(r=>r.resource&&r.at<=drained).map(r=>r.resource)
const peak=k=>num(Math.max(...resources.map(r=>r[k])))
const db=rows.flatMap(r=>r.resource?.dbMs||[])
line('### '+n+' configured VUs\n')
line('Started '+new Date(start).toISOString()+'. '+req.filter(r=>r.key==='auth/login'&&r.ok).length+' authenticated owner sessions, '+Math.max(...rows.map(r=>r.active||0))+' peak active owner sessions, '+Math.max(...req.map(r=>r.inflight))+' peak simultaneous HTTP requests. Target hold '+(hold?num((stop-hold)/1000):0)+' s. Time to drain '+num((drained-stop)/1000)+' s. Local recovery '+(find('recovery').recovery/1000||'unavailable')+' s from load reduction.\n')
for(const [label,a,seconds] of [['Ramp through drain',req,(drained-start)/1000],['Hold',req.filter(r=>r.hold&&r.at<=stop),(stop-hold)/1000]]){
if(!a.length)continue
line('**'+label+'** covered '+a.length+' requests at '+num(a.length/seconds)+' req/s. HTTP 2xx '+share(a.filter(r=>r.status>=200&&r.status<300).length,a.length)+', 4xx '+a.filter(r=>r.status>=400&&r.status<500).length+' (including '+a.filter(gate).length+' entitlement denials), 5xx '+a.filter(r=>r.status>=500).length+', timeouts '+share(a.filter(r=>r.timeout).length,a.length)+', transport failures '+a.filter(r=>!r.status&&!r.timeout).length+'. p50 / p95 / p99 in ms were '+rates(a.map(r=>r.ms))+'.\n')
}
const starts=rows.filter(r=>r.start!==undefined).length,fin=rows.filter(r=>r.finish!==undefined),ok=fin.filter(r=>r.outcome==='ok').length
const gates=fin.filter(r=>r.outcome==='gate'||basic&&r.finish===4&&r.outcome==='fail'&&req.some(q=>q.i===r.i&&gate(q)&&q.key==='store'&&Math.abs(q.at-r.at)<1000)).length
line('Journeys completed '+ok+'/'+starts+' ('+share(ok,starts)+'). '+gates+' gated, '+(fin.length-ok-gates)+' failed and '+(starts-fin.length)+' unfinished at cutoff. Successful QA writes by '+new Set(req.filter(r=>r.key==='write'&&r.ok).map(r=>r.i)).size+' virtual users.\n')
line('Next.js peaked at '+peak('cpu')+'% of one CPU core and '+peak('rss')+' MiB RSS. Minimum host free RAM was '+num(Math.min(...resources.map(r=>r.free)))+' MiB. Worst sampled p99 event-loop delay above timer resolution was '+peak('lag')+' ms. '+(db.length?'Data Connect SDK duration p50 / p95 / p99 was '+rates(db)+' ms over '+db.length+' timed calls.':'SDK timings unavailable.')+'\n')
line('| Module or action | Requests | Valid | Plan 403 | Other 4xx | 5xx | Timeout | p50 / p95 / p99 ms |\n|---|---:|---:|---:|---:|---:|---:|---:|')
for(const key of [...new Set(req.map(r=>r.key))].sort())line('| '+key+' | '+metrics(req.filter(r=>r.key===key))+' |')
line('')
line('| Journey | Started | Completed | Gated | Failed | Interrupted |\\n|---|---:|---:|---:|---:|---:|'.replaceAll('\\n','\n'))
const flows=['Dashboard → products → inventory','POS → customer → item lookup','Purchases → suppliers → inventory','Reports → GST → accounting','Shop → storefront → browse → customer session → account → B2B','Branches → employees → HR','Customers → Khata statement → expenses','Notifications → offers → shop','Expenses → category creation → expenses','Products → sales → customers']
for(const [j,name] of flows.entries()){
const count=rows.filter(r=>r.start===j).length
const completed=fin.filter(r=>r.finish===j)
const accepted=completed.filter(r=>r.outcome==='ok').length
const blocked=completed.filter(r=>r.outcome==='gate'||basic&&r.finish===4&&r.outcome==='fail'&&req.some(q=>q.i===r.i&&gate(q)&&q.key==='store'&&Math.abs(q.at-r.at)<1000)).length
line('| '+[name,count,accepted,blocked,completed.length-accepted-blocked,count-completed.length].join(' | ')+' |')
}
line('')
line('15-second windows (requests / 5xx % / p95 ms, final window may be partial)\n')
line(rows.filter(r=>r.samples).map(r=>r.samples+'/'+num(r.rate*100)+'/'+r.p95).join(' · ')+'\n')
}
line('Cleanup checks for this run recorded '+data.reduce((s,r)=>s+(r.categoriesRemoved||0),0)+' expense categories removed. Firebase identity absence '+(data.some(r=>r.authRemoved)?'verified':'unconfirmed')+'. All seeded database IDs absent '+(data.some(r=>r.removed)?'verified':'unconfirmed')+'.\n')
}
writeFileSync('phase6-evidence/phase6-results.md',output.join('\n')+'\n')

