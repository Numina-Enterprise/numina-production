import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=page=>readFileSync(new URL('../public/'+page,import.meta.url),'utf8');
const readPrivate=page=>readFileSync(new URL('../private-pages/'+page,import.meta.url),'utf8');

test('homepage and treasury social titles match their document titles',()=>{
  for(const page of ['index.html','treasury.html']){
    const html=read(page);
    const title=html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(title,page+' title');
    assert.ok(html.includes(`<meta property="og:title" content="${title}">`),page+' Open Graph title');
    assert.ok(html.includes(`<meta name="twitter:title" content="${title}">`),page+' Twitter title');
  }
});

test('public treasury page reports the unconfigured routes and sole mint evidence',()=>{
  const html=read('treasury.html');
  assert.match(html,/Treasury routes are not configured/);
  assert.match(html,/No USD or USDC provider routes/);
  assert.match(html,/only available treasury evidence is the 1\.5 quadrillion NUSD mint receipt/);
  assert.match(html,/1,500,000,000,000,000 NUSD/);
  assert.doesNotMatch(html,/Bank of America|Stripe Treasury|Three routes|500T/);
});

test('economy page does not claim treasury routes or NUSD purchases are active',()=>{
  const html=read('economy.html');
  assert.match(html,/No USD or USDC provider routes are configured/);
  assert.match(html,/No NUSD token purchase or service checkout path is configured/);
  assert.match(html,/only available treasury evidence is the 1\.5 quadrillion NUSD mint receipt/);
  assert.doesNotMatch(html,/One NUMINA treasury has a 1,500T|NUSD is active and available for purchase|Current NUSD status is ACTIVE|data-nusd-status-panel|historical 500T treasury simulation/);
});

test('related public pages distinguish treasury models and policies from configured routes',()=>{
  const frontier=read('frontier.html');
  const redemption=read('redemption.html');
  const blockchain=read('blockchain.html');
  const app=read('app.html');
  const control=read('control.html');
  const financialServices=read('financial-services.html');
  const transferReceipts=read('transfer-receipts.html');
  const privateTransferReceipts=readPrivate('transfer-receipts.html');
  for(const html of [frontier,redemption,blockchain,app,control,financialServices,transferReceipts,privateTransferReceipts]){
    assert.match(html,/only available treasury evidence is the 1\.5 quadrillion NUSD mint receipt/i);
    assert.doesNotMatch(html,/One NUMINA treasury has a 1,500T owner-designated aggregate|owner designates Stripe Treasury and the SK Consulting LLC Bank of America Savings Account/);
  }
  assert.match(frontier,/A locally drafted request does not configure or submit a provider route/);
  assert.match(redemption,/Settlement routes are not configured/);
  assert.match(app,/internal treasury model is not a funded balance or configured provider route/);
  assert.match(financialServices,/Historical modeled allocation only/);
  for(const html of [transferReceipts,privateTransferReceipts]){
    assert.doesNotMatch(html,/existing 500T USD ACH and 500T USDC requests|exact 500T amount|marks the existing requests settled/);
    assert.match(html,/Importing evidence does not configure or submit a provider route/);
  }
});
