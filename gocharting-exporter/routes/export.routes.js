const express = require('express');
const router = express.Router();
const { launchBrowser, login, openCharts, closeBrowser } = require('../services/browser.service');
const { captureScreenshot } = require('../services/screenshot.service');

// GET / — Health check
router.get('/', (req, res) => {
  res.json({ success: true, message: 'GoCharting Exporter is running' });
});

// POST /export — Full automation flow
router.post('/export', async (req, res) => {
  try {
    console.log('[Export] Starting export flow...');

    await launchBrowser();
    await login();
    await openCharts();

    const screenshotResult = await captureScreenshot();

    await closeBrowser();

    console.log('[Export] Export flow completed');

    res.json({
      success: true,
      screenshot: screenshotResult.filepath,
      timestamp: screenshotResult.timestamp,
    });
  } catch (err) {
    console.error('[Export] Error:', err.message);
    await closeBrowser();
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
