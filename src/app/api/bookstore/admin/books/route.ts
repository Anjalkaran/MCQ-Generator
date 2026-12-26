import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { buildBookMediaUrl, isBookstoreAdmin } from '@/lib/bookstore/server';
import type { BookProduct } from '@/lib/bookstore/types';

export const runtime = 'nodejs';

async function requireAdmin(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return { ok: false as const, status: 401, error: 'Administrator authentication required.' };
  try {
    const decoded = await getFirebaseAuth().verifyIdToken(token);
    if (!isBookstoreAdmin(decoded)) {
      return { ok: false as const, status: 403, error: 'Forbidden: Administrator permissions required.' };
    }
    return { ok: true as const, decoded };
  } catch {
    return { ok: false as const, status: 401, error: 'Invalid or expired authentication token.' };
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const body = await req.json();
    const title = String(body?.title || '').trim();
    const sku = String(body?.sku || '').trim().toUpperCase();
    if (!title || !sku) {
      return NextResponse.json({ error: 'Book title and SKU are required.' }, { status: 400 });
    }

    const db = getFirebaseDb();
    const id = String(body?.id || `book-${sku.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`);
    const existingSnap = await db.collection('books').doc(id).get();
    const existing = existingSnap.exists ? (existingSnap.data() as BookProduct) : null;

    if (!body?.id) {
      const dupSku = await db.collection('books').where('sku', '==', sku).limit(1).get();
      if (!dupSku.empty) {
        return NextResponse.json({ error: `A book with SKU "${sku}" already exists.` }, { status: 409 });
      }
    }

    const nowIso = new Date().toISOString();
    const nextStock = Math.max(0, Math.floor(Number(body?.stockQuantity ?? existing?.stockQuantity ?? 0)));
    const prevStock = existing ? Number(existing.stockQuantity || 0) : 0;

    const bookDoc: BookProduct = {
      id,
      slug: String(body?.slug || id),
      title,
      subtitle: String(body?.subtitle || '').trim() || undefined,
      sku,
      categories: Array.isArray(body?.categories) ? body.categories : [],
      examCategories: Array.isArray(body?.examCategories) ? body.examCategories : [],
      language: body?.language || 'English',
      authorOrPublisher: String(body?.authorOrPublisher || '').trim(),
      edition: String(body?.edition || '').trim(),
      publicationYear: body?.publicationYear ? Number(body.publicationYear) : null,
      pageCount: body?.pageCount ? Number(body.pageCount) : null,
      dimensions: String(body?.dimensions || '').trim() || undefined,
      bindingType: String(body?.bindingType || '').trim() || undefined,
      isbn: String(body?.isbn || '').trim() || undefined,
      packedWeightGrams: Math.max(0, Math.round(Number(body?.packedWeightGrams || 0))),
      description: String(body?.description || '').trim(),
      tableOfContents: String(body?.tableOfContents || '').trim() || undefined,
      frontCoverKey: String(body?.frontCoverKey || '').trim() || undefined,
      frontCoverUrl: buildBookMediaUrl(body?.frontCoverKey) || body?.frontCoverUrl || undefined,
      backCoverKey: String(body?.backCoverKey || '').trim() || undefined,
      backCoverUrl: buildBookMediaUrl(body?.backCoverKey) || body?.backCoverUrl || undefined,
      additionalImageKeys: Array.isArray(body?.additionalImageKeys) ? body.additionalImageKeys : [],
      additionalImageUrls: Array.isArray(body?.additionalImageKeys)
        ? body.additionalImageKeys.map((k: string) => buildBookMediaUrl(k)).filter(Boolean)
        : [],
      samplePdfKey: String(body?.samplePdfKey || '').trim() || undefined,
      mrpPaise: Math.max(0, Math.round(Number(body?.mrpPaise || 0))),
      sellingPricePaise: Math.max(0, Math.round(Number(body?.sellingPricePaise || 0))),
      stockQuantity: nextStock,
      reservedQuantity: existing?.reservedQuantity || 0,
      lowStockThreshold: Math.max(0, Math.floor(Number(body?.lowStockThreshold ?? 5))),
      status: body?.status || 'DRAFT',
      isFeatured: Boolean(body?.isFeatured),
      isNewRelease: Boolean(body?.isNewRelease),
      isCombo: Boolean(body?.isCombo),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const sanitized = JSON.parse(JSON.stringify(bookDoc));
    await db.collection('books').doc(id).set(sanitized, { merge: true });

    if (!existing || nextStock !== prevStock) {
      await db.collection('bookInventoryLogs').add({
        bookId: id,
        sku,
        delta: nextStock - prevStock,
        previousStock: prevStock,
        newStock: nextStock,
        reason: String(body?.stockAdjustmentReason || (existing ? 'Admin stock update' : 'Initial book creation')),
        actor: auth.decoded.email || auth.decoded.uid,
        createdAt: nowIso,
      });
    }

    return NextResponse.json({ book: sanitized });
  } catch (error: any) {
    console.error('POST /api/bookstore/admin/books error:', error);
    return NextResponse.json({ error: 'Unable to save book product.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get('id') || '').trim();
    if (!id) return NextResponse.json({ error: 'Book ID is required.' }, { status: 400 });

    const db = getFirebaseDb();
    await db.collection('books').doc(id).delete();
    return NextResponse.json({ deleted: true, id });
  } catch (error: any) {
    console.error('DELETE /api/bookstore/admin/books error:', error);
    return NextResponse.json({ error: 'Unable to delete book.' }, { status: 500 });
  }
}
