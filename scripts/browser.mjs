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
  p.setDefaultTimeout(9000);
  await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  const text = selector => p.$eval(selector, e => e.textContent);
  const fill = (selector, value) => p.$eval(selector, (e, v) => {
    e.value = v;
    e.dispatchEvent(new Event('input', { bubbles:true }));
  }, value);
  const fit = async name => {
    for (const width of [320,390,768,900,1024,1360]) {
      await p.setViewport({width,height:900});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,name+' overflow '+width);
      const headerFits = await p.evaluate(() => {
        const group = document.querySelector('.screen:not([hidden]) .theme-switch');
        if (!group) return true;
        const header = group.closest('header').getBoundingClientRect();
        return group.parentElement.getBoundingClientRect().right <= header.right + 1;
      });
      assert.ok(headerFits, name + ' header overflow ' + width);
    }
  };
  await p.goto(process.env.APP_URL || 'http://localhost:3000/');
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await fit('Welcome');
  const expected = (gross,region,period) => p.evaluate((gross,region,period)=>
    '$'+(BracketTax.calc(gross,region).net/period).toLocaleString('en-CA',{minimumFractionDigits:2,maximumFractionDigits:2}), gross,region,period);
  assert.equal(await text('#net'),await expected(65000,'NY',12));
  const checkTheme = async theme => {
    const state = await p.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      selected: Array.from(document.querySelectorAll('.theme-switch input:checked'), el => el.value),
      bar: document.querySelector('meta[name="theme-color"]').content,
      paper: getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()
    }));
    assert.equal(state.theme, theme);
    assert.deepEqual(state.selected, [theme,theme,theme]);
    assert.equal(state.bar, state.paper);
  };
  await checkTheme('dark');
  await p.setViewport({width:320,height:720,hasTouch:true});
  await p.tap('#scr-welcome .theme-switch [value="light"]');
  await checkTheme('light');
  await p.reload();
  await checkTheme('light');
  await fit('Light overview');
  await p.focus('#scr-welcome .theme-switch [value="light"]');
  await p.keyboard.press('ArrowRight');
  await checkTheme('dark');
  await p.click('#privacy');
  assert.doesNotMatch(await text('#split'),/\$/);
  await p.click('#privacy');
  await p.click('.edit-pill');
  await fit('Pay sheet');
  await fill('#w-age','9');
  assert.match(await text('#w-error'),/15 to 110/);
  await fill('#w-age','31');
  await fill('#w-income','90k');
  await p.select('#w-nation','CA');
  await p.select('#w-prov','ON');
  await p.keyboard.press('Escape');
  assert.equal(await text('#currency'),'USD');
  assert.equal(await text('#net'),await expected(65000,'NY',12));
  await p.click('.edit-pill');
  await fill('#w-age','31');
  await fill('#w-income','90k');
  await p.select('#w-nation','CA');
  await p.select('#w-prov','ON');
  await p.click('.dialog-actions button');
  assert.equal(await text('#currency'),'CAD');
  for(const period of [1,26,12]){
    await p.click('[data-div="'+period+'"]');
    assert.equal(await text('.sums b'),await expected(90000,'ON',period));
    assert.equal(await text('#net'),await text('.sums b'));
  }
  for(const mode of ['week','raise','offer','target']){
    await p.click('[data-mode="'+mode+'"]');
    await fit(mode);
    if(mode==='week') assert.match(await text('#forecast'),/72,000/);
    if(mode==='raise') {
      await fill('#shift','20');
      assert.match(await text('#forecast'),/108,000/);
    }
    if(mode==='offer') {
      await fill('#change-0','90000');
      await fill('#change-1','150');
      await fill('#change-2','50');
      assert.match(await text('#gain'),/200.00/);
      assert.equal(await p.$eval('#gain',el=>el.className),'neg');
    }
    if(mode==='target') {
      await fill('#change-0','4600');
      assert.match(await text('#forecast'),/4,600/);
    }
    await p.click('#pin');
  }
  await fit('Pins');
  assert.equal(await p.$$eval('[data-reopen]',els=>els.length),4);
  await p.click('[data-remove="1"]');
  assert.equal(await p.$$eval('[data-reopen]',els=>els.length),3);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage['bracket.v1']).gross),90000);
  await p.click('#compare-page');
  for (const tab of ['tax','col','rank']) {
    await p.click('#w-view [data-view="'+tab+'"]');
    await fit('Compare '+tab);
  }
  await p.click('#home-page');
  await p.setViewport({width:390,height:844});
  await p.click('#mobile-plan');
  await p.waitForSelector('#step-spend',{visible:true});
  await p.click('#ob-back');
  await p.click('#ob-back');
  await p.click('#w-sample');
  await p.click('#dash-home');
  assert.equal(await text('#net'),await expected(90000,'ON',12));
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
  await p.click('#scr-dash .theme-switch [value="light"]');
  await checkTheme('light');
  await p.click('#open-settings');
  await fit('Settings');
  await p.click('#scr-settings .theme-switch [value="dark"]');
  await checkTheme('dark');
  await p.click('#close-settings');
  await p.click('#scr-dash .theme-switch [value="light"]');
  await p.click('#lock-btn');
  await fit('Focus');
  await p.click('#lock-btn');
  await p.setOfflineMode(true);
  await p.reload();
  await p.waitForSelector('#scr-dash',{visible:true});
  await checkTheme('light');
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
  await q.click('#mobile-plan');
  await (await q.$('#p-file')).uploadFile(tmp+'/example.pdf',tmp+'/example.png');
  await q.waitForFunction(()=>JSON.parse(localStorage.getItem('bracket.v1')).stubs.filter(s=>s.status!=='reading').length===2);
  const stubs = await q.evaluate(()=>JSON.parse(localStorage.getItem('bracket.v1')).stubs);
  assert.deepEqual(stubs.map(s=>[s.method,s.fields.gross]),[['device',2000],['ocr',2000]]);
  console.log('Synthetic PDF and image imports passed.');
} finally {
  rmSync(tmp, {recursive:true});
  await browser.close();
}
