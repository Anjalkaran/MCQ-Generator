import Link from 'next/link';
import type { Metadata } from 'next';
import { GovernmentDisclaimer } from '@/components/government-disclaimer';

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy (Draft) — Anjalkaran Academy',
  description: 'Draft Refund, Cancellation, and Return Policy for Anjalkaran Academy courses, test batches, and printed books.',
  robots: { index: false, follow: false },
};

export default function RefundPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-12 font-sans text-slate-900 leading-relaxed space-y-8">
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>DRAFT POLICY — AWAITING OWNER APPROVAL:</strong> The terms below are prepared for owner and legal review and are not yet active commercial terms.
      </div>

      <header className="space-y-2 border-b border-slate-200 pb-6">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A]">Refund &amp; Cancellation Policy (Draft)</h1>
        <p className="text-sm text-slate-500">Anjalkaran Academy — Department of Posts Exam Preparation &amp; Bookstore</p>
      </header>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-[#0F172A]">1. Printed Books (Anjalkaran Bookstore)</h2>
        <p className="text-sm text-slate-700">
          Orders may be requested for cancellation prior to dispatch. Damaged, misprinted, or wrong-edition deliveries are eligible for replacement or refund review upon photographic proof within the owner-approved return window. Failed deliveries / Return-to-Origin (RTO) shipments will be reconciled after deduction of applicable shipping charges once approved.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-[#0F172A]">2. Digital Test Batches &amp; Complete Courses</h2>
        <p className="text-sm text-slate-700">
          Digital subscriptions grant immediate access to examination banks, mock tests, and video classes. Duplicate accidental payments or verified technical billing errors will be refunded to the original payment method after reconciliation.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-[#0F172A]">3. Support &amp; Grievance Contact</h2>
        <p className="text-sm text-slate-700">
          For refund or cancellation queries, contact <span className="font-mono font-semibold">anjalkaranss@gmail.com</span> or visit our{' '}
          <Link href="/support" className="text-[#D62927] underline font-semibold">
            Support page
          </Link>
          .
        </p>
      </section>

      <GovernmentDisclaimer />

      <footer className="pt-6 border-t border-slate-200 flex gap-6 text-xs text-slate-500">
        <Link href="/" className="hover:text-[#D62927]">Home</Link>
        <Link href="/privacy" className="hover:text-[#D62927]">Privacy Policy</Link>
      </footer>
    </div>
  );
}
