import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { COURSE_PACKAGES, type PurchasableExamCode } from '@/lib/subscriptions/course-catalog';
import { SUBSCRIPTION_PLANS } from '@/lib/subscriptions/plans';
import { loadExamCyclesAdmin } from '@/lib/subscriptions/activation';

export const runtime = 'nodejs';

async function requireAdmin(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;
  try {
    const decoded = await getFirebaseAuth().verifyIdToken(token);
    const isAdmin =
      decoded?.admin === true ||
      Boolean(decoded?.email && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(String(decoded.email).toLowerCase()));
    return isAdmin ? decoded : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });

  const db = getFirebaseDb();
  const [examCycles, auditSnap] = await Promise.all([
    loadExamCyclesAdmin(db),
    db.collection('subscriptionAuditLogs').orderBy('timestamp', 'desc').limit(50).get().catch(() => null),
  ]);

  return NextResponse.json({
    packages: COURSE_PACKAGES,
    legacyPlans: SUBSCRIPTION_PLANS.filter((p) => p.tier === 'pro'),
    examCycles,
    auditLogs: auditSnap ? auditSnap.docs.map((d) => ({ id: d.id, ...d.data() })) : [],
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });

  const body = await req.json();
  const action = String(body?.action || '').trim();
  const reason = String(body?.reason || '').trim();
  if (!reason) {
    return NextResponse.json({ error: 'Audit reason is mandatory for all Admin subscription actions.' }, { status: 400 });
  }

  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();

  if (action === 'update_exam_cycle') {
    const examCategory = String(body?.examCategory || '').toUpperCase() as PurchasableExamCode;
    if (!['MTS', 'POSTMAN', 'PA'].includes(examCategory)) {
      return NextResponse.json({ error: 'examCategory must be MTS, POSTMAN, or PA.' }, { status: 400 });
    }

    const cycleUpdate = {
      examCategory,
      cycleId: String(body?.cycleId || `${examCategory}-2026-CYCLE-1`),
      examYear: Number(body?.examYear || 2026),
      notificationRef: String(body?.notificationRef || 'Department of Posts'),
      examDate: body?.examDate || null,
      revisedExamDate: body?.revisedExamDate || null,
      courseAccessExpiry: body?.courseAccessExpiry || body?.revisedExamDate || body?.examDate || null,
      status: String(body?.status || 'UPCOMING_TBA'),
      updatedAt: nowIso,
    };

    await db.collection('examCycles').doc(examCategory).set(cycleUpdate, { merge: true });

    // Propagate postponed/updated cycle expiry to active Complete Course entitlements for this exam
    const usersSnap = await db.collection('users').where('isPro', '==', true).get();
    let updatedUsers = 0;
    for (const uDoc of usersSnap.docs) {
      const u = uDoc.data() || {};
      const ent = u.examEntitlements?.[examCategory];
      if (ent && ent.status === 'active' && ent.courseType === 'complete') {
        await uDoc.ref.update({
          [`examEntitlements.${examCategory}.validUntil`]: cycleUpdate.courseAccessExpiry,
          [`examEntitlements.${examCategory}.examCycleId`]: cycleUpdate.cycleId,
        });
        updatedUsers++;
      }
    }

    await db.collection('subscriptionAuditLogs').add({
      action: 'update_exam_cycle',
      examCategory,
      cycleUpdate,
      updatedUsers,
      adminUid: admin.uid,
      adminEmail: admin.email || '',
      reason,
      timestamp: nowIso,
    });

    return NextResponse.json({ ok: true, cycleUpdate, updatedUsers });
  }

  if (action === 'manual_entitlement') {
    const targetUserId = String(body?.targetUserId || '').trim();
    const examCategory = String(body?.examCategory || '').toUpperCase() as PurchasableExamCode;
    const courseType = body?.courseType === 'test_batch' ? 'test_batch' : 'complete';
    const status = String(body?.status || 'active') as 'active' | 'expired' | 'revoked';
    if (!targetUserId || !['MTS', 'POSTMAN', 'PA'].includes(examCategory)) {
      return NextResponse.json({ error: 'targetUserId and valid examCategory are required.' }, { status: 400 });
    }

    const userRef = db.collection('users').doc(targetUserId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) return NextResponse.json({ error: 'Student not found.' }, { status: 404 });

    const userData = userSnap.data() || {};
    const entMap = { ...(userData.examEntitlements || {}) };
    entMap[examCategory] = {
      examCategory,
      courseType,
      packageId: `${courseType}_${examCategory.toLowerCase()}`,
      packageName: `${examCategory} ${courseType === 'complete' ? 'Complete Course' : 'Test Batch'} (Admin Grant)`,
      status,
      purchasedAt: entMap[examCategory]?.purchasedAt || nowIso,
      validUntil: body?.validUntil || (courseType === 'test_batch' ? new Date(Date.now() + 90 * 86_400_000).toISOString() : null),
      examCycleId: `${examCategory}-2026-CYCLE-1`,
      paymentId: entMap[examCategory]?.paymentId || `admin_${Date.now()}`,
    };

    const anyActive = Object.values(entMap).some((r: any) => r && r.status === 'active');
    const anyComplete = Object.values(entMap).some((r: any) => r && r.status === 'active' && r.courseType === 'complete');

    await userRef.update({
      examEntitlements: entMap,
      isPro: anyActive,
      planTier: anyComplete ? 'premium' : anyActive ? 'pro' : 'free',
    });

    await db.collection('subscriptionAuditLogs').add({
      action: 'manual_entitlement',
      targetUserId,
      examCategory,
      courseType,
      status,
      adminUid: admin.uid,
      adminEmail: admin.email || '',
      reason,
      timestamp: nowIso,
    });

    return NextResponse.json({ ok: true, examEntitlements: entMap });
  }

  return NextResponse.json({ error: `Unsupported action: ${action}` }, { status: 400 });
}
