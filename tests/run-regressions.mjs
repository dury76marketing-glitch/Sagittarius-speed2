// Build/test subprocesses use an isolated configuration. In Railway, production
// environment variables may already exist during a build: never let regression
// fixtures inherit live broker credentials, account identity or the database URL.
// Retain mode/ALLOW_LIVE_TRADING so both supported deployment profiles can be tested.
import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const env={...process.env};
for(const name of Object.keys(env)){
  if(name.startsWith('KALSHI_')||name.startsWith('PG')||['DATABASE_URL','SYSTEM_NAME','SYSTEM_OWNER_ID','PORT'].includes(name))delete env[name];
}
const files=readdirSync(new URL('.',import.meta.url)).filter(name=>name.endsWith('.test.mjs')).sort().map(name=>'tests/'+name);
if(!files.length)throw new Error('No regression tests found');
const result=spawnSync(process.execPath,['--test',...files],{env,stdio:'inherit'});
if(result.error)throw result.error;
process.exitCode=result.status??1;
