"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, Truck, Download, Loader2, ExternalLink, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDashboard } from '@/context/dashboard-context';
import { getFirebaseAuth } from '@/lib/firebase';
import { formatPaiseInr } from '@/lib/bookstore/cart';
import type { BookOrder } from '@/lib/bookstore/types';
import { useToast } from '@/hooks/use-toast';

export default function MyBookOrdersPage() {
  const { user, isLoading } = useDashboard();
  const { toast } = useToast();
  const [orders, setOrders] = useState<BookOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  useEffect(() => {
    if (!user?.uid) {
      setLoadingOrders(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const token = await getFirebaseAuth()?.currentUser?.getIdToken();
        if (!token) return;
        const res = await fetch('/api/bookstore/orders', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (active && res.ok) {
          setOrders(Array.isArray(data.orders) ? data.orders : []);
        }
      } finally {
        if (active) setLoadingOrders(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const handleDownloadReceipt = async (orderRef: string) => {
    try {
      const token = await getFirebaseAuth()?.currentUser?.getIdToken();
      if (!token) throw new Error('Please sign in again.');
      const res = await fetch(`/api/payment/receipt?orderRef=${encodeURIComponent(orderRef)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Receipt unavailable.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Anjalkaran-Receipt-${orderRef}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      toast({ title: 'Receipt Unavailable', description: e?.message, variant: 'destructive' });
    }
  };

  if (isLoading || loadingOrders) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin mr-2" /> Loading your book orders...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A] flex items-center gap-2">
            <Package className="h-6 w-6 text-[#D62927]" /> My Book Orders
          </h1>
          <p className="text-sm text-slate-600">Track your Anjalkaran Bookstore orders, India Post dispatch, and payment receipts.</p>
        </div>
        <Button asChild variant="outline" size="sm" className="rounded-xl">
          <Link href="/bookstore"><ArrowLeft className="h-4 w-4 mr-1.5" /> Browse Bookstore</Link>
        </Button>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-3">
          <Package className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="font-semibold text-slate-800">You have not placed any book orders yet.</p>
          <Button asChild className="bg-[#D62927] text-white rounded-xl">
            <Link href="/bookstore">Explore Anjalkaran Bookstore</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.orderRef} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="font-mono font-bold text-sm text-[#0F172A]">{order.orderRef}</p>
                  <p className="text-xs text-slate-500">
                    Placed on {new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800">
                    Payment: {order.paymentStatus}
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
                    Fulfilment: {order.fulfilmentStatus}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-sm">
                {(order.items || []).map((it, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{it.title} ({it.language}) × {it.quantity}</span>
                    <span className="font-semibold">{formatPaiseInr(it.unitPricePaise * it.quantity)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-extrabold pt-2 border-t border-slate-100">
                  <span>Total Paid / Payable</span>
                  <span>{formatPaiseInr(order.totalAmountPaise)}</span>
                </div>
              </div>

              {order.dispatchDetails && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                  <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                    <Truck className="h-4 w-4" /> Dispatched via {order.dispatchDetails.shippingProvider}
                  </p>
                  <p>Tracking #: <span className="font-mono font-bold">{order.dispatchDetails.trackingNumber}</span> (Date: {order.dispatchDetails.dispatchDate})</p>
                  {order.dispatchDetails.trackingUrl && (
                    <a
                      href={order.dispatchDetails.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-800 font-semibold underline"
                    >
                      Track Consignment <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2 justify-between items-center text-xs text-slate-600">
                <span>
                  Deliver to: {order.deliveryAddress?.name}, {order.deliveryAddress?.localityOrTown}, {order.deliveryAddress?.state} — {order.deliveryAddress?.pinCode}
                </span>
                {order.paymentStatus === 'PAID' && (
                  <Button size="sm" variant="outline" onClick={() => handleDownloadReceipt(order.orderRef)}>
                    <Download className="h-3.5 w-3.5 mr-1.5" /> Payment Receipt (PDF)
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
