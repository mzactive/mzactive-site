import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { productionGate } from './scripts/cloudflare-preflight.mjs';

const trackedConfig=readFileSync(new URL('./wrangler.production.toml',import.meta.url),'utf8');
const sha='a'.repeat(40);
const approved={MZACTIVE_PRODUCTION_RELEASE:'approved',MZACTIVE_PRODUCTION_COMMIT:sha};
const mockGit=(head=sha,status='')=>args=>{
  if(args[0]==='rev-parse'){assert.deepEqual(args,['rev-parse','--verify','HEAD^{commit}']);return head+'\n';}
  assert.deepEqual(args,['status','--porcelain=v1','--untracked-files=all','--ignore-submodules=none']);return status;
};

test('production stays blocked without explicit opt-in and full approved SHA',()=>{
  const git=()=>assert.fail('missing approval must not run Git');
  for(const env of [{},{MZACTIVE_PRODUCTION_COMMIT:sha},{...approved,MZACTIVE_PRODUCTION_COMMIT:'a'.repeat(7)}]){
    assert.match(productionGate(trackedConfig,env,git),/Explicit release approval/);
  }
});

test('production expects the exact reviewed Cloudflare config and checkout',()=>{
  assert.equal(productionGate(trackedConfig,approved,mockGit()),null);
  assert.match(productionGate(trackedConfig.replace('mzactive-marketplace-api','other'),approved,mockGit()),/configuration differs/);
  assert.match(productionGate(trackedConfig.replace('0820b884','ffffffff'),approved,mockGit()),/configuration differs/);
  assert.match(productionGate(trackedConfig,approved,mockGit('b'.repeat(40))),/does not match/);
  assert.match(productionGate(trackedConfig,approved,mockGit(sha,' M ../CNAME\n')),/not clean/);
  assert.match(productionGate(trackedConfig,approved,mockGit(sha,'?? untracked.txt\n')),/not clean/);
  assert.match(productionGate(trackedConfig,approved,()=>{throw Error('mock Git failure')}),/could not be verified/);
});
