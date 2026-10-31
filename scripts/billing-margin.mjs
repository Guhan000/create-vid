import { BILLING_PLANS, PUBLIC_BILLING_PLANS, estimateVideoCredits } from '../lib/billing/credits.ts';
import { requiredSceneCount } from '../lib/video-script/scene-count.ts';
import { estimateServiceCost, estimateContribution } from '../lib/billing/unit-economics.ts';

const modes = [
  ['Stock', { family: 'faceless', videoType: 'stock' }],
  ['Gameplay', { family: 'gameplay' }],
  ['Moving low', { family: 'faceless', videoType: 'moving', imageQuality: 'low' }],
  ['Moving high', { family: 'faceless', videoType: 'moving', imageQuality: 'high' }],
  ['Moving ultra', { family: 'faceless', videoType: 'moving', imageQuality: 'ultra_high' }],
  ['Full AI 720p', { family: 'faceless', videoType: 'full_ai', fullAiQuality: 'high' }],
  ['Full AI 1080p', { family: 'faceless', videoType: 'full_ai', fullAiQuality: 'ultra_high' }],
  ['Avatar 720p', { family: 'avatar', avatarQuality: 'high' }],
  ['Avatar 1080p', { family: 'avatar', avatarQuality: 'ultra_high' }],
  ['Character 720p', { family: 'talking_character', talkingCharacterQuality: 'high' }],
  ['Character 1080p', { family: 'talking_character', talkingCharacterQuality: 'ultra_high' }],
  // Pipeline v2 rate card (Pruna Pro models, natural duration, library music option).
  ['v2 Moving low', { family: 'faceless', videoType: 'moving', imageQuality: 'low', pipelineVersion: 2 }],
  ['v2 Full AI 768p', { family: 'faceless', videoType: 'full_ai', fullAiQuality: 'high', pipelineVersion: 2 }],
  ['v2 Full AI 1080p', { family: 'faceless', videoType: 'full_ai', fullAiQuality: 'ultra_high', pipelineVersion: 2 }],
  ['v2 UGC 768p', { family: 'avatar', avatarQuality: 'high', pipelineVersion: 2 }],
  ['v2 UGC 1080p', { family: 'avatar', avatarQuality: 'ultra_high', pipelineVersion: 2 }],
  ['v2 3D 768p', { family: 'talking_character', talkingCharacterQuality: 'high', pipelineVersion: 2 }],
  ['v2 3D 1080p', { family: 'talking_character', talkingCharacterQuality: 'ultra_high', pipelineVersion: 2 }],
  ['v2 Full AI 768p library music', { family: 'faceless', videoType: 'full_ai', fullAiQuality: 'high', pipelineVersion: 2, musicSource: 'library' }],
];
const pct = n => `${(100*n).toFixed(1)}%`;
const money = n => `$${n.toFixed(2)}`;
console.log('Offline planning estimates, not measured profit. Full credit utilization. No APIs called.');
const entry = PUBLIC_BILLING_PLANS[0];
console.log(`60 seconds, voice + music + captions, ${entry.name} annual ($${entry.annualMonthlyPrice} / ${entry.credits.toLocaleString()} credits).`);
const rows = modes.map(([name, mode]) => {
  const input = { ...mode, durationSeconds: 60, aspect: '9:16', hasVoiceover: true, hasMusic: true, hasCaptions: true };
  const credits = estimateVideoCredits(input).total;
  const values = ['baseline','stress'].map(scenario => {
    const cost = estimateServiceCost(input, requiredSceneCount(60), scenario);
    return { cost, contribution: estimateContribution({ ...entry, monthlyAllowance:entry.credits, credits, interval:'yearly', serviceCost:cost.budgeted, scenario }) };
  });
  return { mode:name, credits, baselineCost:money(values[0].cost.budgeted), baselineMargin:pct(values[0].contribution.margin),
    stressCost:money(values[1].cost.budgeted), stressMargin:pct(values[1].contribution.margin),
    creditsFor70Percent:values[0].contribution.creditsFor70Percent };
});
console.table(rows);
const all=[];
for(const [name,mode] of modes) for(const durationSeconds of [30,60,90])
for(const hasVoiceover of [false,true]) for(const hasMusic of [false,true]) for(const hasCaptions of [false,true]) {
  if ((mode.family==='avatar'||mode.family==='gameplay')&&!hasVoiceover) continue;
  const input={...mode,durationSeconds,aspect:'9:16',hasVoiceover,hasMusic,hasCaptions};
  const credits=estimateVideoCredits(input).total;
  for(const plan of BILLING_PLANS) for(const interval of ['monthly','yearly']) for(const scenario of ['baseline','stress']) {
    const cost=estimateServiceCost(input,requiredSceneCount(durationSeconds),scenario);
    all.push({ plan:plan.id,interval,scenario,mode:name,durationSeconds,hasVoiceover,hasMusic,hasCaptions,credits,
      ...estimateContribution({...plan,monthlyAllowance:plan.credits,credits,interval,serviceCost:cost.budgeted,scenario}) });
  }
}
console.log('Lowest modeled contribution margin across all supported option combinations:');
console.table(BILLING_PLANS.flatMap(plan=>['baseline','stress'].map(scenario=>{
  const worst=all.filter(r=>r.plan===plan.id&&r.scenario===scenario).sort((a,b)=>a.margin-b.margin)[0];
  return {plan:plan.id,scenario,interval:worst.interval,mode:worst.mode,seconds:worst.durationSeconds,voice:worst.hasVoiceover,
    music:worst.hasMusic,captions:worst.hasCaptions,credits:worst.credits,margin:pct(worst.margin)};
})));
if(process.argv.includes('--json')) console.log(JSON.stringify(all,null,2));
