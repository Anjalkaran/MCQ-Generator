export const LEADERBOARD_RESET_DATE = new Date('2025-08-20T00:00:00Z');

export const ADMIN_EMAILS = [
  'admin@anjalkaran.com',
  'raamamoorthy@gmail.com',
  'arulkumaran5566@gmail.com',
  'shanmugasundaram.tsm@gmail.com',
];

// Public Razorpay Key ID (safe for client checkout)
export const RAZORPAY_KEY_ID = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';

// Server-only secrets — NEVER hardcode fallback values here.
// Always configure via environment variables / Cloud Secret Manager.
export const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';
export const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || '';

export const FREE_EXAM_LIMIT = 0;

export const SUPPORT_WHATSAPP_URL = 'https://wa.me/9003142899';
export const OFFICIAL_YOUTUBE_URL = 'https://youtube.com/@anjalkaranss';

export const BRAND_COLORS = {
  primaryRed: '#D62927',
  darkNavy: '#0F172A',
  white: '#FFFFFF',
  lightBg: '#F8FAFC',
  goldenYellow: '#E8B529',
  lightRed: '#FCE8E9',
  successGreen: '#15803D',
} as const;
