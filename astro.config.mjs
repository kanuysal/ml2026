import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import vue from '@astrojs/vue';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { studioDevPlugin } from './src/lib/studio-dev-plugin';

export default defineConfig({
  site: 'https://minalidya.com',
  output: 'static',
  trailingSlash: 'never',
  integrations: [
    react({ include: ['**/atelier-gallery/**/*.{tsx,jsx}', '**/studio/**/*.{tsx,jsx}'] }),
    vue({
      include: ['**/codrops-paper/**/*.vue'],
      appEntrypoint: '/src/components/codrops-paper/vue-setup.ts',
    }),
    sitemap({
      filter: (page) => !page.includes('/studio') && !page.includes('/studyo'),
      i18n: {
        defaultLocale: 'tr',
        locales: {
          tr: 'tr-TR',
          en: 'en-US',
          es: 'es-ES',
        },
      },
    }),
  ],
  i18n: {
    defaultLocale: 'tr',
    locales: ['tr', 'en', 'es'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  vite: {
    plugins: [tailwindcss(), studioDevPlugin()],
    resolve: {
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'three'],
      alias: {
        '@': '/src',
        '@lama/domgl': path.resolve('./vendor/domgl/index.js'),
        '@domgl/motion/dom': path.resolve('./vendor/motion/dom.js'),
        '@domgl/motion': path.resolve('./vendor/motion/index.js'),
      },
    },
    optimizeDeps: {
      exclude: ['@lama/domgl'],
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'vue',
        'three',
        '@react-three/fiber',
        '@react-three/drei',
        '@react-three/postprocessing',
        'postprocessing',
        'motion',
        'motion/react',
        'zustand',
        'jspdf',
        'gsap',
        'lenis',
        '@lama/split',
      ],
    },
  },
});
