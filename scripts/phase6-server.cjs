const {DataConnect}=require('firebase-admin/data-connect')
const execute=DataConnect.prototype.executeGraphql
let calls=0,failed=0,latencies=[]
DataConnect.prototype.executeGraphql=async function(q,...args){
 const start=performance.now()
 calls++
 try{return await execute.call(this,q,...args)}
 catch(e){
 failed++
 if(/too many connections|connection pool exhausted|remaining connection slots|quota exceeded|RESOURCE_EXHAUSTED/i.test(e.message))process.send?.({exhausted:true})
 throw e
 }finally{latencies.push(Math.round(performance.now()-start))}
}
const os=require('node:os')
const lag=require('node:perf_hooks').monitorEventLoopDelay({resolution:10})
lag.enable()
let cpu=process.cpuUsage(),t=performance.now()
setInterval(()=>{
 const next=process.cpuUsage(),now=performance.now()
 process.send?.({calls,failed,dbMs:latencies.splice(0),cpu:(next.user+next.system-cpu.user-cpu.system)/10/(now-t),
 rss:process.memoryUsage().rss/1048576,free:os.freemem()/1048576,
 lag:Math.max(0,lag.percentile(99)/1e6-10)})
 lag.reset()
 cpu=next
 t=now
},2000).unref()
process.on('disconnect',()=>process.exit())

