import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import wgsl from '@vgpu/wgsl/loader-vite'

export default defineConfig({
  plugins: [react(), wgsl({ minify: true })],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/oss': {
        target: 'http://127.0.0.1:8081',
        changeOrigin: false,
        ws: true,
        rewrite: (path) => path.replace(/^\/oss/, ''),
      },
    },
  },
})
