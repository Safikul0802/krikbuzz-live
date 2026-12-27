import { defineConfig, loadEnv } from 'vite';
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd()).VITE_BACKEND_URL || 'http://localhost:3000';
  return { server: { proxy: { '/api': target, '/ws': { target, ws: true } } } };
});
