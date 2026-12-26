"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Search,
  ShoppingCart,
  Sparkles,
  Tag,
  PackageCheck,
  Loader2,
  ArrowRight,
  Truck,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { addToBookCart, formatPaiseInr, getBookCart } from '@/lib/bookstore/cart';
import type { BookCategoryConfig, BookProduct } from '@/lib/bookstore/types';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type StoreLang = 'en' | 'ta' | 'hi';

const LABELS: Record<StoreLang, Record<string, string>> = {
  en: {
    brandSub: 'Official Printed Study Books',
    heroTitle: 'Anjalkaran Bookstore',
    heroSub: 'Printed departmental examination books, PYQ compilations, and model question banks delivered across India via India Post.',
    searchPlaceholder: 'Search by book title, exam, SKU, or topic...',
    featured: 'Featured Books',
    newReleases: 'New Releases',
    allBooks: 'All Books',
    addToCart: 'Add to Cart',
    viewDetails: 'View Details',
    outOfStock: 'Out of Stock',
    comingSoon: 'Coming Soon',
    cart: 'Cart',
    myOrders: 'My Orders',
    empty: 'No books match your selected filters right now.',
  },
  ta: {
    brandSub: 'அச்சிடப்பட்ட தேர்வுப் புத்தகங்கள்',
    heroTitle: 'அஞ்சல்காரன் புத்தகக் கடை',
    heroSub: 'அஞ்சல் துறை தேர்வுகளுக்கான அச்சிடப்பட்ட பாடப் புத்தகங்கள் மற்றும் மாதிரி வினாத் தொகுப்புகள்.',
    searchPlaceholder: 'புத்தகத்தின் பெயர், தேர்வு அல்லது SKU தேடவும்...',
    featured: 'சிறப்புப் புத்தகங்கள்',
    newReleases: 'புதிய வெளியீடுகள்',
    allBooks: 'அனைத்துப் புத்தகங்கள்',
    addToCart: 'கூடையில் சேர்',
    viewDetails: 'விவரம் பார்க்க',
    outOfStock: 'கையிருப்பு இல்லை',
    comingSoon: 'விரைவில் வருகிறது',
    cart: 'கூடை',
    myOrders: 'என் ஆர்டர்கள்',
    empty: 'தேர்ந்தெடுத்த வடிகட்டிகளுக்குப் பொருந்தும் புத்தகங்கள் இல்லை.',
  },
  hi: {
    brandSub: 'मुद्रित परीक्षा तैयारी पुस्तकें',
    heroTitle: 'अंजलकरन बुकस्टोर',
    heroSub: 'डाक विभाग की विभागीय परीक्षाओं के लिए मुद्रित पुस्तकें, पिछले वर्ष के प्रश्न पत्र और मॉडल प्रश्न बैंक।',
    searchPlaceholder: 'पुस्तक का नाम, परीक्षा या SKU खोजें...',
    featured: 'प्रमुख पुस्तकें',
    newReleases: 'नए प्रकाशन',
    allBooks: 'सभी पुस्तकें',
    addToCart: 'कार्ट में जोड़ें',
    viewDetails: 'विवरण देखें',
    outOfStock: 'स्टॉक समाप्त',
    comingSoon: 'जल्द आ रहा है',
    cart: 'कार्ट',
    myOrders: 'मेरे ऑर्डर',
    empty: 'चयनित फ़िल्टर से मेल खाने वाली कोई पुस्तक नहीं मिली।',
  },
};

export default function BookstorePage() {
  const { toast } = useToast();
  const [lang, setLang] = useState<StoreLang>('en');
  const t = LABELS[lang];

  const [books, setBooks] = useState<(BookProduct & { availableStock?: number })[]>([]);
  const [categories, setCategories] = useState<BookCategoryConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [cartCount, setCartCount] = useState(0);
  const [bookSalesOpen, setBookSalesOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [languageFilter, setLanguageFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [priceFilter, setPriceFilter] = useState('ALL');

  const syncCartCount = () => {
    setCartCount(getBookCart().reduce((s, i) => s + i.quantity, 0));
  };

  useEffect(() => {
    syncCartCount();
    window.addEventListener('anjalkaran-cart-updated', syncCartCount);
    return () => window.removeEventListener('anjalkaran-cart-updated', syncCartCount);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/bookstore/books').then((r) => r.json()),
      fetch('/api/launch-controls').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([data, lc]) => {
        if (!active) return;
        setBooks(Array.isArray(data.books) ? data.books : []);
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        const salesVals = Object.values(lc?.controls?.printedBookSales || {});
        setBookSalesOpen(salesVals.includes('OPEN'));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      if (selectedCategory !== 'ALL' && !(b.categories || []).includes(selectedCategory)) return false;
      if (languageFilter !== 'ALL' && b.language !== languageFilter) return false;
      if (availabilityFilter === 'IN_STOCK' && (b.status !== 'PUBLISHED' || (b.availableStock ?? b.stockQuantity) <= 0)) return false;
      if (availabilityFilter === 'COMING_SOON' && b.status !== 'COMING_SOON') return false;
      if (priceFilter === 'UNDER_300' && b.sellingPricePaise > 30000) return false;
      if (priceFilter === '300_600' && (b.sellingPricePaise < 30000 || b.sellingPricePaise > 60000)) return false;
      if (priceFilter === 'ABOVE_600' && b.sellingPricePaise <= 60000) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          b.title.toLowerCase().includes(q) ||
          (b.subtitle || '').toLowerCase().includes(q) ||
          b.sku.toLowerCase().includes(q) ||
          (b.authorOrPublisher || '').toLowerCase().includes(q) ||
          (b.examCategories || []).join(' ').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [books, selectedCategory, languageFilter, availabilityFilter, priceFilter, search]);

  const featuredBooks = useMemo(() => books.filter((b) => b.isFeatured).slice(0, 4), [books]);
  const newReleases = useMemo(() => books.filter((b) => b.isNewRelease).slice(0, 4), [books]);

  const handleQuickAdd = (book: BookProduct & { availableStock?: number }) => {
    const stock = book.availableStock ?? book.stockQuantity ?? 0;
    if (book.status !== 'PUBLISHED' || stock <= 0) return;
    addToBookCart({
      bookId: book.id,
      sku: book.sku,
      title: book.title,
      edition: book.edition,
      language: book.language,
      unitPricePaise: book.sellingPricePaise,
      mrpPaise: book.mrpPaise,
      quantity: 1,
      frontCoverUrl: book.frontCoverUrl,
      maxStock: stock,
    });
    toast({ title: 'Added to Cart', description: `${book.title} added to your shopping cart.` });
  };

  const renderBookCard = (book: BookProduct & { availableStock?: number }) => {
    const avail = book.availableStock ?? book.stockQuantity ?? 0;
    const isBuyable = book.status === 'PUBLISHED' && avail > 0;
    const savingsPaise = Math.max(0, (book.mrpPaise || 0) - (book.sellingPricePaise || 0));

    return (
      <div
        key={book.id}
        className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
      >
        <Link href={`/bookstore/${book.id}`} className="block">
          <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden flex items-center justify-center">
            {book.frontCoverUrl ? (
              <img src={book.frontCoverUrl} alt={book.title} className="h-full w-full object-cover" />
            ) : (
              <BookOpen className="h-12 w-12 text-slate-300" />
            )}
            <span className="absolute top-2.5 left-2.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#0F172A] text-white">
              {book.language}
            </span>
            {book.status === 'COMING_SOON' && (
              <span className="absolute top-2.5 right-2.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8B529] text-[#0F172A]">
                {t.comingSoon}
              </span>
            )}
            {(book.status === 'OUT_OF_STOCK' || (book.status === 'PUBLISHED' && avail <= 0)) && (
              <span className="absolute top-2.5 right-2.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-red-100 text-red-700">
                {t.outOfStock}
              </span>
            )}
          </div>
          <div className="p-4 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#D62927]">
              {(book.examCategories || []).join(' • ') || 'Departmental Exam'}
            </p>
            <h3 className="font-bold text-[#0F172A] text-sm sm:text-base line-clamp-2 leading-snug">
              {book.title}
            </h3>
            {book.edition && <p className="text-xs text-slate-500">{book.edition}</p>}
          </div>
        </Link>

        <div className="px-4 pb-4 space-y-3">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-lg font-extrabold text-[#0F172A]">
              {formatPaiseInr(book.sellingPricePaise)}
            </span>
            {book.mrpPaise > book.sellingPricePaise && (
              <span className="text-xs text-slate-400 line-through">{formatPaiseInr(book.mrpPaise)}</span>
            )}
            {savingsPaise > 0 && (
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                Save {formatPaiseInr(savingsPaise)}
              </span>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              size="sm"
              className={cn(
                'flex-1 rounded-xl font-semibold min-h-[40px]',
                isBuyable && bookSalesOpen ? 'bg-[#D62927] hover:bg-[#b8201e] text-white' : 'bg-slate-200 text-slate-600'
              )}
              disabled={!isBuyable || !bookSalesOpen}
              onClick={() => handleQuickAdd(book)}
            >
              {!bookSalesOpen ? t.comingSoon : isBuyable ? t.addToCart : book.status === 'COMING_SOON' ? t.comingSoon : t.outOfStock}
            </Button>
            <Button asChild size="sm" variant="outline" className="rounded-xl min-h-[40px]">
              <Link href={`/bookstore/${book.id}`}>{t.viewDetails}</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="shrink-0">
              <Logo height={34} width={128} />
            </Link>
            <nav className="hidden md:flex items-center gap-4 text-sm font-semibold text-slate-600">
              <Link href="/" className="hover:text-[#0F172A]">Home</Link>
              <Link href="/dashboard/upgrade" className="hover:text-[#0F172A]">Courses</Link>
              <Link href="/bookstore" className="text-[#D62927]">Bookstore</Link>
              <Link href="/dashboard/orders" className="hover:text-[#0F172A]">{t.myOrders}</Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-[#F8FAFC]">
              {(['en', 'ta', 'hi'] as StoreLang[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  className={cn(
                    'px-2 py-1 text-xs font-semibold rounded-md',
                    lang === l ? 'bg-[#0F172A] text-white' : 'text-slate-600'
                  )}
                >
                  {l === 'en' ? 'EN' : l === 'ta' ? 'தமிழ்' : 'हिन्दी'}
                </button>
              ))}
            </div>

            <Button asChild variant="outline" size="sm" className="rounded-xl relative">
              <Link href="/bookstore/checkout">
                <ShoppingCart className="h-4 w-4 mr-1.5" />
                <span>{t.cart}</span>
                {cartCount > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-[#D62927] text-white text-[11px] font-bold">
                    {cartCount}
                  </span>
                )}
              </Link>
            </Button>

            <Button asChild size="sm" className="bg-[#0F172A] text-white rounded-xl hidden sm:inline-flex">
              <Link href="/auth/login?redirect=/bookstore">Login</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-[#0F172A] text-white py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E8B529]">
              <Truck className="h-3.5 w-3.5" /> {t.brandSub}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold">{t.heroTitle}</h1>
            <p className="text-sm text-slate-300">{t.heroSub}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild className="bg-[#D62927] hover:bg-[#b8201e] text-white rounded-xl font-semibold">
              <Link href="/book-request">
                Register Your Interest (Free)
              </Link>
            </Button>
            <Button asChild variant="secondary" className="rounded-xl font-semibold">
              <Link href="/dashboard/orders">
                <PackageCheck className="h-4 w-4 mr-1.5" /> {t.myOrders}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto w-full px-4 py-6 space-y-8 flex-1">
        {/* Search & Filters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="pl-9"
              />
            </div>
            <select
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
              aria-label="Filter by Language"
            >
              <option value="ALL">All Languages</option>
              <option value="English">English</option>
              <option value="Tamil">Tamil</option>
              <option value="Hindi">Hindi</option>
              <option value="Multilingual">Multilingual</option>
            </select>
            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
              aria-label="Filter by Price"
            >
              <option value="ALL">All Prices</option>
              <option value="UNDER_300">Under ₹300</option>
              <option value="300_600">₹300 – ₹600</option>
              <option value="ABOVE_600">Above ₹600</option>
            </select>
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
              aria-label="Filter by Availability"
            >
              <option value="ALL">All Availability</option>
              <option value="IN_STOCK">In Stock Only</option>
              <option value="COMING_SOON">Coming Soon</option>
            </select>
          </div>

          {/* Categories Pills */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-semibold transition-colors',
                selectedCategory === 'ALL' ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              )}
            >
              All Categories
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(c.name)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-semibold transition-colors',
                  selectedCategory === c.name
                    ? 'bg-[#D62927] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin mr-2" /> Loading Anjalkaran Bookstore...
          </div>
        ) : (
          <>
            {featuredBooks.length > 0 && selectedCategory === 'ALL' && !search && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[#E8B529]" /> {t.featured}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {featuredBooks.map(renderBookCard)}
                </div>
              </section>
            )}

            {newReleases.length > 0 && selectedCategory === 'ALL' && !search && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                  <Tag className="h-5 w-5 text-[#D62927]" /> {t.newReleases}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {newReleases.map(renderBookCard)}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  {t.allBooks} ({filteredBooks.length})
                </h2>
                {cartCount > 0 && (
                  <Button asChild size="sm" className="bg-[#D62927] text-white rounded-xl">
                    <Link href="/bookstore/checkout">
                      Proceed to Checkout <ArrowRight className="h-4 w-4 ml-1" />
                    </Link>
                  </Button>
                )}
              </div>

              {filteredBooks.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center space-y-2">
                  <BookOpen className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-700">{t.empty}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {filteredBooks.map(renderBookCard)}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
