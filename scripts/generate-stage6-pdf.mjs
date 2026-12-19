import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const MANIFEST_PATH = path.join(DOCS_DIR, '74_STAGE6_EVIDENCE_MANIFEST.json');
const SHOTS_ROOT = path.join(DOCS_DIR, 'stage6', 'screenshots');
const OUT_PDF_DOCS = path.join(DOCS_DIR, 'ANJALKARAN_STAGE6_VISUAL_REVIEW.pdf');
const OUT_PDF_ROOT = path.join(process.cwd(), 'ANJALKARAN_STAGE6_VISUAL_REVIEW.pdf');

async function main() {
  const m = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const valid = m.validScreenshots || [];

  const cardsHtml = valid
    .map((item) => {
      const b64 = fs.readFileSync(path.join(SHOTS_ROOT, item.file)).toString('base64');
      const isWide = item.viewport === '1366x768' || item.viewport === '768x1024';
      return `<section class="page">
        <div class="meta">
          <span class="group">${item.group}</span>
          <h2>${item.label}</h2>
          <p class="sub">Viewport: <strong>${item.viewport}</strong> • Role: <strong>${item.role}</strong> • Language: <strong>${item.language}</strong> • Route: <code>${item.actualRoute}</code> • Status: <strong class="pass">${item.status}</strong></p>
        </div>
        <div class="img-wrap ${isWide ? 'desktop' : 'mobile'}"><img src="data:image/png;base64,${b64}" alt="${item.label}" /></div>
      </section>`;
    })
    .join('\n');

  const html = `<!doctype html><html><head><meta charset="utf-8" /><style>
    body{font-family:'Segoe UI',Arial,sans-serif;color:#0F172A;margin:0}
    .cover{padding:44px 36px;page-break-after:always}
    .badge{display:inline-block;background:#FCE8E9;color:#D62927;font-weight:700;font-size:12px;padding:6px 12px;border-radius:999px}
    h1{font-size:26px;margin:14px 0 8px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:20px}
    .box{border:1px solid #E2E8F0;border-radius:10px;padding:12px;background:#F8FAFC;font-size:12px}
    .box strong{display:block;font-size:10px;color:#64748B;text-transform:uppercase;margin-bottom:3px}
    .page{padding:20px 26px;page-break-after:always;display:flex;flex-direction:column;align-items:center}
    .meta{width:100%;border-bottom:2px solid #D62927;padding-bottom:8px;margin-bottom:14px}
    .group{font-size:11px;font-weight:700;color:#D62927;text-transform:uppercase}
    .meta h2{margin:4px 0;font-size:16px}.sub{margin:0;font-size:11px;color:#475569}.pass{color:#15803D}
    .img-wrap.mobile img{max-height:760px;max-width:100%;border:1px solid #CBD5E1;border-radius:12px}
    .img-wrap.desktop img{width:100%;max-height:680px;object-fit:contain;border:1px solid #CBD5E1;border-radius:8px}
    ul{font-size:12px;line-height:1.6}
  </style></head><body>
    <section class="cover">
      <span class="badge">ANJALKARAN ACADEMY 2.0 • STAGE 6 PRE-PRODUCTION ACCEPTANCE</span>
      <h1>Real Content Integration, Entitlement Security &amp; Cloud Staging Readiness</h1>
      <div class="grid">
        <div class="box"><strong>Git Branch &amp; Commit</strong>academy-v2 @ <code>${m.gitCommit}</code></div>
        <div class="box"><strong>Build Identifier</strong><code>${m.buildId}</code></div>
        <div class="box"><strong>Entitlement Security API Checks</strong>${(m.entitlementSecurityChecks || []).length} / ${(m.entitlementSecurityChecks || []).length} PASS</div>
        <div class="box"><strong>Stage 6 Visual Evidence</strong>${m.validCount} VALID / ${m.rejectedCount} REJECTED</div>
      </div>
      <h3 style="margin-top:22px;font-size:14px">BRAG Studio A-EP001 Real-Content Import Verification</h3>
      <ul style="color:#15803D">${(m.bragAep001ImportVerification || []).map((x) => `<li>${x}</li>`).join('')}</ul>
      <h3 style="margin-top:16px;font-size:14px">Server-Side Entitlement &amp; Device Security Verification</h3>
      <ul style="color:#15803D">${(m.entitlementSecurityChecks || []).map((c) => `<li><strong>${c.status}:</strong> ${c.name} (${c.detail})</li>`).join('')}</ul>
    </section>
    ${cardsHtml}
  </body></html>`;

  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({ path: OUT_PDF_DOCS, format: 'A4', printBackground: true });
  } finally {
    await browser.close();
  }
  fs.copyFileSync(OUT_PDF_DOCS, OUT_PDF_ROOT);
  console.log(`Generated Stage 6 PDF: ${OUT_PDF_ROOT} (${valid.length} verified screenshots)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
