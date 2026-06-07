require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input.auth-input');
  await page.fill('input[type="email"].auth-input', process.env.GOCHARTING_EMAIL);
  await page.fill('input[type="password"].auth-input', process.env.GOCHARTING_PASSWORD);
  await page.click('button.auth-btn');
  await page.waitForURL(url => !url.toString().includes('/sign-in'), { timeout: 20000 });

  await page.goto('https://gocharting.com/terminal/chart/DTmO-s7cc', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas#main', { timeout: 60000 });
  await page.waitForSelector('button:has-text("1h")', { timeout: 20000 });
  await page.click('button:has-text("1h")');
  await page.waitForTimeout(5000);

  const info = await page.evaluate(() => {
    // Check all window keys for chart API
    const allKeys = Object.keys(window);
    const chartKeys = allKeys.filter(k => !['chrome','document','window','location','history','navigator','performance','screen','crypto','console','alert','fetch','clearTimeout','setTimeout','setInterval','clearInterval','requestAnimationFrame','cancelAnimationFrame','addEventListener','removeEventListener','dispatchEvent','postMessage','close','blur','focus','open','print','stop'].includes(k));
    
    // Deep check gc_dc
    const gcDc = window.gc_dc;
    
    // Try finding chart on common patterns
    const results = {};
    
    // Check React root
    const root = document.getElementById('root') || document.getElementById('main');
    if (root) {
      const reactKey = Object.keys(root).find(k => k.startsWith('__reactFiber') || k.startsWith('__reactInternalInstance'));
      results.hasReactRoot = !!reactKey;
    }

    // Check canvas react fiber depth
    const canvas = document.querySelector('canvas#main');
    const canvasKey = canvas ? Object.keys(canvas).find(k => k.startsWith('__reactFiber')) : null;
    results.canvasReactKey = canvasKey;

    // Walk fiber tree from canvas - collect all stateNode method names
    if (canvasKey) {
      let fiber = canvas[canvasKey];
      let depth = 0;
      const methodsFound = [];
      while (fiber && depth < 50) {
        const inst = fiber.stateNode;
        if (inst && typeof inst === 'object' && inst !== null) {
          const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(inst) || {})
            .filter(m => typeof inst[m] === 'function' && /range|zoom|scale|bar|visible|time|from|to|set/i.test(m));
          if (methods.length > 0) {
            methodsFound.push({ depth, methods });
          }
        }
        fiber = fiber.return;
        depth++;
      }
      results.fiberMethods = methodsFound;
    }

    results.chartKeys = chartKeys.slice(0, 40);
    results.gcDcType = typeof gcDc;
    results.gcDcValue = String(gcDc).substring(0, 100);

    return results;
  });

  console.log('CHART API INFO:', JSON.stringify(info, null, 2));

  await browser.close();
  process.exit(0);
})();
