import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import worker from '../src/worker.js';
const read=path=>readFileSync(new URL('../public/'+path,import.meta.url),'utf8');
const routes=['/app','/frontier','/nn-llm','/master-spec','/economy','/services','/integrations','/build','/control','/labs'];
const minimalRoutes=['/services','/labs'];
const minimalNavPages=new Set(['checkout-cancel.html','checkout-success.html']);
const headerlessPages=new Set(['checkout.html']);
const institutionalPages=new Set(['government.html','financial-institutions.html','partners.html','developers.html','trust.html','uk-eu.html','mena.html','apac.html','contact.html']);
const institutionalRoutes=['/government','/financial-institutions','/partners','/developers','/trust','/nn-llm','/master-spec','/contact'];

test('every website page shares the Numina design and complete primary navigation',()=>{
  for(const file of readdirSync(new URL('../public/',import.meta.url)).filter(name=>name.endsWith('.html'))){
    if(headerlessPages.has(file)) continue;
    const html=read(file),header=html.match(/<header\b[^>]*>(.*?)<\/header>/s)?.[1];
    assert.ok(header,file);assert.match(header,/Intelligence in Motion/,file);
    if(institutionalPages.has(file)){
      assert.match(html,/href="\/enterprise.css"/,file);
      const nav=header.match(/<nav[^>]*aria-label="Main navigation"[^>]*>(.*?)<\/nav>/s)?.[1];
      assert.ok(nav,file+' Main navigation');
      assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),institutionalRoutes,file);
      assert.ok([...nav.matchAll(/aria-current="page"/g)].length<=1,file);
      assert.doesNotMatch(html,/<nav[^>]*aria-label="Mobile navigation"/,file);
      assert.doesNotMatch(html,/<a[^>]*href="(?:https:\/\/(?:www\.)?numinalabs.xyz)?\/pricing(?:["#?])/);
      continue;
    }
    if(!/href="\/motion.css"/.test(html)){
      assert.match(header,/<nav[^>]*aria-label="Main navigation"/,file);
      assert.doesNotMatch(html,/<a[^>]*href="(?:https:\/\/(?:www\.)?numinalabs.xyz)?\/pricing(?:["#?])/);
      continue;
    }
    for(const label of ['Main navigation','Mobile navigation']){
      const nav=header.match(new RegExp('<nav[^>]*aria-label="'+label+'"[^>]*>(.*?)</nav>','s'))?.[1];
      assert.ok(nav,file+' '+label);assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),minimalNavPages.has(file)?minimalRoutes:routes,file);
      assert.ok([...nav.matchAll(/aria-current="page"/g)].length<=1,file);
    }
    assert.doesNotMatch(html,/<a[^>]*href="(?:https:\/\/(?:www\.)?numinalabs.xyz)?\/pricing(?:["#?])/);
  }
  const home=read('index.html');
  assert.notEqual(home,read('frontier.html'));
  assert.match(home,/href="\/theme\.css"/);
  assert.match(home,/href="\/services#pricing"/);
  assert.doesNotMatch(home,/href="\/enterprise\.css"/);
  for(const heading of ['The neural-network research program.','An independent language-intelligence platform.','Cryptographically governed intelligence.','Verifiable economic infrastructure.','Five phases, one direction.'])assert.ok(home.includes(heading),heading);
  for(const name of readdirSync(new URL('../public/',import.meta.url)).filter(n=>n.endsWith('.html'))){
    const html=read(name);
    // NUSD/treasury content and links to /economy, /blockchain, /app and /control are
    // published on the public site by design (primary nav links NUSD, and the
    // republished /economy and /blockchain pages carry the treasury record), so
    // there is no blanket treasury-terms or private-route link ban on public pages.
    // KYC/AML gate: no KYC, custody, deposit, yield or investment offers on public pages.
    assert.doesNotMatch(html,/\bKYC\b|\b(?:we|numina(?: labs)?)\s+(?:offer|offers|provide|provides)\s+[^.<]{0,40}\b(?:custody|custodial|deposits?|yields?|investments?)\b|\b(?:earn|guaranteed)\s+[^.<]{0,30}\b(?:yield|returns?|interest)\b|\d+(?:\.\d+)?\s?%\s?(?:APY|APR|yield|returns?)\b|\b(?:deposit|send|transfer)\s+(?:your\s+)?(?:funds|money|crypto|USD|USDC)\s+(?:to|with)\s+(?:us|numina)\b|\binvest\s+(?:with|in)\s+(?:us|numina)\b|\btoken\s+(?:sale|offering|presale)\b/i,name);
  }
});

test('services and pricing combine scope, terms and same-origin checkout routes once',()=>{
  const html=read('services.html');
  for(const id of ['pricing','book','implementation','delivery'])assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1,id);
  assert.ok(html.includes('href="/checkout?offering=diagnostic"')&&html.includes('href="/checkout?offering=audit"'));
  assert.ok(html.includes('href="/app?service=diagnostic_enterprise#request-form"')&&html.includes('href="/app?service=audit_enterprise#request-form"'));
  for(const text of ['$10,000','$25,000','International requests are reviewed before checkout','customer acceptance','Enterprise Integration','Frontier Program'])assert.ok(html.includes(text),text);
  assert.doesNotMatch(read('sitemap.xml'),/numinalabs.xyz\/pricing/);
});

test('old pricing addresses preserve query parameters and direct readers to the combined page',async()=>{
  for(const path of ['/pricing','/pricing/','/pricing.html'])for(const method of ['GET','HEAD']){
    const response=await worker.fetch(new Request('https://numina.test'+path+'?ref=existing-link',{method}),{});
    assert.equal(response.status,308);assert.equal(response.headers.get('Location'),'/services?ref=existing-link#pricing');
  }
  const write=await worker.fetch(new Request('https://numina.test/pricing',{method:'POST',body:'unrelated data'}),{});
  assert.equal(write.status,405);assert.equal(write.headers.get('Location'),null);
});

test('the public build includes the app manifest and its referenced icons',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../dist/client/app.webmanifest',import.meta.url),'utf8'));
  assert.equal(manifest.start_url,'/app');
  for(const icon of manifest.icons){
    assert.ok(icon.src.startsWith('/'),icon.src);
    assert.ok(readFileSync(new URL('../dist/client'+icon.src,import.meta.url)).length>0,icon.src);
  }
});

test('current Numina OS pages identify version 5 and mark older packages as archived',()=>{
  const app=readFileSync(new URL('../dist/client/app.html',import.meta.url),'utf8');
  const frontier=readFileSync(new URL('../dist/client/frontier.html',import.meta.url),'utf8');
  const integrations=readFileSync(new URL('../dist/client/integrations.html',import.meta.url),'utf8');
  const manifest=JSON.parse(readFileSync(new URL('../dist/client/app.webmanifest',import.meta.url),'utf8'));
  assert.match(app,/<title>Numina OS 5/);
  assert.match(app,/NUMINA OS 5\.0/);
  assert.doesNotMatch(app,/Numina OS 4(?:\.0)?/);
  assert.equal(manifest.name,'Numina OS 5 — One connected operating system');
  assert.match(frontier,/NUMINA OS \/ 5\.0/);
  assert.match(frontier,/archived Android 4\.0\.0 package/);
  assert.match(integrations,/current Numina OS 5 web app/);
  assert.match(integrations,/Archived integration kit 4\.0\.0/);
  assert.match(integrations,/legacy native clients, not the current Numina OS 5 web app/);
});

test('Kotts Law is not included in public pages, redirects, or the sitemap',()=>{
  assert.equal(existsSync(new URL('../dist/client/kotts-law.html',import.meta.url)),false);
  assert.equal(existsSync(new URL('../dist/client/draft-kott-numina-pair-binding-03.txt',import.meta.url)),false);
  assert.equal(existsSync(new URL('../dist/client/downloads/numina-kotts-law.md',import.meta.url)),false);
  assert.doesNotMatch(read('sitemap.xml'),/kotts-law/i);
  assert.doesNotMatch(read('_redirects'),/kotts-law/i);
});
