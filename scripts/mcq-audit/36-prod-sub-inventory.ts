import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';

const PROD = 'quizwiz-be479';

async function fetchSample(token: string, col: string, pageSize = 50) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROD}/databases/(default)/documents/${col}?pageSize=${pageSize}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Connection: 'close' }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) return [];
  const data = (await res.json()) as any;
  return data.documents || [];
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const [users, payments] = await Promise.all([
    fetchSample(token, 'users', 100),
    fetchSample(token, 'payments', 100),
  ]);

  const userFields = new Set<string>();
  const planIds = new Map<string, number>();
  const tiers = new Map<string, number>();
  const categories = new Map<string, number>();
  let proCount = 0;

  for (const d of users) {
    const f = d.fields || {};
    for (const k of Object.keys(f)) {
      if (/pro|plan|sub|valid|tier|cat|pay|entitle/i.test(k)) userFields.add(k);
    }
    if (f.isPro?.booleanValue) proCount++;
    const pid = f.activePlanId?.stringValue || 'none';
    planIds.set(pid, (planIds.get(pid) || 0) + 1);
    const tier = f.planTier?.stringValue || 'none';
    tiers.set(tier, (tiers.get(tier) || 0) + 1);
    const cat = f.subscribedCategory?.stringValue || 'none';
    categories.set(cat, (categories.get(cat) || 0) + 1);
  }

  const payFields = new Set<string>();
  const payPlanIds = new Map<string, number>();
  const payAmounts = new Map<string, number>();
  for (const d of payments) {
    const f = d.fields || {};
    for (const k of Object.keys(f)) payFields.add(k);
    const pid = f.planId?.stringValue || f.planType?.stringValue || 'none';
    payPlanIds.set(pid, (payPlanIds.get(pid) || 0) + 1);
    const amt = f.amountInr?.integerValue || f.amountInr?.doubleValue || f.amount?.integerValue || 'none';
    payAmounts.set(String(amt), (payAmounts.get(String(amt)) || 0) + 1);
  }

  console.log('PROD READ-ONLY SUBSCRIPTION INVENTORY (NO PII):');
  console.log(`users sampled: ${users.length}, isPro=true: ${proCount}`);
  console.log('user subscription-related fields:', [...userFields].sort());
  console.log('user activePlanId counts:', Object.fromEntries(planIds));
  console.log('user planTier counts:', Object.fromEntries(tiers));
  console.log('user subscribedCategory counts:', Object.fromEntries(categories));
  console.log(`payments sampled: ${payments.length}`);
  console.log('payment fields:', [...payFields].sort());
  console.log('payment planId counts:', Object.fromEntries(payPlanIds));
  console.log('payment amount counts:', Object.fromEntries(payAmounts));
}

runWithWatchdog(main, 60_000).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
