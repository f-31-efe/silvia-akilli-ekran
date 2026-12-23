import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5174,
    proxy: {
      '/api': 'http://localhost:4180',
      '/uploads': 'http://localhost:4180',
      '/socket.io': {
        target: 'http://localhost:4180',
        ws: true,
      },
    },
  },
});
