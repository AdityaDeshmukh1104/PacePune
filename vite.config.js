import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const mapsOrigin = process.env.VITE_GTFS_ORIGIN || 'https://maps.reclaim.city';
const apiOrigin = process.env.VITE_RECLAIM_API_ORIGIN || 'https://api.reclaim.city';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api/gtfs': {
        target: mapsOrigin,
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/api\/gtfs/, '')
      },
      '/api/reclaim-api': {
        target: apiOrigin,
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/api\/reclaim-api/, '')
      }
    }
  },
  preview: {
    host: true,
    port: 4173
  }
});
