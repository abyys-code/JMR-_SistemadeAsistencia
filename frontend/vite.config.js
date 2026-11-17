import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));

export function resolveEnvDir(mode, root = repositoryRoot) {
  const files = ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`];
  const legacy = path.join(root, 'frontend');
  // Existing private frontend settings still work until a root configuration is created.
  const rootConfigured = files.some(file => existsSync(path.join(root, file)));
  const legacyConfigured = files.some(file => existsSync(path.join(legacy, file)));
  return rootConfigured || !legacyConfigured ? root : legacy;
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const envDir = resolveEnvDir(mode);
  return {
    // Ruta base relativa para publicar en la raiz o en subcarpetas.
    base: './',
    envDir,
    envPrefix: 'VITE_',
    plugins: [tailwindcss()],
    server: {
      port: 3000,
      open: false,
      proxy: {
        '/api': { target: loadEnv(mode, envDir, 'VITE_').VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000', changeOrigin: false },
      },
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: false,
    },
  };
});
