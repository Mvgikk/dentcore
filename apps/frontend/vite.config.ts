import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    strictPort: true,
    proxy: {
      '/api': `http://localhost:${process.env.API_PROXY_PORT ?? 3000}`,
    },
  },
});
