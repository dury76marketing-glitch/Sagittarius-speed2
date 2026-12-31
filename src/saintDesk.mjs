import {saints,card,admission} from './saints.mjs';
import {crystalWallSignalState,crystalWallEconomicTarget} from './strategy.mjs';

// One rolling bid path per ticker. All cards see the same trough and tick
// history. Ranking breaks simultaneous ties only, and rotates across fills.
export class SaintDesk {
  constructor(engine,limit){
    this.e=engine;
    this.limit=limit;
    this.watches=new Map();
    this.stats={attempts:0,opened:0,pending:0,cooldown:0};
  }
  clear(){
    for(const t of this.watches.keys())this.e.recoveryPriorityTickers.delete(t);
    this.watches.clear();
  }
  drop(t){
    this.watches.delete(t);
    this.e.recoveryPriorityTickers.delete(t);
  }
  observe(q,state,now=Date.now()){
    const t=q?.ticker, s=this.e.settings;
    if(!t)return;
    const scope=s.systemName+'|'+s.mode;
    if(this.scope!==scope){this.clear();this.scope=scope;}
    if(q.result||state?.phase==='FINAL'){this.drop(t);return;}
    const at=Number(q.quoteAtMs??q.updatedAtMs);
    if(q.bookInvalid||!(q.yesBid>0&&q.yesAsk>=q.yesBid)||!Number.isFinite(at)||at>now||now-at>5000)return;
    let w=this.watches.get(t);
    if(w&&at<w.at)return;
    const c=state?.episodeId?state:state?.pendingEntrySignal;
    if(c?.episodeId&&c.episodeId!==w?.crashEpisodeId){
      const start=Number(c.crashStartedAtMs||c.startedAtMs||c.troughAtMs||now);
      if(now-start>s.recoveryTrackingHours*3600000)return this.drop(t);
      const trough=Number(c.troughCents||q.yesBid);
      w={ticker:t,eventTicker:q.eventTicker||t,crashEpisodeId:c.episodeId,crashStartedAtMs:start,
        authorizedAtMs:now,preCrashPeakCents:Number(c.preCrashPeakCents||0),
        troughCents:trough,troughAtMs:c.troughAtMs||now,crashDepthCents:Number(c.crashDepthCents||0),
        lastBidCents:Number(c.lastBidCents||q.yesBid),upwardTicks:Number(c.upwardTicks||0),next:0,done:new Set(),
        cursor:[...t].reduce((h,ch)=>(31*h+ch.charCodeAt(0))%saints.length,0)};
      this.watches.delete(t);
      this.watches.set(t,w);
      this.e.recoveryPriorityTickers.add(t);
      while(this.watches.size>this.limit)this.drop(this.watches.keys().next().value);
    }
    if(!w)return;
    if(w.eventTicker!==(q.eventTicker||t)||now-w.crashStartedAtMs>s.recoveryTrackingHours*3600000)return this.drop(t);
    const bid=q.yesBid;
    if(bid<w.troughCents){w.troughCents=bid;w.troughAtMs=at;}
    if(bid>w.lastBidCents)w.upwardTicks++;
    if(bid<w.lastBidCents)w.upwardTicks=0;
    w.lastBidCents=bid;
    w.at=at;
    w.crashDepthCents=Math.max(w.crashDepthCents,w.preCrashPeakCents-w.troughCents);
    if(w.upwardTicks<1||now<w.next||!s.engineActive||!this.eligible(w,q,s).length)return;
    w.next=now+1000;
    this.e.crystalWallContinuationQueue.enqueue('saints:'+t,()=>this.run(w));
  }
  eligible(w,q,s){
    if(!q||q.status!=='active'||q.result||q.bookInvalid||q.ticker!==w.ticker||
      (q.eventTicker||q.ticker)!==w.eventTicker)return [];
    const out=[];
    for(let i=0;i<saints.length;i++){
      const n=saints[(w.cursor+i)%saints.length];
      if(w.done.has(n))continue;
      const a=card(s,n);
      if(!a.recoveryHunterEnabled||q.yesAsk>a.recoveryStakeCents)continue;
      if(!crystalWallSignalState(w,q,a).qualified)continue;
      if(crystalWallEconomicTarget({askCents:q.yesAsk,stakeCents:a.recoveryStakeCents,
          settings:{...a,mode:s.mode,simFeeCents:s.simFeeCents}}).targetFeasible)out.push(n);
    }
    return out;
  }
  async run(w){
    const e=this.e,s=e.settings,t=w.ticker;
    const valid=()=>e.settings===s&&this.watches.get(t)===w&&e.entryExecutionGate().allowed;
    if(!valid()||!e.strategy)return;
    const rows=await e.db.saintLedger(s,t,w.crashEpisodeId);
    if(!valid())return;
    const now=Number(rows[0]?.now??Date.now());
    for(const r of rows)if(r.used)w.done.add(r.name);
    const last=rows.slice().sort((a,b)=>Number(b.at)-Number(a.at))[0];
    if(last&&!w.retry)w.cursor=(saints.indexOf(last.name)+1)%saints.length;
    const candidates=this.eligible(w,e.market.getQuote(t),s);
    let earliest=Infinity,failures=0;
    for(const n of candidates){
      const gate=admission(rows,s,n,w.crashEpisodeId,now);
      if(!gate.ok){
        if(gate.until)earliest=Math.min(earliest,gate.until);
        continue;
      }
      if(!valid())return;
      const q=e.market.getQuote(t);
      if(!this.eligible(w,q,s).includes(n))continue;
      this.stats.attempts++;
      const entry=await e.strategy.executeCrystalWallAttack(q,{...w,authorizationId:n+':'+w.crashEpisodeId},n,()=>valid()&&this.eligible(w,e.market.getQuote(t),s).includes(n));
      if(entry&&entry.status!=='rejected'){
        if(entry.status==='entry_pending'){this.stats.pending++;return;}
        w.retry=false;
        w.done.add(n);
        this.stats.opened++;
        this.stats.last={name:n,ticker:t,at:Date.now()};
        if(s.saintMarketCooldownMinutes>0){
          w.next=Date.now()+s.saintMarketCooldownMinutes*60000;
          return;
        }
      }else{
        // Rotate a failed candidate so a large unfillable card cannot
        // monopolize the next quote. A failure never starts a cooldown.
        w.cursor=(saints.indexOf(n)+1)%saints.length;
        w.retry=true;
        w.next=Date.now()+1000;
        if(++failures>=2)return;
        continue;
      }
    }
    if(Number.isFinite(earliest))this.stats.cooldown++;
    w.next=Date.now()+Math.min(5000,Math.max(0,earliest-now));
  }
}
