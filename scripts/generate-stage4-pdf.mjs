/**
 * Generates docs/academy-v2/ANJALKARAN_STAGE4_VISUAL_REVIEW.pdf
 * strictly from PASSED screenshots in stage4-evidence-manifest.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';

const STAGE4_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'stage4');
const OUT_DIR = path.join(STAGE4_DIR, 'screenshots');
const PDF_PATH = path.join(process.cwd(), 'docs', 'academy-v2', 'ANJALKARAN_STAGE4_VISUAL_REVIEW.pdf');

const evidence = JSON.parse(
  fs.readFileSync(path.join(STAGE4_DIR, 'stage4-evidence-manifest.json'), 'utf8')
);

const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

// Cover Page
doc.setFillColor(15, 23, 42);
doc.rect(0, 0, 210, 44, 'F');
doc.setTextColor(255, 255, 255);
doc.setFontSize(20);
doc.text('ANJALKARAN ACADEMY 2.0 — STAGE 4', 16, 20);
doc.setFontSize(12);
doc.text('Verified Visual Review & Defect Resolution Package', 16, 31);

doc.setTextColor(15, 23, 42);
doc.setFontSize(11);
doc.text(`Branch: academy-v2 (Commit: ${evidence.gitCommit})`, 16, 58);
doc.text(`Verified Screenshots Included: ${evidence.validCount} PASS`, 16, 66);
doc.text(`Rejected Captures Excluded: ${evidence.rejectedCount}`, 16, 74);
doc.text(`Browser Console Errors: ${evidence.consoleErrorCount}`, 16, 82);
doc.text(`End-to-End Recordings: ${evidence.workflows.map((w) => w.name).join(', ')}`, 16, 90);
doc.text(`Generated: ${evidence.generatedAt.slice(0, 10)}`, 16, 98);

for (const item of evidence.validScreenshots) {
  const fullPath = path.join(OUT_DIR, item.file);
  if (!fs.existsSync(fullPath)) continue;

  doc.addPage();
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, 210, 26, 'F');

  doc.setTextColor(214, 41, 39);
  doc.setFontSize(8.5);
  doc.text(
    `${item.group.toUpperCase()}  •  ${item.viewport}  •  ${item.role}  •  ${item.language}  •  ${item.status} (Overflow: ${item.overflowPx}px)`,
    12,
    10
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12.5);
  doc.text(item.label, 12, 19);

  const imgBytes = fs.readFileSync(fullPath);
  const base64 = `data:image/png;base64,${imgBytes.toString('base64')}`;

  if (item.viewport === '1366x768') {
    doc.addImage(base64, 'PNG', 10, 34, 190, 107);
  } else {
    doc.addImage(base64, 'PNG', 52, 29, 106, 236);
  }

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text(`Route: ${item.actualRoute}   |   File: ${item.file}   |   Commit: ${item.gitCommit}`, 12, 288);
}

fs.writeFileSync(PDF_PATH, Buffer.from(doc.output('arraybuffer')));
console.log(`Generated Stage 4 PDF: ${PDF_PATH} (${evidence.validCount} verified screenshots)`);
