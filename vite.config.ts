import fs from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const cwd = process.cwd();
const realCwd = fs.realpathSync(cwd);

export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  plugins: [react()],
  resolve: {
    preserveSymlinks: true,
  },
  server: {
    fs: {
      allow: [cwd, realCwd],
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            return undefined;
          }
          if (id.includes('world-atlas') || id.includes('topojson-client')) {
            return 'geo';
          }
          if (id.includes('jszip')) {
            return 'zip';
          }
          if (id.includes('papaparse')) {
            return 'csv';
          }
          if (id.includes('recharts')) {
            return 'recharts';
          }
          if (id.includes('d3-') || id.includes('internmap') || id.includes('victory-vendor')) {
            return 'd3';
          }
          if (id.includes('lodash')) {
            return 'lodash';
          }
          if (id.includes('lucide-react')) {
            return 'icons';
          }
          if (id.includes('react-dom') || id.includes('react/') || id.includes('scheduler')) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
}));
