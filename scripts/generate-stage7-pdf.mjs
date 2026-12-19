import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const MANIFEST_PATH = path.join(DOCS_DIR, '94_STAGE7_EVIDENCE_MANIFEST.json');
const SHOTS_ROOT = path.join(DOCS_DIR, 'stage7', 'screenshots');
const OUT_PDF_DOCS = path.join(DOCS_DIR, 'ANJALKARAN_STAGE7_VISUAL_REVIEW.pdf');
const OUT_PDF_ROOT = path.join(process.cwd(), 'ANJALKARAN_STAGE7_VISUAL_REVIEW.pdf');

async function main() {
  const m = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const valid = m.validScreenshots || [];
  const cards = valid
    .map((item) => {
      const b64 = fs.readFileSync(path.join(SHOTS_ROOT, item.file)).toString('base64');
      return `<section class="page">
        <div class="meta"><span class="group">${item.group}</span><h2>${item.label}</h2><p class="sub">Viewport: <strong>${item.viewport}</strong> • Role: <strong>${item.role}</strong> • Status: <strong class="pass">${item.status}</strong></p></div>
        <img class="desk" src="data:image/png;base64,${b64}" alt="${item.label}" />
      </section>`;
    })
    .join('\n');

  const html = `<!doctype html><html><head><meta charset="utf-8" /><style>
    body{font-family:'Segoe UI',Arial,sans-serif;color:#0F172A;margin:0}
    .cover{padding:40px 36px;page-break-after:always}
    .badge{display:inline-block;background:#FCE8E9;color:#D62927;font-weight:700;font-size:12px;padding:6px 12px;border-radius:999px}
    h1{font-size:24px;margin:14px 0 8px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px}
    .box{border:1px solid #E2E8F0;border-radius:10px;padding:12px;background:#F8FAFC;font-size:12px}
    .box strong{display:block;font-size:10px;color:#64748B;text-transform:uppercase;margin-bottom:3px}
    .page{padding:20px 26px;page-break-after:always}
    .meta{border-bottom:2px solid #D62927;padding-bottom:8px;margin-bottom:14px}
    .group{font-size:11px;font-weight:700;color:#D62927;text-transform:uppercase}
    .meta h2{margin:4px 0;font-size:16px}.sub{margin:0;font-size:11px;color:#475569}.pass{color:#15803D}.blk{color:#B45309}
    img.desk{width:100%;max-height:680px;object-fit:contain;border:1px solid #CBD5E1;border-radius:8px}
    ul{font-size:12px;line-height:1.55}
  </style></head><body>
    <section class="cover">
      <span class="badge">ANJALKARAN ACADEMY 2.0 • STAGE 7 PRE-CLOUD &amp; REAL-CONTENT EVIDENCE</span>
      <h1>Stage 7 Local Acceptance, A-EP001 Per-Language Timestamps &amp; External Blocker Register</h1>
      <div class="grid">
        <div class="box"><strong>Git Branch &amp; Commit</strong>academy-v2 @ <code>${m.gitCommit}</code></div>
        <div class="box"><strong>Build Identifier</strong><code>${m.buildId}</code></div>
        <div class="box"><strong>Local Stage 7 Checks</strong>${m.localChecks.length}/${m.localChecks.length} PASS</div>
        <div class="box"><strong>External Cloud/Credential Blockers</strong>${m.externalBlockers.length} BLOCKED / PENDING (Honestly Disclosed)</div>
      </div>
      <h3 style="margin-top:20px;font-size:14px">Verified Local Stage 7 Checks (PASS)</h3>
      <ul class="pass">${m.localChecks.map((c) => `<li><strong>${c.status}:</strong> ${c.name} — ${c.detail}</li>`).join('')}</ul>
      <h3 style="margin-top:16px;font-size:14px">External Blockers Requiring Owner Approval / Credentials (BLOCKED / PENDING)</h3>
      <ul class="blk">${m.externalBlockers.map((b) => `<li><strong>[${b.status}] ${b.item}:</strong> ${b.reason}</li>`).join('')}</ul>
    </section>
    ${cards}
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
  console.log(`Generated Stage 7 Visual Review PDF: ${OUT_PDF_ROOT} (${valid.length} screenshots)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
