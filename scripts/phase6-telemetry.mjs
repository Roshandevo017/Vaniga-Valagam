import {applicationDefault} from 'firebase-admin/app'
const t=await applicationDefault().getAccessToken()
const p=process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
for(const [api,path] of [['cloudbilling','/billingInfo'],['monitoring','/timeSeries?filter=metric.type%3D%22cloudsql.googleapis.com%2Fdatabase%2Fcpu%2Futilization%22&interval.endTime='+new Date().toISOString()+'&interval.startTime='+new Date(Date.now()-600000).toISOString()]]){
const res=await fetch('https://'+api+'.googleapis.com/'+(api==='monitoring'?'v3':'v1')+'/projects/'+p+path,{headers:{Authorization:'Bearer '+t.access_token}})
const d=await res.json()
console.log(api,res.status,d.billingEnabled,d.timeSeries?.length,d.error?.status,d.error?.details?.[0]?.reason)
}
