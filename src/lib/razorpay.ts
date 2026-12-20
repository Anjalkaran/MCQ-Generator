import Razorpay from 'razorpay';
import { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } from '@/lib/constants';

let _instance: Razorpay | null = null;

export function getRazorpayInstance(): Razorpay {
  const keyId = (process.env.RAZORPAY_KEY_ID || RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) {
    throw new Error('RAZORPAY_NOT_CONFIGURED: Razorpay credentials are not configured in this environment.');
  }
  if (!_instance) {
    _instance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
  }
  return _instance;
}

/**
 * Lazy proxy so importing `@/lib/razorpay` during `next build` (e.g. staging without
 * Razorpay test keys yet) never crashes module evaluation.
 */
export const razorpayInstance: Razorpay = new Proxy({} as Razorpay, {
  get(_target, prop) {
    const inst = getRazorpayInstance() as any;
    const val = inst[prop];
    return typeof val === 'function' ? val.bind(inst) : val;
  },
});
