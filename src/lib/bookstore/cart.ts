"use client";

export interface BookCartItem {
  bookId: string;
  sku: string;
  title: string;
  edition?: string;
  language: string;
  unitPricePaise: number;
  mrpPaise: number;
  quantity: number;
  frontCoverUrl?: string;
  maxStock: number;
}

const CART_KEY = 'anjalkaran_bookstore_cart';

export function getBookCart(): BookCartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBookCart(items: BookCartItem[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event('anjalkaran-cart-updated'));
  } catch {
    // Ignore storage quota errors
  }
}

export function addToBookCart(item: BookCartItem) {
  const cart = getBookCart();
  const idx = cart.findIndex((c) => c.bookId === item.bookId);
  if (idx >= 0) {
    const nextQty = Math.min(Math.max(1, item.maxStock || 50), cart[idx].quantity + item.quantity);
    cart[idx] = { ...cart[idx], ...item, quantity: nextQty };
  } else {
    cart.push({ ...item, quantity: Math.max(1, item.quantity) });
  }
  saveBookCart(cart);
}

export function updateBookCartQty(bookId: string, quantity: number) {
  const cart = getBookCart()
    .map((c) => (c.bookId === bookId ? { ...c, quantity: Math.max(0, Math.min(c.maxStock || 50, quantity)) } : c))
    .filter((c) => c.quantity > 0);
  saveBookCart(cart);
}

export function removeFromBookCart(bookId: string) {
  saveBookCart(getBookCart().filter((c) => c.bookId !== bookId));
}

export function clearBookCart() {
  saveBookCart([]);
}

export function formatPaiseInr(paise: number): string {
  const rs = (Number(paise) || 0) / 100;
  return `₹${rs.toLocaleString('en-IN', { minimumFractionDigits: rs % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}
