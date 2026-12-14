// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';

// The config runs before Astro loads .env, so read it here (real environment variables win over .env).
const env = loadEnv(process.env.NODE_ENV || 'production', process.cwd(), '');

// TODO: set SITE_URL to the final domain before going live
// (used for canonical, hreflang, Open Graph and sitemap.xml URLs).
const SITE_URL = env.SITE_URL || 'https://demo.grimascontrol.ro';
// Subfolder the site is served from, e.g. BASE_PATH=/dev for https://example.com/dev/ (default: domain root).
const BASE_PATH = env.BASE_PATH || '/';

/**
 * `npm run dev` serves files from public/ only by their full name, so /admin/ would hit the site's 404 page.
 * Map /admin and /admin/ to public/admin/index.html (the built site and static hosts do this on their own).
 * @type {import('vite').Plugin}
 */
const adminIndex = {
  name: 'grimas:admin-index',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (req.url === '/admin' || req.url === '/admin/') req.url = '/admin/index.html';
      next();
    });
  },
};

export default defineConfig({
  site: SITE_URL,
  base: BASE_PATH,
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  vite: {
    plugins: [tailwindcss(), adminIndex],
  },
});
