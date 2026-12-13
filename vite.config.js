import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dotenv from 'dotenv';
import { localApiPlugin } from './vite-plugin-local-api.mjs';

dotenv.config();

function googleSiteVerificationPlugin() {
  const code = (process.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim();
  return {
    name: 'google-site-verification',
    transformIndexHtml(html) {
      if (!code) return html;
      if (html.includes('google-site-verification')) return html;
      return html.replace(
        '</head>',
        `    <meta name="google-site-verification" content="${code}" />\n  </head>`
      );
    },
  };
}

/**
 * Ana sayfada, son görülen ilk carousel slaytını (localStorage önbelleği) JS paketini
 * beklemeden ön yükler. Önbellek yoksa (ilk ziyaret) hiçbir şey yapmaz; eski sabit
 * kapak görseli artık önceden indirilmez, yenilemede eski fotoğraf görünmez.
 */
function lcpPreloadPlugin() {
  return {
    name: 'lcp-preload',
    transformIndexHtml(html) {
      if (html.includes('data-hero-preload')) return html;
      const script = `<script data-hero-preload>(function(){try{if(location.pathname==='/'){var s=JSON.parse(localStorage.getItem('kuraline:hero-slides')||'null'),u=s&&s[0]&&s[0].image_url;if(u){if(u.indexOf('carousel/lcp-hero-0.webp')>-1)u='/lcp-hero-0.webp';if(document.querySelector('link[rel=preload][href="'+u+'"]'))return;var l=document.createElement('link');l.rel='preload';l.as='image';l.href=u;l.setAttribute('fetchpriority','high');document.head.appendChild(l)}}}catch(e){}})()</script>`;
      return html.replace('</head>', `    ${script}\n  </head>`);
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiPlugin(), googleSiteVerificationPlugin(), lcpPreloadPlugin()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom'],
  },
  build: {
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'ui-vendor': ['lucide-react', 'react-hot-toast', 'react-helmet-async'],
        },
      },
    },
  },
  server: {
    port: 3060,
    strictPort: true,
    host: true,
    hmr: {
      host: 'localhost',
      port: 3060,
      clientPort: 3060,
    },
    headers: {
      'Service-Worker-Allowed': '/',
    },
  },
});
