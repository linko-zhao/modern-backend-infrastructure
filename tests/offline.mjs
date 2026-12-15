import assert from 'node:assert/strict';

// Probe the offline context on about:blank before attaching lesson request
// monitors. The lesson CSP itself would block fetch, even on a live network.
export async function verifyOffline(page) {
  const probe = 'https://offline-probe.invalid/';
  const failed = page.waitForEvent('requestfailed', request => request.url() === probe);
  await page.evaluate(url => fetch(url).catch(() => {}), probe);
  assert.equal((await failed).failure()?.errorText, 'net::ERR_INTERNET_DISCONNECTED');
}

export async function loadOffline(page, url) {
  await page.goto(url);
  // Chromium 151 can reset navigator.onLine on file: navigation. Reapply
  // actual network emulation to the new document and retain its CDP session.
  if (await page.evaluate(() => navigator.onLine)) {
    const session = await page.context().newCDPSession(page);
    await session.send('Network.emulateNetworkConditions', {
      offline:true, latency:0, downloadThroughput:0, uploadThroughput:0
    });
  }
  assert.equal(await page.evaluate(() => navigator.onLine), false);
}
