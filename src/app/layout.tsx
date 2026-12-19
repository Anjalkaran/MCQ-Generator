import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Tamil, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const notoTamil = Noto_Sans_Tamil({
  subsets: ['tamil'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-tamil',
  display: 'swap',
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hindi',
  display: 'swap',
});

const siteUrl = 'https://anjalkaran.in';
const siteTitle = 'Anjalkaran Academy — Postal Promotion Exam Preparation (MTS, Postman, PA/SA, IP)';
const siteDescription =
  'Prepare for Department of Posts promotional examinations (MTS, Postman/Mail Guard, PA/SA, Inspector Posts) with video classes, study notes, and practice MCQs in English, Tamil, and Hindi.';
const siteImage = `${siteUrl}/images/logo.png`;

export const viewport: Viewport = {
  themeColor: '#D62927',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: siteTitle,
  description: siteDescription,
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/bird-icon.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/bird-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    url: siteUrl,
    title: siteTitle,
    description: siteDescription,
    images: [
      {
        url: siteImage,
        width: 512,
        height: 512,
        alt: 'Anjalkaran Academy Logo',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: siteTitle,
    description: siteDescription,
    images: [siteImage],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Anjalkaran Academy',
  },
};

declare global {
  interface Window {
    workbox: any;
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${notoTamil.variable} ${notoDevanagari.variable} font-sans antialiased h-full bg-[#F8FAFC] text-[#0F172A] text-base leading-relaxed`}
        suppressHydrationWarning
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
