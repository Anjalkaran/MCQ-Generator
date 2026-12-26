"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Plus,
  Package,
  Truck,
  Tag,
  Settings,
  Download,
  Printer,
  Edit3,
  Trash2,
  AlertTriangle,
  Loader2,
  Search,
  BarChart3,
} from 'lucide-react';
import { getFirebaseAuth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { formatPaiseInr } from '@/lib/bookstore/cart';
import type {
  BookCategoryConfig,
  BookFulfilmentStatus,
  BookOffer,
  BookOrder,
  BookProduct,
  BookStatus,
  ShippingConfig,
} from '@/lib/bookstore/types';
import { cn } from '@/lib/utils';

type AdminBookTab = 'dashboard' | 'catalogue' | 'orders' | 'interest' | 'offers' | 'settings';

export function BookstoreManagement() {
  const { toast } = useToast();
  const [tab, setTab] = useState<AdminBookTab>('dashboard');
  const [loading, setLoading] = useState(true);

  const [books, setBooks] = useState<BookProduct[]>([]);
  const [orders, setOrders] = useState<BookOrder[]>([]);
  const [offers, setOffers] = useState<BookOffer[]>([]);
  const [categories, setCategories] = useState<BookCategoryConfig[]>([]);
  const [shipping, setShipping] = useState<ShippingConfig | null>(null);
  const [metrics, setMetrics] = useState<any>(null);
  const [interestRequests, setInterestRequests] = useState<any[]>([]);
  const [interestMetrics, setInterestMetrics] = useState<any>(null);
  const [demandMatrix, setDemandMatrix] = useState<any[]>([]);
  const [interestCampaigns, setInterestCampaigns] = useState<{ MTS: boolean; POSTMAN: boolean; PA: boolean }>({ MTS: true, POSTMAN: true, PA: true });
  const [interestSearch, setInterestSearch] = useState('');
  const [interestExamFilter, setInterestExamFilter] = useState('ALL');

  // Book Form State
  const [showBookForm, setShowBookForm] = useState(false);
  const [savingBook, setSavingBook] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [bookForm, setBookForm] = useState<any>({
    title: '',
    subtitle: '',
    sku: '',
    categories: ['Postal Knowledge'],
    examCategories: ['MTS', 'POSTMAN', 'PA'],
    language: 'English',
    authorOrPublisher: 'Anjalkaran Academy',
    edition: '',
    publicationYear: '',
    pageCount: '',
    dimensions: '',
    bindingType: 'Paperback',
    isbn: '',
    packedWeightGrams: '450',
    description: '',
    tableOfContents: '',
    frontCoverKey: '',
    backCoverKey: '',
    samplePdfKey: '',
    mrpInr: '',
    sellingPriceInr: '',
    stockQuantity: '0',
    lowStockThreshold: '5',
    status: 'DRAFT' as BookStatus,
    isFeatured: false,
    isNewRelease: false,
  });

  // Order Filters & Dispatch Modal
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [dispatchOrder, setDispatchOrder] = useState<BookOrder | null>(null);
  const [dispatchForm, setDispatchForm] = useState({
    shippingProvider: 'India Post',
    trackingNumber: '',
    dispatchDate: new Date().toISOString().slice(0, 10),
    trackingUrl: '',
    deliveryNotes: '',
  });
  const [packingSlipOrder, setPackingSlipOrder] = useState<BookOrder | null>(null);

  // Offer & Category Forms
  const [newCategoryName, setNewCategoryName] = useState('');
  const [offerForm, setOfferForm] = useState({
    code: '',
    discountType: 'fixed' as 'fixed' | 'percentage',
    discountValue: '50',
    minOrderInr: '0',
    maxDiscountInr: '',
    usageLimit: '100',
    expiresAt: '',
  });

  const getToken = async () => {
    const token = await getFirebaseAuth()?.currentUser?.getIdToken();
    if (!token) throw new Error('Administrator session expired.');
    return token;
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const [booksRes, ordersRes, cfgRes, intRes] = await Promise.all([
        fetch('/api/bookstore/books?admin=1', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/bookstore/admin/orders', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/bookstore/admin/config', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/bookstore/admin/interest', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const booksData = await booksRes.json();
      const ordersData = await ordersRes.json();
      const cfgData = await cfgRes.json();
      const intData = await intRes.json().catch(() => ({}));
      setBooks(Array.isArray(booksData.books) ? booksData.books : []);
      setOrders(Array.isArray(ordersData.orders) ? ordersData.orders : []);
      setMetrics(cfgData.metrics || null);
      setShipping(cfgData.shippingConfig || null);
      setOffers(Array.isArray(cfgData.offers) ? cfgData.offers : []);
      setCategories(Array.isArray(cfgData.categories) ? cfgData.categories : []);
      setInterestRequests(Array.isArray(intData.requests) ? intData.requests : []);
      setInterestMetrics(intData.metrics || null);
      setDemandMatrix(Array.isArray(intData.demandMatrix) ? intData.demandMatrix : []);
      if (intData.campaigns) setInterestCampaigns(intData.campaigns);
    } catch (e: any) {
      toast({ title: 'Load failed', description: e?.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAssetUpload = async (field: 'frontCoverKey' | 'backCoverKey' | 'samplePdfKey', file?: File | null) => {
    if (!file) return;
    try {
      const token = await getToken();
      const assetType = field === 'samplePdfKey' ? 'sample_pdf' : 'cover';
      const urlRes = await fetch('/api/bookstore/upload-asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          assetType,
          fileName: file.name,
          contentType: file.type,
          fileSizeBytes: file.size,
          sku: bookForm.sku || 'BOOK',
        }),
      });
      const urlData = await urlRes.json();
      if (!urlRes.ok || !urlData.uploadURL) throw new Error(urlData.error || 'Upload URL failed.');

      const putRes = await fetch(urlData.uploadURL, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
      });
      if (!putRes.ok) throw new Error(`R2 upload failed (${putRes.status}).`);

      setBookForm((prev: any) => ({ ...prev, [field]: urlData.objectKey }));
      toast({ title: 'Asset Uploaded', description: `${file.name} uploaded to R2.` });
    } catch (e: any) {
      toast({ title: 'Upload failed', description: e?.message, variant: 'destructive' });
    }
  };

  const handleSaveBook = async () => {
    if (!bookForm.title.trim() || !bookForm.sku.trim()) {
      toast({ title: 'Title & SKU Required', variant: 'destructive' });
      return;
    }
    setSavingBook(true);
    try {
      const token = await getToken();
      const payload = {
        id: editingBookId || undefined,
        title: bookForm.title,
        subtitle: bookForm.subtitle,
        sku: bookForm.sku,
        categories: bookForm.categories,
        examCategories: bookForm.examCategories,
        language: bookForm.language,
        authorOrPublisher: bookForm.authorOrPublisher,
        edition: bookForm.edition,
        publicationYear: bookForm.publicationYear ? Number(bookForm.publicationYear) : null,
        pageCount: bookForm.pageCount ? Number(bookForm.pageCount) : null,
        dimensions: bookForm.dimensions,
        bindingType: bookForm.bindingType,
        isbn: bookForm.isbn,
        packedWeightGrams: Number(bookForm.packedWeightGrams || 0),
        description: bookForm.description,
        tableOfContents: bookForm.tableOfContents,
        frontCoverKey: bookForm.frontCoverKey,
        backCoverKey: bookForm.backCoverKey,
        samplePdfKey: bookForm.samplePdfKey,
        mrpPaise: Math.round(Number(bookForm.mrpInr || 0) * 100),
        sellingPricePaise: Math.round(Number(bookForm.sellingPriceInr || 0) * 100),
        stockQuantity: Math.floor(Number(bookForm.stockQuantity || 0)),
        lowStockThreshold: Math.floor(Number(bookForm.lowStockThreshold || 5)),
        status: bookForm.status,
        isFeatured: bookForm.isFeatured,
        isNewRelease: bookForm.isNewRelease,
      };
      const res = await fetch('/api/bookstore/admin/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save book.');
      toast({ title: 'Book Saved', description: `${data.book.title} (${data.book.status})` });
      setShowBookForm(false);
      setEditingBookId(null);
      await loadAll();
    } catch (e: any) {
      toast({ title: 'Save failed', description: e?.message, variant: 'destructive' });
    } finally {
      setSavingBookId(false);
    }
  };

  const handleUpdateOrderStatus = async (orderRef: string, fulfilmentStatus: BookFulfilmentStatus) => {
    try {
      const token = await getToken();
      const res = await fetch('/api/bookstore/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ orderRef, fulfilmentStatus }),
      });
      if (!res.ok) throw new Error('Update failed.');
      toast({ title: `Order ${orderRef} updated to ${fulfilmentStatus}` });
      await loadAll();
    } catch (e: any) {
      toast({ title: 'Update failed', description: e?.message, variant: 'destructive' });
    }
  };

  const handleSaveDispatch = async () => {
    if (!dispatchOrder) return;
    try {
      const token = await getToken();
      const res = await fetch('/api/bookstore/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          orderRef: dispatchOrder.orderRef,
          dispatchDetails: dispatchForm,
        }),
      });
      if (!res.ok) throw new Error('Dispatch update failed.');
      toast({ title: 'Dispatch & Tracking Saved', description: `Order ${dispatchOrder.orderRef} marked DISPATCHED.` });
      setDispatchOrder(null);
      await loadAll();
    } catch (e: any) {
      toast({ title: 'Dispatch failed', description: e?.message, variant: 'destructive' });
    }
  };

  const downloadCsv = async (type: 'orders' | 'inventory' | 'interest' | 'demand') => {
    const token = await getToken();
    const url =
      type === 'orders'
        ? '/api/bookstore/admin/orders?format=csv'
        : type === 'interest'
        ? '/api/bookstore/admin/interest?format=csv'
        : type === 'demand'
        ? '/api/bookstore/admin/interest?format=demand_csv'
        : '/api/bookstore/admin/config?csv=inventory';
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = `anjalkaran-bookstore-${type}.csv`;
    a.click();
    URL.revokeObjectURL(href);
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatusFilter !== 'ALL' && o.fulfilmentStatus !== orderStatusFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        return (
          o.orderRef.toLowerCase().includes(q) ||
          (o.deliveryAddress?.name || '').toLowerCase().includes(q) ||
          (o.deliveryAddress?.pinCode || '').includes(q)
        );
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading Bookstore Management...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {([
            { id: 'dashboard', label: 'Dashboard & Reports', icon: BarChart3 },
            { id: 'catalogue', label: `Catalogue & Inventory (${books.length})`, icon: BookOpen },
            { id: 'orders', label: `Orders & Dispatch (${orders.length})`, icon: Truck },
            { id: 'interest', label: `Book Interest (${interestRequests.length})`, icon: Package },
            { id: 'offers', label: `Offers (${offers.length})`, icon: Tag },
            { id: 'settings', label: 'Shipping & Categories', icon: Settings },
          ] as const).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors',
                  tab === item.id ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => downloadCsv('orders')}>
            <Download className="h-3.5 w-3.5 mr-1" /> Orders CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => downloadCsv('inventory')}>
            <Download className="h-3.5 w-3.5 mr-1" /> Inventory CSV
          </Button>
        </div>
      </div>

      {/* TAB 1: DASHBOARD */}
      {tab === 'dashboard' && metrics && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Total Orders', value: metrics.totalOrders },
              { label: 'Paid Orders', value: metrics.paidOrders },
              { label: 'Awaiting Packing', value: metrics.awaitingPacking },
              { label: 'Awaiting Dispatch', value: metrics.awaitingDispatch },
              { label: 'Dispatched / Delivered', value: `${metrics.dispatchedOrders} / ${metrics.deliveredOrders}` },
              { label: 'Book Sales Revenue', value: formatPaiseInr(metrics.totalBookRevenuePaise) },
              { label: 'Shipping Collected', value: formatPaiseInr(metrics.totalShippingCollectedPaise) },
              { label: 'Refund Amounts', value: formatPaiseInr(metrics.totalRefundedPaise) },
              { label: 'Total SKUs', value: metrics.totalSkus },
              { label: 'Total Stock Units', value: metrics.totalStockUnits },
            ].map((stat) => (
              <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">{stat.label}</p>
                <p className="text-lg font-extrabold text-[#0F172A] mt-0.5">{stat.value}</p>
              </div>
            ))}
          </div>

          {Array.isArray(metrics.lowStockBooks) && metrics.lowStockBooks.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
              <p className="text-sm font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" /> Low-Stock Alerts ({metrics.lowStockBooks.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {metrics.lowStockBooks.map((b: BookProduct) => (
                  <div key={b.id} className="bg-white rounded-lg p-2.5 border border-amber-200 flex justify-between">
                    <span className="font-semibold">{b.title} ({b.sku})</span>
                    <span className="text-red-600 font-bold">{b.stockQuantity} left</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CATALOGUE & INVENTORY */}
      {tab === 'catalogue' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-base">Book Products &amp; Inventory</h3>
            <Button
              onClick={() => {
                setEditingBookId(null);
                setShowBookForm((v) => !v);
              }}
              className="bg-[#D62927] hover:bg-[#b8201e] text-white"
              size="sm"
            >
              <Plus className="h-4 w-4 mr-1" /> {showBookForm ? 'Close Form' : 'Add New Book'}
            </Button>
          </div>

          {showBookForm && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h4 className="font-bold text-sm">{editingBookId ? 'Edit Book Product' : 'Add New Book (Defaults to DRAFT)'}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                <Input placeholder="Book Title *" value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} />
                <Input placeholder="Subtitle (Optional)" value={bookForm.subtitle} onChange={(e) => setBookForm({ ...bookForm, subtitle: e.target.value })} />
                <Input placeholder="Product SKU * (e.g. AKB-MTS-01)" value={bookForm.sku} onChange={(e) => setBookForm({ ...bookForm, sku: e.target.value.toUpperCase() })} />
                <Input placeholder="Author / Publisher" value={bookForm.authorOrPublisher} onChange={(e) => setBookForm({ ...bookForm, authorOrPublisher: e.target.value })} />
                <Input placeholder="Edition (e.g. 2026 Revised Edition)" value={bookForm.edition} onChange={(e) => setBookForm({ ...bookForm, edition: e.target.value })} />
                <Input placeholder="Publication Year (e.g. 2026)" type="number" value={bookForm.publicationYear} onChange={(e) => setBookForm({ ...bookForm, publicationYear: e.target.value })} />
                <Input placeholder="Pages (e.g. 420)" type="number" value={bookForm.pageCount} onChange={(e) => setBookForm({ ...bookForm, pageCount: e.target.value })} />
                <Input placeholder="Dimensions (e.g. 24 x 18 cm)" value={bookForm.dimensions} onChange={(e) => setBookForm({ ...bookForm, dimensions: e.target.value })} />
                <Input placeholder="Binding (e.g. Paperback)" value={bookForm.bindingType} onChange={(e) => setBookForm({ ...bookForm, bindingType: e.target.value })} />
                <Input placeholder="ISBN (Optional)" value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} />
                <Input placeholder="Packed Weight (grams)" type="number" value={bookForm.packedWeightGrams} onChange={(e) => setBookForm({ ...bookForm, packedWeightGrams: e.target.value })} />
                <select
                  value={bookForm.language}
                  onChange={(e) => setBookForm({ ...bookForm, language: e.target.value })}
                  className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
                >
                  <option value="English">English</option>
                  <option value="Tamil">Tamil</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Multilingual">Multilingual</option>
                </select>
                <Input placeholder="MRP (INR) *" type="number" value={bookForm.mrpInr} onChange={(e) => setBookForm({ ...bookForm, mrpInr: e.target.value })} />
                <Input placeholder="Selling Price (INR) *" type="number" value={bookForm.sellingPriceInr} onChange={(e) => setBookForm({ ...bookForm, sellingPriceInr: e.target.value })} />
                <Input placeholder="Available Stock *" type="number" value={bookForm.stockQuantity} onChange={(e) => setBookForm({ ...bookForm, stockQuantity: e.target.value })} />
                <Input placeholder="Low-Stock Threshold" type="number" value={bookForm.lowStockThreshold} onChange={(e) => setBookForm({ ...bookForm, lowStockThreshold: e.target.value })} />
                <select
                  value={bookForm.status}
                  onChange={(e) => setBookForm({ ...bookForm, status: e.target.value })}
                  className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="COMING_SOON">Coming Soon</option>
                  <option value="OUT_OF_STOCK">Out of Stock</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Textarea rows={3} placeholder="Book Description" value={bookForm.description} onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })} />
                <Textarea rows={3} placeholder="Table of Contents" value={bookForm.tableOfContents} onChange={(e) => setBookForm({ ...bookForm, tableOfContents: e.target.value })} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="border rounded-lg p-2.5 space-y-1">
                  <p className="font-semibold">Front Cover Image</p>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleAssetUpload('frontCoverKey', e.target.files?.[0])} />
                  {bookForm.frontCoverKey && <p className="text-emerald-700 truncate">Uploaded: {bookForm.frontCoverKey}</p>}
                </div>
                <div className="border rounded-lg p-2.5 space-y-1">
                  <p className="font-semibold">Back Cover Image</p>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleAssetUpload('backCoverKey', e.target.files?.[0])} />
                  {bookForm.backCoverKey && <p className="text-emerald-700 truncate">Uploaded: {bookForm.backCoverKey}</p>}
                </div>
                <div className="border rounded-lg p-2.5 space-y-1">
                  <p className="font-semibold">Sample Pages PDF (Optional)</p>
                  <input type="file" accept="application/pdf" onChange={(e) => handleAssetUpload('samplePdfKey', e.target.files?.[0])} />
                  {bookForm.samplePdfKey && <p className="text-emerald-700 truncate">Uploaded: {bookForm.samplePdfKey}</p>}
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={bookForm.isFeatured} onChange={(e) => setBookForm({ ...bookForm, isFeatured: e.target.checked })} /> Featured Book
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={bookForm.isNewRelease} onChange={(e) => setBookForm({ ...bookForm, isNewRelease: e.target.checked })} /> New Release
                </label>
              </div>

              <Button onClick={handleSaveBook} disabled={savingBook} className="bg-[#0F172A] text-white">
                {savingBook ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
                Save Book Product
              </Button>
            </div>
          )}

          <div className="space-y-2.5">
            {books.map((b) => (
              <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100">{b.status}</span>
                    <span className="text-xs font-mono text-slate-500">{b.sku}</span>
                    <span className="text-xs text-slate-500">{b.language}</span>
                  </div>
                  <p className="font-bold text-sm text-[#0F172A]">{b.title}</p>
                  <p className="text-xs text-slate-600">
                    Price: {formatPaiseInr(b.sellingPricePaise)} (MRP {formatPaiseInr(b.mrpPaise)}) • Stock: {b.stockQuantity} (Reserved: {b.reservedQuantity || 0})
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingBookId(b.id);
                      setBookForm({
                        ...b,
                        mrpInr: String((b.mrpPaise || 0) / 100),
                        sellingPriceInr: String((b.sellingPricePaise || 0) / 100),
                        stockQuantity: String(b.stockQuantity || 0),
                        lowStockThreshold: String(b.lowStockThreshold || 5),
                        packedWeightGrams: String(b.packedWeightGrams || 0),
                        publicationYear: b.publicationYear ? String(b.publicationYear) : '',
                        pageCount: b.pageCount ? String(b.pageCount) : '',
                      });
                      setShowBookForm(true);
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5 mr-1" /> Edit
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ORDERS & DISPATCH */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <Input value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder="Search order ref, customer, PIN..." className="pl-9" />
            </div>
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
            >
              <option value="ALL">All Fulfilment Statuses</option>
              <option value="AWAITING_PROCESSING">Awaiting Processing</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PACKED">Packed</option>
              <option value="DISPATCHED">Dispatched</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="space-y-3">
            {filteredOrders.map((o) => (
              <div key={o.orderRef} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <p className="font-mono font-bold text-sm">{o.orderRef}</p>
                    <p className="text-xs text-slate-600">
                      {o.deliveryAddress?.name} • {o.deliveryAddress?.mobile} • PIN {o.deliveryAddress?.pinCode}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100">Pay: {o.paymentStatus}</span>
                    <select
                      value={o.fulfilmentStatus}
                      onChange={(e) => handleUpdateOrderStatus(o.orderRef, e.target.value as BookFulfilmentStatus)}
                      className="h-8 rounded border border-slate-200 px-2 text-xs bg-white font-semibold"
                    >
                      <option value="AWAITING_PROCESSING">Awaiting Processing</option>
                      <option value="CONFIRMED">Confirmed</option>
                      <option value="PACKED">Packed</option>
                      <option value="DISPATCHED">Dispatched</option>
                      <option value="DELIVERED">Delivered</option>
                      <option value="CANCELLED">Cancelled</option>
                      <option value="RETURN_REQUESTED">Return Requested</option>
                      <option value="RETURNED">Returned</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                  <span>{o.items?.length || 0} item(s) • Total: <strong>{formatPaiseInr(o.totalAmountPaise)}</strong></span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setPackingSlipOrder(o)}>
                      <Printer className="h-3.5 w-3.5 mr-1" /> Packing Slip / Label
                    </Button>
                    <Button
                      size="sm"
                      className="bg-[#0F172A] text-white"
                      onClick={() => {
                        setDispatchOrder(o);
                        setDispatchForm({
                          shippingProvider: o.dispatchDetails?.shippingProvider || 'India Post',
                          trackingNumber: o.dispatchDetails?.trackingNumber || '',
                          dispatchDate: o.dispatchDetails?.dispatchDate || new Date().toISOString().slice(0, 10),
                          trackingUrl: o.dispatchDetails?.trackingUrl || '',
                          deliveryNotes: o.dispatchDetails?.deliveryNotes || '',
                        });
                      }}
                    >
                      <Truck className="h-3.5 w-3.5 mr-1" /> Dispatch &amp; Tracking
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3B: BOOK INTEREST REQUESTS */}
      {tab === 'interest' && (
        <div className="space-y-4">
          {interestMetrics && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Unique Interested Customers', value: interestMetrics.totalUniqueCustomers },
                { label: 'GDS to MTS Requests', value: interestMetrics.mtsCount },
                { label: 'Postman / MG Requests', value: interestMetrics.postmanCount },
                { label: 'PA / SA Requests', value: interestMetrics.paCount },
                { label: 'Total Book Requests', value: interestMetrics.totalBookRequests },
                { label: 'Today / Last 7 Days', value: `${interestMetrics.dailyCount} / ${interestMetrics.weeklyCount}` },
              ].map((s) => (
                <div key={s.label} className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">{s.label}</p>
                  <p className="text-lg font-extrabold text-[#0F172A] mt-0.5">{s.value}</p>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="font-bold text-[#0F172A]">Campaigns Enabled:</span>
              {(['MTS', 'POSTMAN', 'PA'] as const).map((code) => (
                <label key={code} className="flex items-center gap-1.5 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={interestCampaigns[code]}
                    onChange={async (e) => {
                      const next = { ...interestCampaigns, [code]: e.target.checked };
                      setInterestCampaigns(next);
                      const token = await getToken();
                      await fetch('/api/bookstore/admin/interest', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                        body: JSON.stringify({ campaigns: next }),
                      });
                      toast({ title: `${code} campaign ${e.target.checked ? 'enabled' : 'disabled'}` });
                    }}
                  />
                  {code}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => downloadCsv('demand')}>
                <Download className="h-3.5 w-3.5 mr-1" /> Demand Summary CSV
              </Button>
              <Button size="sm" variant="outline" onClick={() => downloadCsv('interest')}>
                <Download className="h-3.5 w-3.5 mr-1" /> Customer Responses CSV
              </Button>
            </div>
          </div>

          {demandMatrix.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 overflow-x-auto space-y-2">
              <h4 className="font-bold text-sm text-[#0F172A]">Printing Demand Report (9 Planned Books)</h4>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2 pr-3">Examination</th>
                    <th className="py-2 pr-3">Book Type</th>
                    <th className="py-2 px-2 text-right">English</th>
                    <th className="py-2 px-2 text-right">Tamil</th>
                    <th className="py-2 px-2 text-right">Hindi</th>
                    <th className="py-2 px-2 text-right">Not Interested</th>
                    <th className="py-2 pl-2 text-right">Total Interested</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {demandMatrix.map((row) => (
                    <tr key={row.key}>
                      <td className="py-2 pr-3 font-semibold text-[#0F172A]">{row.examLabel}</td>
                      <td className="py-2 pr-3 text-slate-700">{row.bookLabel}</td>
                      <td className="py-2 px-2 text-right font-semibold">{row.english}</td>
                      <td className="py-2 px-2 text-right font-semibold">{row.tamil}</td>
                      <td className="py-2 px-2 text-right font-semibold">{row.hindi}</td>
                      <td className="py-2 px-2 text-right text-slate-500">{row.notInterested}</td>
                      <td className="py-2 pl-2 text-right font-extrabold text-[#D62927]">{row.totalInterested}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <Input value={interestSearch} onChange={(e) => setInterestSearch(e.target.value)} placeholder="Search by customer name or mobile..." className="pl-9" />
            </div>
            <select
              value={interestExamFilter}
              onChange={(e) => setInterestExamFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
            >
              <option value="ALL">All Exams</option>
              <option value="MTS">GDS to MTS</option>
              <option value="POSTMAN">Postman / Mail Guard</option>
              <option value="PA">PA / SA</option>
            </select>
          </div>

          <div className="space-y-2">
            {interestRequests
              .filter((r) => {
                if (interestExamFilter !== 'ALL' && !(r.selectedBooks || []).includes(interestExamFilter)) return false;
                if (interestSearch.trim()) {
                  const q = interestSearch.toLowerCase();
                  return (
                    String(r.fullName || '').toLowerCase().includes(q) ||
                    String(r.mobile || '').includes(q)
                  );
                }
                return true;
              })
              .map((r) => (
                <div key={r.mobile || r.id} className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-bold text-sm text-[#0F172A]">{r.fullName} — <span className="font-mono">{r.mobile}</span></p>
                    <p className="text-slate-600">
                      Books: <strong>{(r.selectedBooks || []).join(', ')}</strong> • Registered: {r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN') : '—'}
                    </p>
                  </div>
                  <select
                    value={r.contactStatus || 'PENDING'}
                    onChange={async (e) => {
                      const nextStatus = e.target.value;
                      const token = await getToken();
                      await fetch('/api/bookstore/admin/interest', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                        body: JSON.stringify({ mobile: r.mobile || r.id, contactStatus: nextStatus }),
                      });
                      setInterestRequests((prev) =>
                        prev.map((x) => ((x.mobile || x.id) === (r.mobile || r.id) ? { ...x, contactStatus: nextStatus } : x))
                      );
                      toast({ title: `Updated status to ${nextStatus}` });
                    }}
                    className="h-8 rounded border border-slate-200 px-2 text-xs bg-white font-semibold"
                  >
                    <option value="PENDING">Pending</option>
                    <option value="NOTIFIED">Notified</option>
                    <option value="CONVERTED">Converted</option>
                  </select>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 4: OFFERS */}
      {tab === 'offers' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="font-bold text-base">Create Bookstore Offer / Coupon</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <Input placeholder="Coupon Code (e.g. MTS50)" value={offerForm.code} onChange={(e) => setOfferForm({ ...offerForm, code: e.target.value.toUpperCase() })} />
            <select
              value={offerForm.discountType}
              onChange={(e) => setOfferForm({ ...offerForm, discountType: e.target.value as any })}
              className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
            >
              <option value="fixed">Fixed Amount (INR)</option>
              <option value="percentage">Percentage (%)</option>
            </select>
            <Input placeholder="Discount Value" type="number" value={offerForm.discountValue} onChange={(e) => setOfferForm({ ...offerForm, discountValue: e.target.value })} />
            <Input placeholder="Min Order (INR)" type="number" value={offerForm.minOrderInr} onChange={(e) => setOfferForm({ ...offerForm, minOrderInr: e.target.value })} />
            <Input placeholder="Usage Limit" type="number" value={offerForm.usageLimit} onChange={(e) => setOfferForm({ ...offerForm, usageLimit: e.target.value })} />
            <Input placeholder="Expiry Date" type="date" value={offerForm.expiresAt} onChange={(e) => setOfferForm({ ...offerForm, expiresAt: e.target.value })} />
          </div>
          <Button
            size="sm"
            onClick={async () => {
              const token = await getToken();
              await fetch('/api/bookstore/admin/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                  kind: 'offer',
                  data: {
                    code: offerForm.code,
                    discountType: offerForm.discountType,
                    discountValue:
                      offerForm.discountType === 'fixed'
                        ? Math.round(Number(offerForm.discountValue || 0) * 100)
                        : Number(offerForm.discountValue || 0),
                    minOrderPaise: Math.round(Number(offerForm.minOrderInr || 0) * 100),
                    usageLimit: Number(offerForm.usageLimit || 0),
                    expiresAt: offerForm.expiresAt || null,
                    active: true,
                  },
                }),
              });
              toast({ title: 'Offer Saved' });
              await loadAll();
            }}
          >
            Save Coupon
          </Button>
          <div className="divide-y divide-slate-100 text-xs pt-2">
            {offers.map((of) => (
              <div key={of.id} className="py-2 flex justify-between">
                <span className="font-mono font-bold">{of.code}</span>
                <span>{of.discountType === 'fixed' ? formatPaiseInr(of.discountValue) : `${of.discountValue}%`} • Used: {of.usedCount}/{of.usageLimit || '∞'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: SHIPPING & CATEGORIES */}
      {tab === 'settings' && shipping && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-sm">
            <h3 className="font-bold text-base">Shipping Configuration (India Post)</h3>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={shipping.active}
                onChange={(e) => setShipping({ ...shipping, active: e.target.checked })}
              />
              Enable Shipping Charges (Keep inactive until owner approves tariffs)
            </label>
            <select
              value={shipping.method}
              onChange={(e) => setShipping({ ...shipping, method: e.target.value as any })}
              className="w-full h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
            >
              <option value="flat">Flat-rate shipping</option>
              <option value="weight_based">Weight-based shipping (packed grams)</option>
              <option value="free_above">Free shipping above threshold</option>
            </select>
            <Input
              placeholder="Flat Rate (INR)"
              type="number"
              value={String((shipping.flatRatePaise || 0) / 100)}
              onChange={(e) => setShipping({ ...shipping, flatRatePaise: Math.round(Number(e.target.value || 0) * 100) })}
            />
            <Input
              placeholder="Free Shipping Threshold (INR)"
              type="number"
              value={String((shipping.freeShippingThresholdPaise || 0) / 100)}
              onChange={(e) => setShipping({ ...shipping, freeShippingThresholdPaise: Math.round(Number(e.target.value || 0) * 100) })}
            />
            <Button
              size="sm"
              onClick={async () => {
                const token = await getToken();
                await fetch('/api/bookstore/admin/config', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({ kind: 'shipping', data: shipping }),
                });
                toast({ title: 'Shipping Settings Saved' });
              }}
            >
              Save Shipping Settings
            </Button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-sm">
            <h3 className="font-bold text-base">Book Categories ({categories.length})</h3>
            <div className="flex gap-2">
              <Input placeholder="New Category Name" value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} />
              <Button
                size="sm"
                onClick={async () => {
                  if (!newCategoryName.trim()) return;
                  const token = await getToken();
                  await fetch('/api/bookstore/admin/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({ kind: 'category', data: { name: newCategoryName.trim() } }),
                  });
                  setNewCategoryName('');
                  await loadAll();
                }}
              >
                Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {categories.map((c) => (
                <span key={c.id} className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
                  {c.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DISPATCH MODAL */}
      {dispatchOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3">
            <h3 className="font-bold text-base">Dispatch &amp; Tracking — {dispatchOrder.orderRef}</h3>
            <Input placeholder="Shipping Provider (e.g. India Post Speed Post)" value={dispatchForm.shippingProvider} onChange={(e) => setDispatchForm({ ...dispatchForm, shippingProvider: e.target.value })} />
            <Input placeholder="Consignment / Tracking Number" value={dispatchForm.trackingNumber} onChange={(e) => setDispatchForm({ ...dispatchForm, trackingNumber: e.target.value })} />
            <Input type="date" value={dispatchForm.dispatchDate} onChange={(e) => setDispatchForm({ ...dispatchForm, dispatchDate: e.target.value })} />
            <Input placeholder="Tracking URL (Optional)" value={dispatchForm.trackingUrl} onChange={(e) => setDispatchForm({ ...dispatchForm, trackingUrl: e.target.value })} />
            <Textarea rows={2} placeholder="Delivery notes (Optional)" value={dispatchForm.deliveryNotes} onChange={(e) => setDispatchForm({ ...dispatchForm, deliveryNotes: e.target.value })} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDispatchOrder(null)}>Cancel</Button>
              <Button size="sm" className="bg-[#0F172A] text-white" onClick={handleSaveDispatch}>Save Dispatch</Button>
            </div>
          </div>
        </div>
      )}

      {/* PACKING SLIP & SHIPPING LABEL MODAL */}
      {packingSlipOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-base">Packing Slip &amp; Shipping Label</h3>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5 mr-1" /> Print
              </Button>
            </div>
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-xs space-y-1">
              <p className="font-bold uppercase text-[#D62927]">SHIP TO (INDIA POST):</p>
              <p className="font-bold text-sm">{packingSlipOrder.deliveryAddress?.name}</p>
              <p>{packingSlipOrder.deliveryAddress?.houseDetails}, {packingSlipOrder.deliveryAddress?.street}</p>
              <p>{packingSlipOrder.deliveryAddress?.localityOrTown}, {packingSlipOrder.deliveryAddress?.district}</p>
              <p>{packingSlipOrder.deliveryAddress?.state} — <strong>PIN: {packingSlipOrder.deliveryAddress?.pinCode}</strong></p>
              <p>Mobile: {packingSlipOrder.deliveryAddress?.mobile}</p>
            </div>
            <div className="text-xs space-y-1">
              <p className="font-bold">Order Ref: {packingSlipOrder.orderRef}</p>
              {(packingSlipOrder.items || []).map((it, idx) => (
                <p key={idx}>• {it.title} ({it.sku}) × {it.quantity}</p>
              ))}
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setPackingSlipOrder(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
