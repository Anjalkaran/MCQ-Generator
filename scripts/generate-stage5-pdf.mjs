/**
 * Generates ANJALKARAN_STAGE5_VISUAL_REVIEW.pdf (in both repo root & docs/academy-v2/)
 * from docs/academy-v2/56_FINAL_EVIDENCE_MANIFEST.json (strictly valid screenshots only).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const MANIFEST_PATH = path.join(DOCS_DIR, '56_FINAL_EVIDENCE_MANIFEST.json');
const SHOTS_ROOT = path.join(DOCS_DIR, 'stage5', 'screenshots');
const OUT_PDF_DOCS = path.join(DOCS_DIR, 'ANJALKARAN_STAGE5_VISUAL_REVIEW.pdf');
const OUT_PDF_ROOT = path.join(process.cwd(), 'ANJALKARAN_STAGE5_VISUAL_REVIEW.pdf');

async function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const valid = manifest.validScreenshots || [];

  const cardsHtml = valid
    .map((item) => {
      const imgPath = path.join(SHOTS_ROOT, item.file);
      const b64 = fs.readFileSync(imgPath).toString('base64');
      const isDesktop = item.viewport === '1366x768';
      return `
      <section class="page">
        <div class="meta">
          <span class="group">${item.group}</span>
          <h2>${item.label}</h2>
          <p class="sub">
            Viewport: <strong>${item.viewport}</strong> • Role: <strong>${item.role}</strong> •
            Language: <strong>${item.language}</strong> • Route: <code>${item.actualRoute}</code> •
            Commit: <code>${item.gitCommit}</code> • Status: <strong class="pass">${item.status}</strong>
          </p>
        </div>
        <div class="img-wrap ${isDesktop ? 'desktop' : 'mobile'}">
          <img src="data:image/png;base64,${b64}" alt="${item.label}" />
        </div>
      </section>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; margin: 0; background: #fff; }
  .cover { padding: 48px 40px; page-break-after: always; }
  .badge { display: inline-block; background: #FCE8E9; color: #D62927; font-weight: 700; font-size: 12px; padding: 6px 12px; border-radius: 999px; }
  h1 { font-size: 28px; margin: 16px 0 8px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 24px; }
  .box { border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px; background: #F8FAFC; font-size: 13px; }
  .box strong { display: block; font-size: 11px; color: #64748B; text-transform: uppercase; margin-bottom: 4px; }
  .page { padding: 20px 28px; page-break-after: always; display: flex; flex-direction: column; align-items: center; }
  .meta { width: 100%; border-bottom: 2px solid #D62927; padding-bottom: 8px; margin-bottom: 14px; }
  .group { font-size: 11px; font-weight: 700; color: #D62927; text-transform: uppercase; }
  .meta h2 { margin: 4px 0; font-size: 17px; }
  .sub { margin: 0; font-size: 11px; color: #475569; }
  .pass { color: #15803D; }
  .img-wrap.mobile img { max-height: 760px; max-width: 100%; border: 1px solid #CBD5E1; border-radius: 12px; }
  .img-wrap.desktop img { width: 100%; max-height: 680px; object-fit: contain; border: 1px solid #CBD5E1; border-radius: 8px; }
</style>
</head>
<body>
  <section class="cover">
    <span class="badge">ANJALKARAN ACADEMY 2.0 • STAGE 5 OWNER ACCEPTANCE PACKAGE</span>
    <h1>Independent Visual Audit Corrections &amp; Functional Acceptance</h1>
    <p style="color:#475569;font-size:14px;">All screenshots captured strictly against the rebuilt Stage 5 staging bundle after resolving every independent audit defect.</p>
    <div class="grid">
      <div class="box"><strong>Git Branch &amp; Commit</strong>academy-v2 @ <code>${manifest.gitCommit}</code></div>
      <div class="box"><strong>Build Identifier</strong><code>${manifest.buildId}</code></div>
      <div class="box"><strong>Verified Screenshots</strong>${manifest.validCount} VALID / ${manifest.rejectedCount} REJECTED</div>
      <div class="box"><strong>Browser Console Errors</strong>${(manifest.consoleErrors || []).length}</div>
      <div class="box"><strong>Environment</strong>${manifest.environment}</div>
      <div class="box"><strong>Capture Timestamp</strong>${manifest.generatedAt}</div>
    </div>
    <h3 style="margin-top:28px;font-size:15px;">Verified Admin-to-Student Publication Lifecycle</h3>
    <ul style="font-size:13px;color:#15803D;line-height:1.7;">
      ${(manifest.publicationLifecycle || []).map((x) => `<li>${x}</li>`).join('')}
    </ul>
    <h3 style="margin-top:18px;font-size:15px;">Verified Examination Mode Separation</h3>
    <ul style="font-size:13px;color:#15803D;line-height:1.7;">
      ${(manifest.examinationModeChecks || []).map((x) => `<li>${x}</li>`).join('')}
    </ul>
  </section>
  ${cardsHtml}
</body>
</html>`;

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({ path: OUT_PDF_DOCS, format: 'A4', printBackground: true });
  } finally {
    await browser.close();
  }
  fs.copyFileSync(OUT_PDF_DOCS, OUT_PDF_ROOT);
  console.log(`Generated Stage 5 Visual Review PDF: ${OUT_PDF_ROOT} (${valid.length} verified screenshots)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
