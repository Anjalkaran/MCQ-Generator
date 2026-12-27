import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  if (process.env.NEXT_PUBLIC_APP_ENV === 'staging') {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: '/',
        },
      ],
    };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/book-request', '/bookstore', '/support', '/privacy', '/auth/login', '/auth/register'],
        disallow: ['/dashboard/', '/api/', '/quiz/', '/bookstore/checkout'],
      },
    ],
    sitemap: 'https://anjalkaran.in/sitemap.xml',
  };
}
