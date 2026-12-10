import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { createContext, runInContext } from 'node:vm';
import { createPreviewServer, previewClient } from './preview-server.mjs';

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'rentulo-preview-'));
  t.after(() => rm(directory, {recursive:true, force:true}));
  const root = join(directory, 'www');
  await mkdir(join(root, 'js'), {recursive:true});
  await mkdir(join(root, 'css'));
  await writeFile(join(root, 'index.html'), '<html data-rentulo-mobile-page="index.html"><body>Home</body></html>');
  await writeFile(join(root, 'nabidnout.html'), '<html><body>Form</body></html>');
  await writeFile(join(root, 'css', 'mobile.css'), 'body { color: green; }');
  await writeFile(join(root, 'js', 'supabase-config.js'), 'const RENTULO_DEPLOY_TARGET = "test";\nconst SUPABASE_URL = "https://vspposovhdgvbeukoivh.supabase.co/";');
  await writeFile(join(directory, 'private.txt'), 'private');
  return {root, directory};
}
async function start(t, root, revision) {
  const server = await createPreviewServer({directory:root, revision});
  await new Promise((ok, fail) => {server.once('error', fail); server.listen(0, '127.0.0.1', ok);});
  t.after(() => new Promise(ok => {server.closeAllConnections();server.close(ok);}));
  return server.address().port;
}
function get(port, path, method = 'GET', headers = {}) {
  return new Promise((ok, fail) => {
    const req = request({hostname:'127.0.0.1', port, path, method, headers}, res => {
      const chunks=[]; res.on('data', chunk=>chunks.push(chunk)); res.on('end',()=>ok({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}));
    }); req.on('error',fail); req.end();
  });
}

test('stable home URL, preview-only client, correct MIME and no cache/304', async t => {
  const {root}=await fixture(t); const port=await start(t,root,'one');
  const home=await get(port,'/');
  assert.equal(home.status,200); assert.match(home.body,/__rentulo_preview_client\.js\?revision=one/);
  assert.equal((await get(port,'/index.html')).body,home.body);
  const form=await get(port,'/nabidnout.html'); assert.equal(form.body,'<html><body>Form</body></html>');
  for(const path of ['/','/css/mobile.css','/js/supabase-config.js','/__rentulo_preview_version','/__rentulo_preview_client.js']) {
    const res=await get(port,path,'GET',{'If-None-Match':'*','If-Modified-Since':'Thu, 31 Dec 2099 00:00:00 GMT'});
    assert.equal(res.status,200); assert.match(res.headers['cache-control'],/no-store/); assert.equal(res.headers.etag,undefined);
  }
  assert.match((await get(port,'/css/mobile.css')).headers['content-type'],/text\/css/);
  assert.equal((await get(port,'/','HEAD')).body,'');
  assert.equal((await get(port,'/__rentulo_preview_version')).body,'one');
  assert.equal((await get(port,'/__rentulo_preview_client.js')).body,previewClient('one'));
  assert.equal((await get(port,'/index.html?view=search')).status,200);
  assert.equal((await get(port,'/','POST')).status,405);
});

test('updated build and server revision at unchanged URL', async t => {
  const {root}=await fixture(t); const a=await start(t,root,'old');
  await writeFile(join(root,'index.html'),'<html data-rentulo-mobile-page="index.html"><body>Updated home</body></html>');
  const b=await start(t,root,'new');
  assert.equal((await get(a,'/__rentulo_preview_version')).body,'old');
  assert.equal((await get(b,'/__rentulo_preview_version')).body,'new');
  assert.match((await get(b,'/')).body,/Updated home.*__rentulo_preview_client\.js\?revision=new/s);
});

test('restrict serving to build directory, block traversal and directory listings', async t => {
  const {root,directory}=await fixture(t); const port=await start(t,root,'one');
  for(const path of ['/../private.txt','/%2e%2e/private.txt','/..%5cprivate.txt','/.git','/js/','/missing','/%00','//private.txt']) {
    assert.ok([400,404].includes((await get(port,path)).status),path);
  }
  try { await symlink(join(directory,'private.txt'),join(root,'outside.txt')); assert.equal((await get(port,'/outside.txt')).status,404); }
  catch(e) { if (!['EPERM','EACCES','ENOSYS'].includes(e.code)) throw e; }
});

test('reject non-TEST or missing build', async t => {
  const {root}=await fixture(t);
  await writeFile(join(root,'js','supabase-config.js'),'const RENTULO_DEPLOY_TARGET = "prod";');
  await assert.rejects(createPreviewServer({directory:root}),/not Rentulo TEST/);
});

function clientScenario({search='',hash='',pathname='/',visibility='visible',next='one',fail=false}={}) {
  let reloads=0,calls=0; const events={};
  const document={visibilityState:visibility,addEventListener:(name,fn)=>events[name]=fn};
  const location={pathname,search,hash,reload:()=>reloads++};
  const window={addEventListener:(name,fn)=>events[name]=fn};
  runInContext(previewClient('one'),createContext({document,location,window,fetch:async()=>{
    calls++; if(fail) throw Error('offline');return {ok:true,text:async()=>next};
  },setInterval:fn=>{events.poll=fn;}}));
  return {document,location,events,reloads:()=>reloads,calls:()=>calls};
}

test('automatic reload on changed revision, never repeatedly or on hidden page', async()=>{
  const c=clientScenario({next:'two'}); await c.events.pageshow(); await c.events.poll(); assert.equal(c.reloads(),1); assert.equal(c.calls(),1);
  const hidden=clientScenario({next:'two',visibility:'hidden'}); await hidden.events.poll(); assert.equal(hidden.calls(),0);
  hidden.document.visibilityState='visible'; await hidden.events.visibilitychange(); assert.equal(hidden.reloads(),1);
  const same=clientScenario(); await same.events.focus(); assert.equal(same.reloads(),0);
  const offline=clientScenario({fail:true}); await offline.events.poll(); assert.equal(offline.reloads(),0);
});

test('do not refresh search, hash target or any other screen', async()=>{
  for(const options of [{search:'?view=search'},{hash:'#target'},{pathname:'/nabidnout.html'}]) {
    const c=clientScenario({...options,next:'two'}); await c.events.poll?.(); assert.equal(c.calls(),0); assert.equal(c.reloads(),0);
  }
});
