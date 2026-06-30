import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  esbuild: {
    loader: 'jsx',
    include: /src\/.*\.jsx?$/,
    exclude: [],
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        '.js': 'jsx',
      },
    },
  },
  server: {
    port: 3000,
    strictPort: false,
    open: true,
    proxy: {
      '/api': loadEnv(mode, process.cwd(), 'API_PROXY_TARGET').API_PROXY_TARGET || 'http://127.0.0.1:5000',
    },
  },
  build: {
    outDir: 'build',
  },
}))
