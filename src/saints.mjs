// Namespaced ledger identities keep historical Sagittarius and Gemini separate.
export const saints=Object.freeze('Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces'.split(' ').map(name=>'Saint '+name));
export const keyFor=name=>name.replace('Saint ','saint');
const fields={
  StakeCents:[100,1,Number.MAX_SAFE_INTEGER],MinEntryCents:[20,1,99],MaxEntryCents:[75,1,99],
  MinCrashCents:[35,0,99,true],MinReboundCents:[25,1,99],MinUpwardTicks:[1,1,20],
  ProfitCents:[45,1,99,true],DamagePercent:[35,1,95,true]
};
export const toggles=saints.map(n=>keyFor(n)+'Enabled');
export const numbers=['saintMarketCooldownMinutes',...saints.flatMap(n=>Object.keys(fields).map(f=>keyFor(n)+f))];
export const retired=['momentumHunter','waveSurfer','recoveryHunter','crashRecoveryHunter','scarletNeedle','justiceArrow','athenaExclamation','lightningPlasma','gemini'].map(k=>k+'Enabled');
export function ladderDefaults(){
  const patch={};
  saints.forEach((name,i)=>{
    const k=keyFor(name);
    patch[k+'Enabled']=true;
    patch[k+'ProfitCents']=Math.min(45,(i+1)*5);
  });
  return patch;
}
export function factory(){
  const s={saintMarketCooldownMinutes:3,hunterCooldownMinutes:14,maxSpreadCents:4,
    infinityBreakMinNetPerOriginalContractCents:45,auroraDamageControlPercent:35,galacticExplosionEnabled:true};
  for(const key of retired)s[key]=false;
  for(const n of saints){
    const k=keyFor(n);
    s[k+'Enabled']=true;
    for(const [f,[value]] of Object.entries(fields))s[k+f]=value;
  }
  return {...s,...ladderDefaults()};
}
export function validateCards(s){
  const m=s.saintMarketCooldownMinutes;
  if(!Number.isInteger(m)||m<0||m>30)throw Error('Market cooldown must be 0 to 30 whole minutes');
  for(const n of saints){
    const k=keyFor(n);
    for(const [f,[,lo,hi,fractional]] of Object.entries(fields)){
      const v=s[k+f];
      if(!Number.isFinite(v)||v<lo||v>hi||(!fractional&&!Number.isInteger(v)))throw Error(k+f+' outside supported range');
    }
    if(s[k+'MinEntryCents']>s[k+'MaxEntryCents'])throw Error(n+' entry band inverted');
  }
}
export function card(s,n){
  const k=keyFor(n);
  return {saint:n,recoveryHunterEnabled:s[k+'Enabled']===true,recoveryStakeCents:s[k+'StakeCents'],
    recoveryMinEntryCents:s[k+'MinEntryCents'],recoveryMaxEntryCents:s[k+'MaxEntryCents'],
    crystalWallMinCrashCents:s[k+'MinCrashCents'],crystalWallMinReboundCents:s[k+'MinReboundCents'],
    crystalWallMinUpwardTicks:s[k+'MinUpwardTicks'],maxSpreadCents:s.maxSpreadCents,
    infinityBreakMinNetPerOriginalContractCents:s[k+'ProfitCents'],auroraDamageControlPercent:s[k+'DamagePercent']};
}
// Called again under the existing PostgreSQL commit lock. Pending broker
// intents reserve the market without starting a successful-fill timer.
export function admission(rows,s,name,episode,now){
  let until=0;
  for(const r of rows){
    if(r.status==='entry_pending')return {ok:false,reason:'pending'};
    const same=r.name===name;
    if(same&&(r.used||r.active))return {ok:false,reason:r.used?'episode_used':'already_open'};
    until=Math.max(until,Number(r.at)+(same?s.hunterCooldownMinutes:s.saintMarketCooldownMinutes)*60000);
  }
  return now<until?{ok:false,reason:'cooldown',until}:{ok:true};
}
