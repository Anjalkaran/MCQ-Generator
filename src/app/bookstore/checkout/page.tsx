"use client";

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getFirebaseAuth } from '@/lib/firebase';
import {
  clearBookCart,
  formatPaiseInr,
  getBookCart,
  removeFromBookCart,
  updateBookCartQty,
  type BookCartItem,
} from '@/lib/bookstore/cart';
import type { DeliveryAddress } from '@/lib/bookstore/types';
import { useToast } from '@/hooks/use-toast';

const EMPTY_ADDRESS: DeliveryAddress = {
  name: '',
  mobile: '',
  houseDetails: '',
  street: '',
  localityOrTown: '',
  district: '',
  state: '',
  pinCode: '',
  landmark: '',
};

export default function BookstoreCheckoutPage() {
  const { toast } = useToast();
  const [cart, setCart] = useState<BookCartItem[]>([]);
  const [userUid, setUserUid] = useState<string | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<DeliveryAddress[]>([]);
  const [address, setAddress] = useState<DeliveryAddress>(EMPTY_ADDRESS);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [quote, setQuote] = useState<any>(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState<any>(null);

  const loadCart = useCallback(() => {
    setCart(getBookCart());
  }, []);

  useEffect(() => {
    loadCart();
    window.addEventListener('anjalkaran-cart-updated', loadCart);
    const auth = getFirebaseAuth();
    const unsub = auth?.onAuthStateChanged(async (u) => {
      setUserUid(u?.uid || null);
      if (u) {
        const token = await u.getIdToken();
        const res = await fetch('/api/bookstore/addresses', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data.addresses) ? data.addresses : [];
          setSavedAddresses(list);
          if (list.length > 0 && !address.name) {
            setAddress(list[0]);
          }
        }
      }
    });
    return () => {
      window.removeEventListener('anjalkaran-cart-updated', loadCart);
      if (unsub) unsub();
    };
  }, [loadCart]);

  const refreshQuote = useCallback(async (items: BookCartItem[], coupon: string, pinCode: string) => {
    if (items.length === 0) {
      setQuote(null);
      return;
    }
    const u = getFirebaseAuth()?.currentUser;
    if (!u) return;
    setQuoting(true);
    try {
      const token = await u.getIdToken();
      const res = await fetch('/api/bookstore/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          mode: 'quote',
          items: items.map((i) => ({ bookId: i.bookId, quantity: i.quantity })),
          couponCode: coupon,
          deliveryAddress: { pinCode },
        }),
      });
      const data = await res.json();
      if (res.ok && data.quote) {
        setQuote(data.quote);
      } else if (data.error) {
        toast({ title: 'Cart / Offer Notice', description: data.error, variant: 'destructive' });
      }
    } finally {
      setQuoting(false);
    }
  }, [toast]);

  useEffect(() => {
    if (userUid && cart.length > 0) {
      refreshQuote(cart, appliedCoupon, address.pinCode);
    }
  }, [userUid, cart, appliedCoupon, address.pinCode, refreshQuote]);

  const handlePlaceOrder = async () => {
    const u = getFirebaseAuth()?.currentUser;
    if (!u) {
      toast({ title: 'Sign in required', description: 'Please log in to complete your order.', variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      const token = await u.getIdToken();
      // Save address for reuse
      await fetch('/api/bookstore/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(address),
      });

      const res = await fetch('/api/bookstore/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          mode: 'create_order',
          items: cart.map((i) => ({ bookId: i.bookId, quantity: i.quantity })),
          couponCode: appliedCoupon,
          deliveryAddress: address,
          clientTotalPaise: quote?.totalAmountPaise,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Checkout failed.');
      }

      clearBookCart();
      setOrderConfirmation(data);
      toast({
        title: 'Book Order Created (Test Mode)',
        description: `Order ${data.orderRef} reserved. Interactive Razorpay checkout is currently on hold per staging policy.`,
      });
    } catch (e: any) {
      toast({ title: 'Checkout Error', description: e?.message || 'Unable to create order.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  if (orderConfirmation) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
          <h1 className="text-xl font-extrabold text-[#0F172A]">Order Reference Created: {orderConfirmation.orderRef}</h1>
          <p className="text-sm text-slate-600">
            Razorpay Order ID: <span className="font-mono font-semibold">{orderConfirmation.razorpayOrder?.id}</span>.
            Interactive payment completion is currently on hold in Cloud Staging; stock is safely reserved for 15 minutes.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button asChild className="bg-[#0F172A] text-white rounded-xl">
              <Link href="/dashboard/orders">View My Orders</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-xl">
              <Link href="/bookstore">Continue Browsing</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const localSubtotal = cart.reduce((s, i) => s + i.unitPricePaise * i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/bookstore" className="text-sm font-semibold text-slate-600 hover:text-[#0F172A] flex items-center gap-1">
            <ArrowLeft className="h-4 w-4" /> Continue Shopping
          </Link>
          <h1 className="font-bold text-base flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-[#D62927]" /> Cart &amp; Checkout
          </h1>
          <Link href="/dashboard/orders" className="text-xs font-semibold text-[#D62927]">My Orders</Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {cart.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center space-y-3">
            <ShoppingCart className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="font-bold text-lg">Your Bookstore Cart is Empty</p>
            <Button asChild className="bg-[#D62927] text-white rounded-xl">
              <Link href="/bookstore">Browse Books</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-5">
              {/* Cart Items */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <h2 className="font-bold text-base">Items in Cart ({cart.length})</h2>
                <div className="divide-y divide-slate-100">
                  {cart.map((item) => (
                    <div key={item.bookId} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{item.title}</p>
                        <p className="text-xs text-slate-500">
                          {item.language} • SKU: {item.sku} • {formatPaiseInr(item.unitPricePaise)} each
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="inline-flex items-center border border-slate-200 rounded-lg">
                          <button
                            type="button"
                            onClick={() => updateBookCartQty(item.bookId, item.quantity - 1)}
                            className="p-1.5"
                            aria-label="Decrease"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateBookCartQty(item.bookId, item.quantity + 1)}
                            className="p-1.5"
                            aria-label="Increase"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="font-bold text-sm w-16 text-right">
                          {formatPaiseInr(item.unitPricePaise * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFromBookCart(item.bookId)}
                          className="text-red-500 p-1"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery Address */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#D62927]" /> Indian Delivery Address
                  </h2>
                  {savedAddresses.length > 0 && (
                    <select
                      onChange={(e) => {
                        const found = savedAddresses.find((a) => a.id === e.target.value);
                        if (found) setAddress(found);
                      }}
                      className="h-8 rounded border border-slate-200 px-2 text-xs"
                      defaultValue=""
                    >
                      <option value="" disabled>Select saved address</option>
                      {savedAddresses.map((a) => (
                        <option key={a.id} value={a.id}>{a.name} — {a.pinCode}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <Input placeholder="Customer Full Name *" value={address.name} onChange={(e) => setAddress({ ...address, name: e.target.value })} />
                  <Input placeholder="10-Digit Mobile Number *" value={address.mobile} onChange={(e) => setAddress({ ...address, mobile: e.target.value })} />
                  <Input placeholder="House / Flat / Building *" value={address.houseDetails} onChange={(e) => setAddress({ ...address, houseDetails: e.target.value })} />
                  <Input placeholder="Street / Locality *" value={address.street} onChange={(e) => setAddress({ ...address, street: e.target.value })} />
                  <Input placeholder="Village / Town *" value={address.localityOrTown} onChange={(e) => setAddress({ ...address, localityOrTown: e.target.value })} />
                  <Input placeholder="District *" value={address.district} onChange={(e) => setAddress({ ...address, district: e.target.value })} />
                  <Input placeholder="State *" value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} />
                  <Input placeholder="6-Digit Indian PIN Code *" maxLength={6} value={address.pinCode} onChange={(e) => setAddress({ ...address, pinCode: e.target.value.replace(/\D/g, '') })} />
                  <Input className="sm:col-span-2" placeholder="Landmark (Optional)" value={address.landmark || ''} onChange={(e) => setAddress({ ...address, landmark: e.target.value })} />
                </div>
              </div>
            </div>

            {/* Order Summary */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 h-fit">
              <h2 className="font-bold text-base">Order Summary</h2>
              <div className="flex gap-2">
                <Input
                  placeholder="Coupon / Offer Code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                />
                <Button variant="outline" size="sm" onClick={() => setAppliedCoupon(couponInput.trim().toUpperCase())}>
                  <Tag className="h-3.5 w-3.5 mr-1" /> Apply
                </Button>
              </div>

              <div className="space-y-2 text-sm border-t border-slate-100 pt-3">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-semibold">{formatPaiseInr(quote?.subtotalPaise ?? localSubtotal)}</span>
                </div>
                {quote?.discountPaise > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount ({quote.appliedCouponCode})</span>
                    <span>- {formatPaiseInr(quote.discountPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600">Shipping</span>
                  <span className="font-semibold">{quote ? formatPaiseInr(quote.shippingPaise) : 'Calculated at checkout'}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold border-t border-slate-200 pt-2">
                  <span>Total Payable</span>
                  <span>{formatPaiseInr(quote?.totalAmountPaise ?? localSubtotal)}</span>
                </div>
              </div>

              {!userUid ? (
                <Button asChild className="w-full min-h-[44px] bg-[#0F172A] text-white rounded-xl font-bold">
                  <Link href="/auth/login?redirect=/bookstore/checkout">Sign In to Complete Order</Link>
                </Button>
              ) : (
                <Button
                  onClick={handlePlaceOrder}
                  disabled={submitting || quoting}
                  className="w-full min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] text-white rounded-xl font-bold"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ShieldCheck className="h-4 w-4 mr-2" />}
                  Create Book Order (Razorpay Test Mode)
                </Button>
              )}
              <p className="text-[11px] text-slate-500 text-center">
                Physical book orders are separate from Academy course subscriptions.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
