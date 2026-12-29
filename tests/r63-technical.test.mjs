import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,verify,constants} from 'node:crypto';
import {once} from 'node:events';
import http from 'node:http';
import {WebSocketServer} from 'ws';
import {KalshiClient,signKalshi,signedPath,kalshiRestHosts,kalshiWebSocketHosts,classifyLiveOrderResult} from '../src/kalshi.mjs';
import {MarketHub} from '../src/market.mjs';
import {selectEventMilestone,GameClockAuthority} from '../src/gameClock.mjs';
import {freshInstallSettings,originalSettings,normalizeStartupExecutionMode,RELEASE,TECHNICAL_RELEASE} from '../src/config.mjs';
import {Database} from '../src/db.mjs';

const SHARED='https://api.elections.kalshi.com/trade-api/v2';
const TRADE='https://external-api.kalshi.com/trade-api/v2';
const READ='https://external-api-read.kalshi.com/trade-api/v2';
const DEMO='https://external-api.demo.kalshi.co/trade-api/v2';
const DEMO_READ='https://external-api-read.demo.kalshi.co/trade-api/v2';
const DEMO_SHARED='https://demo-api.kalshi.co/trade-api/v2';
const success=(data={})=>({ok:true,status:200,data,headers:new Headers()});
const fail=(status,data={error:'test_transport_failure'},after=null)=>({ok:false,status,data,headers:new Headers(after?{'retry-after':after}:{})});
const keys=(type)=>generateKeyPairSync(type,type==='rsa'?{modulusLength:2048}:{});
const credential=(kp)=>({keyId:'fixture-key',privateKeyPem:kp.privateKey.export({type:'pkcs8',format:'pem'})});

test('TECH1 method-aware exact standard hosts and same-environment fallback, with existing configured variables',()=>{
  assert.deepEqual(kalshiRestHosts(SHARED,TRADE,'GET'),[SHARED,READ]);
  assert.deepEqual(kalshiRestHosts(SHARED,TRADE,'POST'),[SHARED,TRADE]);
  assert.deepEqual(kalshiRestHosts(TRADE,SHARED,'GET'),[READ,SHARED]);
  for(const method of ['POST','PUT','DELETE','PATCH'])assert.deepEqual(kalshiRestHosts(READ,SHARED,method),[TRADE,SHARED]);
  assert.deepEqual(kalshiRestHosts(DEMO,SHARED,'GET'),[DEMO_READ,DEMO_SHARED]);
  assert.deepEqual(kalshiRestHosts(DEMO_SHARED,TRADE,'GET'),[DEMO_SHARED,DEMO_READ]);
  assert.deepEqual(kalshiRestHosts(DEMO,SHARED,'POST'),[DEMO,DEMO_SHARED]);
  assert.deepEqual(kalshiRestHosts('https://custom.example/a','https://custom-fallback.example/b','GET'),['https://custom.example/a','https://custom-fallback.example/b']);
  assert.deepEqual(kalshiRestHosts(TRADE,READ,'GET'),[READ]);
  assert.deepEqual(kalshiRestHosts('http://api.elections.kalshi.com/trade-api/v2','http://external-api.kalshi.com/trade-api/v2','GET'),[SHARED,READ]);
  assert.deepEqual(kalshiWebSocketHosts('ws://external-api-ws.kalshi.com/trade-api/ws/v2','ws://api.elections.kalshi.com/trade-api/ws/v2'),['wss://external-api-ws.kalshi.com/trade-api/ws/v2','wss://api.elections.kalshi.com/trade-api/ws/v2']);
  assert.deepEqual(kalshiRestHosts(SHARED,TRADE,'GET',true),[READ,SHARED]);
  assert.deepEqual(kalshiWebSocketHosts('wss://external-api-ws.demo.kalshi.co/trade-api/ws/v2','wss://api.elections.kalshi.com/trade-api/ws/v2'),['wss://external-api-ws.demo.kalshi.co/trade-api/ws/v2','wss://demo-api.kalshi.co/trade-api/ws/v2']);
});

for(const type of ['rsa','ed25519'])test('TECH1 '+type+' REST and WS signing validates canonical path with no query',()=>{
  const kp=keys(type),creds=credential(kp),ts='1798470000000';
  const path=signedPath(SHARED,'/portfolio/balance?foo=bar');
  assert.equal(path,'/trade-api/v2/portfolio/balance');
  const message=Buffer.from(ts+'GET'+path);
  const sig=Buffer.from(signKalshi(creds.privateKeyPem,ts,'get',path+'?foo=bar'),'base64');
  const opts=type==='rsa'?{key:kp.publicKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32}:kp.publicKey;
  assert.equal(verify(type==='rsa'?'sha256':null,message,opts,sig),true);
  const hub=new MarketHub({kalshi:{},wsUrl:'',fallbackWsUrl:'',getCredentials:()=>creds});
  const h=hub.wsHeaders('wss://external-api-ws.kalshi.com/trade-api/ws/v2?unused=true');
  assert.equal(h['KALSHI-ACCESS-KEY'],creds.keyId);
  assert.equal(verify(type==='rsa'?'sha256':null,Buffer.from(h['KALSHI-ACCESS-TIMESTAMP']+'GET/trade-api/ws/v2'),opts,Buffer.from(h['KALSHI-ACCESS-SIGNATURE'],'base64')),true);
});

for(const status of [401,403,404,405,410,503])test('TECH1 sporting HTTP '+status+' recovers via compatible signed alternate exactly once',async()=>{
  const k=new KalshiClient(credential(keys('ed25519')),TRADE,SHARED),seen=[];
  k.fetchOnce=async(method,host,path,body,timeout,auth)=>{
    seen.push({method,host,path,auth});
    return seen.length===1?fail(status):success({live_data:{milestone_id:'M',type:'tennis_match',details:{status:'in_progress'}}});
  };
  assert.equal((await k.getLiveData('M')).milestone_id,'M');
  assert.deepEqual(seen.map(x=>[x.host,x.auth]),[[READ,true],[SHARED,true]]);
  assert.ok(seen.every(x=>x.method==='GET'&&x.path==='/live_data/milestone/M'));
});

test('TECH1 no credentials keeps public clock transport public; signed transport retains all six original clock endpoints',async()=>{
  for(const c of [{},credential(keys('ed25519'))]){
    const k=new KalshiClient(c,SHARED,TRADE),calls=[];
    k.fetchOnce=async(method,host,path,body,timeout,auth)=>{
      calls.push({method,host,path,auth});
      return success(path.includes('/milestones?')?{milestones:[]}:path.includes('/events?')?{events:[],milestones:[]}:
        path.includes('/markets/trades')?{trades:[]}:path.endsWith('/game_stats')?{pbp:{periods:[]}}:{live_data:{milestone_id:'M'}});
    };
    await k.getRecentTradesForTicker('T');await k.getMilestonesForEvent('E');await k.getMilestonesForSeries('S');
    await k.getMilestonesForSeriesEvent('E','S');await k.getLiveData('M');await k.getGameStats('M');
    assert.ok(calls.length>=6);
    assert.ok(calls.every(x=>x.method==='GET'&&x.host===SHARED&&x.auth===Boolean(c.keyId)));
  }
});

test('TECH1 dedicated read service is never used for a mutation; no write retry even with erroneous explicit options',async()=>{
  const k=new KalshiClient({},READ,SHARED),seen=[];
  k.fetchOnce=async(method,host,path)=>{seen.push([method,host,path]);return fail(503);};
  const r=await k.request('POST','/portfolio/events/orders',{test:true},{mutation:false,maxAttempts:9,preferFallbackHost:true});
  assert.equal(r.status,503);assert.deepEqual(seen,[['POST',TRADE,'/portfolio/events/orders']]);
});

test('TECH1 HTTP 404 real rejection remains distinct from accepted zero-filled IOC',()=>{
  assert.equal(classifyLiveOrderResult({ok:false,httpStatus:404,fillCount:0}).reason,'live_broker_rejected');
  assert.equal(classifyLiveOrderResult({ok:true,httpStatus:201,fillCount:0}).reason,'live_ioc_unfilled');
});

test('TECH1 broker 429 read backoff is shared across callers and does not jump hosts or replay writes',async()=>{
  const k=new KalshiClient({},TRADE,SHARED),seen=[];
  k.fetchOnce=async(method,host,path)=>{seen.push([method,host,path]);return method==='GET'?fail(429,{error:{code:'too_many_requests'}},'10'):success()};
  const a=await k.request('GET','/portfolio/balance',null,{timeoutMs:100,maxAttempts:6});
  const b=await k.request('GET','/milestones',null,{timeoutMs:100,maxAttempts:6});
  assert.equal(a.status,429);assert.equal(b.status,429);assert.equal(seen.length,1);assert.equal(seen[0][1],READ);
  assert.equal((await k.request('POST','/portfolio/events/orders',{}, {maxAttempts:9})).ok,true);
  assert.equal(seen.length,2);assert.equal(seen[1][1],TRADE);
  k.setCredentials({keyId:'new',privateKeyPem:'fixture'});assert.equal(k.readBackoffUntilMs,0);
});

test('TECH1 HTTP 429 is not reported as bad authentication; no empty inventory from an unsuccessful broker read',async()=>{
  const k=new KalshiClient({},SHARED,TRADE);
  k.request=async()=>fail(429);
  await assert.rejects(k.testConnection(),/Kalshi read rate limited \(429\)/);
  await assert.rejects(k.getOpenOrders(),/open_orders 429/);
  k.request=async()=>fail(401);
  await assert.rejects(k.testConnection(),/Kalshi authentication failed \(401\)/);
});

test('TECH1 real loopback HTTP request signs with Ed25519 and refuses a redirect instead of leaking credentials',async()=>{
  const kp=keys('ed25519'),creds=credential(kp);let redirected=0,verified=false;
  const server=http.createServer((req,res)=>{
    if(req.url==='/trade-api/v2/redirect'){res.writeHead(302,{location:'/unexpected'});res.end();return;}
    if(req.url==='/unexpected'){redirected++;res.end();return;}
    verified=verify(null,Buffer.from(req.headers['kalshi-access-timestamp']+'GET/trade-api/v2/portfolio/balance'),kp.publicKey,Buffer.from(req.headers['kalshi-access-signature'],'base64'));
    res.writeHead(200,{'content-type':'application/json'});res.end('{"balance":1234}');
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  try{
    const k=new KalshiClient(creds,'http://127.0.0.1:'+server.address().port+'/trade-api/v2','');
    assert.equal((await k.getBalance()).balance,1234);assert.equal(verified,true);
    const r=await k.request('GET','/redirect',null,{maxAttempts:1});assert.equal(r.ok,false);assert.equal(redirected,0);
  }finally{await new Promise(r=>server.close(r));}
});

test('TECH1 real WebSocket handshake has signed canonical path and abnormal close invalidates books and rejects for failover',async()=>{
  const kp=keys('ed25519'),creds=credential(kp);let signed=false;
  const wss=new WebSocketServer({host:'127.0.0.1',port:0});await once(wss,'listening');
  wss.on('connection',(ws,req)=>{
    signed=verify(null,Buffer.from(req.headers['kalshi-access-timestamp']+'GET/trade-api/ws/v2'),kp.publicKey,Buffer.from(req.headers['kalshi-access-signature'],'base64'));
    ws.once('message',()=>ws.close(1011,'fixture remote error'));
  });
  const url='ws://127.0.0.1:'+wss.address().port+'/trade-api/ws/v2';
  const hub=new MarketHub({kalshi:{},wsUrl:url,fallbackWsUrl:'',getCredentials:()=>creds});
  hub.stopped=false;
  try{
    await assert.rejects(hub.connectOnce(url,hub.reconnectToken),/websocket closed \(1011\)/);
    assert.equal(signed,true);assert.equal(hub.connected,false);assert.equal(hub.ws,null);
  }finally{hub.stop();await new Promise(r=>wss.close(r));}
});

test('TECH1 exact tennis provider alias recognizes only individual sole-primary related tennis match events',()=>{
  const event='KXATPMATCH-26SEP14FOOBAR',row={id:'M',category:'Sports',type:'tennis_tournament_singles',primary_event_tickers:[event],related_event_tickers:[event]};
  assert.equal(selectEventMilestone([row],event).milestone?.id,'M');
  for(const change of [{primary_event_tickers:[event,'OTHER']},{related_event_tickers:[]},{source_id:'sr:tournament:123'},{source_ids:{a:'sr:sport_event:1',b:'sr:sport_event:2'}},{type:'tennis_tournament'},{category:'Politics'}]){
    assert.equal(selectEventMilestone([{...row,...change}],event).milestone,null);
  }
  assert.equal(selectEventMilestone([{...row,primary_event_tickers:['KXTENNISWIN-26SEP14FOOBAR'],related_event_tickers:['KXTENNISWIN-26SEP14FOOBAR']}],'KXTENNISWIN-26SEP14FOOBAR').milestone,null);
});

test('TECH1 tennis provider alias reaches existing live authority but not conflicting type evidence',async()=>{
  const event='KXATPMATCH-26SEP14FOOBAR',row={id:'M',category:'Sports',type:'tennis_tournament_singles',primary_event_tickers:[event],related_event_tickers:[event]};
  let type='tennis_tournament_singles';const now=Date.now();
  const clock=new GameClockAuthority({kalshi:{getMilestonesForEvent:async()=>[row],getLiveData:async()=>({milestone_id:'M',type,details:{status:'in_progress'}})}});
  let state=await clock.resolveEvent({eventTicker:event,quotes:[{ticker:event+'-A',eventTicker:event,status:'active'}],now,forceFresh:true});
  assert.equal(state.confirmed,true);assert.equal(state.entryAuthorized,true);
  type='soccer_match';
  state=await clock.resolveEvent({eventTicker:event,quotes:[{ticker:event+'-A',eventTicker:event,status:'active'}],now,forceFresh:true});
  assert.equal(state.entryAuthorized,false);assert.equal(state.phase,'CONFLICT');
});

test('TECH1 historical factory card, release and fail-closed boot authority are intact',()=>{
  const s=freshInstallSettings();
  assert.equal(s.mode,'SIMULATION');assert.equal(s.liveArmed,false);
  assert.equal(s.athenaExclamationStakeCents,40000);assert.equal(s.infinityBreakMinNetPerOriginalContractCents,5);
  assert.equal(s.auroraDamageControlPercent,75);assert.equal(s.minGameMinutes,30);assert.equal(s.maxGameMinutes,55);
  assert.equal(s.momentumStakeCents,20000);
  assert.equal(RELEASE,'SAGITTARIUS-R63-GEMINI-ANOTHER-DIMENSION-LIVE-PARITY-2026-08-31');
  assert.equal(TECHNICAL_RELEASE,'R63-TECHNICAL-MODERNIZATION-20261228-R2');
  assert.equal(normalizeStartupExecutionMode({...originalSettings(),mode:'LIVE',liveArmed:true},true).settings.liveArmed,false);
});

test('TECH1 native Postgres pools retain max 8+2 and handle idle errors without changing logical settings',async()=>{
  for(const [url,ssl] of [['postgresql://u:p@127.0.0.1:5432/db',false],['postgresql://u:p@localhost:5432/db',false],['postgresql://u:p@postgres.railway.internal:5432/db',{rejectUnauthorized:false}]]){
    const db=new Database(url);
    try{
      assert.deepEqual(db.pool.options.ssl,ssl);assert.equal(db.pool.options.max,8);assert.equal(db.lockPool.options.max,2);
      assert.ok(db.pool.listenerCount('error')>0&&db.lockPool.listenerCount('error')>0);
    }finally{await db.close();}
  }
});

// TECH2: test the actual browser JS against the actual settings HTTP handler.
// DOM/stream fixtures intentionally model focus loss and queued snapshots.
const infinityKey='infinityBreakMinNetPerOriginalContractCents';
async function settingsDashboardFixture(){
  const {readFile}=await import('node:fs/promises');
  const vm=await import('node:vm');
  const {SagittariusEngine}=await import('../src/engine.mjs');
  const {sanitizeRuntimeSettings}=await import('../src/config.mjs');
  const {startServer}=await import('../src/server.mjs');
  const engine=Object.create(SagittariusEngine.prototype);
  let persisted=freshInstallSettings(), fail=false;
  engine.settings=structuredClone(persisted);engine.settingsPersistence={lastVerifiedAtMs:0};
  engine.db={async saveSettings(s){if(fail)throw new Error('test persistence failed');persisted=sanitizeRuntimeSettings(structuredClone(s));},async loadSettings(){return structuredClone(persisted);},async audit(){}};
  engine.invalidateStateSnapshot=()=>{};
  const server=startServer({engine},0,new URL('..',import.meta.url).pathname);
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const nodes=new Map();let focused=null;
  const node=id=>{if(!nodes.has(id))nodes.set(id,{id,value:'',className:'',textContent:'',disabled:false,dataset:{},classList:{toggle(){}},addEventListener(){},matches(sel){return sel===':focus'&&focused===id;},checkValidity(){return id!=='infinityMinNet'||Number(this.value)>=.01;}});return nodes.get(id);};
  const requests=[];
  const context=vm.createContext({document:{getElementById:node,querySelectorAll:()=>[]},window:{requestAnimationFrame:()=>1},EventSource:class{},console,setTimeout:()=>0,setInterval:()=>0,fetch:async(url,options)=>{
    if(url==='/api/state')return new Promise(()=>{});
    requests.push(JSON.parse(options.body));return fetch(base+url,options);
  }});
  vm.runInContext(await readFile(new URL('../public/app.js',import.meta.url),'utf8'),context);
  // Only non-settings telemetry renderers are stubbed; renderInfinity,
  // render, the PATCH verifier, draft handling and save button remain original.
  vm.runInContext('renderSystem=renderBolt=renderAthena=renderAurora=renderTrades=renderSettings=renderAttacks=renderCosmos=renderGalactic=()=>{};',context);
  const snapshot=(overrides={},rev=engine.settingsPersistence.lastVerifiedAtMs)=>({settings:{...engine.settings,...overrides},health:{startedAtMs:1},riskControls:{settingsPersistence:{lastVerifiedAtMs:rev}},infinityBreak:{positionsObserved:2},performance:{realizedCents:123}});
  const render=s=>{context.nextSnapshot=s;vm.runInContext('render(nextSnapshot)',context);};
  const enter=(id,value)=>{focused=id;const el=node(id);el.value=String(value);el.oninput({target:el});focused=null;};
  return {engine,node,render,snapshot,enter,requests,readback:()=>engine.db.loadSettings(),fail:v=>{fail=v;},save:()=>node('infinitySave').onclick(),state:()=>vm.runInContext('STATE',context),close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
test('TECH2 Infinity Break 36c survives blur, an old stream snapshot, exact raw API response and newer state',async()=>{
  const f=await settingsDashboardFixture();
  try{
    const old=f.snapshot();f.render(old);assert.equal(Number(f.node('infinityMinNet').value),5);
    f.enter('infinityMinNet',36);f.render(old);assert.equal(Number(f.node('infinityMinNet').value),36);
    await f.save();
    assert.deepEqual(f.requests,[{[infinityKey]:36}]);
    assert.equal(f.engine.settings[infinityKey],36);assert.equal((await f.readback())[infinityKey],36);
    assert.match(f.node('actionMessage').textContent,/saved and verified/);
    assert.equal(f.state().performance.realizedCents,123);
    f.render(old);assert.equal(Number(f.node('infinityMinNet').value),36);
    f.render(f.snapshot());assert.equal(Number(f.node('infinityMinNet').value),36);
    f.render(old);assert.equal(Number(f.node('infinityMinNet').value),36);
    await f.engine.patchSettings({[infinityKey]:12.5});f.render(f.snapshot());
    assert.equal(Number(f.node('infinityMinNet').value),12.5);
    f.render(old);assert.equal(Number(f.node('infinityMinNet').value),12.5);
    assert.equal(freshInstallSettings()[infinityKey],5);
  }finally{await f.close();}
});
test('TECH2 edits survive a failed save, retry and decimal value; unrelated settings are not resent',async()=>{
  const f=await settingsDashboardFixture();
  try{
    f.render(f.snapshot());f.enter('infinityMinNet',36.25);f.fail(true);await f.save();
    assert.match(f.node('actionMessage').textContent,/test persistence failed/);
    assert.equal(f.engine.settings[infinityKey],5);
    f.render(f.snapshot());assert.equal(Number(f.node('infinityMinNet').value),36.25);
    f.fail(false);await f.engine.patchSettings({infinityBreakMaximumBookAgeMs:1500});
    f.render(f.snapshot());await f.save();
    assert.deepEqual(f.requests,[{[infinityKey]:36.25},{[infinityKey]:36.25}]);
    assert.equal((await f.readback())[infinityKey],36.25);
    assert.equal((await f.readback()).infinityBreakMaximumBookAgeMs,1500);
    f.enter('infinityMinNet','');await f.save();assert.equal(f.requests.length,2);
    f.enter('infinityMinNet',0);await f.save();assert.equal(f.requests.length,2);
    f.enter('infinityMinNet',99);await f.save();assert.equal((await f.readback())[infinityKey],99);
  }finally{await f.close();}
});
