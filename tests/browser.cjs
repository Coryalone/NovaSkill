'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
(async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    // Exercise system fallbacks even on machines that have access to Google Fonts.
    await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
    const text = s=>page.locator(s).innerText();
    const press = (s,key)=>page.locator(s).press(key);
    for(const width of [1440,1024,768,360,320]){
      await page.setViewportSize({width,height:800});
      await page.goto(process.argv[2] || pathToFileURL(path.resolve(__dirname,'../index.html')).href);
      assert.equal(await page.locator('main section').count(),6);
      await press('.cta','Enter');
      await page.waitForURL(/#decision$/);
      assert.equal(await page.evaluate(()=>document.activeElement.id),'decision');
      for(const [i,expected] of [[0,'92'],[1,'38,0%'],[2,'28,6%']]) {
        await press('#period [value="'+i+'"]','Space');
        assert.ok((await text('#monthDetails')).includes(expected));
        if(!i) assert.equal(await page.locator('#monthDetails small').count(),0);
        assert.equal(await text('.pair.active>span'),['Июнь','Июль','Август'][i]);
      }
      for(const key of ['hot','warm']) {
        await press('#cohort [value="'+key+'"]','Enter');
        assert.deepEqual(await page.locator('.stage b').allTextContents(),key==='hot'?['100%','82%','61%','43%']:['100%','64%','18%','7%']);
      }
      assert.equal(await text('#percent'),'102,1%');
      for(const [key,expected] of [['ArrowLeft','87,5%'],['ArrowLeft','72,9%'],['ArrowRight','87,5%'],['ArrowRight','102,1%'],['ArrowRight','116,7%'],['End','510,4%'],['Home','14,6%']]) {
        await press('#managers',key);
        assert.equal(await text('#percent'),expected);
      }
      await press('input[name=schedule]:checked','ArrowRight');
      assert.deepEqual(await page.locator('#headcount dd').allTextContents(),['9','10']);
      for(const [scenario,count] of [['peak','27'],['live','17'],['usual','7']]){
        await page.selectOption('#scenario',scenario);
        assert.equal(await text('#hoursSummary div:last-child dd'),count);
      }
      await press('form summary','Enter');
      await press('#reserve','End');
      await press('#hours','Home');
      await press('#methodText >> .. >> summary','Space');
      assert.deepEqual(await page.locator('#headcount dd').allTextContents(),['14','20']);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await press('.reset','Enter');
      await page.waitForFunction(()=>document.querySelector('#percent').textContent==='102,1%');
      assert.deepEqual(await page.locator('#headcount dd').allTextContents(),['10','12']);
      console.log(width,'px OK');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})();
