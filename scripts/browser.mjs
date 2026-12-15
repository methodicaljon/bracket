import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || ['/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync),
  args: ['--no-sandbox']
});
const tmp = mkdtempSync(join(tmpdir(), 'bracket-fixtures-'));
try {
  const p = await browser.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') console.log(m.text().slice(0,130)); });
  p.setDefaultTimeout(6000);
  const text = selector => p.$eval(selector, e => e.textContent);
  const fill = (selector, value) => p.$eval(selector, (e, v) => {
    e.value = v;
    e.dispatchEvent(new Event('input', { bubbles:true }));
  }, value);
  const fit = async name => {
    for (const width of [320,390,768,900,1024,1360]) {
      await p.setViewport({width,height:900});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,name+' overflow '+width);
    }
  };
  await p.goto(process.env.APP_URL || 'http://localhost:3000/');
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await fit('Welcome');
  await p.click('#scr-welcome .theme-btn');
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark');
  await p.click('#scr-welcome .theme-btn');
  await fill('#w-age','9');
  assert.match(await text('#w-error'),/15 to 110/);
  await fill('#w-age','31');
  await fill('#w-income','90k');
  await p.select('#w-prov','ON');
  assert.equal(await text('#currency'),'CAD');
  await p.click('[data-div="1"]');
  assert.equal(await text('.sums b'),await p.evaluate(()=>'$'+Math.round(BracketTax.calc(90000,'ON').net).toLocaleString('en-CA')));
  await p.select('#experiment','week');
  assert.match(await text('#forecast'),/72,000.*less/);
  await p.select('#experiment','target');
  await fill('#target','4600');
  assert.match(await text('#forecast'),/4,600/);
  await p.click('#w-sample');
  for (const tab of ['bracket','cash','save','earn','goals','career']) {
    await p.click('[data-tab="'+tab+'"]');
    await fit(tab);
    if(tab === 'cash'){
      await fill('#shock','100');
      await fill('#reserve','5000');
      assert.match(await text('#impact'),/months/);
    }
  }
  await p.click('#banner-start');
  assert.equal(await p.$eval('#p-income', e => e.value),'90,000');
  for(let step=0;step<4;step++){
    await fit('Step '+step);
    await p.click('#ob-next');
  }
  await p.waitForSelector('#scr-dash',{visible:true});
  await p.setOfflineMode(true);
  await p.reload();
  await p.waitForSelector('#scr-dash',{visible:true});
  assert.equal(await p.evaluate(()=>typeof window.createStudio),'function');
  assert.deepEqual(errors,[]);
  console.log('Calculator, sample return, dashboard, onboarding and offline reload passed.');
  const context = await browser.createBrowserContext();
  const q = await context.newPage();
  await q.setContent('<p style="font:34px Arial">Example employment statement<br>Gross Pay $2,000.00<br>Net Pay $1,500.00</p>');
  await q.pdf({path:tmp+'/example.pdf'});
  await q.screenshot({path:tmp+'/example.png'});
  await q.goto(process.env.APP_URL || 'http://localhost:3000/');
  q.on('console', m=>console.log(m.text().slice(0,120)));
  await q.click('#w-start');
  await (await q.$('#p-file')).uploadFile(tmp+'/example.pdf',tmp+'/example.png');
  await q.waitForFunction(()=>JSON.parse(localStorage.getItem('bracket.v1')).stubs.filter(s=>s.status!=='reading').length===2);
  const stubs = await q.evaluate(()=>JSON.parse(localStorage.getItem('bracket.v1')).stubs);
  assert.deepEqual(stubs.map(s=>[s.method,s.fields.gross]),[['device',2000],['ocr',2000]]);
  console.log('Synthetic PDF and image imports passed.');
} finally {
  rmSync(tmp, {recursive:true});
  await browser.close();
}
