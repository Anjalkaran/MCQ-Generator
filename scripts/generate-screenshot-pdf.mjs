/**
 * Generates docs/academy-v2/31_MOBILE_SCREENSHOTS.pdf from actual captured screenshots.
 * Uses jsPDF (already in package.json) — zero external dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';

const OUT_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'screenshots');
const PDF_PATH = path.join(process.cwd(), 'docs', 'academy-v2', '31_MOBILE_SCREENSHOTS.pdf');

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'capture-manifest.json'), 'utf8'));

const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

// Cover Page
doc.setFillColor(15, 23, 42);
doc.rect(0, 0, 210, 42, 'F');
doc.setTextColor(255, 255, 255);
doc.setFontSize(20);
doc.text('ANJALKARAN ACADEMY 2.0', 16, 20);
doc.setFontSize(12);
doc.text('Stage 3 Consolidated Mobile & Desktop Visual Review', 16, 30);

doc.setTextColor(15, 23, 42);
doc.setFontSize(11);
doc.text(`Branch: academy-v2 (Isolated Staging Environment)`, 16, 56);
doc.text(`Total Actual Rendered Screenshots: ${manifest.count}`, 16, 64);
doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`, 16, 72);
doc.text(`Viewports: 360x800 (Primary Mobile), 390x844 (Secondary Mobile), 1366x768 (Desktop)`, 16, 80);
doc.text(`Console Errors Recorded During Sweep: ${manifest.consoleErrors.length}`, 16, 88);

for (const item of manifest.items) {
  const fullPath = path.join(OUT_DIR, item.file);
  if (!fs.existsSync(fullPath)) continue;

  doc.addPage();
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, 210, 24, 'F');

  doc.setTextColor(214, 41, 39);
  doc.setFontSize(9);
  doc.text(`${item.group.toUpperCase()}  •  ${item.viewport}  •  Overflow: ${item.overflowPx}px`, 14, 10);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text(item.label, 14, 18);

  const imgBytes = fs.readFileSync(fullPath);
  const base64 = `data:image/png;base64,${imgBytes.toString('base64')}`;

  const isDesktop = item.viewport === '1366x768';
  if (isDesktop) {
    // 16:9 desktop fit
    doc.addImage(base64, 'PNG', 10, 32, 190, 107);
  } else {
    // Mobile 9:20 portrait fit centered
    doc.addImage(base64, 'PNG', 52, 28, 106, 236);
  }

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text(`Route: ${item.url}   |   File: ${item.file}`, 14, 288);
}

fs.writeFileSync(PDF_PATH, Buffer.from(doc.output('arraybuffer')));
console.log(`Generated consolidated PDF: ${PDF_PATH} (${manifest.count} screenshots)`);
