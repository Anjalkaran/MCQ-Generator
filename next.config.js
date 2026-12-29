
const packageJson = require('./package.json');

/** @type {import('next').NextConfig} */
const withPWA = require("@ducanh2912/next-pwa").default({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      urlPattern: ({ request }) => request.mode === 'navigate',
      handler: 'NetworkFirst',
      options: {
        cacheName: 'pages',
        networkTimeoutSeconds: 10,
      },
    },
    {
      urlPattern: /\.(?:png|jpg|jpeg|svg|gif|ico|webp)$/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'images',
        expiration: {
          maxEntries: 100,
          maxAgeSeconds: 30 * 24 * 60 * 60, // 30 Days
        },
      },
    },
    {
      urlPattern: /\.(?:js|css)$/i,
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'static-resources',
      },
    },
  ],
});

const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
       {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
        port: '',
        pathname: '/**',
      }
    ],
  },
  env: {
    APP_VERSION: packageJson.version,
  },
   webpack: (config) => {
    config.resolve.alias.canvas = false;
    config.module.rules.push({
      test: /\.mjs$/,
      include: /node_modules/,
      type: 'javascript/auto'
    });
    return config;
  },
  async headers() {
    const publicCacheHeaders = [
      {
        key: 'Cache-Control',
        value: 'public, s-maxage=300, stale-while-revalidate=3600',
      },
    ];
    const staticPublicRoutes = ['/', '/refund-policy', '/privacy', '/support'].map(
      (source) => ({ source, headers: publicCacheHeaders })
    );
    const privateNoStoreHeaders = [
      { key: 'Cache-Control', value: 'private, no-store, no-cache, must-revalidate' },
    ];
    const privateRoutes = ['/dashboard/:path*', '/api/:path*', '/auth/:path*', '/book-request'].map((source) => ({
      source,
      headers: privateNoStoreHeaders,
    }));

    if (process.env.NEXT_PUBLIC_APP_ENV === 'staging') {
      return [
        {
          source: '/:path*',
          headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }],
        },
        ...staticPublicRoutes,
        ...privateRoutes,
      ];
    }
    return [...staticPublicRoutes, ...privateRoutes];
  },
  async rewrites() {
    return [
      {
        source: '/__/auth/:path*',
        destination: 'https://quizwiz-be479.firebaseapp.com/__/auth/:path*',
      },
    ];
  },
};

module.exports = withPWA(nextConfig);
