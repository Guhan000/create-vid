import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// Bundle actual application orchestration, replacing ONLY external DB/provider
// clients. No real network or credentials are used. SQL behavior has its own suite.
const result = await build({stdin:{contents:`export {processDodoEvent,createDodoPortal,reconcileDodoBilling,resumeDodoSubscription} from './lib/billing/dodo/service'; export {createUpgradeCheckout} from './lib/billing/dodo/upgrades';`,resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',plugins:[{
 name:'billing-external-test-doubles',setup(b){
  b.onResolve({filter:/^server-only$/},()=>({path:'empty',namespace:'mock'}));
  b.onResolve({filter:/^@\/lib\/supabase\/admin$/},()=>({path:'db',namespace:'mock'}));
  b.onResolve({filter:/^\.\/config$/},args=>args.importer.includes('/billing/dodo/')?{path:'config',namespace:'mock'}:undefined);
  b.onLoad({filter:/.*/,namespace:'mock'},({path})=>({contents:path==='empty'?'':path==='db'?'export const createAdminClient=()=>globalThis.__billingTest.db;':`export class BillingConfigurationError extends Error {};
    export const dodoConfig=()=>({provider:'test',origin:'https://app.example'});
    export const dodoClient=()=>globalThis.__billingTest.client;
    export const dodoProducts=()=>globalThis.__billingTest.products;
    export const topupProductId=()=>null;
    export const dodoTopupProduct=()=>{throw new BillingConfigurationError('top-up product not configured in this test');};
    export function dodoProduct(plan,interval){const p=dodoProducts().find(p=>p.planId===plan&&p.interval===interval);if(!p)throw new Error('unknown product');return p;}` ,loader:'js'}));
 }}]});
const bundledModule={exports:{}};
new Function('module','exports','require',result.outputFiles[0].text)(bundledModule,bundledModule.exports,require);
const app=bundledModule.exports;
const originalFetch=globalThis.fetch;
globalThis.fetch=async()=>{throw new Error('Unexpected network request in billing test');};
let state;
const clone=x=>structuredClone(x);
function reset(){
 const start=new Date(Date.now()-86400000).toISOString(), end=new Date(Date.now()+25*86400000).toISOString();
 const products=[{planId:'standard',interval:'monthly',productId:'standard',amount:3900},{planId:'pro',interval:'monthly',productId:'pro',amount:8900},{planId:'ultra_pro',interval:'monthly',productId:'ultra',amount:19900}];
 state={calls:[],rpc:[],failApply:false,products,subscription:{subscription_id:'sub',customer:{customer_id:'customer'},product_id:'standard',status:'active',cancel_at_next_billing_date:false,previous_billing_date:start,next_billing_date:end,quantity:1,addons:[],on_demand:false,currency:'USD',tax_inclusive:false,trial_period_days:0,recurring_pre_tax_amount:3900,payment_frequency_count:1,payment_frequency_interval:'Month'},payments:{},tables:{
  billing_customers:[{provider:'test',user_id:'user',customer_id:'customer'}],
  billing_subscriptions:[{provider:'test',user_id:'user',subscription_id:'sub',status:'active',cancel_at_period_end:false,period_end:end}],
  billing_plan_changes:[],billing_paid_terms:[{id:'term',provider:'test',user_id:'user',payment_reference:'original',plan_id:'standard',starts_at:start,ends_at:end,revoked_at:null}],billing_payment_reversals:[],billing_webhook_events:[],
 }};
 const db={from(table){let filters=[],mode='select',payload,one=false,maybe=false;const q={select(){return q},eq(k,v){filters.push(r=>r[k]===v);return q},not(k,op,v){filters.push(r=>!v.slice(1,-1).split(',').includes(r[k]));return q},update(v){mode='update';payload=v;return q},upsert(v){mode='upsert';payload=v;return q},single(){one=true;return q},maybeSingle(){maybe=true;return q},throwOnError(){return q},then(resolve,reject){try{
  let rows=state.tables[table].filter(r=>filters.every(f=>f(r)));
  if(mode==='update')rows.forEach(r=>Object.assign(r,payload));
  if(mode==='upsert'){state.tables[table].push(clone(payload));rows=[payload];}
  return Promise.resolve({data:clone(one||maybe?rows[0]??null:rows),error:one&&!rows.length?new Error('missing test row'):null}).then(resolve,reject);
 }catch(e){return Promise.reject(e).then(resolve,reject)}}};return q},async rpc(name,args){state.rpc.push({name,args:clone(args)});
  if(name==='sync_billing_subscription'){Object.assign(state.tables.billing_subscriptions[0],args.p_snapshot);return {data:'user',error:null};}
  if(name==='begin_subscription_upgrade'){
   let r=state.tables.billing_plan_changes.find(r=>r.status==='pending');
   if(!r){r={id:'request',provider:'test',subscription_id:'sub',user_id:'user',term_id:'term',from_plan_id:'standard',to_plan_id:args.p_plan_id,product_id:args.p_product_id,billing_interval:'monthly',amount:5000,status:'pending',payment_id:null,payment_url:null,created_at:new Date().toISOString(),expires_at:new Date(Date.now()+3600000).toISOString()};state.tables.billing_plan_changes.push(r);}
   return {data:clone(r),error:null};
  }
  if(name==='apply_native_subscription_upgrade'){
   if(state.failApply)return {data:null,error:new Error('database temporarily unavailable')};
   assert.equal(args.p_ends_at,state.subscription.next_billing_date,'credits must follow provider date');
   Object.assign(state.tables.billing_plan_changes[0],{status:'applied',payment_id:args.p_payment_id});return {data:null,error:null};
  }
  if(name==='apply_provider_paid_term'){state.tables.billing_paid_terms.push({id:'renewal',provider:'test',payment_reference:args.p_payment_reference});return {data:'renewal',error:null};}
  if(['record_subscription_payment_state','reverse_provider_payment'].includes(name))return {data:null,error:null};
  throw new Error('unexpected RPC '+name);
 }};
 const client={subscriptions:{async retrieve(){return clone(state.subscription)},async changePlan(id,args,options){state.calls.push({name:'change',id,args,options});return {payment_id:'upgrade-pay',payment_link:'https://test.checkout.dodopayments.com/upgrade',expires_on:new Date(Date.now()+3600000).toISOString()}},async update(id,args){state.calls.push({name:'subscription-update',id,args});if('next_billing_date' in args)throw new Error('Must not change provider billing dates');Object.assign(state.subscription,args);return clone(state.subscription)}},payments:{async retrieve(id){if(!state.payments[id])throw new Error('unknown payment '+id);return clone(state.payments[id])},async list(){return {items:Object.values(state.payments).filter(p=>p.status==='succeeded')}}},products:{async retrieve(id){const p=products.find(p=>p.productId===id);return {product_id:id,price:{type:'recurring_price',currency:'USD',price:p.amount,payment_frequency_count:1,payment_frequency_interval:'Month'}}}},customers:{customerPortal:{async create(id,args){state.calls.push({name:'portal',id,args});return {link:'https://customer.dodopayments.com/portal'}}}}};
 globalThis.__billingTest={db,client,products};
}
function payment(status='succeeded',upgrade=true){return {payment_id:upgrade?'upgrade-pay':'renewal-pay',subscription_id:'sub',customer:{customer_id:'customer'},status,currency:'USD',total_amount:upgrade?5500:4290,tax:upgrade?500:390,created_at:new Date().toISOString(),metadata:upgrade?{creatvid_upgrade_id:'request'}:{}};}
function event(type,id){return app.processDodoEvent('event-'+type+'-'+id,{type,data:{payment_id:id}});}
const cases=[];const test=(name,run)=>cases.push({name,run});
test('upgrade opens a price-difference payment link with prevent-change and stable idempotency',async()=>{
 const url=await app.createUpgradeCheckout('user','pro','monthly');
 assert.equal(url,'https://test.checkout.dodopayments.com/upgrade');
 const call=state.calls.find(c=>c.name==='change');
 assert.equal(call.args.proration_billing_mode,'difference_immediately');assert.equal(call.args.on_payment_failure,'prevent_change');assert.equal(call.args.collect_via_payment_link,true);
 assert.equal(call.options.idempotencyKey,'upgrade:request');
 assert.ok(!state.rpc.some(r=>r.name==='apply_native_subscription_upgrade'));
 state.payments['upgrade-pay']=payment('processing');
 assert.equal(await app.createUpgradeCheckout('user','pro','monthly'),url);
 assert.equal(state.calls.filter(c=>c.name==='change').length,1);
});
test('paid upgrade resumes confirmation even before the credit webhook arrives',async()=>{
 await app.createUpgradeCheckout('user','pro','monthly');
 state.subscription.product_id='pro';state.subscription.recurring_pre_tax_amount=8900;
 state.payments['upgrade-pay']=payment();
 assert.match(await app.createUpgradeCheckout('user','pro','monthly'),/billing=confirming&upgrade=pro/);
 await assert.rejects(app.createUpgradeCheckout('user','ultra_pro','monthly'),/pending upgrade/);
 assert.equal(state.calls.filter(c=>c.name==='change').length,1);
});
test('direct downgrade and interval-change requests never call the charge API',async()=>{
 state.subscription.product_id='pro';state.subscription.recurring_pre_tax_amount=8900;
 await assert.rejects(app.createUpgradeCheckout('user','standard','monthly'),/higher plan/);
 await assert.rejects(app.createUpgradeCheckout('user','ultra_pro','yearly'));
 assert.equal(state.calls.length,0);
});
test('paid upgrade follows provider renewal date without PATCH; replay cannot grant twice',async()=>{
 await app.createUpgradeCheckout('user','pro','monthly');
 state.subscription.product_id='pro';state.subscription.recurring_pre_tax_amount=8900;state.subscription.next_billing_date=new Date(Date.now()+30*86400000).toISOString();
 state.payments['upgrade-pay']=payment();
 await event('payment.succeeded','upgrade-pay');await event('payment.succeeded','upgrade-pay');
 assert.equal(state.calls.filter(c=>c.name==='subscription-update').length,0);
 assert.equal(state.rpc.filter(r=>r.name==='apply_native_subscription_upgrade').length,1);
 assert.equal(state.tables.billing_plan_changes[0].status,'applied');
});
test('failed DB synchronization leaves webhook retryable and recovers safely',async()=>{
 await app.createUpgradeCheckout('user','pro','monthly');
 state.subscription.product_id='pro';state.subscription.recurring_pre_tax_amount=8900;state.subscription.next_billing_date=new Date(Date.now()+30*86400000).toISOString();
 state.payments['upgrade-pay']=payment();state.failApply=true;
 await assert.rejects(event('payment.succeeded','upgrade-pay'),/unavailable/);
 assert.equal(state.tables.billing_webhook_events.length,0);assert.equal(state.tables.billing_plan_changes[0].status,'pending');
 state.failApply=false;await event('payment.succeeded','upgrade-pay');
 assert.equal(state.tables.billing_plan_changes[0].status,'applied');
});
test('failed renewal is recorded; optional upgrade failure does not mark renewal unpaid',async()=>{
 state.payments['renewal-pay']=payment('failed',false);await event('payment.failed','renewal-pay');
 assert.ok(state.rpc.some(r=>r.name==='record_subscription_payment_state'&&r.args.p_success===false));
 state.rpc=[];state.payments['upgrade-pay']=payment('failed');await event('payment.failed','upgrade-pay');
 assert.ok(!state.rpc.some(r=>r.name==='record_subscription_payment_state'));
});
test('delayed payment.failed reads latest succeeded payment and takes the recovery path',async()=>{
 state.payments['renewal-pay']=payment('succeeded',false);
 // Align a normal full monthly cycle for validatePaidCycle (SQL checks duration).
 await event('payment.failed','renewal-pay');
 assert.ok(state.rpc.some(r=>r.name==='apply_provider_paid_term'));
 assert.ok(state.rpc.some(r=>r.name==='record_subscription_payment_state'&&r.args.p_success===true));
 assert.ok(!state.rpc.some(r=>r.name==='record_subscription_payment_state'&&r.args.p_success===false));
});
test('billing refresh repairs a successful pending upgrade without another charge',async()=>{
 await app.createUpgradeCheckout('user','pro','monthly');
 state.subscription.product_id='pro';state.subscription.recurring_pre_tax_amount=8900;
 state.payments['upgrade-pay']=payment();
 await app.reconcileDodoBilling('user');
 assert.equal(state.tables.billing_plan_changes[0].status,'applied');
 assert.equal(state.calls.filter(c=>c.name==='change').length,1);
 assert.equal(state.rpc.filter(r=>r.name==='apply_native_subscription_upgrade').length,1);
 await app.reconcileDodoBilling('user');
 assert.equal(state.rpc.filter(r=>r.name==='apply_native_subscription_upgrade').length,1);
});
test('billing refresh closes declined optional upgrades and cannot read another user payment',async()=>{
 await app.createUpgradeCheckout('user','pro','monthly');state.payments['upgrade-pay']=payment('failed');
 await app.reconcileDodoBilling('another-user');assert.equal(state.tables.billing_plan_changes[0].status,'pending');
 await app.reconcileDodoBilling('user');assert.equal(state.tables.billing_plan_changes[0].status,'closed');
 assert.ok(!state.rpc.some(r=>r.name==='apply_native_subscription_upgrade'));
});
test('Manage billing uses only the authenticated user customer mapping',async()=>{
 await app.createDodoPortal('user');
 assert.equal(state.calls[0].id,'customer');assert.equal(state.calls[0].args.send_email,false);
 await assert.rejects(app.createDodoPortal('another-user'),/No billing account/);
});
test('scheduled cancellation resumes the existing subscription without moving or charging its billing date',async()=>{
 const renewalAt=state.subscription.next_billing_date;
 state.subscription.cancel_at_next_billing_date=true;
 state.tables.billing_subscriptions[0].cancel_at_period_end=true;
 const resumed=await app.resumeDodoSubscription('user');
 assert.equal(resumed.cancel_at_next_billing_date,false);
 assert.equal(resumed.next_billing_date,renewalAt);
 const call=state.calls.find(c=>c.name==='subscription-update');
 assert.deepEqual(call.args,{cancel_at_next_billing_date:false});
 assert.equal(state.calls.filter(c=>c.name==='change').length,0);
 assert.equal(state.tables.billing_subscriptions[0].cancel_at_period_end,false);
});
let failed=0;
try{for(const {name,run} of cases){reset();try{await run();console.log('PASS',name)}catch(e){failed++;console.error('FAIL',name,e)}}}
finally{globalThis.fetch=originalFetch;delete globalThis.__billingTest;}
console.log('Provider orchestration scenarios:',cases.length,'Failures:',failed);process.exitCode=failed?1:0;
