import assert from 'node:assert/strict';
const cases = [];
const test = (name, run) => cases.push({name, run});
import { BILLING_PLANS, PUBLIC_BILLING_PLANS, isPurchasablePlan, estimateVideoCredits, MIN_GENERATION_CREDITS } from '../../lib/billing/credits.ts';
import { estimateServiceCost, estimateContribution } from '../../lib/billing/unit-economics.ts';
import { requiredSceneCount } from '../../lib/video-script/scene-count.ts';

test('five public USD plans plus legacy Standard grant monthly price times 100, including annual billing',()=>{
  assert.deepEqual(BILLING_PLANS.map(p=>[p.id,p.monthlyPrice,p.annualMonthlyPrice,p.credits]),[
    ['starter',29,24,2900],['creator',49,42,4900],['pro',89,82,8900],['ultra_pro',199,192,19900],['ultra_meter_1',299,282,29900],
    ['standard',39,32,3900],
  ]);
  for(const plan of BILLING_PLANS) assert.equal(plan.credits,plan.monthlyPrice*100);
});
test('legacy Standard is never offered to new customers',()=>{
  assert.deepEqual(PUBLIC_BILLING_PLANS.map(p=>p.id),['starter','creator','pro','ultra_pro','ultra_meter_1']);
  assert.equal(isPurchasablePlan('standard'),false);
  assert.equal(isPurchasablePlan('starter'),true);
  assert.equal(isPurchasablePlan('unknown'),false);
});
const modes=[
  {family:'faceless',videoType:'stock'},
  ...['low','high','ultra_high'].map(imageQuality=>({family:'faceless',videoType:'moving',imageQuality})),
  ...['high','ultra_high'].map(fullAiQuality=>({family:'faceless',videoType:'full_ai',fullAiQuality})),
  {family:'gameplay'},
  ...['high','ultra_high'].map(avatarQuality=>({family:'avatar',avatarQuality})),
  ...['high','ultra_high'].map(talkingCharacterQuality=>({family:'talking_character',talkingCharacterQuality})),
];
test('every option combination has consistent positive integer line items and a processing minimum',()=>{
  for(const mode of modes) for(const durationSeconds of [30,60,90])
  for(const hasVoiceover of [false,true]) for(const hasMusic of [false,true]) for(const hasCaptions of [false,true]){
    const estimate=estimateVideoCredits({...mode,durationSeconds,aspect:'9:16',hasVoiceover,hasMusic,hasCaptions});
    assert.equal(estimate.total,estimate.lines.reduce((sum,l)=>sum+l.credits,0));
    assert.ok(estimate.lines.every(l=>Number.isSafeInteger(l.credits)&&l.credits>0));
    assert.ok(estimate.total>=MIN_GENERATION_CREDITS[durationSeconds]);
  }
});
test('stress scenario remains contribution-positive at full utilization across valid options and all plans',()=>{
  for(const mode of modes) for(const durationSeconds of [30,60,90])
  for(const hasVoiceover of [false,true]) for(const hasMusic of [false,true]) for(const hasCaptions of [false,true]){
    if((mode.family==='avatar'||mode.family==='gameplay')&&!hasVoiceover) continue;
    const input={...mode,durationSeconds,aspect:'9:16',hasVoiceover,hasMusic,hasCaptions};
    const cost=estimateServiceCost(input,requiredSceneCount(durationSeconds),'stress');
    for(const plan of BILLING_PLANS) for(const interval of ['monthly','yearly']){
      const result=estimateContribution({...plan,monthlyAllowance:plan.credits,credits:estimateVideoCredits(input).total,
        interval,serviceCost:cost.budgeted,scenario:'stress'});
      assert.ok(result.margin>0,JSON.stringify({input,plan:plan.id,interval,result}));
    }
  }
});
test('transcription is included with narration even without captions; full AI includes both images and video',()=>{
  const input={family:'faceless',videoType:'full_ai',fullAiQuality:'high',durationSeconds:60,aspect:'9:16',hasVoiceover:true,hasMusic:false,hasCaptions:false};
  const cost=estimateServiceCost(input,6,'baseline');
  assert.ok(Math.abs(cost.visuals-1.38)<1e-9);
  assert.ok(cost.transcription>0);
  assert.equal(cost.music,0);
});
test('minimum charge does not change standard all-options estimates',()=>{
  const input={family:'faceless',videoType:'moving',imageQuality:'low',aspect:'9:16',hasVoiceover:true,hasMusic:true,hasCaptions:true};
  assert.equal(estimateVideoCredits({...input,durationSeconds:30}).total,125);
  assert.equal(estimateVideoCredits({...input,durationSeconds:60}).total,225);
});

const v2Modes=[
  {family:'faceless',videoType:'full_ai',fullAiQuality:'high'},{family:'faceless',videoType:'full_ai',fullAiQuality:'ultra_high'},
  {family:'avatar',avatarQuality:'high'},{family:'avatar',avatarQuality:'ultra_high'},
  {family:'talking_character',talkingCharacterQuality:'high'},{family:'talking_character',talkingCharacterQuality:'ultra_high'},
];
test('v2 rate card: middle totals at 30s and 2x/3x at 60s/90s, all options on',()=>{
  const all={aspect:'9:16',hasVoiceover:true,hasMusic:true,hasCaptions:true,pipelineVersion:2};
  const expected=[550,950,600,900,650,975];
  v2Modes.forEach((mode,i)=>{
    for(const [durationSeconds,factor] of [[30,1],[60,2],[90,3]]){
      const estimate=estimateVideoCredits({...mode,...all,durationSeconds});
      assert.equal(estimate.total,expected[i]*factor,JSON.stringify({mode,durationSeconds}));
      assert.equal(estimate.rateVersion,'2026-11-01-v2');
    }
  });
});
test('v1 prices are unchanged and keep their rate version',()=>{
  const all={aspect:'9:16',hasVoiceover:true,hasMusic:true,hasCaptions:true,durationSeconds:30};
  assert.deepEqual(v2Modes.map(mode=>estimateVideoCredits({...mode,...all}).total),[425,725,500,800,525,825]);
  assert.equal(estimateVideoCredits({...v2Modes[0],...all}).rateVersion,'2026-09-27');
  assert.equal(estimateVideoCredits({family:'faceless',videoType:'moving',imageQuality:'low',...all,pipelineVersion:2}).total,125,
    'moving/stock/gameplay keep v1 rates on v2');
});
test('v2 library music is free; AI music keeps the music line',()=>{
  const base={family:'faceless',videoType:'full_ai',fullAiQuality:'high',aspect:'9:16',hasVoiceover:true,hasMusic:true,hasCaptions:true,durationSeconds:30,pipelineVersion:2};
  const ai=estimateVideoCredits({...base,musicSource:'ai'});
  const library=estimateVideoCredits({...base,musicSource:'library'});
  assert.equal(ai.total-library.total,25);
  assert.ok(ai.lines.some(l=>l.key==='music'));
  assert.ok(!library.lines.some(l=>l.key==='music'));
  assert.match(ai.lines.find(l=>l.key==='visual_ai').detail,/P-Video 2 Pro 768p/);
});
test('v2 stress scenario stays contribution-positive across options and plans',()=>{
  for(const mode of v2Modes) for(const durationSeconds of [30,60,90])
  for(const hasVoiceover of [false,true]) for(const hasMusic of [false,true]) for(const musicSource of ['ai','library']) {
    if(mode.family==='avatar'&&!hasVoiceover) continue;
    const input={...mode,durationSeconds,aspect:'9:16',hasVoiceover,hasMusic,hasCaptions:true,pipelineVersion:2,musicSource};
    const cost=estimateServiceCost(input,requiredSceneCount(durationSeconds),'stress');
    for(const plan of BILLING_PLANS) for(const interval of ['monthly','yearly']){
      const result=estimateContribution({...plan,monthlyAllowance:plan.credits,credits:estimateVideoCredits(input).total,
        interval,serviceCost:cost.budgeted,scenario:'stress'});
      assert.ok(result.margin>0,JSON.stringify({input,plan:plan.id,interval,result}));
    }
  }
});
test('v2 baseline margin at the lowest credit value stays above 50%',()=>{
  const starterYearly=BILLING_PLANS.find(p=>p.id==='starter');
  for(const mode of v2Modes) for(const durationSeconds of [30,60,90]){
    const input={...mode,durationSeconds,aspect:'9:16',hasVoiceover:true,hasMusic:true,hasCaptions:true,pipelineVersion:2};
    const cost=estimateServiceCost(input,requiredSceneCount(durationSeconds),'baseline');
    const result=estimateContribution({...starterYearly,monthlyAllowance:starterYearly.credits,credits:estimateVideoCredits(input).total,
      interval:'yearly',serviceCost:cost.budgeted,scenario:'baseline'});
    assert.ok(result.margin>0.5,JSON.stringify({mode,durationSeconds,margin:result.margin}));
  }
});

let failed=0;
for(const {name,run} of cases) { try { await run(); console.log("PASS",name); } catch(e) { failed++; console.error("FAIL",name,e); } }
console.log("Billing economics scenarios:",cases.length,"Failures:",failed); process.exitCode=failed?1:0;
