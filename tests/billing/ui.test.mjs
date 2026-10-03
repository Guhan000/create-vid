import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const require = createRequire(import.meta.url);
// Render the real billing components without an authenticated browser or provider.
const bundled = await build({stdin:{contents:`export {BillingView} from './app/dashboard/billing/BillingView'; export {BillingAccessBoundary} from './app/dashboard/components/BillingAccessBoundary';`,resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',external:['react','react-dom','react/jsx-runtime'],plugins:[{name:'next-navigation-test',setup(b){
 b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`export const useRouter=()=>({refresh(){}}); export const useSearchParams=()=>new URLSearchParams(); export const usePathname=()=>globalThis.__billingPath;`}));
}}]});
const bundledModule={exports:{}};
new Function('module','exports','require',bundled.outputFiles[0].text)(bundledModule,bundledModule.exports,require);
const {BillingView,BillingAccessBoundary}=bundledModule.exports;
const plans=['standard','pro','ultra_pro','ultra_meter_1'];
let scenarios=0;
for (const interval of ['monthly','yearly']) for (const [index,planId] of plans.entries()) {
 const access={blocked:false,subscriptionId:'sub',status:'active',planId,interval};
 const html=renderToStaticMarkup(React.createElement(BillingView,{account:null,access}));
 assert.equal((html.match(/>Manage billing</g)||[]).length,1);
 assert.equal((html.match(/>Upgrade</g)||[]).length,3-index);
 assert.equal((html.match(/Downgrades unavailable/g)||[]).length,index);
 assert.ok(!html.includes('>Choose plan<'));
 assert.ok(!html.includes('aria-label="Billing interval"'));
 scenarios++;
}
const blocked={blocked:true,message:'Payment failed.',subscriptionId:'sub',status:'on_hold',planId:'standard',interval:'monthly'};
const html=renderToStaticMarkup(React.createElement(BillingView,{account:null,access:blocked}));
assert.match(html,/Payment failed/);
assert.equal((html.match(/disabled=""/g)||[]).length,3);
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
assert.equal((endedHtml.match(/>Choose plan</g)||[]).length,4);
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
