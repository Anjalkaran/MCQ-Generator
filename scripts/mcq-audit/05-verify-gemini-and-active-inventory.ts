import * as fs from 'fs';
import * as path from 'path';

function loadGeminiKey(): string {
  const f = path.join(process.cwd(), '.env.gemini.local');
  if (!fs.existsSync(f)) throw new Error('.env.gemini.local not found');
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^GEMINI_API_KEY\s*=\s*(.+)$/);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('GEMINI_API_KEY not found in .env.gemini.local');
}

async function main() {
  // 1. Live Gemini API model verification (never printing key)
  const key = loadGeminiKey();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`);
  const data = (await res.json()) as { models?: Array<{ name: string; supportedGenerationMethods?: string[] }>; error?: { message: string } };
  if (!res.ok || data.error) {
    throw new Error(`Gemini API error (${res.status}): ${data.error?.message || 'Unknown'}`);
  }
  const available = (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace('models/', ''))
    .filter((n) => /gemini-2\.5|gemini-2\.0|gemini-3/i.test(n));
  console.log('GEMINI_AUTH: OK (key verified, never printed)');
  console.log('AVAILABLE_MODELS:', available.join(', '));

  // 2. Reconciled Active Inventory after legacy reasoningBank exclusion & cross-collection check
  const exportPath = path.join(process.cwd(), 'scratch', 'mcq-audit', 'prod-mcq-export.json');
  const raw = JSON.parse(fs.readFileSync(exportPath, 'utf8')) as {
    questions: Array<{
      uid: string;
      collection: string;
      normKey?: string;
      question?: string;
      explanation?: string;
      isPyq?: boolean;
      isAmendmentSensitive?: boolean;
    }>;
  };
  const all = raw.questions || [];

  const byCollection: Record<string, number> = {};
  for (const q of all) {
    byCollection[q.collection] = (byCollection[q.collection] || 0) + 1;
  }

  const reasoningRecords = all.filter((q) => q.collection === 'reasoningBank');
  const activeRecords = all.filter((q) => q.collection !== 'reasoningBank');

  const reasoningNormKeys = new Set(reasoningRecords.map((q) => q.normKey || q.uid));
  const activeNormKeys = new Set(activeRecords.map((q) => q.normKey || q.uid));

  let crossCollectionOverlap = 0;
  for (const k of reasoningNormKeys) {
    if (activeNormKeys.has(k)) crossCollectionOverlap++;
  }

  // Canonical deduplication of activeRecords
  const activeCanonical = new Map<string, typeof activeRecords>();
  for (const q of activeRecords) {
    const k = q.normKey || q.uid;
    if (!activeCanonical.has(k)) activeCanonical.set(k, []);
    activeCanonical.get(k)!.push(q);
  }

  const dupGroups = Array.from(activeCanonical.values()).filter((g) => g.length > 1);
  const redundantCopies = activeRecords.length - activeCanonical.size;
  const missingExpl = Array.from(activeCanonical.values()).filter((g) => !g[0].explanation || g[0].explanation.trim().length < 20).length;
  const amendSens = Array.from(activeCanonical.values()).filter((g) => g[0].isAmendmentSensitive).length;
  const pyqCount = Array.from(activeCanonical.values()).filter((g) => g[0].isPyq).length;

  const summary = {
    totalProductionRecords: all.length,
    byCollection,
    legacyReasoningExcluded: {
      collection: 'reasoningBank',
      totalRecords: reasoningRecords.length,
      uniqueNormKeys: reasoningNormKeys.size,
      crossCollectionOverlapWithActive: crossCollectionOverlap,
    },
    revisedActiveInventory: {
      totalActiveRecords: activeRecords.length,
      uniqueCanonicalQuestions: activeCanonical.size,
      redundantDuplicateRecords: redundantCopies,
      duplicateGroups: dupGroups.length,
      canonicalMissingExplanations: missingExpl,
      canonicalAmendmentSensitive: amendSens,
      canonicalPyq: pyqCount,
    },
  };

  console.log(JSON.stringify(summary, null, 2));
  fs.writeFileSync(
    path.join(process.cwd(), 'scratch', 'mcq-audit', 'revised-active-inventory.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), availableModels: available, ...summary }, null, 2)
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
