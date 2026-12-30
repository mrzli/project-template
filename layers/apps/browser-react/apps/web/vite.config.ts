import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // Linked @mrzli-jslib/* libraries are read from their source.
    conditions: ['@mrzli-jslib/source', ...defaultClientConditions],
    // A linked library would otherwise bring copies of its own.
    dedupe: ['react', 'react-dom', '@js-temporal/polyfill'],
  },
});
