import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // Ruta base relativa para compatibilidad garantizada con hosting compartido (cPanel/subcarpetas)
  base: './',
  plugins: [
    tailwindcss(),
  ],
  server: {
    port: 3000,
    open: false,
    proxy: {
      '/api': { target: loadEnv(mode, process.cwd()).VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000', changeOrigin: false },
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
}));
