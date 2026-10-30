import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const require = createRequire(import.meta.url);
// Render the real billing components without an authenticated browser or provider.
const bundled = await build({stdin:{contents:`export {BillingView} from './app/dashboard/billing/BillingView'; export {BillingAccessBoundary} from './app/dashboard/components/BillingAccessBoundary'; export {upgradeOffer} from './lib/billing/upgrade-policy';`,resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',external:['react','react-dom','react/jsx-runtime'],plugins:[{name:'next-navigation-test',setup(b){
 b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`export const useRouter=()=>({refresh(){}}); export const useSearchParams=()=>new URLSearchParams(); export const usePathname=()=>globalThis.__billingPath;`}));
}}]});
const bundledModule={exports:{}};
new Function('module','exports','require',bundled.outputFiles[0].text)(bundledModule,bundledModule.exports,require);
const {BillingView,BillingAccessBoundary,upgradeOffer}=bundledModule.exports;
// Upgrade quotes: nobody upgrades into legacy Standard; its subscriber pays only the difference.
assert.throws(()=>upgradeOffer('starter','standard','monthly','monthly'),/Only upgrades/);
assert.throws(()=>upgradeOffer('standard','starter','monthly','monthly'),/Only upgrades/);
assert.equal(upgradeOffer('standard','creator','monthly','monthly').amount,1000);
assert.equal(upgradeOffer('standard','creator','yearly','yearly').amount,12000);
assert.equal(upgradeOffer('standard','creator','monthly','monthly').extraCredits,1000);
// Yearly terms grant twelve months of credits up front, so upgrades add twelve months of the difference.
assert.equal(upgradeOffer('standard','creator','yearly','yearly').extraCredits,12000);
assert.equal(upgradeOffer('starter','creator','yearly','yearly').extraCredits,24000);
assert.equal(upgradeOffer('starter','creator','monthly','monthly').amount,2000);
// The five public plans, plus the legacy $39 Standard (between Starter and Creator).
const plans=['starter','creator','pro','ultra_pro','ultra_meter_1'];
let scenarios=0;
for (const interval of ['monthly','yearly']) for (const [index,planId] of plans.entries()) {
 const access={blocked:false,subscriptionId:'sub',status:'active',planId,interval};
 const html=renderToStaticMarkup(React.createElement(BillingView,{account:null,access}));
 assert.equal((html.match(/>Manage billing</g)||[]).length,1);
 assert.equal((html.match(/>Upgrade</g)||[]).length,4-index);
 assert.equal((html.match(/Downgrades unavailable/g)||[]).length,index);
 assert.ok(!html.includes('>Choose plan<'));
 assert.ok(!html.includes('aria-label="Billing interval"'));
 scenarios++;
}
for (const interval of ['monthly','yearly']) {
 const access={blocked:false,subscriptionId:'sub',status:'active',planId:'standard',interval};
 const html=renderToStaticMarkup(React.createElement(BillingView,{account:null,access}));
 assert.equal((html.match(/>Manage billing</g)||[]).length,1);
 assert.equal((html.match(/>Upgrade</g)||[]).length,4);
 assert.equal((html.match(/Downgrades unavailable/g)||[]).length,1);
 assert.equal((html.match(/Your current plan/g)||[]).length,0);
 assert.match(html,/>Standard</);
 assert.match(html,interval==='monthly'?/\$39 every month/:/\$384 once a year/);
 assert.match(html,interval==='monthly'?/\$10<\/span> today/:/\$120<\/span> today/);
 scenarios++;
}
// The usage bar measures against the term's allowance: twelve months for yearly.
for (const [interval,total] of [['monthly','2,900 monthly'],['yearly','34,800 yearly']]) {
 const access={blocked:false,subscriptionId:'sub',status:'active',planId:'starter',interval};
 const html=renderToStaticMarkup(React.createElement(BillingView,{account:{plan_id:'starter',billing_interval:interval,balance:1000},access}));
 assert.match(html,new RegExp(`of ${total} plan credits`));
 scenarios++;
}
const blocked={blocked:true,message:'Payment failed.',subscriptionId:'sub',status:'on_hold',planId:'standard',interval:'monthly'};
const html=renderToStaticMarkup(React.createElement(BillingView,{account:null,access:blocked}));
assert.match(html,/Payment failed/);
assert.equal((html.match(/disabled=""/g)||[]).length,4);
const scheduledCancellation={blocked:false,subscriptionId:'sub',status:'active',planId:'standard',interval:'monthly',cancelAtPeriodEnd:true,renewalAt:'2027-01-01T00:00:00.000Z'};
const scheduledHtml=renderToStaticMarkup(React.createElement(BillingView,{account:{plan_id:'standard',billing_interval:'monthly',balance:100},access:scheduledCancellation}));
assert.match(scheduledHtml,/Cancellation scheduled/);
assert.match(scheduledHtml,/>Manage billing</);
assert.match(scheduledHtml,/>Resume subscription</);
assert.match(scheduledHtml,/won’t be charged today/);
assert.ok(!scheduledHtml.includes('>Choose plan<'));
const endedSubscription={blocked:true,message:'Generation is paused until a subscription payment is confirmed.',subscriptionId:'sub',status:'expired',planId:'standard',interval:'monthly'};
const endedHtml=renderToStaticMarkup(React.createElement(BillingView,{account:null,access:endedSubscription}));
assert.match(endedHtml,/previous subscription has ended/);
assert.equal((endedHtml.match(/>Choose plan</g)||[]).length,5);
assert.ok(!endedHtml.includes('>Standard<'));
assert.ok(endedHtml.includes('aria-label="Billing interval"'));
assert.ok(!endedHtml.includes('>Manage billing<'));
for(const [path,visible] of [['/dashboard/create/faceless',false],['/dashboard/history',true],['/dashboard/billing',true]]){
 globalThis.__billingPath=path;
 const markup=renderToStaticMarkup(React.createElement(BillingAccessBoundary,{access:blocked},'TEST_CONTENT'));
 assert.equal(markup.includes('TEST_CONTENT'),visible);
 scenarios++;
}
delete globalThis.__billingPath;
console.log(`PASS ${scenarios+3} billing render scenarios (server markup; not browser interaction tests)`);
