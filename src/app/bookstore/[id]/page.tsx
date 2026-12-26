"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Loader2,
  Minus,
  Plus,
  ShoppingCart,
  Truck,
  CheckCircle2,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { addToBookCart, formatPaiseInr } from '@/lib/bookstore/cart';
import type { BookProduct } from '@/lib/bookstore/types';
import { useToast } from '@/hooks/use-toast';

export default function BookDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();

  const [book, setBook] = useState<(BookProduct & { availableStock?: number; samplePdfUrl?: string }) | null>(null);
  const [shippingInfo, setShippingInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!params?.id) return;
    let active = true;
    fetch(`/api/bookstore/books/${encodeURIComponent(params.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.book) return;
        setBook(data.book);
        setShippingInfo(data.shippingInfo || null);
        setActiveImage(data.book.frontCoverUrl || data.book.backCoverUrl || null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params?.id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin mr-2" /> Loading book details...
      </div>
    );
  }

  if (!book) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <BookOpen className="h-12 w-12 text-slate-300" />
        <h1 className="text-xl font-bold text-[#0F172A]">Book Not Found</h1>
        <Button asChild variant="outline">
          <Link href="/bookstore">Back to Anjalkaran Bookstore</Link>
        </Button>
      </div>
    );
  }

  const gallery = [book.frontCoverUrl, book.backCoverUrl, ...(book.additionalImageUrls || [])].filter(Boolean) as string[];
  const avail = book.availableStock ?? book.stockQuantity ?? 0;
  const isBuyable = book.status === 'PUBLISHED' && avail > 0;
  const savingsPaise = Math.max(0, (book.mrpPaise || 0) - (book.sellingPricePaise || 0));

  const handleAdd = (goCheckout: boolean) => {
    if (!isBuyable) return;
    addToBookCart({
      bookId: book.id,
      sku: book.sku,
      title: book.title,
      edition: book.edition,
      language: book.language,
      unitPricePaise: book.sellingPricePaise,
      mrpPaise: book.mrpPaise,
      quantity,
      frontCoverUrl: book.frontCoverUrl,
      maxStock: avail,
    });
    if (goCheckout) {
      router.push('/bookstore/checkout');
    } else {
      toast({ title: 'Added to Cart', description: `${quantity} × ${book.title} added.` });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/bookstore" className="text-sm font-semibold text-slate-600 hover:text-[#0F172A] flex items-center gap-1">
              <ArrowLeft className="h-4 w-4" /> Bookstore
            </Link>
          </div>
          <Link href="/">
            <Logo height={32} width={120} />
          </Link>
          <Button asChild size="sm" variant="outline" className="rounded-xl">
            <Link href="/bookstore/checkout">
              <ShoppingCart className="h-4 w-4 mr-1.5" /> Cart
            </Link>
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Images */}
          <div className="space-y-3">
            <div className="aspect-[4/3] bg-slate-100 rounded-xl overflow-hidden flex items-center justify-center border border-slate-200">
              {activeImage ? (
                <img src={activeImage} alt={book.title} className="h-full w-full object-contain" />
              ) : (
                <BookOpen className="h-16 w-16 text-slate-300" />
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {gallery.map((imgUrl, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    className="h-16 w-16 rounded-lg border border-slate-200 overflow-hidden shrink-0"
                  >
                    <img src={imgUrl} alt={`Preview ${i + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs font-bold uppercase text-[#D62927]">
                  {(book.examCategories || []).join(' • ') || 'Departmental Exam'}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                  {book.language}
                </span>
              </div>
              <h1 className="text-2xl font-extrabold text-[#0F172A]">{book.title}</h1>
              {book.subtitle && <p className="text-sm text-slate-600">{book.subtitle}</p>}
              {book.edition && (
                <p className="text-xs text-slate-500">
                  Edition: {book.edition} {book.publicationYear ? `(${book.publicationYear})` : ''} • SKU: {book.sku}
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-extrabold text-[#0F172A]">
                  {formatPaiseInr(book.sellingPricePaise)}
                </span>
                {book.mrpPaise > book.sellingPricePaise && (
                  <span className="text-sm text-slate-400 line-through">MRP {formatPaiseInr(book.mrpPaise)}</span>
                )}
                {savingsPaise > 0 && (
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                    You save {formatPaiseInr(savingsPaise)}
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold flex items-center gap-1.5">
                {isBuyable ? (
                  <span className="text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> In Stock ({avail} available)
                  </span>
                ) : book.status === 'COMING_SOON' ? (
                  <span className="text-amber-700">Coming Soon</span>
                ) : (
                  <span className="text-red-600">Currently Out of Stock</span>
                )}
              </p>
            </div>

            {isBuyable && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold">Quantity:</span>
                  <div className="inline-flex items-center border border-slate-300 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2 hover:bg-slate-100"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="px-4 font-bold text-sm">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(avail, q + 1))}
                      className="p-2 hover:bg-slate-100"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Button
                    onClick={() => handleAdd(false)}
                    variant="outline"
                    className="flex-1 min-h-[44px] rounded-xl font-bold border-[#0F172A] text-[#0F172A]"
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" /> Add to Cart
                  </Button>
                  <Button
                    onClick={() => handleAdd(true)}
                    className="flex-1 min-h-[44px] rounded-xl font-bold bg-[#D62927] hover:bg-[#b8201e] text-white"
                  >
                    Buy Now
                  </Button>
                </div>
              </div>
            )}

            {book.samplePdfUrl && (
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <a href={book.samplePdfUrl} target="_blank" rel="noopener noreferrer">
                  <FileText className="h-4 w-4 mr-1.5 text-[#D62927]" /> Preview Sample Pages (PDF)
                </a>
              </Button>
            )}

            {shippingInfo && (
              <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 text-xs text-slate-700 space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-[#0F172A]">
                  <Truck className="h-3.5 w-3.5 text-[#D62927]" /> {shippingInfo.fulfilmentProviderLabel}
                </p>
                <p>{shippingInfo.shippingNote}</p>
              </div>
            )}
          </div>
        </div>

        {/* Specifications & Contents */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="md:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-lg text-[#0F172A]">About This Book</h2>
            <p className="text-sm text-slate-700 whitespace-pre-line">{book.description}</p>
            {book.tableOfContents && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <h3 className="font-bold text-base text-[#0F172A]">Table of Contents</h3>
                <p className="text-sm text-slate-700 whitespace-pre-line">{book.tableOfContents}</p>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 h-fit">
            <h2 className="font-bold text-base text-[#0F172A]">Book Specifications</h2>
            <dl className="divide-y divide-slate-100 text-xs">
              <div className="py-2 flex justify-between"><dt className="text-slate-500">Author / Publisher</dt><dd className="font-semibold">{book.authorOrPublisher || '—'}</dd></div>
              <div className="py-2 flex justify-between"><dt className="text-slate-500">Language</dt><dd className="font-semibold">{book.language}</dd></div>
              <div className="py-2 flex justify-between"><dt className="text-slate-500">Pages</dt><dd className="font-semibold">{book.pageCount || '—'}</dd></div>
              <div className="py-2 flex justify-between"><dt className="text-slate-500">Binding</dt><dd className="font-semibold">{book.bindingType || '—'}</dd></div>
              <div className="py-2 flex justify-between"><dt className="text-slate-500">Dimensions</dt><dd className="font-semibold">{book.dimensions || '—'}</dd></div>
              <div className="py-2 flex justify-between"><dt className="text-slate-500">Packed Weight</dt><dd className="font-semibold">{book.packedWeightGrams ? `${book.packedWeightGrams} g` : '—'}</dd></div>
              {book.isbn && <div className="py-2 flex justify-between"><dt className="text-slate-500">ISBN</dt><dd className="font-semibold">{book.isbn}</dd></div>}
            </dl>
          </div>
        </div>
      </main>
    </div>
  );
}
