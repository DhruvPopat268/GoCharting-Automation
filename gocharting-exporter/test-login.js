require('dotenv').config();
const { launchBrowser, login, openCharts, closeBrowser, getPage } = require('./services/browser.service');
const { captureAllScreenshots } = require('./services/screenshot.service');

(async () => {
  try {
    await launchBrowser();
    await login();
    await openCharts();
    await getPage().waitForTimeout(2000);
    const result = await captureAllScreenshots();
    console.log('[Test] All screenshots saved in:', result.sessionDir);
    console.log('[Test] Total screenshots:', result.screenshots.length);
    await closeBrowser();
  } catch (err) {
    console.error('[Test] FAILED:', err.message);
    await closeBrowser();
    process.exit(1);
  }
})();
