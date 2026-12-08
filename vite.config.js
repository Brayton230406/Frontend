import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

// VITE_BASE permite publicar en GitHub Pages (/Frontend/) o en la raíz (Render, Netlify).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    base: env.VITE_BASE || '/',
    plugins: [vue()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      proxy: { '/api': { target: env.BACKEND_URL || 'http://127.0.0.1:5050', changeOrigin: true } },
    },
    preview: { host: '127.0.0.1', port: 4173 },
    build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 300 },
    test: { environment: 'jsdom', include: ['tests/unit/**/*.test.js'], globals: false },
  };
});
