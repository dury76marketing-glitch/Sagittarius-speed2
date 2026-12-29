let STATE=null;
let COSMO_FILTER='ALL';
let CONTROL_FINGERPRINT='';
let pendingRenderState=null,renderFrame=0;
const $=(id)=>document.getElementById(id);
const esc=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(c)=>`${Number(c||0)>=0?'+':''}$${(Number(c||0)/100).toFixed(2)}`;
const moneyPlain=(c)=>`$${(Number(c||0)/100).toFixed(2)}`;
const pc=(c)=>c==null?'-':`${Number(c).toFixed(Number.isInteger(Number(c))?0:1)}c`;
const dpc=(c)=>c==null?'-':`${Number(c)>=0?'+':''}${Number(c).toFixed(Number.isInteger(Number(c))?0:1)}c`;
const pct01=(v)=>v==null?'-':`${(Number(v)*100).toFixed(1)}%`;
const duration=(ms)=>ms==null?'-':Number(ms)<60000?`${Math.round(Number(ms)/1000)}s`:Number(ms)<3600000?`${(Number(ms)/60000).toFixed(1)}m`:`${(Number(ms)/3600000).toFixed(1)}h`;
const mib=(b)=>Number.isFinite(Number(b))?`${(Number(b)/1048576).toFixed(1)} MiB`:'-';
const pnlClass=(v)=>Number(v)>0?'positive':Number(v)<0?'negative':'';
const post=async(url,data={})=>{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const j=await r.json();if(!r.ok)throw new Error(j.error||'Request failed');return j;};
const patch=async(url,data)=>{const r=await fetch(url,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const j=await r.json();if(!r.ok)throw new Error(j.error||'Request failed');return j;};
function msg(text,bad=false){const e=$('actionMessage');if(!e)return;e.textContent=text;e.className=`message ${bad?'negative':'positive'}`;setTimeout(()=>{if(e.textContent===text)e.textContent='';},7000);}
function setPnl(id,v,plain=false){const e=$(id);if(!e)return;e.textContent=plain?moneyPlain(v):money(v);e.className=pnlClass(v);}
function setText(id,v){const e=$(id);if(e)e.textContent=v;}

const ATTACKS=[
  {legacy:'Athena Exclamation',name:'Athena Exclamation',key:'athenaExclamationEnabled',stake:'athenaExclamationStakeCents',min:'athenaExclamationMinEntryCents',max:'athenaExclamationMaxEntryCents',desc:'Athena-subordinate three-Saint convergence meta-execution pattern.'},
  {legacy:'Scarlet Needle',name:'Scarlet Needle',key:'scarletNeedleEnabled',stake:'scarletNeedleStakeCents',min:'scarletNeedleMinEntryCents',max:'scarletNeedleMaxEntryCents',fields:[['scarletNeedleInfinityNetPerOriginalContractCents','Infinity profit target','c']],repeats:'scarletNeedleMaxRepeats',desc:'Crystal Wall win continuation Attack: after a complete profitable Crystal Wall Infinity exit, immediately attempts the same ticker/side through hard execution safety, then uses Scarlet own Infinity target and Aurora.'},
  {legacy:'Sagittarius Justice Arrow',name:'Sagittarius Justice Arrow',key:'justiceArrowEnabled',stake:'justiceArrowStakeCents',min:'justiceArrowMinEntryCents',max:'justiceArrowMaxEntryCents',fields:[['justiceArrowMinCrashCents','Min crash','c'],['justiceArrowMinReboundCents','Min rebound','c'],['justiceArrowMinUpwardTicks','Upward ticks','']],desc:'Independent CI1 crash-rebound Attack using the same entry doctrine as Crystal Wall. It tracks the trough and enters only after rebound confirmation; ATHENA-X1 harvests profit while Aurora protects loss.'},
  {legacy:'Wave Surfer',name:'Pegasus Ryu Sei Ken',key:'waveSurferEnabled',stake:'waveStakeCents',min:'waveMinEntryCents',max:'waveMaxEntryCents',desc:'Wave / pullback / structured-continuation execution weapon.'},
  {legacy:'Crash Recovery Hunter',name:'Starlight Extinction',key:'crashRecoveryHunterEnabled',stake:'crashRecoveryStakeCents',min:'crashRecoveryMinEntryCents',max:'crashRecoveryMaxEntryCents',desc:'Crash → stabilization → rebound/reclaim execution weapon.'},
  {legacy:'Recovery Hunter',name:'Crystal Wall',key:'recoveryHunterEnabled',stake:'recoveryStakeCents',min:'recoveryMinEntryCents',max:'recoveryMaxEntryCents',fields:[['crystalWallMinCrashCents','Min crash','c'],['crystalWallMinReboundCents','Min rebound','c'],['crystalWallMinUpwardTicks','Upward ticks','']],desc:'Independent CI1 crash-rebound Attack. A qualifying crash can come from an owned position or another tracked market; Crystal Wall follows the trough and enters only after rebound confirmation.'},
  {legacy:'Momentum Hunter',name:'Great Horn',key:'momentumHunterEnabled',stake:'momentumStakeCents',min:'momentumMinEntryCents',max:'momentumMaxEntryCents',desc:'Momentum / acceleration / directional-continuation execution weapon.'},
  {legacy:'Lightning Plasma',name:'Lightning Plasma',key:'lightningPlasmaEnabled',stake:'lightningPlasmaFieldStakeCents',min:'lightningPlasmaMinEntryCents',max:'lightningPlasmaMaxEntryCents',rays:'lightningPlasmaMaxStrikes',desc:'Athena-authorized synchronized multi-market field. Stake is a shared field budget.'},
];
const COSMOS=[
  {legacy:'Pegasus',name:'Pegasus',key:'pegasusEnabled',desc:'Broker-free shadow trader using Pegasus drop/stability qualification.',fields:[['pegasusReferenceStakeCents','Reference stake','c'],['pegasusMinPriceCents','Min price','c'],['pegasusMaxPriceCents','Max price','c'],['pegasusDropCents','Drop','c']]},
  {legacy:'Dragon',name:'Dragon',key:'dragonEnabled',desc:'Broker-free shadow trader using Dragon crash/recovery qualification.',fields:[['dragonReferenceStakeCents','Reference stake','c'],['dragonMinSignalPriceCents','Min signal','c'],['dragonMaxSignalPriceCents','Max signal','c'],['dragonMaxEpisode','Max episode','']]},
  {legacy:'Phoenix',name:'Phoenix',key:'phoenixEnabled',desc:'Broker-free shadow trader using confirmed multi-tick upward ignition.',fields:[['phoenixReferenceStakeCents','Reference stake','c'],['phoenixMinPriceCents','Min price','c'],['phoenixMaxPriceCents','Max price','c']]},
  {legacy:'Gemini',name:'Gemini',key:'geminiEnabled',desc:'Isolated shadow universe. Another Dimension is the full virtual Attack inside Gemini; it uses no broker money and no simulation portfolio money and no longer authorizes Sagittarius Justice Arrow.',fields:[['geminiReferenceStakeCents','Virtual stake','c'],['geminiMinPriceCents','Min price','c'],['geminiMaxPriceCents','Max price','c']]},
];
const SHARED=[
 ['maxPositions','Max Attack Positions',''],['maxEntriesPerTrade','Max Entries / Event',''],['hunterCooldownMinutes','Shared Attack Cooldown','min'],['minGameMinutes','Minimum Game Minutes','min'],['maxGameMinutes','Maximum Game Minutes','min'],['eventCooldownMinutes','Cosmo Event Cooldown','min'],['maxSpreadCents','Shared Max Spread','c'],['startingCapitalCents','Simulation Starting Capital','c'],['simFeeCents','Simulation Fee / Contract','c'],['recoveryTrackingHours','Recovery Research Tracking','h'],
];
const drafts=new Map();
const INFINITY_FIELDS=[['infinityMinNet','infinityBreakMinNetPerOriginalContractCents'],['infinityConfirmations','infinityBreakRequiredConfirmations'],['infinityBookAge','infinityBreakMaximumBookAgeMs'],['infinityWindow','infinityBreakConfirmationWindowMs']];
const infinityDrafts=new Map();
let infinitySaving=false;
const verifiedSettings=new Map();
// A queued SSE frame can predate a successful PATCH. Keep only the locally
// verified keys until a server snapshot at or after their verification arrives.
function protectVerifiedSettings(s){
  if(STATE?.health?.startedAtMs&&s.health?.startedAtMs&&Number(STATE.health.startedAtMs)<Number(s.health.startedAtMs))verifiedSettings.clear();
  const version=Number(s.riskControls?.settingsPersistence?.lastVerifiedAtMs||0);
  let settings=s.settings||{};
  for(const [key,record] of verifiedSettings){
    if(version>record.version && Object.hasOwn(settings,key)){verifiedSettings.set(key,{value:settings[key],version});continue;}
    settings={...settings,[key]:record.value};
  }
  return settings===s.settings?s:{...s,settings};
}
function inputHtml(key,label,value,suffix='',step=1){
  const v=drafts.has(key)?drafts.get(key):value;
  // Cash/price thresholds use cents and can be fractional where supported.
  const crash=/^(crystalWall|justiceArrow)MinCrashCents$/.test(key);
  const rebound=/^(crystalWall|justiceArrow)MinReboundCents$/.test(key);
  const ticks=/MinUpwardTicks$/.test(key);
  const price=/MinEntryCents$|MaxEntryCents$|MinPriceCents$|MaxPriceCents$|MinSignalPriceCents$|MaxSignalPriceCents$/.test(key);
  const scarletTarget=key==='scarletNeedleInfinityNetPerOriginalContractCents';
  const ranges=crash?' min="0" max="99"':rebound||price?' min="1" max="99"':ticks?' min="1" max="20"':scarletTarget?' min="0.01" max="99"':'';
  const increment=crash||price||scarletTarget||/StakeCents$/.test(key)?'any':step;
  const help=crash?' title="0 removes the additional card crash-depth filter. A CI1 crash episode is still required."':'';
  return `<label>${esc(label)}<span><input data-setting-key="${esc(key)}" type="number" step="${increment}"${ranges}${help} value="${esc(v??'')}"><em>${esc(suffix)}</em></span></label>`;
}
function attackControlsHtml(s,a){let h=inputHtml(a.stake,'Stake',s.settings?.[a.stake],'c',1)+inputHtml(a.min,'Min entry',s.settings?.[a.min],'c',1)+inputHtml(a.max,'Max entry',s.settings?.[a.max],'c',1);for(const [k,l,u] of (a.fields||[]))h+=inputHtml(k,l,s.settings?.[k],u,1);if(a.rays)h+=inputHtml(a.rays,'Max rays',s.settings?.[a.rays],'',1);if(a.repeats)h+=inputHtml(a.repeats,'Max repeats',s.settings?.[a.repeats],'',1);let authority='Strategic qualification: ATHENA ONLY · Attack re-veto: DISABLED';if(a.legacy==='Scarlet Needle')authority='Trigger: CRYSTAL WALL INFINITY WIN only · Athena/Athena Soul/Game Clock do not veto · full configured size + hard execution safety · own Infinity target · Aurora';if(a.legacy==='Sagittarius Justice Arrow')authority='Independent authority: CI1 crash episode → trailing trough → rebound confirmation · same entry doctrine as Crystal Wall · Athena/Bolt/Game Clock/event cap do not veto · fixed stake/no multiplier · ATHENA-X1 profit authority · Aurora loss authority';if(a.legacy==='Recovery Hunter')authority='Independent authority: CI1 crash episode → trailing trough → rebound confirmation · Athena/Bolt/Game Clock/event cap do not veto · one fixed stake per crash episode · no multiplier/double stake · full executable size required';return `<div class="model-settings">${h}<button class="btn light model-save" data-model-save="${esc(a.legacy)}">Save</button><span class="card-save-status" role="status" aria-live="polite"></span></div><div class="attack-authority-note">${authority}</div>`;}
function cosmoControlsHtml(s,c){const fields=c.fields||[];const controls=fields.length?`<div class="model-settings">${fields.map(([k,l,u])=>inputHtml(k,l,s.settings?.[k],u,1)).join('')}<button class="btn light model-save" data-model-save="${esc(c.name)}">Save</button><span class="card-save-status" role="status" aria-live="polite"></span></div>`:'';const note=c.legacy==='Gemini'?'GEMINI UNIVERSE · ANOTHER DIMENSION ATTACK · no broker order · no real/simulation portfolio capital': 'SHADOW TRADE ONLY · no broker order · no real portfolio capital';return `${controls}<div class="attack-authority-note">${note}</div>`;}
function statFor(s,name){return (s.conceptStats||[]).find(x=>x.name===name)||{};}
function syncSettingsInputs(container,s){
  for(const input of container.querySelectorAll('[data-setting-key]')){
    const key=input.dataset.settingKey;
    if(drafts.has(key))continue;
    const value=String(s.settings?.[key]??'');
    if(input.value!==value)input.value=value;
  }
}
function syncModelRow(row,s,model,stats,pnl){
  const enabled=s.settings?.[model.key]===true,btn=row.querySelector('[data-model-key]');
  row.classList.toggle('model-disabled',!enabled);
  if(btn){btn.dataset.enabled=String(enabled);btn.textContent=enabled?'ON':'OFF';btn.className=`model-toggle ${enabled?'enabled':'disabled'}`;}
  syncSettingsInputs(row,s);
  stats.forEach((value,i)=>{const cell=row.cells[i+3];if(cell&&cell.textContent!==String(value))cell.textContent=String(value);});
  row.cells[row.cells.length-1].className=pnlClass(pnl);
}
function renderSettings(s){const f=$('settingsForm');if(!f)return;if(f.querySelector('[data-setting-key]')){syncSettingsInputs(f,s);return;}f.innerHTML=SHARED.map(([k,l,u])=>{const step=1;const v=drafts.has(k)?drafts.get(k):s.settings?.[k];return `<label>${esc(l)}<input data-setting-key="${esc(k)}" name="${esc(k)}" type="number" step="${step}" value="${esc(v??'')}"><small>${esc(u)}</small></label>`;}).join('');}
function renderAttacks(s){const b=$('attackBody');if(!b)return;
if(b.rows.length){ATTACKS.forEach((a,i)=>{const row=b.rows[i],st=statFor(s,a.legacy);if(row)syncModelRow(row,s,a,[pc(st.avgEntryCents),st.total||0,st.open||0,st.closed||0,`${st.wins||0}/${st.losses||0}`,pct01(st.winRate),money(st.pnlCents)],st.pnlCents);});return;}
b.innerHTML=ATTACKS.map((a,i)=>{const st=statFor(s,a.legacy),enabled=s.settings?.[a.key]===true;return `<tr class="${enabled?'':'model-disabled'}"><td>${i+1}</td><td class="concept-cell"><div class="concept-name">${esc(a.name)}</div><div class="legacy-name">Legacy: ${esc(a.legacy)}</div><div class="concept-desc">${esc(a.desc)}</div>${attackControlsHtml(s,a)}</td><td><button class="model-toggle ${enabled?'enabled':'disabled'}" data-model-key="${esc(a.key)}" data-model-name="${esc(a.name)}" data-enabled="${enabled}">${enabled?'ON':'OFF'}</button></td><td>${pc(st.avgEntryCents)}</td><td>${st.total||0}</td><td>${st.open||0}</td><td>${st.closed||0}</td><td>${st.wins||0}/${st.losses||0}</td><td>${pct01(st.winRate)}</td><td class="${pnlClass(st.pnlCents)}">${money(st.pnlCents)}</td></tr>`;}).join('');}
function renderCosmos(s){const b=$('cosmoBody');if(!b)return;
if(b.rows.length){COSMOS.forEach((c,i)=>{const row=b.rows[i],st=c.legacy==='Gemini'?(s.gemini||{}):statFor(s,c.legacy);const pnl=st.pnlCents??0;if(row)syncModelRow(row,s,c,[c.legacy==='Gemini'?(st.total??0):(st.feederSignals??st.total??0),st.open||0,pc(st.avgEntryCents),pc(st.avgCurrentCents),c.legacy==='Gemini'?'-':(st.fedHunters??0),money(pnl)],pnl);});return;}
b.innerHTML=COSMOS.map((c,i)=>{const st=c.legacy==='Gemini'?(s.gemini||{}):statFor(s,c.legacy),enabled=s.settings?.[c.key]===true;const shadowTrades=c.legacy==='Gemini'?(st.total??0):(st.feederSignals??st.total??0);const open=st.open||0;const fed=c.legacy==='Gemini'?'-':(st.fedHunters??0);const pnl=c.legacy==='Gemini'?(st.pnlCents??0):st.pnlCents;return `<tr class="${enabled?'':'model-disabled'}"><td>${i+1}</td><td class="concept-cell"><div class="concept-name">${esc(c.name)}</div><div class="concept-desc">${esc(c.desc||'Reference intelligence for Atomic Thunder Bolt and Athena.')}</div>${cosmoControlsHtml(s,c)}</td><td><button class="model-toggle ${enabled?'enabled':'disabled'}" data-model-key="${esc(c.key)}" data-model-name="${esc(c.name)}" data-enabled="${enabled}">${enabled?'ON':'OFF'}</button></td><td>${shadowTrades}</td><td>${open}</td><td>${pc(st.avgEntryCents)}</td><td>${pc(st.avgCurrentCents)}</td><td>${fed}</td><td class="${pnlClass(pnl)}">${money(pnl)}</td></tr>`;}).join('');}

function renderBolt(s){const b=s.atomicThunderBolt||{},e=b.episodes||{},g=b.greenTrigger||{},pg=b.patternGuardian||{},f=s.entryCandidateFunnel||{},bs=f.byStage||{},dd=f.dedup||{};setText('boltStatus',b.version||'ATOMIC-THUNDER-BOLT-V2');$('boltStatus').className='pill green';setText('boltTotal',e.total??b.detected??0);setText('boltFire',e.fire??0);setText('boltWatch',e.watch??0);setText('boltReject',e.reject??0);setText('boltExpired',e.expired??0);setText('boltClean',e.clean??0);setText('boltToxic',e.toxicLate??0);setText('boltFalse',e.falseBolt??0);const input=$('atomicThunderGreenTrigger');if(input&&!drafts.has('atomicThunderGreenTriggerCents')&&!input.matches(':focus'))input.value=s.settings?.atomicThunderGreenTriggerCents??g.triggerCents??1;setText('atomicThunderPatternNote',`COSMO_GREEN: executable bid must move +${Number(s.settings?.atomicThunderGreenTriggerCents??g.triggerCents??1)}c from the shadow entry. ${g.boltedShadowTrades||0} shadow trades have emitted a Bolt. One Bolt per shadow trade. Legacy ${pg.version||'ATB2'} is ${pg.authority||'RESEARCH_ONLY'} and cannot veto or delay.`);setText('entryCandidateFunnelNote',`${f.version||'ECF1'} chain: ${f.uniqueCandidates||0} candidates → ${bs.COSMO_GREEN||0} GREEN → ${bs.BOLT||0} Bolt → ${bs.ATHENA_FIRE||0} FIRE → ${bs.EXECUTION_ELIGIBLE||0} execution eligible → ${bs.OPENED||0} opened. Dedup: ${dd.athenaUnchangedSuppressed||0} unchanged Athena callbacks suppressed, ${dd.athenaChangedStateRetries||0} changed-state retries, ${dd.scarletUnchangedSuppressed||0} unchanged Needle triggers suppressed.`);const r=$('opportunityResearch');if(r)r.textContent=`Historical opportunity research remains telemetry only. Complete episodes: ${e.complete||0} · CLEAN ${e.clean||0} · TOXIC/LATE ${e.toxicLate||0} · FALSE ${e.falseBolt||0}. It has no authority over COSMO_GREEN → Bolt.`;}
function renderAthena(s){const a=s.athena||{},m=a.memory||{},d=a.lastDecision||null,b=d?.ranking?.[0]||null,target=d?.configuredTargetNetPerOriginalContractCents??s.settings?.infinityBreakMinNetPerOriginalContractCents;setText('athenaStatus',a.version||'ATHENA-A3');$('athenaStatus').className=`pill ${a.loadedAtMs?'green':'amber'}`;setText('arayashikiStatus','DIRECT');setText('athenaSurvivalCertified','OFF');setText('athenaSurvivalRejected','RANKING');setText('athenaTarget',target==null?'-':`${pc(target)} net / original contract`);setText('athenaEntries',m.entryRows||0);setText('athenaEpisodes',m.opportunityRows||0);setText('athenaProfitEpisodes',m.profitEpisodeRows||0);setText('athenaProfiles',m.profileCount||0);setText('athenaDecisions',a.decisions||0);setText('athenaFire',a.fire||0);setText('athenaWatch',a.watch||0);setText('athenaReject',a.reject||0);setText('athenaExpired',a.expired||0);setText('athenaLastEV',b?.expectedNetPerOriginalContractCents==null?'-':`${dpc(b.expectedNetPerOriginalContractCents)} / contract`);setText('athenaLastTargetProb',pct01(b?.targetHitProbability));const green=d?.fireCommand?.decisionEvidence?.greenTrigger||null;setText('athenaLast',d?`${d.decision} · ${d.selectedAttackDisplay||d.selectedAttack||'-'} · ${d.reason||'-'} · target ${pc(d.configuredTargetNetPerOriginalContractCents??target)} · ranked EV ${b?.expectedNetPerOriginalContractCents==null?'-':dpc(b.expectedNetPerOriginalContractCents)} · P(target) ${pct01(b?.targetHitProbability)} · Cosmos ${green?.cosmo||'-'} ${green?.moveCents==null?'':dpc(green.moveCents)} · Bolt ${d.boltId||'-'} · Needle armed ${a.scarletNeedle?.armed||0}`:`No Athena decision yet. · Needle armed ${a.scarletNeedle?.armed||0}`);}
function renderInfinity(s){const x=s.infinityBreak||{};setText('infinityStatus',x.version||'INFINITY-BREAK-V1');$('infinityStatus').className='pill green';for(const [id,key] of INFINITY_FIELDS){const el=$(id);if(el&&!el.matches(':focus'))el.value=infinityDrafts.has(key)?infinityDrafts.get(key):(s.settings?.[key]??'');}setText('infinityObserved',x.positionsObserved||0);setText('infinityActive',x.activePositions||0);setText('infinityBreaks',x.breaksExecuted||0);setPnl('infinityRealized',x.realizedPnlCents);setPnl('infinityAverage',x.averageProfitCents);setText('infinityTime',duration(x.averageTimeToBreakMs));}
function renderAurora(s){const a=s.auroraExecution||{};setText('auroraStatus',a.version||'AURORA-V2');$('auroraStatus').className='pill green';const inp=$('auroraDamagePercent');if(inp&&!drafts.has('auroraDamageControlPercent')&&!inp.matches(':focus'))inp.value=s.settings?.auroraDamageControlPercent??a.damageControlPercent??45;setText('auroraProtected',a.protectedHunters||0);setText('auroraActive',a.activeAuroraPositions||0);setText('auroraExits',a.auroraExits||0);setText('auroraAverageStop',pc(a.averageAuroraStopCents));setText('auroraAveragePct',a.averageEconomicLossRatio==null?'-':`${(Number(a.averageEconomicLossRatio)*100).toFixed(1)}%`);setPnl('auroraRealized',a.realizedAuroraPnlCents);setPnl('auroraAverageLoss',a.averageAuroraLossCents);setText('auroraRecovered',a.recoveredAfterAuroraExit||0);}
function renderTrades(s){
  const open=s.openHunters||[],closed=s.closedHunters||[],allFeed=s.cosmoShadowTrades||s.openFeeders||[],feed=COSMO_FILTER==='ALL'?allFeed:allFeed.filter(e=>e.conceptName===COSMO_FILTER),gemini=s.geminiTrades||[];
  setText('openHunterCount',`(${open.length})`);
  setText('hunterSummary',`${open.length} open · per-position profit authority · operator minimum enforced · Aurora loss side`);
  $('openHunterBody').innerHTML=open.map(e=>{
    const danger=e.aurora?.dangerPriceCents??e.aurora?.dangerLineCents;
    const release=e.auroraRelease;
    const releaseText=release?.releaseAtMs?`<div class="muted" title="Fixed Aurora release deadline">${release.phase==='EXIT_COMMITTED'?'Released':Date.now()>=release.releaseAtMs?'Awaiting verified release':`Release in ${Math.ceil((release.releaseAtMs-Date.now())/60000)}m`}</div>`:'';
    const profitAuthority=e.entryConfig?.profitAuthority||e.entryConfig?.infinityBreak?.version||'legacy';
    return `<tr><td class="ticker">${esc(e.ticker)}</td><td>${esc(e.executionAttackName||e.conceptName)}</td><td>${pc(e.entryPriceCents)}</td><td>${pc(e.currentPriceCents)}</td><td>${pc(e.peakPriceCents)}</td><td>${e.aurora?`${Number(e.aurora.damageControlPercent??e.aurora.maximumEconomicLossRatio*100??0).toFixed(1)}% / ${pc(danger)}`:'legacy'}${releaseText}</td><td>${esc(profitAuthority)}${e.profitFloor?.effectiveMinimumCents!=null?`<div class="muted">Min ${esc(e.profitFloor.effectiveMinimumCents)}c net / contract</div>`:""}</td><td>${e.remainingCount??e.count??0}</td><td>${esc(e.status)}</td><td class="${pnlClass(e.positionPnlCents)}">${money(e.positionPnlCents)}</td><td><button class="btn emergency-exit" data-emergency-entry="${esc(e.id)}" data-emergency-name="${esc(e.executionAttackName||e.conceptName)}">Emergency Exit</button></td></tr>`;
  }).join('')||'<tr><td colspan="11" class="muted">No open Execution Attacks.</td></tr>';
  setText('openFeederCount',`(${allFeed.length})`);
  if($('openCosmoSignalsFold')?.open)$('openFeederBody').innerHTML=feed.map(e=>{
    const q=e.currentPriceCents;
    const ask=e.dataState==='LIVE'?(e.currentAskCents??e.liveAskCents??e.quote?.yesAsk):null;
    const move=e.shadowMoveCents??(Number(q)-Number(e.entryPriceCents));
    const state=e.shadowState||((e.atomicThunderBoltId)?'BOLT_SENT':move>=Number(e.greenTriggerCents||s.settings?.atomicThunderGreenTriggerCents||1)?'GREEN':'TRACKING');
    const stateClass=state==='BOLT_SENT'||state==='GREEN'?'green':'amber';
    return `<tr><td>${esc(e.conceptName)}</td><td><div>${esc(e.marketTitle||e.title||'')}</div><div class="ticker">${esc(e.ticker)}</div></td><td>${pc(e.entryPriceCents)}</td><td>${pc(q)}</td><td>${pc(ask)}</td><td class="${pnlClass(move)}">${dpc(move)}</td><td class="${pnlClass(e.shadowPnlCents)}">${money(e.shadowPnlCents)}</td><td>${pc(e.peakPriceCents)}</td><td><span class="pill ${stateClass}">${esc(state)}</span></td><td>+${pc(e.greenTriggerCents??s.settings?.atomicThunderGreenTriggerCents??1)}</td><td>${e.atomicThunderBoltId?`⚡ ${esc(e.atomicThunderBoltId.slice(0,12))}`:'-'}</td><td>${esc(e.athenaSelectedAttack||'-')}</td><td>${e.realEntryId?esc(e.realEntryId.slice(0,12)):'-'}</td><td>${e.openedAtMs?new Date(e.openedAtMs).toLocaleTimeString():'-'}</td></tr>`;
  }).join('')||'<tr><td colspan="14" class="muted">No Cosmos shadow trades for this filter.</td></tr>';
  setText('geminiTradeCount',`(${gemini.length})`);
  const gb=$('geminiTradeBody');
  if(gb)gb.innerHTML=gemini.map(e=>{
    const x=e.virtualExecution||{};
    const state=e.status==='closed'?(Number(e.pnlCents)>0?'WIN':Number(e.pnlCents)<0?'LOSS':'SCRATCH'):'OPEN';
    const stateClass=state==='WIN'?'green':state==='LOSS'?'red':'amber';
    const execText=x.fullPositionExecutable===true?`${pc(x.executableAverageBidCents)} / ${x.executableCount??e.count}/${x.requiredCount??e.count}`:x.executableCount?`${pc(x.executableAverageBidCents)} / ${x.executableCount}/${x.requiredCount??e.count}`:'-';
    const confirmText=e.status==='closed'?'-':`${x.confirmations??0}/${x.requiredConfirmations??e.entryConfig?.virtualInfinity?.requiredFreshConfirmations??2}`;
    const profitText=e.status==='closed'?esc(e.closeReason||'-'):`+${pc(x.targetNetPerOriginalContractCents??1)} net · ${confirmText} · ${esc(x.holdReason||x.action||'observing')}`;
    const danger=e.aurora?.dangerPriceCents??e.stopPriceCents;
    const p=e.status==='closed'?e.pnlCents:e.shadowPnlCents;
    return `<tr><td><div>${esc(e.marketTitle||'')}</div><div class="ticker">${esc(e.ticker)}</div></td><td>Another Dimension</td><td>${esc(e.sourceFeeder||'-')}</td><td>${pc(e.entryPriceCents)}</td><td>${pc(e.currentPriceCents)}</td><td title="Full-position executable virtual exit VWAP / executable qty">${execText}</td><td>${pc(e.peakPriceCents)}</td><td>${pc(e.lowestPriceAfterEntryCents)} / ${dpc(-(Number(e.maeCents||0)))}</td><td>${e.aurora?`${Number(e.aurora.damageControlPercent??0).toFixed(1)}% / ${pc(danger)}`:'-'}</td><td>${profitText}</td><td>${e.remainingCount??e.count??0}</td><td><span class="pill ${stateClass}">${state}</span></td><td class="${pnlClass(p)}">${money(p)}</td><td>${pc(e.exitPriceCents)}</td><td>${esc(e.closeReason||x.holdReason||'-')}</td><td>${e.openedAtMs?new Date(e.openedAtMs).toLocaleString():'-'}</td><td>${e.closedAtMs?new Date(e.closedAtMs).toLocaleString():'-'}</td></tr>`;
  }).join('')||'<tr><td colspan="18" class="muted">No Gemini / Another Dimension trades yet.</td></tr>';
  setText('closedCount',`(${closed.length})`);
  if($('closedPositionsFold')?.open)$('closedBody').innerHTML=closed.map(e=>{const p=e.postExitState||{};const post=e.postExitCurrentPriceCents??p.latestMarketPriceCents??e.currentPriceCents;const delta=e.postExitDeltaFromExitCents??p.deltaFromExitCents;const best=e.postExitBestPriceCents??p.bestExecutableBidCents;const bestDelta=e.postExitBestDeltaCents??p.bestDeltaFromExitCents;const missed=e.postExitMissedUpsideCents??p.missedUpsideNetCents;const worst=e.postExitWorstPriceCents??p.worstExecutableBidCents;const worstDelta=e.postExitWorstDeltaCents??p.worstDeltaFromExitCents;const saved=e.postExitLossAvoidedCents??p.lossAvoidedNetCents;return `<tr><td class="ticker">${esc(e.ticker)}</td><td>${esc(e.executionAttackName||e.conceptName)}</td><td>${pc(e.entryPriceCents)}</td><td>${pc(e.exitPriceCents)}</td><td>${pc(post)}</td><td class="${pnlClass(delta)}">${dpc(delta)}</td><td>${best==null?'-':`${pc(best)} (${dpc(bestDelta)})`}</td><td class="${pnlClass(missed)}">${missed==null?'-':money(missed)}</td><td>${worst==null?'-':`${pc(worst)} (${dpc(worstDelta)})`}</td><td class="${pnlClass(saved)}">${saved==null?'-':money(saved)}</td><td>${esc(e.closeReason||'-')}${e.profitFloor?.realizedNetPerOriginalContractCents!=null?`<div class="muted">${Number(e.profitFloor.realizedNetPerOriginalContractCents).toFixed(4)}c net / contract</div>`:""}${e.profitFloor?.executionBreach?`<div class="negative">Profit-floor breach</div>`:""}</td><td class="${pnlClass(e.pnlCents)}">${money(e.pnlCents)}</td><td>${e.openedAtMs?new Date(e.openedAtMs).toLocaleString():'-'}</td><td>${e.closedAtMs?new Date(e.closedAtMs).toLocaleString():'-'}</td></tr>`;}).join('')||'<tr><td colspan="14">No closed positions.</td></tr>';
  if($('trackedMarketsFold')?.open)$('trackedBody').innerHTML=(s.trackedMarkets||[]).map(t=>`<tr><td class="ticker">${esc(t.ticker)}</td><td>${esc(t.market_title||t.marketTitle||'')}</td><td>${pc(t.yes_bid_cents??t.yesBid)}</td><td>${pc(t.yes_ask_cents??t.yesAsk)}</td><td>${t.scan_count??t.scanCount??0}</td><td>${t.last_scan_ms?new Date(Number(t.last_scan_ms)).toLocaleTimeString():'-'}</td></tr>`).join('');
  for(const btn of document.querySelectorAll('[data-cosmo-filter]'))btn.classList.toggle('active',btn.dataset.cosmoFilter===COSMO_FILTER);
}

function renderSystem(s){const p=s.performance||{},h=s.health||{},r=s.resourceUsage||{};setPnl('portfolioValue',p.portfolioValueCents,true);setPnl('simFreeCash',p.simulationCashCents,true);setText('winRate',pct01(p.winRate));setPnl('unrealized',p.unrealizedCents);setPnl('realized',p.realizedCents);setPnl('profitToday',p.dayRealizedCents);setPnl('profitWeek',p.weekRealizedCents);setPnl('profitMonth',p.monthRealizedCents);setPnl('profitYear',p.yearRealizedCents);setText('openCount',p.open||0);setText('closedPerfCount',p.closed||0);setText('releaseLabel',s.technicalRelease||s.settings?.release||s.release||'Loading release');setText('modeBtn',s.settings?.mode||'SIMULATION');$('modeBtn').className=`btn ${s.settings?.mode==='LIVE'?'danger':'light'}`;setText('modeNote',s.settings?.mode==='LIVE'?(s.settings?.liveArmed?'LIVE armed':'LIVE selected, disarmed'):'Paper trading - no real orders.');setText('engineBtn',s.settings?.engineActive?'Stop Engine':'Start Engine');setText('engineStatus',s.settings?.engineActive?'Engine running':'Engine stopped');$('engineStatus').className=`pill ${s.settings?.engineActive?'green':'red'}`;setText('systemStatus',h.degraded?'DEGRADED':'HEALTHY');$('systemStatus').className=`pill ${h.degraded?'red':'green'}`;setText('uptime',duration(Date.now()-Number(h.startedAtMs||Date.now())));const errors=(s.audit||[]).filter(x=>x.level==='error');$('errorWatchdog').classList.toggle('hidden',!errors.length);if(errors.length)$('errorWatchdog').textContent=`Error Watchdog — ${errors.length} recent errors · ${errors[0].event}: ${errors[0].data?.message||''}`;const scan=s.scanner||{};const scanFresh=Number(scan.lastScanMs||0)>0&&Date.now()-Number(scan.lastScanMs)<10*60*1000;setText('entryRunning',scanFresh?'Running':'Waiting');$('entryRunning').className=`pill ${scanFresh?'green':'amber'}`;setText('scannerActive',scanFresh?'ACTIVE':'WAITING');$('scannerActive').className=`pill ${scanFresh?'green':'amber'}`;setText('scannerDetail',`Tracked ${scan.tracked||0} · active markets ${scan.activeMarkets||0} · last scan ${scan.lastScanMs?duration(Date.now()-scan.lastScanMs)+' ago':'never'}`);const resourceState=r.pressureState||r.status||'UNKNOWN';setText('resourceStatus',resourceState);$('resourceStatus').className=`pill ${['NORMAL','GREEN'].includes(resourceState)?'green':['WATCH','COMPACT','PRESSURE'].includes(resourceState)?'amber':'red'}`;setText('resourceRss',mib(r.memory?.rssBytes??r.rssBytes));setText('resourceHeapUsed',mib(r.memory?.heapUsedBytes??r.heapUsedBytes));setText('resourceCpu',Number.isFinite(Number(r.cpuPercent))?`${Number(r.cpuPercent).toFixed(1)}%`:'-');setText('resourceUptime',duration((r.uptimeSeconds??r.processUptimeSeconds??0)*1000));setText('connectionPill',h.restOk&&h.websocketFresh?'Connected':'Connection check');$('connectionPill').className=`pill ${h.restOk&&h.websocketFresh?'green':'amber'}`;$('systemNameInput').value=s.settings?.systemName||'SAGITTARIUS';}
function renderGalactic(s){const on=s.settings?.galacticExplosionEnabled===true;setText('galacticStatus',on?'ON':'OFF');$('galacticStatus').className=`pill ${on?'amber':'red'}`;const b=$('galacticExplosionToggle');b.textContent=on?'ON':'OFF';b.dataset.enabled=String(on);b.className=`galactic-toggle ${on?'enabled':'disabled'}`;}
function controlFingerprint(s){try{return JSON.stringify({settings:s.settings||{},conceptStats:s.conceptStats||[],gemini:s.gemini||{}});}catch{return String(Date.now());}}
function render(s){s=protectVerifiedSettings(s);STATE=s;renderSystem(s);renderBolt(s);renderAthena(s);renderInfinity(s);renderAurora(s);renderTrades(s);const fp=controlFingerprint(s);if(fp!==CONTROL_FINGERPRINT){CONTROL_FINGERPRINT=fp;renderSettings(s);renderAttacks(s);renderCosmos(s);renderGalactic(s);}}
function scheduleRender(s){pendingRenderState=s;if(renderFrame)return;const flush=()=>{renderFrame=0;const latest=pendingRenderState;pendingRenderState=null;if(latest)render(latest);};renderFrame=(window.requestAnimationFrame||((fn)=>setTimeout(fn,0)))(flush);}
async function load(){try{const r=await fetch('/api/state',{cache:'no-store'});const j=await r.json();if(!r.ok)throw new Error(j.error||'State unavailable');render(j);}catch(e){console.error(e);msg(e.message,true);}}
let writeTail=Promise.resolve();
function queueWrite(fn){
  const next=writeTail.then(fn);
  writeTail=next.catch(()=>{});
  return next;
}
function patchSettingsVerified(data){return queueWrite(()=>sendSettings(data));}
async function sendSettings(data){
  const r=await fetch('/api/settings',{method:'PATCH',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify(data)});
  const j=await r.json();if(!r.ok)throw new Error(j.error||'Request failed');
  // R63 PATCH returns the verified settings object itself, not /api/state.
  // Also tolerate the nested state response shape without dropping telemetry.
  const returned=j.state?.settings||j.settings||j;
  for(const [k,v] of Object.entries(data)){
    const actual=returned?.[k];
    const matches=Object.hasOwn(returned||{},k)&&(typeof v==='number'?typeof actual==='number'&&Number.isFinite(actual)&&actual===v:actual===v);
    if(!matches)throw new Error(`Setting ${k} did not persist exactly`);
  }
  if(Object.hasOwn(data,'auroraDamageControlPercent')&&Number(drafts.get('auroraDamageControlPercent'))===data.auroraDamageControlPercent)drafts.delete('auroraDamageControlPercent');
  if(Object.hasOwn(data,'atomicThunderGreenTriggerCents')&&Number(drafts.get('atomicThunderGreenTriggerCents'))===data.atomicThunderGreenTriggerCents)drafts.delete('atomicThunderGreenTriggerCents');
  const version=Number(r.headers?.get('x-sagittarius-settings-verified-at')||j.state?.riskControls?.settingsPersistence?.lastVerifiedAtMs||0);
  if(version>0)for(const [key,value] of Object.entries(data))verifiedSettings.set(key,{value,version});
  // Preserve the full dashboard snapshot; a settings-only response must never
  // be rendered as if it included trading and health telemetry.
  return {...(STATE||{}),...(j.state||{}),settings:{...(STATE?.settings||{}),...returned}};
}
function cardSaveStatus(row,text,bad=false){
  const status=row?.querySelector?.('.card-save-status');
  if(status){status.textContent=text;status.className=`card-save-status ${bad?'negative':'positive'}`;}
  msg(text,bad);
}
function bindBoard(id){
  const b=$(id);
  const remember=e=>{const i=e.target.closest('[data-setting-key]');if(i)drafts.set(i.dataset.settingKey,i.value);};
  b.oninput=remember;b.onchange=remember;
  b.onclick=async e=>{
    const save=e.target.closest('[data-model-save]');
    if(save){
      if(save.disabled)return;
      const row=save.closest('tr'),data={};
      for(const i of row.querySelectorAll('[data-setting-key]')){
        const k=i.dataset.settingKey;
        if(!drafts.has(k))continue;
        if(!i.value.trim()||!Number.isFinite(Number(i.value)))return cardSaveStatus(row,'Enter a number for '+k,true);
        data[k]=Number(i.value);
        drafts.set(k,i.value);
      }
      if(!Object.keys(data).length)return cardSaveStatus(row,'No card changes.');
      save.disabled=true;cardSaveStatus(row,'Saving settings…');
      try{
        const fresh=await patchSettingsVerified(data);
        for(const k of Object.keys(data))if(Number(drafts.get(k))===data[k])drafts.delete(k);
        render(fresh);cardSaveStatus(row,`${save.dataset.modelSave} settings saved and verified.`);
      }catch(x){cardSaveStatus(row,`Save failed: ${x.message}`,true);}
      finally{save.disabled=false;}
      return;
    }
    const btn=e.target.closest('[data-model-key]');if(!btn||btn.disabled)return;
    const key=btn.dataset.modelKey,enable=btn.dataset.enabled!=='true',row=btn.closest?.('tr');
    btn.disabled=true;try{const fresh=await patchSettingsVerified({[key]:enable});render(fresh);cardSaveStatus(row,`${btn.dataset.modelName} ${enable?'enabled':'disabled'}.`);}
    catch(x){cardSaveStatus(row,`Save failed: ${x.message}`,true);}finally{btn.disabled=false;}
  };
}
$('auroraDamagePercent').oninput=e=>drafts.set('auroraDamageControlPercent',e.target.value);
$('atomicThunderGreenTrigger').oninput=e=>drafts.set('atomicThunderGreenTriggerCents',e.target.value);
bindBoard('attackBody');bindBoard('cosmoBody');
$('settingsForm').oninput=e=>{const i=e.target.closest('[data-setting-key]');if(i)drafts.set(i.dataset.settingKey,i.value);};
$('settingsForm').onsubmit=async e=>{e.preventDefault();const data={};for(const [k] of SHARED)if(drafts.has(k))data[k]=Number(drafts.get(k));if(!Object.keys(data).length)return msg('No shared setting changes.');try{const fresh=await patchSettingsVerified(data);for(const k of Object.keys(data))if(Number(drafts.get(k))===data[k])drafts.delete(k);render(fresh);msg('Shared settings saved and verified.');}catch(x){msg(x.message,true);}};
$('atomicThunderGreenSave').onclick=async()=>{const data={atomicThunderGreenTriggerCents:Number($('atomicThunderGreenTrigger').value)};try{render(await patchSettingsVerified(data));msg('Atomic Thunder GREEN trigger saved. New threshold applies to future green crossings; already emitted shadow Bolts remain one-shot.');}catch(e){msg(e.message,true);}};
for(const [id,key] of INFINITY_FIELDS)$(id).oninput=e=>infinityDrafts.set(key,e.target.value);
$('infinitySave').onclick=async()=>{
  if(infinitySaving)return;
  const data={};
  for(const [id,key] of INFINITY_FIELDS){
    if(!infinityDrafts.has(key))continue;
    const raw=infinityDrafts.get(key);
    if(String(raw).trim()===''||!Number.isFinite(Number(raw)))return msg('Enter a valid Infinity Break value.',true);
    if(!$(id).checkValidity())return msg('Enter a valid Infinity Break value within the field requirements.',true);
    data[key]=Number(raw);
  }
  if(!Object.keys(data).length)return msg('No Infinity Break setting changes.');
  infinitySaving=true;$('infinitySave').disabled=true;
  for(const [id] of INFINITY_FIELDS)$(id).disabled=true;
  try{
    const fresh=await patchSettingsVerified(data);
    for(const key of Object.keys(data))infinityDrafts.delete(key);
    render(fresh);
    msg('Infinity Break settings saved and verified. Global Infinity Break and Justice Arrow now enforce the saved minimum, without reducing a higher frozen target.');
  }catch(e){msg(e.message,true);}
  finally{infinitySaving=false;$('infinitySave').disabled=false;for(const [id] of INFINITY_FIELDS)$(id).disabled=false;}
};
$('auroraSave').onclick=async()=>{try{render(await patchSettingsVerified({auroraDamageControlPercent:Number($('auroraDamagePercent').value)}));msg('Aurora Damage Control % saved. New value applies only to future trades; open trades keep their frozen entry percentage.');}catch(e){msg(e.message,true);}};
$('galacticExplosionToggle').onclick=async()=>{const on=$('galacticExplosionToggle').dataset.enabled==='true';if(!on&&!confirm('Enable Galactic Explosion? Different Athena-authorized Attacks may coexist on the same exact ticker.'))return;try{render(await patchSettingsVerified({galacticExplosionEnabled:!on}));}catch(e){msg(e.message,true);}};
$('openHunterBody').onclick=async e=>{const b=e.target.closest('[data-emergency-entry]');if(!b)return;if(!confirm(`Emergency exit ${b.dataset.emergencyName||'this Attack'}?`))return;b.disabled=true;try{const r=await post('/api/emergency-exit',{entryId:b.dataset.emergencyEntry});await load();msg(r.closed?'Emergency Exit completed.':r.pending?'Emergency Exit committed; reconciliation pending.':`Not executed: ${r.skipped||r.reason||'unknown'}`,!r.closed&&!r.pending);}catch(x){msg(x.message,true);}finally{b.disabled=false;}};
$('modeBtn').onclick=async()=>{try{if(STATE.settings.mode==='LIVE')await post('/api/mode',{mode:'SIMULATION'});else{const phrase=prompt('Type ENABLE LIVE TRADING to arm real Kalshi orders.');if(phrase==null)return;await post('/api/mode',{mode:'LIVE',confirmation:phrase});}await load();}catch(e){msg(e.message,true);}};
$('engineBtn').onclick=async()=>{try{await post('/api/engine',{active:!STATE.settings.engineActive});await load();}catch(e){msg(e.message,true);}};
const scan=async()=>{try{await post('/api/run-scan');msg('Scan requested.');}catch(e){msg(e.message,true);}};$('scanBtn').onclick=scan;$('modelScanBtn').onclick=scan;
$('resetDefaultsBtn').onclick=async()=>{if(!confirm('Reset all operator settings to factory defaults? Open trades stay. This does not wipe learning.'))return;try{await queueWrite(()=>post('/api/reset-defaults'));drafts.clear();infinityDrafts.clear();verifiedSettings.clear();CONTROL_FINGERPRINT=null;await load();msg('Settings restored to factory defaults.');}catch(e){msg(e.message,true);}};
$('resetDashboardBtn').onclick=async()=>{if(!confirm('Reset dashboard performance baseline? Learning and trades are not deleted.'))return;try{await post('/api/reset-dashboard');await load();}catch(e){msg(e.message,true);}};
$('resetSimulationBtn').onclick=async()=>{if(!confirm('Archive the current simulation cohort? Athena historical memory and learning remain preserved.'))return;try{await queueWrite(()=>post('/api/reset-simulation'));await load();}catch(e){msg(e.message,true);}};
$('athenaRebuildBtn').onclick=async()=>{if(!confirm('Refresh Athena A3 economic memory from the complete stored Sagittarius history? This is allowed only under the server safety gate.'))return;try{await post('/api/athena/rebuild');await load();msg('Athena A3 economic memory refreshed.');}catch(e){msg(e.message,true);}};
$('credentialsForm').onsubmit=async e=>{e.preventDefault();try{if($('systemNameInput').value&&$('systemNameInput').value!==STATE.settings.systemName)await patch('/api/settings',{systemName:$('systemNameInput').value});const keyId=$('apiKeyInput').value.trim(),privateKeyPem=$('privateKeyInput').value.trim();if(keyId&&privateKeyPem)await post('/api/credentials',{keyId,privateKeyPem});else if(keyId||privateKeyPem)throw new Error('Enter both API Key ID and private key PEM.');$('privateKeyInput').value='';await load();msg('Configuration saved.');}catch(x){msg(x.message,true);}};
$('testConnectionBtn').onclick=async()=>{try{await post('/api/test-connection');await load();msg('Kalshi REST authentication successful.');}catch(e){msg(e.message,true);}};
$('cosmoShadowFilter')?.addEventListener('click',e=>{const b=e.target.closest('[data-cosmo-filter]');if(!b)return;COSMO_FILTER=b.dataset.cosmoFilter||'ALL';if(STATE)renderTrades(STATE);});
for(const id of ['openCosmoSignalsFold','closedPositionsFold','trackedMarketsFold'])$(id)?.addEventListener('toggle',()=>{if(STATE)renderTrades(STATE);});
function clock(){setText('madridClock',new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',weekday:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',day:'2-digit',month:'short'}).format(new Date())+' Europe/Madrid');}
setInterval(clock,1000);clock();load();const es=new EventSource('/api/events');es.onmessage=e=>{try{scheduleRender(JSON.parse(e.data));}catch{}};es.onerror=()=>{};
