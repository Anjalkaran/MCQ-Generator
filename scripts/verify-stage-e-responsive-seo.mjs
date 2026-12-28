import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const BASE = 'http://127.0.0.1:3099';
const VIEWPORTS = [320, 360, 390, 414, 768, 1024, 1280, 1920];
const ROUTES = ['/', '/book-request', '/bookstore', '/refund-policy'];

async function main() {
  // 1. Verify SEO endpoints
  const [robotsRes, sitemapRes] = await Promise.all([
    fetch(`${BASE}/robots.txt`),
    fetch(`${BASE}/sitemap.xml`),
  ]);
  assert.equal(robotsRes.status, 200);
  const robotsTxt = await robotsRes.text();
  assert.ok(robotsTxt.includes('Disallow: /dashboard/'));
  assert.equal(sitemapRes.status, 200);
  const sitemapXml = await sitemapRes.text();
  assert.ok(sitemapXml.includes('https://anjalkaran.in/book-request'));
  assert.ok(!sitemapXml.includes('/dashboard/'));
  console.log('SEO endpoints: /robots.txt & /sitemap.xml PASS');

  // 2. Launch headless Chromium and verify all 8 viewports
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const page = await browser.newPage();

  const perfResults = [];
  for (const route of ROUTES) {
    for (const width of VIEWPORTS) {
      await page.setViewportSize({ width, height: 800 });
      const t0 = Date.now();
      const res = await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
      const loadMs = Date.now() - t0;
      assert.equal(res?.status(), 200, `${route} returned ${res?.status()}`);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        hasH1: Boolean(document.querySelector('h1')),
        titleLen: document.title.length,
      }));
      assert.ok(
        metrics.scrollWidth <= metrics.clientWidth + 1,
        `Horizontal overflow on ${route} at ${width}px: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`
      );
      assert.ok(metrics.hasH1, `Missing H1 on ${route}`);
      if (width === 390 || width === 1280) {
        perfResults.push({ route, width, loadMs, scrollWidth: metrics.scrollWidth, clientWidth: metrics.clientWidth });
      }
    }
  }

  console.log('RESPONSIVE 8-VIEWPORT MATRIX (320..1920px x 4 routes = 32 checks): ALL PASS (0px overflow)');
  console.table(perfResults);
  await browser.close();
}

main().catch((e) => {
  console.error('RESPONSIVE/SEO CHECK FAILED:', e);
  process.exit(1);
});
