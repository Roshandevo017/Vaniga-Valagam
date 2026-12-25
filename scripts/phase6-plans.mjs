import {initializeApp,applicationDefault} from 'firebase-admin/app'
import {getDataConnect} from 'firebase-admin/data-connect'
const e=process.env
const app=initializeApp({projectId:e.NEXT_PUBLIC_FIREBASE_PROJECT_ID})
const dc=getDataConnect({serviceId:e.FIREBASE_DATACONNECT_SERVICE_ID,location:e.FIREBASE_DATACONNECT_LOCATION},app)
const d=await dc.executeGraphql('query QAPlanCoverage {subscriptionPlans{code isActive featuresJson}}')
for(const p of d.data.subscriptionPlans.filter(p=>p.isActive))console.log(p.code,/ONLINE_SHOP/i.test(p.featuresJson),/HR/.test(p.featuresJson))
const t=await applicationDefault().getAccessToken()
const r=await fetch('https://serviceusage.googleapis.com/v1beta1/projects/'+e.NEXT_PUBLIC_FIREBASE_PROJECT_ID+'/services/firebasedataconnect.googleapis.com/consumerQuotaMetrics',{headers:{Authorization:'Bearer '+t.access_token}})
const q=await r.json()
console.log(JSON.stringify([r.status,q.error?.status,q.metrics?.map(m=>[m.displayName,m.consumerQuotaLimits?.map(l=>[l.unit,l.quotaBuckets?.[0]?.effectiveLimit])])]))

