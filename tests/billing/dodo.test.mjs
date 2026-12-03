import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import DodoPayments from 'dodopayments';
import { addCalendarMonthsUtc, validatePaidCycle, validateProduct, validateUpgradePayment } from '../../lib/billing/dodo/validation.ts';
const mapping = {productId:'prod',planId:'standard',interval:'yearly',amount:38400};
const subscription = {subscription_id:'sub',customer:{customer_id:'cus'},product_id:'prod',quantity:1,addons:[],on_demand:false,trial_period_days:0,currency:'USD',tax_inclusive:false,recurring_pre_tax_amount:38400,payment_frequency_count:1,payment_frequency_interval:'Year',previous_billing_date:'2026-01-31T12:00:00Z',next_billing_date:'2027-01-31T12:00:00Z'};
const payment = {payment_id:'pay',subscription_id:'sub',customer:{customer_id:'cus'},status:'succeeded',currency:'USD',total_amount:42240,tax:3840,created_at:'2026-01-31T12:01:00Z'};
const product = {product_id:'prod',price:{type:'recurring_price',currency:'USD',price:38400,payment_frequency_count:1,payment_frequency_interval:'Year'}};
let passed=0;
const test=(name,run)=>{run();passed++;console.log('PASS',name);};
test('annual full-price payment maps to annual term, excluding tax',()=>{
 validateProduct(product,mapping);
 assert.equal(validatePaidCycle(payment,subscription,mapping).endsAt,'2027-01-31T12:00:00.000Z');
});
test('wrong customer, unpaid, discounted, setup, multicart and stale payments are rejected',()=>{
 for(const patch of [{customer:{customer_id:'other'}},{status:'processing'},{total_amount:3200},{is_update_payment_method:true},{is_multi_subscription:true},{created_at:'2025-01-31T12:01:00Z'}]) assert.throws(()=>validatePaidCycle({...payment,...patch},subscription,mapping));
});
test('wrong cadence, product, trial, addons and quantity cannot receive credits',()=>{
 for(const patch of [{payment_frequency_interval:'Month'},{product_id:'other'},{trial_period_days:7},{addons:[{}]},{quantity:2}]) assert.throws(()=>validatePaidCycle(payment,{...subscription,...patch},mapping));
 for(const patch of [{price:3200},{currency:'EUR'},{tax_inclusive:true},{purchasing_power_parity:true},{trial_period_days:7}]) assert.throws(()=>validateProduct({...product,price:{...product.price,...patch}},mapping));
});
test('official SDK verifies signature and rejects tampered or unsigned payloads',()=>{
 const key=Buffer.from('local-test-secret-for-signature-only');
 const client=new DodoPayments({bearerToken:'local-test',webhookKey:`whsec_${key.toString('base64')}`,environment:'test_mode'});
 const id='msg_test', timestamp=String(Math.floor(Date.now()/1000));
 const raw=JSON.stringify({type:'payment.succeeded',data:payment});
 const signature=createHmac('sha256',key).update(`${id}.${timestamp}.${raw}`).digest('base64');
 const headers={'webhook-id':id,'webhook-timestamp':timestamp,'webhook-signature':`v1,${signature}`};
 assert.equal(client.webhooks.unwrap(raw,{headers}).type,'payment.succeeded');
 assert.throws(()=>client.webhooks.unwrap(raw+' ',{headers}));
 assert.throws(()=>client.webhooks.unwrap(raw,{headers:{}}));
});
test('upgrade payment must match server-owned request, exact price difference and target subscription',()=>{
 const request={id:'req',user_id:'user',subscription_id:'sub',product_id:'prod',amount:60000,payment_id:'pay',status:'pending',created_at:'2026-01-31T12:00:00Z',expires_at:'2026-02-01T12:00:00Z'};
 const p={...payment,total_amount:66000,tax:6000,metadata:{creatvid_upgrade_id:'req'}};
 validateUpgradePayment(p,subscription,request,mapping,'user');
 for(const patch of [{total_amount:66001},{status:'failed'},{metadata:{creatvid_upgrade_id:'other'}},{payment_id:'other'},{subscription_id:'other'},{refund_status:'full'}]) {
  assert.throws(()=>validateUpgradePayment({...p,...patch},subscription,request,mapping,'user'));
 }
 assert.throws(()=>validateUpgradePayment(p,subscription,request,mapping,'other-user'));
 assert.throws(()=>validateUpgradePayment(p,{...subscription,product_id:'old-plan'},request,mapping,'user'));
 // Historical paid upgrade remains idempotent after a later higher-tier purchase.
 validateUpgradePayment(p,{...subscription,product_id:'later-plan'},{...request,status:'applied'},mapping,'user');
});
// Monthly Creator subscription, as Dodo reported it (2026-12-03) after an automatic
// retry recovered an on-hold renewal: the old period start is kept, the next bill
// moves to one month after the late payment.
const monthly = {productId:'prod',planId:'creator',interval:'monthly',amount:4900};
const monthlySub = {...subscription,recurring_pre_tax_amount:4900,payment_frequency_interval:'Month',
 previous_billing_date:'2026-11-17T11:31:33.329961Z',next_billing_date:'2027-01-03T01:26:56.211Z'};
const recovered = {...payment,total_amount:4900,tax:0,created_at:'2026-12-03T01:26:51.787032Z'};
test('recovered on-hold renewal pays for the month ending at the next bill',()=>{
 const term=validatePaidCycle(recovered,monthlySub,monthly);
 assert.equal(term.startsAt,'2026-12-03T01:26:56.211Z');
 assert.equal(term.endsAt,'2027-01-03T01:26:56.211Z');
});
test('normal monthly renewal keeps the exact Dodo window',()=>{
 const sub={...monthlySub,previous_billing_date:'2026-12-03T01:26:56.211Z',next_billing_date:'2027-01-03T01:26:56.211Z'};
 const term=validatePaidCycle({...recovered,created_at:'2026-12-03T01:27:10Z'},sub,monthly);
 assert.equal(term.startsAt,'2026-12-03T01:26:56.211Z');
});
test('a long window only accepts a payment at the start of its last interval',()=>{
 // Paid mid-window (not when the next bill was set): ambiguous, rejected.
 assert.throws(()=>validatePaidCycle({...recovered,created_at:'2026-11-25T10:00:00Z'},monthlySub,monthly));
 // Window shorter than one interval cannot become a full paid month.
 assert.throws(()=>validatePaidCycle({...recovered,created_at:'2026-11-17T11:32:00Z'},{...monthlySub,next_billing_date:'2026-12-05T11:31:33Z'},monthly));
});
test('month-end recovery uses Postgres month arithmetic (Jan 31 + 1 month = Feb 28)',()=>{
 assert.equal(new Date(addCalendarMonthsUtc(Date.parse('2027-01-31T10:00:00Z'),1)).toISOString(),'2027-02-28T10:00:00.000Z');
 const sub={...monthlySub,previous_billing_date:'2026-12-15T10:00:00Z',next_billing_date:'2027-02-28T10:00:00Z'};
 const term=validatePaidCycle({...recovered,created_at:'2027-01-31T10:00:00Z'},sub,monthly);
 assert.equal(term.startsAt,'2027-01-31T10:00:00.000Z');
 assert.equal(term.endsAt,'2027-02-28T10:00:00.000Z');
});
console.log('Dodo validation scenarios:',passed,'Failures: 0');
